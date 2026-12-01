import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Factory, Plus, Database, Menu, X, ShieldCheck, Cloud, CloudOff, RefreshCw, LogOut, User, Shield, KeyRound } from 'lucide-react';
import { PWAInstallButton } from './pwa/PWAInstallButton';

interface NavbarProps {
  onOpenBackupModal: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenBackupModal,
  mobileMenuOpen,
  setMobileMenuOpen,
}) => {
  const { openInvoiceEditor, syncStatus, triggerManualSync, addToast } = useApp();
  const { user, logout, isAdmin, isPasswordAuthUser, changeOwnPassword } = useAuth();
  const [currentDateStr, setCurrentDateStr] = useState('');
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      addToast('Las contraseñas nuevas no coinciden.', 'error');
      return;
    }
    if (newPwd.length < 6) {
      addToast('La nueva contraseña debe tener al menos 6 caracteres.', 'error');
      return;
    }
    setSavingPwd(true);
    const res = await changeOwnPassword(currentPwd, newPwd);
    setSavingPwd(false);
    if (res.ok) {
      addToast('Su contraseña se actualizó correctamente.', 'success');
      setPasswordModalOpen(false);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } else {
      addToast(res.error || 'No se pudo cambiar la contraseña', 'error');
    }
  };

  useEffect(() => {
    const updateTime = () => {
      try {
        const str = new Intl.DateTimeFormat('es-PA', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone: 'America/Panama',
        }).format(new Date());
        setCurrentDateStr(str.charAt(0).toUpperCase() + str.slice(1));
      } catch {
        setCurrentDateStr(new Date().toLocaleDateString('es-PA'));
      }
    };
    updateTime();
    const timer = setInterval(updateTime, 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <header className="bg-slate-900 text-white shadow-sm border-b border-slate-800 sticky top-0 z-40 no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand identity */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 sm:flex-initial">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-indigo-900/40 shrink-0">
              <Factory className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-sm sm:text-base md:text-lg tracking-tight text-white uppercase truncate">
                  Industrias Delili S.A.
                </h1>
                <span className="hidden xl:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  RUC 15566924-2-2018
                </span>
              </div>
              <p className="hidden md:block text-xs text-slate-400 font-normal truncate">
                Sistema Integral de Facturación & Control Operativo
              </p>
            </div>
          </div>

          {/* Status & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Cloud Sync Status */}
            <button
              onClick={() => triggerManualSync()}
              title="Sincronización en tiempo real. Haga clic para actualizar."
              className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-2.5 rounded-lg text-xs font-medium border transition-colors shrink-0 ${
                syncStatus === 'synced'
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/80 hover:bg-emerald-900/60'
                  : syncStatus === 'syncing'
                  ? 'bg-amber-950/60 text-amber-300 border-amber-800/80 hover:bg-amber-900/60'
                  : 'bg-rose-950/60 text-rose-300 border-rose-800/80 hover:bg-rose-900/60'
              }`}
            >
              {syncStatus === 'synced' && (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="hidden sm:inline">Sincronizado</span>
                </>
              )}
              {syncStatus === 'syncing' && (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                  <span className="hidden sm:inline">Sincronizando...</span>
                </>
              )}
              {syncStatus === 'offline' && (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>Reconectar</span>
                </>
              )}
            </button>

            {/* Panama time date */}
            <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-400 border-r border-slate-800 pr-3">
              <span>{currentDateStr}</span>
            </div>

            {/* Install App PWA button */}
            <PWAInstallButton variant="navbar" />

            {/* Backup data button */}
            <button
              onClick={onOpenBackupModal}
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700/80 px-2.5 py-1.5 rounded-lg border border-slate-700 transition-colors"
              title="Gestión de Datos y Copias de Seguridad"
            >
              <Database className="w-3.5 h-3.5 text-indigo-400" />
              <span>Datos & Backup</span>
            </button>

            {/* Quick New Invoice Action */}
            <button
              onClick={() => openInvoiceEditor()}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs sm:text-sm font-semibold px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg shadow-sm shadow-indigo-950/40 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Nueva Factura</span>
              <span className="sm:hidden">Facturar</span>
            </button>

            {/* Logged in User Pill & Logout */}
            {user && (
              <div className="flex items-center gap-1 sm:gap-2 pl-1 sm:pl-2 border-l border-slate-800">
                <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-800/90 border border-slate-700 text-left">
                  <div className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-[11px] ${
                    isAdmin ? 'bg-indigo-600 text-white' : 'bg-emerald-600 text-white'
                  }`}>
                    {user.nombre.charAt(0).toUpperCase()}
                  </div>
                  <div className="leading-tight">
                    <div className="text-xs font-bold text-white max-w-[110px] truncate">{user.nombre}</div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-0.5">
                      {isAdmin ? <Shield className="w-2.5 h-2.5 text-indigo-400" /> : <User className="w-2.5 h-2.5 text-emerald-400" />}
                      <span>{isAdmin ? 'Admin' : 'Facturador'}</span>
                    </div>
                  </div>
                </div>

                {isPasswordAuthUser && (
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(true)}
                    title="Cambiar mi contraseña"
                    className="p-1.5 sm:p-2 rounded-lg text-slate-300 hover:text-indigo-300 hover:bg-slate-800 border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-indigo-400" />
                    <span className="hidden xl:inline text-xs font-medium">Mi Clave</span>
                  </button>
                )}

                <button
                  onClick={logout}
                  title="Cerrar Sesión Segura"
                  className="p-1.5 sm:p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-950/50 border border-slate-700 hover:border-rose-800 transition-colors flex items-center gap-1 cursor-pointer"
                  aria-label="Cerrar Sesión"
                >
                  <LogOut className="w-4 h-4 text-rose-400" />
                  <span className="hidden md:inline text-xs font-medium text-rose-300">Salir</span>
                </button>
              </div>
            )}

            {/* Mobile & Tablet menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden text-slate-300 hover:text-white p-1.5 sm:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700"
              aria-label="Abrir menú"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Self-service Change Password Modal */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs no-print">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Cambiar Mi Contraseña</h3>
                  <p className="text-xs text-slate-500">{user?.username}</p>
                </div>
              </div>
              <button
                onClick={() => setPasswordModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleChangeOwnPassword} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Contraseña Actual:</label>
                <input
                  type="password"
                  required
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white text-slate-800 focus:outline-indigo-500"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nueva Contraseña:</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white text-slate-800 focus:outline-indigo-500"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Confirmar Nueva Contraseña:</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white text-slate-800 focus:outline-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-bold text-white shadow-xs cursor-pointer"
                >
                  {savingPwd ? 'Guardando...' : 'Actualizar Clave'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
