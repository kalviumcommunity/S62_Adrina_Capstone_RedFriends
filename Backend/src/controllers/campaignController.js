const CampaignModel = require('../model/Campaign');
const AppError = require('../utils/AppError');
const {
    assertAllowedFields,
    readDate,
    readPositiveInteger,
    readString,
} = require('../utils/validation');

const CREATE_FIELDS = ['title', 'date', 'location', 'description', 'number'];
const CAMPAIGN_PROJECTION = 'title date location description number organizer createdAt updatedAt';

const validateCampaign = (body, { partial = false } = {}) => {
    const campaign = {};
    for (const [field, max] of [['title', 120], ['location', 200], ['description', 2000]]) {
        if (body[field] !== undefined || (!partial && field !== 'description')) {
            campaign[field] = readString(body[field], field, {
                required: !partial && field !== 'description',
                ...(field === 'description' ? { min: 0 } : {}),
                max,
            });
        }
    }
    if (body.date !== undefined || !partial) campaign.date = readDate(body.date, 'date', { required: !partial });
    if (body.number !== undefined || !partial) {
        campaign.number = readPositiveInteger(body.number, 'number', { required: !partial });
    }
    return campaign;
};

const getAllCampaigns = async (req, res) => {
    const campaigns = await CampaignModel.find()
        .select(CAMPAIGN_PROJECTION)
        .populate('organizer', 'name');
    return res.status(200).json(campaigns);
};

const getCampaignById = async (req, res) => {
    const campaign = await CampaignModel.findById(req.params.id)
        .select(CAMPAIGN_PROJECTION)
        .populate('organizer', 'name');
    if (!campaign) throw new AppError(404, 'NOT_FOUND', 'Campaign not found');
    return res.status(200).json(campaign);
};

const createCampaign = async (req, res) => {
    assertAllowedFields(req.body, CREATE_FIELDS);
    const campaign = validateCampaign(req.body);
    const created = await CampaignModel.create({ ...campaign, organizer: req.user.id });
    return res.status(201).json(created);
};

const updateCampaign = async (req, res) => {
    assertAllowedFields(req.body, CREATE_FIELDS);
    const updates = validateCampaign(req.body, { partial: true });
    const campaign = await CampaignModel.findByIdAndUpdate(req.params.id, updates, {
        new: true, runValidators: true, context: 'query',
    }).select(CAMPAIGN_PROJECTION);
    if (!campaign) throw new AppError(404, 'NOT_FOUND', 'Campaign not found');
    return res.status(200).json(campaign);
};

module.exports = { getAllCampaigns, getCampaignById, createCampaign, updateCampaign };
