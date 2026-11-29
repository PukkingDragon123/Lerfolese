// Tiny bridge so the game can offer Quit / Fullscreen when it runs as the desktop app (window.desktop is undefined on the web).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  quit: () => ipcRenderer.send('desktop:quit'),
  fullscreen: (on) => ipcRenderer.send('desktop:fullscreen', on),
  isFullscreen: () => ipcRenderer.invoke('desktop:isFullscreen'),
});
