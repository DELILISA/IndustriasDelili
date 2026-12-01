import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  setDoc,
  deleteDoc,
  writeBatch,
  WriteBatch,
} from 'firebase/firestore';
import { Producto, Cliente, Proveedor, Factura, FacturaItem, RegistroProduccion, TabKey } from '../types';
import { initialProductos, initialClientes, initialProveedores, initialFacturas, initialProduccion } from '../data/initialData';
import { getPanamaToday } from '../utils/dateUtils';
import { useAuth } from './AuthContext';
import { auth, db, handleFirestoreError, OperationType, sanitizeDocId, truncateStr } from '../firebase';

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

function invoiceDocId(numero: number): string {
  return `inv_${Math.trunc(Number(numero))}`;
}

function stripEmptyOptional(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result;
}

function normalizeEstadoFactura(raw: any): 'Pendiente' | 'Pagada' | 'Vencida' {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'pagada') return 'Pagada';
  if (lower === 'vencida') return 'Vencida';
  return 'Pendiente';
}

function normalizeEmitida(raw: any): 'Sí' | 'No' {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'no') return 'No';
  return 'Sí';
}

function normalizeEstadoProduccion(raw: any): 'Pendiente' | 'En Producción' | 'Completado' {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'completado') return 'Completado';
  if (lower.includes('producci')) return 'En Producción';
  return 'Pendiente';
}

