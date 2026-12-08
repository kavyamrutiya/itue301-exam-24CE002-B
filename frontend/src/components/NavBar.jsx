import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function NavBar() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  return <header className="site-header"><nav className="container nav"><Link className="brand" to="/">✚ <span>MediSlot</span></Link><div className="nav-links">{role === 'patient' && <><Link to="/book">Book visit</Link><Link to="/my-appointments">My appointments</Link></>}{role === 'doctor' && <Link to="/doctor">Doctor tools</Link>}{role === 'admin' && <Link to="/admin">Admin panel</Link>}{user && <><span className="nav-user">{user.name}</span><button className="text-button" onClick={() => { logout(); navigate('/'); }}>Log out</button></>}</div></nav></header>;
}
