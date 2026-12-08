import React, { useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { clinicNow, isSlotElapsed } from '../utils/clinicTime.js';

const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [visitType, setVisitType] = useState('in-person');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const submitting = useRef(false);

  useEffect(() => {
    api('/doctors').then(result => setDoctors(result.doctors)).catch(error => setMessage(error.message));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (timeSlot && isSlotElapsed(date, timeSlot, now)) setTimeSlot('');
  }, [date, timeSlot, now]);

  const today = clinicNow(now).date;
  const noSlotsToday = date === today && slots.every(slot => isSlotElapsed(date, slot, now));
  const doctor = doctors.find(item => item._id === doctorId);
  const payableFee = doctor
    ? (visitType === 'video' ? Math.round(doctor.consultationFee * 0.8) : doctor.consultationFee)
    : 0;
  const canSubmit = doctor?.isAvailable && date && timeSlot && !isSlotElapsed(date, timeSlot, now) && !busy;

  function changeDate(event) {
    const nextDate = event.target.value;
    setDate(nextDate);
    setTimeSlot(current => isSlotElapsed(nextDate, current, new Date()) ? '' : current);
    setMessage('');
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting.current || !doctor?.isAvailable || !date || !timeSlot) return;
    if (isSlotElapsed(date, timeSlot, new Date())) {
      setTimeSlot('');
      setMessage('That time slot has passed. Please choose another.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await api('/appointments', {
        method: 'POST', token,
        body: JSON.stringify({ doctorId, date, timeSlot, visitType }),
      });
      setMessage(`Booked successfully. Appointment number: ${result.appointment.appointmentNo}`);
    } catch (error) {
      if (error.status === 401) logout();
      setMessage(error.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <main className="container page">
    <div className="page-heading"><div className="eyebrow">BOOK A VISIT</div><h1>Find your next appointment</h1><p>Choose a specialist and a time that works for you.</p></div>
    <section className="panel form-panel"><form onSubmit={submit}>
      <label>Doctor
        <select value={doctorId} onChange={event => { setDoctorId(event.target.value); setMessage(''); }} disabled={busy} required>
          <option value="">Choose a doctor</option>
          {doctors.map(item => <option key={item._id} value={item._id} disabled={!item.isAvailable}>{item.name} · {item.specialization}{!item.isAvailable ? ' (Unavailable)' : ''}</option>)}
        </select>
      </label>
      <div className="form-row">
        <label>Date<input type="date" min={today} value={date} onChange={changeDate} onInput={changeDate} disabled={busy} required /></label>
        <label>Time slot
          <select value={timeSlot} onChange={event => { setTimeSlot(event.target.value); setMessage(''); }} disabled={busy || !date || noSlotsToday} required>
            <option value="">Choose a time</option>
            {slots.map(slot => <option key={slot} value={slot} disabled={isSlotElapsed(date, slot, now)}>{slot}</option>)}
          </select>
        </label>
      </div>
      {noSlotsToday && <p className="form-message">No remaining appointment slots for today. Please select another date.</p>}
      <label>Visit type
        <select value={visitType} onChange={event => { setVisitType(event.target.value); setMessage(''); }} disabled={busy}>
          <option value="in-person">In-person</option><option value="video">Video</option>
        </select>
      </label>
      <p className="muted">All times are shown in Asia/Kolkata.</p>
      <div className="fee-line"><span>Payable fee</span><strong>₹{payableFee}</strong></div>
      {message && <p className="form-message">{message}</p>}
      <button className="primary" disabled={!canSubmit}>{busy ? 'Booking…' : 'Confirm appointment'}</button>
    </form></section>
  </main>;
}
