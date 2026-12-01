import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Plus,
  Search,
  Eye,
  Trash2,
  Printer,
  Calendar,
  AlertCircle,
  Clock,
  Filter,
  Share2,
  Download,
} from 'lucide-react';
import { ConfirmModal } from '../modals/ConfirmModal';
import { generateInvoicePdfDocument, shareOrDownloadInvoicePdf } from '../../utils/pdfGenerator';
import { Factura } from '../../types';

export const InvoicesTab: React.FC = () => {
  const { facturas, clientes, openInvoiceEditor, deleteInvoice, updateInvoiceField, addToast } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Todos' | 'Pendiente' | 'Pagada' | 'Vencida'>('Todos');
  const [filterEmitida, setFilterEmitida] = useState<'Todos' | 'Sí' | 'No'>('Todos');

  const [deleteTargetNumber, setDeleteTargetNumber] = useState<number | null>(null);

  // Filtered invoices
  const filteredFacturas = useMemo(() => {
    return facturas.filter((item) => {
      const itemRuc = item.ruc || clientes.find((c) => c.nombre.trim().toLowerCase() === item.cliente.trim().toLowerCase())?.ruc || '';
      const matchSearch =
        item.numero.toString().includes(searchTerm) ||
        item.cliente.toLowerCase().includes(searchTerm.toLowerCase()) ||
        itemRuc.toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus = filterStatus === 'Todos' || item.estado === filterStatus;
      const matchEmitida = filterEmitida === 'Todos' || item.emitida === filterEmitida;
      return matchSearch && matchStatus && matchEmitida;
    });
  }, [facturas, clientes, searchTerm, filterStatus, filterEmitida]);

  const handleDeleteConfirm = () => {
    if (deleteTargetNumber !== null) {
      deleteInvoice(deleteTargetNumber);
      setDeleteTargetNumber(null);
    }
  };

  const handlePrintDirect = (numero: number) => {
    openInvoiceEditor(numero, true);
    setTimeout(() => {
      window.focus();
      try {
        window.print();
      } catch (err) {
        console.warn('Print error:', err);
      }
    }, 250);
  };

  const handleShareInvoice = async (factura: Factura) => {
    try {
      const clientObj = clientes.find(
        (c) => c.nombre.trim().toLowerCase() === factura.cliente.trim().toLowerCase()
      );
      const rucVal = factura.ruc || clientObj?.ruc || '';
      const { blob, file, filename, pageCount } = generateInvoicePdfDocument({
        numero: factura.numero,
        fecha: factura.fecha,
        cliente: factura.cliente,
        ruc: rucVal,
        telefono: factura.telefono || clientObj?.telefono,
        correo: factura.correo || clientObj?.correo,
        direccion: factura.direccion || clientObj?.direccion,
        taxRate: factura.taxRate,
        total: factura.total,
        items: factura.items,
        notas: factura.notas,
      });

      const res = await shareOrDownloadInvoicePdf(
        file,
        blob,
        filename,
        `Factura N° ${factura.numero} (${pageCount} pág.) - Industria Delili S.A.`,
        `Factura Comercial N° ${factura.numero} (${pageCount} pág.) de Industria Delili S.A. Cliente: ${factura.cliente}`
      );

      if (res.action === 'shared') {
        addToast(`Factura en PDF (${pageCount} pág.) lista para compartir por WhatsApp o correo.`, 'success');
      } else if (res.action === 'downloaded') {
        addToast(`Factura PDF "${filename}" (${pageCount} pág.) descargada con éxito.`, 'success');
      }
    } catch (err) {
      console.error('Error al compartir factura:', err);
      addToast('No se pudo compartir la factura.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and New Invoice CTA */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Seguimiento de Facturas
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Registro cronológico y control del estado de cobranzas.
          </p>
        </div>

        <button
          onClick={() => openInvoiceEditor()}
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Factura</span>
        </button>
      </div>

      {/* Search and Filters Strip */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por N° factura o cliente..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-indigo-500 focus:border-indigo-500 transition-colors"
          />
        </div>

        {/* Filter Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-medium">
            {(['Todos', 'Pendiente', 'Pagada', 'Vencida'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-2.5 py-1 rounded-lg transition-colors text-xs ${
                  filterStatus === status
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 text-xs text-slate-600 border border-slate-200 rounded-xl px-2 py-1 bg-slate-50">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={filterEmitida}
              onChange={(e) => setFilterEmitida(e.target.value as any)}
              className="bg-transparent text-xs font-semibold focus:outline-none"
            >
              <option value="Todos">Emitidas: Todas</option>
              <option value="Sí">Emitida: Sí</option>
              <option value="No">Emitida: No</option>
            </select>
          </div>
        </div>
      </div>

      {/* Invoices List / Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Desktop & Tablet Table (md and up) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200 font-semibold">
              <tr>
                <th className="py-3 px-4">N° Factura</th>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4 text-right">Total ($)</th>
                <th className="py-3 px-4 text-center">Emitida</th>
                <th className="py-3 px-4">Estado de Cobro</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredFacturas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-medium">No se encontraron facturas registradas</p>
                    <p className="text-xs text-slate-400 mt-1">Prueba cambiando los filtros de búsqueda</p>
                  </td>
                </tr>
              ) : (
                filteredFacturas.map((item) => (
                  <tr key={item.numero} className="hover:bg-slate-50/70 transition-colors">
                    {/* Invoice number */}
                    <td className="py-3 px-4 font-bold text-indigo-600 font-tabular text-sm">
                      #{item.numero}
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 text-slate-600 font-tabular">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{item.fecha}</span>
                      </div>
                    </td>

                    {/* Client */}
                    <td className="py-3 px-4">
                      {(() => {
                        const rucVal = item.ruc || clientes.find((c) => c.nombre.trim().toLowerCase() === item.cliente.trim().toLowerCase())?.ruc;
                        return (
                          <>
                            <div className="font-semibold text-slate-900">
                              {item.cliente}{rucVal ? ` / ${rucVal}` : ''}
                            </div>
                            {item.telefono && (
                              <div className="text-[11px] text-slate-400">{item.telefono}</div>
                            )}
                          </>
                        );
                      })()}
                    </td>

                    {/* Total */}
                    <td className="py-3 px-4 text-right font-bold text-slate-900 font-tabular text-sm">
                      ${Number(item.total).toFixed(2)}
                    </td>

                    {/* Emitida (Inline editable) */}
                    <td className="py-3 px-4 text-center">
                      <select
                        value={item.emitida}
                        onChange={(e) =>
                          updateInvoiceField(item.numero, 'emitida', e.target.value as 'Sí' | 'No')
                        }
                        className={`text-xs font-semibold px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
                          item.emitida === 'Sí'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        <option value="Sí">Emitida: Sí</option>
                        <option value="No">Emitida: No</option>
                      </select>
                    </td>

                    {/* Status (Inline editable) */}
                    <td className="py-3 px-4">
                      <select
                        value={item.estado}
                        onChange={(e) =>
                          updateInvoiceField(item.numero, 'estado', e.target.value as any)
                        }
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                          item.estado === 'Pagada'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.estado === 'Vencida'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        <option value="Pendiente">Pendiente</option>
                        <option value="Pagada">Pagada</option>
                        <option value="Vencida">Vencida</option>
                      </select>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openInvoiceEditor(item.numero, true)}
                          title="Consultar factura oficial"
                          className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleShareInvoice(item)}
                          title="Compartir PDF (WhatsApp, Correo, Archivos de iPhone)"
                          className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handlePrintDirect(item.numero)}
                          title="Imprimir comprobante"
                          className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetNumber(item.numero)}
                          title="Eliminar factura"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile & Small Tablet Card List (md:hidden) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredFacturas.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No se encontraron facturas registradas</p>
              <p className="text-xs text-slate-400 mt-1">Prueba cambiando los filtros de búsqueda</p>
            </div>
          ) : (
            filteredFacturas.map((item) => (
              <div key={item.numero} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-2.5">
                {/* Header: Invoice #, Date, Actions */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-indigo-600 font-tabular text-base">
                      #{item.numero}
                    </span>
                    <span className="text-[11px] text-slate-500 font-tabular flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md">
                      <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                      {item.fecha}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openInvoiceEditor(item.numero, true)}
                      title="Consultar factura oficial"
                      className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleShareInvoice(item)}
                      title="Compartir PDF (WhatsApp, Correo, Archivos de iPhone)"
                      className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 border border-emerald-200 transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handlePrintDirect(item.numero)}
                      title="Imprimir comprobante"
                      className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTargetNumber(item.numero)}
                      title="Eliminar factura"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Client Info & Total */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {(() => {
                      const rucVal = item.ruc || clientes.find((c) => c.nombre.trim().toLowerCase() === item.cliente.trim().toLowerCase())?.ruc;
                      return (
                        <div className="font-bold text-slate-900 text-sm truncate">
                          {item.cliente}{rucVal ? ` / ${rucVal}` : ''}
                        </div>
                      );
                    })()}
                    {item.telefono && (
                      <div className="text-xs text-slate-500">{item.telefono}</div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Total</span>
                    <span className="font-black text-slate-900 text-base font-tabular">
                      ${Number(item.total).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Status and Emitida Dropdowns */}
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Estado Emisión
                    </label>
                    <select
                      value={item.emitida}
                      onChange={(e) =>
                        updateInvoiceField(item.numero, 'emitida', e.target.value as 'Sí' | 'No')
                      }
                      className={`w-full text-xs font-semibold px-2 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                        item.emitida === 'Sí'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <option value="Sí">Emitida: Sí</option>
                      <option value="No">Emitida: No</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Estado Cobranza
                    </label>
                    <select
                      value={item.estado}
                      onChange={(e) =>
                        updateInvoiceField(item.numero, 'estado', e.target.value as any)
                      }
                      className={`w-full text-xs font-semibold px-2 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                        item.estado === 'Pagada'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : item.estado === 'Vencida'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      <option value="Pendiente">Pendiente</option>
                      <option value="Pagada">Pagada</option>
                      <option value="Vencida">Vencida</option>
                    </select>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer summary */}
        <div className="bg-slate-50/80 px-4 py-2.5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            Mostrando <span className="font-semibold text-slate-700">{filteredFacturas.length}</span> de{' '}
            <span className="font-semibold text-slate-700">{facturas.length}</span> facturas totales
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-500" />
              <span>Pendientes: {facturas.filter((f) => f.estado === 'Pendiente').length}</span>
            </span>
            <span className="flex items-center gap-1 text-slate-700 font-semibold font-tabular">
              Total listado: ${filteredFacturas.reduce((sum, f) => sum + f.total, 0).toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteTargetNumber !== null}
        title="Eliminar Factura"
        message={`¿Estás seguro de que deseas eliminar la Factura N° ${deleteTargetNumber}? Se eliminarán también las órdenes de producción vinculadas a esta factura.`}
        confirmText="Eliminar Factura"
        cancelText="Cancelar"
        isDestructive={true}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetNumber(null)}
      />
    </div>
  );
};
