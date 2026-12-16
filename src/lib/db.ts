import { DatabaseSync } from 'node:sqlite';
import { Pool, PoolClient } from 'pg';
import fs from 'node:fs';
import path from 'node:path';

export interface ExecResult {
  lastInsertRowid: number;
  changes: number;
}

export interface DbClient {
  queryAll<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  execute(sql: string, params?: unknown[]): Promise<ExecResult>;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = process.env.DEPO_DB_PATH || path.join(DATA_DIR, 'depo.db');
const IS_PG = Boolean(process.env.DATABASE_URL);

declare global {
  // eslint-disable-next-line no-var
  var __depoSqlite: DatabaseSync | undefined;
  // eslint-disable-next-line no-var
  var __depoPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __depoInitPromise: Promise<void> | undefined;
}

function toPgSql(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

function withReturningId(sql: string): string {
  const trimmed = sql.trim().replace(/;+$/, '');
  if (/^\s*INSERT\s+/i.test(trimmed) && !/\bRETURNING\b/i.test(trimmed)) {
    return `${trimmed} RETURNING id`;
  }
  return trimmed;
}

function getPgPool(): Pool {
  if (!globalThis.__depoPgPool) {
    globalThis.__depoPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalThis.__depoPgPool;
}

function getSqlite(): DatabaseSync {
  if (!globalThis.__depoSqlite) {
    if (DB_PATH !== ':memory:') {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    globalThis.__depoSqlite = db;
  }
  return globalThis.__depoSqlite;
}

function makePgClient(runner: Pool | PoolClient): DbClient {
  return {
    async queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await runner.query(toPgSql(sql), params);
      return res.rows as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      const res = await runner.query(toPgSql(sql), params);
      return (res.rows[0] as T | undefined) ?? undefined;
    },
    async execute(sql: string, params: unknown[] = []): Promise<ExecResult> {
      const pgSql = toPgSql(withReturningId(sql));
      const res = await runner.query(pgSql, params);
      const insertedId = res.rows[0]?.id != null ? Number(res.rows[0].id) : 0;
      return {
        lastInsertRowid: insertedId,
        changes: res.rowCount ?? 0,
      };
    },
  };
}

function makeSqliteClient(db: DatabaseSync): DbClient {
  return {
    async queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      return db.prepare(sql).all(...params) as unknown as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      return db.prepare(sql).get(...params) as unknown as T | undefined;
    },
    async execute(sql: string, params: unknown[] = []): Promise<ExecResult> {
      const info = db.prepare(sql).run(...params);
      return {
        lastInsertRowid: Number(info.lastInsertRowid ?? 0),
        changes: Number(info.changes ?? 0),
      };
    },
  };
}

async function seedIfEmpty(client: DbClient) {
  const row = await client.queryOne<{ count: number | string }>('SELECT COUNT(*) AS count FROM sites');
  if (Number(row?.count ?? 0) > 0) return;

  await client.execute('INSERT INTO sites (name, location) VALUES (?, ?)', [
    'Kadıköy Kentsel Dönüşüm Şantiyesi',
    'Kadıköy / İstanbul',
  ]);
  await client.execute('INSERT INTO sites (name, location) VALUES (?, ?)', [
    'Ataşehir Finans Merkezi Ek Blok',
    'Ataşehir / İstanbul',
  ]);
  await client.execute('INSERT INTO sites (name, location) VALUES (?, ?)', [
    'Başakşehir Lojistik Depo İnşaatı',
    'Başakşehir / İstanbul',
  ]);

  await client.execute('INSERT INTO staff (name, role, phone) VALUES (?, ?, ?)', [
    'Ahmet Yılmaz',
    'Depo Sorumlusu',
    '0532 111 22 33',
  ]);
  await client.execute('INSERT INTO staff (name, role, phone) VALUES (?, ?, ?)', [
    'Mehmet Kaya',
    'Şantiye Şefi',
    '0533 222 33 44',
  ]);
  await client.execute('INSERT INTO staff (name, role, phone) VALUES (?, ?, ?)', [
    'Ayşe Demir',
    'Satın Alma Uzmanı',
    '0535 333 44 55',
  ]);
  await client.execute('INSERT INTO staff (name, role, phone) VALUES (?, ?, ?)', [
    'Fatma Şahin',
    'Saha Mühendisi',
    '0536 444 55 66',
  ]);

  await client.execute('INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)', [
    'Portland Çimento 50 kg',
    'Torba',
    420,
    100,
  ]);
  await client.execute('INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)', [
    'Nervürlü İnşaat Demiri Ø12',
    'Ton',
    18.5,
    5,
  ]);
  await client.execute('INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)', [
    'Bims Blok 20x20x40',
    'Adet',
    1250,
    400,
  ]);
  await client.execute('INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)', [
    'Kaba Sıva Kumu',
    'm³',
    32,
    15,
  ]);
  await client.execute('INSERT INTO materials (name, unit, stock, min_stock) VALUES (?, ?, ?, ?)', [
    'Su Yalıtım Membranı 3mm',
    'Rulo',
    14,
    20,
  ]);

  await client.execute(
    'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['in', null, 1, 500, 1, 'Ana tedarikçiden çimento girişi', '2026-04-01 09:15:00']
  );
  await client.execute(
    'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['out', 1, 1, 80, 2, 'Kadıköy şantiyesi temel betonu', '2026-04-02 11:30:00']
  );
  await client.execute(
    'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['in', null, 2, 25, 1, 'Demir sevkiyatı', '2026-04-02 14:00:00']
  );
  await client.execute(
    'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['out', 2, 2, 8.5, 4, 'Ataşehir kolon donatısı', '2026-04-03 10:20:00']
  );
  await client.execute(
    'INSERT INTO movements (type, site_id, material_id, quantity, staff_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['return', 2, 2, 2, 4, 'Artan Ø12 demir iadesi', '2026-04-04 16:45:00']
  );

  await client.execute(
    'INSERT INTO orders (material_id, site_id, ordered_by_staff_id, quantity, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [5, 1, 3, 40, 'Sipariş Verildi', 'Kritik stok nedeniyle acil membran siparişi', '2026-04-05 08:30:00']
  );
  await client.execute(
    'INSERT INTO orders (material_id, site_id, ordered_by_staff_id, quantity, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [3, 3, 3, 600, 'Yolda', 'Başakşehir duvar örme için', '2026-04-04 13:10:00']
  );
  await client.execute(
    'INSERT INTO orders (material_id, site_id, ordered_by_staff_id, quantity, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [1, 2, 3, 200, 'Teslim Alındı', 'Haftalık çimento ikmali', '2026-04-01 10:00:00']
  );
}

async function ensureSchema(): Promise<void> {
  if (!globalThis.__depoInitPromise) {
    globalThis.__depoInitPromise = (async () => {
      if (IS_PG) {
        const pool = getPgPool();
        await pool.query(`
          CREATE TABLE IF NOT EXISTS sites (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            location TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS staff (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            role TEXT NOT NULL,
            phone TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS materials (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            unit TEXT NOT NULL,
            stock DOUBLE PRECISION NOT NULL DEFAULT 0,
            min_stock DOUBLE PRECISION NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS movements (
            id SERIAL PRIMARY KEY,
            type TEXT NOT NULL CHECK (type IN ('in', 'out', 'return')),
            site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
            material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
            quantity DOUBLE PRECISION NOT NULL CHECK (quantity > 0),
            staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
            note TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS orders (
            id SERIAL PRIMARY KEY,
            material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
            site_id INTEGER REFERENCES sites(id) ON DELETE SET NULL,
            ordered_by_staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
            quantity DOUBLE PRECISION NOT NULL CHECK (quantity > 0),
            status TEXT NOT NULL CHECK (status IN ('Sipariş Verildi', 'Yolda', 'Teslim Alındı', 'İptal')) DEFAULT 'Sipariş Verildi',
            note TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);
        await seedIfEmpty(makePgClient(pool));
      } else {
        const db = getSqlite();
        db.exec(`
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
        await seedIfEmpty(makeSqliteClient(db));
      }
    })();
  }
  await globalThis.__depoInitPromise;
}

export async function queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const client = IS_PG ? makePgClient(getPgPool()) : makeSqliteClient(getSqlite());
  return client.queryAll<T>(sql, params);
}

export async function queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  await ensureSchema();
  const client = IS_PG ? makePgClient(getPgPool()) : makeSqliteClient(getSqlite());
  return client.queryOne<T>(sql, params);
}

export async function execute(sql: string, params: unknown[] = []): Promise<ExecResult> {
  await ensureSchema();
  const client = IS_PG ? makePgClient(getPgPool()) : makeSqliteClient(getSqlite());
  return client.execute(sql, params);
}

export async function withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
  await ensureSchema();
  if (IS_PG) {
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn(makePgClient(client));
      if (result && typeof result === 'object' && 'error' in result) {
        await client.query('ROLLBACK');
      } else {
        await client.query('COMMIT');
      }
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else {
    const db = getSqlite();
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn(makeSqliteClient(db));
      if (result && typeof result === 'object' && 'error' in result) {
        db.exec('ROLLBACK');
      } else {
        db.exec('COMMIT');
      }
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}
