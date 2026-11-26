const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');

// POST /api/auth/register  → 201
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (await User.exists({ email })) {
    throw AppError.conflict('An account with this email already exists.');
  }

  // Role is never taken from the request body: public sign-ups are always "user".
  const user = await User.create({ name, email, password, phone });
  res.status(201).json({ success: true, token: signToken(user), user });
});

// POST /api/auth/login  → 200
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  // Same message for unknown email and wrong password (no account enumeration)
  if (!user || !(await user.comparePassword(password))) {
    throw AppError.unauthorized('Invalid email or password.');
  }

  res.json({ success: true, token: signToken(user), user });
});

// GET /api/auth/me  → 200
exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});
