const test = require('node:test');
const assert = require('node:assert/strict');
const { REMOTE_APPROVAL, validateIntegrationTarget } = require('./target.cjs');

const localEnv = {
    TEST_DB_URL: 'mongodb://127.0.0.1:27017/redfriends_test_local',
    TEST_DB_NAME: 'redfriends_test_local',
    TEST_DB_CONFIRMATION: 'redfriends_test_local',
};

test('requires a separately named and explicitly confirmed test database', () => {
    assert.throws(() => validateIntegrationTarget({}), /TEST_DB_URL/);
    assert.throws(() => validateIntegrationTarget({
        ...localEnv,
        TEST_DB_URL: 'mongodb://127.0.0.1:27017/redfriends_dev',
    }), /confirmed/);
    assert.throws(() => validateIntegrationTarget({
        ...localEnv,
        TEST_DB_CONFIRMATION: 'redfriends_test_other',
    }), /confirmed/);
    assert.throws(() => validateIntegrationTarget({
        ...localEnv,
        DB_URL: localEnv.TEST_DB_URL,
    }), /must not target DB_URL/);
    assert.throws(() => validateIntegrationTarget({
        ...localEnv,
        TEST_DB_URL: 'mongodb://127.0.0.1:27017/redfriends_test_local?appName=other',
        DB_URL: localEnv.TEST_DB_URL,
    }), /must not target DB_URL/);
    assert.throws(() => validateIntegrationTarget({
        ...localEnv,
        TEST_DB_URL: 'mongodb://localhost/redfriends_test_local',
        DB_URL: localEnv.TEST_DB_URL,
    }), /must not target DB_URL/);
});

test('rejects remote targets unless explicitly approved and confirmed', () => {
    const atlasEnv = {
        ...localEnv,
        TEST_DB_URL: 'mongodb+srv://example.mongodb.net/redfriends_test_atlas',
        TEST_DB_NAME: 'redfriends_test_atlas',
        TEST_DB_CONFIRMATION: 'redfriends_test_atlas',
    };
    assert.throws(() => validateIntegrationTarget(atlasEnv), /explicit approval/);
    assert.equal(validateIntegrationTarget({
        ...atlasEnv,
        REMOTE_TEST_DB_APPROVAL: REMOTE_APPROVAL,
    }).isLocal, false);
});

test('accepts a confirmed isolated local target without returning URL credentials', () => {
    const target = validateIntegrationTarget(localEnv);
    assert.deepEqual(target, {
        uri: localEnv.TEST_DB_URL,
        databaseName: 'redfriends_test_local',
        isLocal: true,
    });
});
