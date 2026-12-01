import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertTriangle,
  Send,
  FilePlus,
  ArrowRight,
  Calendar,
  Filter,
} from 'lucide-react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

export const DashboardTab: React.FC = () => {
  const { facturas, openInvoiceEditor, setTab } = useApp();
  const [filtroMes, setFiltroMes] = useState<string>('todos');
  const [filtroAnio, setFiltroAnio] = useState<string>('2026');

  const chartCobrosRef = useRef<HTMLCanvasElement | null>(null);
  const chartFactRef = useRef<HTMLCanvasElement | null>(null);
  const chartCobrosInstance = useRef<Chart | null>(null);
  const chartFactInstance = useRef<Chart | null>(null);

  // Filter invoices by month and year
  const facturasFiltradas = useMemo(() => {
    return facturas.filter((item) => {
      if (!item.fecha) return false;
      const partes = item.fecha.split('-');
      const anioItem = partes[0];
      const mesItem = partes[1];
      const coincideAnio = filtroAnio === 'todos' || anioItem === filtroAnio;
      const coincideMes = filtroMes === 'todos' || mesItem === filtroMes;
      return coincideAnio && coincideMes;
    });
  }, [facturas, filtroMes, filtroAnio]);

  // Financial calculations
  const totalFacturado = useMemo(() => {
    return facturasFiltradas.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
  }, [facturasFiltradas]);

  const totalCobrado = useMemo(() => {
    return facturasFiltradas
      .filter((i) => i.estado === 'Pagada')
      .reduce((acc, item) => acc + (Number(item.total) || 0), 0);
  }, [facturasFiltradas]);

  const totalPendiente = totalFacturado - totalCobrado;

  const countEmitidas = facturasFiltradas.filter((i) => i.emitida === 'Sí').length;
  const countSinEmitir = facturasFiltradas.filter((i) => i.emitida === 'No').length;
  const countPagadas = facturasFiltradas.filter((i) => i.estado === 'Pagada').length;
  const countVencidas = facturasFiltradas.filter((i) => i.estado === 'Vencida').length;

  // Render Charts
  useEffect(() => {
    // Doughnut chart: Cobrado vs Pendiente
    if (chartCobrosRef.current) {
      if (chartCobrosInstance.current) {
        chartCobrosInstance.current.destroy();
      }

      const ctx = chartCobrosRef.current.getContext('2d');
      if (ctx) {
        const hasData = totalCobrado > 0 || totalPendiente > 0;
        chartCobrosInstance.current = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: hasData ? ['Cobrado', 'Pendiente de Cobro'] : ['Sin datos'],
            datasets: [
              {
                data: hasData ? [totalCobrado, Math.max(0, totalPendiente)] : [1],
                backgroundColor: hasData ? ['#10b981', '#f59e0b'] : ['#e2e8f0'],
                borderWidth: 2,
                borderColor: '#ffffff',
                hoverOffset: 4,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  boxWidth: 12,
                  font: { family: 'Plus Jakarta Sans', size: 12 },
                  color: '#475569',
                },
              },
              tooltip: {
                callbacks: {
                  label: function (context) {
                    if (!hasData) return 'Sin transacciones en este período';
                    const val = Number(context.raw || 0);
                    return ` $${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                  },
                },
              },
            },
            cutout: '70%',
          },
        });
      }
    }

    // Bar chart: Invoices in period
    if (chartFactRef.current) {
      if (chartFactInstance.current) {
        chartFactInstance.current.destroy();
      }

      const ctx2 = chartFactRef.current.getContext('2d');
      if (ctx2) {
        const displayItems = facturasFiltradas.slice(0, 8).reverse();
        const labels = displayItems.map((i) => `No. ${i.numero}`);
        const dataValues = displayItems.map((i) => i.total);

        chartFactInstance.current = new Chart(ctx2, {
          type: 'bar',
          data: {
            labels: labels.length > 0 ? labels : ['Sin facturas'],
            datasets: [
              {
                label: 'Monto Facturado ($)',
                data: dataValues.length > 0 ? dataValues : [0],
                backgroundColor: '#6366f1',
                borderRadius: 6,
                maxBarThickness: 36,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                display: false,
              },
              tooltip: {
                callbacks: {
                  label: function (context) {
                    const val = Number(context.raw || 0);
                    return ` Total: $${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                  },
                },
              },
            },
            scales: {
              y: {
                beginAtZero: true,
                grid: { color: '#f1f5f9' },
                ticks: {
                  callback: function (val) {
                    return (
                      '$' +
                      Number(val).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    );
                  },
                  font: { family: 'JetBrains Mono', size: 11 },
                  color: '#64748b',
                },
              },
              x: {
                grid: { display: false },
                ticks: {
                  font: { family: 'Plus Jakarta Sans', size: 11 },
                  color: '#64748b',
                },
              },
            },
          },
        });
      }
    }

    return () => {
      if (chartCobrosInstance.current) chartCobrosInstance.current.destroy();
      if (chartFactInstance.current) chartFactInstance.current.destroy();
    };
  }, [facturasFiltradas, totalCobrado, totalPendiente]);

  return (
    <div className="space-y-6">
      {/* Header and Filter Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Resumen General — DELILI S.A.
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Indicadores financieros y flujo de cobros actualizados en tiempo real.
          </p>
        </div>

        {/* Date Filter Bar */}
        <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200 self-stretch sm:self-auto">
          <div className="flex items-center gap-1.5 text-slate-400 pl-1">
            <Filter className="w-3.5 h-3.5" />
            <span className="text-xs font-medium text-slate-600 hidden sm:inline">Período:</span>
          </div>
          <select
            value={filtroMes}
            onChange={(e) => setFiltroMes(e.target.value)}
            className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white text-slate-700 font-medium focus:outline-indigo-500"
          >
            <option value="todos">Todos los meses</option>
            <option value="01">Enero</option>
            <option value="02">Febrero</option>
            <option value="03">Marzo</option>
            <option value="04">Abril</option>
            <option value="05">Mayo</option>
            <option value="06">Junio</option>
            <option value="07">Julio</option>
            <option value="08">Agosto</option>
            <option value="09">Septiembre</option>
            <option value="10">Octubre</option>
            <option value="11">Noviembre</option>
            <option value="12">Diciembre</option>
          </select>
          <select
            value={filtroAnio}
            onChange={(e) => setFiltroAnio(e.target.value)}
            className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white text-slate-700 font-medium focus:outline-indigo-500"
          >
            <option value="todos">Todos los años</option>
            <option value="2025">2025</option>
            <option value="2026">2026</option>
            <option value="2027">2027</option>
          </select>
        </div>
      </div>

      {/* Main KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Facturado */}
        <div className="bg-gradient-to-br from-indigo-50/70 to-indigo-100/40 border border-indigo-200/80 p-5 rounded-2xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
              Total Facturado
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-indigo-950 font-tabular">
            ${totalFacturado.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-indigo-600/80 mt-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{facturasFiltradas.length} facturas registradas en este período</span>
          </p>
        </div>

        {/* Total Cobrado */}
        <div className="bg-gradient-to-br from-emerald-50/70 to-emerald-100/40 border border-emerald-200/80 p-5 rounded-2xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Total Cobrado
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-950 font-tabular">
            ${totalCobrado.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-emerald-600/80 mt-1 font-tabular">
            {totalFacturado > 0
              ? `${((totalCobrado / totalFacturado) * 100).toFixed(1)}% del monto recaudado`
              : 'Sin facturación'}
          </p>
        </div>

        {/* Pendiente de Cobro */}
        <div className="bg-gradient-to-br from-amber-50/70 to-amber-100/40 border border-amber-200/80 p-5 rounded-2xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">
              Pendiente de Cobro
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-xs">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-amber-950 font-tabular">
            ${Math.max(0, totalPendiente).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <p className="text-xs text-amber-700/80 mt-1">
            Por cobrar a clientes corporativos
          </p>
        </div>
      </div>

      {/* Status Counters Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wide block">
              Emitidas
            </span>
            <span className="text-xl font-bold text-slate-900 font-tabular mt-0.5 block">
              {countEmitidas}
            </span>
          </div>
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Send className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wide block">
              Sin Emitir
            </span>
            <span className="text-xl font-bold text-slate-700 font-tabular mt-0.5 block">
              {countSinEmitir}
            </span>
          </div>
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
            <FilePlus className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-emerald-700 uppercase tracking-wide block">
              Pagadas
            </span>
            <span className="text-xl font-bold text-emerald-600 font-tabular mt-0.5 block">
              {countPagadas}
            </span>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-rose-700 uppercase tracking-wide block">
              Vencidas
            </span>
            <span className="text-xl font-bold text-rose-600 font-tabular mt-0.5 block">
              {countVencidas}
            </span>
          </div>
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Two Column Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        {/* Doughnut Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Distribución de Cobros
              </h3>
              <p className="text-xs text-slate-500">Monto cobrado vs. saldo por cobrar</p>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {filtroMes === 'todos' ? 'Año completo' : `Mes ${filtroMes}`}
            </span>
          </div>
          <div className="h-64 flex items-center justify-center relative">
            <canvas ref={chartCobrosRef}></canvas>
          </div>
        </div>

        {/* Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Facturación por Número
              </h3>
              <p className="text-xs text-slate-500">Comparativa de montos en dólares</p>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              Últimas facturas
            </span>
          </div>
          <div className="h-64 flex items-center justify-center relative">
            <canvas ref={chartFactRef}></canvas>
          </div>
        </div>
      </div>

      {/* Recent Invoices Quick Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Actividad Reciente de Facturación
            </h3>
            <p className="text-xs text-slate-500">Acceso rápido a las facturas del sistema</p>
          </div>
          <button
            onClick={() => setTab('seguimiento')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
          >
            <span>Ver todas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Desktop & Tablet Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[550px]">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">N° Factura</th>
                <th className="py-2.5 px-3">Fecha</th>
                <th className="py-2.5 px-3">Cliente</th>
                <th className="py-2.5 px-3 text-right">Total ($)</th>
                <th className="py-2.5 px-3 text-center">Estado</th>
                <th className="py-2.5 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facturas.slice(0, 5).map((fact) => (
                <tr key={fact.numero} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-indigo-600 font-tabular">
                    #{fact.numero}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 font-tabular flex items-center gap-1 mt-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>{fact.fecha}</span>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">
                    {fact.cliente}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900 font-tabular">
                    ${Number(fact.total).toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        fact.estado === 'Pagada'
                          ? 'bg-emerald-100 text-emerald-800'
                          : fact.estado === 'Vencida'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {fact.estado}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => openInvoiceEditor(fact.numero, true)}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                    >
                      Ver Factura
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile View */}
        <div className="sm:hidden divide-y divide-slate-100">
          {facturas.slice(0, 5).map((fact) => (
            <div key={fact.numero} className="py-3 px-1 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-600 font-tabular text-sm">
                  #{fact.numero}
                </span>
                <span className="text-[11px] text-slate-500 font-tabular flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  {fact.fecha}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 text-xs truncate max-w-[180px]">
                  {fact.cliente}
                </span>
                <span className="font-bold text-slate-900 font-tabular text-sm">
                  ${Number(fact.total).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    fact.estado === 'Pagada'
                      ? 'bg-emerald-100 text-emerald-800'
                      : fact.estado === 'Vencida'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {fact.estado}
                </span>
                <button
                  onClick={() => openInvoiceEditor(fact.numero, true)}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                >
                  Ver Factura →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
