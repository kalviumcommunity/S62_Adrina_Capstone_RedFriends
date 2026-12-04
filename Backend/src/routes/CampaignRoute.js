const express = require('express');
const authMiddleware = require('../Middlewares/authMiddleware');
const requireOwner = require('../Middlewares/requireOwner');
const CampaignModel = require('../model/Campaign');
const asyncHandler = require('../utils/asyncHandler');
const {
    getAllCampaigns,
    getCampaignById,
    createCampaign,
    updateCampaign,
} = require('../controllers/campaignController');

const router = express.Router();
router.use(authMiddleware);
router.get('/', asyncHandler(getAllCampaigns));
router.get('/:id', asyncHandler(getCampaignById));
router.post('/create-campaign', asyncHandler(createCampaign));
router.put('/update-campaign/:id', requireOwner(CampaignModel, 'organizer'), asyncHandler(updateCampaign));

module.exports = router;
