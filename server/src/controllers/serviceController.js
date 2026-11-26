const Service = require('../models/Service');
const Appointment = require('../models/Appointment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta, escapeRegex } = require('../utils/pagination');
const { upcomingFilter } = require('../utils/time');

// GET /api/services?page=&limit=&search=&includeInactive=
// Public. Inactive services are only listed for admins who ask for them.
exports.list = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, 12);
  const filter = {};

  const isAdmin = req.user?.role === 'admin';
  if (!(isAdmin && req.query.includeInactive)) filter.isActive = true;

  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { description: rx }];
  }

  const [items, total] = await Promise.all([
    Service.find(filter).sort({ name: 1 }).skip(pg.skip).limit(pg.limit),
    Service.countDocuments(filter),
  ]);

  res.json({ success: true, data: items, meta: buildMeta(pg, total) });
});

// GET /api/services/:id
exports.getOne = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service || (!service.isActive && req.user?.role !== 'admin')) {
    throw AppError.notFound('Service not found');
  }
  res.json({ success: true, data: service });
});

// POST /api/services  (admin) → 201
exports.create = asyncHandler(async (req, res) => {
  const { name, description, durationMinutes, price, isActive } = req.body;
  const service = await Service.create({ name, description, durationMinutes, price, isActive });
  res.status(201).json({ success: true, data: service });
});

// PUT /api/services/:id  (admin)
exports.update = asyncHandler(async (req, res) => {
  const allowed = ['name', 'description', 'durationMinutes', 'price', 'isActive'];
  const updates = Object.fromEntries(
    Object.entries(req.body).filter(([k, v]) => allowed.includes(k) && v !== undefined)
  );

  const service = await Service.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!service) throw AppError.notFound('Service not found');
  res.json({ success: true, data: service });
});

// DELETE /api/services/:id  (admin)
// Refuses while there are upcoming bookings so customers aren't silently stranded.
exports.remove = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw AppError.notFound('Service not found');

  const upcoming = await Appointment.countDocuments({
    service: service._id,
    status: 'booked',
    ...upcomingFilter(),
  });
  if (upcoming > 0) {
    throw AppError.conflict(
      `This service has ${upcoming} upcoming booking(s). Cancel them first, or deactivate the service instead.`
    );
  }

  await service.deleteOne();
  res.json({ success: true, message: 'Service deleted' });
});
