const mongoose = require('mongoose');

const bloodRequestSchema = new mongoose.Schema({
    patientName: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    bloodGroup: { type: String, required: true, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
    units: { type: Number, required: true, min: 1, max: 100 },
    hospital: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
    city: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    date: { type: Date, default: Date.now },
    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    
    status: { type: String, enum: ['Pending', 'Accepted', 'Completed'], default: 'Pending' },
}, { timestamps: true });



module.exports = mongoose.model('BloodRequest', bloodRequestSchema);
