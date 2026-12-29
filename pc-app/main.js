// Nagold in Trümmern als Windows-Programm: ein Fenster, das die Spieldateien aus dem Ordner "spiel" zeigt
const { app, BrowserWindow, protocol, net, shell } = require('electron'), path = require('path'), { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, 'spiel');
app.commandLine.appendSwitch('force_high_performance_gpu'); // Laptops: starke Grafikkarte
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
app.whenReady().then(() => {
  protocol.handle('app', q => { const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(q.url).pathname))); if (!f.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); return net.fetch(pathToFileURL(f).href); });
  const w = new BrowserWindow({ width: 1600, height: 900, fullscreen: !process.env.NAGOLD_FENSTER, backgroundColor: '#000000', autoHideMenuBar: true, title: 'Nagold in Trümmern', webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  w.removeMenu();
  w.webContents.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; if (i.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } if (i.alt && i.key === 'F4') app.quit(); });
  const extern = u => { if (/^https:\/\//.test(u)) shell.openExternal(u); };
  w.webContents.setWindowOpenHandler(({ url }) => { extern(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('app://spiel/')) { e.preventDefault(); extern(u); } });
  w.webContents.on('dom-ready', () => w.webContents.executeJavaScript(`for (const [b, k] of [['#menu', 'play'], ['#pause', 'resume']]) { const r = document.getElementById(k)?.parentElement; if (!r) continue; const q = document.createElement('button'); q.type = 'button'; q.className = 'sec'; q.textContent = 'Spiel beenden'; q.onclick = () => window.close(); r.append(q); }`));
  w.loadURL('app://spiel/index.html');
});
app.on('window-all-closed', () => app.quit());
