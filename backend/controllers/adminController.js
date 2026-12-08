import Appointment, { statuses } from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';

const RECENT_APPOINTMENT_LIMIT = 50;

export async function adminOverview(req, res) {
  const [totalDoctors, availableDoctors, totalPatients, statusCounts, doctors, appointmentsPerDoctor, recentAppointments] = await Promise.all([
    Doctor.countDocuments(),
    Doctor.countDocuments({ isAvailable: true }),
    User.countDocuments({ role: 'patient' }),
    Appointment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Doctor.find().sort({ name: 1 }).select('name specialization consultationFee isAvailable').lean(),
    Appointment.aggregate([{ $group: { _id: '$doctorId', total: { $sum: 1 }, active: { $sum: { $cond: [{ $in: ['$status', ['booked', 'checked-in', 'in-consultation']] }, 1, 0] } } } }]),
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
  const totalAppointments = Object.values(byStatus).reduce((sum, count) => sum + count, 0);
  const perDoctor = new Map(appointmentsPerDoctor.map(({ _id, total, active }) => [String(_id), { total, active }]));

  res.json({
    success: true,
    stats: {
      totalDoctors,
      availableDoctors,
      totalPatients,
      totalAppointments,
      bookedAppointments: byStatus.booked,
      completedAppointments: byStatus.completed,
      cancelledAppointments: byStatus.cancelled,
      appointmentsByStatus: byStatus,
    },
    doctors: doctors.map(doctor => ({
      ...doctor,
      totalAppointments: perDoctor.get(String(doctor._id))?.total || 0,
      activeAppointments: perDoctor.get(String(doctor._id))?.active || 0,
    })),
    appointments: recentAppointments,
    appointmentLimit: RECENT_APPOINTMENT_LIMIT,
  });
}
