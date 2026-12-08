import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { pickValid, passwordsMatch, badRequest } from '../utils/adminValidation.js';

const adminFields = 'name email phone role isActive createdAt updatedAt';
const shapeAdmin = user => ({
  _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role,
  isActive: user.isActive !== false, createdAt: user.createdAt, updatedAt: user.updatedAt,
});

async function loadAdmin(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    badRequest(res, 'Invalid administrator ID');
    return null;
  }
  const user = await User.findOne({ _id: req.params.id, role: 'admin' }).select(adminFields);
  if (!user) res.status(404).json({ success: false, message: 'Administrator not found' });
  return user;
}

export async function getMyProfile(req, res) {
  const user = await User.findById(req.user.id).select(adminFields).lean();
  if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
  res.json({ success: true, user: shapeAdmin(user) });
}

export async function listAdministrators(req, res) {
  const admins = await User.find({ role: 'admin' }).select(adminFields).sort({ isActive: -1, createdAt: 1 }).lean();
  res.json({ success: true, administrators: admins.map(shapeAdmin) });
}

export async function createAdministrator(req, res) {
  const { values, errors } = pickValid(req.body, { required: ['name', 'email', 'phone', 'password'] });
  if (errors.length) return badRequest(res, errors);
  if (!passwordsMatch(req.body)) return badRequest(res, 'Password and confirm password must match');
  if (await User.exists({ email: values.email })) {
    return res.status(409).json({ success: false, message: 'Email is already registered' });
  }
  // The admin role is assigned here on the server; any role in the request body is ignored.
  const user = await User.create({
    name: values.name, email: values.email, phone: values.phone,
    password: await bcrypt.hash(values.password, 10), role: 'admin',
  });
  res.status(201).json({ success: true, administrator: shapeAdmin(user) });
}

export async function updateAdministrator(req, res) {
  const { values, errors } = pickValid(req.body, { optional: ['name', 'email', 'phone'] });
  if (errors.length) return badRequest(res, errors);
  if (!Object.keys(values).length) return badRequest(res, 'Provide at least one field to update');
  const admin = await loadAdmin(req, res);
  if (!admin) return;
  if (admin.isActive === false) return res.status(409).json({ success: false, message: 'Deactivated administrators cannot be edited' });
  if (values.email && values.email !== admin.email && await User.exists({ email: values.email, _id: { $ne: admin._id } })) {
    return res.status(409).json({ success: false, message: 'Email is already registered' });
  }
  const updated = await User.findByIdAndUpdate(admin._id, { $set: values }, { new: true, runValidators: true }).select(adminFields).lean();
  res.json({ success: true, administrator: shapeAdmin(updated) });
}

export async function deactivateAdministrator(req, res) {
  const admin = await loadAdmin(req, res);
  if (!admin) return;
  if (String(admin._id) === req.user.id) {
    return res.status(400).json({ success: false, message: 'You cannot deactivate your own account' });
  }
  if (admin.isActive === false) return res.status(409).json({ success: false, message: 'Administrator is already deactivated' });
  const otherActive = await User.countDocuments({ role: 'admin', isActive: { $ne: false }, _id: { $ne: admin._id } });
  if (otherActive < 1) {
    return res.status(409).json({ success: false, message: 'The last active administrator cannot be deactivated' });
  }
  await User.updateOne({ _id: admin._id }, { $set: { isActive: false } });
  // Guard against two admins deactivating each other at the same moment.
  if (await User.countDocuments({ role: 'admin', isActive: { $ne: false } }) < 1) {
    await User.updateOne({ _id: admin._id }, { $set: { isActive: true } });
    return res.status(409).json({ success: false, message: 'The last active administrator cannot be deactivated' });
  }
  res.json({ success: true, administrator: shapeAdmin({ ...admin.toObject(), isActive: false }) });
}
