import React, { useCallback, useEffect, useState } from 'react';
import { useAdminApi, statusColors, displayDate, rupees, Notice } from './adminUtils.jsx';

export default function DashboardSection() {
  const call = useAdminApi();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    try { setData(await call('/admin/dashboard')); setNotice(null); }
    catch (error) { if (error.status !== 401 && error.status !== 403) setNotice({ type: 'error', text: error.message }); }
    finally { setLoading(false); }
  }, [call]);

  useEffect(() => {
    load();
    const refresh = setInterval(load, 30000);
    return () => clearInterval(refresh);
  }, [load]);

  if (loading) return <p className="loading">Loading dashboard…</p>;
  const stats = data?.stats;
  const cards = stats ? [
    ['Total doctors', stats.totalDoctors],
    ['Available doctors', stats.availableDoctors],
    ['Unavailable doctors', stats.unavailableDoctors],
    ['Total patients', stats.totalPatients],
    ['Administrators', stats.totalAdministrators],
    ['Total appointments', stats.totalAppointments],
    ['Today’s appointments', stats.todaysAppointments],
    ['Booked', stats.bookedAppointments],
    ['Checked in', stats.checkedInAppointments],
    ['In consultation', stats.inConsultationAppointments],
    ['Completed', stats.completedAppointments],
    ['Cancelled', stats.cancelledAppointments],
    ['Revenue (completed)', rupees(stats.completedRevenue)],
  ] : [];

  return <>
    <div className="section-heading">
      <div><h2>Dashboard</h2><p className="muted">Live figures from MongoDB · clinic date {data?.clinicDate} (Asia/Kolkata) · refreshes every 30 seconds.</p></div>
      <button className="action-button" onClick={load}>Refresh now</button>
    </div>
    <Notice notice={notice} />
    {stats && <>
      <section className="stats-grid" aria-label="Clinic summary">
        {cards.map(([label, value]) => <article className="panel stat-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </section>
      {stats.deactivatedDoctors > 0 && <p className="muted">{stats.deactivatedDoctors} deactivated doctor profile(s) are kept for appointment history and excluded from the doctor totals.</p>}
      <section className="panel admin-card">
        <h3>Latest bookings</h3>
        {data.recentAppointments.length === 0 ? <p className="empty">No appointments yet.</p> : <div className="table-scroll"><table className="appointments-table"><thead><tr><th>Appointment</th><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Fee</th><th>Status</th></tr></thead><tbody>
          {data.recentAppointments.map(item => <tr key={item._id}><td>{item.appointmentNo}</td><td>{item.patientId?.name || '—'}</td><td>{item.doctorId?.name || '—'}</td><td>{displayDate(item.date)}</td><td>{item.timeSlot}</td><td>{rupees(item.fee)}</td><td><span className={`badge ${statusColors[item.status]}`}>{item.status}</span></td></tr>)}
        </tbody></table></div>}
      </section>
    </>}
  </>;
}
