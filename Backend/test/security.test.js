const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const User = require('../src/model/User');
const Donor = require('../src/model/Donor');
const BloodRequest = require('../src/model/BloodRequest');
const Campaign = require('../src/model/Campaign');
const {
    OTHER_ID,
    USER_ID,
    bearer,
    createTestApp,
    mockAuthenticatedUser,
    mockMethod,
} = require('../support.cjs');

const signupPayload = {
    name: 'Test User',
    email: 'TEST@EXAMPLE.COM',
    password: 'strong-password-123',
    phone: '+15551234567',
    bloodGroup: 'O+',
    location: 'Locality',
};

test('signup hashes password, normalizes email, and never returns the hash', async (t) => {
    let created;
    const restore = mockMethod(User, 'create', async (data) => {
        created = data;
        return { ...data, _id: { toString: () => USER_ID } };
    });
    t.after(restore);

    const response = await request(createTestApp()).post('/api/users/signup').send(signupPayload);
    assert.equal(response.status, 201);
    assert.equal(created.email, 'test@example.com');
    assert.notEqual(created.password, signupPayload.password);
    assert.equal(await bcrypt.compare(signupPayload.password, created.password), true);
    assert.equal(Object.hasOwn(response.body.user, 'password'), false);
});

test('login explicitly selects password and signs a userId claim without setting a cookie', async (t) => {
    const passwordHash = await bcrypt.hash(signupPayload.password, 4);
    let selected;
    const user = {
        _id: { toString: () => USER_ID },
        name: signupPayload.name,
        email: 'test@example.com',
        phone: signupPayload.phone,
        bloodGroup: 'O+',
        password: passwordHash,
    };
    const restore = mockMethod(User, 'findOne', (query) => {
        assert.deepEqual(query, { email: 'test@example.com' });
        return { select: async (projection) => { selected = projection; return user; } };
    });
    t.after(restore);

    const response = await request(createTestApp()).post('/api/users/login')
        .send({ email: 'TEST@example.com', password: signupPayload.password });
    assert.equal(response.status, 200);
    assert.equal(selected, '+password');
    assert.equal(response.headers['set-cookie'], undefined);
    assert.equal(Object.hasOwn(response.body.user, 'password'), false);
    const payload = require('jsonwebtoken').verify(response.body.token,
        'test-secret-key-that-is-at-least-32-characters-long', { algorithms: ['HS256'] });
    assert.equal(payload.userId, USER_ID);
    assert.equal(payload.id, undefined);
});

test('profile updates reject password, email, ownership, and privilege fields', async (t) => {
    const restore = mockAuthenticatedUser();
    t.after(restore);
    for (const body of [
        { password: 'plaintext-password' },
        { email: 'attacker@example.com' },
        { role: 'admin' },
        { isDonor: true },
    ]) {
        const response = await request(createTestApp()).put(`/api/users/update-user/${USER_ID}`)
            .set(bearer()).send(body);
        assert.equal(response.status, 400);
        assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    }

    const otherProfile = await request(createTestApp()).put(`/api/users/update-user/${OTHER_ID}`)
        .set(bearer()).send({ name: 'Changed' });
    assert.equal(otherProfile.status, 403);
});

test('missing user account invalidates an otherwise valid JWT', async (t) => {
    const restore = mockMethod(User, 'findById', () => ({ select: async () => null }));
    t.after(restore);
    const response = await request(createTestApp()).get('/api/users/me').set(bearer());
    assert.equal(response.status, 401);
});

test('donor contact details are excluded from directory projections', async (t) => {
    let projection;
    const restoreAuth = mockAuthenticatedUser();
    const restoreFind = mockMethod(Donor, 'find', () => ({
        select(fields) {
            projection = fields;
            return {
                populate: async (path, fieldsToPopulate) => {
                    assert.equal(path, 'user');
                    assert.equal(fieldsToPopulate, 'name bloodGroup');
                    return [{ user: { name: 'Public Name', bloodGroup: 'O+', email: 'private@example.test' } }];
                },
            };
        },
    }));
    t.after(() => { restoreAuth(); restoreFind(); });

    const response = await request(createTestApp()).get('/api/donors').set(bearer());
    assert.equal(response.status, 200);
    assert.equal(projection, 'user lastDonationDate availability');
    assert.equal(response.text.includes('private@example.test'), false);
});

