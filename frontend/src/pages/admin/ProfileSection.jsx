import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAdminApi, Notice, displayDate } from './adminUtils.jsx';
import { AdminContactForm } from './AdministratorsSection.jsx';

export default function ProfileSection() {
  const call = useAdminApi();
  const { user, token, login } = useAuth();
  const [profile, setProfile] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    call('/admin/me').then(result => setProfile(result.user))
      .catch(error => { if (error.status !== 401 && error.status !== 403) setNotice({ type: 'error', text: error.message }); });
  }, [call]);

  function saved(admin) {
    setProfile(admin);
    // Keep the navigation bar and stored session in step with the new profile details.
    login({ ...user, name: admin.name, email: admin.email, phone: admin.phone }, token);
    setNotice({ type: 'success', text: 'Your profile was updated.' });
  }

  return <>
    <div className="section-heading"><div><h2>My profile</h2><p className="muted">Your administrator account details.</p></div></div>
    <Notice notice={notice} />
    {!profile ? <p className="loading">Loading profile…</p> : <section className="panel admin-card profile-card">
      <p className="muted small">Role: administrator · Member since {displayDate(profile.createdAt)}</p>
      <AdminContactForm key={profile.updatedAt} admin={profile} call={call} onSaved={saved} submitLabel="Update profile" />
    </section>}
  </>;
}
