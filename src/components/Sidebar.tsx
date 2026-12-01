import React from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { TabKey } from '../types';
import {
  PieChart,
  FileSpreadsheet,
  FileText,
  Boxes,
  Tag,
  Users,
  Truck,
  Building2,
  X,
  UserCog,
  LogOut,
  Shield,
  User as UserIcon,
} from 'lucide-react';

interface SidebarProps {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  onOpenBackupModal: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileMenuOpen,
  setMobileMenuOpen,
  onOpenBackupModal,
}) => {
  const { tab, setTab, facturas, produccion, productos, clientes, proveedores } = useApp();
  const { user, isAdmin, users, logout } = useAuth();

  const pendingInvoicesCount = facturas.filter((f) => f.estado === 'Pendiente').length;
  const inProductionCount = produccion.filter((p) => p.estado === 'En Producción' || p.estado === 'Pendiente').length;

  const navItems: { key: TabKey; label: string; icon: React.ReactNode; badge?: number | string; badgeColor?: string }[] = [
    {
      key: 'resumen',
      label: 'Resumen (Dashboard)',
      icon: <PieChart className="w-4 h-4 shrink-0" />,
    },
    {
      key: 'seguimiento',
      label: 'Seguimiento Facturas',
      icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
      badge: pendingInvoicesCount > 0 ? pendingInvoicesCount : undefined,
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    },
    {
      key: 'plantilla',
      label: 'Plantilla de Factura',
      icon: <FileText className="w-4 h-4 shrink-0" />,
    },
    {
      key: 'produccion',
      label: 'Registro Producción',
      icon: <Boxes className="w-4 h-4 shrink-0" />,
      badge: inProductionCount > 0 ? inProductionCount : undefined,
      badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    },
    {
      key: 'productos',
      label: 'Productos y Precios',
      icon: <Tag className="w-4 h-4 shrink-0" />,
      badge: productos.length,
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
    },
    {
      key: 'clientes',
      label: 'Clientes',
      icon: <Users className="w-4 h-4 shrink-0" />,
      badge: clientes.length,
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
    },
    {
      key: 'proveedores',
      label: 'Proveedores',
      icon: <Truck className="w-4 h-4 shrink-0" />,
      badge: proveedores.length,
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
    },
  ];

  // If logged in as administrator, add user control tab
  if (isAdmin) {
    navItems.push({
      key: 'usuarios',
      label: 'Control de Usuarios',
      icon: <UserCog className="w-4 h-4 shrink-0 text-indigo-600" />,
      badge: users.length > 0 ? users.length : undefined,
      badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    });
  }

  const handleSelectTab = (selectedTab: TabKey) => {
    setTab(selectedTab);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Mobile & Tablet backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 lg:w-64 bg-white border-r lg:border border-slate-200/80 lg:rounded-2xl shadow-2xl lg:shadow-xs p-4 flex flex-col justify-between shrink-0 transition-transform duration-200 ease-in-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } no-print`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1 pb-3 border-b border-slate-100">
            <div>
              <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block">
                Industria Delili S.A.
              </span>
              <span className="text-[10px] text-slate-400 font-medium">Panel de Navegación</span>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => handleSelectTab(item.key)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-xs shadow-indigo-100/50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={isActive ? 'text-indigo-600' : 'text-slate-400'}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-tabular px-1.5 py-0.5 rounded-md border font-medium ${
                        item.badgeColor || 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Company Quick Details Footer */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          {user && (
            <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                  isAdmin ? 'bg-indigo-600 text-white' : 'bg-emerald-600 text-white'
                }`}>
                  {user.nombre.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 truncate">{user.nombre}</div>
                  <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                    {isAdmin ? <Shield className="w-2.5 h-2.5 text-indigo-600" /> : <UserIcon className="w-2.5 h-2.5 text-emerald-600" />}
                    <span>{isAdmin ? 'Administrador' : 'Facturador'}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={logout}
                title="Cerrar sesión"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/60 text-xs">
            <div className="flex items-center gap-2 text-slate-700 font-semibold mb-1">
              <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Sede Central Panamá</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              Urb. Bella Vista, Calle Aquilino De la Guardia
            </p>
            <p className="text-[10px] text-slate-400 mt-1 font-tabular">
              Tel: 238-0925 · DV 44
            </p>
          </div>

          <button
            onClick={() => {
              onOpenBackupModal();
              setMobileMenuOpen(false);
            }}
            className="w-full text-center text-xs text-slate-500 hover:text-indigo-600 font-medium py-1 transition-colors cursor-pointer"
          >
            Configuración & Respaldos
          </button>
        </div>
      </aside>
    </>
  );
};
