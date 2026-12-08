import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export const homeForRole = role => ({ admin: '/admin', doctor: '/doctor', patient: '/book' })[role] || '/';

export default function ProtectedRoute({ children, roles, doctorOnly = false }) {
  const { token, role } = useAuth();
  const allowed = roles || (doctorOnly ? ['doctor'] : null);
  if (!token) return <Navigate to="/" replace />;
  if (allowed && !allowed.includes(role)) return <Navigate to={homeForRole(role)} replace />;
  return children;
}
