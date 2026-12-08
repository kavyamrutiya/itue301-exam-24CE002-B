import React from 'react';
import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem('medislot-session')) || {}; }
    catch { return {}; }
  });
  function login(user, token) {
    const next = { user, token };
    localStorage.setItem('medislot-session', JSON.stringify(next));
    setSession(next);
  }
  function logout() {
    localStorage.removeItem('medislot-session');
    setSession({});
  }
  return <AuthContext.Provider value={{ user: session.user || null, token: session.token || null, role: session.user?.role || null, login, logout }}>{children}</AuthContext.Provider>;
}
