import 'dotenv/config';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';

if (!process.env.SEED_PATIENT_PASSWORD || !process.env.SEED_DOCTOR_PASSWORD) {
  console.error('Set SEED_PATIENT_PASSWORD and SEED_DOCTOR_PASSWORD before seeding');
  process.exit(1);
}

try {
  await connectDb();
  const doctors = [
    { name: 'Dr. Ananya Shah', specialization: 'General Medicine', consultationFee: 500, isAvailable: true },
    { name: 'Dr. Rohan Mehta', specialization: 'Dermatology', consultationFee: 800, isAvailable: true },
    { name: 'Dr. Priya Desai', specialization: 'Cardiology', consultationFee: 1200, isAvailable: false },
  ];
  for (const doctor of doctors) {
    await Doctor.updateOne({ name: doctor.name }, { $set: doctor }, { upsert: true, runValidators: true });
  }
  const assignedProfile = await Doctor.findOne({ name: 'Dr. Ananya Shah' });
  const users = [
    { name: 'Test Patient', email: 'patient@medislot.example', phone: '9876543210', role: 'patient', password: process.env.SEED_PATIENT_PASSWORD },
    { name: 'Dr. Ananya Shah', email: 'doctor@medislot.example', phone: '9876543211', role: 'doctor', doctorProfileId: assignedProfile._id, password: process.env.SEED_DOCTOR_PASSWORD },
  ];
  for (const user of users) {
    await User.updateOne({ email: user.email }, { $set: { ...user, password: await bcrypt.hash(user.password, 10) } }, { upsert: true, runValidators: true });
  }
  console.log('Seeded 3 doctors and 2 test accounts');
} catch (error) {
  console.error('Seed failed:', error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
