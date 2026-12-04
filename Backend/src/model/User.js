const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    email: { type: String, unique: true, required: true, lowercase: true, trim: true, maxlength: 254 },
    password: { type: String, required: true, select: false },
    phone: { type: String, required: true },
    bloodGroup: { type: String, required: true, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
    location: { type: String, maxlength: 200 },
    isDonor: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
