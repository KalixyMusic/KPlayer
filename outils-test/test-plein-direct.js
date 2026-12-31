// Vidéo lancée par un double-clic : plein écran direct ; boutons « réduire » et « fermer » ; bouton dossier (31/12/2026).
// Usage : npm run maquette (port 8790), puis : node outils-test/test-plein-direct.js [design...] ; ffmpeg est nécessaire (ou KP_FFMPEG=chemin).
const lancer = require('./faux-tauri.js');
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-direct-')), VID = path.join(TMP, 'essai.mp4'), MP3 = path.resolve(__dirname, '../app/demo/Silver-Medal.mp3'), SC = process.env.KP_CAPTURES;
execFileSync(process.env.KP_FFMPEG || 'ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=25', '-f', 'lavfi', '-i', 'anullsrc', '-t', '40', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', VID]);
let echecs = 0;
const SUITE = async (n, f, out) => { try { await f(); } catch (e) { echecs++; out.push('ÉCHEC  ' + n + ' : ' + String(e.message).split('\n')[0]); } };
const skins = process.argv.slice(2).length ? process.argv.slice(2) : ['lueur', 'creme', 'phosphore', 'glace', 'neon'];
const muet = () => { Object.defineProperty(HTMLMediaElement.prototype, 'muted', { get: () => true, set() {} }); const j = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { this.volume = 0; return j.call(this); }; };
const etat = (p) => p.evaluate(() => { const l = document.getElementById('lecteur'), e = document.getElementById('ecran'), v = document.getElementById('audio'), op = (i) => { const b = document.getElementById(i), r = b.getBoundingClientRect(); return [Math.round(innerWidth - r.right), Math.round(r.top), getComputedStyle(b).display, +getComputedStyle(b).opacity]; };
  return { grand: l.classList.contains('grand'), fen: l.classList.contains('fenetre'), mini: l.classList.contains('mini'), op: +getComputedStyle(l).opacity, tiroir: !e.hidden, tr: getComputedStyle(e).transform, joue: !v.paused, masque: document.documentElement.classList.contains('depart-video'), red: op('fen-reduire'), croix: op('fen-croix'), ap: window.__exe.appels.filter((a) => /plein|close/.test(a[0])).map(String), pos: window.__exe.positions, ret: localStorage.getItem('kplayer-retour') }; });
const ouvrir = (p, f) => p.evaluate((f) => window.__exeEcoute['kplayer-ouvrir']({ payload: f }), [].concat(f));
async function design(sk) {
  const out = [], verif = (n, ok, d) => { if (!ok) echecs++; out.push((ok ? 'OK     ' : 'ÉCHEC  ') + sk + ' : ' + n + (ok ? '' : '  → ' + JSON.stringify(d))); };
  const err = (n, e) => verif(n + ' sans erreur', !e.length, e);
  await Promise.all([
    SUITE(sk + ' suite 1', async () => {   // 1. lecteur éteint, lancé par une vidéo ; une session (musique) existe déjà
      const { b, p, errs } = await lancer(sk, { avant: `(([v,m])=>{(${muet})();window.__exeArgs=[v];localStorage.setItem('kplayer-session',JSON.stringify({chemins:[m],courant:m,pos:5,volume:1}));localStorage.setItem('kplayer-place','c3');
        window.__vu=0;const t=()=>{const l=document.getElementById('lecteur');if(l&&!l.classList.contains('grand')&&!document.body.classList.contains('prepa')&&+getComputedStyle(l).opacity>.05)window.__vu++;requestAnimationFrame(t)};requestAnimationFrame(t)})(${JSON.stringify([VID, MP3])})` });
      p.setDefaultTimeout(4000); await p.waitForTimeout(1500); const e = await etat(p), vu = await p.evaluate(() => window.__vu);
      verif('éteint + vidéo : plein écran, lecture', e.grand && !e.fen && e.joue && e.ap.includes('plein,true') && e.op === 1 && !e.masque, e);
      verif('éteint + vidéo : le lecteur ne passe jamais à l’écran', vu === 0, vu);
      await p.mouse.move(400, 300); await p.waitForTimeout(100); await p.mouse.move(420, 310); await p.waitForTimeout(500); const s = await etat(p);
      verif('les deux boutons sont là, bien espacés', s.red[3] > .9 && s.croix[3] > .9 && s.red[0] - s.croix[0] === 34 && s.red[1] === s.croix[1], s);
      if (SC) await p.screenshot({ path: `${SC}/${sk}-plein.png` });
      await p.hover('#fen-croix'); await p.waitForTimeout(900); const bu = await p.evaluate(() => { const x = document.getElementById('bulle'); return [x.hidden, x.textContent, document.getElementById('fen-croix').title, x.getBoundingClientRect().top - document.getElementById('fen-croix').getBoundingClientRect().bottom]; }); if (sk !== 'manette') verif('bulle de la croix, pas d’infobulle système', !bu[0] && /K-Player/.test(bu[1]) && !bu[2] && bu[3] >= 2, bu);
      if (SC) await p.screenshot({ path: `${SC}/${sk}-bulle.png` });
      await p.click('#fen-reduire'); await p.waitForTimeout(1300); await p.waitForFunction(() => getComputedStyle(document.getElementById('ecran')).transform === 'none'); const r = await etat(p);
      verif('réduire : retour au lecteur, tiroir sorti, la vidéo continue', !r.grand && r.tiroir && r.joue && r.op === 1 && r.tr === 'none' && !r.ap.includes('close') && r.ret === null, r);
      if (SC) await p.screenshot({ path: `${SC}/${sk}-reduit.png` });
      await p.evaluate(() => document.getElementById('e-agrandir').click()); await p.waitForTimeout(1000); await p.keyboard.press('Escape'); await p.waitForTimeout(900); const ec = await etat(p); verif('Échap : retour au lecteur', !ec.grand && ec.tiroir && !ec.ap.includes('close'), ec);
      await p.evaluate(() => document.getElementById('e-detacher').click()); await p.waitForTimeout(1200); const d = await etat(p); verif('fenêtre détachée : les deux boutons', d.fen && d.red[2] !== 'none' && d.croix[2] !== 'none', d);
      await p.evaluate(() => document.getElementById('fen-croix').click()); await p.waitForTimeout(700); const c = await etat(p); verif('croix : le lecteur se ferme', c.ap.includes('close') && !c.joue && c.ret !== null, c);
      err('démarrage', errs); await b.close();
    }, out),
    SUITE(sk + ' suite 2', async () => {   // 2. lecteur ouvert en musique
      const { b, p, errs } = await lancer(sk, { avant: `(${muet})()` });
      await ouvrir(p, MP3); await p.waitForTimeout(1500); const m = await etat(p); verif('double-clic musique : pas de plein écran', !m.grand && m.joue, m);
      await ouvrir(p, VID); await p.waitForTimeout(2200); const e = await etat(p); verif('ouvert + double-clic vidéo : plein écran', e.grand && e.joue && e.op === 1, e);
      await ouvrir(p, VID); await p.waitForTimeout(1800); const e2 = await etat(p); verif('autre vidéo en plein écran : on y reste', e2.grand && e2.joue && e2.ap.filter((x) => x === 'plein,false').length === 0, e2);
      await ouvrir(p, MP3); await p.waitForTimeout(2000); const n = await etat(p); verif('puis musique : retour au lecteur', !n.grand && n.joue, n);
      // dossier de la playlist : musiques et playlists, plusieurs à la fois ; une vidéo ajoutée puis lancée dans la liste passe par le tiroir
      await p.evaluate((v) => { window.__TAURI__.dialog.open = async (o) => { window.__dlg = o; return [v]; }; document.getElementById('pl-ouvrir').click(); }, VID); await p.waitForTimeout(800);
      const g = await p.evaluate(() => ({ o: window.__dlg, n: window.__kp.st.liste.length })); verif('bouton dossier : musiques + .m3u, ajoutés à la liste', g.n === 2 && g.o.multiple && ['mp3', 'm3u', 'flac'].every((x) => g.o.filters[0].extensions.includes(x)), g);
      await p.evaluate(() => window.__kp.charger(1, true)); await p.waitForTimeout(1500); const t = await etat(p); verif('vidéo lancée depuis le lecteur : tiroir du haut', !t.grand && t.tiroir && t.joue, t);
      await ouvrir(p, MP3); await p.waitForTimeout(1200); await p.evaluate(() => window.__mini.basculer()); await p.waitForTimeout(1200); await ouvrir(p, VID); await p.waitForTimeout(3000); const z = await etat(p); verif('en miniature + vidéo : plein écran', z.grand && !z.mini && z.op === 1, z);
      err('lecteur ouvert', errs); await b.close();
    }, out),
    SUITE(sk + ' suite 3', async () => {   // 3. fermé depuis la vidéo la dernière fois : le lecteur se rouvre à sa place
      const { b, p, errs } = await lancer(sk, { avant: `localStorage.setItem('kplayer-place','c3');localStorage.setItem('kplayer-retour','{"x":321,"y":123}')` });
      const e = await etat(p); verif('réouverture : la place du lecteur est retrouvée', e.pos.some((x) => x[1] === 321 && x[2] === 123) && e.ret === null, e.pos); err('réouverture', errs); await b.close();
    }, out),
  ]);
  console.log(out.join('\n'));
}
(async () => { for (let i = 0; i < skins.length; i += 2) await Promise.all(skins.slice(i, i + 2).map(design)); console.log(echecs ? echecs + ' ÉCHEC(S)' : 'TOUT EST BON'); process.exit(echecs ? 1 : 0); })().catch((e) => { console.error(e); process.exit(1); });
