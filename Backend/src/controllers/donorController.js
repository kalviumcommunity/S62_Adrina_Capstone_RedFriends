const DonorModel = require('../model/Donor');
const UserModel = require('../model/User');
const AppError = require('../utils/AppError');
const { assertAllowedFields, readBoolean, readDate } = require('../utils/validation');

const DONOR_PROJECTION = 'name bloodGroup';

const donorResponse = (donor) => {
    const user = donor.user && typeof donor.user === 'object'
        ? {
            ...(donor.user._id ? { _id: donor.user._id } : {}),
            name: donor.user.name,
            bloodGroup: donor.user.bloodGroup,
        }
        : donor.user;
    return {
        _id: donor._id,
        ...(user ? { user } : {}),
        ...(donor.lastDonationDate ? { lastDonationDate: donor.lastDonationDate } : {}),
        availability: donor.availability,
        ...(donor.createdAt ? { createdAt: donor.createdAt } : {}),
        ...(donor.updatedAt ? { updatedAt: donor.updatedAt } : {}),
    };
};

const getAllDonors = async (req, res) => {
    const donors = await DonorModel.find()
        .select('user lastDonationDate availability')
        .populate('user', DONOR_PROJECTION);
    return res.status(200).json(donors.map(donorResponse));
};

const getDonorById = async (req, res) => {
    const donor = await DonorModel.findById(req.params.id)
        .select('user lastDonationDate availability')
        .populate('user', DONOR_PROJECTION);
    if (!donor) throw new AppError(404, 'NOT_FOUND', 'Donor not found');
    return res.status(200).json(donorResponse(donor));
};

const createDonor = async (req, res) => {
    assertAllowedFields(req.body, ['lastDonationDate', 'availability']);
    const user = await UserModel.findById(req.user.id).select('_id');
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    if (await DonorModel.exists({ user: req.user.id })) {
        throw new AppError(409, 'DUPLICATE_RESOURCE', 'A donor profile already exists');
    }

    const donor = await DonorModel.create({
        user: req.user.id,
        ...(req.body.lastDonationDate === undefined
            ? {}
            : { lastDonationDate: readDate(req.body.lastDonationDate, 'lastDonationDate', { notFuture: true }) }),
        ...(req.body.availability === undefined
            ? {}
            : { availability: readBoolean(req.body.availability, 'availability') }),
    });
    return res.status(201).json(donorResponse(donor));
};

const updateDonor = async (req, res) => {
    assertAllowedFields(req.body, ['lastDonationDate', 'availability']);
    const updates = {};
    if (req.body.lastDonationDate !== undefined) {
        updates.lastDonationDate = readDate(req.body.lastDonationDate, 'lastDonationDate', { notFuture: true });
    }
    if (req.body.availability !== undefined) updates.availability = readBoolean(req.body.availability, 'availability');

    const donor = await DonorModel.findByIdAndUpdate(req.params.id, updates, {
        new: true, runValidators: true, context: 'query',
    }).select('user lastDonationDate availability');
    if (!donor) throw new AppError(404, 'NOT_FOUND', 'Donor not found');
    return res.status(200).json(donorResponse(donor));
};

module.exports = { getAllDonors, getDonorById, createDonor, updateDonor };
