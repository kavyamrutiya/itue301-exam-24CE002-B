import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

const statusColors = { booked: 'blue', 'checked-in': 'teal', 'in-consultation': 'orange', completed: 'green', cancelled: 'grey' };
const displayDate = date => new Date(date).toLocaleDateString('en-GB', { timeZone: 'UTC' });

export default function AdminPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [doctorFilter, setDoctorFilter] = useState('All');

  const load = useCallback(async () => {
    try {
      const result = await api('/admin/overview', { token });
      setData(result); setError('');
    } catch (requestError) {
      if (requestError.status === 401) { logout(); navigate('/'); }
      else if (requestError.status === 403) navigate('/', { replace: true });
      else setError(requestError.message);
    } finally { setLoading(false); }
  }, [token, logout, navigate]);

  useEffect(() => {
    load();
    const refresh = setInterval(load, 30000);
    return () => clearInterval(refresh);
  }, [load]);

  if (loading) return <main className="container page"><p>Loading admin panel…</p></main>;

  const stats = data?.stats;
  const cards = stats ? [
    ['Total doctors', stats.totalDoctors],
    ['Available doctors', stats.availableDoctors],
    ['Total patients', stats.totalPatients],
    ['Total appointments', stats.totalAppointments],
    ['Booked appointments', stats.bookedAppointments],
    ['Completed appointments', stats.completedAppointments],
    ['Cancelled appointments', stats.cancelledAppointments],
  ] : [];
  const appointments = (data?.appointments || []).filter(item => (statusFilter === 'All' || item.status === statusFilter)
    && (doctorFilter === 'All' || item.doctorId?._id === doctorFilter));

  return <main className="container page">
    <div className="page-heading admin-heading">
      <div><div className="eyebrow">CLINIC ADMINISTRATION</div><h1>Admin panel</h1><p>Live figures from the MediSlot database. Refreshes every 30 seconds.</p></div>
      <button className="action-button" onClick={load}>Refresh now</button>
    </div>
    {error && <p className="form-message">{error}</p>}
    {stats && <>
      <section className="stats-grid" aria-label="Clinic summary">
        {cards.map(([label, value]) => <article className="panel stat-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </section>

      <section className="panel doctor-appointments admin-section">
        <div className="table-heading"><div><h2>Doctors</h2><p className="muted">{stats.availableDoctors} of {stats.totalDoctors} doctors are accepting new bookings.</p></div></div>
        {data.doctors.length === 0 ? <p className="empty">No doctors in the database.</p> : <div className="table-scroll"><table className="appointments-table admin-table"><thead><tr><th>Doctor</th><th>Specialization</th><th>Consultation fee</th><th>Availability</th><th>Active visits</th><th>Total visits</th></tr></thead><tbody>
          {data.doctors.map(doctor => <tr key={doctor._id}><td><strong>{doctor.name}</strong></td><td>{doctor.specialization}</td><td>₹{doctor.consultationFee}</td><td><span className={`badge ${doctor.isAvailable ? 'green' : 'grey'}`}>{doctor.isAvailable ? 'Available' : 'Unavailable'}</span></td><td>{doctor.activeAppointments}</td><td>{doctor.totalAppointments}</td></tr>)}
        </tbody></table></div>}
      </section>

      <section className="panel doctor-appointments admin-section">
        <div className="table-heading">
          <div><h2>Appointment overview</h2><p className="muted">Showing the {Math.min(data.appointments.length, data.appointmentLimit)} most recent of {stats.totalAppointments} appointments.</p></div>
          <div className="filters">
            <label>Doctor<select value={doctorFilter} onChange={event => setDoctorFilter(event.target.value)}><option value="All">All</option>{data.doctors.map(doctor => <option key={doctor._id} value={doctor._id}>{doctor.name}</option>)}</select></label>
            <label>Status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option>All</option>{Object.keys(stats.appointmentsByStatus).map(status => <option key={status}>{status}</option>)}</select></label>
          </div>
        </div>
        <div className="status-breakdown" aria-label="Appointments by status">
          {Object.entries(stats.appointmentsByStatus).map(([status, count]) => <span key={status} className={`badge ${statusColors[status]}`}>{status}: {count}</span>)}
        </div>
        {appointments.length === 0 ? <p className="empty">No appointments match these filters.</p> : <div className="table-scroll"><table className="appointments-table"><thead><tr><th>Appointment</th><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Visit</th><th>Fee</th><th>Status</th></tr></thead><tbody>
          {appointments.map(item => <tr key={item._id}><td>{item.appointmentNo}</td><td>{item.patientId?.name || 'Deleted patient'}</td><td>{item.doctorId?.name || 'Deleted doctor'}<div className="muted small">{item.doctorId?.specialization}</div></td><td>{displayDate(item.date)}</td><td>{item.timeSlot}</td><td>{item.visitType}</td><td>₹{item.fee}</td><td><span className={`badge ${statusColors[item.status]}`}>{item.status}</span></td></tr>)}
        </tbody></table></div>}
      </section>
    </>}
  </main>;
}
