import { Router } from 'express';
import { listDoctors, updateDoctor } from '../controllers/doctorController.js';
import authGuard from '../middleware/authGuard.js';
import authorize from '../middleware/authorize.js';
const router = Router();
router.get('/', listDoctors);
router.patch('/:id', authGuard, authorize('doctor'), updateDoctor);
export default router;
