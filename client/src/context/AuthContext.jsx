import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TOKEN_KEY, setUnauthorizedHandler } from '../api/client';
import { authApi } from '../api/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialising, setInitialising] = useState(true);
  const navigate = useNavigate();

  const saveSession = ({ token, user: u }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(u);
  };

  const logout = useCallback(
    (redirect = true) => {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      if (redirect) navigate('/login', { replace: true });
    },
    [navigate]
  );

  // Restore session on page load
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setInitialising(false);
      return;
    }
    authApi
      .me()
      .then(setUser)
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setInitialising(false));
  }, []);

  // Any 401 from the API (expired token) logs the user out
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (localStorage.getItem(TOKEN_KEY)) logout();
    });
  }, [logout]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    saveSession(data);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    saveSession(data);
    return data.user;
  };

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      isAdmin: user?.role === 'admin',
      initialising,
      login,
      register,
      logout,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, initialising, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
