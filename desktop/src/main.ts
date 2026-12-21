import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  app,
  BrowserWindow,
  Menu,
  dialog,
  session,
  shell,
  type MenuItemConstructorOptions,
} from 'electron';
import { startServer, type RunningServer } from '../../server/src/server';
import type { AppConfig } from '../../server/src/config';

let mainWindow: BrowserWindow | null = null;
let runningServer: RunningServer | null = null;
let shuttingDown = false;
let shutdownComplete = false;

// Use a human-readable application name so Electron stores local data under
// %APPDATA%\CropCare Insight instead of the npm workspace name.
app.setName('CropCare Insight');

// Explicit data directory override (portable installs, automated smoke tests).
// Must be applied before the single-instance lock resolves the userData path.
const dataDirOverride = process.env.CROPCARE_DESKTOP_DATA_DIR?.trim();
if (dataDirOverride) {
  const overrideDir = path.resolve(dataDirOverride);
  mkdirSync(overrideDir, { recursive: true });
  app.setPath('userData', overrideDir);
}

function desktopPort(): number {
  const raw = process.env.CROPCARE_DESKTOP_PORT?.trim();
  if (!raw) return 0;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
    throw new Error('CROPCARE_DESKTOP_PORT must be an integer between 0 and 65535.');
  }
  return parsed;
}

function loadOrCreateJwtSecret(baseDir: string): string {
  const secretFile = path.join(baseDir, 'jwt-secret');
  try {
    const existing = readFileSync(secretFile, 'utf8').trim();
    if (existing.length >= 32) return existing;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const secret = randomBytes(48).toString('base64url');
  mkdirSync(baseDir, { recursive: true });
  writeFileSync(secretFile, secret, { encoding: 'utf8', mode: 0o600 });
  return secret;
}

function resolveClientDist(): string {
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'client')]
    : [path.resolve(__dirname, '../../client/dist')];
  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, 'index.html'))) return candidate;
  }
  throw new Error(
    `The CropCare Insight web client build was not found (looked in ${candidates.join(', ')}). ` +
      'Build the client with "npm run build -w @cropcare/client" and try again.',
  );
}

async function startDesktopServer(): Promise<RunningServer> {
  const userData = app.getPath('userData');
  const overrides: Partial<AppConfig> = {
    nodeEnv: app.isPackaged ? 'production' : 'development',
    port: desktopPort(),
    // Keep the embedded API on the loopback interface so other devices on the
    // network cannot reach the local account/records database.
    host: '127.0.0.1',
    dataBackend: 'file',
    storageBackend: 'local',
    dataFile: path.join(userData, 'data', 'cropcare-data.json'),
    uploadDir: path.join(userData, 'uploads'),
    clientDist: resolveClientDist(),
    jwtSecret: loadOrCreateJwtSecret(userData),
    seedDemo: process.env.SEED_DEMO !== 'false',
  };
  return startServer(overrides);
}

function buildApplicationMenu(): void {
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [{ role: 'quit', label: 'Exit' }],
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
        { role: 'togglefullscreen' },
        ...(!app.isPackaged
          ? ([{ type: 'separator' }, { role: 'toggleDevTools' }] as MenuItemConstructorOptions[])
          : []),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function isSafeExternalUrl(target: string): boolean {
  try {
    const parsed = new URL(target);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function openExternal(target: string): void {
  if (isSafeExternalUrl(target)) void shell.openExternal(target);
}

async function createMainWindow(serverUrl: string): Promise<void> {
  const allowedOrigin = new URL(serverUrl).origin;
  const devIcon = path.resolve(__dirname, '../build/icon.png');
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 980,
    minHeight: 660,
    show: false,
    title: 'CropCare Insight',
    backgroundColor: '#f3f0e6',
    autoHideMenuBar: true,
    ...(!app.isPackaged && existsSync(devIcon) ? { icon: devIcon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
    },
  });
  mainWindow = window;

  // Only the embedded local server may load in the app window. External links
  // open in the user's browser instead of navigating the shell.
  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, target) => {
    let sameOrigin = false;
    try {
      sameOrigin = new URL(target).origin === allowedOrigin;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) {
      event.preventDefault();
      openExternal(target);
    }
  });
  window.webContents.on('will-attach-webview', (event) => event.preventDefault());
  window.webContents.on(
    'did-fail-load',
    (_event, errorCode, errorDescription, validatedUrl, isMainFrame) => {
      if (isMainFrame) {
        dialog.showErrorBox(
          'CropCare Insight could not load',
          `${errorDescription} (${errorCode})\n${validatedUrl}`,
        );
      }
    },
  );

  window.once('ready-to-show', () => window.show());
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });

  await window.loadURL(serverUrl);
}

async function shutdownServer(): Promise<void> {
  if (shutdownComplete) return;
  shutdownComplete = true;
  const server = runningServer;
  runningServer = null;
  if (server) await server.close();
}

function registerLifecycle(): void {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && runningServer) {
      void createMainWindow(runningServer.url).catch((error: unknown) => {
        dialog.showErrorBox(
          'CropCare Insight could not open a window',
          error instanceof Error ? error.message : String(error),
        );
      });
    }
  });

  app.on('before-quit', (event) => {
    if (shutdownComplete || !runningServer) return;
    event.preventDefault();
    if (shuttingDown) return;
    shuttingDown = true;
    void shutdownServer()
      .catch((error: unknown) => {
        // eslint-disable-next-line no-console
        console.error('Failed to close the local API cleanly:', error);
      })
      .finally(() => {
        app.quit();
      });
  });
}

async function main(): Promise<void> {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  registerLifecycle();
  await app.whenReady();

  // The app needs no device permissions (photos use the normal file picker).
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  session.defaultSession.setPermissionCheckHandler(() => false);

  buildApplicationMenu();
  runningServer = await startDesktopServer();
  await createMainWindow(runningServer.url);
}

main().catch(async (error: unknown) => {
  await shutdownServer().catch(() => undefined);
  dialog.showErrorBox(
    'CropCare Insight could not start',
    error instanceof Error ? error.message : String(error),
  );
  app.exit(1);
});
