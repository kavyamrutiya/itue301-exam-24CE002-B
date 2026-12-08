import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  phone: { type: String, required: true, match: [/^\d{10}$/, 'Phone must have 10 digits'] },
  role: { type: String, enum: ['patient', 'doctor', 'admin'], default: 'patient' },
  // Deactivated accounts cannot log in and their existing tokens are rejected by authGuard.
  isActive: { type: Boolean, default: true },
  doctorProfileId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', unique: true, sparse: true },
}, { timestamps: true, collection: 'User' });

export default mongoose.model('User', schema);
