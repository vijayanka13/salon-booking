const mongoose = require('mongoose');
const { DATE_RE, TIME_RE } = require('../utils/time');

const STATUSES = ['booked', 'cancelled', 'completed', 'no-show'];

const appointmentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Service is required'],
    },
    date: {
      type: String,
      required: [true, 'Date is required'],
      match: [DATE_RE, 'Date must be in YYYY-MM-DD format'],
    },
    slot: {
      type: String,
      required: [true, 'Slot is required'],
      match: [TIME_RE, 'Slot must be in HH:mm format'],
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: 'Invalid status: {VALUE}' },
      default: 'booked',
    },
    // Snapshot so history stays readable if the service changes later
    serviceName: { type: String, required: true },
    priceAtBooking: { type: Number, required: true, min: 0 },
    durationAtBooking: { type: Number, required: true, min: 5 },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    cancelledAt: Date,
  },
  { timestamps: true }
);

/*
 * THE anti-double-booking guarantee.
 * A unique index on (date, slot) that only applies to *active* bookings.
 * MongoDB enforces it atomically, so if two requests race past the
 * application-level check at the same moment, exactly one insert wins and
 * the other fails with duplicate-key error 11000 (mapped to 409 Conflict).
 * Cancelled appointments fall outside the partial filter, which frees the
 * slot for someone else.
 */
appointmentSchema.index(
  { date: 1, slot: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'booked' },
    name: 'uniq_active_booking_per_slot',
  }
);
appointmentSchema.index({ user: 1, date: -1 });
appointmentSchema.index({ status: 1, date: -1 });

const Appointment = mongoose.model('Appointment', appointmentSchema);
Appointment.STATUSES = STATUSES;
module.exports = Appointment;
