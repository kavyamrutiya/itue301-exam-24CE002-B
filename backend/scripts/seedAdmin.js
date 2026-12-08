import 'dotenv/config';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import User from '../models/User.js';

// Admin credentials come only from the local environment, never from source control.
const email = String(process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD || '';
const name = process.env.SEED_ADMIN_NAME || 'Clinic Administrator';
const phone = process.env.SEED_ADMIN_PHONE || '9000000000';

if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 12) {
  console.error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (at least 12 characters) before seeding the admin account');
  process.exit(1);
}

try {
  await connectDb();
  const existing = await User.findOne({ email }).select('role');
  if (existing && existing.role !== 'admin') {
    throw new Error(`${email} already belongs to a ${existing.role} account; choose a different admin email`);
  }
  await User.updateOne(
    { email },
    { $set: { name, email, phone, role: 'admin', password: await bcrypt.hash(password, 10) }, $unset: { doctorProfileId: '' } },
    { upsert: true, runValidators: true },
  );
  console.log(`Admin account ${existing ? 'updated' : 'created'} for ${email}`);
} catch (error) {
  console.error('Admin seed failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
