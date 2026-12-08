import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDb } from './config/db.js';
import requestLogger from './middleware/requestLogger.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { registerReminderListener } from './listeners/reminderListener.js';

const app = express();
app.use(requestLogger);
app.use(cors());
app.use(express.json());
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/doctors', doctorRoutes);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use(notFound);
app.use(errorHandler);

try {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  await connectDb();
  registerReminderListener();
  app.listen(process.env.PORT || 5000, () => console.log(`MediSlot API listening on ${process.env.PORT || 5000}`));
} catch (error) {
  console.error('Startup failed:', error);
  process.exit(1);
}
