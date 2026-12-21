const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('csr', {
  // Window
  minimize: () => ipcRenderer.send('win:minimize'),
  close: () => ipcRenderer.send('win:close'),

  // AC
  detectAC: () => ipcRenderer.invoke('ac:detect'),
  browseAC: () => ipcRenderer.invoke('ac:browse'),

  // Manifest
  fetchManifest: () => ipcRenderer.invoke('manifest:fetch'),

  // Integrity
  checkIntegrity: (acPath, mods) => ipcRenderer.invoke('integrity:check', { acPath, mods }),

  // Download
  updateMods: (acPath, modsToUpdate) => ipcRenderer.invoke('mods:update', { acPath, modsToUpdate }),

  // Launch
  joinServer: (server, acPath) => ipcRenderer.invoke('server:join', { server, acPath }),

  // Events from main
  on: (channel, cb) => {
    const allowed = ['integrity:progress', 'download:start', 'download:progress', 'extract:start', 'mod:done'];
    if (allowed.includes(channel)) ipcRenderer.on(channel, (_e, data) => cb(data));
  }
});
