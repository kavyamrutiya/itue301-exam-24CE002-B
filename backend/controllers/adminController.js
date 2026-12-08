import Appointment, { statuses } from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import { clinicNow } from '../utils/clinicTime.js';

const RECENT_APPOINTMENT_LIMIT = 8;

export async function adminDashboard(req, res) {
  // Appointment dates are stored at UTC midnight of the Asia/Kolkata clinic date.
  const today = new Date(`${clinicNow().date}T00:00:00.000Z`);
  const activeDoctor = { isActive: { $ne: false } };
  const [totalDoctors, availableDoctors, deactivatedDoctors, totalPatients, totalAdministrators, todaysAppointments, statusCounts, revenue, recentAppointments] = await Promise.all([
    Doctor.countDocuments(activeDoctor),
    Doctor.countDocuments({ ...activeDoctor, isAvailable: true }),
    Doctor.countDocuments({ isActive: false }),
    User.countDocuments({ role: 'patient' }),
    User.countDocuments({ role: 'admin', isActive: { $ne: false } }),
    Appointment.countDocuments({ date: today }),
    Appointment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Appointment.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, total: { $sum: '$fee' } } }]),
    Appointment.find()
      .sort({ createdAt: -1 })
      .limit(RECENT_APPOINTMENT_LIMIT)
      .select('appointmentNo patientId doctorId date timeSlot visitType fee status createdAt')
      .populate('patientId', 'name')
      .populate('doctorId', 'name specialization')
      .lean(),
  ]);

  const byStatus = Object.fromEntries(statuses.map(status => [status, 0]));
  for (const { _id, count } of statusCounts) byStatus[_id] = count;

  res.json({
    success: true,
    clinicDate: clinicNow().date,
    stats: {
      totalDoctors,
      availableDoctors,
      unavailableDoctors: totalDoctors - availableDoctors,
      deactivatedDoctors,
      totalPatients,
      totalAdministrators,
      totalAppointments: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
      todaysAppointments,
      bookedAppointments: byStatus.booked,
      checkedInAppointments: byStatus['checked-in'],
      inConsultationAppointments: byStatus['in-consultation'],
      completedAppointments: byStatus.completed,
      cancelledAppointments: byStatus.cancelled,
      completedRevenue: revenue[0]?.total || 0,
    },
    recentAppointments,
  });
}
