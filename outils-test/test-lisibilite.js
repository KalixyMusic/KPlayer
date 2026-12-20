// Contrôle de lisibilité : tous les textes visibles, dans chaque état (tiroirs, écran, Spotify connecté avec une
// bibliothèque simulée, menu), comparés au fond réellement affiché derrière eux (mesuré sur une capture d'écran).
// Signale tout texte dont le contraste est sous le seuil (3 : minimum pour un texte court et gras).
// Usage : node outils-test/test-lisibilite.js captures [design|tous]
const path = require('path'), fs = require('fs');
const pw = require(process.env.KP_PLAYWRIGHT || 'playwright');
const URL = process.env.KP_URL || 'http://localhost:8790';
const SC = process.argv[2] || 'captures', CHOIX = process.argv[3] || 'tous', SEUIL = +(process.env.KP_SEUIL || 3);
const SKINS = CHOIX === 'tous' ? JSON.parse(fs.readFileSync(path.resolve(__dirname, '../app/skins/index.json'), 'utf8')).map((s) => s.id || s) : [CHOIX];
fs.mkdirSync(SC + '/lisibilite', { recursive: true });

// --- fausse API Spotify (aucune requête ne part) ---
const IMG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#8a6d5a"/><circle cx="32" cy="32" r="18" fill="#d9b48f"/></svg>';
const art = (n) => ({ id: 'a' + n, name: ['Artiste Un', 'Kalixy', 'Artiste Trois', 'Artiste Quatre'][n % 4], uri: 'spotify:artist:a' + n, type: 'artist' });
const piste = (i) => ({ type: 'track', id: 't' + i, uri: 'spotify:track:t' + i, name: ['Premier titre', 'Silver Medal', 'Un titre très long qui ne tient pas sur la ligne', 'Nuit'][i % 4], duration_ms: 180000 + i * 7000, artists: i % 3 ? [art(i)] : [art(i), art(i + 2)], album: { id: 'al' + i, name: 'Album ' + i, album_type: i % 2 ? 'single' : 'album', images: [{ url: 'https://i.scdn.co/image/x' + i }], release_date: '2026-01-01' } });
const PISTES = Array.from({ length: 16 }, (_, i) => piste(i));
const REP = (u) => {
  if (u.includes('/me/playlists')) return { items: Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, name: 'Playlist ' + i, images: [{ url: 'https://i.scdn.co/image/p' + i }], owner: { display_name: 'Moi' }, tracks: { total: 20 + i } })) };
  if (u.includes('/me/tracks') || u.includes('recently-played')) return { items: PISTES.map((t) => ({ track: t })) };
  if (u.includes('/contains')) return [false];
  if (u.includes('/search')) return { tracks: { items: PISTES.slice(0, 8) }, albums: { items: [] }, artists: { items: [] } };
  if (/\/me$/.test(u.split('?')[0])) return { country: 'FR', product: 'premium', display_name: 'Moi' };
  return {};
};
const SDK = 'window.Spotify={Player:function(){this.addListener=()=>{};this.connect=async()=>true;this.getCurrentState=async()=>null;this.setVolume=async()=>{};this.pause=async()=>{};this.resume=async()=>{};this.activateElement=async()=>{};}};setTimeout(()=>window.onSpotifyWebPlaybackSDKReady&&window.onSpotifyWebPlaybackSDKReady(),50);';

// luminance relative (WCAG)
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

