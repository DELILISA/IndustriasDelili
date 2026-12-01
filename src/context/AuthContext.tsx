import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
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
  createAuthAccountWithoutSignOut,
  db,
  emailToDocId,
  formatDisplayIdentifier,
  googleProvider,
  handleFirestoreError,
  isInternalAuthEmail,
  normalizeEmail,
  OperationType,
  resolveAuthEmail,
  truncateStr,
} from '../firebase';

interface CreateUserInput {
  nombre: string;
  identifier: string;
  password?: string;
  authMode: 'password' | 'google';
  role: UserRole;
}

interface AuthContextType {
  user: Usuario | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isPasswordAuthUser: boolean;
  accessDenied: boolean;
  accessDeniedReason: string;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  loginWithCredentials: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  users: Usuario[];
  fetchUsers: () => Promise<void>;
  createUser: (data: CreateUserInput) => Promise<{ ok: boolean; error?: string }>;
  updateUser: (
    id: string,
    data: { nombre?: string; role?: UserRole; activo?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteUser: (id: string) => Promise<{ ok: boolean; error?: string }>;
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  sendUserPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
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
  const username = formatDisplayIdentifier(email, typeof data.username === 'string' ? data.username : undefined);

  return {
    id: String(data.id || docId),
    nombre: String(data.nombre || username),
    username,
    email,
    role: data.role === 'admin' ? 'admin' : 'facturador',
    activo: Boolean(data.activo),
    authMode: data.authMode === 'password' ? 'password' : 'google',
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

      const isPasswordProvider = fbUser.providerData.some((p) => p.providerId === 'password');

      if (!fbUser.email || (!fbUser.emailVerified && !isPasswordProvider)) {
        setUser(null);
        setUsers([]);
        setAccessDenied(true);
        setAccessDeniedReason('Su cuenta debe tener el correo electrónico verificado.');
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
      } catch (err: any) {
        if (err?.code === 'permission-denied') {
          setUser(null);
          setUsers([]);
          setAccessDenied(true);
          setAccessDeniedReason(
            'Este usuario no está autorizado en el sistema. Solicite acceso al Administrador de Industria Delili S.A.'
          );
          setAuthReady(true);
          return;
        }
        handleFirestoreError(err, OperationType.GET, docPath);
        return;
      }

      if (!snap.exists()) {
        if (normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified) {
          const nowIso = new Date().toISOString();
          const nombre = truncateStr(fbUser.displayName || 'Administrador Principal', 120) || 'Administrador Principal';
          try {
            await setDoc(userRef, {
              id: docId,
              nombre,
              username: normalizedEmail,
              email: normalizedEmail,
              role: 'admin',
              activo: true,
              authMode: 'google',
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
            authMode: 'google',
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
          'Esta cuenta no está autorizada. Solicite al Administrador que registre su usuario en Control de Usuarios.'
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

  const loginWithCredentials = async (
    identifier: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const resolvedEmail = resolveAuthEmail(identifier);
    if (!resolvedEmail || !password) {
      return { ok: false, error: 'Ingrese su usuario o correo y su contraseña.' };
    }

    try {
      setAccessDenied(false);
      setAccessDeniedReason('');
      await signInWithEmailAndPassword(auth, resolvedEmail, password);
      return { ok: true };
    } catch (err: any) {
      const code = err?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        return { ok: false, error: 'Usuario o contraseña incorrectos.' };
      }
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          error:
            'El acceso con Usuario y Contraseña aún no está activado en Firebase Console (Authentication → Sign-in method → Correo electrónico/contraseña).',
        };
      }
      if (code === 'auth/too-many-requests') {
        return {
          ok: false,
          error: 'Demasiados intentos fallidos. Espere unos minutos antes de intentar nuevamente.',
        };
      }
      return { ok: false, error: err?.message || 'Error al iniciar sesión.' };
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

  const createUser = async (newUserData: CreateUserInput): Promise<{ ok: boolean; error?: string }> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'Sesión no válida.' };
    }

    const nombre = truncateStr(newUserData.nombre, 120);
    const rawIdentifier = newUserData.identifier.trim().toLowerCase();
    if (!nombre || !rawIdentifier) {
      return { ok: false, error: 'Complete el nombre y el usuario o correo.' };
    }

    let authEmail = '';
    let displayUsername = rawIdentifier;

    if (newUserData.authMode === 'google') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawIdentifier)) {
        return { ok: false, error: 'Para acceso con Google debe ingresar un correo electrónico válido.' };
      }
      authEmail = rawIdentifier;
      displayUsername = rawIdentifier;
    } else {
      if (rawIdentifier.includes('@')) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawIdentifier)) {
          return { ok: false, error: 'El correo electrónico ingresado no tiene un formato válido.' };
        }
        authEmail = rawIdentifier;
        displayUsername = rawIdentifier;
      } else {
        if (!/^[a-z0-9._-]{3,40}$/.test(rawIdentifier)) {
          return {
            ok: false,
            error:
              'El nombre de usuario debe tener de 3 a 40 caracteres (solo letras, números, punto, guion o guion bajo).',
          };
        }
        authEmail = resolveAuthEmail(rawIdentifier);
        displayUsername = rawIdentifier;
      }

