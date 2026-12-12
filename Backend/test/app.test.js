const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const User = require('../src/model/User');
const { createTestApp, USER_ID, bearer, makeToken, mockAuthenticatedUser, mockMethod } = require('../support.cjs');

test('health is available and readiness reports unavailable database with 503', async () => {
    const app = createTestApp();
    const health = await request(app).get('/api/health');
    assert.equal(health.status, 200);
    assert.deepEqual(health.body, { status: 'ok' });

    const readiness = await request(app).get('/api/ready');
    assert.equal(readiness.status, 503);
    assert.deepEqual(readiness.body, { status: 'unavailable' });
});

test('unknown routes and malformed JSON have consistent client errors', async () => {
    const app = createTestApp();
    const missing = await request(app).get('/api/not-a-route');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'NOT_FOUND');

    const malformed = await request(app).post('/api/users/signup')
        .set('Content-Type', 'application/json')
        .send('{"broken":');
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.error.code, 'INVALID_JSON');
});

test('unexpected errors are generic and duplicate-key errors map to conflict', async (t) => {
    let lookup = 0;
    const restoreLookup = mockMethod(User, 'findById', () => {
        lookup += 1;
        if (lookup === 1) {
            const user = { _id: { toString: () => USER_ID } };
            return { select: async () => user, then: (resolve) => resolve(user) };
        }
        return Promise.reject(new Error('private database connection detail'));
    });
    t.after(restoreLookup);

    const unexpected = await request(createTestApp()).get('/api/users/me').set(bearer());
    assert.equal(unexpected.status, 500);
    assert.deepEqual(unexpected.body, {
        error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
    });
    assert.equal(JSON.stringify(unexpected.body).includes('private database'), false);

    const restoreCreate = mockMethod(User, 'create', async () => {
        const duplicate = new Error('private duplicate index details');
        duplicate.code = 11000;
        throw duplicate;
    });
    t.after(restoreCreate);
    const duplicate = await request(createTestApp()).post('/api/users/signup').send({
        name: 'Test User',
        email: 'duplicate@example.test',
        password: 'strong-password-123',
        phone: '+15551234567',
        bloodGroup: 'O+',
    });
    assert.equal(duplicate.status, 409);
    assert.deepEqual(duplicate.body, {
        error: { code: 'DUPLICATE_RESOURCE', message: 'A resource with that unique value already exists' },
    });
});

test('oversized JSON requests return a safe 413 response', async () => {
    const response = await request(createTestApp())
        .post('/api/users/signup')
        .set('Content-Type', 'application/json')
        .send({ name: 'x'.repeat(11 * 1024) });
    assert.equal(response.status, 413);
    assert.deepEqual(response.body.error, {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds the allowed size',
    });
});

test('security headers are set and untrusted CORS origins are not allowed', async () => {
    const response = await request(createTestApp()).get('/api/health')
        .set('Origin', 'https://untrusted.invalid');
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
    assert.equal(response.headers['access-control-allow-origin'], undefined);
});

test('all resource reads and writes require an Authorization bearer token', async () => {
    const app = createTestApp();
    for (const [method, path] of [
        ['get', '/api/donors'],
        ['get', '/api/requests'],
        ['get', '/api/campaigns'],
        ['post', '/api/donors/create-donor'],
        ['post', '/api/requests/create-bloodReq'],
        ['post', '/api/campaigns/create-campaign'],
        ['put', '/api/donors/update-donor/507f1f77bcf86cd799439011'],
        ['put', '/api/requests/update-bloodReq/507f1f77bcf86cd799439011'],
        ['put', '/api/campaigns/update-campaign/507f1f77bcf86cd799439011'],
    ]) {
        const response = await request(app)[method](path).send({});
        assert.equal(response.status, 401, `${method.toUpperCase()} ${path}`);
    }
});

test('missing, malformed, invalid, expired, and query-string tokens are rejected', async () => {
    const app = createTestApp();
    const noToken = await request(app).get('/api/users/me');
    assert.equal(noToken.status, 401);

    const invalidSignature = require('jsonwebtoken').sign(
        { userId: USER_ID },
        'different-test-signing-secret-that-is-long-enough',
        { algorithm: 'HS256' },
    );
    for (const token of ['not-a-jwt', '', invalidSignature]) {
        const response = await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`);
        assert.equal(response.status, 401);
    }

    const expired = require('jsonwebtoken').sign({ userId: USER_ID }, app.locals.config.JWT_SECRETKEY, {
        algorithm: 'HS256', expiresIn: -1,
    });
    const expiredResponse = await request(app).get('/api/users/me').set(bearer(expired));
    assert.equal(expiredResponse.status, 401);

    const queryToken = await request(app).get(`/api/users/me?token=${encodeURIComponent(makeToken())}`);
    assert.equal(queryToken.status, 401);
});

test('valid access token resolves current user; deleted user tokens are rejected', async (t) => {
    const restore = mockAuthenticatedUser('507f191e810c19729de860ea');
    t.after(restore);
    const response = await request(createTestApp()).get('/api/users/me')
        .set(bearer(makeToken('507f191e810c19729de860ea')));
    assert.equal(response.status, 200);

    restore();
    const restoreMissing = mockMethod(User, 'findById', () => ({ select: async () => null }));
    t.after(restoreMissing);
    const missing = await request(createTestApp()).get('/api/users/me').set(bearer());
    assert.equal(missing.status, 401);
});

test('readiness reports ready when the database availability check succeeds', async () => {
    const response = await request(createTestApp({ isDatabaseReady: () => true })).get('/api/ready');
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { status: 'ready' });
});
