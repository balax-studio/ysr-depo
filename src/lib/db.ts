import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = process.env.DEPO_DB_PATH || path.join(DATA_DIR, 'depo.db');

declare global {
  // eslint-disable-next-line no-var
  var __depoDb: DatabaseSync | undefined;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS sites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT NOT NULL,
      stock REAL NOT NULL DEFAULT 0,
      min_stock REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('in', 'out', 'return')),
      site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
      material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
      quantity REAL NOT NULL CHECK (quantity > 0),
      staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
      site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
      ordered_by_staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      quantity REAL NOT NULL CHECK (quantity > 0),
      status TEXT NOT NULL CHECK (status IN ('Sipariş Verildi', 'Yolda', 'Teslim Alındı', 'İptal')) DEFAULT 'Sipariş Verildi',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedIfEmpty(db: DatabaseSync) {
  const row = db.prepare('SELECT COUNT(*) AS count FROM sites').get() as { count: number };
  if (row.count > 0) return;

  db.exec('BEGIN');
  try {
    const insertSite = db.prepare('INSERT INTO sites (name, location) VALUES (?, ?)');
    insertSite.run('Kadıköy Kentsel Dönüşüm Şantiyesi', 'Kadıköy / İstanbul');
    insertSite.run('Ataşehir Finans Merkezi Ek Blok', 'Ataşehir / İstanbul');
    insertSite.run('Başakşehir Lojistik Depo İnşaatı', 'Başakşehir / İstanbul');

    const insertStaff = db.prepare('INSERT INTO staff (name, role, phone) VALUES (?, ?, ?)');
    insertStaff.run('Ahmet Yılmaz', 'Depo Sorumlusu', '0532 111 22 33');
    insertStaff.run('Mehmet Kaya', 'Şantiye Şefi', '0533 222 33 44');
    insertStaff.run('Ayşe Demir', 'Satın Alma Uzmanı', '0535 333 44 55');
    insertStaff.run('Fatma Şahin', 'Saha Mühendisi', '0536 444 55 66');

    const insertMaterial = db.prepare(
      'INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)'
    );
    insertMaterial.run('Portland Çimento 50 kg', 'Torba', 420, 100);
    insertMaterial.run('Nervürlü İnşaat Demiri Ø12', 'Ton', 18.5, 5);
    insertMaterial.run('Bims Blok 20x20x40', 'Adet', 1250, 400);
    insertMaterial.run('Kaba Sıva Kumu', 'm³', 32, 15);
    insertMaterial.run('Su Yalıtım Membranı 3mm', 'Rulo', 14, 20); // Kritik stok

    const insertMovement = db.prepare(
      'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertMovement.run('in', null, 1, 500, 1, 'Ana tedarikçiden çimento girişi', '2026-04-01 09:15:00');
    insertMovement.run('out', 1, 1, 80, 2, 'Kadıköy şantiyesi temel betonu', '2026-04-02 11:30:00');
    insertMovement.run('in', null, 2, 25, 1, 'Demir sevkiyatı', '2026-04-02 14:00:00');
    insertMovement.run('out', 2, 2, 8.5, 4, 'Ataşehir kolon donatısı', '2026-04-03 10:20:00');
    insertMovement.run('return', 2, 2, 2, 4, 'Artan Ø12 demir iadesi', '2026-04-04 16:45:00');

    const insertOrder = db.prepare(
      'INSERT INTO orders (material_id, site_id, ordered_by_staff_id, quantity, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertOrder.run(5, 1, 3, 40, 'Sipariş Verildi', 'Kritik stok nedeniyle acil membran siparişi', '2026-04-05 08:30:00');
    insertOrder.run(3, 3, 3, 600, 'Yolda', 'Başakşehir duvar örme için', '2026-04-04 13:10:00');
    insertOrder.run(1, 2, 3, 200, 'Teslim Alındı', 'Haftalık çimento ikmali', '2026-04-01 10:00:00');

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__depoDb) {
    if (DB_PATH !== ':memory:') {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    seedIfEmpty(db);
    globalThis.__depoDb = db;
  }
  return globalThis.__depoDb;
}
