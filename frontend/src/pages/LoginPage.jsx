import React from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { homeForRole } from '../components/ProtectedRoute.jsx';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const update = event => setForm({ ...form, [event.target.name]: event.target.value });
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      if (mode === 'register') { await api('/auth/register', { method: 'POST', body: JSON.stringify(form) }); setMode('login'); setError('Account created. Please sign in.'); }
      else { const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password }) }); login(result.user, result.token); navigate(homeForRole(result.user.role)); }
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="container login-layout"><section className="hero"><div className="eyebrow">CARE THAT FITS YOUR DAY</div><h1>Your health, <em>on your schedule.</em></h1><p>Find the right specialist, choose a convenient time, and keep every visit in one place.</p><div className="hero-points"><span>✓ Simple booking</span><span>✓ Trusted specialists</span><span>✓ Clear visit details</span></div></section><section className="panel login-panel"><h2>{mode === 'login' ? 'Welcome back' : 'Create an account'}</h2><p className="muted">{mode === 'login' ? 'Sign in to manage your appointments.' : 'Register as a patient to get started.'}</p><form onSubmit={submit}>{mode === 'register' && <><label>Full name<input name="name" value={form.name} onChange={update} required /></label><label>Phone<input name="phone" value={form.phone} onChange={update} pattern="[0-9]{10}" required /></label></>}<label>Email<input name="email" type="email" value={form.email} onChange={update} required /></label><label>Password<input name="password" type="password" value={form.password} onChange={update} minLength={8} required /></label>{error && <p className="form-message">{error}</p>}<button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Register'}</button></form><p className="switch-mode">{mode === 'login' ? 'New to MediSlot?' : 'Already registered?'} <button className="text-button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p></section></main>;
}
