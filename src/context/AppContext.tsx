import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { Producto, Cliente, Proveedor, Factura, RegistroProduccion, TabKey } from '../types';
import { initialProductos, initialClientes, initialProveedores, initialFacturas, initialProduccion } from '../data/initialData';
import { getPanamaToday } from '../utils/dateUtils';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type SyncState = 'synced' | 'syncing' | 'offline';

interface AppContextType {
  tab: TabKey;
  setTab: (tab: TabKey) => void;
  productos: Producto[];
  clientes: Cliente[];
  proveedores: Proveedor[];
  facturas: Factura[];
  produccion: RegistroProduccion[];
  toasts: ToastMessage[];
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;

  // Multi-device Cloud Sync State
  syncStatus: SyncState;
  lastSyncTime: Date | null;
  triggerManualSync: () => Promise<void>;

  // Invoice state
  activeInvoiceNumber: number | null;
  isReadOnlyInvoice: boolean;
  openInvoiceEditor: (numero?: number, readOnly?: boolean) => void;
  saveInvoice: (factura: Factura) => boolean;
  deleteInvoice: (numero: number) => void;
  updateInvoiceField: (numero: number, field: keyof Factura, value: any) => void;

  // Products
  addProduct: (producto: Omit<Producto, 'id'>) => void;
  updateProduct: (id: string, producto: Partial<Producto>) => void;
  deleteProduct: (id: string) => void;

  // Clients
  addClient: (cliente: Omit<Cliente, 'id'>) => void;
  updateClient: (id: string, cliente: Partial<Cliente>) => void;
  deleteClient: (id: string) => void;

  // Suppliers
  addSupplier: (proveedor: Omit<Proveedor, 'id'>) => void;
  updateSupplier: (id: string, proveedor: Partial<Proveedor>) => void;
  deleteSupplier: (id: string) => void;

  // Production
  updateProductionStatus: (id: string, status: 'Pendiente' | 'En Producción' | 'Completado') => void;

