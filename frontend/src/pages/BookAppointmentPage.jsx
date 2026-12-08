import React from 'react';
import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/doctors').then(result => setDoctors(result.doctors)).catch(err => setMessage(err.message)); }, []);
  const doctor = doctors.find(item => item._id === doctorId);
  const payableFee = doctor ? (visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee) : 0;
  async function submit(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { const result = await api('/appointments', { method: 'POST', token, body: JSON.stringify({ doctorId, date, timeSlot, visitType }) }); setMessage(`Booked successfully. Appointment number: ${result.appointment.appointmentNo}`); }
    catch (err) { if (err.status === 401) logout(); setMessage(err.message); }
    finally { setBusy(false); }
  }
  return <main className="container page"><div className="page-heading"><div className="eyebrow">BOOK A VISIT</div><h1>Find your next appointment</h1><p>Choose a specialist and a time that works for you.</p></div><section className="panel form-panel"><form onSubmit={submit}><label>Doctor<select value={doctorId} onChange={e => setDoctorId(e.target.value)} required><option value="">Choose a doctor</option>{doctors.map(item => <option key={item._id} value={item._id} disabled={!item.isAvailable}>{item.name} · {item.specialization}{!item.isAvailable ? ' (Unavailable)' : ''}</option>)}</select></label><div className="form-row"><label>Date<input type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={e => setDate(e.target.value)} onInput={e => setDate(e.target.value)} required /></label><label>Time slot<select value={timeSlot} onChange={e => setTimeSlot(e.target.value)}>{slots.map(slot => <option key={slot}>{slot}</option>)}</select></label></div><label>Visit type<select value={visitType} onChange={e => setVisitType(e.target.value)}><option value="in-person">In-person</option><option value="video">Video</option></select></label><div className="fee-line"><span>Payable fee</span><strong>₹{payableFee}</strong></div>{message && <p className="form-message">{message}</p>}<button className="primary" disabled={busy}>{busy ? 'Booking…' : 'Confirm appointment'}</button></form></section></main>;
}