function buildFacturaHeaderDoc(f: Factura, uid: string, validItemsCount: number) {
  const numero = Math.trunc(Number(f.numero));
  const id = invoiceDocId(numero);
  return stripEmptyOptional({
    id,
    numero,
    fecha: truncateStr(f.fecha || getPanamaToday(), 32) || getPanamaToday(),
    fechaVencimiento: f.fechaVencimiento ? truncateStr(f.fechaVencimiento, 32) : undefined,
    cliente: truncateStr(f.cliente, 180) || 'Cliente General',
    ruc: f.ruc ? truncateStr(f.ruc, 80) : undefined,
    telefono: f.telefono ? truncateStr(f.telefono, 60) : undefined,
    correo: f.correo ? truncateStr(f.correo, 160) : undefined,
    direccion: f.direccion ? truncateStr(f.direccion, 300) : undefined,
    total: Math.max(0, Number(Number(f.total || 0).toFixed(2))),
    emitida: normalizeEmitida(f.emitida),
    estado: normalizeEstadoFactura(f.estado),
    fechaPago: f.fechaPago ? truncateStr(f.fechaPago, 32) : undefined,
    taxRate: Math.min(100, Math.max(0, Number(f.taxRate || 0))),
    notas: f.notas ? truncateStr(f.notas, 1000) : undefined,
    itemsCount: Math.max(1, Math.trunc(validItemsCount)),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

function buildFacturaItemDoc(item: FacturaItem, invoiceId: string, idx: number, uid: string) {
  const itemId = `item_${idx}`;
  return {
    id: itemId,
    invoiceId,
    orderIndex: Math.trunc(idx),
    producto: truncateStr(item.producto, 200) || 'Producto',
    cant: Math.max(0.01, Number(item.cant || 1)),
    pu: Math.max(0, Number(Number(item.pu || 0).toFixed(2))),
    createdBy: uid,
    createdAt: serverTimestamp(),
  };
}

function buildProduccionDoc(p: RegistroProduccion, uid: string) {
  const id = sanitizeDocId(p.id);
  return stripEmptyOptional({
    id,
    numero: Math.trunc(Number(p.numero)),
    fecha: truncateStr(p.fecha || getPanamaToday(), 32) || getPanamaToday(),
    producto: truncateStr(p.producto, 200) || 'Producto',
    categoria: p.categoria ? truncateStr(p.categoria, 100) : 'General',
    cantidad: Math.max(0.01, Number(p.cantidad || 1)),
    estado: normalizeEstadoProduccion(p.estado),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

type BatchAction = (batch: WriteBatch) => void;

/**
 * Firestore enforces a hard limit of 20 document lookups (get/exists/existsAfter)
 * per writeBatch/transaction. Keeping each batch small (<= 8 simple docs or
 * <= 3 invoice items with header) guarantees we never exceed 20 lookups.
 */
async function commitBatchedActions(actions: BatchAction[], chunkSize = 8, pathLabel = 'batch') {
  for (let i = 0; i < actions.length; i += chunkSize) {
    const chunk = actions.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const act of chunk) {
      act(batch);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, pathLabel);
    }
  }
}

async function commitInvoicesSafely(invoicesList: Factura[], uid: string): Promise<Map<string, FacturaItem[]>> {
  const committedItemsMap = new Map<string, FacturaItem[]>();

  for (const f of invoicesList) {
    const numero = Math.trunc(Number(f.numero));
    if (!Number.isFinite(numero) || numero <= 0) continue;

    const validItems = (Array.isArray(f.items) ? f.items : []).filter(
      (it) => it && typeof it.producto === 'string' && it.producto.trim().length > 0
    );
    if (validItems.length === 0) continue;

    const invId = invoiceDocId(numero);
    const headerPayload = buildFacturaHeaderDoc({ ...f, numero }, uid, validItems.length);
    const normalizedItems: FacturaItem[] = validItems.map((it, idx) => {
      const itemPayload = buildFacturaItemDoc(it, invId, idx, uid);
      return {
        id: itemPayload.id,
        producto: itemPayload.producto,
        cant: itemPayload.cant,
        pu: itemPayload.pu,
      };
    });

    // First batch: header + up to 3 items (uses <= 11 rule lookups, well under 20)
    const firstItems = validItems.slice(0, 3);
    const firstBatch = writeBatch(db);
    firstBatch.set(doc(db, 'facturas', invId), headerPayload);
    firstItems.forEach((it, idx) => {
      const itemPayload = buildFacturaItemDoc(it, invId, idx, uid);
      firstBatch.set(doc(db, 'facturas', invId, 'items', itemPayload.id), itemPayload);
    });
    try {
      await firstBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `facturas/${invId}`);
    }

    // Remaining items (if invoice has > 3 items): chunks of 4 items per batch
    for (let offset = 3; offset < validItems.length; offset += 4) {
      const itemChunk = validItems.slice(offset, offset + 4);
      const itemBatch = writeBatch(db);
      itemChunk.forEach((it, relIdx) => {
        const idx = offset + relIdx;
        const itemPayload = buildFacturaItemDoc(it, invId, idx, uid);
        itemBatch.set(doc(db, 'facturas', invId, 'items', itemPayload.id), itemPayload);
      });
      try {
        await itemBatch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `facturas/${invId}/items`);
      }
    }

    committedItemsMap.set(invId, normalizedItems);
  }

  return committedItemsMap;
}

function mapHeaderToFactura(docId: string, data: Record<string, any>, itemsCache: Map<string, FacturaItem[]>): Factura {
  return {
    numero: Number(data.numero || 0),
    fecha: String(data.fecha || ''),
    fechaVencimiento: typeof data.fechaVencimiento === 'string' ? data.fechaVencimiento : undefined,
    cliente: String(data.cliente || ''),
    ruc: typeof data.ruc === 'string' ? data.ruc : undefined,
    telefono: typeof data.telefono === 'string' ? data.telefono : undefined,
    correo: typeof data.correo === 'string' ? data.correo : undefined,
    direccion: typeof data.direccion === 'string' ? data.direccion : undefined,
    total: Number(data.total || 0),
    emitida: data.emitida === 'No' ? ('No' as const) : ('Sí' as const),
    estado: (data.estado as Factura['estado']) || 'Pendiente',
    fechaPago: typeof data.fechaPago === 'string' ? data.fechaPago : undefined,
    taxRate: Number(data.taxRate || 0),
    notas: typeof data.notas === 'string' ? data.notas : undefined,
    items: itemsCache.get(docId) || [],
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, authReady, isAdmin } = useAuth();

  const [tab, setTab] = useState<TabKey>('resumen');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [produccion, setProduccion] = useState<RegistroProduccion[]>([]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState<number | null>(null);
  const [isReadOnlyInvoice, setIsReadOnlyInvoice] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncState>('syncing');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  // Caches for invoice line items & initial seed tracking
  const invoiceItemsCacheRef = useRef<Map<string, FacturaItem[]>>(new Map());
  const snapshotCountsRef = useRef<{
    productos: number | null;
    clientes: number | null;
    proveedores: number | null;
    facturas: number | null;
    produccion: number | null;
  }>({
    productos: null,
    clientes: null,
    proveedores: null,
    facturas: null,
    produccion: null,
  });
  const seedAttemptedRef = useRef(false);
  const seedInProgressRef = useRef(false);

  const addToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const surfaceFirestoreFailure = useCallback(
    (err: unknown, op: OperationType, path: string, friendlyMessage: string) => {
      setSyncStatus('offline');
      const msg = err instanceof Error ? err.message : String(err);
      const isPermDenied = msg.includes('PERMISSION_DENIED') || msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions');
      if (isPermDenied) {
        try {
          handleFirestoreError(err, op, path);
        } catch (wrappedErr: any) {
          setFatalError(wrappedErr instanceof Error ? wrappedErr : new Error(String(wrappedErr)));
        }
      } else {
        console.error(`Firestore error (${op} ${path}):`, err);
        addToast(friendlyMessage, 'error');
      }
    },
    [addToast]
  );

  // Seed initial Delili S.A. data when Firestore is completely empty
  const seedInitialData = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    seedInProgressRef.current = true;
    setSyncStatus('syncing');

    try {
      const simpleActions: BatchAction[] = [];

      for (const p of initialProductos) {
        const id = sanitizeDocId(p.id);
        simpleActions.push((batch) =>
          batch.set(doc(db, 'productos', id), {
            id,
            categoria: truncateStr(p.categoria, 100),
            producto: truncateStr(p.producto, 200),
            precio: Math.max(0, Number(Number(p.precio || 0).toFixed(2))),
            minima: truncateStr(p.minima, 40),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }

      for (const c of initialClientes) {
        const id = sanitizeDocId(c.id);
        simpleActions.push((batch) =>
          batch.set(doc(db, 'clientes', id), {
            id,
            nombre: truncateStr(c.nombre, 180),
            ruc: truncateStr(c.ruc, 80),
            correo: truncateStr(c.correo, 160),
            direccion: truncateStr(c.direccion, 300),
            telefono: truncateStr(c.telefono, 60),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }

      for (const s of initialProveedores) {
        const id = sanitizeDocId(s.id);
        simpleActions.push((batch) =>
          batch.set(
            doc(db, 'proveedores', id),
            stripEmptyOptional({
              id,
              nombre: truncateStr(s.nombre, 180),
              ruc: truncateStr(s.ruc, 80),
              direccion: truncateStr(s.direccion, 300),
              telefono: truncateStr(s.telefono, 60),
              categoria: s.categoria ? truncateStr(s.categoria, 100) : undefined,
              createdBy: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          )
        );
      }

      for (const pr of initialProduccion) {
        const id = sanitizeDocId(pr.id);
        simpleActions.push((batch) => batch.set(doc(db, 'produccion', id), buildProduccionDoc(pr, uid)));
      }

      await commitBatchedActions(simpleActions, 8, 'initialSeed');
      const seededItemsMap = await commitInvoicesSafely(initialFacturas, uid);
      seededItemsMap.forEach((items, invId) => {
        invoiceItemsCacheRef.current.set(invId, items);
      });
      setFacturas((prev) =>
        prev.map((inv) => {
          const cached = seededItemsMap.get(invoiceDocId(inv.numero));
          return cached ? { ...inv, items: cached } : inv;
        })
      );

      setSyncStatus('synced');
      setLastSyncTime(new Date());
    } catch (err) {
      surfaceFirestoreFailure(
        err,
        OperationType.WRITE,
        'initialSeed',
        'No se pudieron inicializar los datos en la nube. Verifique su conexión.'
      );
    } finally {
      seedInProgressRef.current = false;
    }
  }, [surfaceFirestoreFailure]);

  const maybeAutoSeed = useCallback(() => {
    if (seedAttemptedRef.current) return;
    const counts = snapshotCountsRef.current;
    if (
      counts.productos === 0 &&
      counts.clientes === 0 &&
      counts.proveedores === 0 &&
      counts.facturas === 0 &&
      counts.produccion === 0
    ) {
      seedAttemptedRef.current = true;
      seedInitialData();
    }
  }, [seedInitialData]);

  // Attach real-time Firestore listeners ONLY when authenticated and authReady
  useEffect(() => {
    if (!authReady || !isAuthenticated || !auth.currentUser) {
      setProductos([]);
      setClientes([]);
      setProveedores([]);
      setFacturas([]);
      setProduccion([]);
      invoiceItemsCacheRef.current.clear();
      snapshotCountsRef.current = {
        productos: null,
        clientes: null,
        proveedores: null,
        facturas: null,
        produccion: null,
      };
      seedAttemptedRef.current = false;
      seedInProgressRef.current = false;
      return;
    }

    let isActive = true;
    setSyncStatus('syncing');

    const markSyncedIfReady = () => {
      if (!isActive || seedInProgressRef.current) return;
      const c = snapshotCountsRef.current;
      if (
        c.productos !== null &&
        c.clientes !== null &&
        c.proveedores !== null &&
        c.facturas !== null &&
        c.produccion !== null
      ) {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
      }
    };

    const unsubProductos = onSnapshot(
      collection(db, 'productos'),
      (snap) => {
        if (!isActive) return;
        snapshotCountsRef.current.productos = snap.size;
        const list: Producto[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              categoria: String(data.categoria || ''),
              producto: String(data.producto || ''),
              precio: Number(data.precio || 0),
              minima: String(data.minima || ''),
            };
          })
          .sort((a, b) => a.categoria.localeCompare(b.categoria) || a.producto.localeCompare(b.producto));
        setProductos(list);
        maybeAutoSeed();
        markSyncedIfReady();
      },
      (err) => surfaceFirestoreFailure(err, OperationType.LIST, 'productos', 'Error al sincronizar productos.')
    );

    const unsubClientes = onSnapshot(
      collection(db, 'clientes'),
      (snap) => {
        if (!isActive) return;
        snapshotCountsRef.current.clientes = snap.size;
        const list: Cliente[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              nombre: String(data.nombre || ''),
              ruc: String(data.ruc || ''),
              correo: String(data.correo || ''),
              direccion: String(data.direccion || ''),
              telefono: String(data.telefono || ''),
            };
          })
          .sort((a, b) => a.nombre.localeCompare(b.nombre));
        setClientes(list);
        maybeAutoSeed();
        markSyncedIfReady();
      },
      (err) => surfaceFirestoreFailure(err, OperationType.LIST, 'clientes', 'Error al sincronizar clientes.')
    );

    const unsubProveedores = onSnapshot(
      collection(db, 'proveedores'),
      (snap) => {
        if (!isActive) return;
        snapshotCountsRef.current.proveedores = snap.size;
        const list: Proveedor[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              nombre: String(data.nombre || ''),
              ruc: String(data.ruc || ''),
              direccion: String(data.direccion || ''),
              telefono: String(data.telefono || ''),
              categoria: typeof data.categoria === 'string' ? data.categoria : undefined,
            };
          })
          .sort((a, b) => a.nombre.localeCompare(b.nombre));
        setProveedores(list);
        maybeAutoSeed();
        markSyncedIfReady();
      },
      (err) => surfaceFirestoreFailure(err, OperationType.LIST, 'proveedores', 'Error al sincronizar proveedores.')
    );

    const unsubProduccion = onSnapshot(
      collection(db, 'produccion'),
      (snap) => {
        if (!isActive) return;
        snapshotCountsRef.current.produccion = snap.size;
        const list: RegistroProduccion[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              numero: Number(data.numero || 0),
              fecha: String(data.fecha || ''),
              producto: String(data.producto || ''),
              categoria: typeof data.categoria === 'string' ? data.categoria : 'General',
              cantidad: Number(data.cantidad || 0),
              estado: (data.estado as RegistroProduccion['estado']) || 'Pendiente',
            };
          })
          .sort((a, b) => b.numero - a.numero || a.producto.localeCompare(b.producto));
        setProduccion(list);
        maybeAutoSeed();
        markSyncedIfReady();
      },
      (err) => surfaceFirestoreFailure(err, OperationType.LIST, 'produccion', 'Error al sincronizar producción.')
    );

    const unsubFacturas = onSnapshot(
      collection(db, 'facturas'),
      async (snap) => {
        if (!isActive) return;
        snapshotCountsRef.current.facturas = snap.size;

        const headers = snap.docs.map((d) => ({
          docId: d.id,
          data: d.data(),
        }));

        // Fetch line items for any invoice not cached yet or whose item count differs
        const missingItemLoads = headers.filter(({ docId, data }) => {
          const cached = invoiceItemsCacheRef.current.get(docId);
          return !cached || cached.length !== Number(data.itemsCount || 0);
        });

        if (missingItemLoads.length > 0) {
          try {
            await Promise.all(
              missingItemLoads.map(async ({ docId, data }) => {
                const expectedCount = Number(data.itemsCount || 0);
                const fetchOrderedItems = async () => {
                  const itemsSnap = await getDocs(collection(db, 'facturas', docId, 'items'));
                  return itemsSnap.docs
                    .map((itDoc) => {
                      const it = itDoc.data();
                      return {
                        id: String(it.id || itDoc.id),
                        producto: String(it.producto || ''),
                        cant: Number(it.cant || 0),
                        pu: Number(it.pu || 0),
                        _orderIndex: Number(it.orderIndex ?? 0),
                      };
                    })
                    .sort((a, b) => a._orderIndex - b._orderIndex)
                    .map(({ _orderIndex, ...rest }) => rest);
                };

                let loadedItems = await fetchOrderedItems();
                if (loadedItems.length < expectedCount) {
                  await new Promise((r) => setTimeout(r, 450));
                  loadedItems = await fetchOrderedItems();
                }
                invoiceItemsCacheRef.current.set(docId, loadedItems);
              })
            );
          } catch (err) {
            surfaceFirestoreFailure(
              err,
              OperationType.LIST,
              'facturas/items',
              'Error al cargar detalles de facturas.'
            );
            return;
          }
        }

        if (!isActive) return;

        // Clean cache for deleted invoices
        const currentIds = new Set(headers.map((h) => h.docId));
        for (const cachedId of invoiceItemsCacheRef.current.keys()) {
          if (!currentIds.has(cachedId)) {
            invoiceItemsCacheRef.current.delete(cachedId);
          }
        }

        const list: Factura[] = headers
          .map(({ docId, data }) => mapHeaderToFactura(docId, data, invoiceItemsCacheRef.current))
          .sort((a, b) => b.numero - a.numero);

        setFacturas(list);
        maybeAutoSeed();
        markSyncedIfReady();
      },
      (err) => surfaceFirestoreFailure(err, OperationType.LIST, 'facturas', 'Error al sincronizar facturas.')
    );

    return () => {
      isActive = false;
      unsubProductos();
      unsubClientes();
      unsubProveedores();
      unsubProduccion();
      unsubFacturas();
    };
  }, [authReady, isAuthenticated, maybeAutoSeed, surfaceFirestoreFailure]);

  const triggerManualSync = useCallback(async () => {
    if (!auth.currentUser) return;
    setSyncStatus('syncing');
    try {
      const snap = await getDocs(collection(db, 'facturas'));
      await Promise.all(
        snap.docs.map(async (d) => {
          const itemsSnap = await getDocs(collection(db, 'facturas', d.id, 'items'));
          const loaded = itemsSnap.docs
            .map((itDoc) => {
              const it = itDoc.data();
              return {
                id: String(it.id || itDoc.id),
                producto: String(it.producto || ''),
                cant: Number(it.cant || 0),
                pu: Number(it.pu || 0),
                _orderIndex: Number(it.orderIndex ?? 0),
              };
            })
            .sort((a, b) => a._orderIndex - b._orderIndex)
            .map(({ _orderIndex, ...rest }) => rest);
          invoiceItemsCacheRef.current.set(d.id, loaded);
        })
      );
      const refreshedList = snap.docs
        .map((d) => mapHeaderToFactura(d.id, d.data(), invoiceItemsCacheRef.current))
        .sort((a, b) => b.numero - a.numero);
      setFacturas(refreshedList);
      setSyncStatus('synced');
      setLastSyncTime(new Date());
      addToast('Datos sincronizados en tiempo real con la nube.', 'success');
    } catch (err) {
      surfaceFirestoreFailure(err, OperationType.LIST, 'facturas', 'No se pudo sincronizar con la nube.');
    }
  }, [addToast, surfaceFirestoreFailure]);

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
    const uid = auth.currentUser?.uid;
    if (!uid) return false;

    const numero = Math.trunc(Number(factura.numero));
    const exists = facturas.some((f) => f.numero === numero);
    if (exists) {
      addToast(`La factura N° ${numero} ya existe. Use un número diferente.`, 'error');
      return false;
    }

    const validItems = factura.items.filter((item) => item.producto.trim());
    if (validItems.length === 0) {
      addToast('Debe incluir al menos un producto en la factura.', 'error');
      return false;
    }

    const invId = invoiceDocId(numero);
    invoiceItemsCacheRef.current.set(invId, validItems);

    const newProductionRecords: RegistroProduccion[] = validItems.map((item, idx) => {
      const prodObj = productos.find((p) => p.producto === item.producto);
      return {
        id: `prod_${numero}_${idx}_${Date.now()}`,
        numero,
        fecha: factura.fecha,
        producto: item.producto,
        categoria: prodObj?.categoria || 'General',
        cantidad: item.cant,
        estado: 'Pendiente',
      };
    });

    setSyncStatus('syncing');
    (async () => {
      try {
        const savedItemsMap = await commitInvoicesSafely([{ ...factura, numero, items: validItems }], uid);
        const savedItems = savedItemsMap.get(invId);
        if (savedItems) {
          invoiceItemsCacheRef.current.set(invId, savedItems);
          setFacturas((prev) =>
            prev.map((inv) => (inv.numero === numero ? { ...inv, items: savedItems } : inv))
          );
        }
        const prodActions: BatchAction[] = newProductionRecords.map((rec) => (b) =>
          b.set(doc(db, 'produccion', rec.id), buildProduccionDoc(rec, uid))
        );
        await commitBatchedActions(prodActions, 8, `produccion/${numero}`);
        setSyncStatus('synced');
        setLastSyncTime(new Date());
      } catch (err) {
        surfaceFirestoreFailure(
          err,
          OperationType.WRITE,
          `facturas/${invId}`,
          `Error al guardar la factura N° ${numero} en la nube.`
        );
      }
    })();

    addToast(`Factura N° ${numero} guardada y sincronizada en la nube.`, 'success');
    return true;
  };

  const deleteInvoice = (numero: number) => {
    const invId = invoiceDocId(numero);
    const relatedProd = produccion.filter((p) => p.numero === numero);

    setSyncStatus('syncing');
    (async () => {
      try {
        const itemsSnap = await getDocs(collection(db, 'facturas', invId, 'items'));
        const actions: BatchAction[] = [];
        itemsSnap.docs.forEach((itDoc) => {
          actions.push((b) => b.delete(doc(db, 'facturas', invId, 'items', itDoc.id)));
        });
        actions.push((b) => b.delete(doc(db, 'facturas', invId)));
        relatedProd.forEach((pr) => {
          actions.push((b) => b.delete(doc(db, 'produccion', pr.id)));
        });

        await commitBatchedActions(actions, 8, `facturas/${invId}`);
        invoiceItemsCacheRef.current.delete(invId);
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Factura N° ${numero} eliminada y sincronizada en todos los equipos.`, 'info');
      } catch (err) {
        surfaceFirestoreFailure(
          err,
          OperationType.DELETE,
          `facturas/${invId}`,
          `No se pudo eliminar la factura N° ${numero}.`
        );
      }
    })();
  };

  const updateInvoiceField = (numero: number, field: keyof Factura, value: any) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const existingInv = facturas.find((f) => f.numero === numero);
    if (!existingInv) return;

    if (existingInv.estado === 'Pagada' && !isAdmin) {
      addToast('Solo un Administrador puede modificar el estado de una factura ya Pagada.', 'error');
      return;
    }

    if (field !== 'emitida' && field !== 'estado' && field !== 'fechaPago') {
      return;
    }

    const invId = invoiceDocId(numero);
    const payload: Record<string, any> = {
      [field]: value,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (field === 'estado' && value === 'Pagada' && !existingInv.fechaPago) {
      payload.fechaPago = getPanamaToday();
    }

    setSyncStatus('syncing');
    updateDoc(doc(db, 'facturas', invId), payload)
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Factura N° ${numero}: estado actualizado en la nube.`, 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(
          err,
          OperationType.UPDATE,
          `facturas/${invId}`,
          `No se pudo actualizar la factura N° ${numero}.`
        );
      });
  };

  // Products
  const addProduct = (productoData: Omit<Producto, 'id'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const id = `prod_${Date.now()}`;
    const docPath = `productos/${id}`;
    setSyncStatus('syncing');
    setDoc(doc(db, 'productos', id), {
      id,
      categoria: truncateStr(productoData.categoria || 'General', 100) || 'General',
      producto: truncateStr(productoData.producto, 200),
      precio: Math.max(0, Number(Number(productoData.precio || 0).toFixed(2))),
      minima: truncateStr(productoData.minima || '1', 40),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Producto "${productoData.producto}" agregado y sincronizado.`, 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.CREATE, docPath, 'No se pudo guardar el producto.');
      });
  };

  const updateProduct = (id: string, productoData: Partial<Producto>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const docPath = `productos/${id}`;
    const payload: Record<string, any> = {
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (productoData.categoria !== undefined) payload.categoria = truncateStr(productoData.categoria, 100) || 'General';
    if (productoData.producto !== undefined) payload.producto = truncateStr(productoData.producto, 200);
    if (productoData.precio !== undefined) payload.precio = Math.max(0, Number(Number(productoData.precio || 0).toFixed(2)));
    if (productoData.minima !== undefined) payload.minima = truncateStr(productoData.minima, 40);

    setSyncStatus('syncing');
    updateDoc(doc(db, 'productos', id), payload)
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast('Producto actualizado en todos los dispositivos.', 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.UPDATE, docPath, 'No se pudo actualizar el producto.');
      });
  };

  const deleteProduct = (id: string) => {
    const p = productos.find((prod) => prod.id === id);
    const docPath = `productos/${id}`;
    setSyncStatus('syncing');
    deleteDoc(doc(db, 'productos', id))
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Producto "${p?.producto || id}" eliminado.`, 'info');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.DELETE, docPath, 'No se pudo eliminar el producto.');
      });
  };

  // Clients
  const addClient = (clienteData: Omit<Cliente, 'id'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const id = `cli_${Date.now()}`;
    const docPath = `clientes/${id}`;
    setSyncStatus('syncing');
    setDoc(doc(db, 'clientes', id), {
      id,
      nombre: truncateStr(clienteData.nombre, 180),
      ruc: truncateStr(clienteData.ruc, 80),
      correo: truncateStr(clienteData.correo, 160),
      direccion: truncateStr(clienteData.direccion, 300),
      telefono: truncateStr(clienteData.telefono, 60),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Cliente "${clienteData.nombre}" registrado y sincronizado.`, 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.CREATE, docPath, 'No se pudo guardar el cliente.');
      });
  };

  const updateClient = (id: string, clienteData: Partial<Cliente>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const docPath = `clientes/${id}`;
    const payload: Record<string, any> = {
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (clienteData.nombre !== undefined) payload.nombre = truncateStr(clienteData.nombre, 180);
    if (clienteData.ruc !== undefined) payload.ruc = truncateStr(clienteData.ruc, 80);
    if (clienteData.correo !== undefined) payload.correo = truncateStr(clienteData.correo, 160);
    if (clienteData.direccion !== undefined) payload.direccion = truncateStr(clienteData.direccion, 300);
    if (clienteData.telefono !== undefined) payload.telefono = truncateStr(clienteData.telefono, 60);

    setSyncStatus('syncing');
    updateDoc(doc(db, 'clientes', id), payload)
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast('Cliente actualizado en todos los dispositivos.', 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.UPDATE, docPath, 'No se pudo actualizar el cliente.');
      });
  };

  const deleteClient = (id: string) => {
    const c = clientes.find((cli) => cli.id === id);
    const docPath = `clientes/${id}`;
    setSyncStatus('syncing');
    deleteDoc(doc(db, 'clientes', id))
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Cliente "${c?.nombre || id}" eliminado.`, 'info');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.DELETE, docPath, 'No se pudo eliminar el cliente.');
      });
  };

  // Suppliers
  const addSupplier = (proveedorData: Omit<Proveedor, 'id'>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const id = `prov_${Date.now()}`;
    const docPath = `proveedores/${id}`;
    setSyncStatus('syncing');
    setDoc(
      doc(db, 'proveedores', id),
      stripEmptyOptional({
        id,
        nombre: truncateStr(proveedorData.nombre, 180),
        ruc: truncateStr(proveedorData.ruc, 80),
        direccion: truncateStr(proveedorData.direccion, 300),
        telefono: truncateStr(proveedorData.telefono, 60),
        categoria: proveedorData.categoria ? truncateStr(proveedorData.categoria, 100) : undefined,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    )
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Proveedor "${proveedorData.nombre}" guardado y sincronizado.`, 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.CREATE, docPath, 'No se pudo guardar el proveedor.');
      });
  };

  const updateSupplier = (id: string, proveedorData: Partial<Proveedor>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const docPath = `proveedores/${id}`;
    const payload: Record<string, any> = {
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (proveedorData.nombre !== undefined) payload.nombre = truncateStr(proveedorData.nombre, 180);
    if (proveedorData.ruc !== undefined) payload.ruc = truncateStr(proveedorData.ruc, 80);
    if (proveedorData.direccion !== undefined) payload.direccion = truncateStr(proveedorData.direccion, 300);
    if (proveedorData.telefono !== undefined) payload.telefono = truncateStr(proveedorData.telefono, 60);
    if (proveedorData.categoria !== undefined) payload.categoria = truncateStr(proveedorData.categoria, 100);

    setSyncStatus('syncing');
    updateDoc(doc(db, 'proveedores', id), payload)
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast('Proveedor actualizado.', 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.UPDATE, docPath, 'No se pudo actualizar el proveedor.');
      });
  };

  const deleteSupplier = (id: string) => {
    const s = proveedores.find((prov) => prov.id === id);
    const docPath = `proveedores/${id}`;
    setSyncStatus('syncing');
    deleteDoc(doc(db, 'proveedores', id))
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Proveedor "${s?.nombre || id}" eliminado.`, 'info');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.DELETE, docPath, 'No se pudo eliminar el proveedor.');
      });
  };

  // Production
  const updateProductionStatus = (id: string, status: 'Pendiente' | 'En Producción' | 'Completado') => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const existingProd = produccion.find((p) => p.id === id);
    if (existingProd?.estado === 'Completado' && !isAdmin) {
      addToast('Solo un Administrador puede reabrir una orden de producción Completada.', 'error');
      return;
    }

    const docPath = `produccion/${id}`;
    setSyncStatus('syncing');
    updateDoc(doc(db, 'produccion', id), {
      estado: status,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    })
      .then(() => {
        setSyncStatus('synced');
        setLastSyncTime(new Date());
        addToast(`Producción: estado cambiado a ${status}`, 'success');
      })
      .catch((err) => {
        surfaceFirestoreFailure(err, OperationType.UPDATE, docPath, 'No se pudo actualizar la orden de producción.');
      });
  };

  // Helper to wipe collections cleanly before full import/reset
  const clearCollectionAndSubitems = async () => {
    const deleteActions: BatchAction[] = [];

    for (const colName of ['productos', 'clientes', 'proveedores', 'produccion'] as const) {
      const snap = await getDocs(collection(db, colName));
      snap.docs.forEach((d) => {
        deleteActions.push((b) => b.delete(doc(db, colName, d.id)));
      });
    }

    const factSnap = await getDocs(collection(db, 'facturas'));
    for (const fDoc of factSnap.docs) {
      const itemsSnap = await getDocs(collection(db, 'facturas', fDoc.id, 'items'));
      itemsSnap.docs.forEach((itDoc) => {
        deleteActions.push((b) => b.delete(doc(db, 'facturas', fDoc.id, 'items', itDoc.id)));
      });
      deleteActions.push((b) => b.delete(doc(db, 'facturas', fDoc.id)));
    }

    if (deleteActions.length > 0) {
      await commitBatchedActions(deleteActions, 8, 'clearAll');
    }
    invoiceItemsCacheRef.current.clear();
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
    const uid = auth.currentUser?.uid;
    if (!uid) return false;

    try {
      const parsed = JSON.parse(jsonData);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        (!Array.isArray(parsed.productos) &&
          !Array.isArray(parsed.clientes) &&
          !Array.isArray(parsed.proveedores) &&
          !Array.isArray(parsed.facturas) &&
          !Array.isArray(parsed.produccion))
      ) {
        addToast('El archivo de respaldo no contiene colecciones válidas.', 'error');
        return false;
      }

      seedInProgressRef.current = true;
      setSyncStatus('syncing');

      (async () => {
        try {
          await clearCollectionAndSubitems();
          const simpleActions: BatchAction[] = [];

          if (Array.isArray(parsed.productos)) {
            const seenProd = new Set<string>();
            parsed.productos.forEach((p: Producto, idx: number) => {
              const id = sanitizeDocId(p?.id || `prod_imp_${idx}`);
              if (seenProd.has(id)) return;
              seenProd.add(id);
              simpleActions.push((batch) =>
                batch.set(doc(db, 'productos', id), {
                  id,
                  categoria: truncateStr(p?.categoria || 'General', 100) || 'General',
                  producto: truncateStr(p?.producto, 200) || 'Producto',
                  precio: Math.max(0, Number(Number(p?.precio || 0).toFixed(2))),
                  minima: truncateStr(p?.minima || '1', 40),
                  createdBy: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              );
            });
          }

          if (Array.isArray(parsed.clientes)) {
            const seenCli = new Set<string>();
            parsed.clientes.forEach((c: Cliente, idx: number) => {
              const id = sanitizeDocId(c?.id || `cli_imp_${idx}`);
              if (seenCli.has(id)) return;
              seenCli.add(id);
              simpleActions.push((batch) =>
                batch.set(doc(db, 'clientes', id), {
                  id,
                  nombre: truncateStr(c?.nombre, 180) || 'Cliente',
                  ruc: truncateStr(c?.ruc, 80),
                  correo: truncateStr(c?.correo, 160),
                  direccion: truncateStr(c?.direccion, 300),
                  telefono: truncateStr(c?.telefono, 60),
                  createdBy: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              );
            });
          }

          if (Array.isArray(parsed.proveedores)) {
            const seenProv = new Set<string>();
            parsed.proveedores.forEach((s: Proveedor, idx: number) => {
              const id = sanitizeDocId(s?.id || `prov_imp_${idx}`);
              if (seenProv.has(id)) return;
              seenProv.add(id);
              simpleActions.push((batch) =>
                batch.set(
                  doc(db, 'proveedores', id),
                  stripEmptyOptional({
                    id,
                    nombre: truncateStr(s?.nombre, 180) || 'Proveedor',
                    ruc: truncateStr(s?.ruc, 80),
                    direccion: truncateStr(s?.direccion, 300),
                    telefono: truncateStr(s?.telefono, 60),
                    categoria: s?.categoria ? truncateStr(s.categoria, 100) : undefined,
                    createdBy: uid,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  })
                )
              );
            });
          }

          if (Array.isArray(parsed.produccion)) {
            const seenProdRec = new Set<string>();
            parsed.produccion.forEach((pr: RegistroProduccion, idx: number) => {
              const numero = Math.trunc(Number(pr?.numero || 0));
              if (!Number.isFinite(numero) || numero <= 0) return;
              const id = sanitizeDocId(pr?.id || `prodrec_imp_${idx}`);
              if (seenProdRec.has(id)) return;
              seenProdRec.add(id);
              simpleActions.push((batch) => batch.set(doc(db, 'produccion', id), buildProduccionDoc({ ...pr, id, numero }, uid)));
            });
          }

          await commitBatchedActions(simpleActions, 8, 'importBackup');

          if (Array.isArray(parsed.facturas)) {
            const dedupInvoices = new Map<number, Factura>();
            for (const f of parsed.facturas as Factura[]) {
              const num = Math.trunc(Number(f?.numero || 0));
              if (!Number.isFinite(num) || num <= 0 || dedupInvoices.has(num)) continue;
              dedupInvoices.set(num, f);
            }
            const importedItemsMap = await commitInvoicesSafely(Array.from(dedupInvoices.values()), uid);
            importedItemsMap.forEach((items, invId) => {
              invoiceItemsCacheRef.current.set(invId, items);
            });
            setFacturas((prev) =>
              prev.map((inv) => {
                const cached = importedItemsMap.get(invoiceDocId(inv.numero));
                return cached ? { ...inv, items: cached } : inv;
              })
            );
          }

          setSyncStatus('synced');
          setLastSyncTime(new Date());
          addToast('Datos importados y sincronizados en la nube.', 'success');
        } catch (err) {
          surfaceFirestoreFailure(
            err,
            OperationType.WRITE,
            'importBackup',
            'Ocurrió un error al importar el respaldo a la nube.'
          );
        } finally {
          seedInProgressRef.current = false;
        }
      })();

      return true;
    } catch {
      addToast('El archivo de respaldo no tiene un formato JSON válido.', 'error');
      return false;
    }
  };

  const resetAllData = () => {
    seedInProgressRef.current = true;
    setSyncStatus('syncing');
    (async () => {
      try {
        await clearCollectionAndSubitems();
        await seedInitialData();
        addToast('Sistema restaurado a valores de fábrica en la nube.', 'info');
      } catch (err) {
        surfaceFirestoreFailure(
          err,
          OperationType.WRITE,
          'resetAllData',
          'No se pudo reiniciar la base de datos.'
        );
      } finally {
        seedInProgressRef.current = false;
      }
    })();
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
        triggerManualSync,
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
