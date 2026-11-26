const router = require('express').Router();
const ctrl = require('../controllers/serviceController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect, authorize, optionalAuth } = require('../middleware/auth');

router
  .route('/')
  .get(optionalAuth, v.listServices, validate, ctrl.list)
  .post(protect, authorize('admin'), v.createService, validate, ctrl.create);

router
  .route('/:id')
  .get(optionalAuth, v.idParam, validate, ctrl.getOne)
  .put(protect, authorize('admin'), v.updateService, validate, ctrl.update)
  .delete(protect, authorize('admin'), v.idParam, validate, ctrl.remove);

module.exports = router;
