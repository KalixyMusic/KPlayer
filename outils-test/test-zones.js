const lancer = require('./faux-tauri.js');
const fs = require('fs');
const SC = process.argv[2] || 'captures', SKIN = process.argv[3] || 'manette'; fs.mkdirSync(SC + '/zones', { recursive: true });
(async () => {
  const { b, p, errs } = await lancer(SKIN);
  const info = async (nom) => {
    const r = await p.evaluate(() => {
      const Z = window.__exe.zones || [], dans = (x, y) => Z.some(([a, b, w, h]) => x >= a && y >= b && x <= a + w && y <= b + h);
      const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; let n = e; while (n && n !== document.body) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; n = n.parentElement; } return true; };
      const nomE = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ')[0] + (e.dataset && e.dataset.kpAction ? '[' + e.dataset.kpAction + ']' : '');
      const trous = [], dehors = [];
      document.querySelectorAll('[data-kp-action], button, input:not([type=file]), .btn, [role=button], li, .mn-tv-k, .mn-img-b, .languette, a').forEach((e) => {
        if (!vis(e)) return; const r = e.getBoundingClientRect(), c = [r.left + r.width / 2, r.top + r.height / 2];
        if (c[0] < 0 || c[1] < 0 || c[0] > innerWidth || c[1] > innerHeight) { dehors.push(nomE(e) + ' @' + Math.round(c[0]) + ',' + Math.round(c[1])); return; }
        const t = document.elementFromPoint(c[0], c[1]); if (!t || !(e === t || e.contains(t) || t.contains(e))) return;
        if (!dans(c[0], c[1])) trous.push(nomE(e) + ' @' + Math.round(c[0]) + ',' + Math.round(c[1]));
      });
      const peints = {}; for (let y = 3; y < innerHeight; y += 10) for (let x = 3; x < innerWidth; x += 10) { const t = document.elementFromPoint(x, y); if (!t || t === document.documentElement || t === document.body || t.id === 'lecteur') continue; const cs = getComputedStyle(t); if (t.tagName === 'DIV' && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.backgroundImage === 'none' && !t.childElementCount && !t.textContent.trim()) continue; if (!dans(x, y)) { const k = nomE(t); peints[k] = (peints[k] || 0) + 1; } }
      // tout ce qui déborde de la fenêtre (serait coupé dans l'exe)
      const coupe = new Set(); document.querySelectorAll('#lecteur, #lecteur *, .tiroir, .tiroir *, #ecran, #ecran *').forEach((e) => { if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) { let n = e.parentElement, cache = false; while (n && n !== document.body) { const cs = getComputedStyle(n); if (/hidden|clip/.test(cs.overflow)) { const q = n.getBoundingClientRect(); if (q.right < r.left || q.left > r.right || q.bottom < r.top || q.top > r.bottom || (q.left >= -1 && q.top >= -1 && q.right <= innerWidth + 1 && q.bottom <= innerHeight + 1)) { cache = true; break; } } n = n.parentElement; } if (!cache) coupe.add(nomE(e)); } });
      return { fen: [innerWidth, innerHeight], trous, dehors, peints: Object.entries(peints).filter(([, n]) => n > 2), coupe: [...coupe].slice(0, 8) };
    });
    console.log('==', nom, JSON.stringify(r));
    await p.screenshot({ path: SC + '/zones/exe-' + SKIN + '-' + nom + '.png' });
  };
  const act = (a) => p.evaluate((a) => { const e = document.querySelector('#decor-skin [data-kp-action="' + a + '"]') || document.getElementById(a) || (a === 'b-sp-bas' ? document.getElementById('logo-sp') : null); if (e) e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return !!e; }, a);
  console.log('tailles demandées', JSON.stringify(await p.evaluate(() => window.__exe.tailles)));
  await p.evaluate(() => window.__TAURI__.core.invoke('noop'));
  await p.evaluate(async () => { const T = window.__TAURI__; });
  await p.evaluate(() => document.querySelector('#audio').muted = true);
  // un son et une vidéo par le chemin natif (comme un double-clic dans l'explorateur)
  await info('repos');
  await act('oreille-g'); await act('oreille-d'); await p.waitForTimeout(1300); await info('tiroirs');
  await act('b-ecran'); await p.waitForTimeout(1500); await info('tiroirs+ecran');
  await act('b-sp-bas'); await p.waitForTimeout(1500); await info('tout-ouvert');
  await p.evaluate(() => { localStorage.setItem('kplayer-zoom', 1.5); document.getElementById('lecteur').style.transform = 'scale(1.5)'; }); await p.waitForTimeout(800); await info('tout-ouvert-zoom150');
  await p.evaluate(() => { document.getElementById('lecteur').style.transform = ''; }); await act('b-sp-bas'); await p.waitForTimeout(1000);
  if (await act('menu')) { await p.waitForTimeout(1500); await info('menu'); await act('menu'); await p.waitForTimeout(1200); }
  console.log('erreurs', JSON.stringify(errs)); await b.close();
})();
