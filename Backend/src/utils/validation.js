const mongoose = require('mongoose');
const AppError = require('./AppError');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const validationError = (message) => new AppError(400, 'VALIDATION_ERROR', message);

const assertPlainObject = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
        throw validationError('A JSON object is required');
    }
};

const assertAllowedFields = (body, allowedFields) => {
    assertPlainObject(body);
    const unexpected = Object.keys(body).find((field) => !allowedFields.includes(field));
    if (unexpected) {
        throw validationError(`Field '${unexpected}' is not allowed`);
    }
    if (!Object.keys(body).length) {
        throw validationError('At least one field is required');
    }
};

const readString = (value, field, { required = false, min = 1, max = 200 } = {}) => {
    if (value === undefined && !required) return undefined;
    if (typeof value !== 'string') throw validationError(`${field} must be a string`);
    const normalized = value.trim();
    if (normalized.length < min || normalized.length > max) {
        throw validationError(`${field} must be between ${min} and ${max} characters`);
    }
    return normalized;
};

const readEmail = (value) => {
    const email = readString(value, 'email', { required: true, max: 254 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw validationError('A valid email address is required');
    }
    return email;
};

const readPassword = (value) => {
    if (typeof value !== 'string') throw validationError('Password must be a string');
    const byteLength = Buffer.byteLength(value, 'utf8');
    if (byteLength < 12 || byteLength > 72) {
        throw validationError('Password must be between 12 and 72 UTF-8 bytes');
    }
    return value;
};

const readBloodGroup = (value) => {
    if (!BLOOD_GROUPS.includes(value)) {
        throw validationError('Blood group must be one of the supported ABO/Rh values');
    }
    return value;
};

const readBoolean = (value, field) => {
    if (typeof value !== 'boolean') throw validationError(`${field} must be a boolean`);
    return value;
};

const readDate = (value, field, { required = false, notFuture = false } = {}) => {
    if (value === undefined && !required) return undefined;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw validationError(`${field} must be a valid date`);
    if (notFuture && date.getTime() > Date.now()) {
        throw validationError(`${field} cannot be in the future`);
    }
    return date;
};

const readPositiveInteger = (value, field, { required = false, max = Number.MAX_SAFE_INTEGER } = {}) => {
    if (value === undefined && !required) return undefined;
    if (!Number.isSafeInteger(value) || value <= 0 || value > max) {
        throw validationError(`${field} must be a positive integer`);
    }
    return value;
};

const readPhone = (value) => {
    const phone = readString(value, 'phone', { required: true, min: 7, max: 20 });
    if (!/^\+?[0-9\s()-]+$/.test(phone)) throw validationError('A valid phone number is required');
    return phone;
};

const readObjectId = (value, field = 'id') => {
    if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value) ||
        !mongoose.Types.ObjectId.isValid(value)) {
        throw new AppError(400, 'INVALID_ID', `Invalid ${field}`);
    }
    return value;
};

module.exports = {
    BLOOD_GROUPS,
    assertAllowedFields,
    assertPlainObject,
    readBloodGroup,
    readBoolean,
    readDate,
    readEmail,
    readObjectId,
    readPhone,
    readPositiveInteger,
    readString,
    readPassword,
};
