import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Factory, Plus, Database, Menu, X, ShieldCheck, Cloud, CloudOff, RefreshCw, LogOut, User, Shield } from 'lucide-react';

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
  const { openInvoiceEditor, syncStatus, triggerManualSync } = useApp();
  const { user, logout, isAdmin } = useAuth();
  const [currentDateStr, setCurrentDateStr] = useState('');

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
                <span className="hidden xs:inline">Sincronizado</span>
              </>
            )}
            {syncStatus === 'syncing' && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                <span className="hidden xs:inline">Sincronizando...</span>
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
  );
};
