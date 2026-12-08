import { Router } from 'express';
import { listDoctors, updateDoctor } from '../controllers/doctorController.js';
import authGuard from '../middleware/authGuard.js';
import authorize from '../middleware/authorize.js';
import requireDoctorProfile from '../middleware/requireDoctorProfile.js';
const router = Router();
router.get('/', listDoctors);
router.patch('/:id', authGuard, authorize('doctor'), requireDoctorProfile, updateDoctor);
export default router;
