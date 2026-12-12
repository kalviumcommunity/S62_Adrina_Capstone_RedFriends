const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const userRoutes = require('./routes/UserRoute');
const donorRoutes = require('./routes/DonorRoute');
const campaignRoutes = require('./routes/CampaignRoute');
const bloodRequestRoutes = require('./routes/BloodRequestRoute');
const { validateConfig } = require('./config/config');
const { errorHandler, notFoundHandler } = require('./Middlewares/errorMiddleware');

const createApp = (config = validateConfig(), { isDatabaseReady = () => mongoose.connection.readyState === 1 } = {}) => {
    const app = express();
    app.locals.config = config;
    app.disable('x-powered-by');
    app.use(helmet());
    app.use(cors({
        origin(origin, callback) {
            if (!origin || config.CORS_ORIGINS.includes(origin)) return callback(null, true);
            return callback(null, false);
        },
        credentials: false,
    }));
    app.use(express.json({ limit: config.JSON_BODY_LIMIT }));
    app.use(express.urlencoded({ extended: false, limit: config.JSON_BODY_LIMIT, parameterLimit: 50 }));
    app.use((req, res, next) => {
        const startedAt = Date.now();
        const requestPath = req.path;
        res.on('finish', () => {
            console.info(`${req.method} ${requestPath} ${res.statusCode} ${Date.now() - startedAt}ms`);
        });
        next();
    });

    const generalLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: config.NODE_ENV === 'test' ? 10000 : 300,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
    });
    const authLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: config.NODE_ENV === 'test' ? 10000 : 10,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts' } },
    });

    app.get('/api/health', (req, res) => res.status(200).json({ status: 'ok' }));
    app.get('/api/ready', (req, res) => {
        const ready = isDatabaseReady();
        return res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
    });

    app.use('/api', generalLimiter);
    app.use('/api/users', userRoutes({ authLimiter }));
    app.use('/api/donors', donorRoutes);
    app.use('/api/campaigns', campaignRoutes);
    app.use('/api/requests', bloodRequestRoutes);

    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
};

module.exports = createApp;
