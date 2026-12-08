import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { clinicNow } from '../utils/clinicTime.js';

const nextActions = {
  booked: { label: 'Check In', status: 'checked-in' },
  'checked-in': { label: 'Start Consultation', status: 'in-consultation' },
  'in-consultation': { label: 'Complete Consultation', status: 'completed' },
};
const statusColors = { booked: 'blue', 'checked-in': 'teal', 'in-consultation': 'orange', completed: 'green', cancelled: 'grey' };
const statusOptions = ['All', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];
const dateKey = appointment => new Date(appointment.date).toISOString().slice(0, 10);
const displayDate = date => new Date(date).toLocaleDateString('en-GB', { timeZone: 'UTC' });

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [updatingId, setUpdatingId] = useState(null);
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await api('/appointments/doctor', { token });
        if (active) { setDoctor(result.doctor); setAppointments(result.appointments); setError(''); }
      } catch (requestError) {
        if (requestError.status === 401) { logout(); navigate('/'); }
        else if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    const refresh = setInterval(load, 30000);
    const clock = setInterval(() => setNow(new Date()), 30000);
    return () => { active = false; clearInterval(refresh); clearInterval(clock); };
  }, [token, logout, navigate]);

  async function changeAvailability() {
    if (!doctor || savingAvailability) return;
    setSavingAvailability(true); setError(''); setMessage('');
    try {
      const result = await api(`/doctors/${doctor._id}`, {
        method: 'PATCH', token, body: JSON.stringify({ isAvailable: !doctor.isAvailable }),
      });
      setDoctor(result.doctor);
      setMessage(result.doctor.isAvailable ? 'You are available for new bookings.' : 'You are unavailable for new bookings. Existing appointments remain scheduled.');
    } catch (requestError) {
      if (requestError.status === 401) { logout(); navigate('/'); }
      else setError(requestError.message);
    } finally { setSavingAvailability(false); }
  }

  async function advance(appointment) {
    const action = nextActions[appointment.status];
    if (!action || updatingId) return;
    setUpdatingId(appointment._id); setError(''); setMessage('');
    try {
      const result = await api(`/appointments/${appointment._id}/status`, {
        method: 'PATCH', token, body: JSON.stringify({ status: action.status }),
      });
      setAppointments(items => items.map(item => item._id === appointment._id
        ? { ...result.appointment, patientId: item.patientId } : item));
      setMessage(`${appointment.appointmentNo} moved to ${action.status}.`);
    } catch (requestError) {
      if (requestError.status === 401) { logout(); navigate('/'); }
      else setError(requestError.message);
    } finally { setUpdatingId(null); }
  }

  const current = clinicNow(now);
  const activeStatuses = new Set(['booked', 'checked-in', 'in-consultation']);
  const stats = [
    ['Today’s appointments', appointments.filter(item => dateKey(item) === current.date).length],
    ['Upcoming appointments', appointments.filter(item => activeStatuses.has(item.status)
      && (dateKey(item) > current.date || (dateKey(item) === current.date && item.timeSlot > `${String(Math.floor(current.minutes / 60)).padStart(2, '0')}:${String(current.minutes % 60).padStart(2, '0')}`))).length],
    ['Booked patients', appointments.filter(item => item.status === 'booked').length],
    ['Checked-in patients', appointments.filter(item => item.status === 'checked-in').length],
    ['In consultation', appointments.filter(item => item.status === 'in-consultation').length],
    ['Completed', appointments.filter(item => item.status === 'completed').length],
    ['Cancelled', appointments.filter(item => item.status === 'cancelled').length],
  ];
  const visible = appointments.filter(item => (!dateFilter || dateKey(item) === dateFilter)
    && (statusFilter === 'All' || item.status === statusFilter));

  return <main className="container page">
    <div className="page-heading"><div className="eyebrow">CLINIC WORKSPACE</div><h1>Doctor dashboard</h1><p>Manage your appointments and availability. Times are shown in Asia/Kolkata.</p></div>
    {loading ? <p>Loading doctor tools…</p> : <>
      {error && <p className="form-message">{error}</p>}
      {message && <p className="form-message">{message}</p>}
      {doctor && <>
        <section className="panel doctor-availability">
          <div><h2>{doctor.name}</h2><p className="muted">{doctor.specialization} · Consultation fee ₹{doctor.consultationFee}</p><strong className={doctor.isAvailable ? 'available-text' : 'unavailable-text'}>{doctor.isAvailable ? 'Available for appointments' : 'Unavailable for appointments'}</strong></div>
          <button className="primary" onClick={changeAvailability} disabled={savingAvailability}>{savingAvailability ? 'Updating…' : doctor.isAvailable ? 'Set unavailable' : 'Set available'}</button>
        </section>
        <section className="stats-grid" aria-label="Appointment summary">
          {stats.map(([label, value]) => <article className="panel stat-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
        </section>
        <section className="panel doctor-appointments">
          <div className="table-heading"><div><h2>Appointments</h2><p className="muted">Only patients assigned to your doctor profile appear here.</p></div><div className="filters"><label>Date<input type="date" value={dateFilter} onChange={event => setDateFilter(event.target.value)} /></label><label>Status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>{statusOptions.map(status => <option key={status}>{status}</option>)}</select></label></div></div>
          {visible.length === 0 ? <p className="empty">No appointments match these filters.</p> : <div className="table-scroll"><table className="appointments-table"><thead><tr><th>Appointment</th><th>Patient</th><th>Date</th><th>Time</th><th>Visit</th><th>Fee</th><th>Status</th><th>Action</th></tr></thead><tbody>{visible.map(item => <tr key={item._id}><td>{item.appointmentNo}</td><td>{item.patientId?.name || 'Patient'}</td><td>{displayDate(item.date)}</td><td>{item.timeSlot}</td><td>{item.visitType}</td><td>₹{item.fee}</td><td><span className={`badge ${statusColors[item.status]}`}>{item.status}</span></td><td>{nextActions[item.status] ? <button className="action-button" disabled={updatingId === item._id} onClick={() => advance(item)}>{updatingId === item._id ? 'Updating…' : nextActions[item.status].label}</button> : <span className="muted">—</span>}</td></tr>)}</tbody></table></div>}
        </section>
      </>}
    </>}
  </main>;
}
