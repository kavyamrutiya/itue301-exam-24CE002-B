import React from 'react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

export default function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('All');
  const [type, setType] = useState('All');
  useEffect(() => {
    let active = true;
    async function load() {
      try { const result = await api('/appointments/my', { token }); if (active) setAppointments(result.appointments); }
      catch (err) { if (err.status === 401) { logout(); navigate('/'); } else if (active) setError('Unable to load your appointments. Please try again.'); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, [token, logout, navigate]);
  async function cancelAppointment(appointmentNo) {
    const target = appointments.find(item => item.appointmentNo === appointmentNo);
    if (!target) return;
    try { const result = await api(`/appointments/${target._id}/cancel`, { method: 'PATCH', token }); setAppointments(items => items.map(item => item._id === target._id ? { ...result.appointment, doctorId: item.doctorId } : item)); }
    catch (err) { if (err.status === 401) { logout(); navigate('/'); } else setError(err.message); }
  }
  const visible = appointments.filter(item => (status === 'All' || item.status === status) && (type === 'All' || item.visitType === type));
  return <main className="container page"><div className="page-heading"><div className="eyebrow">YOUR VISITS</div><h1>My appointments</h1><p>Stay on top of all your upcoming and past visits.</p></div><div className="filters"><label>Status<select value={status} onChange={e => setStatus(e.target.value)}>{['All', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'].map(value => <option key={value}>{value}</option>)}</select></label><label>Visit type<select value={type} onChange={e => setType(e.target.value)}>{['All', 'in-person', 'video'].map(value => <option key={value}>{value}</option>)}</select></label></div>{loading ? <p>Loading appointments…</p> : error ? <p className="form-message">{error}</p> : visible.length ? <div className="cards">{visible.map(item => <AppointmentCard key={item._id} appointmentNo={item.appointmentNo} doctorName={item.doctorId?.name || 'Doctor'} date={item.date} timeSlot={item.timeSlot} visitType={item.visitType} status={item.status} fee={item.fee} onCancel={cancelAppointment} />)}</div> : <div className="panel empty">No appointments match these filters.</div>}</main>;
}
