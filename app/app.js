/* KPlayer — maquette v0.1 (06/12/2026). Lecteur web de test ; l'appli Windows (Tauri) reprendra ce code. */
(function () {
  'use strict';
  const $ = (s) => KPR.q(s);
  const NS = 'http://www.w3.org/2000/svg';
  // (17/12/2026) Mode Dashboard Kalixy (page d'accueil, lecteur « Mixtape ») : ouvert dans un cadre avec ?dashboard, KPlayer ne lit pas
  // ses propres fichiers ; il pilote le lecteur du site (même son, même playlist que la barre du bas). Sans ?dashboard, rien ne change.
  const DASH = (() => { if (!new URLSearchParams(location.search).has('dashboard')) return null; try { return parent !== window && parent.kalixyLecteur || null; } catch (e) { return null; } })();
  window.__kpDash = DASH;
  // (18/12/2026) vidéo fabriquée par le Dashboard (?rendu=16x9) : la cassette « joue » et tout suit le temps de la vidéo (kpRenduA)
  const RENDU_DASH = !!DASH && (() => { try { return parent.document.body.classList.contains('rendu'); } catch (e) { return false; } })();
  window.__kpRendu = RENDU_DASH; // (lu par video.js : VU-mètres nourris par le MP3 décodé)
  if (DASH) document.body.classList.add('dashboard');
  const svg = $('#cassette'), audio = DASH ? parent.document.getElementById('audio') : $('#audio'), lecteur = $('#lecteur');
  const SKINS = ['creme'], NOMS = { creme: '01 · Crème' }, NOM_BRUT = { creme: 'Crème' }, ORDRES = { creme: 1 }; // complétés au démarrage par skins/ (et Documents\KPlayer2\skins dans l'appli)
  const st = { liste: [], idx: -1, alea: false, repete: 0, restant: false, muet: false, volume: 1, histo: [], premier: false, nomPl: 'MIXTAPE' };   // (18/12) Dashboard aussi : MIXTAPE, comme la maquette v2
  if (DASH) { st.volume = audio.volume; st.muet = audio.muted; }   // le volume du site, pas 100 %
  const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const fmt = (s) => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const voir = (el, oui) => el.toggleAttribute('hidden', !oui); // (les éléments SVG n'ont pas la propriété .hidden)
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- langues : le français est la langue du code ; les traductions sont dans langues/<code>.json ---------- */
  const LANGUES = { fr: { nom: 'Français', textes: {} } };
  let langue = localStorage.getItem('kplayer-langue') || 'fr';
  const t = (fr) => (LANGUES[langue] && LANGUES[langue].textes && LANGUES[langue].textes[fr]) || fr;
  const T = window.__TAURI__ || null; // présent seulement dans l'appli Windows
  if (T) document.body.classList.add('natif');
  const M = { g: 36, d: 36, h: 300, b: 296 }; let TIR = 300; const M_DEFAUT = { ...M }; // appli : marges autour de la cassette = ombre + place des tiroirs du haut (écran, 257 px) et du bas (Spotify, 254 px) ; largeur visible d'un tiroir

  /* ---------- dessin : lignes de l'étiquette + moyeux ---------- */
  const gl = $('#et-lignes');
  for (let y = 171; y <= 297; y += 9) { svgEl('line', { x1: 45, y1: y, x2: 162, y2: y }, gl); svgEl('line', { x1: 648, y1: y, x2: 765, y2: y }, gl); }
  function moyeu(g, cx, cy) {
    svgEl('circle', { class: 'm-anneau', cx, cy, r: 46 }, g);
    svgEl('circle', { class: 'm-gris', cx, cy, r: 40.5 }, g);
    for (let i = 0; i < 6; i++) svgEl('rect', { class: 'm-dent', x: cx - 5, y: cy - 40.5, width: 10, height: 10, transform: `rotate(${i * 60} ${cx} ${cy})` }, g);
    svgEl('circle', { class: 'm-centre', cx, cy, r: 24 }, g);
    svgEl('polygon', { class: 'm-centre', points: `${cx},${cy - 35.6} ${cx - 30.85},${cy + 17.8} ${cx + 30.85},${cy + 17.8}` }, g);
    [[0, -35.6], [-30.85, 17.8], [30.85, 17.8]].forEach(([dx, dy]) => svgEl('line', { class: 'm-rayon', x1: cx + dx, y1: cy + dy, x2: cx, y2: cy }, g));
  }
  /* Géométrie du skin (étape 3) : tout ce qui était écrit en dur se lit dans « dimensions » de skin.json, avec les valeurs de la mixtape par défaut.
     "dimensions": { "vue": [810, 514], "moyeux": [[234,234],[576,234]], "oreilles": { "g": 284, "d": 262 }, "tiroir": 300, "marges": { "g":36,"d":36,"h":300,"b":296 } }
     (vue = taille du dessin ; moyeux = centre des deux bobines ; oreilles = course des languettes ; tiroir et marges = place autour de la cassette). */
  const GEO_DEFAUT = { vue: [810, 514], moyeux: [[234, 234], [576, 234]], oreilles: { g: 284, d: 262 } };
  let GEO = GEO_DEFAUT;
  // zones des textes sur la cassette : l'artiste en grand (titre) et « n. titre » (artiste) ; un design peut les rétrécir ou les centrer : dimensions.texte = { titre: [x, largeur], artiste: [x, largeur], centre: true }
  const TXT_DEFAUT = { titre: [112, 640], artiste: [56, 400], centre: false }; let TXT = { titre: TXT_DEFAUT.titre.slice(), artiste: TXT_DEFAUT.artiste.slice(), centre: false };
  function zonesTexte(d) {
    const tx = (d && d.texte) || {}, ok2 = (a) => Array.isArray(a) && a.length === 2 && a.every((x) => isFinite(+x) && +x >= 0);
    TXT = { titre: ok2(tx.titre) ? tx.titre.map(Number) : TXT_DEFAUT.titre.slice(), artiste: ok2(tx.artiste) ? tx.artiste.map(Number) : TXT_DEFAUT.artiste.slice(), centre: !!tx.centre };
    [['titre', TXT.titre], ['artiste', TXT.artiste]].forEach(([n, [x, w]]) => {
      [document.querySelector('#clip-' + n + ' rect'), document.querySelector('#masque-' + n), document.querySelector('#masque-' + n + ' rect')].forEach((r) => { if (r) { r.setAttribute('x', x); r.setAttribute('width', w); } });
    });
  }
  function geometrie(meta) {
    const d = (meta && meta.dimensions) || {}, ok = (a, n) => Array.isArray(a) && a.length === n && a.every((x) => isFinite(+x));
    GEO = {
      vue: ok(d.vue, 2) ? d.vue.map(Number) : GEO_DEFAUT.vue,
      moyeux: Array.isArray(d.moyeux) && d.moyeux.length === 2 && d.moyeux.every((a) => ok(a, 2)) ? d.moyeux.map((a) => a.map(Number)) : GEO_DEFAUT.moyeux,
      oreilles: { g: isFinite(+(d.oreilles || {}).g) ? +d.oreilles.g : GEO_DEFAUT.oreilles.g, d: isFinite(+(d.oreilles || {}).d) ? +d.oreilles.d : GEO_DEFAUT.oreilles.d },
    };
    zonesTexte(d);
    const mg = d.marges || {}, nb = (v, def) => (isFinite(+v) && +v >= 0 && v !== null && v !== '' ? +v : def);   // place autour de la cassette (fenêtre Windows) ; tiroir = largeur visible d'un tiroir
    ['g', 'd', 'h', 'b'].forEach((k) => { M[k] = nb(mg[k], M_DEFAUT[k]); }); TIR = nb(d.tiroir, 300);
    if (DASH) requestAnimationFrame(ajusterDash);   // Dashboard : la taille suit la place des tiroirs de ce design
    const vb = GEO.vue.join(' ');
    if (svg.getAttribute('viewBox') !== '0 0 ' + vb) { svg.setAttribute('viewBox', '0 0 ' + vb); lecteur.style.aspectRatio = GEO.vue[0] + ' / ' + GEO.vue[1]; }
    ['#moyeu-g', '#moyeu-d'].forEach((s, i) => { const g = $(s); g.textContent = ''; moyeu(g, GEO.moyeux[i][0], GEO.moyeux[i][1]); });
    if (window.__fen && window.__fen.adapter) window.__kpAdapt = window.__fen.adapter();   // appli Windows : la fenêtre se réajuste à ces marges (gardé : au démarrage, on attend la bonne taille avant d'afficher)
  }
  geometrie(null);
  /* Décor et disposition d'un skin (étape 5) :
     skin.svg  = un dessin posé DERRIÈRE tout le reste (le skin cache ce qu'il ne veut pas avec display:none dans skin.css) ;
     "disposition" dans skin.json = pour chaque commande (rôle, #identifiant ou sélecteur) : { "x": 0, "y": 0, "echelle": 1, "rotation": 0, "cache": false }.
     x et y sont des décalages par rapport à la place d'origine, dans le repère de la cassette. */
  /* Rôle « rotation » : un élément du décor marqué data-kp="rotation" tourne pendant la lecture (data-kp-tour = secondes par tour, 3,6 par défaut ;
     le centre est celui de l'élément, ou data-kp-cx / data-kp-cy). Il prend de la vitesse au lancement et ralentit à l'arrêt, comme un plateau. */
  let tournants = [];
  function arreterRotations() { tournants.forEach((t) => { audio.removeEventListener('play', t.lance); audio.removeEventListener('pause', t.stop); audio.removeEventListener('ended', t.stop); if (window.gsap) { gsap.killTweensOf(t.tw); t.tw.kill(); gsap.set(t.el, { clearProps: 'transform' }); } }); tournants = []; }
  function lancerRotations(g) {
    if (!window.gsap || reduit) return;
    g.querySelectorAll('[data-kp="rotation"]').forEach((el) => {
      let cx = +el.dataset.kpCx, cy = +el.dataset.kpCy; if (!isFinite(cx) || !isFinite(cy)) { const b = el.getBBox(); cx = b.x + b.width / 2; cy = b.y + b.height / 2; }
      const tw = gsap.to(el, { rotation: 360, svgOrigin: cx + ' ' + cy, duration: +el.dataset.kpTour || 3.6, ease: 'none', repeat: -1, paused: true });
      const lance = () => { gsap.killTweensOf(tw, 'timeScale'); tw.play(); gsap.to(tw, { timeScale: 1, duration: 0.9, ease: 'power2.out', overwrite: true }); };
      const stop = () => { gsap.to(tw, { timeScale: 0, duration: 1.2, ease: 'power2.out', overwrite: true, onComplete: () => tw.pause() }); };
      audio.addEventListener('play', lance); audio.addEventListener('pause', stop); audio.addEventListener('ended', stop);
      tw.timeScale(0); tournants.push({ el, tw, lance, stop }); if (enLecture()) lance();
    });
  }
  /* Rôle « action » : un élément de skin.svg marqué data-kp-action="<commande>" devient un bouton qui déclenche cette commande
     (b-lecture, b-suiv, b-prec, b-alea, b-repete, b-muet, b-temps, b-tag, b-pl, b-langue, b-premier, b-ecran, b-sp-bas, oreille-g, oreille-d, v-ajout, v-skin-suiv…).
     Il copie l'état « actif » / « ouvert » de la vraie commande (allumé, tiroir ouvert). data-aide = le texte de l'étiquette au survol. */
  let miroirs = [];
  function brancherActions(g) {
    g.querySelectorAll('[data-kp-action]').forEach((el) => {
      const id = el.dataset.kpAction; el.classList.add('btn'); el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
      const cible = () => document.getElementById({ 'oreille-g': 'b-tag', 'oreille-d': 'b-pl' }[id] || id);   // l'état d'une flèche = celui du bouton du tiroir qu'elle commande
      const lancer = () => { bulle.hidden = true; clearTimeout(attBulle); if (actions[id]) actions[id](el); else if (cible()) cible().dispatchEvent(new MouseEvent('click', { bubbles: true })); setTimeout(sync, 30); };
      const sync = () => { const c = cible(); if (c) { el.classList.toggle('actif', c.classList.contains('actif') || c.classList.contains('ouvert')); } };
      el.addEventListener('click', (e) => { e.stopPropagation(); lancer(); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lancer(); } });
      audio.addEventListener('play', sync); audio.addEventListener('pause', sync);
      const obs = new MutationObserver(sync); { const c = cible(); if (c) obs.observe(c, { attributes: true, attributeFilter: ['class'] }); } sync();   // la flèche suit l'état du tiroir même s'il s'ouvre autrement (lecture d'une vidéo, menu…)
      miroirs.push(() => { audio.removeEventListener('play', sync); audio.removeEventListener('pause', sync); obs.disconnect(); });
    });
  }
  function poserDecor(x) {
    miroirs.forEach((f) => f()); miroirs = [];
    arreterRotations();
    const ancien = document.getElementById('decor-skin'); if (ancien) ancien.remove();
    if (!x.decor) return;
    const doc = new DOMParser().parseFromString(x.decor, 'image/svg+xml'), racine = doc.documentElement;
    if (!racine || racine.nodeName === 'parsererror' || doc.querySelector('parsererror')) { console.warn('skin.svg illisible'); return; }
    racine.querySelectorAll('script, foreignObject').forEach((n) => n.remove());   // un dessin, jamais de code
    const g = document.createElementNS(NS, 'g'); g.id = 'decor-skin';
    [...racine.childNodes].forEach((n) => g.appendChild(document.importNode(n, true)));
    svg.insertBefore(g, svg.firstChild); lancerRotations(g); brancherActions(g);
  }
  let placees = [];
  function disposer(meta) {
    placees.forEach(([el, avant, cache]) => { if (avant == null) el.removeAttribute('transform'); else el.setAttribute('transform', avant); if (cache) { el.style.display = ''; el.style.visibility = ''; } });
    placees = [];
    const d = meta && meta.disposition; if (!d || typeof d !== 'object') return;
    Object.entries(d).forEach(([cle, v]) => {
      const el = /^[#.\[]/.test(cle) ? (cle[0] === '#' ? $(cle) : svg.querySelector(cle)) : (svg.querySelector('[data-kp="' + cle.replace(/"/g, '') + '"]') || document.getElementById(cle));   // un rôle, sinon un identifiant sans « # »
      if (!el || !v || typeof v !== 'object') return;
      placees.push([el, el.getAttribute('transform'), !!v.cache]);
      if (v.cache === 'invisible') { el.style.visibility = 'hidden'; return; }   // caché mais toujours là (sa place et ses clics servent encore : tiroirs, languettes)
      if (v.cache) { el.style.display = 'none'; return; }
      if (Array.isArray(v.vers) && Array.isArray(v.origine)) {   // placer le point « origine » (repère d'origine de l'élément) en « vers », avec échelle et rotation
        const s2 = isFinite(+v.echelle) && +v.echelle > 0 ? +v.echelle : 1, avant2 = el.getAttribute('transform');
        el.setAttribute('transform', (avant2 ? avant2 + ' ' : '') + `translate(${+v.vers[0]} ${+v.vers[1]}) rotate(${+v.rotation || 0}) scale(${s2}) translate(${-v.origine[0]} ${-v.origine[1]})`); return;
      }
      const dx = +v.x || 0, dy = +v.y || 0, s = isFinite(+v.echelle) && +v.echelle > 0 ? +v.echelle : 1, r = +v.rotation || 0;
      let b = { x: 0, y: 0, width: 0, height: 0 }; try { b = el.getBBox(); } catch (e) { /* élément non dessiné */ }
      const cx = b.x + b.width / 2, cy = b.y + b.height / 2, avant = el.getAttribute('transform');
      el.setAttribute('transform', (avant ? avant + ' ' : '') + `translate(${dx} ${dy}) translate(${cx} ${cy}) rotate(${r}) scale(${s}) translate(${-cx} ${-cy})`);
    });
  }
  const bandeG = [...$('#bande-g').children], bandeD = [...$('#bande-d').children];
  function bandes(p) { // auto-reverse : face A, la bande va de gauche à droite ; face B, l'inverse
    const B = st.idx >= 0 && st.idx % 2 === 1, pg = B ? 1 - p : p;
    const rg = lerp(160, 85, pg), rd = lerp(85, 160, pg);
    bandeG.forEach((c, i) => c.setAttribute('r', Math.max(0, rg - i * 20)));
    bandeD.forEach((c, i) => c.setAttribute('r', Math.max(0, rd - i * 20)));
    $('#face-txt').textContent = B ? 'B' : 'A';
  }

  /* ---------- rotation des moyeux ---------- */
  let angle = 0, vitesse = 0, cible = 0, tPrec = performance.now(), avance = 0;
  function boucle(t) {
    if (RENDU_DASH) return requestAnimationFrame(boucle); // (vidéo : kpRenduA fait tourner les moyeux)
    const dt = Math.min(64, t - tPrec) / 1000; tPrec = t;
    const voulu = avance > 0 ? 9 : (cible);
    vitesse += (voulu - vitesse) * Math.min(1, dt * 6);
    if (avance > 0) avance -= dt;
    const sens = st.idx % 2 === 1 ? -1 : 1; // face A : sens des aiguilles d'une montre
    angle += sens * vitesse * 60 * dt;
    if (!reduit || avance > 0) { $('#moyeu-g').style.transform = `rotate(${angle}deg)`; $('#moyeu-d').style.transform = `rotate(${angle}deg)`; }
    if (audio.duration) majTemps();
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
  if (RENDU_DASH) {
    let base = 0;
    if (window.gsap) { gsap.ticker.remove(gsap.updateRoot); base = gsap.ticker.time + 1; }
    window.kpRenduA = (t) => { // appelé par le Dashboard avant chaque image de la vidéo (le son du site est déjà placé à t)
      window.__kpT = t;
      const sens = st.idx % 2 === 1 ? -1 : 1; angle = sens * 60 * t;
      $('#moyeu-g').style.transform = `rotate(${angle}deg)`; $('#moyeu-d').style.transform = `rotate(${angle}deg)`;
      if (audio.duration) majTemps();
      if (window.gsap) gsap.updateRoot(base + t);
    };
  }
  const enLecture = () => RENDU_DASH || (!audio.paused && !audio.ended);
  function majEtatLecture() {
    cible = enLecture() ? 1 : 0;
    $('#ico-lecture').setAttribute('d', enLecture() ? 'M397 439h6v22h-6zM409 439h6v22h-6z' : 'M399 439l17 11-17 11z');
    $('#b-lecture').setAttribute('aria-label', t(enLecture() ? 'Pause' : 'Lecture'));
    $('#b-lecture').classList.toggle('actif', enLecture());
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = enLecture() ? 'playing' : 'paused';
  }

  /* ---------- temps, progression, volume ---------- */
  function ecrireTemps(txt) { const t = $('#temps'); if (t.textContent !== txt) t.textContent = txt; }
  function majTemps() {
    const d = audio.duration || 0, c = audio.currentTime || 0, p = d ? c / d : 0;
    ecrireTemps(st.restant ? '-' + fmt(d - c) : fmt(c));
    placer(prog, p);
    bandes(p);
  }
  /* Curseur générique : la piste est lue SUR l'élément (la ligne « fond »), dans n'importe quelle direction (horizontale,
     verticale, oblique). Un bouton rond tournant s'obtient avec data-kp-type="rotatif" sur la zone
     (data-kp-min / data-kp-max en degrés depuis le haut, sens horaire ; centre = data-kp-cx / data-kp-cy, sinon le milieu de la zone). */
  function pointSvg(ev, el) { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform((el || svg).getScreenCTM().inverse()); }   // dans le repère de l'élément : une piste déplacée par un skin reste juste
  function curseur(zone, fond, plein, bouton) {
    const n = (el, a) => +el.getAttribute(a);
    const rotatif = () => zone.dataset.kpType === 'rotatif';
    const centre = () => { if (zone.dataset.kpCx) return [+zone.dataset.kpCx, +zone.dataset.kpCy]; const b = zone.getBBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const bornes = () => [+(zone.dataset.kpMin || -135), +(zone.dataset.kpMax || 135)];
    return {
      zone,
      lire(ev) {
        const P = pointSvg(ev, fond);
        if (rotatif()) { const [amin, amax] = bornes(), [cx, cy] = centre(); let a = Math.atan2(P.x - cx, -(P.y - cy)) * 180 / Math.PI; if (a < amin - 20 && a < 0) a += 360; return Math.min(1, Math.max(0, (a - amin) / (amax - amin))); }
        const ax = n(fond, 'x1'), ay = n(fond, 'y1'), dx = n(fond, 'x2') - ax, dy = n(fond, 'y2') - ay;
        return Math.min(1, Math.max(0, ((P.x - ax) * dx + (P.y - ay) * dy) / (dx * dx + dy * dy || 1)));
      },
      poser(p) {
        if (rotatif()) { const [amin, amax] = bornes(), [cx, cy] = centre(); bouton.setAttribute('transform', 'rotate(' + lerp(amin, amax, p) + ' ' + cx + ' ' + cy + ')'); return; }
        const x = lerp(n(fond, 'x1'), n(fond, 'x2'), p), y = lerp(n(fond, 'y1'), n(fond, 'y2'), p);
        if (plein) { plein.setAttribute('x2', x); plein.setAttribute('y2', y); }
        bouton.setAttribute('cx', x); bouton.setAttribute('cy', y);
      },
    };
  }
  const placer = (c, p) => c.poser(p);
  function glisser(c, fn) {
    c.zone.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return; c.zone.setPointerCapture(e.pointerId);
      const f = (ev) => fn(c.lire(ev)); f(e);
      const up = () => { c.zone.removeEventListener('pointermove', f); c.zone.removeEventListener('pointerup', up); };
      c.zone.addEventListener('pointermove', f); c.zone.addEventListener('pointerup', up);
    });
  }
  const prog = curseur($('#progres'), $('.prog-fond'), $('#prog-plein'), $('#prog-curseur'));
  glisser(prog, (p) => { if (audio.duration) audio.currentTime = p * audio.duration; majTemps(); });
  function majVolume() {
    const v = st.muet ? 0 : st.volume;
    if (DASH) DASH.volume(st.volume, st.muet); else { audio.volume = st.volume; audio.muted = st.muet; }
    placer(vol, v);
    voir($('#hp-barre'), st.muet); $('#hp-onde').style.opacity = st.muet ? 0 : 1;
    $('#b-muet').setAttribute('aria-label', t(st.muet ? 'Remettre le son' : 'Couper le son'));
  }
  const vol = curseur($('#volume'), $('.vol-fond'), $('#vol-plein'), $('#vol-curseur'));
  glisser(vol, (p) => { st.volume = p; st.muet = p === 0 ? st.muet : false; majVolume(); });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); st.volume = Math.min(1, Math.max(0, st.volume - Math.sign(e.deltaY) * 0.05)); st.muet = false; majVolume(); aide(Math.round(st.volume * 100) + ' %', e.clientX, e.clientY, 700); }, { passive: false });
  majVolume();

  /* ---------- lecture ---------- */
  function refusee(e) { // le navigateur interdit de lancer un son avant tout clic dans la page (le dépôt d'un fichier n'en est pas un) : on le dit au lieu de rester muet
    if (e && e.name === 'NotAllowedError') aide('Le navigateur attend un premier clic : appuie sur lecture', null, null, 3600);
  }
  let chargements = 0;   // numéro du dernier chargement (surveillance Mac ci-dessous)
  function charger(i, jouer = true) {
    if (i < 0 || i >= st.liste.length) return;
    const ancien = st.idx; st.idx = i; const m = st.liste[i];
    if (DASH) { if (jouer) DASH.jouer(m.slug); if (ancien !== i && ancien >= 0) avance = 0.45; afficher(); rendreListe(); majTags(); return; }
    audio.src = m.url; audio.currentTime = 0; st.voulaitJouer = jouer;
    if (jouer) audio.play().catch(refusee);
    // Mac : le moteur web ne lit pas certains formats (MKV) et ne signale aucune erreur : la lecture reste noire à 0:00. Sans rien de lu au bout de 6 s, on fait comme pour une erreur (message, morceau marqué illisible, suivant)
    if (T && /Mac/i.test(navigator.platform)) { const jeton = ++chargements; setTimeout(() => { if (jeton === chargements && st.liste[st.idx] === m && audio.readyState === 0) { audio.pause(); audio.dispatchEvent(new Event('error')); } }, 6000); }
    if (ancien !== i && ancien >= 0) avance = 0.45; // petit effet d'avance rapide, silencieux
    afficher(); rendreListe(); majTags(); media();
  }
  function afficher() {
    const m = st.liste[st.idx];
    // l'artiste en grand sur l'étiquette ; le numéro et le titre en bas à gauche (sans artiste connu, le titre garde la grande place)
    titre(m ? (m.artiste || t('Artiste inconnu')) : t('Glisse un son ici'), null, m && m.spotify ? m.artistes : null);   // l'artiste en grand, même inconnu ; le numéro et le titre en bas
    artiste(m ? (DASH ? m.titre : (st.idx + 1) + '. ' + m.titre) : '');   // (18/12) Dashboard : le titre seul, sans numéro
    $('#pl-nom').textContent = st.nomPl;
    majTemps();
    if (window.__sp && window.__sp.majCoeurs) window.__sp.majCoeurs();
  }
  let tweenTitre = null;
  function titre(txt, num, artistes) { // titre trop long : il défile vers la gauche, s'efface sur le bord, et revient par la droite (fondu aux deux bords)
    const t = $('#titre'), g = t.parentNode;
    if (tweenTitre) tweenTitre.kill(); tweenTitre = null;
    g.removeAttribute('mask'); g.querySelectorAll('.titre-bis').forEach((n) => n.remove());
    const [TX, TW] = TXT.titre; t.removeAttribute('transform'); t.setAttribute('x', TX + TW / 2); t.setAttribute('text-anchor', 'middle'); t.style.fontSize = '34px';
    t.textContent = ''; if (num) svgEl('tspan', { class: 'num' }, t).textContent = num + '. '; if (artistes && artistes.some((x) => x.id)) artistes.forEach((x, i) => { if (i) t.appendChild(document.createTextNode(', ')); const s = svgEl('tspan', x.id ? { class: 'sp-art-svg', 'data-i': i } : {}, t); s.textContent = x.name; });   // Spotify : chaque artiste est un lien à lui
    else t.appendChild(document.createTextNode(txt));   // le numéro reste collé au titre
    let w = t.getComputedTextLength();
    if (w > TW - 40) { t.style.fontSize = '30px'; w = t.getComputedTextLength(); }
    if (w <= TW - 40) return;
    const G = TX + 44;                                             // le texte long part de là (repère de l'utilisateur)
    t.setAttribute('text-anchor', 'start'); t.setAttribute('x', G);
    if (reduit || !window.gsap) return;
    g.setAttribute('mask', 'url(#masque-titre)');
    let zone = $('#titre-zone');                               // bandeau entier du titre (hors du groupe rogné, pour que les bords réagissent aussi)
    if (!zone) { zone = svgEl('rect', { id: 'titre-zone', x: 36, y: 90, width: 738, height: 58, fill: 'transparent' }); g.parentNode.insertBefore(zone, g); }   /* sous le texte : les noms d'artiste restent cliquables */
    const t2 = t.cloneNode(true); t2.removeAttribute('id'); t2.classList.add('titre-bis'); g.appendChild(t2);   // 2e copie : elle arrive par la droite avant que la 1re soit partie
    const ECART = 130, cycle = w + ECART, v = 42;              // espace entre deux passages ; vitesse douce (px/s)
    const p = { d: 0 };
    const place = () => { t.setAttribute('x', G - p.d); t2.setAttribute('x', G - p.d + cycle); };
    tweenTitre = gsap.to(p, { d: cycle, duration: cycle / v, ease: 'none', repeat: -1, delay: 1.5, onUpdate: place });   // en continu, sans pause
    const freine = (ts) => tweenTitre && gsap.to(tweenTitre, { timeScale: ts, duration: 0.6, ease: 'power2.out', overwrite: true });   // freinage / reprise en douceur
    let tl = 0; const entre = () => { clearTimeout(tl); freine(0); }, sort = () => { clearTimeout(tl); tl = setTimeout(() => freine(1), 90); };   // le passage du bandeau au texte ne relance pas le défilement
    zone.onpointerenter = entre; zone.onpointerleave = sort; g.onpointerenter = entre; g.onpointerleave = sort;   // survol : le titre s'arrête pour qu'on puisse le lire
  }
  function suivant(auto) {
    if (!st.liste.length) return;
    if (DASH) { if (!auto) DASH.suivant(); return; }   // le site enchaîne lui-même ses chansons (aléatoire / répéter compris)
    if (st.repete === 2 && auto) { audio.currentTime = 0; audio.play(); return; }
    let i;
    if (st.alea && st.liste.length > 1) { do { i = Math.floor(Math.random() * st.liste.length); } while (i === st.idx); if (st.liste[st.idx]) st.histo.push(st.liste[st.idx]); }
    else i = st.idx + 1;
    if (i >= st.liste.length) { if (st.repete === 1 || !auto) { if (!auto && st.repete !== 1) aide(t('Retour au début de la playlist'), null, null, 1600); i = 0; } else { if (auto) { audio.pause(); audio.currentTime = 0; majEtatLecture(); } return; } }
    charger(i);
  }
  function precedent() {
    if (!st.liste.length) return;
    if (DASH) return DASH.precedent();
    if (audio.currentTime > 3 || st.idx <= 0 && !st.alea) { audio.currentTime = 0; return; } // au-delà de 3 s : début du morceau
    if (st.alea && st.histo.length) {   // l'historique garde les morceaux eux-mêmes : un morceau retiré entre-temps est sauté
      while (st.histo.length) { const j = st.liste.indexOf(st.histo.pop()); if (j >= 0) return charger(j); }
    }
    charger(st.idx - 1);
  }
  function lecturePause() {
    if (!st.liste.length) return window.KPImportVide ? window.KPImportVide() : choisirSous($('#b-lecture'));   // un design peut montrer l'import à sa façon (manette : le MENU)
    if (DASH && !audio.getAttribute('src')) return DASH.jouer((st.liste[st.idx] || st.liste[0]).slug);
    if (st.idx < 0) return charger(0);
    if (enLecture()) audio.pause(); else audio.play().catch(() => {});
  }
  audio.addEventListener('play', majEtatLecture); audio.addEventListener('pause', majEtatLecture);
  audio.addEventListener('ended', () => { majEtatLecture(); suivant(true); });
  audio.addEventListener('loadedmetadata', () => { const m = st.liste[st.idx]; if (m && !m.duree) { m.duree = audio.duration; rendreListe(); majTags(); } majTemps(); });
  audio.addEventListener('error', () => {
    if (DASH) return; const m = st.liste[st.idx]; if (!m || !audio.src) return; m.illisible = true; rendreListe();
    if (!st.voulaitJouer) return;   // chargé en pause (reprise de session, morceau retiré…) : on ne lance rien tout seul
    const lisibles = st.liste.filter((x) => !x.illisible);
    if (!lisibles.length) return;
    let i;
    if (st.alea) i = st.liste.indexOf(lisibles[Math.floor(Math.random() * lisibles.length)]);
    else { i = st.liste.findIndex((x, k) => k > st.idx && !x.illisible); if (i < 0 && st.repete === 1) i = st.liste.indexOf(lisibles[0]); }
    if (i >= 0) charger(i);
  });

  /* ---------- touches multimédia du clavier (via Windows) ---------- */
  function media() {
    if (DASH || !('mediaSession' in navigator)) return;   // dans le Dashboard, c'est le site qui renseigne Windows
    const m = st.liste[st.idx]; if (!m) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: m.titre, artist: m.artiste || '', album: m.album || st.nomPl, artwork: m.pochette ? [{ src: m.pochette, sizes: '512x512' }] : [] });
  }
  if (!DASH && 'mediaSession' in navigator) {
    const h = { play: () => audio.play(), pause: () => audio.pause(), previoustrack: precedent, nexttrack: () => suivant(false), stop: () => { audio.pause(); audio.currentTime = 0; } };
    for (const k in h) { try { navigator.mediaSession.setActionHandler(k, h[k]); } catch (e) {} }
  }

  /* ---------- tags ID3 (lecture locale, sans bibliothèque) ---------- */
  function texte(b, enc) {
    try {
      if (enc === 0) return new TextDecoder('latin1').decode(b).replace(/\0+$/, '');
      if (enc === 3) return new TextDecoder('utf-8').decode(b).replace(/\0+$/, '');
      if (enc === 1) { const le = !(b[0] === 0xfe && b[1] === 0xff); return new TextDecoder(le ? 'utf-16le' : 'utf-16be').decode(b.subarray(b[0] === 0xff || b[0] === 0xfe ? 2 : 0)).replace(/\0+$/, ''); }
      return new TextDecoder('utf-16be').decode(b).replace(/\0+$/, '');
    } catch (e) { return ''; }
  }
  async function lireTags(f) {
    const r = {};
    try {
      const h = new Uint8Array(await f.slice(0, 10).arrayBuffer());
      if (h[0] !== 0x49 || h[1] !== 0x44 || h[2] !== 0x33) return r;
      const v = h[3], taille = (h[6] << 21) | (h[7] << 14) | (h[8] << 7) | h[9];
      const b = new Uint8Array(await f.slice(10, 10 + taille).arrayBuffer());
      const v2 = v === 2, L = v2 ? 3 : 4, E = v2 ? 6 : 10;   // ID3v2.2 (anciens fichiers iTunes) : noms de 3 lettres, en-têtes de 6 octets
      let p = 0;
      if (h[5] & 0x40 && !v2) p = v === 4 ? (b[0] << 21) | (b[1] << 14) | (b[2] << 7) | b[3] : 4 + ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]);   // en-tête étendu : sauté
      const T = { TIT2: 'titre', TPE1: 'artiste', TALB: 'album', TYER: 'annee', TDRC: 'annee', TCON: 'genre', TRCK: 'piste', TCOM: 'producteur', TT2: 'titre', TP1: 'artiste', TAL: 'album', TYE: 'annee', TCO: 'genre', TRK: 'piste', TCM: 'producteur' };
      while (p + E < b.length) {
        const id = String.fromCharCode(...b.subarray(p, p + L)); if (!new RegExp('^[A-Z0-9]{' + L + '}$').test(id)) break;
        const n = v2 ? (b[p + 3] << 16) | (b[p + 4] << 8) | b[p + 5] : v === 4 ? (b[p + 4] << 21) | (b[p + 5] << 14) | (b[p + 6] << 7) | b[p + 7] : (b[p + 4] << 24) | (b[p + 5] << 16) | (b[p + 6] << 8) | b[p + 7];
        let d = b.subarray(p + E, p + E + n); p += E + n; if (n <= 0) break;
        if (v === 4 && b[p - n - 1] & 0x01) d = d.subarray(4);   // v2.4 : « longueur des données » placée devant le contenu
        if (T[id]) r[T[id]] = texte(d.subarray(1), d[0]).trim();
        else if (id === 'PIC' && !r.pochette) {   // v2.2 : format sur 3 lettres (JPG, PNG), type, description
          let q = 5; const enc = d[0], fmt = new TextDecoder('latin1').decode(d.subarray(1, 4)).toLowerCase();
          if (enc === 1 || enc === 2) { while (q + 1 < d.length && (d[q] || d[q + 1])) q += 2; q += 2; } else { while (d[q]) q++; q++; }
          r.pochette = URL.createObjectURL(new Blob([d.subarray(q)], { type: 'image/' + (fmt === 'jpg' ? 'jpeg' : fmt) }));
        }
        else if (id === 'APIC' && !r.pochette) {
          let q = 1; while (d[q]) q++; const mime = new TextDecoder('latin1').decode(d.subarray(1, q)) || 'image/jpeg'; q += 2; // type d'image
          const enc = d[0]; if (enc === 1 || enc === 2) { while (q + 1 < d.length && (d[q] || d[q + 1])) q += 2; q += 2; } else { while (d[q]) q++; q++; }
          r.pochette = URL.createObjectURL(new Blob([d.subarray(q)], { type: mime.includes('/') ? mime : 'image/' + mime }));
        }
      }
      if (r.genre) r.genre = r.genre.replace(/^\((\d+)\)$/, '$1');
    } catch (e) {}
    return r;
  }

  /* ---------- ajout de musiques ---------- */
  const AUDIO = /\.(mp3|m4a|aac|flac|wav|ogg|oga|opus|webm|mp4|m4v|mov|mkv)$/i;
  const cle = (f) => f._abs ? f._abs.toLowerCase() : f.name + '|' + f.size + '|' + f.lastModified;
  async function ajouter(fichiers, ou, nomDossier, opt = {}) { // opt.ordre : garder l'ordre donné ; opt.muet : ne pas lancer la lecture
    if (DASH) { aide('Dans le Dashboard, la cassette lit tes chansons du catalogue', null, null, 2400); return null; }
    const vus = new Set(st.liste.map((m) => m.cle));
    const neufs = fichiers.filter((f) => AUDIO.test(f.name) && !vus.has(cle(f)) && (vus.add(cle(f)), true));
    if (!T && fichiers.some((f) => /\.m3u8?$/i.test(f.name))) aide('Les playlists .m3u s’ouvriront dans l’appli Windows', null, null, 2600);
    if (!neufs.length) { const i = st.liste.findIndex((m) => fichiers.some((f) => cle(f) === m.cle)); return i >= 0 ? i : null; }
    const items = await Promise.all(neufs.map(async (f) => {
      const t = await lireTags(f), base = f.name.replace(/\.[^.]+$/, '');
      const url = f._url || URL.createObjectURL(f), blobs = [t.pochette, f._url ? '' : url].filter((u) => u && u.startsWith('blob:'));   // adresses temporaires créées ici : libérées quand le morceau quitte la liste
      return { blobs, cle: cle(f), fichier: f, url, abs: f._abs || '', nom: f.name, chemin: f.webkitRelativePath || f._chemin || f.name,
        titre: t.titre || base, artiste: t.artiste || '', producteur: t.producteur || '', album: t.album || '', annee: t.annee || '', genre: t.genre || '', piste: t.piste || '', bpm: t.bpm || '', pochette: t.pochette || '', duree: 0, illisible: false };
    }));
    // un dossier : rangé par dossier, puis numéro de piste, puis nom
    const n = (s) => parseInt(String(s).split('/')[0], 10) || 9999;
    if (!opt.ordre) items.sort((a, b) => a.chemin.replace(/[^/]*$/, '').localeCompare(b.chemin.replace(/[^/]*$/, ''), 'fr') || n(a.piste) - n(b.piste) || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
    const vide = !st.liste.length;
    const pos = ou == null ? st.liste.length : ou;
    st.liste.splice(pos, 0, ...items);
    if (st.idx >= pos && !vide) st.idx += items.length;
    items.forEach((m) => fileSondes.push(m)); sonder();
    rendreListe();
    if (opt.muet) afficher(); else if (vide || st.idx < 0) charger(pos); else afficher();
    return pos;
  }
  // durées des morceaux : 4 lecteurs de sonde au plus en même temps (un par morceau d'un dossier de 2000 sons figeait l'appli et dépassait la limite du navigateur)
  const fileSondes = []; let sondes = 0, redessin = 0;
  const rendreBientot = (m) => { if (redessin) return; redessin = requestAnimationFrame(() => { redessin = 0; rendreListe(); if (m && m === st.liste[st.idx]) majTags(); }); };
  function sonder() {
    while (sondes < 4 && fileSondes.length) {
      const m = fileSondes.shift(); if (!st.liste.includes(m)) continue;   // retiré entre-temps
      sondes++; const a = new Audio(); a.preload = 'metadata';
      const fin = () => { a.onloadedmetadata = a.onerror = null; a.removeAttribute('src'); try { a.load(); } catch (e) {} sondes--; rendreBientot(m); sonder(); };
      a.onloadedmetadata = () => { m.duree = a.duration; fin(); }; a.onerror = () => { m.illisible = true; fin(); };
      a.src = m.url;
    }
  }
  const liberer = (ms) => ms.forEach((m) => (m.blobs || []).forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) {} }));   // pochettes et fichiers glissés : la mémoire est rendue
  /* appli Windows : les sons arrivent par leur chemin sur le disque */
  function fichierNatif(p) {
    const url = T.core.convertFileSrc(p.chemin);
    return { name: p.nom, size: p.taille, lastModified: p.modif, _chemin: p.relatif, _abs: p.chemin, _url: url,
      // l'appli ne renvoie qu'environ 1 Mo par demande : une grosse pochette (4 Mo) est lue en plusieurs morceaux, sinon elle arrive coupée
      slice: (a, b) => ({ arrayBuffer: async () => {
        const out = new Uint8Array(Math.max(0, b - a)); let lu = 0;
        while (lu < out.length) {
          const r = await fetch(url, { headers: { Range: `bytes=${a + lu}-${b - 1}` } }); const buf = new Uint8Array(await r.arrayBuffer());
          if (r.status !== 206) { const x = buf.subarray(a + lu, b); out.set(x, lu); lu += x.length; break; }   // fichier entier renvoyé
          if (!buf.length) break;   // fin du fichier
          out.set(buf.subarray(0, out.length - lu), lu); lu += buf.length;
        }
        return out.buffer.slice(0, Math.min(lu, out.length));
      } }) };
  }
  // les ajouts passent l'un après l'autre : deux lots arrivés en même temps ne se mélangent plus (le 2e attend que le 1er ait fini)
  let fileAjouts = Promise.resolve();
  const enFile = (fn) => (fileAjouts = fileAjouts.then(fn).catch((e) => { console.warn(e); aide('Impossible d’ouvrir ces fichiers', null, null, 2200); }));
  async function ajouterChemins(chemins, ou, jouer, remplacer, direct) {   // direct : double-clic dans Windows ou le Finder, une vidéo s'ouvre tout de suite en plein écran (voir majMode dans video.js) ; remplacer : comme tous les lecteurs, ouvrir ou lâcher un fichier sur le lecteur remplace la liste et le lance
    chemins = [].concat(chemins || []).filter(Boolean); if (!chemins.length) return;
    const lot = await T.core.invoke('lister', { chemins });
    if (!lot.pistes.length) return aide('Aucun son lisible ici', null, null, 1800);
    if (remplacer) { viderListe(); window.__kpDirect = !!direct; }
    const pos = await ajouter(lot.pistes.map(fichierNatif), ou, lot.dossier || lot.playlist);
    if (!jouer || pos == null) return;
    if (pos !== st.idx) return charger(pos);
    audio.currentTime = 0; audio.play().catch(refusee); // déjà le morceau en cours (ex. reprise de session) : on le relance
  }
  const FILTRE_AUDIO = [{ name: 'Musique', extensions: ['mp3', 'm4a', 'aac', 'flac', 'wav', 'ogg', 'oga', 'opus', 'webm', 'mp4', 'm4v', 'mov', 'mkv'] }];
  async function lireEntree(entree, chemin, out) { // dossiers glissés : sous-dossiers compris
    if (entree.isFile) { await new Promise((ok) => entree.file((f) => { f._chemin = chemin + f.name; out.push(f); ok(); }, ok)); return; }
    if (entree.isDirectory) {
      const r = entree.createReader(); let lot;
      do { lot = await new Promise((ok) => r.readEntries(ok, () => ok([]))); for (const e of lot) await lireEntree(e, chemin + entree.name + '/', out); } while (lot.length);
    }
  }
  async function depot(e, ou) {
    const out = []; let dossier = null;
    const entrees = [...(e.dataTransfer.items || [])].map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (entrees.length) { for (const en of entrees) { if (en.isDirectory && !dossier) dossier = en.name; await lireEntree(en, '', out); } }
    else out.push(...e.dataTransfer.files);
    if (!out.length) return; if (ou == null) viderListe();   // même règle : lâché sur le lecteur, le fichier remplace la liste et se lance
    ajouter(out, ou, dossier);
  }
  let compteDepot = 0;
  lecteur.addEventListener('dragenter', (e) => { e.preventDefault(); compteDepot++; $('#depot').hidden = false; });
  lecteur.addEventListener('dragleave', () => { if (--compteDepot <= 0) { compteDepot = 0; $('#depot').hidden = true; } });
  lecteur.addEventListener('dragover', (e) => e.preventDefault());
  lecteur.addEventListener('drop', (e) => { e.preventDefault(); compteDepot = 0; $('#depot').hidden = true; if (glisseIdx != null) return; if (!e.target.closest('#pl-liste')) depot(e, null); });
  $('#choix').addEventListener('change', (e) => { ajouter([...e.target.files]); e.target.value = ''; });
  $('#choix-dossier').addEventListener('change', (e) => { const f = [...e.target.files]; const d = f[0] && f[0].webkitRelativePath.split('/')[0]; ajouter(f, null, d); e.target.value = ''; });
  const entreesImport = () => [
      ['Des fichiers…', () => T ? T.dialog.open({ multiple: true, title: 'Ajouter des musiques', filters: FILTRE_AUDIO }).then((c) => c && enFile(() => ajouterChemins(c, null, false))) : $('#choix').click()],
      ['Un dossier…', () => T ? T.dialog.open({ directory: true, title: 'Ajouter un dossier' }).then((c) => c && enFile(() => ajouterChemins(c, null, false))) : $('#choix-dossier').click()],
      ['Un design…', importerSkin],
      ['Spotify…', () => window.__sp && window.__sp.basculer()],   // maquette : le tiroir du bas (voir spotify-maquette.js)
  ];
  function choisir(x, y, ancre) {
    if (DASH) return aide('Dans le Dashboard, la cassette lit tes chansons du catalogue', null, null, 2400);
    const r = svg.getBoundingClientRect();
    popMenu(entreesImport(), x == null ? r.left + 20 : x, y == null ? r.top + 30 : y, ancre);
  }
  /* ---------- importer un design (le dossier d'un skin : skin.css, skin.json, pochette.svg, skin.js, images) ---------- */
  // dans l'appli : le dossier est copié dans Documents\KPlayer2\skins, avec tous les autres (commande native « importer_skin ») ; dans le navigateur : il est lu et gardé le temps de la session
  async function importerSkin() {
    try {
      if (T) {
        const dir = await T.dialog.open({ directory: false, multiple: false, title: t('Importer un design'), filters: [{ name: t('Design K-Player (.zip)'), extensions: ['zip'] }] }); if (!dir) return;   // un seul fichier .zip (un dossier copié à la main dans Documents\KPlayer2\skins marche aussi)
        const id = await T.core.invoke('importer_skin', { chemin: dir });
        const p = await T.core.invoke('perso'), sep = p.racine.includes('\\') ? '\\' : '/', s = p.skins.find((x) => x.id === id);
        if (!s) throw 0;
        poserSkin(s.id, s.css, (f) => T.core.convertFileSrc(s.dossier + sep + f.replace(/[\\/]/g, sep)), json(s.meta), { js: s.js, decor: s.decor, pochette: s.pochette, polices: s.polices });
        activerSkin(id); localStorage.setItem('kplayer-skin', id); aide(t('Design importé') + ' : ' + NOMS[id], null, null, 2200);
      } else $('#choix-skin').click();
    } catch (e) { console.warn('import du design', e); aide(t('Design invalide (skin.css manquant)'), null, null, 2600); }
  }
  $('#choix-skin').addEventListener('change', async (e) => {
    const f = [...e.target.files]; e.target.value = ''; if (!f.length) return;
    const rel = (x) => x.webkitRelativePath.split('/').slice(1).join('/'), par = {}; f.forEach((x) => { par[rel(x)] = x; });
    if (!par['skin.css']) { aide(t('Design invalide (skin.css manquant)'), null, null, 2600); return; }
    const id = f[0].webkitRelativePath.split('/')[0].replace(/[^\w.-]/g, '-'), urls = {};
    const lire = (n) => (par[n] ? par[n].text() : null);
    const chemin = (n) => { const k = n.replace(/^\.?\//, ''); return par[k] ? (urls[k] = urls[k] || URL.createObjectURL(par[k])) : n; };
    poserSkin(id, await lire('skin.css'), chemin, json(await lire('skin.json')), { js: await lire('skin.js'), decor: await lire('skin.svg'), pochette: await lire('pochette.svg'), polices: Object.keys(par) });
    activerSkin(id); aide(t('Design importé') + ' : ' + NOMS[id], null, null, 2200);
  });
  const choisirSous = (b) => choisir(null, null, b); // menu centré au-dessus du bouton (Lecture sans musique)

  /* ---------- playlist (jaquette de droite) ---------- */
  let glisseIdx = null;
  /* où tombera ce qu'on lâche sur la playlist : l'écart (0 à n) le plus proche du pointeur ; le trait est dessiné exactement à cet endroit (au-dessus de la ligne, ou sous la dernière) */
  let ecartPl = null;
  const effacerEcart = () => document.querySelectorAll('#pl-liste .cible, #pl-liste .cible-apres').forEach((e) => e.classList.remove('cible', 'cible-apres'));
  function marquerEcart(x, y, exclu) {
    effacerEcart(); ecartPl = null;
    const ol = $('#pl-liste'), lis = [...ol.children]; if (!lis.length) return null;
    const s = document.elementFromPoint(x, y), l = s && s.closest('#pl-liste li'); let g;
    if (l) { const r = l.getBoundingClientRect(); g = +l.dataset.i + (y > r.top + r.height / 2 ? 1 : 0); }
    else if (s && s.closest('#pl-liste')) g = y < lis[0].getBoundingClientRect().top ? 0 : lis.length;
    else return null;
    if (exclu != null && (g === exclu || g === exclu + 1)) return null;   // la ligne resterait à sa place : pas de trait
    ecartPl = g; if (g < lis.length) lis[g].classList.add('cible'); else lis[lis.length - 1].classList.add('cible-apres');
    return g;
  }
  function rendreListe() {
    const ol = $('#pl-liste'); ol.textContent = '';
    $('#pl-vide').hidden = st.liste.length > 0;
    st.liste.forEach((m, i) => {
      const li = document.createElement('li'); li.dataset.i = i;
      if (i === st.idx) li.classList.add('en-cours'); if (m.illisible) li.classList.add('illisible');
      li.title = (m.artiste ? m.artiste + ' — ' : '') + m.titre;
      li.innerHTML = '<span class="n"></span><span class="t"></span><span class="d"></span><button type="button" class="x" aria-label="' + t('Retirer') + '" data-aide="Retirer">✕</button>';
      li.querySelector('.n').textContent = i + 1; li.querySelector('.t').textContent = m.titre; li.querySelector('.d').textContent = m.duree ? fmt(m.duree) : '';
      li.addEventListener('dblclick', () => !m.illisible && charger(i));
      if (DASH) { li.querySelector('.x').remove(); ol.appendChild(li); return; }   // Dashboard : la liste du site, dans son ordre
      li.querySelector('.x').addEventListener('click', (e) => { e.stopPropagation(); retirer(i); });
      // changer l'ordre : on attrape une ligne et on la déplace (souris, sans glisser-déposer du navigateur)
      li.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('.x')) return;
        const y0 = e.clientY; let actif = false;
        const bouge = (ev) => { if (!actif && Math.abs(ev.clientY - y0) > 5) { actif = true; glisseIdx = i; ecartPl = null; li.classList.add('glisse'); } if (actif) marquerEcart(ev.clientX, ev.clientY, i); };
        const lache = () => {
          document.removeEventListener('pointermove', bouge); document.removeEventListener('pointerup', lache);
          if (!actif) return; const g = ecartPl; glisseIdx = null; ecartPl = null; effacerEcart();
          if (g != null) { const cur = st.liste[st.idx], [x] = st.liste.splice(i, 1); st.liste.splice(g > i ? g - 1 : g, 0, x); st.idx = st.liste.indexOf(cur); }   // le trait montrait l'écart g : la ligne s'y range
          rendreListe();
        };
        document.addEventListener('pointermove', bouge); document.addEventListener('pointerup', lache);
      });
      ol.appendChild(li);
    });
    // un fichier lâché sur la playlist (maquette web) : il s'insère là où le trait le montre
    ol.ondragover = (e) => { e.preventDefault(); marquerEcart(e.clientX, e.clientY); };
    ol.ondragleave = (e) => { if (!ol.contains(e.relatedTarget)) effacerEcart(); };
    ol.ondrop = (e) => { if (glisseIdx != null) return; e.preventDefault(); e.stopPropagation(); $('#depot').hidden = true; compteDepot = 0; marquerEcart(e.clientX, e.clientY); const g = ecartPl; effacerEcart(); depot(e, g); };
    sauver();
    defilePl();
  }
  function retirer(i) {
    const cur = st.liste[st.idx], [m] = st.liste.splice(i, 1);
    setTimeout(() => liberer([m]), 0);   // après que le lecteur a lâché le fichier
    if (m === cur) { audio.pause(); audio.removeAttribute('src'); st.idx = -1; if (st.liste.length) charger(Math.min(i, st.liste.length - 1), false); else { afficher(); majEtatLecture(); } }
    else st.idx = st.liste.indexOf(cur);
    rendreListe(); majTags();
  }
  const viderListe = () => { audio.pause(); audio.removeAttribute('src'); liberer(st.liste); st.liste = []; st.idx = -1; st.histo = []; rendreListe(); afficher(); majTags(); majEtatLecture(); };   // la file est remplacée (le nom de la playlist reste)
  $('#pl-vider').addEventListener('click', () => { audio.pause(); audio.removeAttribute('src'); liberer(st.liste); st.liste = []; st.idx = -1; st.histo = []; st.nomPl = 'MIXTAPE'; st.nomPerso = false; rendreListe(); afficher(); majTags(); majEtatLecture(); });
  $('#pl-export').addEventListener('click', () => {
    if (!st.liste.length) return aide('La playlist est vide', null, null, 1600);
    const fichiers = st.liste.filter((m) => m.abs);   // seuls les fichiers du disque vont dans un .m3u (ni Spotify, ni le morceau de démo)
    if (!fichiers.length) return aide('Seuls les fichiers de l’ordinateur peuvent aller dans une playlist', null, null, 2600);
    const txt = '#EXTM3U\n' + fichiers.map((m) => `#EXTINF:${Math.round(m.duree || -1)},${m.artiste ? m.artiste + ' - ' : ''}${m.titre}\n${m.abs}`).join('\n') + '\n';
    if (T) {
      // la fenêtre « Enregistrer » est ouverte par KPlayer lui-même (Rust) : la page ne choisit jamais où écrire
      T.core.invoke('enregistrer_playlist', { nom: st.nomPl.toLowerCase(), titre: 'Enregistrer la playlist', texte: txt })
        .then((ok) => ok && aide('Playlist enregistrée', null, null, 1600))
        .catch(() => aide('Impossible d’enregistrer la playlist', null, null, 2000));
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'audio/x-mpegurl' })); a.download = st.nomPl.toLowerCase() + '.m3u'; a.click();
  });
  $('#pl-ouvrir').addEventListener('click', () => {
    if (!T) return $('#choix').click();
    T.dialog.open({ multiple: true, title: t('Ajouter des musiques ou une playlist'), filters: [{ name: t('Musiques et playlists'), extensions: [...FILTRE_AUDIO[0].extensions, 'm3u', 'm3u8'] }] }).then((c) => c && enFile(() => ajouterChemins(c, null, false)));
  });

  /* ---------- tiroir des infos (gauche) ---------- */
  function majTags(apercu) {   // apercu : une fiche à montrer à la place du morceau en cours (sans le lancer)
    const m = (apercu && apercu.titre) ? apercu : st.liste[st.idx], dl = $('#tags'); dl.textContent = '';
    const img = m && m.pochette; // sans image : la pochette dessinée aux couleurs du design
    $('#pochette').style.backgroundImage = img ? `url("${img}")` : 'none'; voir($('#pochette-vide'), !img);
    if (!m) { dl.innerHTML = '<dt>—</dt><dd>' + t('Aucun morceau') + '</dd>'; return; }
    [['Titre', m.titre], ['Artiste', m.artiste || t('Artiste inconnu')], ['Producteur', m.producteur], ['Album', m.album], ['Format', m.format], ['Année', m.annee], ['Genre', m.genre], ['Piste', m.piste], ['Durée', m.duree ? fmt(m.duree) : '']]
      .filter((x) => x[1]).forEach(([k, v]) => {
        const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = t(k); dd.title = v;
        // le feutre dessine « & » comme un « + » : ce signe-là s'écrit dans une autre police
        String(v).split('&').forEach((bout, i) => { if (i) { const a = document.createElement('span'); a.className = 'esperluette'; a.textContent = '&'; dd.append(a); } dd.append(bout); });
        if (k === 'Artiste' && m.spotify && m.artistes && m.artistes.some((x) => x.id)) {   // Spotify : chaque nom mène à la page de l'artiste
          dd.textContent = ''; m.artistes.forEach((x, i) => { if (i) dd.append(', '); const s = document.createElement('span'); s.textContent = x.name; if (x.id) { s.className = 'sp-art'; s.dataset.i = i; s.title = t('Voir la page de l’artiste'); } dd.append(s); });
        }
        dl.append(dt, dd);
      });
    dl._m = m; if (window.__sp && window.__sp.majCoeurs) window.__sp.majCoeurs();
    $('#verso-tete').textContent = m === apercu ? t('Aperçu') : t('Morceau') + ' ' + (st.idx + 1);
    defileTags();
  }
  $('#tags').addEventListener('click', (e) => { const s = e.target.closest('.sp-art'), dl = $('#tags'); if (s && dl._m && dl._m.artistes && window.__sp && window.__sp.artiste) { e.stopPropagation(); window.__sp.artiste(dl._m.artistes[+s.dataset.i]); } });
  // texte trop long pour sa place (fiche, playlist, artiste…) : il défile en boucle, fondu sur les deux bords (comme le titre de la cassette) ; survol : il ralentit jusqu'à l'arrêt. Assez court : on n'y touche pas.
  const defiles = new Map();
  function arreter(el) {
    const tw = defiles.get(el); if (tw) { tw.kill(); defiles.delete(el); }
    const r = el.firstElementChild;
    if (r && r.classList.contains('defile')) { const a = r.firstElementChild; el.textContent = ''; while (a.firstChild) el.append(a.firstChild); }
    el.style.maskImage = el.style.webkitMaskImage = ''; el.style.textOverflow = ''; el.onpointerenter = el.onpointerleave = null;
  }
  function defiler(el) {
    arreter(el);
    if (!el.clientWidth || el.scrollWidth <= el.clientWidth + 1 || reduit || !window.gsap) return;
    const w = el.scrollWidth, ECART = 36, rail = document.createElement('span'), a = document.createElement('span'), b = document.createElement('span');
    rail.className = 'defile'; rail.style.cssText = 'display:inline-flex;gap:' + ECART + 'px;will-change:transform';
    while (el.firstChild) a.append(el.firstChild);
    b.innerHTML = a.innerHTML; b.setAttribute('aria-hidden', 'true'); rail.append(a, b); el.append(rail);
    el.style.textOverflow = 'clip'; el.style.webkitMaskImage = el.style.maskImage = 'linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)';
    const tw = gsap.to(rail, { x: -(w + ECART), duration: (w + ECART) / 38, ease: 'none', repeat: -1, delay: 1.2 });
    el.onpointerenter = () => gsap.to(tw, { timeScale: 0, duration: 0.6, ease: 'power2.out', overwrite: true });
    el.onpointerleave = () => gsap.to(tw, { timeScale: 1, duration: 0.6, ease: 'power2.out', overwrite: true });
    defiles.set(el, tw);
  }
  const nettoyerDefiles = () => defiles.forEach((tw, el) => { if (!el.isConnected) { tw.kill(); defiles.delete(el); } });
  const defileTags = () => { nettoyerDefiles(); $('#tags').querySelectorAll('dd').forEach(defiler); };
  const defilePl = () => { nettoyerDefiles(); $('#pl-liste').querySelectorAll('li .t').forEach(arreter); const t = $('#pl-liste li.en-cours .t'); if (t) defiler(t); };   // playlist : seul le titre en cours défile
  // les tiroirs sont cachés tant qu'ils sont fermés : on mesure quand ils apparaissent
  [['#tags', defileTags], ['#pl-liste', defilePl]].forEach(([sel, fn]) => { const e = $(sel); new ResizeObserver(() => { if (e.clientWidth && !e.dataset.mesure) { e.dataset.mesure = '1'; fn(); } else if (!e.clientWidth) delete e.dataset.mesure; }).observe(e); });
  // artiste sur la cassette (texte SVG, rogné à 400 px) : même défilement
  let tweenArtiste = null;
  function artiste(txt) {
    const t = $('#artiste'), g = t.parentNode;
    if (tweenArtiste) tweenArtiste.kill(); tweenArtiste = null;
    const [AX, AW] = TXT.artiste, ax = AX + 2;
    g.removeAttribute('mask'); g.querySelectorAll('.artiste-bis').forEach((n) => n.remove()); t.setAttribute('x', ax); t.removeAttribute('text-anchor');
    t.textContent = txt;
    const tient = t.getComputedTextLength() <= AW - 4;
    if (TXT.centre && tient) { t.setAttribute('text-anchor', 'middle'); t.setAttribute('x', AX + AW / 2); }   // texte court : centré (un design peut le demander)
    if (!txt || tient || reduit || !window.gsap) return;
    const w = t.getComputedTextLength(), ECART = 60, cycle = w + ECART, t2 = t.cloneNode(true), p = { d: 0 };
    t2.removeAttribute('id'); t2.classList.add('artiste-bis'); g.appendChild(t2); g.setAttribute('mask', 'url(#masque-artiste)');
    tweenArtiste = gsap.to(p, { d: cycle, duration: cycle / 38, ease: 'none', repeat: -1, delay: 1.2, onUpdate: () => { t.setAttribute('x', ax - p.d); t2.setAttribute('x', ax - p.d + cycle); } });
    let zone = $('#artiste-zone');   // le survol freine le défilement jusqu'à l'arrêt, comme le titre
    if (!zone) { zone = svgEl('rect', { id: 'artiste-zone', x: AX - 11, y: 328, width: AW + 10, height: 38, fill: 'transparent' }); g.parentNode.insertBefore(zone, g.nextSibling); }
    zone.setAttribute('x', AX - 11); zone.setAttribute('width', AW + 10);
    const frein = (ts) => tweenArtiste && gsap.to(tweenArtiste, { timeScale: ts, duration: 0.6, ease: 'power2.out', overwrite: true });
    zone.onpointerenter = () => frein(0); zone.onpointerleave = () => frein(1);
  }

  /* ---------- tiroirs : glissent de derrière la cassette (GSAP) ---------- */
  // pendant qu'il glisse, on coupe la partie encore cachée derrière la cassette : rien ne se voit à travers la vitre
  function tiroir(id, btn) {
    const t = $(id), droite = t.classList.contains('droite'), sens = droite ? -1 : 1;
    // l'état voulu (et non l'état affiché) : un 2e clic pendant le mouvement repart simplement dans l'autre sens
    const ouvert = (t.dataset.cible || (t.hidden ? 'ferme' : 'ouvert')) === 'ouvert';
    t.dataset.cible = ouvert ? 'ferme' : 'ouvert';
    $(btn).classList.toggle('ouvert', !ouvert);
    if (!window.gsap) { t.hidden = ouvert; return; }
    // le petit rectangle sur le flanc de la cassette « part » avec le tiroir : il devient la languette pour le rentrer
    const oreille = $(droite ? '#oreille-d' : '#oreille-g'), dist = droite ? GEO.oreilles.d : GEO.oreilles.g;
    if (document.body.dataset.tiroirs === 'fondu') {   // un design peut demander que ses tiroirs (cartouches) apparaissent en douceur, sans glisser
      gsap.killTweensOf(t); gsap.killTweensOf(oreille); t.style.clipPath = ''; t.classList.remove('glisse');
      const recul = -sens * 46;   // elle arrive de son côté (la gauche pour celle de gauche) et se pose en fondu, sans toucher la manette
      if (ouvert) gsap.to(t, { x: recul * .6, opacity: 0, duration: reduit ? 0.01 : 0.4, ease: 'power2.in', onComplete: () => { t.hidden = true; gsap.set(t, { x: 0 }); } });
      else { if (t.hidden) { t.hidden = false; gsap.set(t, { x: recul, opacity: 0 }); } gsap.to(t, { x: 0, y: 0, opacity: 1, duration: reduit ? 0.01 : 0.7, ease: 'power2.out' }); }
      return;
    }
    const coupe = () => { const c = Math.max(0, gsap.getProperty(t, 'x') * sens); t.style.clipPath = droite ? `inset(-60px -60px -60px ${c}px)` : `inset(-60px ${c}px -60px -60px)`; };
    // pendant le glissement le tiroir est découpé au bord de la cassette : on retire son ombre (sinon elle est coupée net)
    // et elle revient en fondu une fois le tiroir installé
    const net = () => { t.style.clipPath = ''; t.classList.remove('glisse'); };
    const installe = !t.hidden && !t.classList.contains('glisse'); // ouvert, à l'arrêt, avec son ombre
    gsap.killTweensOf(t); gsap.killTweensOf(oreille);
    t.classList.add('glisse');
    oreille.style.pointerEvents = ouvert ? '' : 'none';
    if (ouvert) gsap.to(t, { x: sens * dist, opacity: 0.85, duration: 0.32, delay: installe && !reduit ? 0.18 : 0, ease: 'power2.in', onStart: coupe, onUpdate: coupe,
      onComplete: () => { t.hidden = true; t.style.clipPath = ''; gsap.to(oreille, { opacity: 1, duration: 0.2 }); } });
    else {
      if (t.hidden) { t.hidden = false; gsap.set(t, { x: sens * dist, opacity: 0.85 }); } // sinon il repart d'où il en était
      gsap.to(oreille, { opacity: 0, duration: 0.15 });
      gsap.to(t, { x: 0, opacity: 1, duration: reduit ? 0.01 : 0.5, ease: 'back.out(1.1)', onStart: coupe, onUpdate: coupe, onComplete: net });
    }
  }


  /* pochette : un clic la retourne, les infos sont au dos */
  let retournee = false;
  // la 3D ne sert que pendant le mouvement ; au repos, la pochette est une image plate (pas de traits parasites)
  function retourner() {
    const c = $('#carte'); retournee = !retournee;
    if (!window.gsap || reduit) { c.classList.toggle('retournee', retournee); return; }
    c.classList.remove('retournee'); c.classList.add('anim');
    gsap.fromTo(c, { rotationY: retournee ? 0 : 180 }, { rotationY: retournee ? 180 : 0, duration: 0.6, ease: 'power2.inOut',
      onComplete: () => { c.classList.remove('anim'); gsap.set(c, { clearProps: 'transform' }); c.classList.toggle('retournee', retournee); } });
  }
  $('#carte').addEventListener('click', retourner);
  $('#carte').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); retourner(); } });
  document.querySelectorAll('.languette').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); b.dataset.tiroir === 'tag' ? tiroir('#tiroir-tag', '#b-tag') : tiroir('#tiroir-pl', '#b-pl'); }));

  /* ---------- skins ---------- */
  function skin(d) {
    // en plein écran aussi (vis du bas, boutons L / R de la manette) : la barre prend les couleurs du nouveau design ; la fenêtre se réajuste à la sortie du plein écran
    const i = (SKINS.indexOf(document.body.dataset.skin) + d + SKINS.length) % SKINS.length;
    activerSkin(SKINS[i]); localStorage.setItem('kplayer-skin', SKINS[i]);
    aide(NOMS[SKINS[i]] || SKINS[i], null, null, 2800); // le temps de lire le nom
  }
  // ?skin=<id> : ouvre la maquette sur ce design (sert à fabriquer les aperçus apercu.png)
  const skApercu = new URLSearchParams(location.search).get('skin'); if (skApercu) document.body.classList.add('apercu');
  const sk = skApercu || localStorage.getItem('kplayer-skin'); if (sk) document.body.dataset.skin = sk; // appliqué dès que son fichier est chargé

  /* ---------- fermer / réduire (vis en haut à droite) ---------- */
  let minuteur = null;
  function desarmer() { $('#v-fermer').classList.remove('arme'); voir($('#b-reduire'), false); clearTimeout(minuteur); }
  function fermer() {
    const v = $('#v-fermer');
    if (!v.classList.contains('arme')) {
      v.classList.add('arme'); const r = $('#b-reduire'); voir(r, true);
      if (window.gsap) gsap.fromTo(r, { opacity: 0, x: 12 }, { opacity: 1, x: 0, duration: 0.25, ease: 'power2.out' });
      minuteur = setTimeout(desarmer, 3000); return;
    }
    quitter();
  }
  function quitter(fondu) {   // ferme pour de bon ; fondu : depuis le plein écran ou la fenêtre vidéo, l'image s'efface au lieu de disparaître d'un coup
    desarmer(); audio.pause(); sauver();
    if (!T) return aide('Fermé (dans l’appli Windows, la fenêtre se ferme)', null, null, 2200);
    const clore = () => T.window.getCurrentWindow().close();
    if (fondu && window.gsap && !reduit) gsap.to(lecteur, { opacity: 0, duration: 0.2, ease: 'power2.out', overwrite: true, onComplete: clore }); else clore();
  }
  function reduire() { desarmer(); if (window.__mini) return window.__mini.basculer(); if (T) return T.window.getCurrentWindow().minimize(); aide('Réduit (dans l’appli Windows)', null, null, 1800); }

  /* ---------- bulles d'aide (ruban adhésif) ---------- */
  const bulle = $('#bulle'); let tBulle = null, attBulle = null;
  // position d'un élément de la cassette à l'écran, calculée à partir du dessin SVG (fiable dans Firefox comme dans Chrome)
  function boite(el) {
    if (!(el instanceof SVGGraphicsElement)) return el.getBoundingClientRect();
    // un bouton rond : on mesure son cercle (Firefox se trompe sur les groupes dont une icône est tournée ou réduite en CSS)
    if (el.tagName === 'g') el = el.querySelector(':scope > circle, :scope > rect, :scope > path.coque') || el;
    const b = el.getBBox(), m = el.getScreenCTM(), pt = svg.createSVGPoint();
    const coins = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => { pt.x = x; pt.y = y; return pt.matrixTransform(m); });
    const xs = coins.map((c) => c.x), ys = coins.map((c) => c.y), left = Math.min(...xs), top = Math.min(...ys);
    return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  }
  // x, y : milieu et haut de l'élément survolé (coordonnées de l'écran) ; sans x/y, au-dessus de la cassette
  const ICONES = { retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/></svg>' };
  function aide(txt, x, y, duree, icone) {
    const r = lecteur.getBoundingClientRect();
    if (x == null && lecteur.classList.contains('grand')) {   // plein écran vidéo : la cassette est effacée, l'étiquette se pose au-dessus du rebord
      const rb = document.getElementById('rebord').getBoundingClientRect();
      const c = window.__aideCote; window.__aideCote = null;   // côté demandé par le lecteur vidéo : g (précédent), d (suivant, répéter), sinon au-dessus du rebord
      const hy = Math.min(rb.top, innerHeight - 96);
      if (c === 'g') { x = rb.left - 100; y = hy + 40; } else if (c === 'd') { x = rb.right + 100; y = hy + 40; } else { x = rb.left + rb.width / 2; y = hy - 6; }
    }
    bulle.textContent = t(txt); bulle.hidden = false;
    if (icone && ICONES[icone]) bulle.insertAdjacentHTML('beforeend', ICONES[icone]);   // petite icône à côté du texte (ex. retourner la pochette)
    const s = r.width / lecteur.offsetWidth || 1;           // s : échelle de la cassette (la bulle en fait partie, ses coordonnées sont à l'échelle)
    const k = s < 1 ? 1 / s : 1; bulle.style.scale = k === 1 ? '' : k;   // cassette réduite (zoom bas, miniature) : l'étiquette garde une taille lisible
    const w = bulle.offsetWidth * s * k, h = bulle.offsetHeight * s * k;
    const cx = x == null ? r.left + r.width / 2 : x, haut = y == null ? r.top : y;
    let top = haut - h - 8;                                   // juste au-dessus, centrée
    if (top < 4) top = y == null ? 4 : haut + 30;             // pas de place au-dessus : en dessous
    const left = Math.max(4, Math.min(innerWidth - w - 4, cx - w / 2)); // ne se décale que pour rester à l'écran
    bulle.style.left = ((left + w / 2 - r.left) / s - bulle.offsetWidth / 2) + 'px'; bulle.style.top = ((top + h / 2 - r.top) / s - bulle.offsetHeight / 2) + 'px';
    bulle.dataset.survol = duree ? '' : '1';
    clearTimeout(tBulle); if (duree) tBulle = setTimeout(() => { bulle.hidden = true; }, duree);
  }
  svg.querySelectorAll('.btn, .btn-zone').forEach((b) => {
    const t = b.querySelector('title'); if (!t) return; b.dataset.aide = t.textContent; t.remove();

    b.addEventListener('pointerenter', (e) => { attBulle = setTimeout(() => { const rb = boite(b); aide(b.dataset.aide, rb.left + rb.width / 2, rb.top, 0); }, 450); });
    b.addEventListener('pointerleave', () => { clearTimeout(attBulle); if (bulle.dataset.survol) bulle.hidden = true; });
  });
  // vis : au survol, la fente fait un tour et demi en douceur et retombe pile à sa place ; elle revient quand on s'en va
  svg.querySelectorAll('.vis').forEach((v) => {
    const c = v.querySelector('circle'), f = v.querySelector('.fente'); if (!c || !f || !window.gsap || reduit) return;
    const o = c.getAttribute('cx') + ' ' + c.getAttribute('cy');
    v.addEventListener('pointerenter', () => gsap.to(f, { rotation: 540, svgOrigin: o, duration: 1.4, ease: 'power3.inOut', overwrite: true }));
    v.addEventListener('pointerleave', () => gsap.to(f, { rotation: 0, svgOrigin: o, duration: 1, ease: 'power3.inOut', overwrite: true }));
  });
  // tiroirs (languettes, pochette, boutons de la playlist) : la même bulle au lieu de l'infobulle blanche du système
  let survolHtml = null;
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('.tiroir [title], .tiroir [data-aide], #ecran [title], #ecran [data-aide]'); if (!el || el === survolHtml) return;
    if (el.hasAttribute('title')) { el.dataset.aide = el.dataset.frTitre || el.getAttribute('title'); el.removeAttribute('title'); }
    survolHtml = el; clearTimeout(attBulle);
    attBulle = setTimeout(() => { if (!el.isConnected) { survolHtml = null; return; } const rb = el.getBoundingClientRect(); if (!rb.width) return; aide(el.dataset.aide, rb.left + rb.width / 2, rb.top, 0, el.id === 'carte' ? 'retour' : null); }, 450);
  });
  document.addEventListener('pointerout', (e) => {
    if (!survolHtml || survolHtml.contains(e.relatedTarget)) return;
    survolHtml = null; clearTimeout(attBulle); if (bulle.dataset.survol) bulle.hidden = true;
  });
  document.addEventListener('scroll', () => { clearTimeout(attBulle); if (bulle.dataset.survol) bulle.hidden = true; survolHtml = null; }, true);   // la liste défile ou se refait sous la souris : la bulle s'efface, elle ne reste pas perdue en haut à gauche
  document.addEventListener('click', (e) => { if (survolHtml && survolHtml.contains(e.target)) { clearTimeout(attBulle); bulle.hidden = true; } }, true);

  /* ---------- menus (étiquette collée, GSAP) ---------- */
  const menu = $('#menu');
  function popMenu(items, x, y, ancre) {
    menu.textContent = '';
    items.forEach(([lib, fn, coche]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = t(lib); if (coche) b.classList.add('coche'); b.addEventListener('click', () => { fermerMenu(); fn(); }); menu.appendChild(b); });
    const r = lecteur.getBoundingClientRect(), s = r.width / lecteur.offsetWidth || 1; menu.hidden = false;
    const mw = menu.getBoundingClientRect().width, mh = menu.getBoundingClientRect().height;
    // toujours entièrement visible (dans l'appli, la fenêtre fait juste la taille de la cassette)
    if (ancre) { const rb = boite(ancre); x = rb.left + rb.width / 2 - mw / 2; y = rb.top - mh - 12; if (y < 4) y = rb.top + rb.height + 12; }
    const mx = Math.max(4, Math.min(innerWidth - mw - 4, x)), my = Math.max(4, Math.min(innerHeight - mh - 4, y));
    menu.style.left = ((mx - r.left) / s) + 'px'; menu.style.top = ((my - r.top) / s) + 'px';
    if (window.gsap && !reduit) gsap.fromTo(menu, { scale: 0.85, rotation: -5, opacity: 0, y: -6 }, { scale: 1, rotation: -1, opacity: 1, y: 0, duration: 0.35, ease: 'back.out(1.6)' });
    menu.querySelector('button').focus();
  }
  function fermerMenu() { if (menu.hidden) return; if (window.gsap && !reduit) gsap.to(menu, { opacity: 0, scale: 0.92, duration: 0.15, onComplete: () => { menu.hidden = true; } }); else menu.hidden = true; }
  lecteur.addEventListener('contextmenu', (e) => e.preventDefault());   // pas de menu clic droit : tout passe par les boutons (le moins, c'est plus)
  document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) fermerMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerMenu(); });

  /* ---------- nom de la playlist : double-clic pour le réécrire ---------- */
  $('#pl-nom').addEventListener('dblclick', () => {
    const t = $('#pl-nom'), rb = t.getBoundingClientRect(), r = lecteur.getBoundingClientRect();
    const i = document.createElement('input'); i.value = st.nomPl; i.maxLength = 40;
    Object.assign(i.style, { position: 'absolute', zIndex: 12, left: rb.left - r.left - 4 + 'px', top: rb.top - r.top - 4 + 'px', width: '200px', font: '800 11px system-ui', letterSpacing: '.14em', textTransform: 'uppercase', padding: '3px 4px', border: '1px solid var(--accent)', borderRadius: '3px', background: 'var(--et-blanc)', color: 'var(--encre)', outline: 'none' });
    lecteur.appendChild(i); i.select();
    const ok = () => { st.nomPl = (i.value.trim() || 'MIXTAPE').toUpperCase(); st.nomPerso = st.nomPl !== 'MIXTAPE'; i.remove(); afficher(); };
    i.addEventListener('blur', ok); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); if (e.key === 'Escape') { i.value = st.nomPl; i.blur(); } });
  });

  /* ---------- boutons ---------- */
  const actions = {
    'b-lecture': lecturePause, 'b-suiv': () => suivant(false), 'b-prec': precedent,
    'b-alea': () => { if (DASH) { DASH.aleatoire(); synchro(); aide(st.alea ? 'Aléatoire activé' : 'Aléatoire désactivé', null, null, 1200); return; } st.alea = !st.alea; st.histo = []; $('#b-alea').classList.toggle('actif', st.alea); aide(st.alea ? 'Aléatoire activé' : 'Aléatoire désactivé', null, null, 1200); },
    'b-repete': () => { if (DASH) { DASH.repeter(); synchro(); aide(st.repete ? 'Répéter ce morceau' : 'Répéter : désactivé', null, null, 1200); return; } st.repete = (st.repete + 1) % 3; $('#b-repete').classList.toggle('actif', st.repete > 0); voir($('#rep1'), st.repete === 2); aide(['Répéter : désactivé', 'Répéter toute la playlist', 'Répéter ce morceau'][st.repete], null, null, 1300); },
    'b-premier': () => { if (DASH) return; st.premier = !st.premier; $('#b-premier').classList.toggle('actif', st.premier); if (T) T.window.getCurrentWindow().setAlwaysOnTop(st.premier); aide(st.premier ? 'Toujours au premier plan : activé' : 'Toujours au premier plan : désactivé', null, null, 1400); },
    'b-temps': () => { st.restant = !st.restant; majTemps(); },
    'b-muet': () => { st.muet = !st.muet; majVolume(); },
    'b-langue': () => { const l = Object.keys(LANGUES); langue = l[(l.indexOf(langue) + 1) % l.length]; localStorage.setItem('kplayer-langue', langue); appliquerLangue(); aide(LANGUES[langue].nom || langue, null, null, 1200); },
    'b-tag': () => tiroir('#tiroir-tag', '#b-tag'), 'b-pl': () => tiroir('#tiroir-pl', '#b-pl'),
    'v-ajout': () => choisir(), 'v-fermer': fermer, 'b-reduire': reduire,
    'v-skin-prec': () => skin(-1), 'v-skin-suiv': () => skin(1),
    'oreille-g': () => tiroir('#tiroir-tag', '#b-tag'), 'oreille-d': () => tiroir('#tiroir-pl', '#b-pl'),
  };
  svg.addEventListener('pointerup', (e) => { const b = e.target.closest && e.target.closest('[tabindex]'); if (b && b.blur) setTimeout(() => b.blur(), 0); });   // après un clic à la souris, le bouton ne garde ni cadre ni état « survolé » : seul le clavier les garde
  for (const id in actions) {
    const b = document.getElementById(id);
    b.addEventListener('click', (e) => { e.stopPropagation(); bulle.hidden = true; clearTimeout(attBulle); actions[id](); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); actions[id](); } });
  }

  // « menu » : pour un skin sans vis ni boutons d'angle, une commande qui réunit importer, designs, langue, premier plan, réduire, fermer (data-kp-action="menu")
  actions.menu = (ancre) => popMenu([
    ['Des fichiers…', () => choisir()], ['Design précédent', () => skin(-1)], ['Design suivant', () => skin(1)], ['Langue', () => actions['b-langue']()], ['Aléatoire', () => actions['b-alea'](), st.alea], ['Répéter', () => actions['b-repete']()], ['Couper le son', () => actions['b-muet']()],
    ['Toujours au premier plan', () => actions['b-premier'](), st.premier], ['Réduire', reduire], ['Fermer', () => { fermer(); fermer(); }],
  ], null, null, ancre);

  /* ---------- appli Windows : fenêtre, glisser-déposer, fichiers ouverts avec KPlayer ---------- */
  if (T) {
    // fenêtre de taille fixe (place pour les deux tiroirs et la pochette) ; les zones vides laissent passer les clics
    // la fenêtre a d'emblée la taille qu'il faut pour la cassette agrandie au maximum (150 %) avec ses deux tiroirs ouverts : agrandir ou rétrécir la cassette ne touche plus à la fenêtre, donc reste fluide
    const ZMAX = 1.5, tailleFen = () => [Math.ceil((M.g + TIR + lecteur.offsetWidth + TIR + M.d) * ZMAX), Math.ceil((M.h + lecteur.offsetHeight + M.b) * ZMAX)];
    let [W, H] = tailleFen();
    const poserLecteur = () => { lecteur.style.left = Math.round((W - lecteur.offsetWidth) / 2) + 'px'; lecteur.style.top = Math.round((H - lecteur.offsetHeight) / 2 + (M.h - M.b) / 2) + 'px'; };
    poserLecteur();
    // zone utile de l'écran du lecteur (barre des tâches / barre de menus exclues), en PIXELS PHYSIQUES du bureau, d'après l'écran donné par Tauri.
    // Les valeurs du navigateur (screen.avail*) sont fausses dès que deux écrans ont des échelles différentes (Windows 150 % + 100 %),
    // et sur Mac pour un écran placé au-dessus (availTop = 30 au lieu de -1410).
    const MAC = /Mac/i.test(navigator.platform);
    const zoneUtile = async () => {
      try { const m = await T.window.currentMonitor(); if (m && m.position && m.size) { const z = m.workArea || m; return [z.position.x, z.position.y, z.size.width, z.size.height]; } } catch (e) { /* écran illisible */ }
      const f = devicePixelRatio || 1; return [(screen.availLeft || 0) * f, (screen.availTop || 0) * f, screen.availWidth * f, screen.availHeight * f];
    };
    document.documentElement.classList.add('appli');
    const prete = (async () => {   // au premier lancement de cette version, ou si la cassette sort de la zone utile de l'écran (barre des tâches exclue), on la recentre ; sinon la cassette reste où elle était
      let retour = null; try { retour = JSON.parse(localStorage.getItem('kplayer-retour')); } catch (e) { /* rien */ } localStorage.removeItem('kplayer-retour');   // fermé en plein écran ou en fenêtre vidéo : la place enregistrée est celle de la vidéo, on reprend celle du lecteur
      const w = T.window.getCurrentWindow(), f = devicePixelRatio || 1, av = [innerWidth * f, innerHeight * f], pos0 = retour || await w.outerPosition();
      await w.setSize(new T.dpi.LogicalSize(W, H));
      // la place remise au démarrage est déjà celle de la grande fenêtre (enregistrée en quittant) : la faire grandir autour de son centre ferait remonter le lecteur d'un cran à chaque lancement
      await w.setPosition(new T.dpi.PhysicalPosition(pos0.x, pos0.y));   // la fenêtre grandit autour de son centre : la cassette ne bouge pas
      try {
        const [aL, aT, aW, aH] = await zoneUtile(), pos = await w.outerPosition();
        const cx = pos.x + W * f / 2, cy = pos.y + H * f / 2, mw = lecteur.offsetWidth * f, mh = lecteur.offsetHeight * f;   // centre du lecteur à l'écran (pixels physiques)
        const premiere = localStorage.getItem('kplayer-place') !== 'c3'; localStorage.setItem('kplayer-place', 'c3');
        if (premiere || cy + mh / 2 > aT + aH || cy - mh / 2 < aT || cx - mw / 2 < aL || cx + mw / 2 > aL + aW)
          await w.setPosition(new T.dpi.PhysicalPosition(Math.round(aL + (aW - W * f) / 2), Math.round(aT + (aH - H * f) / 2)));
      } catch (e) { /* écran illisible : on laisse la fenêtre où elle est */ }
    })();
    let avantMini = null;   // mode miniature : la fenêtre se réduit à la taille de la miniature et va dans le coin en bas à droite de la zone utile ; à la sortie, elle retrouve sa taille et sa place
    const MW0 = 280, MH0 = 290;   // miniature (177 × 112) + sa barre + l'autocollant du titre au-dessus
    new MutationObserver(() => { if (!lecteur.classList.contains('grand') && window.__fen && window.__fen.enAttente) { window.__fen.enAttente = false; setTimeout(() => window.__fen.adapter(), 400); } }).observe(lecteur, { attributes: true, attributeFilter: ['class'] });   // design changé en plein écran : la fenêtre s'ajuste au retour
    window.__fen = {
      prete,   // la fenêtre a sa taille et sa place de départ
      async adapter() {   // un design change les marges ou la taille du dessin : la fenêtre se réajuste autour de son centre (la cassette ne bouge pas à l'écran)
        if (lecteur.classList.contains('grand')) { this.enAttente = true; return; }   // plein écran ou fenêtre détachée : on ne touche pas à la fenêtre maintenant
        if (avantMini || window.__glisse) return;
        const [nW, nH] = tailleFen(), oW = W, oH = H; if (nW === oW && nH === oH) { poserLecteur(); return; }
        const w = T.window.getCurrentWindow(), f = devicePixelRatio || 1, pos = await w.outerPosition();
        W = nW; H = nH; poserLecteur();
        await w.setSize(new T.dpi.LogicalSize(W, H));
        await w.setPosition(new T.dpi.PhysicalPosition(Math.round(pos.x + (oW - W) * f / 2), Math.round(pos.y + (oH - H) * f / 2)));
      },
      async coin() {
        const w = T.window.getCurrentWindow(); avantMini = { pos: await w.outerPosition(), W: innerWidth, H: innerHeight };
        const cs = getComputedStyle(lecteur), ech = parseFloat(cs.getPropertyValue('--mscale')) || 0.34, rel = parseFloat(cs.getPropertyValue('--mdec')) || 0;   // un design plus grand ou relevé (la manette) : la fenêtre miniature s'agrandit pour garder l'autocollant au-dessus, dans la fenêtre
        const MW = Math.max(MW0, Math.ceil(lecteur.offsetWidth * ech + 40)), MH = Math.max(MH0, Math.ceil(lecteur.offsetHeight * ech + rel + 172));
        await w.setSize(new T.dpi.LogicalSize(MW, MH));
        const [aL, aT, aW, aH] = await zoneUtile(), fm = devicePixelRatio || 1;
        await w.setPosition(new T.dpi.PhysicalPosition(Math.round(aL + aW - MW * fm), Math.round(aT + aH - MH * fm)));
      },
      async retour() { if (avantMini) { const w = T.window.getCurrentWindow(), a = avantMini; avantMini = null; await w.setSize(new T.dpi.LogicalSize(a.W, a.H)); await w.setPosition(a.pos); } },
      redim(e, coin, min, ratio) {   // ratio : largeur / hauteur du film (0 = libre) ; redimensionner la fenêtre vidéo détachée par un de ses quatre coins (nw, ne, sw, se) ; la fenêtre est sans bordure, la page fait le travail
        const w = T.window.getCurrentWindow(), f = devicePixelRatio || 1, html = document.documentElement, mW = Math.round(min[0] * f), mH = Math.round(min[1] * f), M = 34 * f;   // M : la marge transparente autour de l'image
        let pret = null, occupe = false, encore = false;
        window.__glisse = true; T.core.invoke('zones', { z: [[-10, -10, innerWidth + 20, innerHeight + 20]] }); html.classList.add('glisse-fen');
        Promise.all([T.core.invoke('curseur'), w.outerPosition(), w.innerSize()]).then(([c, p, s]) => { pret = { c, p, s }; });
        const suivre = async () => { if (occupe) return; occupe = true; try { while (encore) { encore = false;
          const c = await T.core.invoke('curseur'), dx = c[0] - pret.c[0], dy = c[1] - pret.c[1]; let x = pret.p.x, y = pret.p.y, W = pret.s.width, H = pret.s.height;
          if (coin.includes('e')) W = Math.max(mW, pret.s.width + dx); if (coin.includes('w')) { W = Math.max(mW, pret.s.width - dx); x = pret.p.x + pret.s.width - W; }
          if (coin.includes('s')) H = Math.max(mH, pret.s.height + dy); if (coin.includes('n')) { H = Math.max(mH, pret.s.height - dy); y = pret.p.y + pret.s.height - H; }
          if (ratio > 0) {   // proportions du film verrouillées : l'image (fenêtre moins ses marges) garde exactement le format de la vidéo
            let iw = Math.max(W - 2 * M, (H - 2 * M) * ratio); if (iw + 2 * M < mW) iw = mW - 2 * M; if (iw / ratio + 2 * M < mH) iw = (mH - 2 * M) * ratio;
            W = Math.round(iw + 2 * M); H = Math.round(iw / ratio + 2 * M); if (coin.includes('w')) x = pret.p.x + pret.s.width - W; if (coin.includes('n')) y = pret.p.y + pret.s.height - H;
          }
          await Promise.all([w.setSize(new T.dpi.PhysicalSize(W, H)), w.setPosition(new T.dpi.PhysicalPosition(x, y))]); } } finally { occupe = false; } };
        const move = () => { if (pret) { encore = true; suivre(); } };
        const fin = () => { window.__glisse = false; zonesAvant = ''; html.classList.remove('glisse-fen'); ['pointermove', 'pointerup', 'pointercancel'].forEach((t) => removeEventListener(t, t === 'pointermove' ? move : fin, true)); };
        addEventListener('pointermove', move, true); addEventListener('pointerup', fin, true); addEventListener('pointercancel', fin, true);
      },
      glisser(e) {   // on emporte la fenêtre à la souris : le glissé de Windows la ramènerait dans l'écran dès qu'on la lâche
        const w = T.window.getCurrentWindow(), x0 = e.screenX, y0 = e.screenY, html = document.documentElement; let pret = null, occupe = false, bouge = false, encore = false;
        window.__glisse = true; T.core.invoke('zones', { z: [[-10, -10, innerWidth + 20, innerHeight + 20]] });   // la fenêtre suit la souris avec un léger retard : tant qu'on tient la cassette, rien ne doit devenir traversant, sinon le relâchement est perdu
        Promise.all([T.core.invoke('curseur'), w.outerPosition()]).then(([c, p]) => { const f0 = devicePixelRatio || 1; pret = { ox: (c[0] - p.x) / f0, oy: (c[1] - p.y) / f0 }; });   // écart souris / coin de la fenêtre, en unités logiques
        // en passant sur un écran d'une autre échelle, la fenêtre change de taille en pixels : l'écart suit l'échelle, le lecteur reste sous la main
        const suivre = async () => { if (occupe) return; occupe = true; try { while (encore) { encore = false; const c = await T.core.invoke('curseur'), f = devicePixelRatio || 1; await w.setPosition(new T.dpi.PhysicalPosition(Math.round(c[0] - pret.ox * f), Math.round(c[1] - pret.oy * f))); } } finally { occupe = false; } };
        const move = (ev) => { if (!bouge && Math.hypot(ev.screenX - x0, ev.screenY - y0) < 5) return; if (!bouge) { bouge = true; html.classList.add('glisse-fen'); } if (pret) { encore = true; suivre(); } };
        const fin = () => { window.__glisse = false; zonesAvant = ''; html.classList.remove('glisse-fen'); ['pointermove', 'pointerup', 'pointercancel'].forEach((t) => removeEventListener(t, t === 'pointermove' ? move : fin, true));
          if (bouge) { const avale = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', avale, true); setTimeout(() => removeEventListener('click', avale, true), 80); } };   // après un vrai glissé, le clic qui suit est avalé (pas de « pause » en lâchant la fenêtre vidéo)
        addEventListener('pointermove', move, true); addEventListener('pointerup', fin, true); addEventListener('pointercancel', fin, true);
      },
    };
    // la main (« grab ») n'apparaît que là où l'on peut vraiment emporter la cassette : ni sur un bouton, ni sur un curseur, ni sur un lien, ni sur une languette de tiroir
    const EXCL = '.btn, .btn-zone, #pl-nom, [role="button"], .trap-haut, .trap-bas, #logo-sp, .poignee, .languette, input, a';
    const libre = (t) => !!(t && t.closest) && !t.closest(EXCL) && /^(auto|default|grab|grabbing)$/.test(getComputedStyle(t).cursor);
    svg.addEventListener('pointermove', (e) => { if (!document.documentElement.classList.contains('glisse-fen')) svg.style.cursor = libre(e.target) ? 'grab' : ''; });
    svg.addEventListener('pointerleave', () => { svg.style.cursor = ''; });
    const peint = (e) => { const cs = getComputedStyle(e); return cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none'; };
    let zonesAvant = '';
    setInterval(() => {
      if (window.__glisse) return;   // pendant un glissé, toute la fenêtre reste cliquable (voir glisser)
      const z = ['#cassette', '#oreille-g', '#oreille-d', '#tiroir-tag:not([hidden]) .carte', '#tiroir-pl:not([hidden]) .jaquette', '#tiroir-sp:not([hidden]) .jaquette', '#ecran:not([hidden])', '#lecteur.fenetre .fen-coin', '#mini-barre:not([hidden])', '#mini-info:not([hidden])', '.tiroir:not([hidden]) .languette', '#menu:not([hidden])', '.menu-cc:not([hidden])', '#lecteur > input', '.tiroir:not([hidden])', '[data-kp-zone]', '#tiroir-sp:not([hidden]) .sp-lang', '.poignee .prise']
        .flatMap((s) => [...document.querySelectorAll(s)]).filter((e) => !e.classList.contains('tiroir') || peint(e)).map((e) => { const r = e.getBoundingClientRect(); return [r.left - 6, r.top - 6, r.width + 12, r.height + 12].map(Math.round); });
   // un tiroir entier ne compte que si le design le peint (sinon seule sa carte / jaquette arrête la souris)
      const k = JSON.stringify(z); if (k !== zonesAvant) { zonesAvant = k; T.core.invoke('zones', { z }); }
    }, 120);
    // on déplace la cassette en l'attrapant n'importe où, sauf sur un bouton
    svg.addEventListener('pointerdown', (e) => { if (e.button === 0 && libre(e.target)) window.__fen.glisser(e); /* le déplacement ne démarre qu'après 5 px : un clic ou un double-clic reste un clic */ });
    T.webview.getCurrentWebview().onDragDropEvent((ev) => {
      const p = ev.payload;
      const px = p.position && p.position.x / devicePixelRatio, py = p.position && p.position.y / devicePixelRatio;
      if (p.type === 'enter' || p.type === 'over') { $('#depot').hidden = false; marquerEcart(px, py); return; }
      $('#depot').hidden = true;
      if (p.type !== 'drop') { effacerEcart(); return; }
      marquerEcart(px, py); const g = ecartPl; effacerEcart();
      const sous = p.paths.filter((x) => /\.(srt|vtt)$/i.test(x)), sons = p.paths.filter((x) => !/\.(srt|vtt)$/i.test(x));
      if (sous.length && window.__kpSousTitres) window.__kpSousTitres(sous[0], sons.length > 0);   // un fichier de sous-titres glissé : il va sur la vidéo (en cours, ou celle glissée avec lui)
      if (!sons.length) return;
      if (g != null) enFile(() => ajouterChemins(sons, g, false, false));   // lâché dans la liste du tiroir playlist : le seul cas où on ajoute
      else enFile(() => ajouterChemins(sons, null, true, true));   // lâché ailleurs sur le lecteur : le nouveau son remplace la liste et se lance
    });
    // double-clic sur un ou plusieurs fichiers alors que KPlayer est ouvert. Windows lance un processus par fichier sélectionné :
    // les envois qui arrivent ensemble sont regroupés en un seul lot (sinon chacun vidait la liste et il ne restait qu'un mélange au hasard)
    let ouvertsEnAttente = [], tOuverts = 0;
    T.event.listen('kplayer-ouvrir', (e) => { ouvertsEnAttente.push(...[].concat(e.payload || [])); clearTimeout(tOuverts);
      tOuverts = setTimeout(() => { const lot = ouvertsEnAttente; ouvertsEnAttente = []; enFile(() => ajouterChemins(lot, null, true, true, true)); }, 350); });
  }

  // dans un navigateur (pas d'appli Windows) : on emporte quand même le lecteur en l'attrapant ailleurs que sur un bouton
  if (!T && !DASH) {   // (Dashboard : c'est l'épingle qui décide si la cassette bouge, et c'est la page du site qui la déplace)
    const EXCL2 = '.btn, .btn-zone, [role="button"], [data-kp-action], .trap-haut, .trap-bas, .poignee, .languette, input, a, button';
    let dx = 0, dy = 0;
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (e.target.closest && e.target.closest(EXCL2))) return;
      const x0 = e.clientX - dx, y0 = e.clientY - dy; let bouge = false;
      const move = (ev) => { if (!bouge && Math.hypot(ev.clientX - x0 - dx, ev.clientY - y0 - dy) < 5) return; bouge = true; dx = ev.clientX - x0; dy = ev.clientY - y0; lecteur.style.translate = dx + 'px ' + dy + 'px'; };
      const fin = () => { removeEventListener('pointermove', move, true); removeEventListener('pointerup', fin, true); if (bouge) { const av = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', av, true); setTimeout(() => removeEventListener('click', av, true), 80); } };
      addEventListener('pointermove', move, true); addEventListener('pointerup', fin, true);
    });
  }

  // textes fixes de la page : on garde le français d'origine et on affiche la langue choisie
  // les panneaux construits d'un coup (tiroir Spotify, bibliothèque, menu SELECT) sont écrits dans la langue du moment : on retrouve la phrase d'origine
  // (texte traduit -> clé française) puis on la traduit dans la nouvelle langue ; la langue change donc sous les yeux, sans rouvrir la fenêtre
  let langueAffichee = langue;
  const RACINES_I18N = '#tiroir-sp, .sp-biblio, .mn-em';
  function retraduire() {
    const tx = (LANGUES[langueAffichee] && LANGUES[langueAffichee].textes) || {}, rev = {}; for (const k in tx) rev[tx[k]] = k;
    const cle = (x) => (Object.prototype.hasOwnProperty.call(rev, x) ? rev[x] : x);
    document.querySelectorAll(RACINES_I18N).forEach((r) => {
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement && n.parentElement.closest('.sp-liste, script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
      for (let n; (n = w.nextNode());) { const x = n.nodeValue, c = x.trim(); if (!c) continue; const nv = t(cle(c)); if (nv !== c) n.nodeValue = x.replace(c, nv); }
      r.querySelectorAll('[title], [aria-label], [placeholder], [data-aide]').forEach((el) => {
        if (el.closest('.sp-liste')) return;
        for (const a of ['title', 'aria-label', 'placeholder', 'data-aide']) { const v = el.getAttribute(a); if (v) { const nv = t(cle(v)); if (nv !== v) el.setAttribute(a, nv); } }
      });
    });
    langueAffichee = langue;
    document.dispatchEvent(new CustomEvent('kplayer-langue'));   // la bibliothèque et le menu de la manette se redessinent
  }
  function appliquerLangue() {
    document.documentElement.lang = langue;
    $('#langue-txt').textContent = langue.toUpperCase();
    retraduire();
    document.querySelectorAll('[title], [aria-label], [data-i18n]').forEach((el) => {
      if (el.closest(RACINES_I18N)) return;   // ces panneaux sont retraduits plus haut
      for (const [a, k] of [['title', 'frTitre'], ['aria-label', 'frAria']]) { if (!el.hasAttribute(a)) continue; if (!el.dataset[k]) el.dataset[k] = el.getAttribute(a); el.setAttribute(a, t(el.dataset[k])); }
      if (el.hasAttribute('data-i18n')) { if (!el.dataset.frtxt) el.dataset.frtxt = el.textContent; el.textContent = t(el.dataset.frtxt); }
    });
    afficher(); majTags(); rendreListe(); majEtatLecture(); majVolume();
  }

  /* ---------- designs et langues en fichiers séparés : on les modifie sans recompiler ---------- */
  const lireJson = (url) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const lireTexte = (url) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  const json = (s) => { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  // une skin = un dossier : skin.css (obligatoire), skin.json, pochette.svg, skin.js et ses images (facultatifs)
  const EXTRA = {}; let pochetteDefaut = null, sortieSkin = null;
  const relatif = (f) => !/^([a-z]+:|\/|#)/i.test(f);
  // le numéro devant le nom n'est que la place dans le défilement (ordre du fichier skin.json, puis ordre alphabétique) : ajouter ou retirer un dossier renumérote tout seul
  function numeroter() {
    SKINS.sort((x, y) => (ORDRES[x] - ORDRES[y]) || x.localeCompare(y));
    SKINS.forEach((id, i) => { NOMS[id] = String(i + 1).padStart(2, '0') + ' · ' + (NOM_BRUT[id] || id); });
  }
  function poserSkin(id, css, chemin, meta, extra = {}) {
    css = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, q, f) => relatif(f) ? 'url("' + chemin(f) + '")' : m);
    let s = document.getElementById('skin-' + id);
    if (!s) { s = document.createElement('style'); s.id = 'skin-' + id; document.head.appendChild(s); }
    s.textContent = '[data-skin="' + id.replace(/"/g, '') + '"] {\n' + css + '\n}';
    if (!SKINS.includes(id)) SKINS.push(id);
    NOM_BRUT[id] = (meta && meta.nom) || id; ORDRES[id] = meta && +meta.ordre > 0 ? +meta.ordre : 1e6;   // le numéro affiché n'est que l'ordre de défilement (voir numeroter)
    numeroter();
    chargerPolices(id, extra.polices, chemin);
    EXTRA[id] = { meta, chemin, js: extra.js || null, decor: extra.decor ? pochetteSvg(extra.decor, chemin) : null, pochette: extra.pochette ? pochetteSvg(extra.pochette, chemin) : null };
  }
  /* Polices d'un design : tout fichier .ttf / .otf / .woff / .woff2 placé dans le dossier du design est chargé avec lui.
     Le nom de la police à utiliser dans skin.css / skin.svg est le nom du fichier sans extension (Orbitron.ttf -> font-family: "Orbitron"). */
  const EXT_POLICE = /\.(ttf|otf|woff2?)$/i, policesFaites = new Set();
  function chargerPolices(id, noms, chemin) {
    (noms || []).filter((n) => EXT_POLICE.test(n)).forEach((n) => {
      const famille = n.replace(/^.*[\\/]/, '').replace(EXT_POLICE, ''), cle = id + '/' + n; if (policesFaites.has(cle)) return; policesFaites.add(cle);
      try { const ff = new FontFace(famille, 'url("' + chemin(n) + '")', { weight: '100 900' }); ff.load().then((f) => document.fonts.add(f)).catch((e) => console.warn('police « ' + n + ' » du design « ' + id + ' »', e)); } catch (e) { console.warn('police', e); }
    });
  }
  // un .svg de pochette, prêt à être posé dans la page (ses images sont cherchées à côté du fichier)
  function pochetteSvg(txt, chemin) {
    return txt.replace(/<\?xml[^>]*>/, '').replace(/(\shref|\sxlink:href)=(["'])([^"']+)\2/gi, (m, a, q, f) => relatif(f) ? a + '="' + chemin(f) + '"' : m);
  }
  function poserPochette(txt) {
    const ancien = $('#pochette-vide'); if (!txt || !ancien) return;
    const boite = document.createElement('div'); boite.innerHTML = txt;
    const nv = boite.querySelector('svg'); if (!nv) return;
    nv.id = 'pochette-vide'; nv.classList.add('pochette-vide'); nv.setAttribute('aria-hidden', 'true');
    if (ancien.hasAttribute('hidden')) nv.setAttribute('hidden', '');
    ancien.replaceWith(nv);
  }
  // le design choisi : ses couleurs, sa pochette, son script
  function activerSkin(id) {
    if (sortieSkin) { try { sortieSkin(); } catch (e) { console.warn('skin.js (sortie)', e); } sortieSkin = null; }
    const x = EXTRA[id] || {};
    if (x.meta && x.meta.tiroirs) document.body.dataset.tiroirs = x.meta.tiroirs; else delete document.body.dataset.tiroirs;   // « fondu » : les tiroirs apparaissent en douceur
    if (x.meta && x.meta.infos) document.body.dataset.infos = x.meta.infos; else delete document.body.dataset.infos;   // la fiche du film choisie par le design (avant data-skin : celui-ci relance la fiche)
    document.body.dataset.skin = id;
    if (window.__kp && window.__kp.coins) window.__kp.coins(x.meta && x.meta.dimensions && x.meta.dimensions.coins);   // les trois arcs de redimensionnement suivent le corps du design
    if (window.__kp && window.__kp.afficheurs) window.__kp.afficheurs(x.meta && x.meta.afficheurs);   // les afficheurs du tiroir du haut propres à ce design (ou tous)
    geometrie(x.meta); poserDecor(x); disposer(x.meta);
    try { afficher(); } catch (e) { /* pas encore de morceau */ }   // les zones de texte ont peut-être changé
    poserPochette(x.pochette || pochetteDefaut);
    if (x.js) {
      try {
        const kp = { id, svg, audio, gsap: window.gsap, reduit, chemin: x.chemin, $, enLecture, actions, entreesImport, t,
          surLecture: (fn) => { const a = () => fn(true), b = () => fn(false); audio.addEventListener('play', a); audio.addEventListener('pause', b); fn(enLecture()); return () => { audio.removeEventListener('play', a); audio.removeEventListener('pause', b); }; } };
        const r = new Function('kp', '"use strict";\n' + x.js)(kp);
        if (typeof r === 'function') sortieSkin = r;
      } catch (e) { console.warn('skin.js de « ' + id + ' »', e); }
    }
  }
  async function chargerPerso() {
    for (const e of (await lireJson('skins/index.json')) || []) {
      const id = typeof e === 'string' ? e : e.id, fic = (typeof e === 'string' ? null : e.fichiers) || [], a = (f) => 'skins/' + id + '/' + f;
      const css = await lireTexte(a('skin.css')); if (css == null) continue;
      poserSkin(id, css, a, fic.includes('skin.json') ? await lireJson(a('skin.json')) : null,
        { js: fic.includes('skin.js') ? await lireTexte(a('skin.js')) : null, decor: fic.includes('skin.svg') ? await lireTexte(a('skin.svg')) : null, pochette: fic.includes('pochette.svg') ? await lireTexte(a('pochette.svg')) : null, polices: fic });
    }
    const pd = await lireTexte('images/pochette.svg'); if (pd) pochetteDefaut = pochetteSvg(pd, (f) => 'images/' + f);
    for (const code of (await lireJson('langues/index.json')) || []) { const l = await lireJson('langues/' + code + '.json'); if (l && l.textes) LANGUES[code] = l; }
    if (T) { // appli : les dossiers Documents\KPlayer2\skins, \langues et \images
      try {
        const p = await T.core.invoke('perso'), sep = p.racine.includes('\\') ? '\\' : '/'; // Windows : \ ; Mac : /
        const natif = (dir) => (f) => T.core.convertFileSrc(dir + sep + f.replace(/[\\/]/g, sep));
        for (const s of p.skins) poserSkin(s.id, s.css, natif(s.dossier), json(s.meta), { js: s.js, decor: s.decor, pochette: s.pochette, polices: s.polices });
        for (const l of p.langues) { const j = json(l.json); if (j && j.textes) LANGUES[l.code] = j; }
        if (p.pochette) pochetteDefaut = pochetteSvg(p.pochette, natif(p.racine + sep + 'images'));
      } catch (e) { /* ancienne version de l'appli : seulement les designs intégrés */ }
    }
    if (!LANGUES[langue]) langue = 'fr';
    const choisi = skApercu || localStorage.getItem('kplayer-skin');   // pas de design choisi (premier lancement) : le premier de la liste, Kalixy Lueur
    activerSkin(SKINS.includes(choisi) ? choisi : SKINS[0]);
    appliquerLangue();
    // au démarrage, le lecteur reste caché tant que le design enregistré n'est pas posé et la fenêtre à sa taille : il apparaît directement dans le bon design, en fondu
    try { await Promise.race([window.__kpAdapt, new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* la fenêtre garde sa taille */ }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.body.classList.remove('prepa');
      if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo(document.body, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out', clearProps: 'opacity' });
    }));
  }

  rendreListe(); afficher(); majTags(); majEtatLecture(); appliquerLangue();
  chargerPerso().catch((e) => { console.warn('chargement des designs', e); document.body.classList.remove('prepa'); });
  setTimeout(() => document.body.classList.remove('prepa'), 6000);   // sécurité : le lecteur finit toujours par apparaître

  /* ---------- Dashboard : la playlist = les chansons du site ; la cassette suit la chanson en cours ---------- */
  const duree = (s) => { const p = String(s || '').split(':').map(Number); return p.length === 2 && p.every(isFinite) ? p[0] * 60 + p[1] : 0; };
  let slugAvant = null;
  function synchro() {
    const m = DASH.modes(); st.alea = !!m.aleatoire; st.repete = m.repeter ? 2 : 0;
    $('#b-alea').classList.toggle('actif', st.alea); $('#b-repete').classList.toggle('actif', st.repete > 0); voir($('#rep1'), st.repete === 2);
    if (RENDU_DASH) { st.volume = 1; st.muet = false; } else { st.volume = audio.volume; st.muet = audio.muted; }   // (18/12) vidéos : volume à 100 %, jamais coupé
    placer(vol, st.muet ? 0 : st.volume);
    voir($('#hp-barre'), st.muet); $('#hp-onde').style.opacity = st.muet ? 0 : 1;
    const c = DASH.courante(), slug = c ? c.slug : null;
    if (slug === slugAvant) return; const premier = slugAvant === null; slugAvant = slug;
    const i = st.liste.findIndex((x) => x.slug === slug), ancien = st.idx; st.idx = i;
    if (!premier && ancien !== i && ancien >= 0) avance = 0.45;   // petit effet d'avance rapide quand la chanson change
    afficher(); rendreListe(); majTags(); majEtatLecture();
  }
  // Dashboard : la cassette est fixe (ni déplacée ni agrandie à la main) et prend la taille qui laisse toujours la place
  // aux tiroirs (pochette à gauche, playlist à droite, afficheur en haut) dans le cadre de l'accueil
  let zDash = 1;
  const hautDash = () => (M.h === M_DEFAUT.h ? 190 : M.h);   // la place de l'afficheur au-dessus (un design qui a ses propres marges les garde)
  const MX = () => { try { return parent.kalixyMixtape || null; } catch (e) { return null; } };
  function emprise() {   // la cassette et la place de ses tiroirs, dans le cadre (le cadre libre se réduit à ça)
    const r = lecteur.getBoundingClientRect(), z = zDash;
    return { x: r.left - (M.g + TIR) * z, y: r.top - hautDash() * z, w: (M.g + TIR + lecteur.offsetWidth + TIR + M.d) * z, h: (2 * hautDash() + lecteur.offsetHeight) * z };
  }
  function majEpingle() {   // l'épingle : allumée = lecteur fixe à sa place
    const mx = MX(), libre = !!(mx && mx.libre()), b = $('#b-premier'); if (!b) return;
    b.classList.toggle('actif', !libre); lecteur.classList.toggle('dash-libre', libre);
    const txt = libre ? 'Épingler le lecteur à sa place' : 'Désépingler : déplacer le lecteur dans la page';
    b.setAttribute('aria-label', txt); b.dataset.aide = txt; const ti = b.querySelector('title'); if (ti) ti.textContent = txt;
  }
  function epingleDash() {
    const mx = MX(); if (!mx) return; const libre = !mx.libre();
    mx.liberer(libre, libre ? emprise() : null); majEpingle();
    aide(libre ? 'Lecteur libre : attrape la cassette pour la déplacer' : 'Lecteur épinglé', null, null, 1800);
  }
  function glisserDash(e) {   // lecteur libre : on l'attrape par la coque (pas par un bouton, la playlist ou un tiroir) ; la page du site le fait suivre la souris
    const mx = MX(); if (!mx || !mx.libre() || e.button !== 0) return;
    if (e.target.closest('[tabindex], button, input, a, li, .poignee, .tiroir, #ecran, #pl-liste')) return;
    e.preventDefault(); const f = frameElement.getBoundingClientRect(); mx.commencer(e.clientX + f.left, e.clientY + f.top);
    const lache = () => { ['pointerup', 'mouseup'].forEach((t) => document.removeEventListener(t, lache)); mx.finir(); };
    document.addEventListener('pointerup', lache); document.addEventListener('mouseup', lache);
  }
  function ajusterDash() {
    if (!DASH) return;
    const lw = lecteur.offsetWidth, lh = lecteur.offsetHeight; if (!lw || !lh) return;
    const haut = hautDash(), w = M.g + TIR + lw + TIR + M.d, h = haut + lh + haut;   // même place en haut et en bas : la cassette reste centrée
    const z = Math.max(0.5, Math.min(1.35, innerWidth / w, innerHeight / h)); zDash = z;
    lecteur.style.transform = `scale(${z.toFixed(3)})`;
  }
  // (18/12/2026) tiroirs ouverts : lus sur l'accueil (kpEtat) et remis tels quels dans les vidéos (kpAppliquer)
  const tiroirOuvert = (id) => { const t = $(id); return (t.dataset.cible || (t.hidden ? 'ferme' : 'ouvert')) === 'ouvert'; };
  window.kpEtat = () => ({ tag: tiroirOuvert('#tiroir-tag'), pl: tiroirOuvert('#tiroir-pl'), vu: !!(window.__kp && __kp.ecran && __kp.ecran.estOuvert()) });
  window.kpAppliquer = (e) => {
    e = e || {};
    if (!!e.tag !== tiroirOuvert('#tiroir-tag')) tiroir('#tiroir-tag', '#b-tag');
    if (!!e.pl !== tiroirOuvert('#tiroir-pl')) tiroir('#tiroir-pl', '#b-pl');
    const E = window.__kp && __kp.ecran; if (E) { if (e.vu && !E.estOuvert()) E.ouvrir(); else if (!e.vu && E.estOuvert()) E.rentrer(); }
  };
  // contour de ce qui se voit (cassette + tiroirs ouverts), en pixels de la page du Dashboard : pour l'export K7 transparent
  window.kpZone = () => {
    const f = frameElement.getBoundingClientRect(), rs = [lecteur.getBoundingClientRect()];
    ['#tiroir-tag', '#tiroir-pl', '#ecran'].forEach((id) => { const el = $(id); if (el && !el.hidden) rs.push(el.getBoundingClientRect()); });
    const x1 = Math.min(...rs.map((r) => r.left)), y1 = Math.min(...rs.map((r) => r.top)), x2 = Math.max(...rs.map((r) => r.right)), y2 = Math.max(...rs.map((r) => r.bottom));
    return { x: f.left + x1, y: f.top + y1, w: x2 - x1, h: y2 - y1 };
  };
  function initDash() {
    addEventListener('resize', ajusterDash); ajusterDash();
    { const mx = MX(); if (mx && mx.libre()) mx.liberer(false); }   // (17/12) épingle retirée à la demande : la cassette reste toujours à sa place, centrée
    st.liste = DASH.liste().map((c) => ({ cle: c.slug, slug: c.slug, url: c.audio, nom: (c.base || c.titre) + '.mp3', chemin: '', abs: '',
      titre: c.titre, artiste: 'Kalixy', producteur: c.prod || '', album: c.album || '', annee: c.annee || '', format: 'MP3', genre: c.genre || '', piste: c.piste ? String(c.piste) : '', bpm: c.bpm || '',
      pochette: c.cover ? new URL(c.cover, parent.location.href).href : '', duree: duree(c.duree), illisible: false }));   // (chemins du site, pas du dossier kplayer)
    slugAvant = null; synchro();
    ['play', 'pause', 'loadstart', 'emptied', 'volumechange'].forEach((ev) => audio.addEventListener(ev, () => { synchro(); majEtatLecture(); }));
    setInterval(synchro, 700);   // (aléatoire / répéter changés depuis la barre du site)
  }

  /* ---------- reprise : à la réouverture, la cassette revient exactement où elle était ---------- */
  function sauver() {
    if (!st.pret || DASH) return; // pas avant d'avoir relu la session précédente (Dashboard : rien à garder)
    const m = st.liste[st.idx];
    localStorage.setItem('kplayer-session', JSON.stringify({
      chemins: st.liste.map((x) => x.abs).filter(Boolean), courant: m ? m.abs : '', pos: audio.currentTime || 0, nomPl: st.nomPl, nomPerso: !!st.nomPerso,
      volume: st.volume, muet: st.muet, alea: st.alea, repete: st.repete, restant: st.restant,
    }));
    localStorage.setItem('kplayer-demo-dans', st.liste.some((x) => x.demo) ? '1' : '0');   // le morceau de démo n'a pas de chemin sur le disque : on note seulement s'il est dans la liste
  }
  /* tout premier lancement : « Silver Medal » de Kalixy est déjà dans la playlist (chargé, pas lancé). Une seule fois : si on vide la playlist, il ne revient pas. */
  async function demoCalixi(ou = null) {   // ou : place dans la liste (0 = en tête, quand on le remet au lancement suivant)
    const r = await fetch('demo/Silver-Medal.mp3'); if (!r.ok) return;
    const f = new File([await r.blob()], 'Silver-Medal.mp3', { type: 'audio/mpeg' });
    localStorage.setItem('kplayer-demo', '1'); localStorage.setItem('kplayer-demo-dans', '1');
    const vide = !st.liste.length, pos = await ajouter([f], ou, null, { muet: true, ordre: true });
    if (pos != null && st.liste[pos]) st.liste[pos].demo = true;
    if (vide) charger(0, false);
  }
  async function restaurer(sansPos) {
    let s = null; try { s = JSON.parse(localStorage.getItem('kplayer-session')); } catch (e) { /* rien */ }
    if (!s) return;
    st.volume = typeof s.volume === 'number' ? s.volume : 1; st.muet = !!s.muet; st.alea = !!s.alea; st.repete = s.repete | 0; st.restant = !!s.restant;
    $('#b-alea').classList.toggle('actif', st.alea); $('#b-repete').classList.toggle('actif', st.repete > 0); voir($('#rep1'), st.repete === 2); majVolume();
    if (!T || !s.chemins || !s.chemins.length) return; // la maquette ne peut pas rouvrir les fichiers du disque
    const lot = await T.core.invoke('lister', { chemins: s.chemins }).catch(() => null);
    if (!lot || !lot.pistes.length) return;
    await ajouter(lot.pistes.map(fichierNatif), null, null, { ordre: true, muet: true });
    if (s.nomPl && s.nomPerso) { st.nomPl = s.nomPl; st.nomPerso = true; }   // seul un nom que tu as écrit toi-même est gardé : sinon, c'est toujours MIXTAPE
    let i = st.liste.findIndex((m) => s.courant && m.abs.toLowerCase() === s.courant.toLowerCase());
    charger(i < 0 ? 0 : i, false);
    if (!sansPos && i >= 0 && s.pos > 0) audio.addEventListener('loadedmetadata', () => { audio.currentTime = Math.min(s.pos, (audio.duration || s.pos) - 0.5); majTemps(); }, { once: true });
  }
  setInterval(() => { if (enLecture()) sauver(); }, 3000);
  audio.addEventListener('pause', sauver); addEventListener('pagehide', sauver);
  window.__kp = { quitter, st, majVolume, aide, lecturePause, suivant, precedent, t, defiler, arreter, charger, afficher, rendreListe, majTags, tiroir, svg, svgEl, enLecture }; // pont pour video.js (prototype)
  ['b-alea', 'b-repete', 'b-muet', 'b-temps'].forEach((id) => $('#' + id).addEventListener('click', () => setTimeout(sauver)));
  if (DASH) initDash();
  if (!DASH) (async () => { // un MP3 ouvert par double-clic passe devant la reprise : pas de retour à la seconde sauvée
    const args = T ? await T.core.invoke('args_depart').catch(() => []) : [];
    const ouverts = [].concat(args || []).filter(Boolean);
    if (/\.(mp4|m4v|mov|mkv|webm)$/i.test(ouverts[0] || '')) {   // lancé par une vidéo : le lecteur reste invisible jusqu'au plein écran, pour ne pas le voir passer (5 s au plus, si le fichier tarde)
      document.documentElement.classList.add('depart-video'); setTimeout(() => document.documentElement.classList.remove('depart-video'), 5000);
    }
    await restaurer(ouverts.length > 0).catch(() => {});
    st.pret = true;
    if (!ouverts.length && !st.liste.length && !localStorage.getItem('kplayer-demo')) await demoCalixi().catch(() => {});
    else if (!ouverts.length && localStorage.getItem('kplayer-demo-dans') === '1' && !st.liste.some((x) => x.demo)) await demoCalixi(0).catch(() => {});   // il était encore dans la liste : il revient (seul un retrait volontaire l'enlève)   // tout premier lancement : un morceau de démo, comme les lecteurs d'autrefois
    if (ouverts.length) enFile(() => ajouterChemins(ouverts, null, true, true, true));   // comme en cours de route : le fichier ouvert remplace la liste et se lance
  })();
  document.fonts && document.fonts.ready.then(() => afficher());
})();
