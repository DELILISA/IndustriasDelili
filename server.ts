import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// Data storage configuration
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'delili_database.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial dataset if DB_FILE does not exist
const defaultDB = {
  version: 1,
  lastUpdated: new Date().toISOString(),
  productos: [
    { id: 'prod-1', categoria: 'Panadería y Repostería', producto: 'Bizcocho de Vainilla', precio: 0.85, minima: '10 U' },
    { id: 'prod-2', categoria: 'Panadería y Repostería', producto: 'Bizcocho de Cinamon Cake', precio: 0.85, minima: '10 U' },
    { id: 'prod-3', categoria: 'Panadería y Repostería', producto: 'Bizcocho Marmoleado', precio: 0.85, minima: '10 U' },
    { id: 'prod-4', categoria: 'Panadería y Repostería', producto: 'Bizcocho de Limón', precio: 0.85, minima: '10 U' },
    { id: 'prod-5', categoria: 'Panadería y Repostería', producto: 'Bizcocho de Banano y Nueces', precio: 0.85, minima: '10 U' },
    { id: 'prod-6', categoria: 'Panadería y Repostería', producto: 'Muffin de Zanahoria', precio: 1.25, minima: '6 U' },
    { id: 'prod-7', categoria: 'Panadería y Repostería', producto: 'Muffin de Vainilla', precio: 1.25, minima: '6 U' },
    { id: 'prod-8', categoria: 'Panadería y Repostería', producto: 'Muffin de Chocolate', precio: 1.25, minima: '6 U' },
    { id: 'prod-9', categoria: 'Panadería y Repostería', producto: 'Muffin de Avena y Pasitas', precio: 1.25, minima: '6 U' },
    { id: 'prod-10', categoria: 'Panadería y Repostería', producto: 'Birthday Layer Cake', precio: 1.75, minima: '10 U' },
    { id: 'prod-11', categoria: 'Panadería y Repostería', producto: 'Layer Cake Chocolate', precio: 1.75, minima: '10 U' },
    { id: 'prod-12', categoria: 'Panadería y Repostería', producto: 'Layer Cake Oreo', precio: 1.75, minima: '10 U' },
    { id: 'prod-13', categoria: 'Panadería y Repostería', producto: 'Layer Cake Red Velvet', precio: 1.75, minima: '10 U' },
    { id: 'prod-14', categoria: 'Panadería y Repostería', producto: 'Cinnabon Sencillo', precio: 1.15, minima: '' },
    { id: 'prod-15', categoria: 'Panadería y Repostería', producto: 'Cinnabon Oreo', precio: 1.30, minima: '' },
    { id: 'prod-16', categoria: 'Panadería y Repostería', producto: 'Cinnabon Caramelo', precio: 1.30, minima: '' },
    { id: 'prod-17', categoria: 'Empanadas', producto: 'Empanada de Pollo', precio: 0.95, minima: '12 UND' },
    { id: 'prod-18', categoria: 'Empanadas', producto: 'Empanada de Ropa Vieja', precio: 0.95, minima: '12 UND' },
    { id: 'prod-19', categoria: 'Empanadas', producto: 'Empanada Queso Crema', precio: 0.95, minima: '12 UND' },
    { id: 'prod-20', categoria: 'Empanadas', producto: 'Empanada de Ricotta y Espinacas', precio: 0.90, minima: '12 UND' },
    { id: 'prod-21', categoria: 'Empanadas', producto: 'Empanada Jamón y Queso Crema', precio: 0.95, minima: '12 UND' },
    { id: 'prod-22', categoria: 'Empanadas', producto: 'Empanada Chilena — Pasitas, Aceituna y Huevo', precio: 1.25, minima: '12 UND' },
    { id: 'prod-23', categoria: 'Paninis y Croissants', producto: 'Croissants', precio: 1.00, minima: '12 U' },
    { id: 'prod-24', categoria: 'Paninis y Croissants', producto: 'Croissant de Jamón y Queso', precio: 2.50, minima: '12 U' },
    { id: 'prod-25', categoria: 'Paninis y Croissants', producto: 'Panini Pollo con Queso Suizo', precio: 3.75, minima: '6 U' },
    { id: 'prod-26', categoria: 'Paninis y Croissants', producto: 'Panini de Pierna Selva Negra con Mozzarella', precio: 3.75, minima: '6 U' },
    { id: 'prod-27', categoria: 'Paninis y Croissants', producto: 'Panini de Pechuga de Pavo y Queso Suizo', precio: 3.75, minima: '6 U' },
    { id: 'prod-28', categoria: 'Paninis y Croissants', producto: 'Panini Italiano con Queso Suizo', precio: 3.75, minima: '6 U' },
    { id: 'prod-29', categoria: 'Almuerzos Delili', producto: 'Arroz con Pollo y Plátanos en Tentación con Coleslaw', precio: 2.25, minima: '6 U' },
    { id: 'prod-30', categoria: 'Almuerzos Delili', producto: 'Lasagna de Pollo', precio: 3.00, minima: '6 U' },
    { id: 'prod-31', categoria: 'Almuerzos Delili', producto: 'Lasagna de Carne', precio: 3.00, minima: '6 U' },
    { id: 'prod-32', categoria: 'Postres', producto: 'Tres Leches Tradicional', precio: 2.00, minima: '6 U' },
    { id: 'prod-33', categoria: 'Postres', producto: '4 Leches', precio: 2.25, minima: '6 U' },
    { id: 'prod-34', categoria: 'Postres', producto: 'Tres Leches de Oreo', precio: 2.40, minima: '6 U' },
    { id: 'prod-35', categoria: 'Postres', producto: 'Tres Leches de Red Velvet', precio: 2.40, minima: '6 U' },
    { id: 'prod-36', categoria: 'Postres', producto: 'Tres Leches de Fresa', precio: 2.40, minima: '6 U' },
    { id: 'prod-37', categoria: 'Postres', producto: 'Pie de Limón', precio: 2.25, minima: '4 U' },
    { id: 'prod-38', categoria: 'Postres', producto: 'Dulce de Zanahoria', precio: 2.25, minima: '6 U' },
    { id: 'prod-39', categoria: 'Postres', producto: 'Dulce de Leche', precio: 2.25, minima: '6 U' },
    { id: 'prod-40', categoria: 'Postres', producto: 'Brownies', precio: 0.80, minima: '10 U' },
    { id: 'prod-41', categoria: 'Postres', producto: 'Cheesecake de Fresa', precio: 2.50, minima: '6 U' },
    { id: 'prod-42', categoria: 'Postres', producto: 'Cheesecake de Dulce de Leche', precio: 2.50, minima: '6 U' },
    { id: 'prod-43', categoria: 'Postres', producto: 'Set de Galletitas de Avena', precio: 0.85, minima: '10 U' },
    { id: 'prod-44', categoria: 'Postres', producto: 'Set de Galletitas de Chocolate', precio: 0.85, minima: '10 U' },
    { id: 'prod-45', categoria: 'Postres', producto: 'Set de Galletitas de Red Velvet', precio: 0.85, minima: '10 U' },
    { id: 'prod-46', categoria: 'Postres', producto: 'Set de Galletitas de Mantequilla', precio: 0.85, minima: '10 U' },
    { id: 'prod-47', categoria: 'Postres', producto: 'Granola', precio: 3.00, minima: '' },
    { id: 'prod-48', categoria: 'Postres', producto: 'Set de Galletitas de Chocochips', precio: 1.00, minima: '' },
    { id: 'prod-49', categoria: 'Rellenos y Emparedados', producto: 'Relleno Emparedado de Pollo', precio: 1.50, minima: '' },
    { id: 'prod-50', categoria: 'Rellenos y Emparedados', producto: 'Relleno Emparedado Pierna', precio: 1.50, minima: '' },
    { id: 'prod-51', categoria: 'Rellenos y Emparedados', producto: 'Relleno Emparedado Italiano', precio: 1.50, minima: '' },
  ],
  clientes: [
    {
      id: 'cli-1',
      nombre: 'Tower Bank',
      ruc: '8-765-4321 DV 12',
      correo: 'compras@towerbank.com',
      direccion: 'Calle 50, Torre Tower Bank, Obarrio, Panamá',
      telefono: '340-0000',
    },
    {
      id: 'cli-2',
      nombre: 'BAC Credomatic',
      ruc: '155234-1-2015 DV 09',
      correo: 'facturacion@baccredomatic.pa',
      direccion: 'Calle 50 y Aquilino de la Guardia, Panamá',
      telefono: '206-2700',
    },
    {
      id: 'cli-3',
      nombre: 'Club Santa María',
      ruc: '8-888-1234 DV 55',
      correo: 'eventos@santamariaclub.com',
      direccion: 'Santa María Golf & Country Club, Panamá',
      telefono: '302-5500',
    },
    {
      id: 'cli-4',
      nombre: 'Parque Omar',
      ruc: 'GOB-PAN-2019 DV 00',
      correo: 'administracion@parqueomar.gob.pa',
      direccion: 'Vía Porras, San Francisco, Panamá',
      telefono: '507-1111',
    },
    {
      id: 'cli-5',
      nombre: 'Tower Consortium',
      ruc: '192837-2-2020 DV 33',
      correo: 'ventas@towerconsortium.com',
      direccion: 'Costa del Este, Ave. Principal, Torre Financial Park',
      telefono: '271-8800',
    },
  ],
  proveedores: [
    {
      id: 'prov-1',
      nombre: 'Molinos de Panamá',
      ruc: '12345-1-1 DV 01',
      direccion: 'Vía Tocumen, Sector Industrial Las Cumbres',
      telefono: '231-5555',
      categoria: 'Harinas y Granos',
    },
    {
      id: 'prov-2',
      nombre: 'Distribuidora de Lácteos S.A.',
      ruc: '88990-2-2019 DV 44',
      direccion: 'Av. Ricardo J. Alfaro, Complejo Comercial',
      telefono: '260-1234',
      categoria: 'Quesos, Mantequillas y Lácteos',
    },
    {
      id: 'prov-3',
      nombre: 'Empaques e Insumos del Istmo',
      ruc: '44556-2-2017 DV 88',
      direccion: 'Parque Industrial Costa del Este',
      telefono: '224-8900',
      categoria: 'Cajas y Material de Empaque',
    },
  ],
  facturas: [
    {
      numero: 2071,
      fecha: '2026-11-01',
      cliente: 'BAC Credomatic',
      telefono: '206-2700',
      correo: 'facturacion@baccredomatic.pa',
      direccion: 'Calle 50 y Aquilino de la Guardia, Panamá',
      taxRate: 7,
      total: 247.17,
      emitida: 'Sí',
      estado: 'Pagada',
      fechaPago: '2026-11-02',
      items: [
        { producto: 'Empanada de Pollo', cant: 48, pu: 0.95 },
        { producto: 'Muffin de Zanahoria', cant: 36, pu: 1.25 },
        { producto: 'Croissant de Jamón y Queso', cant: 40, pu: 2.50 },
        { producto: 'Pie de Limón', cant: 16, pu: 2.25 },
      ],
      notas: 'Evento corporativo inauguración sucursal',
    },
    {
      numero: 2072,
      fecha: '2026-11-02',
      cliente: 'Tower Bank',
      telefono: '340-0000',
      correo: 'compras@towerbank.com',
      direccion: 'Calle 50, Torre Tower Bank, Obarrio, Panamá',
      taxRate: 7,
      total: 312.44,
      emitida: 'Sí',
      estado: 'Pendiente',
      items: [
        { producto: 'Panini de Pierna Selva Negra con Mozzarella', cant: 30, pu: 3.75 },
        { producto: 'Panini Pollo con Queso Suizo', cant: 24, pu: 3.75 },
        { producto: 'Tres Leches de Oreo', cant: 24, pu: 2.40 },
        { producto: 'Brownies', cant: 40, pu: 0.80 },
      ],
      notas: 'Reunión ejecutiva junta directiva',
    },
    {
      numero: 2073,
      fecha: '2026-11-03',
      cliente: 'Club Santa María',
      telefono: '302-5500',
      correo: 'eventos@santamariaclub.com',
      direccion: 'Santa María Golf & Country Club, Panamá',
      taxRate: 7,
      total: 422.65,
      emitida: 'Sí',
      estado: 'Pendiente',
      items: [
        { producto: 'Birthday Layer Cake', cant: 20, pu: 1.75 },
        { producto: 'Empanada Chilena — Pasitas, Aceituna y Huevo', cant: 72, pu: 1.25 },
        { producto: 'Lasagna de Pollo', cant: 30, pu: 3.00 },
        { producto: 'Cheesecake de Fresa', cant: 40, pu: 2.50 },
      ],
      notas: 'Torneo infantil fin de semana',
    },
  ],
  produccion: [
    { id: 'prod-rec-1', numero: 2073, fecha: '2026-11-03', producto: 'Birthday Layer Cake', categoria: 'Panadería y Repostería', cantidad: 20, estado: 'En Producción' },
    { id: 'prod-rec-2', numero: 2073, fecha: '2026-11-03', producto: 'Empanada Chilena — Pasitas, Aceituna y Huevo', categoria: 'Empanadas', cantidad: 72, estado: 'En Producción' },
    { id: 'prod-rec-3', numero: 2073, fecha: '2026-11-03', producto: 'Lasagna de Pollo', categoria: 'Almuerzos Delili', cantidad: 30, estado: 'Pendiente' },
    { id: 'prod-rec-4', numero: 2073, fecha: '2026-11-03', producto: 'Cheesecake de Fresa', categoria: 'Postres', cantidad: 40, estado: 'Pendiente' },
    { id: 'prod-rec-5', numero: 2072, fecha: '2026-11-02', producto: 'Panini de Pierna Selva Negra con Mozzarella', categoria: 'Paninis y Croissants', cantidad: 30, estado: 'Completado' },
    { id: 'prod-rec-6', numero: 2072, fecha: '2026-11-02', producto: 'Panini Pollo con Queso Suizo', categoria: 'Paninis y Croissants', cantidad: 24, estado: 'Completado' },
    { id: 'prod-rec-7', numero: 2072, fecha: '2026-11-02', producto: 'Tres Leches de Oreo', categoria: 'Postres', cantidad: 24, estado: 'Completado' },
    { id: 'prod-rec-8', numero: 2072, fecha: '2026-11-02', producto: 'Brownies', categoria: 'Postres', cantidad: 40, estado: 'Completado' },
    { id: 'prod-rec-9', numero: 2071, fecha: '2026-11-01', producto: 'Empanada de Pollo', categoria: 'Empanadas', cantidad: 48, estado: 'Completado' },
    { id: 'prod-rec-10', numero: 2071, fecha: '2026-11-01', producto: 'Muffin de Zanahoria', categoria: 'Panadería y Repostería', cantidad: 36, estado: 'Completado' },
    { id: 'prod-rec-11', numero: 2071, fecha: '2026-11-01', producto: 'Croissant de Jamón y Queso', categoria: 'Paninis y Croissants', cantidad: 40, estado: 'Completado' },
    { id: 'prod-rec-12', numero: 2071, fecha: '2026-11-01', producto: 'Pie de Limón', categoria: 'Postres', cantidad: 16, estado: 'Completado' },
  ],
};

