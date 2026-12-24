import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import { clearStoredAuth, getStoredToken, storeAuth, storeUser } from '../utils/authStorage.js';
import { getHomePath } from '../utils/routes.js';
import { clearLocationSharingPreferences } from '../utils/locationSharingStorage.js';
import { AuthContext } from './authContext.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const storedToken = getStoredToken();

    if (!storedToken) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setToken(storedToken);
    api.get('/api/auth/me')
      .then(({ data }) => {
        if (!active) return;
        setUser(data.user);
        storeUser(data.user);
      })
      .catch(() => {
        if (!active) return;
        clearStoredAuth();
        setUser(null);
        setToken(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const completeAuthentication = useCallback((auth) => {
    storeAuth(auth.token, auth.user);
    setToken(auth.token);
    setUser(auth.user);
    navigate(getHomePath(auth.user.role), { replace: true });
    return auth.user;
  }, [navigate]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/api/auth/login', { email, password });
    return completeAuthentication(data);
  }, [completeAuthentication]);

  const register = useCallback(async (name, email, password, phone) => {
    const body = { name, email, password };
    if (phone?.trim()) body.phone = phone.trim();
    const { data } = await api.post('/api/auth/register', body);
    return completeAuthentication(data);
  }, [completeAuthentication]);

  const logout = useCallback(() => {
    clearStoredAuth();
    clearLocationSharingPreferences();
    window.dispatchEvent(new Event('auth:logout'));
    setUser(null);
    setToken(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  const value = useMemo(() => ({
    user,
    token,
    loading,
    login,
    register,
    logout,
  }), [user, token, loading, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
