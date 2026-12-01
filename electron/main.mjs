import { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } from 'electron';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRoot = path.resolve(__dirname, '..');

let mainWindow = null;
let serverHandle = null;

function loadExternalEnvFiles() {
  const candidates = [
    path.join(app.getPath('userData'), '.env'),
    path.join(path.dirname(process.execPath), '.env'),
    path.join(appRoot, '.env'),
  ];
  for (const envPath of candidates) {
    try {
      if (fs.existsSync(envPath)) {
        dotenv.config({ path: envPath, override: false });
      }
    } catch {
      // ignore optional .env load error
    }
  }
}

function resolveDistDir() {
  const unpackedDist = path.join(process.resourcesPath || '', 'app.asar.unpacked', 'dist');
  const localDist = path.join(appRoot, 'dist');
  if (fs.existsSync(path.join(unpackedDist, 'index.html'))) {
    return unpackedDist;
  }
  return localDist;
}

function resolveServerModulePath() {
  const unpackedServer = path.join(
    process.resourcesPath || '',
    'app.asar.unpacked',
    'dist-server',
    'server.mjs'
  );
  if (fs.existsSync(unpackedServer)) {
    return unpackedServer;
  }
  return path.join(appRoot, 'dist-server', 'server.mjs');
}

function resolveIconPath() {
  const candidates = [
    path.join(appRoot, 'electron-resources', 'icon.png'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'electron-resources', 'icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function setupPermissions() {
  const allowedPermissions = new Set([
    'media',
    'audioCapture',
    'pointerLock',
    'fullscreen',
    'clipboard-read',
    'clipboard-sanitized-write',
  ]);

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission));
  });

  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission);
  });
}

function createMainWindow(targetUrl) {
  const iconPath = resolveIconPath();
  const win = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    title: 'RPG con mis amigos',
    backgroundColor: '#0d1117',
    autoHideMenuBar: true,
    show: false,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url === 'about:blank' ||
      url.startsWith('https://accounts.google.com') ||
      url.includes('firebaseapp.com') ||
      url.includes('googleapis.com')
    ) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#0d1117',
        },
      };
    }
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  void win.loadURL(targetUrl);
  mainWindow = win;
  return win;
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

  ipcMain.handle('desktop:toggle-fullscreen', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return next;
  });

  ipcMain.handle('desktop:get-version', () => app.getVersion());

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    setupPermissions();
    loadExternalEnvFiles();

    const devUrl = process.env.ELECTRON_DEV_URL?.trim();
    if (devUrl) {
      createMainWindow(devUrl);
      return;
    }

    try {
      process.env.NODE_ENV = 'production';
      process.env.ELECTRON_EMBEDDED_SERVER = '1';
      const distDir = resolveDistDir();
      process.env.APP_DIST_DIR = distDir;

      const serverPath = resolveServerModulePath();
      const serverMod = await import(pathToFileURL(serverPath).href);
      serverHandle = await serverMod.startServer({
        port: Number(process.env.PORT || 3000),
        host: '0.0.0.0',
        distDir,
        fallbackRandomPort: true,
      });

      createMainWindow(`http://localhost:${serverHandle.port}`);
    } catch (err) {
      const message = err instanceof Error ? err.stack || err.message : String(err);
      dialog.showErrorBox('Error al iniciar RPG con mis amigos', message);
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && serverHandle) {
      createMainWindow(`http://localhost:${serverHandle.port}`);
    }
  });

  app.on('window-all-closed', async () => {
    if (serverHandle) {
      try {
        await serverHandle.close();
      } catch {
        // ignore shutdown errors
      }
      serverHandle = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
