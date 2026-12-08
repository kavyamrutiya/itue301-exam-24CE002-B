import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardSection from './admin/DashboardSection.jsx';
import DoctorsSection from './admin/DoctorsSection.jsx';
import PatientsSection from './admin/PatientsSection.jsx';
import AppointmentsSection from './admin/AppointmentsSection.jsx';
import AdministratorsSection from './admin/AdministratorsSection.jsx';
import ProfileSection from './admin/ProfileSection.jsx';

const sections = [
  ['dashboard', 'Dashboard'],
  ['doctors', 'Manage Doctors'],
  ['patients', 'Manage Patients'],
  ['appointments', 'Manage Appointments'],
  ['administrators', 'Manage Administrators'],
  ['profile', 'My Profile'],
];

export default function AdminPanel() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [appointmentPreset, setAppointmentPreset] = useState({});
  const current = sections.some(([key]) => key === params.get('section')) ? params.get('section') : 'dashboard';

  const open = key => { if (key !== 'appointments') setAppointmentPreset({}); setParams(key === 'dashboard' ? {} : { section: key }); };
  const viewPatientAppointments = patient => { setAppointmentPreset({ patientId: patient._id }); setParams({ section: 'appointments' }); };

  return <main className="container page admin-page">
    <div className="page-heading"><div className="eyebrow">CLINIC ADMINISTRATION</div><h1>Admin panel</h1><p>Signed in as {user?.name}. All figures come from the MediSlot database.</p></div>
    <div className="admin-layout">
      <nav className="panel admin-sidebar" aria-label="Admin sections">
        {sections.map(([key, label]) => <button key={key} className={current === key ? 'active' : ''} aria-current={current === key ? 'page' : undefined} onClick={() => open(key)}>{label}</button>)}
        <button className="sidebar-logout" onClick={() => { logout(); navigate('/', { replace: true }); }}>Logout</button>
      </nav>
      <div className="admin-content">
        {current === 'dashboard' && <DashboardSection />}
        {current === 'doctors' && <DoctorsSection />}
        {current === 'patients' && <PatientsSection onViewAppointments={viewPatientAppointments} />}
        {current === 'appointments' && <AppointmentsSection key={JSON.stringify(appointmentPreset)} initialFilters={appointmentPreset} />}
        {current === 'administrators' && <AdministratorsSection />}
        {current === 'profile' && <ProfileSection />}
      </div>
    </div>
  </main>;
}
