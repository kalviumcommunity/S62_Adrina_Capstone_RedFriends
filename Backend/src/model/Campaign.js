const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    date: { type: Date, required: true },
    location: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    
    description: { type: String, maxlength: 2000 },
    number:{type:Number,required:true,min:1}
}, { timestamps: true });

module.exports = mongoose.model('Campaign', campaignSchema);
