import mongoose from 'mongoose';
import User from '../models/User.js';
import Appointment, { statuses } from '../models/Appointment.js';
import { pickValid, badRequest, escapeRegex } from '../utils/adminValidation.js';

const patientFields = 'name email phone isActive createdAt';

export async function listPatients(req, res) {
  const filter = { role: 'patient' };
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q) {
    const pattern = new RegExp(escapeRegex(q.slice(0, 80)), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }
  const patients = await User.find(filter).select(patientFields).sort({ createdAt: -1 }).lean();
  const counts = await Appointment.aggregate([
    { $match: { patientId: { $in: patients.map(patient => patient._id) } } },
    { $group: { _id: '$patientId', total: { $sum: 1 } } },
  ]);
  const countByPatient = new Map(counts.map(count => [String(count._id), count.total]));
  res.json({
    success: true,
    patients: patients.map(patient => ({ ...patient, isActive: patient.isActive !== false, totalAppointments: countByPatient.get(String(patient._id)) || 0 })),
  });
}

export async function updatePatient(req, res) {
  const { values, errors } = pickValid(req.body, { optional: ['name', 'email', 'phone'] });
  if (errors.length) return badRequest(res, errors);
  if (!Object.keys(values).length) return badRequest(res, 'Provide at least one field to update');
  if (!mongoose.isValidObjectId(req.params.id)) return badRequest(res, 'Invalid patient ID');
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' }).select('email');
  if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
  if (values.email && values.email !== patient.email && await User.exists({ email: values.email, _id: { $ne: patient._id } })) {
    return res.status(409).json({ success: false, message: 'Email is already registered' });
  }
  const updated = await User.findByIdAndUpdate(patient._id, { $set: values }, { new: true, runValidators: true }).select(patientFields).lean();
  const totalAppointments = await Appointment.countDocuments({ patientId: patient._id });
  res.json({ success: true, patient: { ...updated, isActive: updated.isActive !== false, totalAppointments } });
}

// Read-only view across all doctors and patients. Status changes stay with the doctor-only endpoint.
export async function listAllAppointments(req, res) {
  const { doctorId, patientId, date, status, visitType, q } = req.query;
  const filter = {};
  if (doctorId) {
    if (!mongoose.isValidObjectId(doctorId)) return badRequest(res, 'Invalid doctor filter');
    filter.doctorId = doctorId;
  }
  if (patientId) {
    if (!mongoose.isValidObjectId(patientId)) return badRequest(res, 'Invalid patient filter');
    filter.patientId = patientId;
  }
  if (date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00.000Z`))) {
      return badRequest(res, 'Date filter must be YYYY-MM-DD');
    }
    filter.date = new Date(`${date}T00:00:00.000Z`);
  }
  if (status) {
    if (!statuses.includes(status)) return badRequest(res, 'Invalid status filter');
    filter.status = status;
  }
  if (visitType) {
    if (!['in-person', 'video'].includes(visitType)) return badRequest(res, 'Invalid visit type filter');
    filter.visitType = visitType;
  }
  if (typeof q === 'string' && q.trim()) filter.appointmentNo = new RegExp(escapeRegex(q.trim().slice(0, 40)), 'i');

  const appointments = await Appointment.find(filter)
    .sort({ date: -1, timeSlot: 1 })
    .limit(500)
    .populate('patientId', 'name email phone')
    .populate('doctorId', 'name specialization')
    .lean();
  const total = await Appointment.countDocuments(filter);
  res.json({ success: true, total, appointments });
}
