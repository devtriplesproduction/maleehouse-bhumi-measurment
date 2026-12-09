import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFileSync } from 'child_process';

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

// 4. Compute shellHash (Electron shell + dependencies) and write shell-manifest.json
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const shellHasher = crypto.createHash('sha256');
for (const rel of ['electron/main.js', 'electron/preload.js']) {
  const p = path.join(root, rel);
  if (fs.existsSync(p)) shellHasher.update(fs.readFileSync(p));
}
shellHasher.update(JSON.stringify({
  dependencies: pkg.dependencies || {},
  electron: pkg.devDependencies?.electron || '',
}));
const shellHash = shellHasher.digest('hex');

fs.writeFileSync(
  path.join(standaloneDir, 'shell-manifest.json'),
  JSON.stringify({ version: pkg.version, shellHash }, null, 2),
  'utf8'
);

// 5. Package app-core-<version>.zip (everything in .next/standalone except node_modules)
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const coreZipName = `app-core-${pkg.version}.zip`;
const coreZipPath = path.join(distDir, coreZipName);
if (fs.existsSync(coreZipPath)) fs.unlinkSync(coreZipPath);

const entriesToPack = fs
  .readdirSync(standaloneDir)
  .filter((name) => name !== 'node_modules');

execFileSync('tar', ['-a', '-cf', coreZipPath, ...entriesToPack], {
  cwd: standaloneDir,
  stdio: 'inherit',
});

const coreBuffer = fs.readFileSync(coreZipPath);
const coreSha256 = crypto.createHash('sha256').update(coreBuffer).digest('hex');

fs.writeFileSync(
  path.join(distDir, 'bundle-manifest.json'),
  JSON.stringify(
    {
      version: pkg.version,
      shellHash,
      coreZip: coreZipName,
      coreSha256,
      coreSize: coreBuffer.length,
    },
    null,
    2
  ),
  'utf8'
);

console.log(`Prepared .next/standalone and delta bundle ${coreZipName} (${(coreBuffer.length / (1024 * 1024)).toFixed(2)} MB).`);
