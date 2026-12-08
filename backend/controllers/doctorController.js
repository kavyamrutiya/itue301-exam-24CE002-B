import mongoose from 'mongoose';
import Doctor from '../models/Doctor.js';
import { doctorCache, doctorsKey } from '../utils/cache.js';

export async function listDoctors(req, res) {
  const cached = doctorCache.get(doctorsKey);
  if (cached) {
    res.set('X-Cache', 'HIT');
    return res.json({ success: true, doctors: cached });
  }
  const doctors = await Doctor.find({ isActive: { $ne: false } }).sort({ name: 1 }).lean();
  doctorCache.set(doctorsKey, doctors);
  res.set('X-Cache', 'MISS');
  res.json({ success: true, doctors });
}

export async function updateDoctor(req, res) {
  if (!mongoose.isValidObjectId(req.params.id) || typeof req.body?.isAvailable !== 'boolean') {
    return res.status(400).json({ success: false, message: 'Valid doctor ID and boolean isAvailable required' });
  }
  if (String(req.doctorProfileId) !== req.params.id) {
    return res.status(403).json({ success: false, message: 'You can update only your assigned doctor profile' });
  }
  const doctor = await Doctor.findByIdAndUpdate(req.params.id, { isAvailable: req.body.isAvailable }, { new: true, runValidators: true });
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
  doctorCache.del(doctorsKey);
  res.json({ success: true, doctor });
}
