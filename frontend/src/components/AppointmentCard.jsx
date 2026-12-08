import React from 'react';
const statusColors = { booked: 'blue', 'checked-in': 'teal', 'in-consultation': 'orange', completed: 'green', cancelled: 'grey' };

export default function AppointmentCard({ appointmentNo, doctorName, date, timeSlot, visitType, status, fee, onCancel }) {
  const formattedDate = new Date(date).toLocaleDateString('en-GB', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
  return <article className="appointment-card"><div className="card-top"><strong>{doctorName}</strong><span className={`badge ${statusColors[status]}`}>{status}</span></div><p className="muted">#{appointmentNo}</p><div className="card-details"><span>📅 {formattedDate}</span><span>🕘 {timeSlot}</span><span>{visitType === 'video' ? <b className="video-tag">VIDEO</b> : 'In-person'}</span><span>₹{fee}</span></div>{status === 'booked' && <button className="cancel-button" onClick={() => onCancel(appointmentNo)}>Cancel</button>}</article>;
}
