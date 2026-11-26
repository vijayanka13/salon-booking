const mongoose = require('mongoose');
const { mongoUri } = require('./env');

// NoSQL-injection protection is done by middleware/sanitize.js, which strips
// "$" / "." keys from request input, so our own $gt/$or filters still work.
mongoose.set('strictQuery', true);

async function connectDB() {
  await mongoose.connect(mongoUri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);

  // Make sure the unique indexes (incl. the anti-double-booking index) exist
  // before the API starts accepting bookings.
  const models = require('../models');
  await Promise.all(Object.values(models).map((m) => m.syncIndexes()));
}

module.exports = connectDB;
