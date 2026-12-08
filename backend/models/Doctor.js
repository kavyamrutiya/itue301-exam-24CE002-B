import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  specialization: { type: String, required: true, trim: true },
  consultationFee: { type: Number, required: true, min: 100, max: 5000 },
  isAvailable: { type: Boolean, default: true },
  // Deactivated doctors keep their appointment history but are hidden from booking.
  isActive: { type: Boolean, default: true },
}, { timestamps: true, collection: 'Doctor' });

export default mongoose.model('Doctor', schema);
