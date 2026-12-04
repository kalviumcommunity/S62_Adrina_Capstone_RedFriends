const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const getConfig = (env = process.env) => {
    const port = Number(env.PORT || 8000);
    const nodeEnv = env.NODE_ENV || 'development';
    const origins = env.CORS_ORIGINS
        ? env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
        : nodeEnv === 'production' ? [] : ['http://localhost:5173'];

    return {
        DB_URL: env.DB_URL,
        JWT_SECRETKEY: env.JWT_SECRETKEY,
        PORT: port,
        NODE_ENV: nodeEnv,
        CORS_ORIGINS: origins,
        JSON_BODY_LIMIT: '10kb',
        IS_PRODUCTION: nodeEnv === 'production',
    };
};

const validateConfig = (env = process.env) => {
    const config = getConfig(env);
    const missing = ['DB_URL', 'JWT_SECRETKEY'].filter((key) => !env[key]?.trim());

    if (missing.length) {
        throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
    if (config.IS_PRODUCTION && !config.CORS_ORIGINS.length) {
        throw new Error('CORS_ORIGINS is required in production');
    }

    if (config.JWT_SECRETKEY.length < 32) {
        throw new Error('JWT_SECRETKEY must be at least 32 characters long');
    }

    if (!Number.isInteger(config.PORT) || config.PORT < 1 || config.PORT > 65535) {
        throw new Error('PORT must be an integer between 1 and 65535');
    }

    let databaseUrl;
    try {
        databaseUrl = new URL(config.DB_URL);
    } catch {
        throw new Error('DB_URL must be a valid MongoDB connection URL');
    }

    if (!['mongodb:', 'mongodb+srv:'].includes(databaseUrl.protocol)) {
        throw new Error('DB_URL must use the mongodb or mongodb+srv protocol');
    }

    for (const origin of config.CORS_ORIGINS) {
        try {
            const parsedOrigin = new URL(origin);
            if (!['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== origin) {
                throw new Error();
            }
        } catch {
            throw new Error('CORS_ORIGINS must contain comma-separated HTTP or HTTPS origins');
        }
    }

    return config;
};

module.exports = { getConfig, validateConfig };
