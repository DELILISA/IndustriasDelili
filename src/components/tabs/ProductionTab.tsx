import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Boxes,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Printer,
  Calendar,
  AlertCircle,
  Flame,
} from 'lucide-react';

export const ProductionTab: React.FC = () => {
  const { produccion, updateProductionStatus, openInvoiceEditor } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Pendiente' | 'En Producción' | 'Completado'>('Todos');

  const filteredProduccion = useMemo(() => {
    return produccion.filter((item) => {
      const matchSearch =
        item.producto.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.numero.toString().includes(searchTerm) ||
        (item.categoria && item.categoria.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchStatus = statusFilter === 'Todos' || item.estado === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [produccion, searchTerm, statusFilter]);

  // Aggregate stats
  const totalItemsCount = produccion.reduce((acc, i) => acc + (Number(i.cantidad) || 0), 0);
  const pendingCount = produccion.filter((i) => i.estado === 'Pendiente').length;
  const inProgressCount = produccion.filter((i) => i.estado === 'En Producción').length;
  const completedCount = produccion.filter((i) => i.estado === 'Completado').length;

  const handlePrintBatch = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header and Print Batch Sheet */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Control y Registro de Producción
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Órdenes de horneado, repostería y preparación sincronizadas con cada factura emitida.
          </p>
        </div>

        <button
          onClick={handlePrintBatch}
          className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimir Planilla de Cocina</span>
        </button>
      </div>

      {/* Production Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 no-print">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 uppercase block">Total Ítems</span>
          <span className="text-xl font-bold text-slate-900 font-tabular mt-0.5 block">
            {totalItemsCount} unidades
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-amber-200/80 bg-amber-50/30 shadow-2xs">
          <span className="text-[11px] font-medium text-amber-800 uppercase block">Pendientes</span>
          <span className="text-xl font-bold text-amber-700 font-tabular mt-0.5 block">
            {pendingCount} órdenes
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-indigo-200/80 bg-indigo-50/30 shadow-2xs">
          <span className="text-[11px] font-medium text-indigo-800 uppercase block">En Preparación</span>
          <span className="text-xl font-bold text-indigo-700 font-tabular mt-0.5 block">
            {inProgressCount} órdenes
          </span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/30 shadow-2xs">
          <span className="text-[11px] font-medium text-emerald-800 uppercase block">Listos / Completados</span>
          <span className="text-xl font-bold text-emerald-700 font-tabular mt-0.5 block">
            {completedCount} órdenes
          </span>
        </div>
      </div>

      {/* Search and Filter Strip */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs no-print">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por producto, categoría o N° factura..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-medium">
          {(['Todos', 'Pendiente', 'En Producción', 'Completado'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1 rounded-lg transition-colors text-xs ${
                statusFilter === status
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Production Batch Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Desktop & Tablet Table (md and up) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[650px]">
            <thead className="bg-slate-900 text-white uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">N° Factura</th>
                <th className="py-3 px-4">Fecha Requerida</th>
                <th className="py-3 px-4">Producto Solicitado</th>
                <th className="py-3 px-4">Categoría</th>
                <th className="py-3 px-4 text-center">Cantidad</th>
                <th className="py-3 px-4 text-center">Estado de Producción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProduccion.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Boxes className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-medium">No hay órdenes de producción activas</p>
                    <p className="text-xs text-slate-400 mt-1">Al guardar una factura, sus ítems aparecerán aquí automáticamente.</p>
                  </td>
                </tr>
              ) : (
                filteredProduccion.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Invoice link */}
                    <td className="py-3 px-4">
                      <button
                        onClick={() => openInvoiceEditor(item.numero, true)}
                        className="font-bold text-indigo-600 hover:text-indigo-800 hover:underline font-tabular"
                        title="Ver factura de origen"
                      >
                        #{item.numero}
                      </button>
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 text-slate-600 font-tabular">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{item.fecha}</span>
                      </div>
                    </td>

                    {/* Product Name */}
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {item.producto}
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4 text-slate-500 font-medium">
                      {item.categoria || 'General'}
                    </td>

                    {/* Quantity */}
                    <td className="py-3 px-4 text-center font-extrabold text-slate-900 font-tabular text-sm">
                      {item.cantidad}
                    </td>

                    {/* Status dropdown */}
                    <td className="py-3 px-4 text-center">
                      <select
                        value={item.estado || 'Pendiente'}
                        onChange={(e) =>
                          updateProductionStatus(
                            item.id,
                            e.target.value as 'Pendiente' | 'En Producción' | 'Completado'
                          )
                        }
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                          item.estado === 'Completado'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.estado === 'En Producción'
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        <option value="Pendiente">Pendiente de Horneado</option>
                        <option value="En Producción">En Producción / Horno</option>
                        <option value="Completado">Listo para Despacho</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile & Small Tablet Cards (md:hidden) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredProduccion.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Boxes className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No hay órdenes de producción activas</p>
              <p className="text-xs text-slate-400 mt-1">Al guardar una factura, sus ítems aparecerán aquí automáticamente.</p>
            </div>
          ) : (
            filteredProduccion.map((item) => (
              <div key={item.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => openInvoiceEditor(item.numero, true)}
                    className="font-extrabold text-indigo-600 hover:text-indigo-800 font-tabular text-sm"
                  >
                    Factura #{item.numero}
                  </button>
                  <span className="text-[11px] text-slate-500 font-tabular flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    {item.fecha}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm">{item.producto}</div>
                    <span className="inline-block text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded mt-0.5">
                      {item.categoria || 'General'}
                    </span>
                  </div>
                  <div className="text-right shrink-0 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-xl">
                    <span className="text-[10px] font-bold text-indigo-600 uppercase block">Cant.</span>
                    <span className="font-black text-indigo-950 text-base font-tabular">
                      {item.cantidad}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                    Estado en Cocina
                  </label>
                  <select
                    value={item.estado || 'Pendiente'}
                    onChange={(e) =>
                      updateProductionStatus(
                        item.id,
                        e.target.value as 'Pendiente' | 'En Producción' | 'Completado'
                      )
                    }
                    className={`w-full text-xs font-semibold px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                      item.estado === 'Completado'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : item.estado === 'En Producción'
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    <option value="Pendiente">Pendiente de Horneado</option>
                    <option value="En Producción">En Producción / Horno</option>
                    <option value="Completado">Listo para Despacho</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Mostrando <strong className="text-slate-700">{filteredProduccion.length}</strong> registros
          </span>
          <span className="font-semibold text-slate-700">
            Industria Delili S.A. · Departamento de Producción
          </span>
        </div>
      </div>
    </div>
  );
};
