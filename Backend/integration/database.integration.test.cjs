const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const request = require('supertest');
const { randomUUID } = require('node:crypto');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/DB/database');
const User = require('../src/model/User');
const Donor = require('../src/model/Donor');
const BloodRequest = require('../src/model/BloodRequest');
const Campaign = require('../src/model/Campaign');
const { validateIntegrationTarget } = require('./target.cjs');

const TEST_SECRET = `integration-only-${randomUUID()}-signing-secret`;
const TEST_PORT = 8000;
const created = {
    users: [],
    donors: [],
    requests: [],
    campaigns: [],
};
let app;
let users;
let tokens;

const addId = (list, id) => {
    if (id) list.push(new mongoose.Types.ObjectId(id));
};

const removeCreatedDocuments = async (Model, ids) => {
    if (ids.length) await Model.deleteMany({ _id: { $in: ids } });
};

const authorization = (token) => ({ Authorization: `Bearer ${token}` });

test('isolated MongoDB-backed API integration', { timeout: 120000 }, async (t) => {
    const target = validateIntegrationTarget(process.env);
    assert.equal(mongoose.connection.readyState, 0, 'integration runner must start with a disconnected Mongoose connection');

    try {
        await connectDB(target.uri);
        assert.equal(mongoose.connection.name, target.databaseName, 'connected database must match the confirmed test name');
        await Promise.all([User.init(), Donor.init(), BloodRequest.init(), Campaign.init()]);

        const config = {
            DB_URL: target.uri,
            JWT_SECRETKEY: TEST_SECRET,
            PORT: TEST_PORT,
            NODE_ENV: 'test',
            CORS_ORIGINS: ['http://localhost:5173'],
            JSON_BODY_LIMIT: '10kb',
            IS_PRODUCTION: false,
        };
        app = createApp(config);

        const marker = randomUUID();
        const password = `Test-${randomUUID()}-Pass!`;
        users = [
            {
                name: 'Synthetic Donor One',
                email: `phase12-one-${marker}@example.invalid`,
                password,
                phone: '+15555550101',
                bloodGroup: 'O+',
                location: 'Synthetic Area One',
            },
            {
                name: 'Synthetic Donor Two',
                email: `phase12-two-${marker}@example.invalid`,
                password,
                phone: '+15555550102',
                bloodGroup: 'A+',
                location: 'Synthetic Area Two',
            },
        ];
        tokens = [];

        await t.test('health and readiness reflect connected database', async () => {
            const health = await request(app).get('/api/health');
            assert.equal(health.status, 200);
            assert.deepEqual(health.body, { status: 'ok' });

            const ready = await request(app).get('/api/ready');
            assert.equal(ready.status, 200);
            assert.deepEqual(ready.body, { status: 'ready' });
        });

        await t.test('registers synthetic users, stores hashes, and rejects duplicate email', async () => {
            for (const payload of users) {
                const response = await request(app).post('/api/users/signup').send(payload);
                addId(created.users, response.body?.user?.id);
                assert.equal(response.status, 201);
                assert.equal(Object.hasOwn(response.body.user, 'password'), false);
            }

            const storedUser = await User.findById(created.users[0]).select('+password');
            assert.ok(storedUser.password);
            assert.notEqual(storedUser.password, password);
            assert.equal(await bcrypt.compare(password, storedUser.password), true);

            const duplicate = await request(app).post('/api/users/signup').send(users[0]);
            assert.equal(duplicate.status, 409);
            assert.equal(Object.hasOwn(duplicate.body, 'password'), false);
        });

        await t.test('supports valid and invalid login and authenticated profile retrieval', async () => {
            for (let index = 0; index < users.length; index += 1) {
                const login = await request(app).post('/api/users/login').send({
                    email: users[index].email,
                    password: users[index].password,
                });
                assert.equal(login.status, 200);
                assert.equal(Object.hasOwn(login.body.user, 'password'), false);
                tokens[index] = login.body.token;
            }

            const invalidLogin = await request(app).post('/api/users/login').send({
                email: users[0].email,
                password: 'wrong-password-value',
            });
            assert.equal(invalidLogin.status, 401);

            const profile = await request(app).get('/api/users/me').set(authorization(tokens[0]));
            assert.equal(profile.status, 200);
            assert.equal(profile.body.user.id, created.users[0].toString());
            assert.equal(Object.hasOwn(profile.body.user, 'password'), false);
        });

        await t.test('protects profile updates and rejects protected fields and other-user updates', async () => {
            const update = await request(app)
                .put(`/api/users/update-user/${created.users[0]}`)
                .set(authorization(tokens[0]))
                .send({ name: 'Synthetic Donor One Updated' });
            assert.equal(update.status, 200);
            assert.equal(update.body.user.name, 'Synthetic Donor One Updated');

            const passwordUpdate = await request(app)
                .put(`/api/users/update-user/${created.users[0]}`)
                .set(authorization(tokens[0]))
                .send({ password: 'plaintext-not-allowed' });
            assert.equal(passwordUpdate.status, 400);
            const storedUser = await User.findById(created.users[0]).select('+password');
            assert.equal(await bcrypt.compare(users[0].password, storedUser.password), true);

            const roleEscalation = await request(app)
                .put(`/api/users/update-user/${created.users[0]}`)
                .set(authorization(tokens[0]))
                .send({ role: 'admin' });
            assert.equal(roleEscalation.status, 400);

            const crossUser = await request(app)
                .put(`/api/users/update-user/${created.users[0]}`)
                .set(authorization(tokens[1]))
                .send({ name: 'Unauthorized Update' });
            assert.equal(crossUser.status, 403);
        });

        await t.test('creates and reads a donor profile with private contact fields omitted', async () => {
            const spoofed = await request(app)
                .post('/api/donors/create-donor')
                .set(authorization(tokens[0]))
                .send({ user: created.users[1].toString(), availability: true });
            assert.equal(spoofed.status, 400);

            const createdDonor = await request(app)
                .post('/api/donors/create-donor')
                .set(authorization(tokens[0]))
                .send({ availability: true });
            addId(created.donors, createdDonor.body._id);
            assert.equal(createdDonor.status, 201);

            const donor = await request(app)
                .get(`/api/donors/${createdDonor.body._id}`)
                .set(authorization(tokens[0]));
            assert.equal(donor.status, 200);

            const directory = await request(app).get('/api/donors').set(authorization(tokens[1]));
            assert.equal(directory.status, 200);
            const serialized = JSON.stringify(directory.body);
            assert.equal(serialized.includes(users[0].email), false);
            assert.equal(serialized.includes(users[0].phone), false);
            assert.equal(serialized.includes(users[0].location), false);
        });

        await t.test('creates and reads blood requests and blocks spoofing/cross-user access', async () => {
            const spoofed = await request(app)
                .post('/api/requests/create-bloodReq')
                .set(authorization(tokens[0]))
                .send({
                    patientName: 'Synthetic Patient',
                    bloodGroup: 'O+',
                    units: 1,
                    hospital: 'Synthetic Hospital',
                    city: 'Synthetic City',
                    requester: created.users[1].toString(),
                });
            assert.equal(spoofed.status, 400);

            const response = await request(app)
                .post('/api/requests/create-bloodReq')
                .set(authorization(tokens[0]))
                .send({
                    patientName: 'Synthetic Patient',
                    bloodGroup: 'O+',
                    units: 1,
                    hospital: 'Synthetic Hospital',
                    city: 'Synthetic City',
                });
            addId(created.requests, response.body._id);
            assert.equal(response.status, 201);
            assert.equal(response.body.requester, created.users[0].toString());

            const readOwn = await request(app)
                .get(`/api/requests/${response.body._id}`)
                .set(authorization(tokens[0]));
            assert.equal(readOwn.status, 200);

            const readOther = await request(app)
                .get(`/api/requests/${response.body._id}`)
                .set(authorization(tokens[1]));
            assert.equal(readOther.status, 403);

            const updateOther = await request(app)
                .put(`/api/requests/update-bloodReq/${response.body._id}`)
                .set(authorization(tokens[1]))
                .send({ status: 'Completed' });
            assert.equal(updateOther.status, 403);
        });

        await t.test('creates and reads campaigns and rejects cross-user updates', async () => {
            const spoofed = await request(app)
                .post('/api/campaigns/create-campaign')
                .set(authorization(tokens[0]))
                .send({
                    title: 'Synthetic Drive',
                    date: '2030-01-01T10:00:00.000Z',
                    location: 'Synthetic Venue',
                    number: 12345,
                    organizer: created.users[1].toString(),
                });
            assert.equal(spoofed.status, 400);

            const response = await request(app)
                .post('/api/campaigns/create-campaign')
                .set(authorization(tokens[0]))
                .send({
                    title: 'Synthetic Drive',
                    date: '2030-01-01T10:00:00.000Z',
                    location: 'Synthetic Venue',
                    number: 12345,
                });
            addId(created.campaigns, response.body._id);
            assert.equal(response.status, 201);
            assert.equal(response.body.organizer, created.users[0].toString());

            const read = await request(app)
                .get(`/api/campaigns/${response.body._id}`)
                .set(authorization(tokens[1]));
            assert.equal(read.status, 200);
            assert.equal(JSON.stringify(read.body).includes(users[0].email), false);

            const updateOther = await request(app)
                .put(`/api/campaigns/update-campaign/${response.body._id}`)
                .set(authorization(tokens[1]))
                .send({ title: 'Unauthorized Campaign Change' });
            assert.equal(updateOther.status, 403);
        });

        await t.test('rejects invalid identifiers and payloads and enforces database schema indexes', async () => {
            const invalidId = await request(app)
                .get('/api/donors/not-a-valid-object-id')
                .set(authorization(tokens[0]));
            assert.equal(invalidId.status, 400);

            const invalidPayload = await request(app)
                .post('/api/requests/create-bloodReq')
                .set(authorization(tokens[0]))
                .send({
                    patientName: 'Synthetic Patient',
                    bloodGroup: 'X+',
                    units: -1,
                    hospital: 'Synthetic Hospital',
                    city: 'Synthetic City',
                });
            assert.equal(invalidPayload.status, 400);

            await assert.rejects(new BloodRequest({
                patientName: 'Synthetic Patient',
                bloodGroup: 'X+',
                units: 0,
                hospital: 'Synthetic Hospital',
                city: 'Synthetic City',
                requester: created.users[0],
            }).validate());

            const indexes = await User.collection.indexes();
            assert.ok(indexes.some((index) => index.unique && index.key.email === 1));
        });
    } finally {
        try {
            const cleanup = await Promise.allSettled([
                removeCreatedDocuments(Donor, created.donors),
                removeCreatedDocuments(BloodRequest, created.requests),
                removeCreatedDocuments(Campaign, created.campaigns),
                removeCreatedDocuments(User, created.users),
            ]);
            await disconnectDB();
            assert.equal(mongoose.connection.readyState, 0, 'integration suite must close the Mongoose connection');
            assert.ok(cleanup.every((result) => result.status === 'fulfilled'),
                'integration suite must remove every document it created');
        } finally {
            if (mongoose.connection.readyState !== 0) await disconnectDB();
        }
    }
});
