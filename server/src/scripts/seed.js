/**
 * npm run seed
 * Creates (or updates) the admin account from .env, some sample services,
 * and 30-minute slots from 10:00 to 18:30 for the next 14 days.
 * Safe to run repeatedly.
 */
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { User, Service, Availability } = require('../models');
const { nowInSalon } = require('../utils/time');

const SERVICES = [
  { name: 'Haircut', description: 'Wash, cut and blow-dry.', durationMinutes: 45, price: 500 },
  { name: 'Beard Trim', description: 'Shape and line-up with hot towel.', durationMinutes: 20, price: 250 },
  { name: 'Hair Colour', description: 'Full colour with premium products.', durationMinutes: 90, price: 2200 },
  { name: 'Manicure', description: 'Nail shaping, cuticle care and polish.', durationMinutes: 40, price: 700 },
  { name: 'Facial', description: 'Deep-cleansing facial for all skin types.', durationMinutes: 60, price: 1500 },
  { name: 'Head Massage', description: 'Relaxing oil head massage.', durationMinutes: 30, price: 400 },
];

function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

function makeSlots(start = '10:00', end = '18:30', step = 30) {
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const out = [];
  for (let m = toMin(start); m <= toMin(end); m += step) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return out;
}

(async () => {
  try {
    await connectDB();

    const { ADMIN_NAME = 'Salon Admin', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      let admin = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
      if (!admin) admin = new User({ name: ADMIN_NAME, email: ADMIN_EMAIL });
      admin.role = 'admin';
      admin.password = ADMIN_PASSWORD; // hashed by the pre-save hook
      await admin.save();
      console.log(`Admin ready: ${admin.email}`);
    } else {
      console.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set, skipping admin creation');
    }

    for (const s of SERVICES) {
      await Service.updateOne({ name: s.name }, { $setOnInsert: s }, { upsert: true });
    }
    console.log(`Services ready: ${SERVICES.length}`);

    const today = nowInSalon().date;
    const slots = makeSlots();
    for (let i = 0; i < 14; i++) {
      const date = addDays(today, i);
      await Availability.updateOne({ date }, { $setOnInsert: { date, slots } }, { upsert: true });
    }
    console.log('Availability ready for the next 14 days');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
