import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Usuario, UserRole } from '../types';

interface AuthContextType {
  user: Usuario | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  users: Usuario[];
  fetchUsers: () => Promise<void>;
  createUser: (data: { nombre: string; username: string; password: string; role: UserRole }) => Promise<{ ok: boolean; error?: string }>;
  updateUser: (id: string, data: { nombre?: string; role?: UserRole; activo?: boolean; password?: string }) => Promise<{ ok: boolean; error?: string }>;
  deleteUser: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = 'delili_auth_session';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Usuario | null>(() => {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // Ignored
    }
    return null;
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('delili_auth_token') || null;
  });

  const [users, setUsers] = useState<Usuario[]>([]);

  // Fetch all users list (for admin management)
  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/users');
      const data = await res.json();
      if (data.ok && Array.isArray(data.users)) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
    }
  }, []);

  // Sync users when logged in as admin
  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchUsers();
    }
  }, [user, fetchUsers]);

  const login = async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          ok: false,
          error:
            'El servidor backend (Node.js) no está activo en este hosting. GitHub Pages solo aloja páginas estáticas y no ejecuta server.ts.',
        };
      }

      const data = await res.json();

      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Credenciales incorrectas' };
      }

      setUser(data.user);
      setToken(data.token);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data.user));
      localStorage.setItem('delili_auth_token', data.token);

      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de conexión con el servidor' };
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem('delili_auth_token');
  };

  const createUser = async (newUserData: {
    nombre: string;
    username: string;
    password: string;
    role: UserRole;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUserData),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Error al crear usuario' };
      }
      await fetchUsers();
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de red' };
    }
  };

  const updateUser = async (
    id: string,
    updateData: { nombre?: string; role?: UserRole; activo?: boolean; password?: string }
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/auth/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Error al actualizar usuario' };
      }

      // If updating current user's profile, update active state
      if (user && user.id === id) {
        const updatedSelf = { ...user, ...data.user };
        setUser(updatedSelf);
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedSelf));
      }

      await fetchUsers();
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de red' };
    }
  };

  const deleteUser = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/auth/users/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Error al eliminar usuario' };
      }
      await fetchUsers();
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error de red' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && user.activo,
        isAdmin: !!user && user.role === 'admin' && user.activo,
        login,
        logout,
        users,
        fetchUsers,
        createUser,
        updateUser,
        deleteUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