  // Data persistence & export
  exportBackupData: () => void;
  importBackupData: (jsonData: string) => boolean;
  resetAllData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY = 'delili_system_db_v2';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tab, setTab] = useState<TabKey>('resumen');

  // Local state with localStorage initialization
  const [productos, setProductos] = useState<Producto[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_productos`);
    return saved ? JSON.parse(saved) : initialProductos;
  });
  const [clientes, setClientes] = useState<Cliente[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_clientes`);
    return saved ? JSON.parse(saved) : initialClientes;
  });
  const [proveedores, setProveedores] = useState<Proveedor[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_proveedores`);
    return saved ? JSON.parse(saved) : initialProveedores;
  });
  const [facturas, setFacturas] = useState<Factura[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_facturas`);
    return saved ? JSON.parse(saved) : initialFacturas;
  });
  const [produccion, setProduccion] = useState<RegistroProduccion[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_produccion`);
    return saved ? JSON.parse(saved) : initialProduccion;
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState<number | null>(null);
  const [isReadOnlyInvoice, setIsReadOnlyInvoice] = useState(false);

  // Sync state
  const [syncStatus, setSyncStatus] = useState<SyncState>('syncing');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  // Ref to track latest state without triggering re-render loops
  const stateRef = useRef({ productos, clientes, proveedores, facturas, produccion });
  useEffect(() => {
    stateRef.current = { productos, clientes, proveedores, facturas, produccion };
  }, [productos, clientes, proveedores, facturas, produccion]);

  // Local storage cache backup
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_productos`, JSON.stringify(productos));
  }, [productos]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_clientes`, JSON.stringify(clientes));
  }, [clientes]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_proveedores`, JSON.stringify(proveedores));
  }, [proveedores]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_facturas`, JSON.stringify(facturas));
  }, [facturas]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_produccion`, JSON.stringify(produccion));
  }, [produccion]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Version tracking to avoid redundant re-renders on identical polling data
  const currentVersionRef = useRef<number>(0);

  // Push updates to server to synchronize with PC/Mobile
  const pushToServer = useCallback(async (dataToSync: {
    productos?: Producto[];
    clientes?: Cliente[];
    proveedores?: Proveedor[];
    facturas?: Factura[];
    produccion?: RegistroProduccion[];
  }) => {
    try {
      setSyncStatus('syncing');
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSync),
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.data && json.data.version) {
          currentVersionRef.current = json.data.version;
        }
        setSyncStatus('synced');
        setLastSyncTime(new Date());
      } else {
        setSyncStatus('offline');
      }
    } catch {
      setSyncStatus('offline');
    }
  }, []);

  // Fetch full database from server (used on init and when window refocuses)
  const fetchServerData = useCallback(async (silent = true) => {
    try {
      if (!silent) setSyncStatus('syncing');
      const res = await fetch('/api/db');
      if (!res.ok) throw new Error('Network error');
      const json = await res.json();
      if (json && json.ok && json.data) {
        const d = json.data;
        if (d.version !== undefined && d.version <= currentVersionRef.current && currentVersionRef.current > 0) {
          setSyncStatus('synced');
          return;
        }
        currentVersionRef.current = d.version || Date.now();
        if (Array.isArray(d.facturas)) setFacturas(d.facturas);
        if (Array.isArray(d.produccion)) setProduccion(d.produccion);
        if (Array.isArray(d.productos)) setProductos(d.productos);
        if (Array.isArray(d.clientes)) setClientes(d.clientes);
        if (Array.isArray(d.proveedores)) setProveedores(d.proveedores);
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        if (!silent) {
          addToast('Datos sincronizados en la nube.', 'success');
        }
      }
    } catch {
      setSyncStatus('offline');
    }
  }, []);

  // Set up real-time live synchronization (SSE + Polling + Window Focus)
  useEffect(() => {
    // 1. Initial fetch from server
    fetchServerData(true);

    // 2. Real-time Server-Sent Events (SSE) connection
    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/db/stream');
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data && (!data.version || data.version > currentVersionRef.current)) {
            currentVersionRef.current = data.version || Date.now();
            if (Array.isArray(data.facturas)) setFacturas(data.facturas);
            if (Array.isArray(data.produccion)) setProduccion(data.produccion);
            if (Array.isArray(data.productos)) setProductos(data.productos);
            if (Array.isArray(data.clientes)) setClientes(data.clientes);
            if (Array.isArray(data.proveedores)) setProveedores(data.proveedores);
            setSyncStatus('synced');
            setLastSyncTime(new Date());
          }
        } catch (e) {
          console.error('SSE Parse Error:', e);
        }
      };

      eventSource.onerror = () => {
        setSyncStatus('offline');
      };
    } catch {
      // In case SSE is blocked by proxy, fallback to polling below
    }

    // 3. Fallback polling every 3.5 seconds (vital for mobile browsers when backgrounded)
    const pollInterval = setInterval(() => {
      fetchServerData(true);
    }, 3500);

    // 4. Refetch immediately when mobile screen wakes up or tab gains focus
    const handleFocus = () => {
      fetchServerData(true);
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        fetchServerData(true);
      }
    });

    return () => {
      if (eventSource) eventSource.close();
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchServerData]);

  const openInvoiceEditor = (numero?: number, readOnly = false) => {
    if (numero !== undefined) {
      setActiveInvoiceNumber(numero);
      setIsReadOnlyInvoice(readOnly);
    } else {
      setActiveInvoiceNumber(null);
      setIsReadOnlyInvoice(false);
    }
    setTab('plantilla');
  };

  const saveInvoice = (factura: Factura): boolean => {
    const exists = facturas.some((f) => f.numero === factura.numero);
    if (exists && !activeInvoiceNumber) {
      addToast(`La factura N° ${factura.numero} ya existe. Use un número diferente.`, 'error');
      return false;
    }

    let updatedFacturas: Factura[];
    let updatedProduccion: RegistroProduccion[];

    if (exists) {
      updatedFacturas = facturas.map((f) => (f.numero === factura.numero ? factura : f));
      const withoutOld = produccion.filter((p) => p.numero !== factura.numero);
      const newRecords: RegistroProduccion[] = factura.items
        .filter((item) => item.producto.trim())
        .map((item, idx) => {
          const prodObj = productos.find((p) => p.producto === item.producto);
          return {
            id: `prod-${factura.numero}-${idx}-${Date.now()}`,
            numero: factura.numero,
            fecha: factura.fecha,
            producto: item.producto,
            categoria: prodObj?.categoria || 'General',
            cantidad: item.cant,
            estado: 'Pendiente',
          };
        });
      updatedProduccion = [...newRecords, ...withoutOld];
      addToast(`Factura N° ${factura.numero} actualizada en la nube y sincronizada.`, 'success');
    } else {
      updatedFacturas = [factura, ...facturas];
      const newRecords: RegistroProduccion[] = factura.items
        .filter((item) => item.producto.trim())
        .map((item, idx) => {
          const prodObj = productos.find((p) => p.producto === item.producto);
          return {
            id: `prod-${factura.numero}-${idx}-${Date.now()}`,
            numero: factura.numero,
            fecha: factura.fecha,
            producto: item.producto,
            categoria: prodObj?.categoria || 'General',
            cantidad: item.cant,
            estado: 'Pendiente',
          };
        });
      updatedProduccion = [...newRecords, ...produccion];
      addToast(`Factura N° ${factura.numero} guardada y sincronizada en PC y Móvil.`, 'success');
    }

    setFacturas(updatedFacturas);
    setProduccion(updatedProduccion);

    // Push to server so any other connected devices immediately get it!
    pushToServer({ facturas: updatedFacturas, produccion: updatedProduccion });

    return true;
  };

  const deleteInvoice = (numero: number) => {
    const updatedFacturas = facturas.filter((f) => f.numero !== numero);
    const updatedProduccion = produccion.filter((p) => p.numero !== numero);

    setFacturas(updatedFacturas);
    setProduccion(updatedProduccion);

    pushToServer({ facturas: updatedFacturas, produccion: updatedProduccion });
    addToast(`Factura N° ${numero} eliminada y sincronizada en todos los equipos.`, 'info');
  };

  const updateInvoiceField = (numero: number, field: keyof Factura, value: any) => {
    const updatedFacturas = facturas.map((f) => {
      if (f.numero === numero) {
        const updated = { ...f, [field]: value };
        if (field === 'estado' && value === 'Pagada' && !f.fechaPago) {
          updated.fechaPago = getPanamaToday();
        }
        return updated;
      }
      return f;
    });

    setFacturas(updatedFacturas);
    pushToServer({ facturas: updatedFacturas });
    addToast(`Factura N° ${numero}: estado actualizado en la nube.`, 'success');
  };

  // Products
  const addProduct = (productoData: Omit<Producto, 'id'>) => {
    const id = `prod-${Date.now()}`;
    const newProd = { ...productoData, id };
    const updated = [...productos, newProd];
    setProductos(updated);
    pushToServer({ productos: updated });
    addToast(`Producto "${newProd.producto}" agregado y sincronizado.`, 'success');
  };

  const updateProduct = (id: string, productoData: Partial<Producto>) => {
    const updated = productos.map((p) => (p.id === id ? { ...p, ...productoData } : p));
    setProductos(updated);
    pushToServer({ productos: updated });
    addToast(`Producto actualizado en todos los dispositivos.`, 'success');
  };

  const deleteProduct = (id: string) => {
    const p = productos.find((prod) => prod.id === id);
    const updated = productos.filter((prod) => prod.id !== id);
    setProductos(updated);
    pushToServer({ productos: updated });
    addToast(`Producto "${p?.producto || id}" eliminado.`, 'info');
  };

  // Clients
  const addClient = (clienteData: Omit<Cliente, 'id'>) => {
    const id = `cli-${Date.now()}`;
    const newClient = { ...clienteData, id };
    const updated = [...clientes, newClient];
    setClientes(updated);
    pushToServer({ clientes: updated });
    addToast(`Cliente "${newClient.nombre}" registrado y sincronizado.`, 'success');
  };

  const updateClient = (id: string, clienteData: Partial<Cliente>) => {
    const updated = clientes.map((c) => (c.id === id ? { ...c, ...clienteData } : c));
    setClientes(updated);
    pushToServer({ clientes: updated });
    addToast(`Cliente actualizado en todos los dispositivos.`, 'success');
  };

  const deleteClient = (id: string) => {
    const c = clientes.find((cli) => cli.id === id);
    const updated = clientes.filter((cli) => cli.id !== id);
    setClientes(updated);
    pushToServer({ clientes: updated });
    addToast(`Cliente "${c?.nombre || id}" eliminado.`, 'info');
  };

  // Suppliers
  const addSupplier = (proveedorData: Omit<Proveedor, 'id'>) => {
    const id = `prov-${Date.now()}`;
    const newSup = { ...proveedorData, id };
    const updated = [...proveedores, newSup];
    setProveedores(updated);
    pushToServer({ proveedores: updated });
    addToast(`Proveedor "${newSup.nombre}" guardado y sincronizado.`, 'success');
  };

  const updateSupplier = (id: string, proveedorData: Partial<Proveedor>) => {
    const updated = proveedores.map((p) => (p.id === id ? { ...p, ...proveedorData } : p));
    setProveedores(updated);
    pushToServer({ proveedores: updated });
    addToast(`Proveedor actualizado.`, 'success');
  };

  const deleteSupplier = (id: string) => {
    const s = proveedores.find((prov) => prov.id === id);
    const updated = proveedores.filter((prov) => prov.id !== id);
    setProveedores(updated);
    pushToServer({ proveedores: updated });
    addToast(`Proveedor "${s?.nombre || id}" eliminado.`, 'info');
  };

  // Production
  const updateProductionStatus = (id: string, status: 'Pendiente' | 'En Producción' | 'Completado') => {
    const updated = produccion.map((p) => (p.id === id ? { ...p, estado: status } : p));
    setProduccion(updated);
    pushToServer({ produccion: updated });
    addToast(`Producción: estado cambiado a ${status}`, 'success');
  };

  // Backup & Restore
  const exportBackupData = () => {
    const backupObj = {
      system: 'Industria Delili S.A. Management',
      exportedAt: new Date().toISOString(),
      productos,
      clientes,
      proveedores,
      facturas,
      produccion,
    };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupObj, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Delili_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    addToast('Copia de seguridad descargada exitosamente en formato JSON.', 'success');
  };

  const importBackupData = (jsonData: string): boolean => {
    try {
      const parsed = JSON.parse(jsonData);
      const updatedData: any = {};
      if (parsed.productos && Array.isArray(parsed.productos)) {
        setProductos(parsed.productos);
        updatedData.productos = parsed.productos;
      }
      if (parsed.clientes && Array.isArray(parsed.clientes)) {
        setClientes(parsed.clientes);
        updatedData.clientes = parsed.clientes;
      }
      if (parsed.proveedores && Array.isArray(parsed.proveedores)) {
        setProveedores(parsed.proveedores);
        updatedData.proveedores = parsed.proveedores;
      }
      if (parsed.facturas && Array.isArray(parsed.facturas)) {
        setFacturas(parsed.facturas);
        updatedData.facturas = parsed.facturas;
      }
      if (parsed.produccion && Array.isArray(parsed.produccion)) {
        setProduccion(parsed.produccion);
        updatedData.produccion = parsed.produccion;
      }
      pushToServer(updatedData);
      addToast('Datos importados y sincronizados en la nube.', 'success');
      return true;
    } catch {
      addToast('El archivo de respaldo no tiene un formato JSON válido.', 'error');
      return false;
    }
  };

  const resetAllData = () => {
    setProductos(initialProductos);
    setClientes(initialClientes);
    setProveedores(initialProveedores);
    setFacturas(initialFacturas);
    setProduccion(initialProduccion);
    pushToServer({
      productos: initialProductos,
      clientes: initialClientes,
      proveedores: initialProveedores,
      facturas: initialFacturas,
      produccion: initialProduccion,
    });
    addToast('Sistema restaurado a valores de fábrica en la nube.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        tab,
        setTab,
        productos,
        clientes,
        proveedores,
        facturas,
        produccion,
        toasts,
        addToast,
        removeToast,
        syncStatus,
        lastSyncTime,
        triggerManualSync: () => fetchServerData(false),
        activeInvoiceNumber,
        isReadOnlyInvoice,
        openInvoiceEditor,
        saveInvoice,
        deleteInvoice,
        updateInvoiceField,
        addProduct,
        updateProduct,
        deleteProduct,
        addClient,
        updateClient,
        deleteClient,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        updateProductionStatus,
        exportBackupData,
        importBackupData,
        resetAllData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
