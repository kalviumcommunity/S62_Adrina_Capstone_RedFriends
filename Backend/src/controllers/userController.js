const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const UserModel = require('../model/User');
const AppError = require('../utils/AppError');
const {
    assertAllowedFields,
    readBloodGroup,
    readEmail,
    readObjectId,
    readPassword,
    readPhone,
    readString,
} = require('../utils/validation');

const publicUser = (user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    bloodGroup: user.bloodGroup,
    location: user.location,
    isDonor: user.isDonor,
});

const getCurrentUser = async (req, res) => {
    const user = await UserModel.findById(req.user.id);
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    return res.status(200).json({ user: publicUser(user) });
};

const getUserById = async (req, res) => {
    readObjectId(req.params.id, 'user ID');
    if (req.params.id !== req.user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You may only access your own profile');
    }
    return getCurrentUser(req, res);
};

const signup = async (req, res) => {
    assertAllowedFields(req.body, ['name', 'email', 'password', 'phone', 'bloodGroup', 'location', 'isDonor']);
    const name = readString(req.body.name, 'name', { required: true, max: 100 });
    const email = readEmail(req.body.email);
    const password = readPassword(req.body.password);
    const phone = readPhone(req.body.phone);
    const bloodGroup = readBloodGroup(req.body.bloodGroup);
    const location = req.body.location === undefined
        ? undefined
        : readString(req.body.location, 'location', { max: 200 });
    if (req.body.isDonor !== undefined && typeof req.body.isDonor !== 'boolean') {
        throw new AppError(400, 'VALIDATION_ERROR', 'isDonor must be a boolean');
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await UserModel.create({
        name, email, password: hashedPassword, phone, bloodGroup, location,
        ...(req.body.isDonor === undefined ? {} : { isDonor: req.body.isDonor }),
    });

    return res.status(201).json({ message: 'User registered successfully', user: publicUser(user) });
};

const login = async (req, res) => {
    assertAllowedFields(req.body, ['email', 'password']);
    const email = readEmail(req.body.email);
    if (typeof req.body.password !== 'string' || !req.body.password.length) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Password is required');
    }
    const user = await UserModel.findOne({ email }).select('+password');
    const isMatch = user && await bcrypt.compare(req.body.password, user.password);
    if (!isMatch) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password');
    }

    const token = jwt.sign(
        { userId: user._id.toString() },
        req.app.locals.config.JWT_SECRETKEY,
        { expiresIn: '1h', algorithm: 'HS256' },
    );
    return res.status(200).json({ message: 'Login successful', token, user: publicUser(user) });
};

const updateUser = async (req, res) => {
    readObjectId(req.params.id, 'user ID');
    if (req.params.id !== req.user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You may only update your own profile');
    }
    assertAllowedFields(req.body, ['name', 'phone', 'bloodGroup', 'location']);

    const updates = {};
    if (req.body.name !== undefined) updates.name = readString(req.body.name, 'name', { required: true, max: 100 });
    if (req.body.phone !== undefined) updates.phone = readPhone(req.body.phone);
    if (req.body.bloodGroup !== undefined) updates.bloodGroup = readBloodGroup(req.body.bloodGroup);
    if (req.body.location !== undefined) updates.location = readString(req.body.location, 'location', { max: 200 });

    const user = await UserModel.findByIdAndUpdate(req.user.id, updates, {
        new: true, runValidators: true, context: 'query',
    });
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    return res.status(200).json({ message: 'User updated successfully', user: publicUser(user) });
};

module.exports = { getCurrentUser, getUserById, signup, login, updateUser };
