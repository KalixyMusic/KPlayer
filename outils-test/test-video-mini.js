const lancer = require('./faux-tauri.js');
const fs = require('fs');
const SC = process.argv[2] || 'captures', SKIN = process.argv[3] || 'manette'; fs.mkdirSync(SC + '/zones', { recursive: true });
const VID = process.env.KP_VIDEO, MP3 = process.env.KP_MP3 || require('path').resolve(__dirname, '../app/demo/Silver-Medal.mp3');
(async () => {
  const { b, p, errs } = await lancer(SKIN);
  const etat = (nom) => p.evaluate((nom) => {
    const Z = window.__exe.zones || [], dans = (x, y) => Z.some(([a, b, w, h]) => x >= a && y >= b && x <= a + w && y <= b + h);
    const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; let n = e; while (n && n !== document.body) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; n = n.parentElement; } return true; };
    const nomE = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ')[0];
    const trous = []; document.querySelectorAll('[data-kp-action], button, input:not([type=file]), .btn, [role=button], .languette').forEach((e) => { if (!vis(e)) return; const r = e.getBoundingClientRect(), c = [r.left + r.width / 2, r.top + r.height / 2]; if (c[0] < 0 || c[1] < 0 || c[0] > innerWidth || c[1] > innerHeight) return; const t = document.elementFromPoint(c[0], c[1]); if (!t || !(e === t || e.contains(t) || t.contains(e))) return; if (!dans(c[0], c[1])) trous.push(nomE(e)); });
    const v = document.querySelector('#ecran video, video'); return { nom, fen: [innerWidth, innerHeight], classes: document.getElementById('lecteur').className, trous, video: v ? [v.videoWidth, Math.round(v.getBoundingClientRect().width), Math.round(v.getBoundingClientRect().height)] : null, tailles: window.__exe.tailles.slice(-2), appels: window.__exe.appels.filter((a) => a[0] !== 'zones' && a[0] !== 'curseur').slice(-3) };
  }, nom).then(async (r) => { console.log('==', JSON.stringify(r)); await p.screenshot({ path: SC + '/zones/exe2-' + SKIN + '-' + nom + '.png' }); });
  const act = (a) => p.evaluate((a) => { const e = document.querySelector('#decor-skin [data-kp-action="' + a + '"]') || document.getElementById(a); if (e) e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!e; }, a);
  const clic = (s) => p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, s);
  // 1. un MP3 puis une vidéo arrivent par le chemin natif (comme glissés sur le lecteur)
  await p.evaluate(([a]) => window.__kp && document.querySelector('#audio') && (document.querySelector('#audio').muted = true), [0]);
  await p.evaluate(async (c) => { const T = window.__TAURI__; }, 0);
  await p.evaluate((c) => window.dispatchEvent(new CustomEvent('x')), 0);
  await p.evaluate(async ([m, v]) => { const L = await window.__TAURI__.core.invoke('lister', { chemins: [m, v] }); }, [MP3, VID]);
  // on passe par la même porte que le double-clic (événement kplayer-ouvrir non simulable) : le bouton « Des fichiers » renvoie null, donc on appelle ajouterChemins via le glisser-déposer interne
  const okAjout = await p.evaluate(async ([m, v]) => { const f = window.__exeEcoute && window.__exeEcoute['kplayer-ouvrir']; if (!f) return false; f({ payload: [m, v].filter(Boolean) }); return true; }, [MP3, VID]);
  console.log('ajout natif', okAjout);
  await p.waitForTimeout(1500); await p.evaluate(() => { document.querySelectorAll('audio,video').forEach((x) => (x.muted = true)); });
  await etat('musique');
  await p.evaluate(() => window.__kp.charger(1, true)); await p.waitForTimeout(3000); await etat('video-tiroir');
  await clic('#e-agrandir') || await clic('#e-grand'); await p.waitForTimeout(2500); await etat('video-grand');
  await clic('#e-detacher-b'); await p.waitForTimeout(2500); await etat('video-detachee');
  await clic('#e-grand'); await p.waitForTimeout(2500); await etat('video-regrand');
  await p.keyboard.press('Escape'); await p.waitForTimeout(2000); await etat('video-echap');
  await p.evaluate(() => window.__kp.charger(0, true)); await p.waitForTimeout(2000);
  await act('b-reduire') || await clic('#b-reduire'); await p.waitForTimeout(2500); await etat('mini');
  await p.evaluate(() => window.__mini && window.__mini.basculer()); await p.waitForTimeout(2500); await etat('retour-mini');
  console.log('erreurs', JSON.stringify(errs)); await b.close();
})();
