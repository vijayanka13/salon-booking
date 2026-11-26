const router = require('express').Router();
const ctrl = require('../controllers/appointmentController');
const v = require('../validators');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

router.use(protect); // every appointment route needs a logged-in user

router.post('/', authorize('user', 'admin'), v.createAppointment, validate, ctrl.create);
router.get('/me', v.myAppointments, validate, ctrl.mine);
router.patch('/:id/cancel', v.cancelAppointment, validate, ctrl.cancel);

// Admin only
router.get('/', authorize('admin'), v.listAppointments, validate, ctrl.listAll);
router.patch('/:id/status', authorize('admin'), v.updateAppointmentStatus, validate, ctrl.updateStatus);

module.exports = router;
