import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { Usuario, UserRole } from '../../types';
import { BOOTSTRAPPED_ADMIN_EMAIL, isInternalAuthEmail } from '../../firebase';
import {
  ShieldCheck,
  UserPlus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Shield,
  X,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  Send,
  Info,
} from 'lucide-react';
import { ConfirmModal } from '../modals/ConfirmModal';

export const UsersManagementTab: React.FC = () => {
  const {
    user: currentUser,
    users,
    createUser,
    updateUser,
    deleteUser,
    sendUserPasswordReset,
    isAdmin,
  } = useAuth();
  const { addToast } = useApp();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<Usuario | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<Usuario | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create Form State
  const [createForm, setCreateForm] = useState<{
    nombre: string;
    identifier: string;
    password: string;
    authMode: 'password' | 'google';
    role: UserRole;
  }>({
    nombre: '',
    identifier: '',
    password: '',
    authMode: 'password',
    role: 'facturador',
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);

  // Edit User State
  const [editNombre, setEditNombre] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('facturador');
  const [editActivo, setEditActivo] = useState(true);

  if (!isAdmin) {
    return (
      <div className="p-8 text-center text-slate-500">
        <Shield className="w-12 h-12 text-slate-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Acceso Restringido</h3>
        <p className="text-xs text-slate-500 mt-1">
          Solo los usuarios con rol de Administrador pueden gestionar accesos y permisos.
        </p>
      </div>
    );
  }

  const handleOpenCreate = () => {
    setCreateForm({
      nombre: '',
      identifier: '',
      password: '',
      authMode: 'password',
      role: 'facturador',
    });
    setShowCreatePassword(false);
    setCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.nombre.trim() || !createForm.identifier.trim()) {
      addToast('Nombre y usuario o correo son obligatorios.', 'error');
      return;
    }

    if (createForm.authMode === 'password' && createForm.password.length < 6) {
      addToast('La contraseña inicial debe tener al menos 6 caracteres.', 'error');
      return;
    }

    setIsSubmitting(true);
    const res = await createUser({
      nombre: createForm.nombre.trim(),
      identifier: createForm.identifier.trim().toLowerCase(),
      password: createForm.authMode === 'password' ? createForm.password : undefined,
      authMode: createForm.authMode,
      role: createForm.role,
    });
    setIsSubmitting(false);

    if (res.ok) {
      addToast(`Usuario "${createForm.identifier.trim().toLowerCase()}" creado y habilitado.`, 'success');
      setCreateModalOpen(false);
    } else {
      addToast(res.error || 'Error al crear usuario', 'error');
    }
  };

  const handleOpenEdit = (u: Usuario) => {
    setEditUser(u);
    setEditNombre(u.nombre);
    setEditRole(u.role);
    setEditActivo(u.activo);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    if (!editNombre.trim()) {
      addToast('El nombre no puede estar vacío.', 'error');
      return;
    }

    const res = await updateUser(editUser.id, {
      nombre: editNombre.trim(),
      role: editRole,
      activo: editActivo,
    });

    if (res.ok) {
      addToast(`Usuario "${editUser.username}" actualizado.`, 'success');
      setEditUser(null);
    } else {
      addToast(res.error || 'Error al actualizar usuario', 'error');
    }
  };

  const handleToggleActivo = async (u: Usuario) => {
    if (u.id === currentUser?.id) {
      addToast('No puede desactivar su propio usuario actual.', 'error');
      return;
    }

    const res = await updateUser(u.id, {
      activo: !u.activo,
    });

    if (res.ok) {
      addToast(`Acceso ${!u.activo ? 'activado' : 'desactivado'} para "${u.username}".`, 'info');
    } else {
      addToast(res.error || 'No se pudo cambiar el estado', 'error');
    }
  };

  const handleSendResetEmail = async (u: Usuario) => {
    const res = await sendUserPasswordReset(u.email);
    if (res.ok) {
      addToast(`Enlace de restablecimiento enviado a ${u.email}.`, 'success');
    } else {
      addToast(res.error || 'No se pudo enviar el correo', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetUser) return;

    const res = await deleteUser(deleteTargetUser.id);
    if (res.ok) {
      addToast(`Acceso eliminado para "${deleteTargetUser.username}".`, 'success');
      setDeleteTargetUser(null);
    } else {
      addToast(res.error || 'No se pudo eliminar el usuario', 'error');
    }
  };

  const activeCount = users.filter((u) => u.activo).length;
  const adminCount = users.filter((u) => u.role === 'admin' && u.activo).length;
  const facturadorCount = users.filter((u) => u.role === 'facturador' && u.activo).length;

  return (
    <div className="space-y-6">
      {/* Header and Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Control de Accesos y Usuarios
            </h2>
            <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md border border-indigo-200 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              Panel de Administrador
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Cree usuarios con clave de acceso o autorice correos de Google para su equipo de facturación.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Nuevo Usuario</span>
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Usuarios Activos
            </span>
            <span className="text-2xl font-black text-slate-900 font-tabular">{activeCount}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
            <User className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider block">
              Administradores
            </span>
            <span className="text-2xl font-black text-indigo-950 font-tabular">{adminCount}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Shield className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider block">
              Facturadores / Ventas
            </span>
            <span className="text-2xl font-black text-emerald-950 font-tabular">{facturadorCount}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Info Banner about password management */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-slate-600">
        <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Los usuarios creados con <strong className="text-slate-800">Usuario y Clave</strong> pueden cambiar su propia contraseña desde el botón <strong className="text-slate-800">Mi Clave</strong> en la barra superior. Si un usuario con correo real olvida su contraseña, puede enviarle un enlace de recuperación desde la tabla.
        </p>
      </div>

      {/* Users Table (Desktop & Tablet) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200 font-bold">
              <tr>
                <th className="py-3 px-4">Usuario / Nombre</th>
                <th className="py-3 px-4">Identificador de Acceso</th>
                <th className="py-3 px-4">Método</th>
                <th className="py-3 px-4">Rol del Sistema</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Último Acceso</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isPrimaryAdmin = u.email === BOOTSTRAPPED_ADMIN_EMAIL;
                const isPasswordAccount = u.authMode === 'password';
                const canSendReset = isPasswordAccount && !isInternalAuthEmail(u.email);
                return (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                            u.role === 'admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {u.nombre.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{u.nombre}</div>
                          {u.id === currentUser?.id && (
                            <span className="text-[10px] text-indigo-600 font-semibold">(Su sesión actual)</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-700 font-semibold">{u.username}</td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          isPasswordAccount
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {isPasswordAccount ? (
                          <>
                            <KeyRound className="w-3 h-3" />
                            <span>Usuario / Clave</span>
                          </>
                        ) : (
                          <>
                            <Mail className="w-3 h-3" />
                            <span>Google</span>
                          </>
                        )}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          u.role === 'admin'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {u.role === 'admin' ? <Shield className="w-3 h-3" /> : <User className="w-3 h-3" />}
                        <span>{u.role === 'admin' ? 'Administrador' : 'Facturador'}</span>
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleActivo(u)}
                        disabled={u.id === currentUser?.id || isPrimaryAdmin}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                          u.id === currentUser?.id || isPrimaryAdmin ? 'opacity-75 cursor-default' : 'cursor-pointer'
                        } ${
                          u.activo
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                        }`}
                        title={
                          isPrimaryAdmin
                            ? 'Cuenta principal protegida'
                            : u.activo
                              ? 'Haga clic para desactivar acceso'
                              : 'Haga clic para activar acceso'
                        }
                      >
                        {u.activo ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Activo</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>Inactivo</span>
                          </>
                        )}
                      </button>
                    </td>

                    <td className="py-3 px-4 text-slate-500 font-tabular text-[11px]">
                      {u.ultimoAcceso ? (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {new Date(u.ultimoAcceso).toLocaleDateString('es-PA', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      ) : (
                        <span className="text-slate-400">Pendiente de ingreso</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canSendReset && (
                          <button
                            onClick={() => handleSendResetEmail(u)}
                            title="Enviar correo para restablecer contraseña"
                            className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors cursor-pointer"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          onClick={() => handleOpenEdit(u)}
                          title="Editar nombre o rol"
                          className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>

                        {!isPrimaryAdmin && u.id !== currentUser?.id && (
                          <button
                            onClick={() => setDeleteTargetUser(u)}
                            title="Revocar y eliminar usuario"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards (md:hidden) */}
        <div className="md:hidden divide-y divide-slate-100">
          {users.map((u) => {
            const isPrimaryAdmin = u.email === BOOTSTRAPPED_ADMIN_EMAIL;
            const isPasswordAccount = u.authMode === 'password';
            const canSendReset = isPasswordAccount && !isInternalAuthEmail(u.email);
            return (
              <div key={u.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                        u.role === 'admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {u.nombre.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-sm truncate">{u.nombre}</div>
                      <div className="font-mono text-xs text-slate-500 font-semibold truncate">{u.username}</div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                      u.role === 'admin'
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}
                  >
                    {u.role === 'admin' ? 'Admin' : 'Facturador'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleToggleActivo(u)}
                    disabled={u.id === currentUser?.id || isPrimaryAdmin}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold border ${
                      u.activo
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {u.activo ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                    )}
                    <span>{u.activo ? 'Activo' : 'Bloqueado'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {canSendReset && (
                      <button
                        onClick={() => handleSendResetEmail(u)}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 bg-slate-100 border border-slate-200"
                        title="Enviar enlace de recuperación"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      onClick={() => handleOpenEdit(u)}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 bg-slate-100 border border-slate-200"
                      title="Editar usuario"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    {!isPrimaryAdmin && u.id !== currentUser?.id && (
                      <button
                        onClick={() => setDeleteTargetUser(u)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 bg-rose-50 border border-rose-200"
                        title="Eliminar usuario"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal: Crear Nuevo Usuario */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Crear Nuevo Usuario</h3>
                  <p className="text-xs text-slate-500">Asigne acceso por clave o por correo de Google</p>
                </div>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              {/* Auth Mode Toggle */}
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Método de Acceso:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateForm({ ...createForm, authMode: 'password' })}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border font-semibold transition-colors cursor-pointer ${
                      createForm.authMode === 'password'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Usuario y Clave</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateForm({ ...createForm, authMode: 'google' })}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border font-semibold transition-colors cursor-pointer ${
                      createForm.authMode === 'google'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Correo Google</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Nombre Completo:</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={createForm.nombre}
                  onChange={(e) => setCreateForm({ ...createForm, nombre: e.target.value })}
                  placeholder="Ej. María Rodríguez"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white text-slate-800 focus:outline-indigo-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {createForm.authMode === 'password'
                    ? 'Usuario o Correo para Iniciar Sesión:'
                    : 'Correo de Google (Gmail o Workspace):'}
                </label>
                <div className="relative">
                  {createForm.authMode === 'password' ? (
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  ) : (
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  )}
                  <input
                    type={createForm.authMode === 'google' ? 'email' : 'text'}
                    required
                    maxLength={160}
                    value={createForm.identifier}
                    onChange={(e) => setCreateForm({ ...createForm, identifier: e.target.value })}
                    placeholder={
                      createForm.authMode === 'password' ? 'Ej. maria o maria@delilisa.com' : 'usuario@gmail.com'
                    }
                    className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-xs bg-white text-slate-800 font-mono focus:outline-indigo-500"
                  />
                </div>
              </div>

              {createForm.authMode === 'password' && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contraseña Inicial:</label>
                  <div className="relative">
                    <input
                      type={showCreatePassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full border border-slate-300 rounded-lg pl-3 pr-9 py-2 text-xs bg-white text-slate-800 focus:outline-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword(!showCreatePassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showCreatePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Rol / Permisos:</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as UserRole })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white font-semibold text-slate-800 focus:outline-indigo-500"
                >
                  <option value="facturador">Facturador (Emisión, Clientes, Seguimiento)</option>
                  <option value="admin">Administrador (Acceso total y control de usuarios)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-bold text-white shadow-xs cursor-pointer"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar Usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Editar Usuario */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                  <Edit2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Editar Usuario</h3>
                  <p className="text-xs text-slate-500 font-mono">{editUser.username}</p>
                </div>
              </div>
              <button
                onClick={() => setEditUser(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nombre Completo:</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={editNombre}
                  onChange={(e) => setEditNombre(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white text-slate-800 focus:outline-indigo-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Rol / Permisos:</label>
                <select
                  value={editRole}
                  disabled={editUser.email === BOOTSTRAPPED_ADMIN_EMAIL}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white font-semibold text-slate-800 focus:outline-indigo-500 disabled:bg-slate-100"
                >
                  <option value="facturador">Facturador (Emisión, Clientes, Seguimiento)</option>
                  <option value="admin">Administrador (Acceso total)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Estado de Acceso:</label>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="activo-check"
                    disabled={editUser.email === BOOTSTRAPPED_ADMIN_EMAIL || editUser.id === currentUser?.id}
                    checked={editActivo}
                    onChange={(e) => setEditActivo(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                  />
                  <label htmlFor="activo-check" className="font-semibold text-slate-700 cursor-pointer">
                    Usuario Habilitado para Iniciar Sesión
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-white shadow-xs cursor-pointer"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal to Delete User */}
      <ConfirmModal
        isOpen={deleteTargetUser !== null}
        title="¿Revocar este usuario?"
        message={`¿Está seguro de que desea revocar y eliminar el acceso de "${deleteTargetUser?.nombre}" (${deleteTargetUser?.username})? Esta persona no podrá volver a iniciar sesión.`}
        confirmText="Sí, Eliminar Acceso"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetUser(null)}
      />
    </div>
  );
};
