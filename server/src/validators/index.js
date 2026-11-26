const { body, param, query } = require('express-validator');
const Appointment = require('../models/Appointment');
const { TIME_RE, isRealDate } = require('../utils/time');

const dateRule = (chain, label = 'Date') =>
  chain
    .exists({ values: 'falsy' }).withMessage(`${label} is required`).bail()
    .isString().withMessage(`${label} must be a string`).bail()
    .custom(isRealDate).withMessage(`${label} must be a valid date in YYYY-MM-DD format`);

const optionalDate = (chain, label) =>
  chain.optional({ values: 'falsy' }).isString().bail().custom(isRealDate)
    .withMessage(`${label} must be a valid date in YYYY-MM-DD format`);

const mongoId = (name, label = name) => param(name).isMongoId().withMessage(`Invalid ${label} id`);

const pagination = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100').toInt(),
  query('search').optional().isString().trim().isLength({ max: 100 }).withMessage('search must be at most 100 characters'),
];

// ---------- Auth ----------
const register = [
  body('name').exists({ values: 'falsy' }).withMessage('Name is required').bail()
    .isString().trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2–60 characters'),
  body('email').exists({ values: 'falsy' }).withMessage('Email is required').bail()
    .isString().bail().trim().isEmail().withMessage('Please enter a valid email').toLowerCase(),
  body('password').exists({ values: 'falsy' }).withMessage('Password is required').bail()
    .isString().bail()
    .isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters').bail()
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter').bail()
    .matches(/\d/).withMessage('Password must contain a number'),
  body('phone').optional({ values: 'falsy' }).isString().trim()
    .matches(/^[+\d][\d\s-]{6,19}$/).withMessage('Phone number is invalid'),
];

const login = [
  body('email').exists({ values: 'falsy' }).withMessage('Email is required').bail()
    .isString().bail().trim().isEmail().withMessage('Please enter a valid email').toLowerCase(),
  body('password').exists({ values: 'falsy' }).withMessage('Password is required').bail().isString(),
];

// ---------- Services ----------
const serviceFields = (optional) => {
  const req = (field, msg) => (optional ? body(field).optional() : body(field).exists({ values: 'null' }).withMessage(msg).bail());
  return [
    req('name', 'Service name is required').isString().trim().isLength({ min: 2, max: 80 })
      .withMessage('Name must be 2–80 characters'),
    body('description').optional().isString().trim().isLength({ max: 500 })
      .withMessage('Description must be at most 500 characters'),
    req('durationMinutes', 'Duration is required').isInt({ min: 5, max: 480 })
      .withMessage('Duration must be a whole number between 5 and 480 minutes').toInt(),
    req('price', 'Price is required').isFloat({ min: 0, max: 100000 })
      .withMessage('Price must be a number between 0 and 100000').toFloat(),
    body('isActive').optional().isBoolean().withMessage('isActive must be true or false').toBoolean(),
  ];
};

const createService = serviceFields(false);
const updateService = [
  mongoId('id', 'service'),
  ...serviceFields(true),
  body().custom((b) => Object.keys(b || {}).length > 0).withMessage('Provide at least one field to update'),
];
const listServices = [
  ...pagination,
  query('includeInactive').optional().isBoolean().toBoolean(),
];

// ---------- Availability ----------
const getAvailability = [dateRule(param('date'))];
const setAvailability = [
  dateRule(param('date')),
  body('slots').isArray({ max: 96 }).withMessage('slots must be an array (max 96 items)'),
  body('slots.*').isString().matches(TIME_RE).withMessage('Each slot must be a time in HH:mm format'),
];
const listAvailability = [
  optionalDate(query('from'), 'from'),
  optionalDate(query('to'), 'to'),
];

// ---------- Appointments ----------
const createAppointment = [
  body('serviceId').exists({ values: 'falsy' }).withMessage('Please choose a service').bail()
    .isMongoId().withMessage('Invalid service id'),
  dateRule(body('date')),
  body('slot').exists({ values: 'falsy' }).withMessage('Please choose a time slot').bail()
    .isString().matches(TIME_RE).withMessage('Slot must be a time in HH:mm format'),
  body('notes').optional().isString().trim().isLength({ max: 300 }).withMessage('Notes must be at most 300 characters'),
];

const myAppointments = [
  query('scope').optional().isIn(['upcoming', 'past', 'all']).withMessage('scope must be upcoming, past or all'),
];

const listAppointments = [
  ...pagination,
  optionalDate(query('date'), 'date'),
  query('status').optional({ values: 'falsy' }).isIn(Appointment.STATUSES)
    .withMessage(`status must be one of: ${Appointment.STATUSES.join(', ')}`),
];

const cancelAppointment = [mongoId('id', 'appointment')];

const updateAppointmentStatus = [
  mongoId('id', 'appointment'),
  body('status').exists({ values: 'falsy' }).withMessage('Status is required').bail()
    .isIn(['completed', 'no-show']).withMessage('Status must be completed or no-show'),
];

const idParam = [mongoId('id')];

module.exports = {
  register, login,
  createService, updateService, listServices,
  getAvailability, setAvailability, listAvailability,
  createAppointment, myAppointments, listAppointments, cancelAppointment, updateAppointmentStatus,
  idParam,
};
