const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const TEST_DATABASE_PREFIX = 'redfriends_test_';
const REMOTE_APPROVAL = 'approved-for-isolated-test-database';

const normalizeHost = (hostname) => {
    const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    return LOCAL_HOSTS.has(host) ? 'loopback' : host;
};

const validateIntegrationTarget = (env = process.env) => {
    const uri = env.TEST_DB_URL?.trim();
    const expectedDatabaseName = env.TEST_DB_NAME?.trim();
    const confirmation = env.TEST_DB_CONFIRMATION?.trim();

    if (!uri || !expectedDatabaseName || !confirmation) {
        throw new Error('Set TEST_DB_URL, TEST_DB_NAME, and TEST_DB_CONFIRMATION to run database integration tests');
    }

    let parsed;
    try {
        parsed = new URL(uri);
    } catch {
        throw new Error('TEST_DB_URL must be a valid MongoDB connection URL');
    }

    if (!['mongodb:', 'mongodb+srv:'].includes(parsed.protocol)) {
        throw new Error('TEST_DB_URL must use mongodb or mongodb+srv');
    }

    const actualDatabaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    if (!actualDatabaseName || actualDatabaseName !== expectedDatabaseName ||
        confirmation !== expectedDatabaseName ||
        !new RegExp(`^${TEST_DATABASE_PREFIX}[A-Za-z0-9_-]+$`).test(actualDatabaseName)) {
        throw new Error(`TEST_DB_URL must target the confirmed ${TEST_DATABASE_PREFIX}<unique-name> database`);
    }

    if (env.DB_URL) {
        let configuredDatabase;
        try {
            configuredDatabase = new URL(env.DB_URL);
        } catch {
            configuredDatabase = undefined;
        }
        if (configuredDatabase) {
            const sameTarget = normalizeHost(configuredDatabase.hostname) === normalizeHost(parsed.hostname) &&
                decodeURIComponent(configuredDatabase.pathname.replace(/^\/+/, '')) === actualDatabaseName;
            if (uri === env.DB_URL || sameTarget) {
                throw new Error('TEST_DB_URL must not target DB_URL');
            }
        }
    }

    const hostname = normalizeHost(parsed.hostname);
    if (hostname !== 'loopback' && env.REMOTE_TEST_DB_APPROVAL !== REMOTE_APPROVAL) {
        throw new Error('Remote test targets require explicit approval through REMOTE_TEST_DB_APPROVAL');
    }

    return { uri, databaseName: actualDatabaseName, isLocal: hostname === 'loopback' };
};

module.exports = { REMOTE_APPROVAL, validateIntegrationTarget };