// Password Hashing and Salt for local authentication
const PASSWORD_SALT = 'delili_panama_auth_salt_2026';

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password + PASSWORD_SALT).digest('hex');
}

// Initial System Users (Admin + 2 Billing Operators)
const defaultUsers = [
  {
    id: 'user-admin',
    nombre: 'Administrador Principal',
    username: 'admin',
    role: 'admin',
    activo: true,
    passwordHash: hashPassword('admin123'),
    creadoEn: '2026-11-01T00:00:00.000Z',
    ultimoAcceso: '2026-11-07T12:00:00.000Z',
  },
  {
    id: 'user-facturador-1',
    nombre: 'Facturador Ventas 1',
    username: 'facturador1',
    role: 'facturador',
    activo: true,
    passwordHash: hashPassword('delili123'),
    creadoEn: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'user-facturador-2',
    nombre: 'Facturador Ventas 2',
    username: 'facturador2',
    role: 'facturador',
    activo: true,
    passwordHash: hashPassword('delili123'),
    creadoEn: '2026-11-01T00:00:00.000Z',
  },
];

function readDatabase() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initDB = { ...defaultDB, usuarios: defaultUsers };
      fs.writeFileSync(DB_FILE, JSON.stringify(initDB, null, 2), 'utf-8');
      return initDB;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);

    // Ensure usuarios exists in persistent storage
    if (!parsed.usuarios || !Array.isArray(parsed.usuarios) || parsed.usuarios.length === 0) {
      parsed.usuarios = defaultUsers;
      writeDatabase(parsed);
    }
    return parsed;
  } catch (err) {
    console.error('Error reading database file:', err);
    return { ...defaultDB, usuarios: defaultUsers };
  }
}

