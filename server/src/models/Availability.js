const mongoose = require('mongoose');
const { DATE_RE, TIME_RE } = require('../utils/time');

// One document per calendar day listing the bookable start times.
const availabilitySchema = new mongoose.Schema(
  {
    date: {
      type: String, // "YYYY-MM-DD" in the salon's time zone
      required: [true, 'Date is required'],
      unique: true,
      match: [DATE_RE, 'Date must be in YYYY-MM-DD format'],
    },
    slots: {
      type: [
        {
          type: String,
          match: [TIME_RE, 'Slot must be in HH:mm format'],
        },
      ],
      validate: {
        validator: (arr) => arr.length <= 96,
        message: 'A day can have at most 96 slots',
      },
      default: [],
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Keep slots unique and sorted
availabilitySchema.pre('save', function normalise(next) {
  this.slots = [...new Set(this.slots)].sort();
  next();
});

module.exports = mongoose.model('Availability', availabilitySchema);
