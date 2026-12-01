import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Producto } from '../../types';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Tag,
  DollarSign,
  PackageCheck,
  X,
  Filter,
} from 'lucide-react';
import { ConfirmModal } from '../modals/ConfirmModal';

const CATEGORIAS_PREDEFINIDAS = [
  'Panadería y Repostería',
  'Empanadas',
  'Paninis y Croissants',
  'Almuerzos Delili',
  'Postres',
  'Rellenos y Emparedados',
];

export const ProductsTab: React.FC = () => {
  const { productos, addProduct, updateProduct, deleteProduct } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Producto | null>(null);

  // Form fields
  const [formData, setFormData] = useState({
    categoria: 'Panadería y Repostería',
    producto: '',
    precio: 1.0,
    minima: '10 U',
  });

  // Delete modal state
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Available categories list
  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    productos.forEach((p) => {
      if (p.categoria) set.add(p.categoria);
    });
    CATEGORIAS_PREDEFINIDAS.forEach((c) => set.add(c));
    return Array.from(set);
  }, [productos]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return productos.filter((p) => {
      const matchSearch =
        p.producto.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.categoria.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.precio.toString().includes(searchTerm);
      const matchCategory = selectedCategory === 'Todas' || p.categoria === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [productos, searchTerm, selectedCategory]);

  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setFormData({
      categoria: 'Panadería y Repostería',
      producto: '',
      precio: 1.25,
      minima: '6 U',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (prod: Producto) => {
    setEditingProduct(prod);
    setFormData({
      categoria: prod.categoria,
      producto: prod.producto,
      precio: prod.precio,
      minima: prod.minima || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.producto.trim()) return;

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        categoria: formData.categoria,
        producto: formData.producto.trim(),
        precio: Number(formData.precio) || 0,
        minima: formData.minima.trim(),
      });
    } else {
      addProduct({
        categoria: formData.categoria,
        producto: formData.producto.trim(),
        precio: Number(formData.precio) || 0,
        minima: formData.minima.trim(),
      });
    }

    setIsModalOpen(false);
  };

  const handleDeleteConfirm = () => {
    if (deleteTargetId) {
      deleteProduct(deleteTargetId);
      setDeleteTargetId(null);
    }
  };

  const targetProdToDelete = productos.find((p) => p.id === deleteTargetId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Lista de Precios y Catálogo de Productos
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Base de datos oficial de productos para el cálculo automático en facturas.
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Agregar Producto</span>
        </button>
      </div>

      {/* Category Pills Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setSelectedCategory('Todas')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
            selectedCategory === 'Todas'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          Todas las Categorías ({productos.length})
        </button>
        {categoriesList.map((cat) => {
          const count = productos.filter((p) => p.categoria === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Search Input */}
      <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, categoría o precio..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-indigo-500"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium whitespace-nowrap hidden sm:block">
          Mostrando <strong className="text-slate-800">{filteredProducts.length}</strong> de{' '}
          <strong className="text-slate-800">{productos.length}</strong> productos
        </div>
      </div>

      {/* Products Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Desktop & Tablet Table (md and up) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead className="bg-slate-50 text-slate-700 uppercase text-[10px] tracking-wider border-b border-slate-200 font-bold">
              <tr>
                <th className="py-3 px-4">Categoría</th>
                <th className="py-3 px-4">Nombre del Producto</th>
                <th className="py-3 px-4 text-right">Precio Unitario ($)</th>
                <th className="py-3 px-4 text-center">Cant. Mínima</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <Tag className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-medium">No se encontraron productos</p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Category */}
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                        {p.categoria}
                      </span>
                    </td>

                    {/* Product Name */}
                    <td className="py-3 px-4 font-bold text-slate-900 text-sm">
                      {p.producto}
                    </td>

                    {/* Price */}
                    <td className="py-3 px-4 text-right font-extrabold text-indigo-600 font-tabular text-sm">
                      ${Number(p.precio).toFixed(2)}
                    </td>

                    {/* Min Qty */}
                    <td className="py-3 px-4 text-center text-slate-600 font-tabular font-medium">
                      {p.minima || '—'}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditModal(p)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Editar producto"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetId(p.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Eliminar producto"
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
          {filteredProducts.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Tag className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-medium">No se encontraron productos</p>
            </div>
          ) : (
            filteredProducts.map((p) => (
              <div key={p.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md mb-1">
                      {p.categoria}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm leading-snug">{p.producto}</h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleOpenEditModal(p)}
                      className="p-2 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
                      title="Editar producto"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTargetId(p.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                      title="Eliminar producto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                  <span className="text-slate-500 font-medium">
                    {p.minima ? `Mínimo de orden: ${p.minima}` : 'Sin mínimo establecido'}
                  </span>
                  <span className="font-extrabold text-indigo-700 text-base font-tabular">
                    ${Number(p.precio).toFixed(2)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingProduct ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Categoría:</label>
                <input
                  list="categorias-list"
                  type="text"
                  required
                  value={formData.categoria}
                  onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-medium"
                  placeholder="Ej: Panadería y Repostería"
                />
                <datalist id="categorias-list">
                  {categoriesList.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Nombre del Producto:</label>
                <input
                  type="text"
                  required
                  value={formData.producto}
                  onChange={(e) => setFormData({ ...formData, producto: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-semibold"
                  placeholder="Ej: Muffin de Arándanos"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Precio Unitario ($):</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.precio}
                    onChange={(e) =>
                      setFormData({ ...formData, precio: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500 font-tabular font-bold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Cantidad Mínima:</label>
                  <input
                    type="text"
                    value={formData.minima}
                    onChange={(e) => setFormData({ ...formData, minima: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2.5 bg-slate-50 focus:bg-white focus:outline-indigo-500"
                    placeholder="Ej: 6 U o 12 UND"
                  />
                </div>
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
                  className="px-4 py-2 font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-xs transition-colors"
                >
                  {editingProduct ? 'Actualizar Producto' : 'Guardar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteTargetId !== null}
        title="Eliminar Producto"
        message={`¿Estás seguro de que deseas eliminar el producto "${targetProdToDelete?.producto}" del catálogo?`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        isDestructive={true}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
