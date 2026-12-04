const BloodRequestModel = require('../model/BloodRequest');
const AppError = require('../utils/AppError');
const {
    assertAllowedFields,
    readBloodGroup,
    readDate,
    readPositiveInteger,
    readString,
} = require('../utils/validation');

const REQUEST_FIELDS = ['patientName', 'bloodGroup', 'units', 'hospital', 'city', 'date'];
const UPDATE_FIELDS = [...REQUEST_FIELDS, 'status'];
const STATUSES = ['Pending', 'Accepted', 'Completed'];
const REQUEST_PROJECTION = 'patientName bloodGroup units hospital city date status requester createdAt updatedAt';

const validateRequest = (body, { partial = false } = {}) => {
    const request = {};
    for (const field of ['patientName', 'hospital', 'city']) {
        if (body[field] !== undefined || !partial) {
            request[field] = readString(body[field], field, { required: !partial, max: field === 'patientName' ? 100 : 200 });
        }
    }
    if (body.bloodGroup !== undefined || !partial) request.bloodGroup = readBloodGroup(body.bloodGroup);
    if (body.units !== undefined || !partial) {
        request.units = readPositiveInteger(body.units, 'units', { required: !partial, max: 100 });
    }
    if (body.date !== undefined) request.date = readDate(body.date, 'date');
    return request;
};

const getAllRequests = async (req, res) => {
    const requests = await BloodRequestModel.find({ requester: req.user.id })
        .select(REQUEST_PROJECTION)
        .populate('requester', 'name');
    return res.status(200).json(requests);
};

const getRequestById = async (req, res) => {
    const request = await BloodRequestModel.findById(req.params.id)
        .select(REQUEST_PROJECTION)
        .populate('requester', 'name');
    if (!request) throw new AppError(404, 'NOT_FOUND', 'Request not found');
    return res.status(200).json(request);
};

const createBloodRequest = async (req, res) => {
    assertAllowedFields(req.body, REQUEST_FIELDS);
    const request = validateRequest(req.body);
    const created = await BloodRequestModel.create({ ...request, requester: req.user.id });
    return res.status(201).json(created);
};

const updateBloodRequest = async (req, res) => {
    assertAllowedFields(req.body, UPDATE_FIELDS);
    const updates = validateRequest(req.body, { partial: true });
    if (req.body.status !== undefined) {
        if (!STATUSES.includes(req.body.status)) {
            throw new AppError(400, 'VALIDATION_ERROR', 'Status must be Pending, Accepted, or Completed');
        }
        updates.status = req.body.status;
    }

    const request = await BloodRequestModel.findByIdAndUpdate(req.params.id, updates, {
        new: true, runValidators: true, context: 'query',
    }).select(REQUEST_PROJECTION);
    if (!request) throw new AppError(404, 'NOT_FOUND', 'Request not found');
    return res.status(200).json(request);
};

module.exports = { getAllRequests, getRequestById, createBloodRequest, updateBloodRequest };
