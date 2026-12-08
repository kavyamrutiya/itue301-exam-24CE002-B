import React, { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';

export const statusColors = { booked: 'blue', 'checked-in': 'teal', 'in-consultation': 'orange', completed: 'green', cancelled: 'grey' };
export const statuses = ['booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'];
export const displayDate = date => new Date(date).toLocaleDateString('en-GB', { timeZone: 'UTC' });
export const displayDateTime = date => new Date(date).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
export const rupees = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;

// Authenticated API calls for admin screens. A 401 (expired or deactivated) ends the session.
export function useAdminApi() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  return useCallback(async (path, options = {}) => {
    try {
      return await api(path, { ...options, token, ...(options.body ? { body: JSON.stringify(options.body) } : {}) });
    } catch (error) {
      if (error.status === 401) { logout(); navigate('/', { replace: true }); }
      else if (error.status === 403) navigate('/', { replace: true });
      throw error;
    }
  }, [token, logout, navigate]);
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Client-side checks mirror the server rules; the server still validates everything.
export function validateForm(form, fields) {
  const errors = {};
  if (fields.includes('name') && (form.name.trim().length < 2 || form.name.trim().length > 80)) errors.name = 'Enter 2 to 80 characters';
  if (fields.includes('email') && !emailPattern.test(form.email.trim())) errors.email = 'Enter a valid email address';
  if (fields.includes('phone') && !/^\d{10}$/.test(form.phone.trim())) errors.phone = 'Phone must have exactly 10 digits';
  if (fields.includes('specialization') && (form.specialization.trim().length < 2 || form.specialization.trim().length > 80)) errors.specialization = 'Enter 2 to 80 characters';
  if (fields.includes('consultationFee')) {
    const fee = Number(form.consultationFee);
    if (!Number.isInteger(fee) || fee < 100 || fee > 5000) errors.consultationFee = 'Whole number between ₹100 and ₹5000';
  }
  if (fields.includes('password') && (form.password.length < 8 || form.password.length > 128)) errors.password = 'At least 8 characters';
  if (fields.includes('confirmPassword') && form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords do not match';
  return errors;
}

export function Field({ label, name, form, setForm, errors, type = 'text', ...props }) {
  return <label>{label}
    <input name={name} type={type} value={form[name]} aria-invalid={Boolean(errors[name])}
      onChange={event => setForm(current => ({ ...current, [name]: event.target.value }))} {...props} />
    {errors[name] && <span className="field-error">{errors[name]}</span>}
  </label>;
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="panel modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-header"><h2>{title}</h2><button className="text-button" onClick={onClose} aria-label="Close">✕</button></div>
      {children}
    </div>
  </div>;
}

export function ConfirmDialog({ title, message, confirmLabel, busy, onConfirm, onCancel }) {
  return <Modal title={title} onClose={onCancel}>
    <p className="muted">{message}</p>
    <div className="modal-actions">
      <button className="secondary-button" onClick={onCancel} disabled={busy}>Cancel</button>
      <button className="danger-button" onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
    </div>
  </Modal>;
}

export function Notice({ notice }) {
  if (!notice?.text) return null;
  return <p className={`form-message ${notice.type === 'error' ? 'error-message' : 'success-message'}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.text}</p>;
}
