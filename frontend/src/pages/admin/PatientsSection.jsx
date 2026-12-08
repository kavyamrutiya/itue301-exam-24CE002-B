import React, { useCallback, useEffect, useState } from 'react';
import { useAdminApi, validateForm, Field, Modal, Notice, displayDate } from './adminUtils.jsx';

function PatientForm({ patient, call, onSaved, onCancel }) {
  const [form, setForm] = useState({ name: patient.name, email: patient.email, phone: patient.phone });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    const found = validateForm(form, ['name', 'email', 'phone']);
    setErrors(found); setError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const result = await call(`/admin/patients/${patient._id}`, { method: 'PATCH', body: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() } });
      onSaved(result.patient);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} noValidate className="admin-form">
    <Field label="Full name" name="name" form={form} setForm={setForm} errors={errors} />
    <div className="form-row">
      <Field label="Email address" name="email" type="email" form={form} setForm={setForm} errors={errors} />
      <Field label="Phone number" name="phone" form={form} setForm={setForm} errors={errors} inputMode="numeric" maxLength={10} />
    </div>
    <p className="muted small">Appointment history is not affected by contact changes.</p>
    {error && <p className="form-message error-message" role="alert">{error}</p>}
    <div className="modal-actions">
      <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Cancel</button>
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </div>
  </form>;
}

export default function PatientsSection({ onViewAppointments }) {
  const call = useAdminApi();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try { setPatients((await call('/admin/patients')).patients); }
    catch (error) { if (error.status !== 401 && error.status !== 403) setNotice({ type: 'error', text: error.message }); }
    finally { setLoading(false); }
  }, [call]);
  useEffect(() => { load(); }, [load]);

  const term = search.trim().toLowerCase();
  const visible = patients.filter(patient => !term || [patient.name, patient.email, patient.phone].some(value => value?.toLowerCase().includes(term)));

  return <>
    <div className="section-heading"><div><h2>Manage patients</h2><p className="muted">{patients.length} registered patient(s). Passwords are never shown.</p></div></div>
    <Notice notice={notice} />
    <section className="panel admin-card">
      <div className="toolbar"><label className="search-field">Search<input type="search" placeholder="Name, email or phone" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
      {loading ? <p className="loading">Loading patients…</p> : visible.length === 0 ? <p className="empty">No patients match your search.</p> : <div className="table-scroll"><table className="appointments-table admin-table"><thead><tr><th>Patient</th><th>Email</th><th>Phone</th><th>Registered</th><th>Appointments</th><th>Actions</th></tr></thead><tbody>
        {visible.map(patient => <tr key={patient._id}>
          <td><strong>{patient.name}</strong></td><td>{patient.email}</td><td>{patient.phone}</td><td>{displayDate(patient.createdAt)}</td><td>{patient.totalAppointments}</td>
          <td><div className="row-actions">
            <button className="action-button" onClick={() => onViewAppointments(patient)}>View appointments</button>
            <button className="action-button" onClick={() => setEditing(patient)}>Edit</button>
          </div></td>
        </tr>)}
      </tbody></table></div>}
    </section>
    {editing && <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
      <PatientForm patient={editing} call={call} onCancel={() => setEditing(null)}
        onSaved={patient => { setPatients(items => items.map(item => item._id === patient._id ? patient : item)); setNotice({ type: 'success', text: `${patient.name}'s contact details were updated.` }); setEditing(null); }} />
    </Modal>}
  </>;
}
