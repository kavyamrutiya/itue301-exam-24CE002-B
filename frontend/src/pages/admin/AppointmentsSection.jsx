import React, { useEffect, useState } from 'react';
import { useAdminApi, Modal, Notice, statusColors, statuses, displayDate, displayDateTime, rupees } from './adminUtils.jsx';

const emptyFilters = { doctorId: '', patientId: '', date: '', status: '', visitType: '', q: '' };

export default function AppointmentsSection({ initialFilters }) {
  const call = useAdminApi();
  const [filters, setFilters] = useState({ ...emptyFilters, ...initialFilters });
  const [query, setQuery] = useState(filters.q);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [result, setResult] = useState({ appointments: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    Promise.all([call('/admin/doctors'), call('/admin/patients')])
      .then(([doctorResult, patientResult]) => { setDoctors(doctorResult.doctors); setPatients(patientResult.patients); })
      .catch(error => { if (error.status !== 401 && error.status !== 403) setNotice({ type: 'error', text: error.message }); });
  }, [call]);

  // Debounce the appointment-number search so each keystroke does not hit the API.
  useEffect(() => {
    const timer = setTimeout(() => setFilters(current => current.q === query ? current : { ...current, q: query }), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    call(`/admin/appointments?${params}`)
      .then(data => { if (active) { setResult(data); setNotice(null); } })
      .catch(error => { if (active && error.status !== 401 && error.status !== 403) setNotice({ type: 'error', text: error.message }); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [call, filters]);

  const update = key => event => setFilters(current => ({ ...current, [key]: event.target.value }));
  const hasFilters = Object.values(filters).some(Boolean);

  return <>
    <div className="section-heading"><div><h2>Manage appointments</h2><p className="muted">All appointments across doctors and patients. Status changes are made by the assigned doctor.</p></div></div>
    <Notice notice={notice} />
    <section className="panel admin-card">
      <div className="filter-grid">
        <label>Appointment no.<input type="search" placeholder="e.g. MS1765…" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>Doctor<select value={filters.doctorId} onChange={update('doctorId')}><option value="">All doctors</option>{doctors.map(doctor => <option key={doctor._id} value={doctor._id}>{doctor.name}{doctor.isActive ? '' : ' (deactivated)'}</option>)}</select></label>
        <label>Patient<select value={filters.patientId} onChange={update('patientId')}><option value="">All patients</option>{patients.map(patient => <option key={patient._id} value={patient._id}>{patient.name} · {patient.email}</option>)}</select></label>
        <label>Date<input type="date" value={filters.date} onChange={update('date')} /></label>
        <label>Status<select value={filters.status} onChange={update('status')}><option value="">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
        <label>Visit type<select value={filters.visitType} onChange={update('visitType')}><option value="">All types</option><option value="in-person">in-person</option><option value="video">video</option></select></label>
      </div>
      <div className="toolbar-meta">
        <span className="muted">{loading ? 'Loading…' : `${result.total} appointment(s)${result.total > result.appointments.length ? `, showing the first ${result.appointments.length}` : ''}`}</span>
        {hasFilters && <button className="text-button" onClick={() => { setFilters(emptyFilters); setQuery(''); }}>Clear filters</button>}
      </div>
      {loading && result.appointments.length === 0 ? <p className="loading">Loading appointments…</p> : result.appointments.length === 0 ? <p className="empty">No appointments match these filters.</p> : <div className="table-scroll"><table className="appointments-table"><thead><tr><th>Appointment</th><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Visit</th><th>Fee</th><th>Status</th><th></th></tr></thead><tbody>
        {result.appointments.map(item => <tr key={item._id}>
          <td>{item.appointmentNo}</td><td>{item.patientId?.name || 'Unknown patient'}</td>
          <td>{item.doctorId?.name || 'Unknown doctor'}<div className="muted small">{item.doctorId?.specialization}</div></td>
          <td>{displayDate(item.date)}</td><td>{item.timeSlot}</td><td>{item.visitType}</td><td>{rupees(item.fee)}</td>
          <td><span className={`badge ${statusColors[item.status]}`}>{item.status}</span></td>
          <td><button className="action-button" onClick={() => setSelected(item)}>Details</button></td>
        </tr>)}
      </tbody></table></div>}
    </section>
    {selected && <Modal title={`Appointment ${selected.appointmentNo}`} onClose={() => setSelected(null)}>
      <dl className="details-list">
        <dt>Status</dt><dd><span className={`badge ${statusColors[selected.status]}`}>{selected.status}</span></dd>
        <dt>Patient</dt><dd>{selected.patientId?.name || '—'}<div className="muted small">{selected.patientId?.email} · {selected.patientId?.phone}</div></dd>
        <dt>Doctor</dt><dd>{selected.doctorId?.name || '—'}<div className="muted small">{selected.doctorId?.specialization}</div></dd>
        <dt>Date and time</dt><dd>{displayDate(selected.date)} at {selected.timeSlot} (Asia/Kolkata)</dd>
        <dt>Visit type</dt><dd>{selected.visitType}</dd>
        <dt>Fee charged</dt><dd>{rupees(selected.fee)}</dd>
        <dt>Booked on</dt><dd>{displayDateTime(selected.createdAt)}</dd>
        <dt>Last updated</dt><dd>{displayDateTime(selected.updatedAt)}</dd>
      </dl>
      <p className="muted small">Clinical status changes are restricted to the assigned doctor; cancellations to the patient.</p>
      <div className="modal-actions"><button className="secondary-button" onClick={() => setSelected(null)}>Close</button></div>
    </Modal>}
  </>;
}
