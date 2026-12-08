import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import NavBar from './components/NavBar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import BookAppointmentPage from './pages/BookAppointmentPage.jsx';
import MyAppointmentsPage from './pages/MyAppointmentsPage.jsx';
const DoctorPanel = lazy(() => import('./pages/DoctorPanel.jsx'));
const AdminPanel = lazy(() => import('./pages/AdminPanel.jsx'));

export default function App() {
  return <><NavBar /><Routes>
    <Route path="/" element={<LoginPage />} />
    <Route path="/book" element={<ProtectedRoute roles={['patient']}><BookAppointmentPage /></ProtectedRoute>} />
    <Route path="/my-appointments" element={<ProtectedRoute roles={['patient']}><MyAppointmentsPage /></ProtectedRoute>} />
    <Route path="/doctor" element={<ProtectedRoute roles={['doctor']} redirectTo="/my-appointments"><Suspense fallback={<p className="container">Loading doctor tools…</p>}><DoctorPanel /></Suspense></ProtectedRoute>} />
    <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Suspense fallback={<p className="container">Loading admin panel…</p>}><AdminPanel /></Suspense></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></>;
}