test('donor, request, and campaign ownership checks deny another user', async (t) => {
    const restorers = [
        mockAuthenticatedUser(),
        mockMethod(Donor, 'findById', () => ({ select: async () => ({ user: OTHER_ID }) })),
        mockMethod(BloodRequest, 'findById', () => ({ select: async () => ({ requester: OTHER_ID }) })),
        mockMethod(Campaign, 'findById', () => ({ select: async () => ({ organizer: OTHER_ID }) })),
    ];
    t.after(() => restorers.reverse().forEach((restore) => restore()));
    const app = createTestApp();

    for (const path of [
        `/api/donors/update-donor/${OTHER_ID}`,
        `/api/requests/update-bloodReq/${OTHER_ID}`,
        `/api/campaigns/update-campaign/${OTHER_ID}`,
    ]) {
        const response = await request(app).put(path).set(bearer()).send({ availability: false });
        assert.equal(response.status, 403, path);
    }

    const privateRequest = await request(app).get(`/api/requests/${OTHER_ID}`).set(bearer());
    assert.equal(privateRequest.status, 403);
});

test('resource creation derives ownership from the authenticated identity', async (t) => {
    const userRestore = mockAuthenticatedUser();
    const donorExistsRestore = mockMethod(Donor, 'exists', async () => null);
    let createdDonor;
    const donorCreateRestore = mockMethod(Donor, 'create', async (data) => {
        createdDonor = data;
        return data;
    });
    const requestCreateRestore = mockMethod(BloodRequest, 'create', async (data) => data);
    let createdCampaign;
    const campaignCreateRestore = mockMethod(Campaign, 'create', async (data) => {
        createdCampaign = data;
        return data;
    });
    t.after(() => [userRestore, donorExistsRestore, donorCreateRestore, requestCreateRestore, campaignCreateRestore]
        .reverse().forEach((restore) => restore()));

    const app = createTestApp();
    const donorResponse = await request(app).post('/api/donors/create-donor')
        .set(bearer()).send({ availability: true, user: OTHER_ID });
    assert.equal(donorResponse.status, 400);
    const createdDonorResponse = await request(app).post('/api/donors/create-donor')
        .set(bearer()).send({ availability: true });
    assert.equal(createdDonorResponse.status, 201);
    assert.equal(createdDonor.user, USER_ID);

    const requestResponse = await request(app).post('/api/requests/create-bloodReq').set(bearer()).send({
        patientName: 'Patient', bloodGroup: 'A+', units: 2, hospital: 'Hospital', city: 'City', requester: OTHER_ID,
    });
    assert.equal(requestResponse.status, 400);
    const createdRequestResponse = await request(app).post('/api/requests/create-bloodReq').set(bearer()).send({
        patientName: 'Patient', bloodGroup: 'A+', units: 2, hospital: 'Hospital', city: 'City',
    });
    assert.equal(createdRequestResponse.status, 201);
    assert.equal(createdRequestResponse.body.requester, USER_ID);

    const campaignResponse = await request(app).post('/api/campaigns/create-campaign').set(bearer()).send({
        title: 'Drive', date: '2027-01-01', location: 'Venue', number: 12345, organizer: OTHER_ID,
    });
    assert.equal(campaignResponse.status, 400);
    const createdCampaignResponse = await request(app).post('/api/campaigns/create-campaign').set(bearer()).send({
        title: 'Drive', date: '2027-01-01', location: 'Venue', number: 12345,
    });
    assert.equal(createdCampaignResponse.status, 201);
    assert.equal(createdCampaign.organizer, USER_ID);
});

test('invalid resource identifiers and invalid payload values return 400', async (t) => {
    const userRestore = mockAuthenticatedUser();
    t.after(userRestore);
    const invalidId = await request(createTestApp()).put('/api/requests/update-bloodReq/not-an-id')
        .set(bearer()).send({ status: 'Pending' });
    assert.equal(invalidId.status, 400);

    const invalidPayload = await request(createTestApp()).post('/api/requests/create-bloodReq')
        .set(bearer()).send({
            patientName: 'Patient', bloodGroup: 'Z+', units: -1, hospital: 'Hospital', city: 'City',
        });
    assert.equal(invalidPayload.status, 400);
});

test('User model excludes password by default and enforces supported blood groups', () => {
    assert.equal(User.schema.path('password').options.select, false);
    assert.deepEqual(User.schema.path('bloodGroup').enumValues,
        ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
});
