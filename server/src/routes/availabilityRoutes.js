const router = require('express').Router();
const ctrl = require('../controllers/availabilityController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

router.get('/', protect, authorize('admin'), v.listAvailability, validate, ctrl.listRange);
router.get('/:date', v.getAvailability, validate, ctrl.getForDate);
router.put('/:date', protect, authorize('admin'), v.setAvailability, validate, ctrl.setForDate);

module.exports = router;
