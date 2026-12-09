import fs from 'fs';
import path from 'path';

const root = process.cwd();
const standaloneDir = path.join(root, '.next', 'standalone');

if (!fs.existsSync(standaloneDir)) {
  console.error('Missing .next/standalone. Run "npm run build" first.');
  process.exit(1);
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

// 1. Copy .next/static -> .next/standalone/.next/static
copyDir(path.join(root, '.next', 'static'), path.join(standaloneDir, '.next', 'static'));

// 2. Copy public -> .next/standalone/public
copyDir(path.join(root, 'public'), path.join(standaloneDir, 'public'));

// 3. Copy schema.sql & sql-wasm.wasm
const schemaDestDir = path.join(standaloneDir, 'src', 'lib', 'local-db');
fs.mkdirSync(schemaDestDir, { recursive: true });
fs.copyFileSync(path.join(root, 'src', 'lib', 'local-db', 'schema.sql'), path.join(schemaDestDir, 'schema.sql'));

const wasmSrc = path.join(root, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const wasmDestDir = path.join(standaloneDir, 'node_modules', 'sql.js', 'dist');
if (fs.existsSync(wasmSrc)) {
  fs.mkdirSync(wasmDestDir, { recursive: true });
  fs.copyFileSync(wasmSrc, path.join(wasmDestDir, 'sql-wasm.wasm'));
}

console.log('Prepared .next/standalone for Electron packaging.');
