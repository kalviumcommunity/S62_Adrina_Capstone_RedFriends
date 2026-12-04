const AppError = require('../utils/AppError');

const notFoundHandler = (req, res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Route not found'));
};

const errorHandler = (error, req, res, next) => {
    if (res.headersSent) return next(error);

    let statusCode = error.statusCode || error.status || 500;
    let code = error.code || 'INTERNAL_ERROR';
    let message = error.message;

    if (error.type === 'entity.parse.failed') {
        statusCode = 400;
        code = 'INVALID_JSON';
        message = 'Request body contains invalid JSON';
    } else if (error.type === 'entity.too.large') {
        statusCode = 413;
        code = 'PAYLOAD_TOO_LARGE';
        message = 'Request body exceeds the allowed size';
    } else if (error.name === 'CastError') {
        statusCode = 400;
        code = 'INVALID_ID';
        message = 'Invalid resource identifier';
    } else if (error.name === 'ValidationError') {
        statusCode = 400;
        code = 'VALIDATION_ERROR';
        message = 'Request data failed validation';
    } else if (error.code === 11000) {
        statusCode = 409;
        code = 'DUPLICATE_RESOURCE';
        message = 'A resource with that unique value already exists';
    } else if (statusCode === 429) {
        code = 'RATE_LIMITED';
        message = 'Too many requests';
    }

    if (statusCode >= 500) {
        code = 'INTERNAL_ERROR';
        message = 'An unexpected error occurred';
        if (process.env.NODE_ENV !== 'test') {
            console.error(`Request failed with status ${statusCode}`);
        }
    }

    return res.status(statusCode).json({ error: { code, message } });
};

module.exports = { errorHandler, notFoundHandler };
