import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import Appointment from '../models/Appointment.js';
import { doctorCache, doctorsKey } from '../utils/cache.js';
import { pickValid, passwordsMatch, badRequest, escapeRegex } from '../utils/adminValidation.js';

const notFound = res => res.status(404).json({ success: false, message: 'Doctor not found' });

async function shapeDoctors(doctors) {
  const ids = doctors.map(doctor => doctor._id);
  const [accounts, counts] = await Promise.all([
    User.find({ doctorProfileId: { $in: ids } }).select('email phone isActive doctorProfileId').lean(),
    Appointment.aggregate([
      { $match: { doctorId: { $in: ids } } },
      { $group: { _id: '$doctorId', total: { $sum: 1 }, active: { $sum: { $cond: [{ $in: ['$status', ['booked', 'checked-in', 'in-consultation']] }, 1, 0] } } } },
    ]),
  ]);
  const accountByDoctor = new Map(accounts.map(account => [String(account.doctorProfileId), account]));
  const countByDoctor = new Map(counts.map(count => [String(count._id), count]));
  return doctors.map(doctor => {
    const account = accountByDoctor.get(String(doctor._id));
    const count = countByDoctor.get(String(doctor._id));
    return {
      ...doctor,
      isActive: doctor.isActive !== false,
      account: account ? { id: account._id, email: account.email, phone: account.phone, isActive: account.isActive !== false } : null,
      totalAppointments: count?.total || 0,
      activeAppointments: count?.active || 0,
    };
  });
}

async function loadDoctor(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    badRequest(res, 'Invalid doctor ID');
    return null;
  }
  const doctor = await Doctor.findById(req.params.id);
  if (!doctor) notFound(res);
  return doctor;
}

export async function listAdminDoctors(req, res) {
  const doctors = await Doctor.find().sort({ isActive: -1, name: 1 }).lean();
  res.json({ success: true, doctors: await shapeDoctors(doctors) });
}

export async function createAdminDoctor(req, res) {
  const { values, errors } = pickValid(req.body, {
    required: ['name', 'email', 'phone', 'specialization', 'consultationFee', 'password'],
    optional: ['isAvailable'],
  });
  if (errors.length) return badRequest(res, errors);
  if (!passwordsMatch(req.body)) return badRequest(res, 'Password and confirm password must match');

  if (await User.exists({ email: values.email })) {
    return res.status(409).json({ success: false, message: 'Email is already registered' });
  }
  const sameProfile = await Doctor.exists({
    isActive: { $ne: false },
    name: new RegExp(`^${escapeRegex(values.name)}$`, 'i'),
    specialization: new RegExp(`^${escapeRegex(values.specialization)}$`, 'i'),
  });
  if (sameProfile) {
    return res.status(409).json({ success: false, message: 'An active doctor with this name and specialization already exists' });
  }

  // Hash before writing anything so a hashing failure cannot leave a half-created doctor.
  const passwordHash = await bcrypt.hash(values.password, 10);
  const doctor = await Doctor.create({
    name: values.name,
    specialization: values.specialization,
    consultationFee: values.consultationFee,
    isAvailable: values.isAvailable ?? true,
  });
  let account;
  try {
    // Role and profile link are set on the server; nothing from req.body chooses them.
    account = await User.create({
      name: values.name, email: values.email, phone: values.phone,
      password: passwordHash, role: 'doctor', doctorProfileId: doctor._id,
    });
  } catch (error) {
    // The local MongoDB is standalone (no transactions), so roll back the profile manually.
    await Doctor.deleteOne({ _id: doctor._id });
    throw error;
  }
  doctorCache.del(doctorsKey);
  const [shaped] = await shapeDoctors([doctor.toObject()]);
  res.status(201).json({
    success: true,
    doctor: shaped,
    account: { id: account._id, name: account.name, email: account.email, phone: account.phone, role: account.role, doctorProfileId: account.doctorProfileId },
  });
}

export async function updateAdminDoctor(req, res) {
  const { values, errors } = pickValid(req.body, { optional: ['name', 'email', 'phone', 'specialization', 'consultationFee', 'isAvailable'] });
  if (errors.length) return badRequest(res, errors);
  if (!Object.keys(values).length) return badRequest(res, 'Provide at least one field to update');
  const doctor = await loadDoctor(req, res);
  if (!doctor) return;
  if (doctor.isActive === false) return res.status(409).json({ success: false, message: 'Deactivated doctors cannot be edited' });

  const account = await User.findOne({ doctorProfileId: doctor._id }).select('name email phone');
  if ((values.email || values.phone) && !account) {
    return badRequest(res, 'This doctor profile has no linked login account, so email and phone cannot be set');
  }
  if (values.email && values.email !== account.email && await User.exists({ email: values.email, _id: { $ne: account._id } })) {
    return res.status(409).json({ success: false, message: 'Email is already registered' });
  }

  // Doctor profile fields and login-account fields are updated separately from an allowlist.
  // Existing appointments keep their stored fee, so fee changes apply to new bookings only.
  const doctorUpdate = Object.fromEntries(['name', 'specialization', 'consultationFee', 'isAvailable']
    .filter(field => values[field] !== undefined).map(field => [field, values[field]]));
  const accountUpdate = Object.fromEntries(['name', 'email', 'phone']
    .filter(field => values[field] !== undefined).map(field => [field, values[field]]));

  const previousAccount = account && { name: account.name, email: account.email, phone: account.phone };
  if (account && Object.keys(accountUpdate).length) {
    await User.updateOne({ _id: account._id }, { $set: accountUpdate }, { runValidators: true });
  }
  let updated;
  try {
    updated = await Doctor.findByIdAndUpdate(doctor._id, { $set: doctorUpdate }, { new: true, runValidators: true }).lean();
  } catch (error) {
    if (account && Object.keys(accountUpdate).length) await User.updateOne({ _id: account._id }, { $set: previousAccount });
    throw error;
  }
  doctorCache.del(doctorsKey);
  const [shaped] = await shapeDoctors([updated]);
  res.json({ success: true, doctor: shaped });
}

export async function setAdminDoctorAvailability(req, res) {
  const { values, errors } = pickValid(req.body, { required: ['isAvailable'] });
  if (errors.length) return badRequest(res, errors);
  const doctor = await loadDoctor(req, res);
  if (!doctor) return;
  if (doctor.isActive === false && values.isAvailable) {
    return res.status(409).json({ success: false, message: 'A deactivated doctor cannot be made available' });
  }
  doctor.isAvailable = values.isAvailable;
  await doctor.save();
  doctorCache.del(doctorsKey);
  const [shaped] = await shapeDoctors([doctor.toObject()]);
  res.json({ success: true, doctor: shaped });
}

export async function deactivateAdminDoctor(req, res) {
  const doctor = await loadDoctor(req, res);
  if (!doctor) return;
  if (doctor.isActive === false) return res.status(409).json({ success: false, message: 'Doctor is already deactivated' });
  // Soft delete: appointment history and references stay intact.
  doctor.isActive = false;
  doctor.isAvailable = false;
  await doctor.save();
  await User.updateOne({ doctorProfileId: doctor._id }, { $set: { isActive: false } });
  doctorCache.del(doctorsKey);
  const [shaped] = await shapeDoctors([doctor.toObject()]);
  res.json({ success: true, doctor: shaped });
}
