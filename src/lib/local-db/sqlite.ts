import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { getDbFilePath } from './paths';

let sqlPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let dbInitPromise: Promise<Database> | null = null;
let loadedDbPath: string | null = null;

function resolveWasmPath(): string {
  const candidates = [
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.cwd(), '.next', 'standalone', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function resolveSchemaSql(): string {
  const candidates = [
    path.join(process.cwd(), 'src', 'lib', 'local-db', 'schema.sql'),
    path.join(__dirname, 'schema.sql'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return fs.readFileSync(c, 'utf8');
  }
  throw new Error('Local SQLite schema.sql not found');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function writeTableJson(db: Database, table: string, tablesDir: string): void {
  if (!/^[a-zA-Z0-9_]+$/.test(table)) return;
  const res = db.exec(`SELECT * FROM "${table}"`);
  const cols = res?.[0]?.columns ?? [];
  const values = res?.[0]?.values ?? [];
  const rows = values.map((row) => {
    const obj: Record<string, any> = {};
    cols.forEach((col, i) => {
      if (col !== 'password_hash') obj[col] = row[i];
    });
    return obj;
  });
  const nextJson = JSON.stringify(rows, null, 2);
  const filePath = path.join(tablesDir, `${table}.json`);
  if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8') === nextJson) {
    return;
  }
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, nextJson, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function persistDb(changedTables?: string | string[]): void {
  if (!dbInstance || !loadedDbPath) return;
  const data = dbInstance.export();
  const dir = path.dirname(loadedDbPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${loadedDbPath}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(data));
  fs.renameSync(tmpPath, loadedDbPath);

  const tablesDir = path.join(dir, 'tables');
  fs.mkdirSync(tablesDir, { recursive: true });
  const targets = changedTables
    ? (Array.isArray(changedTables) ? changedTables : [changedTables])
    : (dbInstance.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")?.[0]?.values ?? []).map((r) => String(r[0]));

  for (const table of targets) {
    writeTableJson(dbInstance, table, tablesDir);
  }
}

function ensureAllSchemaColumns(db: Database, schemaSql: string): void {
  const tableRe = /CREATE TABLE IF NOT EXISTS "([a-zA-Z0-9_]+)"\s*\(([\s\S]*?)\);/g;
  let m: RegExpExecArray | null;
  while ((m = tableRe.exec(schemaSql)) !== null) {
    const table = m[1];
    const info = db.exec(`PRAGMA table_info("${table}")`);
    const existing = new Set((info?.[0]?.values ?? []).map((row) => String(row[1])));
    for (const rawLine of m[2].split('\n')) {
      const line = rawLine.trim().replace(/,$/, '');
      const cm = line.match(/^"([a-zA-Z0-9_]+)"\s+([\s\S]+)$/);
      if (!cm) continue;
      const col = cm[1];
      if (existing.has(col)) continue;
      // SQLite forbids PRIMARY KEY and non-constant DEFAULTs like (datetime('now')) in ALTER TABLE ADD COLUMN
      const colDef = cm[2]
        .replace(/\s+PRIMARY\s+KEY/i, '')
        .replace(/\s+DEFAULT\s+\([^)]+\([^)]*\)\)/i, '');
      db.run(`ALTER TABLE "${table}" ADD COLUMN "${col}" ${colDef}`);
    }
  }
}

function seedDefaultAdminIfEmpty(db: Database): void {
  const res = db.exec('SELECT COUNT(*) FROM "profiles"');
  const count = Number(res?.[0]?.values?.[0]?.[0] ?? 0);
  if (count > 0) return;

  const adminId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword('Password@123');

  db.run(
    `INSERT INTO "profiles" (
      "id", "email", "role", "first_name", "last_name", "status", "is_active", "password_hash", "created_at", "updated_at"
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [adminId, 'admin@maleehousebhoomi.com', 'admin', 'Local', 'Admin', 'active', 1, passwordHash, now, now]
  );

  // Seed default company_settings if table exists and is empty
  const csRes = db.exec('SELECT COUNT(*) FROM "company_settings"');
  const csCount = Number(csRes?.[0]?.values?.[0]?.[0] ?? 0);
  if (csCount === 0) {
    db.run(
      `INSERT INTO "company_settings" ("id", "name", "created_at", "updated_at") VALUES (?, ?, ?, ?)`,
      [crypto.randomUUID(), 'MaleeHouse Bhumi Measurement', now, now]
    );
  }
}

export async function getDb(): Promise<Database> {
  const dbPath = getDbFilePath();
  if (dbInstance && loadedDbPath === dbPath) {
    return dbInstance;
  }

  if (dbInitPromise && loadedDbPath === dbPath) {
    return dbInitPromise;
  }

  loadedDbPath = dbPath;
  dbInitPromise = (async () => {
    if (!sqlPromise) {
      const wasmPath = resolveWasmPath();
      const wasmBinary = fs.readFileSync(wasmPath);
      sqlPromise = initSqlJs({ wasmBinary: wasmBinary.buffer.slice(wasmBinary.byteOffset, wasmBinary.byteOffset + wasmBinary.byteLength) });
    }
    const SQL = await sqlPromise;

    let db: Database;
    if (fs.existsSync(dbPath)) {
      const fileBuf = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuf);
    } else {
      db = new SQL.Database();
    }

    // Ensure all tables exist
    const schemaSql = resolveSchemaSql();
    db.run(schemaSql);
    ensureAllSchemaColumns(db, schemaSql);
    seedDefaultAdminIfEmpty(db);

    dbInstance = db;
    persistDb();
    return db;
  })();

  return dbInitPromise;
}

export function resetDbCache(): void {
  dbInstance = null;
  dbInitPromise = null;
  loadedDbPath = null;
}

export async function queryAll<T = Record<string, any>>(sql: string, params: any[] = []): Promise<T[]> {
  const db = await getDb();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export async function queryOne<T = Record<string, any>>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await queryAll<T>(sql, params);
  return rows[0] ?? null;
}

export async function executeSql(sql: string, params: any[] = []): Promise<void> {
  const db = await getDb();
  db.run(sql, params);
  persistDb();
}
