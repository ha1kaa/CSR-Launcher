const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const acFinder = require('./lib/ac-finder');
const manifest = require('./lib/manifest');
const integrity = require('./lib/integrity');
const downloader = require('./lib/downloader');
const extractor = require('./lib/extractor');
const launcher = require('./lib/launcher');
const config = require('./lib/config');

let win;

function createWindow() {
  win = new BrowserWindow({
    width: 900,
    height: 620,
    minWidth: 800,
    minHeight: 550,
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    frame: false,
    resizable: true,
    backgroundColor: '#0a0a0f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// Window controls
ipcMain.on('win:minimize', () => win?.minimize());
ipcMain.on('win:close', () => win?.close());

// AC detection
ipcMain.handle('ac:detect', async () => {
  const saved = config.get('acPath');
  if (saved && acFinder.validate(saved)) return { path: saved, source: 'saved' };
  const found = acFinder.detect();
  if (found) { config.set('acPath', found); return { path: found, source: 'auto' }; }
  return null;
});

ipcMain.handle('ac:browse', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: 'Seleccioná la carpeta de Assetto Corsa',
    properties: ['openDirectory']
  });
  if (result.canceled) return null;
  const dir = result.filePaths[0];
  if (!acFinder.validate(dir)) return { error: 'No se encontró acs.exe en esa carpeta' };
  config.set('acPath', dir);
  return { path: dir, source: 'manual' };
});

// Manifest
ipcMain.handle('manifest:fetch', async () => {
  try {
    const data = await manifest.fetch();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// Integrity check
ipcMain.handle('integrity:check', async (_e, { acPath, mods }) => {
  const results = [];
  for (const mod of mods) {
    const status = await integrity.checkMod(acPath, mod);
    results.push(status);
    win?.webContents.send('integrity:progress', { id: mod.id, ...status });
  }
  return results;
});

// Download + extract
ipcMain.handle('mods:update', async (_e, { acPath, modsToUpdate }) => {
  const tempDir = path.join(app.getPath('temp'), 'csr-launcher');
  for (let i = 0; i < modsToUpdate.length; i++) {
    const mod = modsToUpdate[i];
    win?.webContents.send('download:start', { id: mod.id, index: i, total: modsToUpdate.length });
    try {
      const filePath = await downloader.download(mod.downloadUrl, tempDir, (progress) => {
        win?.webContents.send('download:progress', { id: mod.id, ...progress });
      });
      win?.webContents.send('extract:start', { id: mod.id });
      const destPath = path.join(acPath, mod.path);
      await extractor.extract(filePath, destPath);
      win?.webContents.send('mod:done', { id: mod.id, success: true });
    } catch (e) {
      win?.webContents.send('mod:done', { id: mod.id, success: false, error: e.message });
      return { ok: false, failedMod: mod.id, error: e.message };
    }
  }
  config.set('lastManifestVersion', modsToUpdate[0]?.__manifestVersion);
  return { ok: true };
});

// Launch
ipcMain.handle('server:join', async (_e, { server, acPath }) => {
  return launcher.join(server, acPath);
});
