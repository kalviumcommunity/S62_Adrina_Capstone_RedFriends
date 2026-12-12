const jwt = require('jsonwebtoken');
const UserModel = require('../model/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const authMiddleware = asyncHandler(async (req, res, next) => {
    const authorization = req.get('authorization');
    const match = authorization && authorization.match(/^Bearer ([^\s]+)$/i);
    if (!match) {
        return next(new AppError(401, 'UNAUTHENTICATED', 'A bearer access token is required'));
    }

    let payload;
    try {
        payload = jwt.verify(match[1], req.app.locals.config.JWT_SECRETKEY, {
            algorithms: ['HS256'],
        });
    } catch {
        return next(new AppError(401, 'UNAUTHENTICATED', 'Access token is invalid or expired'));
    }

    if (!payload || typeof payload.userId !== 'string' ||
        !/^[a-f\d]{24}$/i.test(payload.userId)) {
        return next(new AppError(401, 'UNAUTHENTICATED', 'Access token identity is invalid'));
    }

    const user = await UserModel.findById(payload.userId).select('_id');
    if (!user) {
        return next(new AppError(401, 'UNAUTHENTICATED', 'Access token identity is invalid'));
    }

    req.user = { id: user._id.toString() };
    return next();
});

module.exports = authMiddleware;
