const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kiosk', {
  // Config
  getConfig:   ()       => ipcRenderer.invoke('config:get'),
  setConfig:   (data)   => ipcRenderer.invoke('config:set', data),

  // Session state
  getSession:  ()       => ipcRenderer.invoke('session:get'),
  setSession:  (s)      => ipcRenderer.invoke('session:set', s),
  clearSession:()       => ipcRenderer.invoke('session:clear'),

  // Navigation (main → renderer)
  onNavigate:  (cb)     => ipcRenderer.on('navigate', (_, screen) => cb(screen)),

  // Dialogs
  showError:   (msg)    => ipcRenderer.invoke('dialog:error', msg),
});
