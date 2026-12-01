import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { Usuario, UserRole } from '../types';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  emailToDocId,
  googleProvider,
  handleFirestoreError,
  normalizeEmail,
  OperationType,
  truncateStr,
} from '../firebase';

interface AuthContextType {
  user: Usuario | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  accessDenied: boolean;
  accessDeniedReason: string;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  users: Usuario[];
  fetchUsers: () => Promise<void>;
  createUser: (data: {
    nombre: string;
    email: string;
    role: UserRole;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateUser: (
    id: string,
    data: { nombre?: string; role?: UserRole; activo?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteUser: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapDocToUsuario(docId: string, data: Record<string, any>): Usuario {
  let creadoEn = '';
  if (data.createdAt instanceof Timestamp) {
    creadoEn = data.createdAt.toDate().toISOString();
  } else if (typeof data.createdAt === 'string') {
    creadoEn = data.createdAt;
  }

  const email = normalizeEmail(String(data.email || ''));
  return {
    id: String(data.id || docId),
    nombre: String(data.nombre || email),
    username: email,
    email,
    role: data.role === 'admin' ? 'admin' : 'facturador',
    activo: Boolean(data.activo),
    uid: typeof data.uid === 'string' ? data.uid : undefined,
    ultimoAcceso: typeof data.ultimoAcceso === 'string' ? data.ultimoAcceso : undefined,
    creadoEn,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<Usuario | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessDeniedReason, setAccessDeniedReason] = useState('');
  const [users, setUsers] = useState<Usuario[]>([]);

  // Resolve Firebase Auth state against Firestore /authorizedUsers allowlist
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);

      if (!fbUser) {
        setUser(null);
        setUsers([]);
        setAccessDenied(false);
        setAccessDeniedReason('');
        setAuthReady(true);
        return;
      }

      if (!fbUser.email || !fbUser.emailVerified) {
        setUser(null);
        setUsers([]);
        setAccessDenied(true);
        setAccessDeniedReason('Su cuenta de Google debe tener el correo electrónico verificado.');
        setAuthReady(true);
        return;
      }

      const normalizedEmail = normalizeEmail(fbUser.email);
      const docId = emailToDocId(normalizedEmail);
      const docPath = `authorizedUsers/${docId}`;
      const userRef = doc(db, 'authorizedUsers', docId);

      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, docPath);
        return;
      }

      if (!snap.exists()) {
        if (normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
          const nowIso = new Date().toISOString();
          const nombre = truncateStr(fbUser.displayName || 'Administrador Principal', 120) || 'Administrador Principal';
          try {
            await setDoc(userRef, {
              id: docId,
              nombre,
              email: normalizedEmail,
              role: 'admin',
              activo: true,
              uid: fbUser.uid,
              ultimoAcceso: nowIso,
              createdBy: fbUser.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, docPath);
            return;
          }

          setUser({
            id: docId,
            nombre,
            username: normalizedEmail,
            email: normalizedEmail,
            role: 'admin',
            activo: true,
            uid: fbUser.uid,
            ultimoAcceso: nowIso,
            creadoEn: nowIso,
          });
          setAccessDenied(false);
          setAccessDeniedReason('');
          setAuthReady(true);
          return;
        }

        setUser(null);
        setUsers([]);
        setAccessDenied(true);
        setAccessDeniedReason(
          'Esta cuenta de Google no está autorizada. Solicite al Administrador que registre su correo en Control de Usuarios.'
        );
        setAuthReady(true);
        return;
      }

      const data = snap.data();
      if (data.activo !== true) {
        setUser(null);
        setUsers([]);
        setAccessDenied(true);
        setAccessDeniedReason('Su acceso al sistema ha sido desactivado por el Administrador.');
        setAuthReady(true);
        return;
      }

      const nowIso = new Date().toISOString();
      try {
        await updateDoc(userRef, {
          uid: fbUser.uid,
          ultimoAcceso: nowIso,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
        return;
      }

      const mapped = mapDocToUsuario(docId, {
        ...data,
        uid: fbUser.uid,
        ultimoAcceso: nowIso,
      });

      setUser(mapped);
      setAccessDenied(false);
      setAccessDeniedReason('');
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  // Watch own authorizedUser document in real time so deactivation takes effect immediately
  useEffect(() => {
    if (!authReady || !user || !firebaseUser) return;

    const docPath = `authorizedUsers/${user.id}`;
    const unsubscribe = onSnapshot(
      doc(db, 'authorizedUsers', user.id),
      (snap) => {
        if (!snap.exists()) {
          setUser(null);
          setAccessDenied(true);
          setAccessDeniedReason('Su acceso fue revocado por el Administrador.');
          return;
        }
        const data = snap.data();
        if (data.activo !== true) {
          setUser(null);
          setAccessDenied(true);
          setAccessDeniedReason('Su acceso al sistema ha sido desactivado por el Administrador.');
          return;
        }
        setUser(mapDocToUsuario(snap.id, data));
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, docPath);
      }
    );

    return () => unsubscribe();
  }, [authReady, user?.id, firebaseUser]);

  // Real-time staff list subscription for admins
  useEffect(() => {
    if (!authReady || !user || user.role !== 'admin' || !user.activo) {
      setUsers([]);
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, 'authorizedUsers'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapDocToUsuario(d.id, d.data()))
          .sort((a, b) => {
            if (a.email === BOOTSTRAPPED_ADMIN_EMAIL) return -1;
            if (b.email === BOOTSTRAPPED_ADMIN_EMAIL) return 1;
            return a.nombre.localeCompare(b.nombre);
          });
        setUsers(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'authorizedUsers');
      }
    );

    return () => unsubscribe();
  }, [authReady, user?.id, user?.role, user?.activo]);

  const fetchUsers = useCallback(async () => {
    // Handled automatically by real-time onSnapshot listener when admin is logged in
  }, []);

  const loginWithGoogle = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      setAccessDenied(false);
      setAccessDeniedReason('');
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, error: 'Se cerró la ventana de Google antes de completar el ingreso.' };
      }
      if (code === 'auth/popup-blocked') {
        return {
          ok: false,
          error: 'El navegador bloqueó la ventana de Google. Permita ventanas emergentes para este sitio.',
        };
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          ok: false,
          error:
            'Este dominio aún no está autorizado en Firebase Authentication (Authorized domains). Agréguelo en Firebase Console.',
        };
      }
      return { ok: false, error: err?.message || 'Error al iniciar sesión con Google.' };
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } finally {
      setUser(null);
      setUsers([]);
      setAccessDenied(false);
      setAccessDeniedReason('');
    }
  };

  const createUser = async (newUserData: {
    nombre: string;
    email: string;
    role: UserRole;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'Sesión no válida.' };
    }

    const email = normalizeEmail(newUserData.email);
    const nombre = truncateStr(newUserData.nombre, 120);
    if (!nombre || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'Ingrese un nombre válido y un correo electrónico de Google válido.' };
    }

    const docId = emailToDocId(email);
    const docPath = `authorizedUsers/${docId}`;
    const userRef = doc(db, 'authorizedUsers', docId);

    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        return { ok: false, error: 'Este correo electrónico ya está registrado en el sistema.' };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }

    try {
      await setDoc(userRef, {
        id: docId,
        nombre,
        email: truncateStr(email, 160),
        role: newUserData.role,
        activo: true,
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    }
  };

  const updateUser = async (
    id: string,
    updateData: { nombre?: string; role?: UserRole; activo?: boolean }
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = users.find((u) => u.id === id);
    if (target && target.email === BOOTSTRAPPED_ADMIN_EMAIL) {
      if (updateData.activo === false || (updateData.role && updateData.role !== 'admin')) {
        return {
          ok: false,
          error: 'No se puede desactivar ni quitar permisos de administrador a la cuenta principal.',
        };
      }
    }

    const docPath = `authorizedUsers/${id}`;
    const payload: Record<string, any> = {
      updatedAt: serverTimestamp(),
    };
    if (updateData.nombre !== undefined) {
      const cleanName = truncateStr(updateData.nombre, 120);
      if (!cleanName) {
        return { ok: false, error: 'El nombre no puede estar vacío.' };
      }
      payload.nombre = cleanName;
    }
    if (updateData.role !== undefined) payload.role = updateData.role;
    if (updateData.activo !== undefined) payload.activo = updateData.activo;

    try {
      await updateDoc(doc(db, 'authorizedUsers', id), payload);
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const deleteUser = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    const target = users.find((u) => u.id === id);
    if (target?.email === BOOTSTRAPPED_ADMIN_EMAIL) {
      return { ok: false, error: 'No se puede eliminar la cuenta del administrador principal.' };
    }
    if (user && user.id === id) {
      return { ok: false, error: 'No puede eliminar su propio usuario mientras tiene la sesión iniciada.' };
    }

    const docPath = `authorizedUsers/${id}`;
    try {
      await deleteDoc(doc(db, 'authorizedUsers', id));
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        isAuthenticated: authReady && !!user && user.activo,
        isAdmin: authReady && !!user && user.role === 'admin' && user.activo,
        accessDenied,
        accessDeniedReason,
        loginWithGoogle,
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
