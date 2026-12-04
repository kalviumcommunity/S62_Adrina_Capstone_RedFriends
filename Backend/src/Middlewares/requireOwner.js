const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const readObjectId = require('../utils/validation').readObjectId;

const requireOwner = (Model, ownerField) => asyncHandler(async (req, res, next) => {
    const id = readObjectId(req.params.id);
    const resource = await Model.findById(id).select(`${ownerField}`);

    if (!resource) return next(new AppError(404, 'NOT_FOUND', 'Resource not found'));
    if (resource[ownerField]?.toString() !== req.user.id) {
        return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to modify this resource'));
    }

    req.resource = resource;
    return next();
});

module.exports = requireOwner;
