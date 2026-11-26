const AppError = require('../utils/AppError');
const { isProd } = require('../config/env');

/** 404 for unknown routes */
function notFound(req, _res, next) {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/** Translate known library errors into safe operational errors */
function normalise(err) {
  if (err instanceof AppError) return err;

  // Mongoose schema validation
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return AppError.badRequest(details[0]?.message || 'Validation failed', details);
  }
  // Bad ObjectId etc.
  if (err.name === 'CastError') {
    return AppError.badRequest(`Invalid value for ${err.path}`);
  }
  // Duplicate key
  if (err.code === 11000) {
    const keys = Object.keys(err.keyPattern || err.keyValue || {});
    if (keys.includes('slot') && keys.includes('date')) {
      return AppError.conflict('Sorry, that slot was just booked by someone else. Please pick another time.');
    }
    if (keys.includes('email')) return AppError.conflict('An account with this email already exists.');
    if (keys.includes('name')) return AppError.conflict('A service with this name already exists.');
    return AppError.conflict('Duplicate value.');
  }
  // JWT
  if (err.name === 'TokenExpiredError') return AppError.unauthorized('Your session has expired. Please log in again.');
  if (err.name === 'JsonWebTokenError') return AppError.unauthorized('Invalid token. Please log in again.');
  // Malformed JSON body
  if (err.type === 'entity.parse.failed') return AppError.badRequest('Request body is not valid JSON.');
  if (err.type === 'entity.too.large') return new AppError('Request body is too large.', 413);
  // CORS rejection from config
  if (err.message === 'Not allowed by CORS') return AppError.forbidden('Origin not allowed.');

  return null;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const known = normalise(err);

  if (!known) {
    // Unexpected bug: log full detail on the server, send a generic message to the client
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
    return res.status(500).json({ success: false, message: 'Something went wrong. Please try again later.' });
  }

  if (!isProd && known.statusCode >= 500) console.error(err);

  const body = { success: false, message: known.message };
  if (known.details) body.errors = known.details;
  res.status(known.statusCode).json(body); // never includes err.stack
}

module.exports = { notFound, errorHandler };
