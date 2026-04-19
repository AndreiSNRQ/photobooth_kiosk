const { app, BrowserWindow, ipcMain, dialog, screen } = require('electron');
const path = require('path');
const Store = require('electron-store');

const store = new Store();

// ── Default config (editable via settings screen) ──────────────────────────
const DEFAULT_CONFIG = {
  apiBase:       'http://localhost:8000/api/v1',
  apiKey:        '',
  storageDriver: 'local',
  sessionExpiry: 24,
  defaultPrice:  100,
  totalShots:    4,
  countdownSecs: 10,
  retakeMultiplier: 2,   // retake limit = shots × 2
  template:      'classic-4',
  kioskMode:     true,
};

if (!store.get('config')) {
  store.set('config', DEFAULT_CONFIG);
}

let mainWindow;

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    fullscreen: store.get('config.kioskMode', true),
    kiosk:      store.get('config.kioskMode', true),
    frame:      false,
    resizable:  false,
    webPreferences: {
      preload:          path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration:  false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  // Dev tools shortcut (Ctrl+Shift+I) — remove in production
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.shift && input.key === 'I') {
      mainWindow.webContents.toggleDevTools();
    }
    // Escape exits kiosk mode for admin access
    if (input.key === 'Escape' && input.shift && input.control) {
      mainWindow.setKiosk(false);
      mainWindow.setFullScreen(false);
    }
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── IPC Handlers ────────────────────────────────────────────────────────────

// Config
ipcMain.handle('config:get', () => store.get('config'));
ipcMain.handle('config:set', (_, updates) => {
  store.set('config', { ...store.get('config'), ...updates });
  return store.get('config');
});

// Session state (in-memory per session)
let currentSession = null;
ipcMain.handle('session:get',   () => currentSession);
ipcMain.handle('session:set',   (_, s) => { currentSession = s; return s; });
ipcMain.handle('session:clear', () => { currentSession = null; });

// Navigate renderer
ipcMain.on('navigate', (_, screen) => {
  mainWindow.webContents.send('navigate', screen);
});

// Show error dialog
ipcMain.handle('dialog:error', (_, msg) => {
  dialog.showErrorBox('Error', msg);
});