      if (!newUserData.password || newUserData.password.length < 6) {
        return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
      }
    }

    const docId = emailToDocId(authEmail);
    const docPath = `authorizedUsers/${docId}`;
    const userRef = doc(db, 'authorizedUsers', docId);

    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        return { ok: false, error: 'Este usuario o correo ya está registrado en el sistema.' };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }

    let createdUid: string | undefined;
    if (newUserData.authMode === 'password' && newUserData.password) {
      try {
        createdUid = await createAuthAccountWithoutSignOut(authEmail, newUserData.password);
      } catch (err: any) {
        const code = err?.code || '';
        if (code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            error:
              'Activa primero "Correo electrónico/contraseña" en Firebase Console → Authentication → Sign-in method para crear usuarios con clave.',
          };
        }
        if (code === 'auth/email-already-in-use') {
          return {
            ok: false,
            error: 'Este usuario o correo ya existe en Firebase Authentication.',
          };
        }
        if (code === 'auth/weak-password') {
          return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
        }
        return { ok: false, error: err?.message || 'No se pudo registrar la credencial.' };
      }
    }

    const payload: Record<string, any> = {
      id: docId,
      nombre,
      username: truncateStr(displayUsername, 160),
      email: truncateStr(authEmail, 160),
      role: newUserData.role,
      activo: true,
      authMode: newUserData.authMode,
      createdBy: auth.currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (createdUid) {
      payload.uid = createdUid;
    }

    try {
      await setDoc(userRef, payload);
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

  const changeOwnPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const current = auth.currentUser;
    if (!current || !current.email) {
      return { ok: false, error: 'No hay una sesión activa.' };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: 'La nueva contraseña debe tener al menos 6 caracteres.' };
    }

    try {
      const cred = EmailAuthProvider.credential(current.email, currentPassword);
      await reauthenticateWithCredential(current, cred);
      await updatePassword(current, newPassword);
      return { ok: true };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        return { ok: false, error: 'La contraseña actual es incorrecta.' };
      }
      return { ok: false, error: err?.message || 'No se pudo actualizar la contraseña.' };
    }
  };

  const sendUserPasswordReset = async (email: string): Promise<{ ok: boolean; error?: string }> => {
    if (!email || isInternalAuthEmail(email)) {
      return {
        ok: false,
        error: 'Este usuario usa acceso interno sin correo real; puede cambiar su clave desde su propia sesión o crear un nuevo usuario.',
      };
    }
    try {
      await sendPasswordResetEmail(auth, email);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'No se pudo enviar el correo de restablecimiento.' };
    }
  };

  const isPasswordAuthUser = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password')
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        isAuthenticated: authReady && !!user && user.activo,
        isAdmin: authReady && !!user && user.role === 'admin' && user.activo,
        isPasswordAuthUser,
        accessDenied,
        accessDeniedReason,
        loginWithGoogle,
        loginWithCredentials,
        logout,
        users,
        fetchUsers,
        createUser,
        updateUser,
        deleteUser,
        changeOwnPassword,
        sendUserPasswordReset,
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
