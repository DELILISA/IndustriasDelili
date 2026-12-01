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
  UserCog,
} from 'lucide-react';

export const MobileQuickNav: React.FC = () => {
  const { tab, setTab, facturas, produccion } = useApp();
  const { isAdmin } = useAuth();

  const pendingInvoicesCount = facturas.filter((f) => f.estado === 'Pendiente').length;
  const inProductionCount = produccion.filter((p) => p.estado === 'En Producción' || p.estado === 'Pendiente').length;

  const quickItems: { key: TabKey; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'resumen', label: 'Resumen', icon: <PieChart className="w-3.5 h-3.5 shrink-0" /> },
    { key: 'seguimiento', label: 'Facturas', icon: <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />, badge: pendingInvoicesCount },
    { key: 'plantilla', label: '+ Facturar', icon: <FileText className="w-3.5 h-3.5 shrink-0" /> },
    { key: 'produccion', label: 'Producción', icon: <Boxes className="w-3.5 h-3.5 shrink-0" />, badge: inProductionCount },
    { key: 'productos', label: 'Productos', icon: <Tag className="w-3.5 h-3.5 shrink-0" /> },
    { key: 'clientes', label: 'Clientes', icon: <Users className="w-3.5 h-3.5 shrink-0" /> },
    { key: 'proveedores', label: 'Proveedores', icon: <Truck className="w-3.5 h-3.5 shrink-0" /> },
  ];

  if (isAdmin) {
    quickItems.push({
      key: 'usuarios',
      label: 'Usuarios',
      icon: <UserCog className="w-3.5 h-3.5 shrink-0 text-indigo-600" />,
    });
  }

  return (
    <div className="lg:hidden w-full overflow-x-auto pb-1 mb-2 no-print scrollbar-none">
      <div className="flex items-center gap-1.5 min-w-max px-0.5">
        {quickItems.map((item) => {
          const isActive = tab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all shadow-2xs active:scale-95 ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-indigo-200'
                  : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/90'
              }`}
            >
              <span className={isActive ? 'text-white' : 'text-slate-500'}>{item.icon}</span>
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full font-tabular ${
                    isActive ? 'bg-white/25 text-white' : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
