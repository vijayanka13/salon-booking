const rateLimit = require('express-rate-limit');

const json = (message) => (_req, res) => res.status(429).json({ success: false, message });

// Login / register: 10 attempts per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true, // only failed attempts count toward the limit
  handler: json('Too many attempts. Please try again in 15 minutes.'),
});

// General API safety net
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: json('Too many requests. Please slow down.'),
});

module.exports = { authLimiter, apiLimiter };
