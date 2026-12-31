// « Faux Tauri » (banc d'essai avant compilation) : le vrai code de l'exe tourne dans Edge sans compiler. La fenêtre suit setSize, les zones envoyées à Rust sont relevées,
// les fichiers passent par asset.localhost comme dans l'appli. Usage : node exe.js <scratch> <skin> [état...]
let pw; try { pw = require('playwright'); } catch (e) { pw = require(process.env.KP_PLAYWRIGHT); }   // npm i -D playwright (ou KP_PLAYWRIGHT=chemin du module)
const { chromium } = pw;
const URL = process.env.KP_URL || 'http://localhost:8790';   // la maquette : npm run maquette
const fs = require('fs'), path = require('path');
const STUB = () => {
  const log = (window.__exe = { tailles: [], positions: [], zones: [], appels: [] });
  class S { constructor(w, h) { this.width = w; this.height = h; } } class P { constructor(x, y) { this.x = x; this.y = y; } }
  class PhysicalSize extends S {} class PhysicalPosition extends P {}   // comme Tauri : les lectures renvoient des objets « physiques »
  const fen = { pos: { x: 100, y: 60 },
    setSize: async (s) => { log.tailles.push([s.constructor.name, s.width, s.height]); window.__exeTaille && window.__exeTaille(s.constructor.name === 'PhysicalSize' ? s.width / devicePixelRatio : s.width, s.constructor.name === 'PhysicalSize' ? s.height / devicePixelRatio : s.height); },
    setPosition: async (p) => { log.positions.push([p.constructor.name, p.x, p.y]); fen.pos = { x: p.x, y: p.y }; },
    outerPosition: async () => new PhysicalPosition(fen.pos.x, fen.pos.y), innerSize: async () => new PhysicalSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio),
    setAlwaysOnTop: async (v) => log.appels.push(['premier', v]), minimize: async () => log.appels.push(['minimize']), close: async () => log.appels.push(['close']), setFocus: async () => {}, center: async () => {}, setFullscreen: async (v) => log.appels.push(['plein', v]), setMinSize: async () => {}, startDragging: async () => {} };
  window.__TAURI__ = {
    dpi: { LogicalSize: class LogicalSize extends S {}, PhysicalSize, LogicalPosition: class LogicalPosition extends P {}, PhysicalPosition },
    window: { getCurrentWindow: () => fen, currentMonitor: async () => ({ size: { width: 2560, height: 1440 }, position: { x: 0, y: 0 }, scaleFactor: 1 }) },
    webview: { getCurrentWebview: () => ({ onDragDropEvent: () => {} }) },
    event: { listen: async (n, fn) => { (window.__exeEcoute = window.__exeEcoute || {})[n] = fn; return () => {}; } },
    dialog: { open: async () => null, save: async () => null },
    core: {
      convertFileSrc: (p) => 'http://asset.localhost/' + encodeURIComponent(p),
      invoke: async (cmd, a) => { log.appels.push([cmd]);
        if (cmd === 'zones') { log.zones = a.z; return; }
        if (cmd === 'args_depart') return window.__exeArgs || [];
        if (cmd === 'curseur') return [0, 0];
        if (cmd === 'perso') return { racine: 'C:\\Users\\x\\Documents\\KPlayer2', pochette: null, skins: [], langues: [] };
        if (cmd === 'lister') return { dossier: null, playlist: null, pistes: (a.chemins || []).map((c) => ({ chemin: c, nom: c.split(/[\\/]/).pop(), taille: 1000, modif: 0, relatif: c.split(/[\\/]/).pop() })) };
        return null; } },
  };
};
module.exports = async function lancer(skin, opts = {}) {
  const b = await chromium.launch({ channel: process.env.KP_CANAL || (process.platform === 'win32' ? 'msedge' : undefined), headless: true }), errs = [];
  const ctx = await b.newContext({ viewport: { width: 1192, height: 926 } }), p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(String(e))); p.on('crash', () => console.log('!! CRASH page')); p.on('close', () => console.log('!! page fermée', JSON.stringify(errs))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text()); });
  await p.route('http://asset.localhost/**', async (r) => { const f = decodeURIComponent(r.request().url().slice('http://asset.localhost/'.length)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); await r.fulfill({ status: 200, path: f, headers: { 'access-control-allow-origin': '*' } }); });
  await p.exposeFunction('__exeTaille', async (w, h) => { await p.setViewportSize({ width: Math.max(200, Math.round(w)), height: Math.max(200, Math.round(h)) }); });
  await p.addInitScript(STUB);
  await p.addInitScript((sk) => { if (!sessionStorage.getItem('exe-ok')) { localStorage.clear(); sessionStorage.setItem('exe-ok', '1'); } if (sk) localStorage.setItem('kplayer-skin', sk); }, opts.skinCle ? skin : null);
  if (opts.avant) await p.addInitScript(opts.avant);   // fichiers du démarrage, session enregistrée…
  await p.goto(URL + '/?skin=' + skin); await p.waitForTimeout(2500);
  return { b, p, errs };
};
