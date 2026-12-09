import fs from 'fs';
import os from 'os';
import path from 'path';

let cachedRoot: string | null = null;

/**
 * Resolves the local Windows data folder root.
 * Priority:
 * 1. process.env.LOCAL_DATA_DIR (set by Electron or .env.local)
 * 2. <cwd>/.local-data-dir file (written when user picks a folder)
 * 3. <home>/BhumiMeasurementData
 */
export function getLocalDataRoot(): string {
  if (cachedRoot && process.env.LOCAL_DATA_DIR === undefined) {
    return cachedRoot;
  }

  let root = process.env.LOCAL_DATA_DIR?.trim();

  if (!root) {
    const pointerFile = path.join(process.cwd(), '.local-data-dir');
    if (fs.existsSync(pointerFile)) {
      const val = fs.readFileSync(pointerFile, 'utf8').trim();
      if (val) root = val;
    }
  }

  if (!root) {
    root = path.join(os.homedir(), 'BhumiMeasurementData');
  }

  cachedRoot = path.resolve(root);
  ensureLocalFolders(cachedRoot);
  return cachedRoot;
}

export function setLocalDataRoot(newRoot: string): string {
  const resolved = path.resolve(newRoot.trim());
  ensureLocalFolders(resolved);
  fs.writeFileSync(path.join(process.cwd(), '.local-data-dir'), resolved, 'utf8');
  cachedRoot = resolved;
  return resolved;
}

export function ensureLocalFolders(root: string): void {
  fs.mkdirSync(path.join(root, 'db'), { recursive: true });
  fs.mkdirSync(path.join(root, 'files'), { recursive: true });
  fs.mkdirSync(path.join(root, 'backups'), { recursive: true });
}

export function getDbFilePath(): string {
  return path.join(getLocalDataRoot(), 'db', 'bhumimeasurement.sqlite');
}

export function getFilesRootDir(): string {
  return path.join(getLocalDataRoot(), 'files');
}

export function getBackupsDir(): string {
  return path.join(getLocalDataRoot(), 'backups');
}
