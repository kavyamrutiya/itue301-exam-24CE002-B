import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, doctorOnly = false }) {
  const { token, role } = useAuth();
  if (!token) return <Navigate to="/" replace />;
  if (doctorOnly && role !== 'doctor') return <Navigate to="/my-appointments" replace />;
  return children;
}
