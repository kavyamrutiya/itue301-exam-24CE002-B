import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAdminApi, validateForm, Field, Modal, ConfirmDialog, Notice, displayDate } from './adminUtils.jsx';

const emptyAdmin = { name: '', email: '', phone: '', password: '', confirmPassword: '' };

export function AdminContactForm({ admin, call, onSaved, onCancel, submitLabel = 'Save changes' }) {
  const [form, setForm] = useState({ name: admin.name, email: admin.email, phone: admin.phone });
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
      const result = await call(`/admin/administrators/${admin._id}`, { method: 'PATCH', body: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() } });
      onSaved(result.administrator);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} noValidate className="admin-form">
    <Field label="Full name" name="name" form={form} setForm={setForm} errors={errors} />
    <div className="form-row">
      <Field label="Email address" name="email" type="email" form={form} setForm={setForm} errors={errors} />
      <Field label="Phone number" name="phone" form={form} setForm={setForm} errors={errors} inputMode="numeric" maxLength={10} />
    </div>
    {error && <p className="form-message error-message" role="alert">{error}</p>}
    <div className="modal-actions">
      {onCancel && <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>Cancel</button>}
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </div>
  </form>;
}

export default function AdministratorsSection() {
  const call = useAdminApi();
  const { user } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState(emptyAdmin);
  const [errors, setErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try { setAdmins((await call('/admin/administrators')).administrators); }
    catch (error) { if (error.status !== 401 && error.status !== 403) setNotice({ type: 'error', text: error.message }); }
    finally { setLoading(false); }
  }, [call]);
  useEffect(() => { load(); }, [load]);

  const activeCount = admins.filter(admin => admin.isActive).length;

  async function create(event) {
    event.preventDefault();
    const found = validateForm(form, ['name', 'email', 'phone', 'password', 'confirmPassword']);
    setErrors(found); setNotice(null);
    if (Object.keys(found).length) return;
    setCreating(true);
    try {
      const result = await call('/admin/administrators', { method: 'POST', body: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password, confirmPassword: form.confirmPassword } });
      setAdmins(items => [...items, result.administrator]);
      setForm(emptyAdmin); setErrors({});
      setNotice({ type: 'success', text: `${result.administrator.name} can now sign in as an administrator.` });
    } catch (error) { setNotice({ type: 'error', text: error.message }); }
    finally { setCreating(false); }
  }

  async function deactivate() {
    const admin = confirming;
    setBusyId(admin._id);
    try {
      const result = await call(`/admin/administrators/${admin._id}/deactivate`, { method: 'PATCH' });
      setAdmins(items => items.map(item => item._id === admin._id ? result.administrator : item));
      setNotice({ type: 'success', text: `${admin.name} was deactivated and signed out of all sessions.` });
    } catch (error) { setNotice({ type: 'error', text: error.message }); }
    finally { setBusyId(null); setConfirming(null); }
  }

  return <>
    <div className="section-heading"><div><h2>Manage administrators</h2><p className="muted">{activeCount} active administrator(s). The last active administrator cannot be deactivated.</p></div></div>
    <Notice notice={notice} />
    <section className="panel admin-card">
      <h3>Add administrator</h3>
      <form onSubmit={create} noValidate className="admin-form">
        <div className="form-row">
          <Field label="Full name" name="name" form={form} setForm={setForm} errors={errors} />
          <Field label="Email" name="email" type="email" form={form} setForm={setForm} errors={errors} />
        </div>
        <div className="form-row three">
          <Field label="Phone number" name="phone" form={form} setForm={setForm} errors={errors} inputMode="numeric" maxLength={10} />
          <Field label="Password" name="password" type="password" autoComplete="new-password" form={form} setForm={setForm} errors={errors} />
          <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" form={form} setForm={setForm} errors={errors} />
        </div>
        <div><button className="primary compact" disabled={creating}>{creating ? 'Creating…' : 'Create administrator'}</button></div>
      </form>
    </section>
    <section className="panel admin-card">
      <h3>Administrators</h3>
      {loading ? <p className="loading">Loading administrators…</p> : admins.length === 0 ? <p className="empty">No administrators found.</p> : <div className="table-scroll"><table className="appointments-table admin-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Created</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {admins.map(admin => {
          const isSelf = admin._id === user?.id;
          return <tr key={admin._id} className={admin.isActive ? '' : 'inactive-row'}>
            <td><strong>{admin.name}</strong>{isSelf && <span className="muted small"> (you)</span>}</td><td>{admin.email}</td><td>{admin.phone}</td><td>{displayDate(admin.createdAt)}</td>
            <td><span className={`badge ${admin.isActive ? 'green' : 'grey'}`}>{admin.isActive ? 'Active' : 'Deactivated'}</span></td>
            <td><div className="row-actions">{admin.isActive ? <>
              <button className="action-button" onClick={() => setEditing(admin)}>Edit</button>
              <button className="danger-link" disabled={isSelf || activeCount <= 1 || busyId === admin._id}
                title={isSelf ? 'You cannot deactivate your own account' : activeCount <= 1 ? 'The last active administrator cannot be deactivated' : ''}
                onClick={() => setConfirming(admin)}>Deactivate</button>
            </> : <span className="muted small">—</span>}</div></td>
          </tr>;
        })}
      </tbody></table></div>}
    </section>
    {editing && <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
      <AdminContactForm admin={editing} call={call} onCancel={() => setEditing(null)}
        onSaved={admin => { setAdmins(items => items.map(item => item._id === admin._id ? admin : item)); setNotice({ type: 'success', text: `${admin.name} was updated.` }); setEditing(null); }} />
    </Modal>}
    {confirming && <ConfirmDialog title="Deactivate administrator?" confirmLabel="Deactivate" busy={busyId === confirming._id}
      message={`${confirming.name} will be unable to sign in and any open sessions will stop working immediately. This cannot be undone from the panel.`}
      onConfirm={deactivate} onCancel={() => setConfirming(null)} />}
  </>;
}
