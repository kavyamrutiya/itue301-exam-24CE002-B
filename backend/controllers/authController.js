import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const publicUser = user => ({
  id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role,
  ...(user.role === 'doctor' ? { doctorProfileId: user.doctorProfileId } : {}),
});

export async function register(req, res) {
  const { name, email, password, phone } = req.body || {};
  if (!name || !email || typeof password !== 'string' || password.length < 8 || !phone) {
    return res.status(400).json({ success: false, message: 'Name, email, password of at least 8 characters and phone are required' });
  }
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10), phone, role: 'patient' });
  res.status(201).json({ success: true, user: publicUser(user) });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  const user = await User.findOne({ email: String(email || '').toLowerCase() }).select('+password');
  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
  if (user.isActive === false) {
    return res.status(403).json({ success: false, message: 'This account has been deactivated. Please contact the clinic administrator.' });
  }
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  res.json({ success: true, token, user: publicUser(user) });
}
