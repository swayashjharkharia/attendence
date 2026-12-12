import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  // Optional daily attendance reminder via Web Notifications API
  useEffect(() => {
    if (!user?.reminder_enabled || typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;

    const interval = setInterval(() => {
      const now = new Date();
      if (now.getDay() === 0) return; // Skip Sunday
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayKey = `mmmut_reminded_${now.toISOString().slice(0, 10)}`;
      if (hhmm === user.reminder_time && !localStorage.getItem(todayKey)) {
        localStorage.setItem(todayKey, '1');
        new Notification('MMMUT Attendance Reminder', {
          body: `Hey ${user.full_name.split(' ')[0]}, don't forget to mark today's classes!`,
          icon: '/icon.svg',
        });
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [user]);

  const login = async (identifier, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const signup = async (payload) => {
    const data = await apiRequest('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, signup, logout, refreshUser: loadUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
