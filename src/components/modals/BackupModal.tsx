import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Download, Upload, RefreshCw, X, ShieldCheck, FileJson, AlertCircle } from 'lucide-react';

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({ isOpen, onClose }) => {
  const {
    exportBackupData,
    importBackupData,
    resetAllData,
    facturas,
    productos,
    clientes,
    proveedores,
    produccion,
    triggerManualSync,
    syncStatus,
  } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const ok = importBackupData(content);
        if (ok) {
          onClose();
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Gestión de Datos y Copias</h3>
              <p className="text-xs text-slate-500">Respaldo en la nube & exportación JSON</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Database state summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/60 text-xs">
          <div>
            <span className="text-slate-500 block">Facturas:</span>
            <span className="font-bold text-slate-800 font-tabular">{facturas.length} registros</span>
          </div>
          <div>
            <span className="text-slate-500 block">Productos:</span>
            <span className="font-bold text-slate-800 font-tabular">{productos.length} activos</span>
          </div>
          <div>
            <span className="text-slate-500 block">Clientes:</span>
            <span className="font-bold text-slate-800 font-tabular">{clientes.length} empresas</span>
          </div>
          <div>
            <span className="text-slate-500 block">Proveedores:</span>
            <span className="font-bold text-slate-800 font-tabular">{proveedores.length} aliados</span>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500 block">Líneas de Producción:</span>
            <span className="font-bold text-slate-800 font-tabular">{produccion.length} ítems registrados</span>
          </div>
        </div>

        {/* Action cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors">
            <div>
              <h4 className="text-xs font-bold text-slate-800">Exportar Copia de Seguridad</h4>
              <p className="text-[11px] text-slate-500">Descarga un archivo JSON con toda la base de datos.</p>
            </div>
            <button
              onClick={exportBackupData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors shrink-0 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar</span>
            </button>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors">
            <div>
              <h4 className="text-xs font-bold text-slate-800">Restaurar desde Respaldo</h4>
              <p className="text-[11px] text-slate-500">Carga un archivo JSON previamente exportado.</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar</span>
            </button>
          </div>

          <div className="p-3 rounded-xl border border-amber-200/80 bg-amber-50/50">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  Reiniciar Base de Datos
                </h4>
                <p className="text-[11px] text-amber-800/80 mt-0.5">
                  Restablece los 51 productos y clientes oficiales iniciales de Delili S.A.
                </p>
              </div>
              {!showResetConfirm ? (
                <button
                  onClick={() => setShowResetConfirm(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors shrink-0"
                >
                  Reiniciar
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      resetAllData();
                      setShowResetConfirm(false);
                      onClose();
                    }}
                    className="px-2.5 py-1 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-lg"
                  >
                    Confirmar
                  </button>
                  <button
                    onClick={() => setShowResetConfirm(false)}
                    className="px-2 py-1 text-xs text-slate-600 hover:text-slate-800"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-2 border-t border-slate-100 gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            {syncStatus === 'synced' && (
              <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Sincronizado en la nube
              </span>
            )}
            {syncStatus === 'syncing' && (
              <span className="flex items-center gap-1.5 text-amber-700 font-semibold">
                <RefreshCw className="w-4 h-4 text-amber-600 animate-spin" />
                Sincronizando...
              </span>
            )}
            {syncStatus === 'offline' && (
              <span className="flex items-center gap-1.5 text-rose-700 font-semibold">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                Error de sincronización
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              onClick={() => triggerManualSync()}
              className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              <span>Forzar Sincronización</span>
            </button>
            <button
              onClick={onClose}
              className="px-3 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
