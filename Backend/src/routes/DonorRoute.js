const express = require('express');
const authMiddleware = require('../Middlewares/authMiddleware');
const requireOwner = require('../Middlewares/requireOwner');
const DonorModel = require('../model/Donor');
const asyncHandler = require('../utils/asyncHandler');
const {
    getAllDonors,
    getDonorById,
    createDonor,
    updateDonor,
} = require('../controllers/donorController');

const router = express.Router();
router.use(authMiddleware);
router.get('/', asyncHandler(getAllDonors));
router.get('/:id', asyncHandler(getDonorById));
router.post('/create-donor', asyncHandler(createDonor));
router.put('/update-donor/:id', requireOwner(DonorModel, 'user'), asyncHandler(updateDonor));

module.exports = router;
