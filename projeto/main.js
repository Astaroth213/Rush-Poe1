const { app, BrowserWindow, Menu, shell, ipcMain, net, dialog, globalShortcut, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const updater = require('./updater');

/* ---------- Configuração salva ---------- */
const CFG_FILE = () => path.join(app.getPath('userData'), 'config.json');
let cfg = {};
const loadCfg = () => { try { cfg = JSON.parse(fs.readFileSync(CFG_FILE(), 'utf8')); } catch { cfg = {}; } };
const saveCfg = () => { try { fs.writeFileSync(CFG_FILE(), JSON.stringify(cfg)); } catch {} };

let janela = null, overlay = null;
const enviar = (canal, dado) => { if (janela && !janela.isDestroyed()) janela.webContents.send(canal, dado); };

/* ---------- PoB por link ---------- */
const PERMITIDOS = ['pobb.in', 'pastebin.com', 'poe.ninja'];
ipcMain.handle('pob-get', async (_e, url) => {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !PERMITIDOS.includes(u.hostname.replace(/^www\./, ''))) throw new Error('link');
  const r = await net.fetch(u.toString());
  if (!r.ok) throw new Error('http ' + r.status);
  return await r.text();
});

/* ---------- Leitura do Client.txt (somente leitura) ---------- */
const CANDIDATOS = [
  'C:\\Program Files (x86)\\Grinding Gear Games\\Path of Exile\\logs\\Client.txt',
  'C:\\Program Files\\Grinding Gear Games\\Path of Exile\\logs\\Client.txt',
  'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Path of Exile\\logs\\Client.txt',
  'C:\\Program Files\\Steam\\steamapps\\common\\Path of Exile\\logs\\Client.txt',
  'D:\\SteamLibrary\\steamapps\\common\\Path of Exile\\logs\\Client.txt',
  'E:\\SteamLibrary\\steamapps\\common\\Path of Exile\\logs\\Client.txt',
  'D:\\Steam\\steamapps\\common\\Path of Exile\\logs\\Client.txt',
  'D:\\Path of Exile\\logs\\Client.txt',
  'C:\\Path of Exile\\logs\\Client.txt'
];
const RE_AREA = /\] : You have entered (.+?)\.\s*$/;
const RE_LEVEL = /\] : (.+?) \(([^)]+)\) (?:is now level|.*?n[ií]vel|.*?niveau|.*?Stufe|.*?nivel) (\d+)/i;
const RE_GEN = /Generating level (\d+) area "([^"]+)"/;

let logPath = '', pos = 0, resto = '', timer = null;
const status = () => ({ type: 'status', ok: !!logPath, path: logPath });

function lerTrecho(p, inicio, fim) {
  const fd = fs.openSync(p, 'r');
  try {
    const buf = Buffer.alloc(fim - inicio);
    fs.readSync(fd, buf, 0, buf.length, inicio);
    return buf.toString('utf8');
  } finally { fs.closeSync(fd); }
}

function processarLinha(l) {
  let m;
  if ((m = l.match(RE_GEN))) enviar('log', { type: 'gen', level: +m[1], id: m[2] });
  else if ((m = l.match(RE_AREA))) enviar('log', { type: 'area', name: m[1] });
  else if ((m = l.match(RE_LEVEL))) enviar('log', { type: 'level', char: m[1], cls: m[2], level: +m[3] });
}

function iniciarLog(p) {
  if (timer) clearInterval(timer);
  logPath = ''; pos = 0; resto = '';
  if (!p || !fs.existsSync(p)) { enviar('log', status()); return false; }
  logPath = p;
  const tam = fs.statSync(p).size;
  // Lê o final do arquivo para saber onde você está agora
  const ini = Math.max(0, tam - 512 * 1024);
  const linhas = lerTrecho(p, ini, tam).split(/\r?\n/);
  const init = { type: 'init' };
  for (const l of linhas) {
    let m;
    if ((m = l.match(RE_GEN))) { init.alvl = +m[1]; init.aid = m[2]; }
    else if ((m = l.match(RE_AREA))) init.area = m[1];
    else if ((m = l.match(RE_LEVEL))) { init.char = m[1]; init.level = +m[3]; }
  }
  pos = tam;
  enviar('log', status());
  enviar('log', init);
  timer = setInterval(() => {
    try {
      const t = fs.statSync(logPath).size;
      if (t < pos) { pos = 0; resto = ''; }
      if (t > pos) {
        const txt = resto + lerTrecho(logPath, pos, Math.min(t, pos + 4 * 1024 * 1024));
        pos = Math.min(t, pos + 4 * 1024 * 1024);
        const partes = txt.split(/\r?\n/);
        resto = partes.pop();
        partes.forEach(processarLinha);
      }
    } catch { /* arquivo ocupado; tenta de novo no próximo ciclo */ }
  }, 800);
  return true;
}

