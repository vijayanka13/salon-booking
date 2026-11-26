const Availability = require('../models/Availability');
const Appointment = require('../models/Appointment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { nowInSalon } = require('../utils/time');

/**
 * GET /api/availability/:date
 * Public. Returns every configured slot for the day with its state:
 *   available | booked | past
 */
exports.getForDate = asyncHandler(async (req, res) => {
  const { date } = req.params;
  const [availability, booked] = await Promise.all([
    Availability.findOne({ date }),
    Appointment.find({ date, status: 'booked' }).select('slot -_id').lean(),
  ]);

  const bookedSet = new Set(booked.map((b) => b.slot));
  const now = nowInSalon();

  const slots = (availability?.slots || []).map((time) => {
    let state = 'available';
    if (date < now.date || (date === now.date && time <= now.time)) state = 'past';
    else if (bookedSet.has(time)) state = 'booked';
    return { time, state, booked: bookedSet.has(time) };
  });

  res.json({ success: true, data: { date, slots } });
});

/**
 * GET /api/availability?from=&to=  (admin)
 * Lists configured days in a range (defaults to the next 30 days).
 */
exports.listRange = asyncHandler(async (req, res) => {
  const from = req.query.from || nowInSalon().date;
  const filter = { date: { $gte: from } };
  if (req.query.to) filter.date.$lte = req.query.to;

  const days = await Availability.find(filter).sort({ date: 1 }).limit(62).lean();
  res.json({ success: true, data: days });
});

/**
 * PUT /api/availability/:date  (admin)
 * Replaces the slot list for a day (upsert). Refuses to remove a slot
 * that already has an active booking.
 */
exports.setForDate = asyncHandler(async (req, res) => {
  const { date } = req.params;
  if (date < nowInSalon().date) throw AppError.badRequest('Cannot set availability for a past date.');

  const slots = [...new Set(req.body.slots)].sort();

  const bookedSlots = await Appointment.distinct('slot', { date, status: 'booked' });
  const removedButBooked = bookedSlots.filter((s) => !slots.includes(s));
  if (removedButBooked.length) {
    throw AppError.badRequest(
      `These slots already have bookings and can't be removed: ${removedButBooked.join(', ')}. Cancel those appointments first.`
    );
  }

  let doc = await Availability.findOne({ date });
  if (!doc) doc = new Availability({ date });
  doc.slots = slots;
  doc.updatedBy = req.user._id;
  await doc.save();

  res.json({ success: true, data: doc });
});
