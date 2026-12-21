// Banc des correctifs du 20-21/12/2026 : vérifie, dans le vrai code de l'appli (faux Tauri), les bugs corrigés.
// Usage : npm run maquette (port 8790), puis : node outils-test/test-correctifs.js
// Variables : KP_URL, KP_CANAL (chrome / msedge), KP_PLAYWRIGHT (chemin du module playwright).
// Chaque ligne affiche OK ou ÉCHEC ; le code de sortie vaut 1 s'il y a un échec.
const lancer = require('./faux-tauri.js');
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(process.env.KP_PLAYWRIGHT); }
const URL = process.env.KP_URL || 'http://localhost:8790';
const RACINE = path.resolve(__dirname, '..'), DEMO = path.join(RACINE, 'app/demo/Silver-Medal.mp3');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-correctifs-'));
let echecs = 0;
const verif = (nom, ok, detail) => { if (!ok) echecs++; console.log((ok ? 'OK     ' : 'ÉCHEC  ') + nom + (detail !== undefined ? '  → ' + JSON.stringify(detail) : '')); };

// --- fichiers d'essai : tags ID3 v2.2 et v2.3 avec en-tête étendu (le son lui-même est illisible, exprès)
const syncsafe = (n) => [(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127];
function id3v22(titre, artiste) {
  const cadre = (id, txt) => { const d = Buffer.concat([Buffer.from([0]), Buffer.from(txt, 'latin1')]); return Buffer.concat([Buffer.from(id), Buffer.from([(d.length >> 16) & 255, (d.length >> 8) & 255, d.length & 255]), d]); };
  const corps = Buffer.concat([cadre('TT2', titre), cadre('TP1', artiste)]);
  return Buffer.concat([Buffer.from('ID3'), Buffer.from([2, 0, 0, ...syncsafe(corps.length)]), corps, Buffer.alloc(400, 0x55)]);
}
function id3v23Etendu(titre, artiste) {
  const cadre = (id, txt) => { const d = Buffer.concat([Buffer.from([0]), Buffer.from(txt, 'latin1')]); const t = Buffer.alloc(4); t.writeUInt32BE(d.length); return Buffer.concat([Buffer.from(id), t, Buffer.from([0, 0]), d]); };
  const etendu = Buffer.from([0, 0, 0, 6, 0, 0, 0, 0, 0, 0]);   // en-tête étendu v2.3 : taille 6 (sans compter ces 4 octets)
  const corps = Buffer.concat([etendu, cadre('TIT2', titre), cadre('TPE1', artiste)]);
  return Buffer.concat([Buffer.from('ID3'), Buffer.from([3, 0, 0x40, ...syncsafe(corps.length)]), corps, Buffer.alloc(400, 0x55)]);
}
const F22 = path.join(TMP, 'a-v22.mp3'), F23 = path.join(TMP, 'b-v23.mp3');
fs.writeFileSync(F22, id3v22('Titre v22', 'Artiste v22')); fs.writeFileSync(F23, id3v23Etendu('Titre v23', 'Artiste v23'));
let VIDEO = null; try { VIDEO = path.join(TMP, 'essai.mp4'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '6', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', VIDEO]); } catch (e) { VIDEO = null; }

(async () => {
  // ===== 1. lecteur : tags, fichiers ouverts ensemble, piste illisible, export =====
  {
    const { b, p, errs } = await lancer('lueur');
    await p.evaluate(() => document.querySelectorAll('audio,video').forEach((x) => (x.muted = true)));
    // trois « double-clics » qui arrivent presque en même temps (Windows : un processus par fichier)
    await p.evaluate(([a, c, d]) => { const f = window.__exeEcoute['kplayer-ouvrir']; f({ payload: [a] }); f({ payload: [c] }); f({ payload: [d] }); }, [F22, F23, DEMO]);
    await p.waitForTimeout(3000);
    const l = await p.evaluate(() => window.__kp.st.liste.map((m) => ({ t: m.titre, a: m.artiste, ill: m.illisible })));
    verif('3 fichiers ouverts ensemble : les 3 sont dans la liste', l.length === 3, l.map((x) => x.t));
    verif('tags ID3 v2.2 lus', l.some((x) => x.t === 'Titre v22' && x.a === 'Artiste v22'));
    verif('tags ID3 v2.3 avec en-tête étendu lus', l.some((x) => x.t === 'Titre v23' && x.a === 'Artiste v23'));
    // piste illisible chargée en pause : rien ne démarre tout seul
    const i22 = await p.evaluate(() => window.__kp.st.liste.findIndex((m) => m.titre === 'Titre v22'));
    await p.evaluate((i) => window.__kp.charger(i, false), i22); await p.waitForTimeout(1500);
    const r1 = await p.evaluate(() => ({ idx: window.__kp.st.idx, joue: !document.querySelector('#audio').paused }));
    verif('piste illisible chargée en pause : reste en pause, sur la même piste', r1.idx === i22 && !r1.joue, r1);
    // piste illisible lancée, plus rien de lisible après elle : sans « répéter », on s'arrête (comme en fin de liste)
    await p.evaluate((i) => { window.__kp.st.repete = 0; window.__kp.charger(i, true); }, i22); await p.waitForTimeout(2500);
    const r2 = await p.evaluate(() => ({ titre: (window.__kp.st.liste[window.__kp.st.idx] || {}).titre, joue: !document.querySelector('#audio').paused }));
    verif('piste illisible en fin de liste, sans « répéter » : arrêt', /v2[23]/.test(r2.titre || '') && !r2.joue, r2);
    // avec « répéter toute la playlist » : on repart au début, sur un morceau lisible
    await p.evaluate((i) => { window.__kp.st.repete = 1; window.__kp.charger(i, true); }, i22); await p.waitForTimeout(2500);
    const r3 = await p.evaluate(() => ({ titre: (window.__kp.st.liste[window.__kp.st.idx] || {}).titre }));
    verif('piste illisible avec « répéter » : on repart sur un morceau lisible', /silver/i.test(r3.titre || ''), r3);
    await p.evaluate(() => { window.__kp.st.repete = 0; document.querySelector('#audio').pause(); });
    // export : un titre Spotify n'écrit plus « undefined »
    await p.evaluate(() => {
      window.__kp.st.liste.push({ spotify: true, titre: 'Titre Spotify', artiste: 'X', abs: '', nom: 'x', duree: 100 }); window.__kp.rendreListe();
      const inv = window.__TAURI__.core.invoke; window.__TAURI__.core.invoke = async (c, a) => { if (c === 'enregistrer_playlist') { window.__m3u = a.texte; return true; } return inv(c, a); };
      document.getElementById('pl-export').click();
    });
    await p.waitForTimeout(800);
    const m3u = await p.evaluate(() => window.__m3u || '');
    verif('export .m3u : pas de « undefined », pas de titre Spotify', m3u.includes('#EXTM3U') && !m3u.includes('undefined') && !m3u.includes('Titre Spotify'), m3u.split('\n').filter((x) => !x.startsWith('#')));
    verif('erreurs JavaScript (partie 1)', errs.length === 0, errs);
    await b.close();
  }
  // ===== 2. menu sous-titres : ses boutons sont dans les zones cliquables =====
  if (VIDEO) {
    const { b, p, errs } = await lancer('lueur');
    await p.evaluate(([m, v]) => window.__exeEcoute['kplayer-ouvrir']({ payload: [m, v] }), [DEMO, VIDEO]);
    await p.waitForTimeout(2000); await p.evaluate(() => document.querySelectorAll('audio,video').forEach((x) => (x.muted = true)));
    await p.evaluate(() => window.__kp.charger(1, true)); await p.waitForTimeout(3000);
    await p.evaluate(() => document.querySelector('#b-alea').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const Z = window.__exe.zones || [], dans = (x, y) => Z.some(([a, b2, w, h]) => x >= a && y >= b2 && x <= a + w && y <= b2 + h);
      const m = [...document.querySelectorAll('.menu-cc')].find((x) => !x.hidden); if (!m) return null;
      return [...m.querySelectorAll('button, [role=menuitem]')].map((e) => { const q = e.getBoundingClientRect(); return dans(q.left + q.width / 2, q.top + q.height / 2); }); });
    verif('menu sous-titres ouvert, tous ses boutons cliquables', Array.isArray(r) && r.length > 0 && r.every(Boolean), r);
    verif('erreurs JavaScript (partie 2)', errs.length === 0, errs);
    await b.close();
  } else console.log('—      menu sous-titres : pas testé (ffmpeg absent pour fabriquer une vidéo)');
  // ===== 3. morceau de démo : gardé au lancement suivant, sauf s'il a été retiré =====
  {
    const { b, p, errs } = await lancer('lueur');
    const aDemo = () => p.evaluate(() => window.__kp.st.liste.some((m) => /silver/i.test(m.nom)));
    verif('1er lancement : démo dans la liste', await aDemo());
    await p.reload(); await p.waitForTimeout(3000);
    verif('2e lancement : démo toujours là', await aDemo());
    await p.evaluate(() => { const x = document.querySelector('#tiroir-pl .x, .pl-liste .x'); if (x) x.click(); }); await p.waitForTimeout(600);
    await p.reload(); await p.waitForTimeout(3000);
    verif('démo retirée : elle ne revient pas', !(await aDemo()));
    verif('erreurs JavaScript (partie 3)', errs.length === 0, errs);
    await b.close();
  }
  // ===== 4. Spotify : une coupure réseau ne déconnecte plus et garde le Client ID =====
  for (const cas of ['reseau', 'refus401']) {
    const b = await pw.chromium.launch({ channel: process.env.KP_CANAL || undefined, headless: true }), p = await (await b.newContext()).newPage();
    await p.route('https://api.spotify.com/**', (r) => (cas === 'reseau' ? r.abort('internetdisconnected') : r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":{"status":401,"message":"expired"}}' })));
    await p.route('https://accounts.spotify.com/**', (r) => (cas === 'reseau' ? r.abort() : r.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"invalid_grant"}' })));
    await p.route('https://sdk.scdn.co/**', (r) => r.abort());
    await p.addInitScript(() => { if (!sessionStorage.getItem('fait')) { sessionStorage.setItem('fait', '1'); localStorage.setItem('kp-sp', JSON.stringify({ id: 'MON-CLIENT-ID', acces: 'JETON', refresh: 'R', fin: Date.now() + 3600e3 })); } });
    await p.goto(URL); await p.waitForTimeout(3500);
    const s = await p.evaluate(() => JSON.parse(localStorage.getItem('kp-sp') || 'null'));
    if (cas === 'reseau') verif('Spotify, réseau coupé : connexion et Client ID gardés', !!(s && s.id && s.acces), s && { id: s.id, acces: !!s.acces });
    else verif('Spotify, jeton refusé : déconnecté mais Client ID gardé', !!(s && s.id === 'MON-CLIENT-ID' && !s.acces), s && { id: s.id, acces: !!s.acces });
    await b.close();
  }
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est bon.');
  process.exit(echecs ? 1 : 0);
})();