ipcMain.handle('log-status', () => status());
ipcMain.handle('pick-log', async () => {
  const r = await dialog.showOpenDialog(janela, {
    title: 'Escolha o Client.txt (pasta logs do Path of Exile)',
    properties: ['openFile'],
    filters: [{ name: 'Client.txt', extensions: ['txt'] }]
  });
  if (r.canceled || !r.filePaths[0]) return null;
  cfg.logPath = r.filePaths[0]; saveCfg();
  iniciarLog(cfg.logPath);
  return status();
});

/* ---------- Itens copiados no jogo (Ctrl+C): só observa a área de transferência ---------- */
let clipOn = false, lastClip = '';
setInterval(() => {
  if (!clipOn) return;
  let t = '';
  try { t = clipboard.readText(); } catch { return; }
  if (t === lastClip) return;
  lastClip = t;
  if (/^Item Class:/m.test(t) && /Rarity:/.test(t)) enviar('item', t);
}, 500);
ipcMain.handle('clip-get', () => clipOn);
ipcMain.handle('clip-set', (_e, on) => {
  clipOn = !!on; cfg.clip = clipOn; saveCfg();
  try { lastClip = clipboard.readText(); } catch {}
  return clipOn;
});

/* ---------- Dados atualizáveis e página instalável ---------- */
const DATA_FILE = () => path.join(app.getPath('userData'), 'dados.json');
const PAGE_FILE = () => path.join(app.getPath('userData'), 'pagina.html');
const BUNDLED = () => path.join(__dirname, 'Rush_PoE1.html');
const verOf = (txt) => { const m = String(txt).match(/<meta name="rush-version" content="([\d.]+)"/); return m ? m[1].split('.').map(Number) : [0]; };
const cmpVer = (a, b) => { for (let i = 0; i < 3; i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
function paginaAtual() {
  try {
    if (fs.existsSync(PAGE_FILE())) {
      const inst = fs.readFileSync(PAGE_FILE(), 'utf8'), orig = fs.readFileSync(BUNDLED(), 'utf8');
      if (cmpVer(verOf(inst), verOf(orig)) >= 0) return PAGE_FILE();
    }
  } catch {}
  return BUNDLED();
}
ipcMain.on('get-data-sync', (e) => { try { e.returnValue = fs.existsSync(DATA_FILE()) ? fs.readFileSync(DATA_FILE(), 'utf8') : null; } catch { e.returnValue = null; } });
ipcMain.handle('update-data', async () => {
  const get = async (u) => { const r = await net.fetch(u); if (!r.ok) throw new Error('http ' + r.status); return await r.text(); };
  const data = await updater.atualizar(get);
  fs.writeFileSync(DATA_FILE(), JSON.stringify(data));
  return { gems: data.gl.length, mods: data.craft.mods.length, bases: data.craft.bases.length };
});
ipcMain.handle('install-page', async () => {
  const r = await dialog.showOpenDialog(janela, { title: 'Escolha o arquivo de atualização (Rush_PoE1.html)', properties: ['openFile'], filters: [{ name: 'Página', extensions: ['html'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const txt = fs.readFileSync(r.filePaths[0], 'utf8');
  if (!/<title>Rush PoE 1<\/title>/.test(txt) || !/rush-version/.test(txt)) return { err: 'Esse arquivo não é uma atualização do Rush PoE 1.' };
  if (cmpVer(verOf(txt), verOf(fs.readFileSync(BUNDLED(), 'utf8'))) < 0) return { err: 'Esse arquivo é mais antigo que o programa instalado.' };
  fs.writeFileSync(PAGE_FILE(), txt);
  if (overlay && !overlay.isDestroyed()) overlay.loadFile(paginaAtual(), { hash: 'overlay' });
  return { ok: true };
});
/* ---------- Atualização automática pelo GitHub (Astaroth213/rush-poe1) ---------- */
const REPO_RAW = 'https://raw.githubusercontent.com/Astaroth213/rush-poe1/main/';
let ultimaVerificacao = null;
async function procurarAtualizacao(manual) {
  try {
    const r = await net.fetch(REPO_RAW + 'versao.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('http ' + r.status);
    const info = await r.json();
    const remota = String(info.version || '').split('.').map(Number);
    const atual = verOf(fs.readFileSync(paginaAtual(), 'utf8'));
    ultimaVerificacao = new Date().toISOString();
    if (cmpVer(remota, atual) <= 0) return { ok: true, atual: atual.join('.'), nova: false };
    const p = await net.fetch(REPO_RAW + 'Rush_PoE1.html?t=' + Date.now(), { cache: 'no-store' });
    if (!p.ok) throw new Error('http ' + p.status);
    const txt = await p.text();
    if (txt.length > 15 * 1024 * 1024 || !/<title>Rush PoE 1<\/title>/.test(txt) || cmpVer(verOf(txt), remota) !== 0) throw new Error('arquivo inválido');
    fs.writeFileSync(PAGE_FILE(), txt);
    const res = { ok: true, nova: true, version: info.version, notas: Array.isArray(info.notas) ? info.notas.slice(0, 12) : [], exe: info.exe_minimo || '' };
    enviar('page-updated', res);
    if (overlay && !overlay.isDestroyed()) overlay.loadFile(paginaAtual(), { hash: 'overlay' });
    return res;
  } catch (e) {
    if (manual) return { ok: false, erro: String(e.message || e) };
    return null;
  }
}
ipcMain.handle('check-update', () => procurarAtualizacao(true));

ipcMain.on('page-custom', (e) => { e.returnValue = paginaAtual() === PAGE_FILE(); });
ipcMain.handle('reset-page', () => { try { fs.unlinkSync(PAGE_FILE()); } catch {} if (overlay && !overlay.isDestroyed()) overlay.loadFile(paginaAtual(), { hash: 'overlay' }); return true; });

/* ---------- Overlay ---------- */
function alternarOverlay() {
  if (overlay && !overlay.isDestroyed()) { overlay.close(); return; }
  const b = cfg.ov || { width: 420, height: 310 };
  overlay = new BrowserWindow({
    ...b, minWidth: 300, minHeight: 170,
    frame: false, alwaysOnTop: true, skipTaskbar: true, resizable: true,
    backgroundColor: '#141110', title: 'Rush PoE 1 - Overlay',
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false }
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setOpacity(0.92);
  overlay.loadFile(paginaAtual(), { hash: 'overlay' });
  const guardar = () => { if (overlay && !overlay.isDestroyed()) { cfg.ov = overlay.getBounds(); saveCfg(); } };
  overlay.on('moved', guardar);
  overlay.on('resized', guardar);
  overlay.on('closed', () => { overlay = null; });
}
ipcMain.handle('toggle-overlay', () => alternarOverlay());
ipcMain.handle('cmd', (_e, c) => enviar('cmd', c));

/* ---------- Janela principal ---------- */
function criarJanela() {
  janela = new BrowserWindow({
    width: 1280, height: 860, minWidth: 420,
    title: 'Rush PoE 1', backgroundColor: '#141110',
    icon: path.join(__dirname, 'icon.ico'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false }
  });
  janela.loadFile(paginaAtual());
  janela.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  janela.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); shell.openExternal(url); } });
  janela.webContents.once('did-finish-load', () => { setTimeout(() => procurarAtualizacao(false), 3000); setInterval(() => procurarAtualizacao(false), 6 * 60 * 60 * 1000); });
  janela.webContents.on('did-finish-load', () => {
    const p = cfg.logPath && fs.existsSync(cfg.logPath) ? cfg.logPath : CANDIDATOS.find((c) => fs.existsSync(c));
    if (p && p !== cfg.logPath) { cfg.logPath = p; saveCfg(); }
    iniciarLog(p);
  });
  janela.on('closed', () => { janela = null; if (overlay && !overlay.isDestroyed()) overlay.close(); });
}

Menu.setApplicationMenu(null);
app.whenReady().then(() => {
  loadCfg();
  clipOn = !!cfg.clip;
  try { lastClip = clipboard.readText(); } catch {}
  criarJanela();
  // Atalhos: controlam só este programa, não enviam nada para o jogo
  globalShortcut.register('Control+Shift+Right', () => enviar('cmd', 'next'));
  globalShortcut.register('Control+Shift+Left', () => enviar('cmd', 'prev'));
  globalShortcut.register('Control+Shift+O', () => alternarOverlay());
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
