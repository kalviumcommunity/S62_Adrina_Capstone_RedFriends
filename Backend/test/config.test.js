const test = require('node:test');
const assert = require('node:assert/strict');
const { validateConfig } = require('../src/config/config');
const { createTestApp } = require('../support.cjs');

const valid = {
    DB_URL: 'mongodb://127.0.0.1:27017/redfriends_test',
    JWT_SECRETKEY: 'a-safe-test-secret-that-is-at-least-32-characters',
    PORT: '8000',
    NODE_ENV: 'test',
};

test('application can be imported without starting a server or connecting to MongoDB', () => {
    assert.equal(typeof createTestApp(), 'function');
});

test('configuration rejects missing secrets and invalid database URLs', () => {
    assert.throws(() => validateConfig({ ...valid, DB_URL: '' }), /DB_URL/);
    assert.throws(() => validateConfig({ ...valid, JWT_SECRETKEY: 'short' }), /32 characters/);
    assert.throws(() => validateConfig({ ...valid, DB_URL: 'https://example.invalid' }), /mongodb/i);
});

test('configuration validates port and explicit CORS origins', () => {
    assert.throws(() => validateConfig({ ...valid, PORT: '70000' }), /PORT/);
    assert.throws(() => validateConfig({ ...valid, CORS_ORIGINS: 'https://example.invalid/path' }), /CORS_ORIGINS/);
    assert.throws(() => validateConfig({ ...valid, NODE_ENV: 'production' }), /CORS_ORIGINS/);
});
