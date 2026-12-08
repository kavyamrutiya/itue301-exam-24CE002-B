import { Router } from 'express';
import { adminOverview } from '../controllers/adminController.js';
import { listAdminDoctors, createAdminDoctor, updateAdminDoctor, setAdminDoctorAvailability, deactivateAdminDoctor } from '../controllers/adminDoctorController.js';
import authGuard from '../middleware/authGuard.js';
import authorize from '../middleware/authorize.js';

const router = Router();
// Every administrator endpoint requires a valid token for an active admin account.
router.use(authGuard, authorize('admin'));

router.get('/overview', adminOverview);

router.get('/doctors', listAdminDoctors);
router.post('/doctors', createAdminDoctor);
router.patch('/doctors/:id', updateAdminDoctor);
router.patch('/doctors/:id/availability', setAdminDoctorAvailability);
router.patch('/doctors/:id/deactivate', deactivateAdminDoctor);

export default router;
