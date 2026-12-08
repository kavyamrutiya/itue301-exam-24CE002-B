import React, { useCallback, useEffect, useState } from 'react';
import { useAdminApi, validateForm, Field, Modal, ConfirmDialog, Notice, rupees } from './adminUtils.jsx';

const emptyDoctor = { name: '', email: '', phone: '', specialization: '', consultationFee: '', isAvailable: true, password: '', confirmPassword: '' };

function DoctorForm({ initial, mode, onSaved, onCancel, call }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hasAccount = mode === 'create' || Boolean(initial.hasAccount);
  const fields = ['name', 'specialization', 'consultationFee', ...(hasAccount ? ['email', 'phone'] : []), ...(mode === 'create' ? ['password', 'confirmPassword'] : [])];

  async function submit(event) {
    event.preventDefault();
    const found = validateForm(form, fields);
    setErrors(found); setError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    const body = {
      name: form.name.trim(), specialization: form.specialization.trim(), consultationFee: Number(form.consultationFee), isAvailable: form.isAvailable,
      ...(hasAccount ? { email: form.email.trim(), phone: form.phone.trim() } : {}),
      ...(mode === 'create' ? { password: form.password, confirmPassword: form.confirmPassword } : {}),
    };
    try {
      const result = mode === 'create'
        ? await call('/admin/doctors', { method: 'POST', body })
        : await call(`/admin/doctors/${initial._id}`, { method: 'PATCH', body });
      onSaved(result.doctor);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  return <form onSubmit={submit} noValidate className="admin-form">
    <div className="form-row">
      <Field label="Full name" name="name" form={form} setForm={setForm} errors={errors} required />
      <Field label="Specialization" name="specialization" form={form} setForm={setForm} errors={errors} required />
    </div>
    {hasAccount ? <div className="form-row">
      <Field label="Email address" name="email" type="email" form={form} setForm={setForm} errors={errors} required />
      <Field label="Phone number" name="phone" form={form} setForm={setForm} errors={errors} inputMode="numeric" maxLength={10} required />
    </div> : <p className="muted small">This doctor profile has no login account, so email and phone are not stored.</p>}
    <div className="form-row">
      <Field label="Consultation fee (₹)" name="consultationFee" type="number" min={100} max={5000} step={1} form={form} setForm={setForm} errors={errors} required />
      <label>Availability
        <select value={form.isAvailable ? 'yes' : 'no'} onChange={event => setForm(current => ({ ...current, isAvailable: event.target.value === 'yes' }))}>
          <option value="yes">Available for bookings</option><option value="no">Unavailable</option>
        </select>
      </label>
    </div>
    {mode === 'create' && <div className="form-row">
      <Field label="Initial login password" name="password" type="password" autoComplete="new-password" form={form} setForm={setForm} errors={errors} required />
      <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" form={form} setForm={setForm} errors={errors} required />
    </div>}
    {mode === 'edit' && <p className="muted small">Fee changes apply to new bookings only; existing appointments keep their fee.</p>}
    {error && <p className="form-message error-message" role="alert">{error}</p>}
    <div className="modal-actions">
      <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Cancel</button>
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : mode === 'create' ? 'Create doctor' : 'Save changes'}</button>
    </div>
  </form>;
}

export default function DoctorsSection() {
  const call = useAdminApi();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try { setDoctors((await call('/admin/doctors')).doctors); }
    catch (error) { if (error.status !== 401 && error.status !== 403) setNotice({ type: 'error', text: error.message }); }
    finally { setLoading(false); }
  }, [call]);
  useEffect(() => { load(); }, [load]);

  const replace = doctor => setDoctors(items => items.some(item => item._id === doctor._id)
    ? items.map(item => item._id === doctor._id ? doctor : item) : [doctor, ...items]);

  async function toggleAvailability(doctor) {
    setBusyId(doctor._id); setNotice(null);
    try {
      const result = await call(`/admin/doctors/${doctor._id}/availability`, { method: 'PATCH', body: { isAvailable: !doctor.isAvailable } });
      replace(result.doctor);
      setNotice({ type: 'success', text: `${doctor.name} is now ${result.doctor.isAvailable ? 'available' : 'unavailable'} for new bookings. Existing appointments are unchanged.` });
    } catch (error) { setNotice({ type: 'error', text: error.message }); }
    finally { setBusyId(null); }
  }

  async function deactivate() {
    const doctor = confirming;
    setBusyId(doctor._id);
    try {
      const result = await call(`/admin/doctors/${doctor._id}/deactivate`, { method: 'PATCH' });
      replace(result.doctor);
      setNotice({ type: 'success', text: `${doctor.name} was deactivated. Their appointment history is preserved.` });
    } catch (error) { setNotice({ type: 'error', text: error.message }); }
    finally { setBusyId(null); setConfirming(null); }
  }

  const term = search.trim().toLowerCase();
  const visible = doctors.filter(doctor => (showInactive || doctor.isActive)
    && (!term || [doctor.name, doctor.specialization, doctor.account?.email, doctor.account?.phone].some(value => value?.toLowerCase().includes(term))));

  return <>
    <div className="section-heading">
      <div><h2>Manage doctors</h2><p className="muted">Add doctors with a login account, edit profiles and control availability.</p></div>
      <button className="primary compact" onClick={() => setEditing({ mode: 'create', doctor: emptyDoctor })}>+ Add doctor</button>
    </div>
    <Notice notice={notice} />
    <section className="panel admin-card">
      <div className="toolbar">
        <label className="search-field">Search<input type="search" placeholder="Name, specialization, email or phone" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label className="checkbox-label"><input type="checkbox" checked={showInactive} onChange={event => setShowInactive(event.target.checked)} /> Show deactivated</label>
      </div>
      {loading ? <p className="loading">Loading doctors…</p> : visible.length === 0 ? <p className="empty">No doctors match your search.</p> : <div className="table-scroll"><table className="appointments-table admin-table"><thead><tr><th>Doctor</th><th>Contact</th><th>Fee</th><th>Availability</th><th>Visits</th><th>Actions</th></tr></thead><tbody>
        {visible.map(doctor => <tr key={doctor._id} className={doctor.isActive ? '' : 'inactive-row'}>
          <td><strong>{doctor.name}</strong><div className="muted small">{doctor.specialization}</div></td>
          <td>{doctor.account ? <>{doctor.account.email}<div className="muted small">{doctor.account.phone}</div></> : <span className="muted small">No login account</span>}</td>
          <td>{rupees(doctor.consultationFee)}</td>
          <td>{doctor.isActive
            ? <label className="switch"><input type="checkbox" checked={doctor.isAvailable} disabled={busyId === doctor._id} onChange={() => toggleAvailability(doctor)} aria-label={`Availability for ${doctor.name}`} /><span>{doctor.isAvailable ? 'Available' : 'Unavailable'}</span></label>
            : <span className="badge grey">Deactivated</span>}</td>
          <td>{doctor.activeAppointments} active<div className="muted small">{doctor.totalAppointments} total</div></td>
          <td><div className="row-actions">{doctor.isActive ? <>
            <button className="action-button" onClick={() => setEditing({ mode: 'edit', doctor: { ...doctor, email: doctor.account?.email || '', phone: doctor.account?.phone || '', hasAccount: Boolean(doctor.account), password: '', confirmPassword: '' } })}>Edit</button>
            <button className="danger-link" onClick={() => setConfirming(doctor)} disabled={busyId === doctor._id}>Deactivate</button>
          </> : <span className="muted small">History kept</span>}</div></td>
        </tr>)}
      </tbody></table></div>}
    </section>
    {editing && <Modal title={editing.mode === 'create' ? 'Add doctor' : `Edit ${editing.doctor.name}`} onClose={() => setEditing(null)}>
      <DoctorForm initial={editing.doctor} mode={editing.mode} call={call} onCancel={() => setEditing(null)}
        onSaved={doctor => { replace(doctor); setNotice({ type: 'success', text: editing.mode === 'create' ? `${doctor.name} was added and can now log in.` : `${doctor.name} was updated.` }); setEditing(null); }} />
    </Modal>}
    {confirming && <ConfirmDialog title="Deactivate doctor?" confirmLabel="Deactivate doctor" busy={busyId === confirming._id}
      message={`${confirming.name} will be hidden from booking and their login will be disabled immediately. ${confirming.activeAppointments} active appointment(s) and all history are kept. This cannot be undone from the panel.`}
      onConfirm={deactivate} onCancel={() => setConfirming(null)} />}
  </>;
}
