const express = require('express');
const authMiddleware = require('../Middlewares/authMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const {
    getCurrentUser,
    getUserById,
    signup,
    login,
    updateUser,
} = require('../controllers/userController');

const createUserRoutes = ({ authLimiter }) => {
    const router = express.Router();

    router.post('/signup', authLimiter, asyncHandler(signup));
    router.post('/login', authLimiter, asyncHandler(login));
    router.get('/me', authMiddleware, asyncHandler(getCurrentUser));
    router.get('/:id', authMiddleware, asyncHandler(getUserById));
    router.put('/update-user/:id', authMiddleware, asyncHandler(updateUser));

    return router;
};

module.exports = createUserRoutes;
