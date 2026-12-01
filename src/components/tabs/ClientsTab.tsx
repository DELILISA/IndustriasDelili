import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Cliente } from '../../types';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Users,
  Building,
  Phone,
  Mail,
  MapPin,
  FileText,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../modals/ConfirmModal';

export const ClientsTab: React.FC = () => {
  const { clientes, addClient, updateClient, deleteClient, openInvoiceEditor } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Cliente | null>(null);

  const [formData, setFormData] = useState({
    nombre: '',
    ruc: '',
    correo: '',
    telefono: '',
    direccion: '',
  });

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filteredClients = useMemo(() => {
    return clientes.filter((c) => {
      const term = searchTerm.toLowerCase();
      return (
        c.nombre.toLowerCase().includes(term) ||
        c.ruc.toLowerCase().includes(term) ||
        c.correo.toLowerCase().includes(term) ||
        c.telefono.toLowerCase().includes(term)
      );
    });
  }, [clientes, searchTerm]);

  const handleOpenAddModal = () => {
    setEditingClient(null);
    setFormData({
      nombre: '',
      ruc: '',
      correo: '',
      telefono: '',
      direccion: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (client: Cliente) => {
    setEditingClient(client);
    setFormData({
      nombre: client.nombre,
      ruc: client.ruc,
      correo: client.correo,
      telefono: client.telefono,
      direccion: client.direccion,
    });
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nombre.trim()) return;

    if (editingClient) {
      updateClient(editingClient.id, {
        nombre: formData.nombre.trim(),
        ruc: formData.ruc.trim(),
        correo: formData.correo.trim(),
        telefono: formData.telefono.trim(),
        direccion: formData.direccion.trim(),
      });
    } else {
      addClient({
        nombre: formData.nombre.trim(),
        ruc: formData.ruc.trim(),
        correo: formData.correo.trim(),
        telefono: formData.telefono.trim(),
        direccion: formData.direccion.trim(),
      });
    }

    setIsModalOpen(false);
  };

  const handleDeleteConfirm = () => {
    if (deleteTargetId) {
      deleteClient(deleteTargetId);
      setDeleteTargetId(null);
    }
  };

  const targetClientToDelete = clientes.find((c) => c.id === deleteTargetId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Directorio de Clientes Corporativos
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Gestión de datos de facturación, razones sociales y contactos de empresas aliadas.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Cliente</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, RUC, correo o teléfono..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-indigo-500"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium whitespace-nowrap hidden sm:block">
          Mostrando <strong className="text-slate-800">{filteredClients.length}</strong> de{' '}
          <strong className="text-slate-800">{clientes.length}</strong> clientes registrados
        </div>
      </div>

      {/* Clients Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Desktop & Tablet Table (md and up) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-900 text-white uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Empresa / Razón Social</th>
                <th className="py-3 px-4">RUC / DV</th>
                <th className="py-3 px-4">Correo Electrónico</th>
                <th className="py-3 px-4">Teléfono</th>
                <th className="py-3 px-4">Dirección</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-medium">No se encontraron clientes registrados</p>
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 text-sm">{client.nombre}</div>
                    </td>
                    <td className="py-3 px-4 font-tabular text-slate-700 font-semibold">
                      {client.ruc || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {client.correo ? (
                        <a
                          href={`mailto:${client.correo}`}
                          className="hover:text-indigo-600 hover:underline"
                        >
                          {client.correo}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-4 font-tabular text-slate-700">
                      {client.telefono || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate" title={client.direccion}>
                      {client.direccion || '—'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => {
                            openInvoiceEditor();
                          }}
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Crear factura a este cliente"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(client)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Editar cliente"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetId(client.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Eliminar cliente"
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
          {filteredClients.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No se encontraron clientes registrados</p>
            </div>
          ) : (
            filteredClients.map((client) => (
              <div key={client.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 text-sm leading-snug">{client.nombre}</h3>
                    {client.ruc && (
                      <span className="inline-block text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded mt-1 font-tabular">
                        RUC: {client.ruc}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openInvoiceEditor()}
                      className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
                      title="Nueva factura"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleOpenEditModal(client)}
                      className="p-2 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
                      title="Editar cliente"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTargetId(client.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                      title="Eliminar cliente"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-slate-600 pt-1">
                  {client.telefono && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a href={`tel:${client.telefono}`} className="hover:text-indigo-600 font-tabular">
                        {client.telefono}
                      </a>
                    </div>
                  )}
                  {client.correo && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a href={`mailto:${client.correo}`} className="hover:text-indigo-600 truncate">
                        {client.correo}
                      </a>
                    </div>
                  )}
                  {client.direccion && (
                    <div className="flex items-start gap-2 text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{client.direccion}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add / Edit Client Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingClient ? 'Editar Cliente' : 'Registrar Nuevo Cliente'}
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
                  placeholder="Ej: BAC Credomatic"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">RUC / DV: *</label>
                <input
                  type="text"
                  value={formData.ruc}
                  onChange={(e) => setFormData({ ...formData, ruc: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-tabular"
                  placeholder="Ej: 155234-1-2015 DV 09"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Correo:</label>
                  <input
                    type="email"
                    value={formData.correo}
                    onChange={(e) => setFormData({ ...formData, correo: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500"
                    placeholder="facturas@empresa.com"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Teléfono:</label>
                  <input
                    type="text"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-tabular"
                    placeholder="340-0000"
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
                  placeholder="Calle 50, Obarrio, Panamá"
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
                  {editingClient ? 'Actualizar Datos' : 'Guardar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteTargetId !== null}
        title="Eliminar Cliente"
        message={`¿Estás seguro de que deseas eliminar a "${targetClientToDelete?.nombre}" del directorio?`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        isDestructive={true}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
