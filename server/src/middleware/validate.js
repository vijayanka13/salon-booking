const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/** Runs after express-validator chains; turns failures into a 400 with field messages. */
module.exports = function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).map((e) => ({
    field: e.path,
    message: e.msg,
  }));
  next(AppError.badRequest(errors[0].message, errors));
};