function writeDatabase(data: any) {
  try {
    const updated = {
      ...data,
      lastUpdated: new Date().toISOString(),
      version: (data.version || 1) + 1,
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(updated, null, 2), 'utf-8');
    return updated;
  } catch (err) {
    console.error('Error writing database file:', err);
    throw err;
  }
}

// Connected SSE clients for live multi-device broadcast
const sseClients = new Set<express.Response>();

function broadcastDatabaseUpdate(data: any) {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

// REST Endpoints - Database
app.get('/api/db', (_req, res) => {
  const data = readDatabase();
  res.json({ ok: true, data });
});

app.post('/api/db', (req, res) => {
  try {
    const current = readDatabase();
    const merged = {
      ...current,
      ...req.body,
    };
    const saved = writeDatabase(merged);
    broadcastDatabaseUpdate(saved);
    res.json({ ok: true, data: saved });
  } catch (error: any) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// REST Endpoints - Authentication & User Management
app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ ok: false, error: 'Usuario y contraseña requeridos' });
    }

    const db = readDatabase();
    const cleanUser = String(username).trim().toLowerCase();
    const user = (db.usuarios || []).find(
      (u: any) => u.username.toLowerCase() === cleanUser
    );

    if (!user) {
      return res.status(401).json({ ok: false, error: 'Credenciales inválidas: Usuario no encontrado' });
    }

    if (!user.activo) {
      return res.status(403).json({ ok: false, error: 'Su usuario está inactivo. Contacte al administrador.' });
    }

    const inputHash = hashPassword(String(password));
    if (user.passwordHash !== inputHash) {
      return res.status(401).json({ ok: false, error: 'Credenciales inválidas: Contraseña incorrecta' });
    }

    // Register last access time
    user.ultimoAcceso = new Date().toISOString();
    writeDatabase(db);

    const token = Buffer.from(`${user.id}:${Date.now()}:${user.role}`).toString('base64');
    const safeUser = {
      id: user.id,
      nombre: user.nombre,
      username: user.username,
      role: user.role,
      activo: user.activo,
      ultimoAcceso: user.ultimoAcceso,
      creadoEn: user.creadoEn,
    };

    res.json({ ok: true, user: safeUser, token });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/auth/users', (_req, res) => {
  const db = readDatabase();
  const safeUsers = (db.usuarios || []).map((u: any) => ({
    id: u.id,
    nombre: u.nombre,
    username: u.username,
    role: u.role,
    activo: u.activo,
    ultimoAcceso: u.ultimoAcceso,
    creadoEn: u.creadoEn,
  }));
  res.json({ ok: true, users: safeUsers });
});

