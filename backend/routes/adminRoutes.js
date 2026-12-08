import { Router } from 'express';
import { adminDashboard } from '../controllers/adminController.js';
import { listAdminDoctors, createAdminDoctor, updateAdminDoctor, setAdminDoctorAvailability, deactivateAdminDoctor } from '../controllers/adminDoctorController.js';
import { getMyProfile, listAdministrators, createAdministrator, updateAdministrator, deactivateAdministrator } from '../controllers/adminAccountController.js';
import { listPatients, updatePatient, listAllAppointments } from '../controllers/adminPatientController.js';
import authGuard from '../middleware/authGuard.js';
import authorize from '../middleware/authorize.js';

const router = Router();
// Every administrator endpoint requires a valid token for an active admin account.
router.use(authGuard, authorize('admin'));

router.get('/dashboard', adminDashboard);

router.get('/doctors', listAdminDoctors);
router.post('/doctors', createAdminDoctor);
router.patch('/doctors/:id', updateAdminDoctor);
router.patch('/doctors/:id/availability', setAdminDoctorAvailability);
router.patch('/doctors/:id/deactivate', deactivateAdminDoctor);

router.get('/me', getMyProfile);
router.get('/administrators', listAdministrators);
router.post('/administrators', createAdministrator);
router.patch('/administrators/:id', updateAdministrator);
router.patch('/administrators/:id/deactivate', deactivateAdministrator);

router.get('/patients', listPatients);
router.patch('/patients/:id', updatePatient);
router.get('/appointments', listAllAppointments);

export default router;
