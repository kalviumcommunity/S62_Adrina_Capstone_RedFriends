const express = require('express');
const authMiddleware = require('../Middlewares/authMiddleware');
const requireOwner = require('../Middlewares/requireOwner');
const BloodRequestModel = require('../model/BloodRequest');
const asyncHandler = require('../utils/asyncHandler');
const {
    getAllRequests,
    getRequestById,
    createBloodRequest,
    updateBloodRequest,
} = require('../controllers/bloodRequestController');

const router = express.Router();
router.use(authMiddleware);
router.get('/', asyncHandler(getAllRequests));
router.get('/:id', requireOwner(BloodRequestModel, 'requester'), asyncHandler(getRequestById));
router.post('/create-bloodReq', asyncHandler(createBloodRequest));
router.put('/update-bloodReq/:id', requireOwner(BloodRequestModel, 'requester'), asyncHandler(updateBloodRequest));

module.exports = router;