(async () => {
  const b = await pw.chromium.launch({ channel: process.env.KP_CANAL || (process.platform === 'win32' ? 'msedge' : undefined), headless: true });
  let total = 0;
  for (const SKIN of SKINS) {
    const p = await b.newPage({ viewport: { width: 1500, height: 1150 } }), errs = [];
    p.on('pageerror', (e) => errs.push(String(e)));
    await p.route('https://api.spotify.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(REP(r.request().url())) }));
    await p.route('https://i.scdn.co/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: IMG }));
    await p.route('https://sdk.scdn.co/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: SDK }));
    await p.addInitScript(() => { if (!sessionStorage.getItem('kp-test')) { localStorage.clear(); sessionStorage.setItem('kp-test', 1); localStorage.setItem('kp-sp', JSON.stringify({ id: 'x', acces: 'jeton', refresh: 'r', fin: Date.now() + 3600e3, scope: 'streaming user-library-read' })); } });
    await p.goto(URL + '/?skin=' + SKIN); await p.waitForTimeout(2500);
    await p.evaluate(() => document.querySelectorAll('audio,video').forEach((x) => (x.muted = true)));
    const act = (a) => p.evaluate((a) => { const e = document.querySelector('#decor-skin [data-kp-action="' + a + '"]') || document.getElementById(a); if (e) e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!e; }, a);

    const controler = async (etat) => {
      // les textes visibles : leur boîte, leur couleur (opacité des parents comprise)
      const textes = await p.evaluate(() => {
        const out = [], vus = new Set();
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const n = w.currentNode, e = n.parentElement; if (!e || vus.has(e) || !n.textContent.trim()) continue;
          if (e.closest('script,style,title,#bulle,[data-kp-decor]')) continue;   // data-kp-decor : lettrage décoratif voulu par le design (logo…), pas une information
          const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 6 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
          let op = 1, x = e, cache = false;
          while (x && x !== document.documentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') { cache = true; break; } op *= +cs.opacity; x = x.parentElement; }
          if (cache || op < 0.05) continue;
          // le texte est-il vraiment au premier plan à cet endroit ?
          const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
          let coupe = false; for (let y = e.parentElement; y && y !== document.body; y = y.parentElement) { const o = getComputedStyle(y); if (o.overflow !== 'visible' || o.overflowY !== 'visible') { const q = y.getBoundingClientRect(); if (cx < q.left || cx > q.right || cy < q.top || cy > q.bottom) { coupe = true; break; } } }
          if (coupe) continue;   // caché par un parent qui coupe (liste qui défile, écran)
          const haut = document.elementFromPoint(cx, cy); if (!haut || !(haut === e || e.contains(haut) || haut.contains(e))) continue;
          const cs = getComputedStyle(e), peint = e instanceof SVGElement ? cs.fill : cs.color, c = (peint.match(/[\d.]+/g) || []).map(Number);   // texte SVG : sa couleur est le remplissage
          const col = peint.startsWith('rgb') ? c : null; if (!col) continue; if (e instanceof SVGElement) { op *= +cs.fillOpacity; }
          vus.add(e);
          out.push({ txt: n.textContent.trim().slice(0, 40), cls: (e.id ? '#' + e.id : '') + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ').slice(0, 2).join('.'), r: [r.left, r.top, r.width, r.height], col: col.slice(0, 3), a: (col[3] == null ? 1 : col[3]) * op, taille: parseFloat(cs.fontSize) });
        }
        return out;
      });
      // le fond réel : on cache les textes, on capture, on lit la couleur médiane sous chaque texte
      await p.addStyleTag({ content: '* { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; transition: none !important; animation-play-state: paused !important; } *::placeholder { color: transparent !important; } text, tspan, textPath { fill: transparent !important; stroke: transparent !important; }' }).then((h) => p.evaluate(() => document.head.lastElementChild.setAttribute('data-kp-test', '')));
      await p.waitForTimeout(400);
      const png = await p.screenshot(); if (process.env.KP_DEBUG) fs.writeFileSync(`${SC}/lisibilite/${SKIN}-${etat}-fond.png`, png);
      await p.evaluate(() => document.querySelectorAll('[data-kp-test]').forEach((e) => e.remove()));
      const { PNG } = (() => { try { return require('pngjs'); } catch (e) { return {}; } })();
      let lire = null;
      if (PNG) { const img = PNG.sync.read(png); lire = (x, y) => { const i = (img.width * Math.round(y) + Math.round(x)) << 2; return [img.data[i], img.data[i + 1], img.data[i + 2]]; }; }
      else { // sans pngjs : le navigateur décode la capture et ne renvoie que les points utiles (rapide)
        const pts = []; for (const t of textes) { const [x, y, w, h] = t.r; for (let i = 1; i < 6; i++) for (let j = 1; j < 4; j++) pts.push([Math.round(x + w * i / 6), Math.round(y + h * j / 4)]); }
        const val = await p.evaluate(async ([b64, pts]) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data, o = {};
          for (const [x, y] of pts) { if (x < 0 || y < 0 || x >= im.width || y >= im.height) continue; const k = (im.width * y + x) << 2; o[x + ',' + y] = [d[k], d[k + 1], d[k + 2]]; } return o; }, [png.toString('base64'), pts]);
        lire = (x, y) => val[Math.round(x) + ',' + Math.round(y)] || [0, 0, 0];
      }
      const pb = [];
      for (const t of textes) {
        const [x, y, w, h] = t.r, ech = [];
        for (let i = 1; i < 6; i++) for (let j = 1; j < 4; j++) { const px = x + w * i / 6, py = y + h * j / 4; if (px >= 0 && py >= 0 && px < 1500 && py < 1150) ech.push(lire(px, py)); }
        if (!ech.length) continue;
        ech.sort((a, b2) => lum(a) - lum(b2)); const fond = ech[ech.length >> 1];
        const vu = t.col.map((c, k) => c * t.a + fond[k] * (1 - t.a));
        const rq = ratio(vu, fond), seuil = t.taille >= 18 ? SEUIL : SEUIL + 0.5;
        if (rq < seuil) pb.push(`${rq.toFixed(1)}  « ${t.txt} »  ${t.cls}  (${Math.round(t.taille)} px)` + (process.env.KP_DEBUG ? `  r=${t.r.map(Math.round)} col=${t.col} a=${t.a.toFixed(2)} fond=${fond}` : ""));
      }
      total += pb.length;
      await p.screenshot({ path: `${SC}/lisibilite/${SKIN}-${etat}.png` });
      console.log(`${SKIN} / ${etat} : ${pb.length ? pb.length + ' texte(s) peu lisible(s)' : 'ok'}`); pb.slice(0, 12).forEach((l) => console.log('   ' + l));
    };

    await controler('repos');
    await act('oreille-g'); await act('oreille-d'); await p.waitForTimeout(1400); await controler('tiroirs');
    await act('b-ecran'); await p.waitForTimeout(1500); await controler('ecran');
    await act('b-sp-bas'); await p.waitForTimeout(3500); await controler('spotify-bas');   // le panneau passe de « connexion » à « connecté » en fondu : on attend la fin
    // la bibliothèque Spotify (connecté) : le logo Spotify l'ouvre dans le tiroir du haut
    await act('b-sp-bas'); await p.waitForTimeout(800);
    await p.evaluate(() => { const e = document.getElementById('logo-sp') || document.querySelector('#decor-skin [data-kp-action="b-sp-bas"]'); if (e) e.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await p.waitForTimeout(2500);
    for (const v of ['likes', 'pl']) { await p.evaluate((v) => { const x = document.querySelector('.sp-biblio .sp-onglets button[data-v="' + v + '"]'); if (x) x.click(); }, v); await p.waitForTimeout(1800); await controler('biblio-' + v); }
    if (await act('menu')) { await p.waitForTimeout(1500); await controler('menu'); }
    if (errs.length) console.log('   erreurs :', errs.join(' | '));
    await p.close();
  }
  console.log(total ? `\n${total} texte(s) à revoir (captures dans ${SC}/lisibilite/)` : '\nTout est lisible.');
  await b.close();
})();
