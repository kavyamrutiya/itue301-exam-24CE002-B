import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export const homeForRole = role => ({ admin: '/admin', doctor: '/doctor', patient: '/book' })[role] || '/';

// Users without a token go to /. A signed-in user with the wrong role goes to redirectTo
// (the exam requires /my-appointments for a non-doctor opening /doctor), else to their own home.
export default function ProtectedRoute({ children, roles, doctorOnly = false, redirectTo }) {
  const { token, role } = useAuth();
  const allowed = roles || (doctorOnly ? ['doctor'] : null);
  if (!token) return <Navigate to="/" replace />;
  if (allowed && !allowed.includes(role)) return <Navigate to={redirectTo || homeForRole(role)} replace />;
  return children;
}
