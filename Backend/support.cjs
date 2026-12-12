const assert = require('node:assert/strict');
const createApp = require('./src/app');
const User = require('./src/model/User');

const TEST_SECRET = 'test-secret-key-that-is-at-least-32-characters-long';
const USER_ID = '507f1f77bcf86cd799439011';
const OTHER_ID = '507f191e810c19729de860ea';
const config = {
    DB_URL: 'mongodb://127.0.0.1:27017/redfriends_test',
    JWT_SECRETKEY: TEST_SECRET,
    PORT: 8000,
    NODE_ENV: 'test',
    CORS_ORIGINS: ['http://localhost:5173'],
    JSON_BODY_LIMIT: '10kb',
    IS_PRODUCTION: false,
};

const createTestApp = (dependencies) => createApp(config, dependencies);
const makeToken = (userId = USER_ID, options = {}) =>
    require('jsonwebtoken').sign({ userId }, TEST_SECRET, { algorithm: 'HS256', expiresIn: '1h', ...options });

const mockMethod = (object, key, implementation) => {
    const original = object[key];
    object[key] = implementation;
    return () => { object[key] = original; };
};

const mockAuthenticatedUser = (id = USER_ID) => mockMethod(User, 'findById', (queriedId) => {
    assert.equal(queriedId.toString(), id);
    const user = { _id: { toString: () => id }, role: undefined };
    return {
        select: async () => user,
        then: (resolve, reject) => Promise.resolve(user).then(resolve, reject),
    };
});

const bearer = (token = makeToken()) => ({ Authorization: `Bearer ${token}` });

module.exports = {
    OTHER_ID,
    USER_ID,
    bearer,
    createTestApp,
    makeToken,
    mockAuthenticatedUser,
    mockMethod,
};
