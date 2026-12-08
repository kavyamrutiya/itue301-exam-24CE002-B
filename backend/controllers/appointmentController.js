import mongoose from 'mongoose';
import { randomInt } from 'node:crypto';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import appointmentEvents from '../events/appointmentEvents.js';

export async function book(req, res) {
  const { doctorId, timeSlot, visitType } = req.body;
  const doctor = await Doctor.findById(doctorId);
  if (!doctor || !doctor.isAvailable || doctor.isActive === false) return res.status(400).json({ success: false, message: 'Doctor does not exist or is unavailable' });
  const date = req.appointmentDate;
  const clash = await Appointment.findOne({ doctorId, date, timeSlot, status: { $ne: 'cancelled' } });
  if (clash) return res.status(409).json({ success: false, message: 'This appointment slot is already taken' });
  const appointment = await Appointment.create({
    appointmentNo: `MS${Date.now()}${randomInt(100000, 1000000)}`,
    patientId: req.user.id, doctorId, date, timeSlot, visitType,
    fee: visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee,
  });
  appointmentEvents.emit('appointment-booked', { appointmentNo: appointment.appointmentNo, doctorName: doctor.name, date, timeSlot });
  res.status(201).json({ success: true, appointment });
}

export async function myAppointments(req, res) {
  const appointments = await Appointment.find({ patientId: req.user.id }).sort({ date: -1 }).populate('doctorId', 'name specialization');
  res.json({ success: true, appointments });
}

export async function doctorAppointments(req, res) {
  const doctor = await Doctor.findById(req.doctorProfileId);
  if (!doctor) return res.status(404).json({ success: false, message: 'Assigned doctor profile not found' });
  const appointments = await Appointment.find({ doctorId: req.doctorProfileId })
    .sort({ date: 1, timeSlot: 1 })
    .populate('patientId', 'name');
  res.json({ success: true, doctor, appointments });
}

export async function cancel(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid appointment ID' });
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
  if (String(appointment.patientId) !== req.user.id) return res.status(403).json({ success: false, message: 'Only the owner can cancel this appointment' });
  if (appointment.status !== 'booked') return res.status(400).json({ success: false, message: 'Only booked appointments can be cancelled' });
  appointment.status = 'cancelled';
  await appointment.save();
  res.json({ success: true, appointment });
}

export async function updateStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid appointment ID' });
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
  if (String(appointment.doctorId) !== String(req.doctorProfileId)) {
    return res.status(403).json({ success: false, message: 'You can update only your assigned appointments' });
  }
  const next = { booked: 'checked-in', 'checked-in': 'in-consultation', 'in-consultation': 'completed' }[appointment.status];
  if (!next || req.body?.status !== next) return res.status(400).json({ success: false, message: 'Invalid status transition' });
  appointment.status = next;
  await appointment.save();
  res.json({ success: true, appointment });
}
