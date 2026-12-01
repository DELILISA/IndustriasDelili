export interface Producto {
  id: string;
  categoria: string;
  producto: string;
  precio: number;
  minima: string;
}

export interface Cliente {
  id: string;
  nombre: string;
  ruc: string;
  correo: string;
  direccion: string;
  telefono: string;
}

export interface Proveedor {
  id: string;
  nombre: string;
  ruc: string;
  direccion: string;
  telefono: string;
  categoria?: string;
}

export interface FacturaItem {
  id?: string;
  producto: string;
  cant: number;
  pu: number;
}

export interface Factura {
  numero: number;
  fecha: string;
  fechaVencimiento?: string;
  cliente: string;
  ruc?: string;
  telefono?: string;
  correo?: string;
  direccion?: string;
  total: number;
  emitida: 'Sí' | 'No';
  estado: 'Pendiente' | 'Pagada' | 'Vencida';
  fechaPago?: string;
  taxRate: number;
  items: FacturaItem[];
  notas?: string;
}

export interface RegistroProduccion {
  id: string;
  numero: number;
  fecha: string;
  producto: string;
  categoria?: string;
  cantidad: number;
  estado?: 'Pendiente' | 'En Producción' | 'Completado';
}

export type UserRole = 'admin' | 'facturador';

export interface Usuario {
  id: string;
  nombre: string;
  username: string;
  email: string;
  role: UserRole;
  activo: boolean;
  authMode?: 'google' | 'password';
  uid?: string;
  ultimoAcceso?: string;
  creadoEn: string;
}

export type TabKey =
  | 'resumen'
  | 'seguimiento'
  | 'plantilla'
  | 'produccion'
  | 'productos'
  | 'clientes'
  | 'proveedores'
  | 'usuarios';

