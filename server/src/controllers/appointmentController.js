const Appointment = require('../models/Appointment');
const Availability = require('../models/Availability');
const Service = require('../models/Service');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta, escapeRegex } = require('../utils/pagination');
const { isFutureSlot, upcomingFilter, pastFilter } = require('../utils/time');

const POPULATE_SERVICE = { path: 'service', select: 'name durationMinutes price isActive' };
const POPULATE_USER = { path: 'user', select: 'name email phone' };

/**
 * POST /api/appointments  → 201
 *
 * Double-booking protection happens in two layers:
 *  1. A friendly pre-check (slot offered that day? already taken?).
 *  2. The real guarantee: the partial unique index on (date, slot) for
 *     status "booked" (see models/Appointment.js). If two users pass the
 *     pre-check at the same instant, MongoDB lets only one insert succeed;
 *     the loser gets error 11000, which we return as 409 Conflict.
 */
exports.create = asyncHandler(async (req, res) => {
  const { serviceId, date, slot, notes } = req.body;

  if (!isFutureSlot(date, slot)) {
    throw AppError.badRequest('You can only book a time in the future.');
  }

  const service = await Service.findById(serviceId);
  if (!service || !service.isActive) throw AppError.notFound('Service not found or no longer offered.');

  const availability = await Availability.findOne({ date, slots: slot }).lean();
  if (!availability) {
    throw AppError.badRequest('That time slot is not offered on the selected date.');
  }

  if (await Appointment.exists({ date, slot, status: 'booked' })) {
    throw AppError.conflict('Sorry, that slot is already booked. Please pick another time.');
  }

  let appointment;
  try {
    appointment = await Appointment.create({
      user: req.user._id,
      service: service._id,
      date,
      slot,
      notes,
      serviceName: service.name,
      priceAtBooking: service.price,
      durationAtBooking: service.durationMinutes,
    });
  } catch (err) {
    if (err.code === 11000) {
      // Lost the race to another request between the pre-check and the insert
      throw AppError.conflict('Sorry, that slot was just booked by someone else. Please pick another time.');
    }
    throw err;
  }

  await appointment.populate([POPULATE_SERVICE, POPULATE_USER]);
  res.status(201).json({ success: true, data: appointment });
});

/**
 * GET /api/appointments/me?scope=upcoming|past|all
 * Upcoming = still "booked" and starts in the future.
 * Past     = everything else (start passed, or cancelled/completed/no-show).
 */
exports.mine = asyncHandler(async (req, res) => {
  const scope = req.query.scope || 'all';
  const base = { user: req.user._id };

  const upcomingQ = { ...base, status: 'booked', ...upcomingFilter() };
  const pastQ = {
    ...base,
    $or: [{ status: { $ne: 'booked' } }, pastFilter()],
  };

  const run = (q, sort) => Appointment.find(q).sort(sort).populate(POPULATE_SERVICE).limit(200);

  const data = {};
  if (scope === 'upcoming' || scope === 'all') data.upcoming = await run(upcomingQ, { date: 1, slot: 1 });
  if (scope === 'past' || scope === 'all') data.past = await run(pastQ, { date: -1, slot: -1 });

  res.json({ success: true, data });
});

// PATCH /api/appointments/:id/cancel  (owner only, upcoming only)
exports.cancel = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw AppError.notFound('Appointment not found');

  const isOwner = appt.user.equals(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw AppError.forbidden('You can only cancel your own appointments.');
  }
  if (appt.status !== 'booked') {
    throw AppError.badRequest(`This appointment is already ${appt.status} and can't be cancelled.`);
  }
  if (!isFutureSlot(appt.date, appt.slot)) {
    throw AppError.badRequest('Past appointments cannot be cancelled.');
  }

  appt.status = 'cancelled';
  appt.cancelledAt = new Date();
  await appt.save();
  await appt.populate(POPULATE_SERVICE);

  res.json({ success: true, data: appt });
});

/**
 * GET /api/appointments?page=&limit=&date=&status=&search=   (admin)
 * search matches customer name/email or service name.
 */
exports.listAll = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, 10);
  const filter = {};
  if (req.query.date) filter.date = req.query.date;
  if (req.query.status) filter.status = req.query.status;

  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    const userIds = await User.find({ $or: [{ name: rx }, { email: rx }] }).distinct('_id');
    filter.$or = [{ user: { $in: userIds } }, { serviceName: rx }];
  }

  const [items, total] = await Promise.all([
    Appointment.find(filter)
      .sort({ date: -1, slot: -1 })
      .skip(pg.skip)
      .limit(pg.limit)
      .populate(POPULATE_USER)
      .populate(POPULATE_SERVICE),
    Appointment.countDocuments(filter),
  ]);

  res.json({ success: true, data: items, meta: buildMeta(pg, total) });
});

// PATCH /api/appointments/:id/status  (admin) body: { status: completed | no-show }
exports.updateStatus = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw AppError.notFound('Appointment not found');
  if (appt.status !== 'booked') {
    throw AppError.badRequest(`Only booked appointments can be updated (this one is ${appt.status}).`);
  }

  appt.status = req.body.status;
  await appt.save();
  await appt.populate([POPULATE_USER, POPULATE_SERVICE]);
  res.json({ success: true, data: appt });
});
