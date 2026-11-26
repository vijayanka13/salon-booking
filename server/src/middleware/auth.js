const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken } = require('../utils/token');

/** Requires a valid "Authorization: Bearer <jwt>" header. Sets req.user. */
const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized('Authentication required. Please log in.');
  }

  const payload = verifyToken(token); // throws JsonWebTokenError / TokenExpiredError → 401
  const user = await User.findById(payload.sub);
  if (!user) throw AppError.unauthorized('The account for this token no longer exists.');

  req.user = user;
  next();
});

/** Role gate. Must run after protect. Logged-in users without the role get 403. */
const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(AppError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(AppError.forbidden('Admin access required.'));
  }
  next();
};

/** Attaches req.user if a valid token is present, but never blocks the request. */
const optionalAuth = async (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme === 'Bearer' && token) {
    try {
      const payload = verifyToken(token);
      req.user = await User.findById(payload.sub);
    } catch {
      /* treat as anonymous */
    }
  }
  next();
};

module.exports = { protect, authorize, optionalAuth };
