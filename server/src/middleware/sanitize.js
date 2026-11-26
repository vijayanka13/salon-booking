/**
 * Removes keys that start with "$" or contain "." from body / query / params,
 * blocking operator injection such as { "email": { "$ne": null } }.
 * (Express 4 lets us mutate req.query in place.)
 */
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) delete value[key];
      else value[key] = clean(value[key]);
    }
  }
  return value;
}

module.exports = function sanitize(req, _res, next) {
  ['body', 'query', 'params'].forEach((k) => {
    if (req[k]) clean(req[k]);
  });
  next();
};
