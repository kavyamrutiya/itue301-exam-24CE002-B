import mongoose from 'mongoose';
import { timeSlots } from '../models/Appointment.js';
import { isElapsedAppointmentSlot } from '../utils/clinicTime.js';

export default function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body || {};
  const dateString = typeof date === 'string' ? date : '';
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? new Date(`${dateString}T00:00:00.000Z`) : new Date(NaN);
  if (!mongoose.isValidObjectId(doctorId) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateString || !timeSlots.includes(timeSlot) || !['in-person', 'video'].includes(visitType)) {
    return res.status(400).json({ success: false, message: 'Invalid doctor, date, time slot or visit type' });
  }
  if (isElapsedAppointmentSlot(dateString, timeSlot)) {
    return res.status(400).json({ success: false, message: 'Appointment time has already passed in Asia/Kolkata' });
  }
  req.appointmentDate = parsed;
  next();
}
