import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Proveedor } from '../../types';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Truck,
  Building,
  Phone,
  MapPin,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../modals/ConfirmModal';

export const SuppliersTab: React.FC = () => {
  const { proveedores, addSupplier, updateSupplier, deleteSupplier } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Proveedor | null>(null);

  const [formData, setFormData] = useState({
    nombre: '',
    ruc: '',
    telefono: '',
    direccion: '',
    categoria: '',
  });

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filteredSuppliers = useMemo(() => {
    return proveedores.filter((p) => {
      const term = searchTerm.toLowerCase();
      return (
        p.nombre.toLowerCase().includes(term) ||
        p.ruc.toLowerCase().includes(term) ||
        p.telefono.toLowerCase().includes(term) ||
        (p.categoria && p.categoria.toLowerCase().includes(term))
      );
    });
  }, [proveedores, searchTerm]);

  const handleOpenAddModal = () => {
    setEditingSupplier(null);
    setFormData({
      nombre: '',
      ruc: '',
      telefono: '',
      direccion: '',
      categoria: 'Materia Prima e Insumos',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (sup: Proveedor) => {
    setEditingSupplier(sup);
    setFormData({
      nombre: sup.nombre,
      ruc: sup.ruc,
      telefono: sup.telefono,
      direccion: sup.direccion,
      categoria: sup.categoria || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nombre.trim()) return;

    if (editingSupplier) {
      updateSupplier(editingSupplier.id, {
        nombre: formData.nombre.trim(),
        ruc: formData.ruc.trim(),
        telefono: formData.telefono.trim(),
        direccion: formData.direccion.trim(),
        categoria: formData.categoria.trim(),
      });
    } else {
      addSupplier({
        nombre: formData.nombre.trim(),
        ruc: formData.ruc.trim(),
        telefono: formData.telefono.trim(),
        direccion: formData.direccion.trim(),
        categoria: formData.categoria.trim(),
      });
    }

    setIsModalOpen(false);
  };

  const handleDeleteConfirm = () => {
    if (deleteTargetId) {
      deleteSupplier(deleteTargetId);
      setDeleteTargetId(null);
    }
  };

  const targetSupplierToDelete = proveedores.find((p) => p.id === deleteTargetId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Directorio de Proveedores y Aliados
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Control de contactos y abastecimiento de materias primas para panadería y catering.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Proveedor</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, RUC, teléfono o rubro..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-indigo-500"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium whitespace-nowrap hidden sm:block">
          Mostrando <strong className="text-slate-800">{filteredSuppliers.length}</strong> de{' '}
          <strong className="text-slate-800">{proveedores.length}</strong> proveedores
        </div>
      </div>

      {/* Suppliers Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Desktop & Tablet Table (md and up) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[650px]">
            <thead className="bg-slate-900 text-white uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Proveedor</th>
                <th className="py-3 px-4">RUC / DV</th>
                <th className="py-3 px-4">Teléfono</th>
                <th className="py-3 px-4">Rubro / Insumos</th>
                <th className="py-3 px-4">Dirección</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Truck className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-medium">No se encontraron proveedores</p>
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map((sup) => (
                  <tr key={sup.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 text-sm">{sup.nombre}</div>
                    </td>
                    <td className="py-3 px-4 font-tabular text-slate-700 font-semibold">
                      {sup.ruc || '—'}
                    </td>
                    <td className="py-3 px-4 font-tabular text-slate-700">
                      {sup.telefono || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                        {sup.categoria || 'Insumos Generales'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate" title={sup.direccion}>
                      {sup.direccion || '—'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditModal(sup)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Editar proveedor"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetId(sup.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Eliminar proveedor"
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

        {/* Mobile & Small Tablet Cards (md:hidden) */}
        <div className="md:hidden divide-y divide-slate-100">
          {filteredSuppliers.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Truck className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No se encontraron proveedores</p>
            </div>
          ) : (
            filteredSuppliers.map((sup) => (
              <div key={sup.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md mb-1">
                      {sup.categoria || 'Insumos Generales'}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm leading-snug">{sup.nombre}</h3>
                    {sup.ruc && (
                      <span className="inline-block text-[11px] font-semibold text-slate-500 font-tabular mt-0.5">
                        RUC: {sup.ruc}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleOpenEditModal(sup)}
                      className="p-2 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
                      title="Editar proveedor"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTargetId(sup.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                      title="Eliminar proveedor"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-slate-600 pt-1">
                  {sup.telefono && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a href={`tel:${sup.telefono}`} className="hover:text-indigo-600 font-tabular">
                        {sup.telefono}
                      </a>
                    </div>
                  )}
                  {sup.direccion && (
                    <div className="flex items-start gap-2 text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{sup.direccion}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add / Edit Supplier Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingSupplier ? 'Editar Proveedor' : 'Registrar Nuevo Proveedor'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nombre / Razón Social: *</label>
                <input
                  type="text"
                  required
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-semibold"
                  placeholder="Ej: Molinos de Panamá"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">RUC / DV:</label>
                <input
                  type="text"
                  value={formData.ruc}
                  onChange={(e) => setFormData({ ...formData, ruc: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-tabular"
                  placeholder="12345-1-1 DV 01"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Teléfono:</label>
                  <input
                    type="text"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-tabular"
                    placeholder="231-5555"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Rubro / Insumos:</label>
                  <input
                    type="text"
                    value={formData.categoria}
                    onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500"
                    placeholder="Harinas y granos"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Dirección:</label>
                <input
                  type="text"
                  value={formData.direccion}
                  onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500"
                  placeholder="Vía Tocumen, Sector Industrial"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-xs transition-colors"
                >
                  {editingSupplier ? 'Actualizar Proveedor' : 'Guardar Proveedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteTargetId !== null}
        title="Eliminar Proveedor"
        message={`¿Estás seguro de que deseas eliminar a "${targetSupplierToDelete?.nombre}" del directorio?`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        isDestructive={true}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