app.post('/api/auth/users', (req, res) => {
  try {
    const { nombre, username, password, role } = req.body;
    if (!nombre || !username || !password) {
      return res.status(400).json({ ok: false, error: 'Nombre, usuario y contraseña son requeridos' });
    }

    const cleanUser = String(username).trim().toLowerCase();
    const db = readDatabase();
    if (!db.usuarios) db.usuarios = [];

    const existing = db.usuarios.find((u: any) => u.username.toLowerCase() === cleanUser);
    if (existing) {
      return res.status(400).json({ ok: false, error: `El nombre de usuario "${username}" ya está registrado` });
    }

    const newUser = {
      id: `user-${Date.now()}`,
      nombre: String(nombre).trim(),
      username: cleanUser,
      role: role === 'admin' ? 'admin' : 'facturador',
      activo: true,
      passwordHash: hashPassword(String(password).trim()),
      creadoEn: new Date().toISOString(),
    };

    db.usuarios.push(newUser);
    writeDatabase(db);
    broadcastDatabaseUpdate(db);

    const safeUser = {
      id: newUser.id,
      nombre: newUser.nombre,
      username: newUser.username,
      role: newUser.role,
      activo: newUser.activo,
      creadoEn: newUser.creadoEn,
    };
    res.json({ ok: true, user: safeUser });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.put('/api/auth/users/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, role, activo, password } = req.body;
    const db = readDatabase();
    if (!db.usuarios) db.usuarios = [];

    const userIndex = db.usuarios.findIndex((u: any) => u.id === id);
    if (userIndex === -1) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }

    const targetUser = db.usuarios[userIndex];
    if (nombre !== undefined) targetUser.nombre = String(nombre).trim();
    if (role !== undefined) targetUser.role = role === 'admin' ? 'admin' : 'facturador';
    if (activo !== undefined) {
      if (!activo && targetUser.role === 'admin') {
        const activeAdmins = db.usuarios.filter((u: any) => u.role === 'admin' && u.activo && u.id !== id);
        if (activeAdmins.length === 0) {
          return res.status(400).json({ ok: false, error: 'No se puede desactivar al único administrador activo' });
        }
      }
      targetUser.activo = Boolean(activo);
    }
    if (password && String(password).trim().length > 0) {
      targetUser.passwordHash = hashPassword(String(password).trim());
    }

    db.usuarios[userIndex] = targetUser;
    writeDatabase(db);
    broadcastDatabaseUpdate(db);

    const safeUser = {
      id: targetUser.id,
      nombre: targetUser.nombre,
      username: targetUser.username,
      role: targetUser.role,
      activo: targetUser.activo,
      ultimoAcceso: targetUser.ultimoAcceso,
      creadoEn: targetUser.creadoEn,
    };
    res.json({ ok: true, user: safeUser });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/auth/users/:id', (req, res) => {
  try {
    const { id } = req.params;
    const db = readDatabase();
    if (!db.usuarios) db.usuarios = [];

    const target = db.usuarios.find((u: any) => u.id === id);
    if (!target) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }

    if (target.username === 'admin') {
      return res.status(400).json({ ok: false, error: 'No se puede eliminar la cuenta principal de administrador' });
    }

    db.usuarios = db.usuarios.filter((u: any) => u.id !== id);
    writeDatabase(db);
    broadcastDatabaseUpdate(db);

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// SSE live stream endpoint for instant multi-device synchronization
app.get('/api/db/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send current state immediately on connect
  const current = readDatabase();
  res.write(`data: ${JSON.stringify(current)}\n\n`);

  sseClients.add(res);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Dev vs Prod Vite Integration
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Delili Server running on http://0.0.0.0:${PORT} (Multi-device Sync Active)`);
  });
}

startServer();
