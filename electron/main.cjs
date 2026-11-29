// Lerfolese desktop shell (Windows / macOS / Linux). The game is a static ES-module site, so it is served from a
// privileged custom scheme (app://lerfolese/...) instead of file:// — fetch(), modules and localStorage all work.
const { app, BrowserWindow, protocol, net, ipcMain, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

let win = null;
function create() {
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540, backgroundColor: '#000000', title: 'Lerfolese',
    show: false, autoHideMenuBar: true, fullscreenable: true,
    icon: path.join(ROOT, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false },
  });
  win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => { win.show(); if (!process.argv.includes('--windowed')) win.setFullScreen(true); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12' && !app.isPackaged) win.webContents.toggleDevTools();
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://lerfolese/')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  const extra = process.argv.find((a) => a.startsWith('--query='));
  win.loadURL('app://lerfolese/index.html' + (extra ? '?' + extra.slice(8) : ''));
}

ipcMain.on('desktop:quit', () => app.quit());
ipcMain.on('desktop:fullscreen', (_e, on) => win && win.setFullScreen(on === undefined ? !win.isFullScreen() : !!on));
ipcMain.handle('desktop:isFullscreen', () => !!(win && win.isFullScreen()));

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  create();
});
app.on('window-all-closed', () => app.quit());
