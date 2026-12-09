import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import initSqlJs from 'sql.js';

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bhumi-local-check-'));
try {
  const schemaPath = path.join(process.cwd(), 'src', 'lib', 'local-db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(schemaSql);

  const res = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
  const tableNames = res[0].values.map((v) => v[0]);
  assert(tableNames.length >= 50, `Expected >=50 tables, got ${tableNames.length}`);
  assert(tableNames.includes('profiles'), 'Missing profiles table');
  assert(tableNames.includes('projects'), 'Missing projects table');
  assert(tableNames.includes('invoices'), 'Missing invoices table');
  assert(tableNames.includes('files'), 'Missing files table');

  // Verify SQLite file persistence to local folder
  const dbFile = path.join(tmpRoot, 'bhumimeasurement.sqlite');
  fs.writeFileSync(dbFile, Buffer.from(db.export()));
  assert(fs.existsSync(dbFile) && fs.statSync(dbFile).size > 0, 'SQLite file not persisted');

  console.log(`PASS: ${tableNames.length} SQLite tables verified and persisted to ${dbFile}`);
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
