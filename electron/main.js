const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const { fork } = require('child_process');

let mainWindow = null;
let serverProcess = null;

function logToFile(msg) {
  try {
    const logPath = path.join(app.getPath('userData'), 'app.log');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`, 'utf8');
  } catch {
    // ignore logging errors
  }
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

function getDefaultDataDir() {
  if (fs.existsSync('D:\\')) {
    return 'D:\\BhumiMeasurementData';
  }
  return path.join(app.getPath('documents'), 'BhumiMeasurementData');
}

function loadDataDir() {
  const cfgPath = getConfigPath();
  if (fs.existsSync(cfgPath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg.dataDir) return cfg.dataDir;
    } catch {
      // ignore corrupt config
    }
  }
  const def = getDefaultDataDir();
  saveDataDir(def);
  return def;
}

function saveDataDir(dataDir) {
  fs.mkdirSync(path.dirname(getConfigPath()), { recursive: true });
  fs.writeFileSync(getConfigPath(), JSON.stringify({ dataDir }, null, 2), 'utf8');
  fs.mkdirSync(path.join(dataDir, 'db'), { recursive: true });
  fs.mkdirSync(path.join(dataDir, 'files'), { recursive: true });
  fs.mkdirSync(path.join(dataDir, 'backups'), { recursive: true });
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on('error', () => {
          if (Date.now() - start > timeoutMs) {
            reject(new Error('Timed out waiting for local Next.js server'));
          } else {
            setTimeout(check, 250);
          }
        });
    };
    check();
  });
}

async function startNextServer(dataDir) {
  const isDev = !app.isPackaged;
  if (isDev && process.env.ELECTRON_DEV_URL) {
    return process.env.ELECTRON_DEV_URL;
  }

  const port = await findFreePort();
  const standaloneDir = isDev
    ? path.join(__dirname, '..', '.next', 'standalone')
    : path.join(process.resourcesPath, 'standalone');
  const serverEntry = path.join(standaloneDir, 'server.js');

  if (!fs.existsSync(serverEntry)) {
    throw new Error(`Next.js standalone server not found at ${serverEntry}. Run "npm run electron:prepare" first.`);
  }

  serverProcess = fork(serverEntry, [], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      LOCAL_DATA_DIR: dataDir,
    },
    stdio: 'pipe',
  });

  serverProcess.stdout?.on('data', (d) => {
    const line = d.toString().trim();
    console.log('[Next]', line);
    logToFile(`[Next] ${line}`);
  });
  serverProcess.stderr?.on('data', (d) => {
    const line = d.toString().trim();
    console.error('[Next ERR]', line);
    logToFile(`[Next ERR] ${line}`);
  });
  serverProcess.on('exit', (code, signal) => {
    logToFile(`[Next EXIT] code=${code} signal=${signal}`);
  });

  const url = `http://127.0.0.1:${port}`;
  await waitForServer(url);
  return url;
}

function buildMenu(dataDir) {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Data Folder in Explorer',
          click: () => shell.openPath(dataDir),
        },
        {
          label: 'Change Local Data Folder...',
          click: async () => {
            const res = await dialog.showOpenDialog(mainWindow, {
              title: 'Select Local Data Folder',
              defaultPath: dataDir,
              properties: ['openDirectory', 'createDirectory'],
            });
            if (!res.canceled && res.filePaths[0]) {
              saveDataDir(res.filePaths[0]);
              dialog.showMessageBoxSync(mainWindow, {
                type: 'info',
                title: 'Restart Required',
                message: `Data folder updated to:\n${res.filePaths[0]}\n\nThe app will now restart.`,
              });
              app.relaunch();
              app.exit(0);
            }
          },
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.disableDifferentialDownload = true;
  let lastStatus = { status: 'idle' };

  const sendStatus = (payload) => {
    lastStatus = payload;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('updater:status', payload);
    }
  };

  autoUpdater.on('checking-for-update', () => {
    sendStatus({ status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendStatus({
      status: 'available',
      version: info?.version,
      releaseDate: info?.releaseDate,
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    sendStatus({
      status: 'not-available',
      version: info?.version,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendStatus({
      status: 'downloading',
      progress: Math.round(progress?.percent || 0),
      bytesPerSecond: progress?.bytesPerSecond,
      transferred: progress?.transferred,
      total: progress?.total,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendStatus({
      status: 'downloaded',
      version: info?.version,
    });
  });

  autoUpdater.on('error', (err) => {
    sendStatus({
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
    });
  });

  ipcMain.handle('updater:get-version', () => app.getVersion());
  ipcMain.handle('updater:get-status', () => lastStatus);

  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      const msg = 'Software updates are only available in the installed desktop (.exe) app.';
      sendStatus({ status: 'error', error: msg });
      return { ok: false, error: msg };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return { ok: true, version: result?.updateInfo?.version };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      sendStatus({ status: 'error', error: msg });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle('updater:download', async () => {
    if (!app.isPackaged) {
      return { ok: false, error: 'Not packaged.' };
    }
    try {
      sendStatus({ status: 'downloading', progress: 0 });
      await autoUpdater.downloadUpdate();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      sendStatus({ status: 'error', error: msg });
      return { ok: false, error: msg };
    }
  });

  ipcMain.handle('updater:install', () => {
    if (serverProcess) {
      serverProcess.kill();
      serverProcess = null;
    }
    autoUpdater.quitAndInstall(false, true);
  });
}

async function createWindow() {
  const dataDir = loadDataDir();
  buildMenu(dataDir);

  const iconPath = path.join(__dirname, 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'MaleeHouse Bhumi Measurement — Local Desktop',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    logToFile(`[Renderer did-fail-load] code=${errorCode} desc=${errorDescription} url=${validatedURL}`);
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logToFile(`[Renderer gone] reason=${details?.reason} exitCode=${details?.exitCode}`);
  });

  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (level >= 2) {
      logToFile(`[Renderer console level=${level}] ${message} (${sourceId}:${line})`);
    }
  });

  await mainWindow.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent(
        '<!doctype html><html><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;font-family:Segoe UI,sans-serif;background:#0f172a;color:#e2e8f0;"><div style="text-align:center;"><h2 style="margin:0 0 8px;">MaleeHouse Bhumi Measurement</h2><p style="margin:0;opacity:0.75;">Starting local workspace...</p></div></body></html>'
      )
  );

  try {
    logToFile(`Starting Next server with dataDir=${dataDir}`);
    const url = await startNextServer(dataDir);
    logToFile(`Next server ready at ${url}`);
    await mainWindow.loadURL(url);
  } catch (err) {
    logToFile(`[Startup Error] ${err?.stack || err}`);
    dialog.showErrorBox('Startup Error', err.message || String(err));
  }

  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 3000);
    setInterval(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 30 * 60 * 1000);
  }
}

app.whenReady().then(() => {
  setupAutoUpdater();
  createWindow();
});

app.on('window-all-closed', () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
  if (process.platform !== 'darwin') app.quit();
});
