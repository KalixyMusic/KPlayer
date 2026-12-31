/* KPlayer — prototype « écran » (06-07/12/2026).
   Idée de base : #audio est un <video>. Un seul lecteur pour la musique et le film.
   - image dans le fichier  -> l'écran sort du haut, avec sa barre (position, volume, agrandir) ; le bouton aléatoire devient CC ;
   - pas d'image (musique)  -> le trapèze du haut sort un afficheur à LED ou deux VU-mètres.
   Dépend d'un petit pont dans app.js : window.__kp. */
(function () {
  'use strict';
  const $ = (s) => KPR.q(s);
  const NS = 'http://www.w3.org/2000/svg';
  const lecteur = $('#lecteur'), ecran = $('#ecran'), v = window.__kpDash ? parent.document.getElementById('audio') : $('#audio'), svg = $('#cassette'), K = window.__kp;   // Dashboard : le son du site
  const T = window.__TAURI__ || null;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // px du cadre qui restent cachés derrière la cassette (26 au début) : lus dans le CSS (« bottom » de l'écran), donc propres à chaque design
  const cacheDerriere = () => { const b = parseFloat(getComputedStyle(ecran).bottom); return isFinite(b) ? lecteur.offsetHeight - b : 26; };
  const ecartHaut = () => Math.max(0, -cacheDerriere());   // design avec une marge entre la manette et le tiroir : il part d'un peu plus bas
  const fmt = (s) => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x; };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  let ouvert = false, grand = false, video = false, ferme_a_la_main = false, minuterie = 0;

  /* ================= petit autocollant d'information ================= */
  let tOsd = 0;
  function osd(txt) {
    const o = $('#osd'); o.textContent = txt; o.hidden = false; clearTimeout(tOsd);
    if (window.gsap && !reduit) gsap.fromTo(o, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.2 });
    tOsd = setTimeout(() => { o.hidden = true; }, 1300);
  }

  /* ================= tiroir : sort du haut, depuis le trapèze ================= */
  const trap = $('#b-ecran');
  // pendant le glissement, on coupe ce qui est encore derrière la cassette
  const coupe = () => { ecran.style.clipPath = `inset(-40px -40px ${cacheDerriere() + gsap.getProperty(ecran, 'y')}px -40px)`; };
  function ouvrir(main) {
    if (main) ferme_a_la_main = false;
    if (ouvert) return; ouvert = true; trap.classList.add('ouvert');
    ecran.hidden = false; if (!video) { initAudio(); boucleVu(); }   // l'analyse du son ne sert que pour l'afficheur (pas pour un film)
    gsap.killTweensOf(ecran);
    gsap.fromTo(ecran, { y: ecran.offsetHeight + ecartHaut() }, { y: 0, duration: reduit ? 0.01 : 0.55, ease: 'back.out(1.1)', onStart: coupe, onUpdate: coupe, onComplete: () => { ecran.style.clipPath = ''; } });
  }
  function rentrer(main) {
    if (main) ferme_a_la_main = true;
    if (grand) quitterGrand(true);
    if (!ouvert) return; ouvert = false; trap.classList.remove('ouvert');
    gsap.killTweensOf(ecran);
    gsap.to(ecran, { y: ecran.offsetHeight + ecartHaut(), duration: reduit ? 0.01 : 0.35, ease: 'power2.in', onUpdate: coupe, onComplete: () => { ecran.hidden = true; ecran.style.clipPath = ''; } });
  }
  const basculer = () => (ouvert ? rentrer(true) : ouvrir(true));
  K.ecran = { ouvrir: () => ouvrir(true), rentrer: () => rentrer(true), estOuvert: () => ouvert };   // pour le tiroir Spotify (spotify.js)
  trap.addEventListener('click', (e) => { e.stopPropagation(); basculer(); });
  trap.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); basculer(); } });

  /* ================= vidéo ou musique ? ================= */
  function majMode() {
    const vue = ecran.querySelector('.ecran-vue'), h0 = (ouvert && !grand && !ecran.hidden) ? vue.offsetHeight : 0;   // hauteur avant le changement (pour la faire glisser en douceur)
    const etaitVideo = video; video = v.videoWidth > 0;
    if (video && !etaitVideo) ferme_a_la_main = false;      // on passe d'une musique à une vidéo : l'écran sort même s'il avait été rentré à la main (on peut le refermer ensuite)
    ecran.classList.toggle('audio', !video);
    $('#b-alea').dataset.aide = video ? 'Sous-titres et audio' : 'Aléatoire';
    document.body.classList.toggle('mode-video', video);
    $('#b-alea').classList.toggle('cc-on', video && sousTitresAffiches());
    veille();
    const direct = window.__kpDirect && K.st.idx >= 0; let enDirect = false; if (direct) window.__kpDirect = false;   // liste vide : c'est encore l'ancien fichier qui finit de se charger
    if (video && direct && !grand) { enDirect = true; pleinDirect(); }   // double-clic sur une vidéo : plein écran tout de suite
    else if (direct) document.documentElement.classList.remove('depart-video');
    if (video && !ferme_a_la_main && !enDirect) ouvrir(false);          // une vidéo : l'écran sort tout seul (sauf si on l'a rentré à la main)
    if (video) document.dispatchEvent(new CustomEvent('kplayer-film'));   // un film démarre : la bibliothèque Spotify doit lui céder la place
    if (!video && grand) {                                // plus d'image : on sort du grand écran en douceur (l'écran se replie vers la mixtape pendant que la pochette de la musique apparaît en fondu)
      quitterGrand(reduit);
      if (window.gsap && !reduit) { gsap.killTweensOf(vue); gsap.fromTo(vue, { opacity: 0 }, { opacity: 1, duration: 0.9, delay: 0.15, ease: 'power2.out', clearProps: 'opacity' }); }
    }
    if (video) attacherSousTitresDuFichier();
    // musique ↔ vidéo : l'écran est plus haut ou plus bas ; il grandit / rétrécit en douceur et le contenu apparaît en fondu, au lieu de sauter
    if (h0 && window.gsap && !reduit) {
      gsap.killTweensOf(vue); vue.style.height = ''; const h1 = vue.offsetHeight;
      if (Math.abs(h1 - h0) > 2) gsap.fromTo(vue, { height: h0, opacity: 0.1 }, { height: h1, opacity: 1, duration: 0.7, ease: 'power3.inOut', clearProps: 'height,opacity' });
    }
  }
  v.addEventListener('loadedmetadata', majMode);
  // le son se lit mais l'image est absente : le codec vidéo (souvent HEVC / H.265, ex. vidéos TikTok) n'est pas installé sous Windows
  v.addEventListener('loadeddata', () => { const m = K.st.liste[K.st.idx]; if (m && /\.(mp4|m4v|mov|mkv|webm)$/i.test(m.nom) && v.videoWidth === 0) K.aide(K.t(/Mac/i.test(navigator.platform) ? 'Image non lisible : codec vidéo non pris en charge par macOS' : 'Image non lisible : codec vidéo absent de Windows (HEVC ?)'), null, null, 4800); });
  v.addEventListener('error', () => {
    const m = K.st.liste[K.st.idx];
    if (m && /\.(mp4|m4v|mov|mkv|webm)$/i.test(m.nom)) K.aide(K.t('Codec non pris en charge') + ' (' + m.nom.split('.').pop().toUpperCase() + ')', null, null, 2800);
  });

  /* ================= barre intégrée au cadre : position, volume, agrandir ================= */
  const prog = $('#e-prog'), bulle = $('#e-bulle'), t0 = $('#e-t0'), t1 = $('#e-t1');
  let restant = false;                                  // clic sur le temps total : il devient le temps restant
  function majBarre() {
    const d = v.duration || 0, c = v.currentTime || 0;
    prog.style.setProperty('--p', d ? clamp(c / d) : 0);
    ecran.classList.toggle('longue', d >= 3600);      // durée en heures : les temps gagnent un peu de place
    const a = fmt(c), b = restant ? '-' + fmt(Math.max(0, d - c)) : fmt(d);
    if (t0.textContent !== a) t0.textContent = a; if (t1.textContent !== b) t1.textContent = b;
  }
  t1.addEventListener('click', () => { restant = !restant; majBarre(); });
  const fractionX = (ev, el) => { const r = el.getBoundingClientRect(); return clamp((ev.clientX - r.left) / r.width); };
  prog.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return; prog.setPointerCapture(e.pointerId);
    const f = (ev) => { if (v.duration) v.currentTime = fractionX(ev, prog) * v.duration; majBarre(); };
    f(e); const up = () => { prog.removeEventListener('pointermove', f); prog.removeEventListener('pointerup', up); };
    prog.addEventListener('pointermove', f); prog.addEventListener('pointerup', up);
  });
  prog.addEventListener('pointermove', (e) => { // temps au survol
    if (!v.duration) return; const p = fractionX(e, prog), r = prog.getBoundingClientRect();
    bulle.hidden = false; bulle.textContent = fmt(p * v.duration); bulle.style.left = p * r.width + 'px';
  });
  prog.addEventListener('pointerleave', () => { bulle.hidden = true; });

  // volume : une barre verticale au survol du haut-parleur ; synchronisée avec la cassette (même état dans app.js)
  const vol = $('#e-vol'), boite = $('#e-vol-boite');
  function majVolumeUI() {
    const m = v.muted || v.volume === 0;
    boite.style.setProperty('--v', m ? 0 : v.volume);
    $('#e-muet').classList.toggle('muet', m); $('#e-muet svg .e-barre').toggleAttribute('hidden', !m); $('#e-muet svg .e-onde').style.opacity = m ? 0 : 1;
  }
  v.addEventListener('volumechange', majVolumeUI); majVolumeUI();
  function reglerVolume(p) { K.st.volume = clamp(p); K.st.muet = false; K.majVolume(); }
  boite.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return; boite.setPointerCapture(e.pointerId); vol.classList.add('tire');
    const rail = boite.querySelector('.e-vol-rail'), f = (ev) => { const r = rail.getBoundingClientRect(); reglerVolume(1 - (ev.clientY - r.top) / r.height); };
    f(e); const up = () => { vol.classList.remove('tire'); boite.removeEventListener('pointermove', f); boite.removeEventListener('pointerup', up); };
    boite.addEventListener('pointermove', f); boite.addEventListener('pointerup', up);
  });
  $('#e-muet').addEventListener('click', () => { K.st.muet = !K.st.muet; K.majVolume(); });
  ecran.addEventListener('wheel', (e) => { if (!video || ecran.classList.contains('sp') || (e.target.closest && e.target.closest('.sp-biblio'))) return; e.preventDefault();   // la molette règle le volume seulement sur l'image du film : jamais sur la bibliothèque Spotify, qui défile
 reglerVolume(K.st.volume - Math.sign(e.deltaY) * 0.05); }, { passive: false });

  /* ================= sous-titres (.srt / .vtt) ================= */
  const stParNom = new Map();                     // nom de base -> URL du WebVTT
  const base = (nom) => nom.replace(/\.[^.]+$/, '').toLowerCase();
  const sousTitresAffiches = () => [...v.textTracks].some((t) => t.mode === 'showing');
  function majCC() { $('#b-alea').classList.toggle('cc-on', video && sousTitresAffiches()); }
  function attacher(url) {
    v.querySelectorAll('track').forEach((t) => t.remove());
    const tr = document.createElement('track'); tr.kind = 'subtitles'; tr.label = 'Sous-titres'; tr.srclang = 'fr'; tr.src = url; tr.default = true; v.appendChild(tr);
    tr.addEventListener('load', () => { tr.track.mode = 'showing'; majCC(); ligneSousTitres(); });
    tr.track.mode = 'showing'; majCC();
  }
  function attacherSousTitresDuFichier() {
    v.querySelectorAll('track').forEach((t) => t.remove()); majCC();
    const m = K.st.liste[K.st.idx]; const u = m && stParNom.get(base(m.nom)); if (u) attacher(u);
  }
  async function lireSousTitres(f) {
    const octets = new Uint8Array(await f.arrayBuffer());
    let txt;   // UTF-8 si le fichier en est, sinon l'« ANSI » de Windows (windows-1252), très courant pour les .srt français
    try { txt = new TextDecoder('utf-8', { fatal: true }).decode(octets); } catch (e) { txt = new TextDecoder('windows-1252').decode(octets); }
    txt = txt.replace(/^\uFEFF/, '').replace(/\r/g, '');
    if (!/^WEBVTT/.test(txt)) txt = 'WEBVTT\n\n' + txt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2'); // SRT -> WebVTT
    const url = URL.createObjectURL(new Blob([txt], { type: 'text/vtt' })); stParNom.set(base(f.name), url);
    const m = K.st.liste[K.st.idx]; if (video && m) { stParNom.set(base(m.nom), url); attacher(url); osd('Sous-titres chargés'); }
  }
  const ST = /\.(srt|vtt)$/i;
  // appli : un .srt glissé sur le lecteur arrive par son chemin (le système garde le glisser-déposer) ; app.js le passe ici (kplayer-sous-titres)
  window.__kpSousTitres = async (chemin, avecVideo) => {
    try {
      if (!T) return;
      await T.core.invoke('lister', { chemins: [chemin] });   // autorise la lecture de ce fichier (portée « asset »)
      const r = await fetch(T.core.convertFileSrc(chemin)); if (!r.ok) throw new Error(r.status);
      const nom = chemin.split(/[\\/]/).pop(), b = await r.arrayBuffer();
      await lireSousTitres({ name: nom, arrayBuffer: async () => b });   // glissé avec sa vidéo : rangé sous son nom, il s'accroche dès que la vidéo du même nom démarre
      if (!avecVideo && !video) K.aide(K.t('Sous-titres prêts : ils s’afficheront avec la vidéo du même nom'), null, null, 2600);
    } catch (e) { K.aide(K.t('Impossible de lire ces sous-titres'), null, null, 2200); }
  };
  const gererFichiers = (liste) => [...liste].filter((f) => ST.test(f.name)).forEach(lireSousTitres);
  document.addEventListener('drop', (e) => gererFichiers(e.dataTransfer ? e.dataTransfer.files : []), true);
  // en capture et en copiant la liste : app.js vide le champ juste après avoir lu les fichiers
  $('#choix').addEventListener('change', (e) => gererFichiers([...e.target.files]), true);
  const choixST = document.createElement('input'); choixST.type = 'file'; choixST.accept = '.srt,.vtt'; choixST.hidden = true; document.body.appendChild(choixST);
  choixST.addEventListener('change', () => { gererFichiers(choixST.files); choixST.value = ''; });
  const textesDispo = () => [...v.textTracks].filter((t) => t.kind === 'subtitles' || t.kind === 'captions');
  v.textTracks.addEventListener('change', majCC); v.textTracks.addEventListener('addtrack', majCC);

  /* ---- le bouton CC ouvre une étiquette : sous-titres (déjà dans la vidéo, ou un fichier) et piste audio (langues) ---- */
  // deux vignettes (autocollants) à gauche du rebord : sous-titres en haut, audio en bas
  const mkMenu = (id) => { const m = document.createElement('div'); m.id = id; m.className = 'menu menu-cc'; m.hidden = true; m.setAttribute('role', 'menu'); document.body.appendChild(m); return m; };
  const mcc = mkMenu('menu-cc'), mau = mkMenu('menu-audio');
  const menusOuverts = () => !mcc.hidden || !mau.hidden;
  const fermerMenuCC = () => { mcc.hidden = true; mau.hidden = true; majTitrePause(); };
  function menuCC() {
    mcc.replaceChildren(); mau.replaceChildren();
    const sec = (m, t) => { const p = document.createElement('p'); p.className = 'titre-sec'; p.textContent = t; m.appendChild(p); };
    const item = (m, txt, coche, fn) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = txt; b.classList.toggle('coche', !!coche); b.addEventListener('click', () => { fermerMenuCC(); fn(); }); m.appendChild(b); };
    const nom = (t, i, pre) => t.label || t.language || (pre + ' ' + (i + 1));
    sec(mcc, 'Sous-titres');
    const tt = textesDispo(), actif = tt.find((t) => t.mode === 'showing');
    item(mcc, 'Aucun', !actif, () => { tt.forEach((t) => { t.mode = 'hidden'; }); majCC(); osd('Sous-titres coupés'); });
    tt.forEach((t, i) => item(mcc, nom(t, i, 'Sous-titres'), t === actif, () => { tt.forEach((x) => { x.mode = x === t ? 'showing' : 'hidden'; }); majCC(); osd('Sous-titres : ' + nom(t, i, 'Sous-titres')); }));
    item(mcc, 'Ouvrir un fichier…', false, () => choixST.click());
    sec(mau, 'Audio');
    const at = v.audioTracks;                       // les langues de la vidéo, quand le moteur de la page les expose
    if (at && at.length > 1) {
      for (let k = 0; k < at.length; k++) item(mau, nom(at[k], k, 'Piste'), at[k].enabled, () => { for (let j = 0; j < at.length; j++) at[j].enabled = j === k; osd('Audio : ' + nom(at[k], k, 'Piste')); });
    } else {
      const b = document.createElement('button'); b.type = 'button'; b.disabled = true; b.textContent = 'Une seule piste audio'; mau.appendChild(b);
    }
    mcc.hidden = false; mau.hidden = false; majTitrePause();
    // à gauche du rebord (grand) ou de la cassette (normal) ; l'audio au ras du bas, les sous-titres juste au-dessus
    const bord = (grand ? $('#rebord') : lecteur).getBoundingClientRect(), bas = grand ? $('.ecran-barre').getBoundingClientRect().top - 12 : bord.bottom - 24;
    const wa = mau.offsetWidth, ha = mau.offsetHeight, ws = mcc.offsetWidth, hs = mcc.offsetHeight, x = bord.left - 18;
    const ya = Math.max(8, bas - ha), ys = Math.max(8, ya - 24 - hs);
    mau.style.left = Math.max(8, x - wa) + 'px'; mau.style.top = ya + 'px';
    mcc.style.left = Math.max(8, x - ws) + 'px'; mcc.style.top = ys + 'px';
    const droit = !!window.KPMenuDroit;   // un design peut demander des étiquettes bien droites (pas inclinées)
    if (!reduit) { gsap.fromTo(mau, { scale: 0.85, opacity: 0, rotation: droit ? 0 : 3 }, { scale: 1, opacity: 1, rotation: droit ? 0 : 1, duration: 0.3, ease: 'back.out(1.6)' });
      gsap.fromTo(mcc, { scale: 0.85, opacity: 0, rotation: droit ? 0 : -4 }, { scale: 1, opacity: 1, rotation: droit ? 0 : -1.5, duration: 0.3, delay: 0.05, ease: 'back.out(1.6)' }); }
  }
  const ouvrirOuFermerCC = () => (menusOuverts() ? fermerMenuCC() : menuCC());
  // sous-titres : remontés au-dessus de la barre quand elle est visible, un peu plus bas quand elle est rétractée
  function ligneSousTitres() {
    const l = !grand ? 'auto' : (lecteur.classList.contains('repos') ? -2 : -4);
    [...v.textTracks].forEach((t) => { if (t.cues) [...t.cues].forEach((c) => { try { c.snapToLines = true; c.line = l; } catch (e) {} }); });
  }
  document.addEventListener('pointerdown', (e) => { if (menusOuverts() && !e.target.closest('.menu-cc, #b-alea, [data-act="cc"]')) fermerMenuCC(); }, true);
  // le carré « aléatoire » de la cassette devient « CC » pour une vidéo (la cassette ne change pas de forme)
  svgEl('text', { class: 'cc-txt', x: 220.5, y: 477, 'text-anchor': 'middle' }, $('#b-alea')).textContent = 'CC';
  const alea = $('#b-alea');
  alea.addEventListener('click', (e) => { if (!video) return; e.stopImmediatePropagation(); e.stopPropagation(); ouvrirOuFermerCC(alea); }, true);
  alea.addEventListener('keydown', (e) => { if (!video || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopImmediatePropagation(); ouvrirOuFermerCC(alea); }, true);

  /* ================= étiquettes au survol : toujours le ruban adhésif de la cassette, jamais l'infobulle du système ================= */
  { const tt = trap.querySelector('title'); if (tt) { trap.dataset.aide = tt.textContent; tt.remove(); } }
  let survolAide = null, attAide = 0;
  const bulleEl = document.getElementById('bulle');
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest && e.target.closest('#ecran [title], #ecran [data-aide], #mini-barre [title], #b-ecran[data-aide], .poignee[data-aide]'); if (!el || el === survolAide) return;
    if (el.hasAttribute('title')) { el.dataset.aide = el.getAttribute('title'); el.removeAttribute('title'); }
    survolAide = el; clearTimeout(attAide); const px = e.clientX, py = e.clientY;
    attAide = setTimeout(() => { const r = el.getBoundingClientRect(); if (el.classList.contains('poignee')) { const L = lecteur.getBoundingClientRect(), T = trap.getBoundingClientRect(); K.aide(el.dataset.aide, L.left + L.width / 2, T.top - 6, 0); }   // les poignées : l'étiquette se pose au-dessus de la cassette, centrée, comme « Écran / afficheur »
      else if (r.width > 220) K.aide(el.dataset.aide, px, py - 14, 0); else K.aide(el.dataset.aide, r.left + r.width / 2, el.classList.contains('fen-croix') ? r.top + 7 : r.top - 6, 0); }, 450);   // réduire et fermer, tout en haut : l'étiquette passe en dessous sans les toucher
        // grande surface (afficheur) : l'étiquette se pose au pointeur
  });
  document.addEventListener('pointerout', (e) => {
    if (!survolAide || survolAide.contains(e.relatedTarget)) return;
    survolAide = null; clearTimeout(attAide); if (bulleEl.dataset.survol) bulleEl.hidden = true;
  });
  document.addEventListener('click', (e) => { if (survolAide && survolAide.contains(e.target)) { clearTimeout(attAide); if (bulleEl.dataset.survol) bulleEl.hidden = true; } }, true);

  /* ================= grand écran ================= */
  function bascule(instant, fondu) {   // fondu : la fenêtre change de taille en même temps (détacher / refermer) : un fondu, jamais un étirement de l'image
    const avant = ecran.getBoundingClientRect();
    fermerMenuCC(); lecteur.classList.toggle('grand', grand); ligneSousTitres(); majTitrePause();
    ['#e-grand', '#e-agrandir'].forEach((s) => {   // un seul geste, deux boutons : celui de l'image (normal) et celui de la barre (grand)
      const b = $(s); b.title = grand ? 'Réduire' : 'Agrandir'; b.setAttribute('aria-label', b.title);
      b.querySelector('path').setAttribute('d', grand ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
    });
    majDet();   // en fenêtre, le bouton de la barre devient « plein écran » (il ne ramène plus à la cassette)
    gsap.killTweensOf(ecran); ecran.style.clipPath = '';
    if (instant || reduit) { gsap.set(ecran, { clearProps: 'transform' }); return; }
    if (fondu) { gsap.set(ecran, { clearProps: 'transform' }); gsap.killTweensOf(lecteur); gsap.fromTo(lecteur, { opacity: 0 }, { opacity: 1, duration: 0.45, delay: 0.2, ease: 'power2.out', clearProps: 'opacity' }); return; }
    const apres = ecran.getBoundingClientRect();
    gsap.fromTo(ecran, { x: avant.left - apres.left, y: avant.top - apres.top, scaleX: avant.width / apres.width, scaleY: avant.height / apres.height, transformOrigin: '0 0' },
      { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.5, ease: 'power3.inOut', clearProps: 'transform' });
  }
  // plein écran « Windows » : dans l'appli, la fenêtre passe en plein écran ; dans le navigateur, l'API plein écran de la page
  const MIN_FEN = [640, 400];   // la fenêtre vidéo détachée ne rétrécit pas plus que ça (appli PC)
  let fenetre = false, memoFen = null;   // fenêtré : le plein écran est provisoirement réduit à 70 % de l'écran (pour retrouver ses autres fenêtres)
  // la place du lecteur avant la vidéo ; gardée aussi sur le disque : si on ferme depuis la vidéo, il se rouvre où il était
  function retenir(s, p) { memoFen = { s, p, l: new T.dpi.LogicalSize(s.width / (devicePixelRatio || 1), s.height / (devicePixelRatio || 1)) }; localStorage.setItem('kplayer-retour', JSON.stringify({ x: p.x, y: p.y })); }
  function pleinEcran(oui) {
    try {
      if (T) {
        const w = T.window.getCurrentWindow();
        w.setFullscreen(oui).then(async () => { if (!oui) { try { await w.setMinSize(null); } catch (e) {} } if (!oui && memoFen) { const mf = memoFen; memoFen = null; await w.setPosition(mf.p).catch(() => {}); await w.setSize(mf.l || mf.s).catch(() => {}); } if (!oui && !grand) localStorage.removeItem('kplayer-retour'); }).catch(() => {});   // à la sortie : la cassette retrouve sa taille et sa place
      }
      else if (oui && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else if (!oui && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch (e) {}
  }
  const bDet = $('#e-detacher-b');   // dans la barre, entre le volume et « réduire » : détacher la vidéo (plein écran → fenêtre) ; dans la fenêtre il la remet en plein écran
  const D_REDUIRE = 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', D_AGRANDIR = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
  const libelleHaut = (id, txt, nom) => { const b = document.getElementById(id); if (!b) return; delete b.dataset.aide; delete b.dataset.frTitre; delete b.dataset.frAria; if (txt) b.dataset.aide = K.t(txt); b.removeAttribute('title'); b.setAttribute('aria-label', K.t(txt || nom)); };   // un design peut retirer ces info-bulles (KPRetour vide)
  document.addEventListener('kplayer-langue', () => majDet());
  function majDet() { const g = $('#e-grand'), t = grand && fenetre ? 'Plein écran' : grand ? 'Réduire' : 'Agrandir'; g.title = t; g.setAttribute('aria-label', t); libelleHaut('fen-reduire', window.KPRetour === undefined ? 'Renvoyer la vidéo dans le K-Player' : window.KPRetour, 'Réduire'); libelleHaut('fen-croix', window.KPRetour === '' ? '' : 'Fermer le K-Player', 'Fermer'); g.querySelector('path').setAttribute('d', grand && !fenetre ? D_REDUIRE : D_AGRANDIR); }
  const pasDeFenetre = () => K.aide('La fenêtre détachée existe dans l’appli Windows', null, null, 2400);   // dans un navigateur, la page ne peut pas ouvrir de fenêtre : le bouton reste visible (pour voir le design) et le dit
  bDet.addEventListener('click', (e) => { e.stopPropagation(); if (!T) return pasDeFenetre(); if (!fenetre) fenetreOnOff(true); });
  const ratioFilm = () => (v.videoWidth > 0 && v.videoHeight > 0 ? v.videoWidth / v.videoHeight : 0);
  let hMaxFen = 0;   // hauteur utile de l'écran (logique) : un film vertical (TikTok) ne doit pas imposer une fenêtre plus haute que l'écran
  const minFen = (r) => { if (!(r > 0)) return MIN_FEN; let iw = Math.max(360, 330 * r); if (hMaxFen && iw / r + 68 > hMaxFen) iw = Math.max(120, (hMaxFen - 68) * r); return [Math.round(iw + 68), Math.round(iw / r + 68)]; };   // taille minimale de la fenêtre pour ce format : l'image garde au moins 360 px de large, et jamais déformée (un film vertical reste haut et étroit)
  async function tailleFen(centrer) {   // fenêtre détachée : au format du film, dans 70 % de l'écran ; la taille minimale suit le format
    if (!T) return; const w = T.window.getCurrentWindow(), m = await T.window.currentMonitor(); if (!m) return;
    const zu = m.workArea || m; hMaxFen = Math.floor(zu.size.height / (m.scaleFactor || 1) * 0.9);   // 90 % de la hauteur utile (barre des tâches / menus exclues)
    const f = devicePixelRatio || 1, r = ratioFilm(), mn = minFen(r), mg = 68 * f;
    const p0 = await w.outerPosition(), s0 = await w.innerSize();
    await w.setMinSize(new T.dpi.LogicalSize(mn[0], mn[1])).catch(() => {});
    let FW = Math.max(Math.round(zu.size.width * 0.7), Math.min(960, zu.size.width)), FH = Math.max(Math.round(zu.size.height * 0.7), Math.min(600, zu.size.height));
    if (r > 0) { let iw = Math.min(FW - mg, (FH - mg) * r); iw = Math.max(iw, (mn[0] - 68) * f); FW = Math.round(iw + mg); FH = Math.round(iw / r + mg); }
    await w.setSize(new T.dpi.PhysicalSize(FW, FH));
    if (centrer) await w.center(); else await w.setPosition(new T.dpi.PhysicalPosition(Math.round(p0.x + (s0.width - FW) / 2), Math.round(p0.y + (s0.height - FH) / 2)));   // un autre film pendant la fenêtre : on garde le même centre
  }
  document.addEventListener('kplayer-film', () => { if (fenetre && T) tailleFen(false).catch(() => {}); });   // un nouveau film dans la fenêtre : elle prend son format
  async function fenetreOnOff(o) {
    fenetre = o; lecteur.classList.toggle('fenetre', o); majDet();
    if (o && ficheOuverte) ficheOnOff(false);   // en fenêtre, le bouton « i » disparaît : la cassette VHS en 3D ne se montre qu'en plein écran
    try {
      if (T) {
        const w = T.window.getCurrentWindow();
        if (o) {
          await w.setFullscreen(false); await tailleFen(true);   // 70 % de l'écran, au format du film
        } else await w.setFullscreen(true);
      } else if (o) { if (document.fullscreenElement) await document.exitFullscreen(); else { quitterGrand(); return; } }   // F11 (plein écran du navigateur) : la page ne peut pas redimensionner la fenêtre, on revient à la mixtape avec l'écran vidéo ouvert
      else if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    } catch (e) {}
    reveiller();
  }
  let cinema = false, ficheOuverte = false;               // cinéma : plein écran, barre cachée
  async function pleinDirect() {   // la vidéo lancée par un double-clic s'ouvre en plein écran, sans passer par le tiroir ; « réduire » ramène au lecteur, tiroir sorti
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    if (window.__fen) await Promise.race([window.__fen.prete.catch(() => {}), pause(2000)]);
    for (let i = 0; i < 60 && document.body.classList.contains('prepa'); i++) await pause(50);   // au démarrage : le design d'abord
    if (video && !grand && mini) { basculerMini(); await pause(600); }   // la miniature reprend d'abord sa taille
    if (video && !grand) { ferme_a_la_main = false; ouvrir(false); allerGrand(true); }
    document.documentElement.classList.remove('depart-video');
  }
  function allerGrand(fondu) {
    if (!video) return; grand = true; fenetre = false; lecteur.classList.remove('fenetre'); bascule(false, fondu); reveiller();
    if (T) { const w = T.window.getCurrentWindow(); Promise.all([w.innerSize(), w.outerPosition()]).then(([s, p]) => { retenir(s, p); }).catch(() => {}).finally(() => pleinEcran(true)); }   // on retient la taille et la place de la cassette
    else pleinEcran(true);
  }
  function quitterGrand(instant) { if (!grand) return; const etaitFen = fenetre; grand = false; cinema = false; fenetre = false; lecteur.classList.remove('fenetre'); if (ficheOuverte) ficheOnOff(false); clearTimeout(minuterie); lecteur.classList.remove('repos'); bascule(instant, etaitFen); pleinEcran(false); }
  const grandOuPetit = () => (grand ? quitterGrand() : allerGrand());
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && grand && !fenetre) quitterGrand(); }); // Échap dans le navigateur
  $('#e-grand').addEventListener('click', () => { if (grand && fenetre) fenetreOnOff(false); else grandOuPetit(); });   // dans la fenêtre : « plein écran » ; la croix seule renvoie à la cassette
  $('#e-agrandir').addEventListener('click', (e) => { e.stopPropagation(); grandOuPetit(); });
  async function detacher() {   // de la cassette directement à la fenêtre vidéo détachée (sans passer par le plein écran)
    if (!video || grand || !T) return; grand = true; fenetre = false; lecteur.classList.remove('fenetre'); bascule(false, true); reveiller();
    try { const w = T.window.getCurrentWindow(), [s, p] = await Promise.all([w.innerSize(), w.outerPosition()]); retenir(s, p); } catch (e) {}   // on retient la taille et la place de la cassette : la croix l'y ramène
    await fenetreOnOff(true);
  }
  $('#e-detacher').addEventListener('click', (e) => { e.stopPropagation(); if (!T) return pasDeFenetre(); detacher(); });

  /* ---- rebord (plein écran) : les cinq boutons de la cassette en miniature, branchés sur les mêmes actions ---- */
  const rb = $('#rebord'), rbRep = rb.querySelector('[data-act="rep"]'), rbLect = $('#rb-lect'), rbLectBtn = rb.querySelector('[data-act="lect"]');
  function majRebord() {
    const lect = !v.paused && !v.ended;
    rbLect.setAttribute('d', lect ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'); rbLectBtn.classList.toggle('actif', lect);
    rbRep.dataset.m = K.st.repete; rbRep.classList.toggle('actif', K.st.repete > 0);
    rb.querySelector('[data-act="cc"]').classList.toggle('actif', sousTitresAffiches());
  }
  rb.addEventListener('click', (e) => {
    const b = e.target.closest('.rb-btn'); if (!b) return; const a = b.dataset.act;
    if (a === 'prec') { K.precedent(); window.__aideCote = 'g'; K.aide('Précédent', null, null, 1400); }
    else if (a === 'suiv') { K.suivant(false); window.__aideCote = 'd'; K.aide('Suivant', null, null, 1400); }
    else if (a === 'lect') K.lecturePause();
    else if (a === 'rep') { window.__aideCote = 'd'; $('#b-repete').dispatchEvent(new MouseEvent('click', { bubbles: true })); setTimeout(majRebord); }
    else if (a === 'cc') ouvrirOuFermerCC(b);
    reveiller();
  });
  v.addEventListener('play', majRebord); v.addEventListener('pause', majRebord); v.textTracks.addEventListener('change', majRebord); majRebord();

  // clic : pause ; double-clic : grand/petit (le clic est retardé pour ne pas faire « pause, lecture » avant le double-clic)
  let tClic = 0;
  v.addEventListener('click', () => { clearTimeout(tClic); tClic = setTimeout(() => (v.paused ? v.play() : v.pause()), 230); });
  v.addEventListener('dblclick', () => { clearTimeout(tClic); if (!grand) allerGrand(); else fenetreOnOff(!fenetre); });   // double-clic : plein écran ; encore un : on le réduit à 70 % de l'écran (provisoire) ; encore un : plein écran
  /* ---- fenêtre vidéo détachée (le plein écran réduit) : on la déplace en tirant l'image, on la redimensionne par les quatre coins, la croix la renvoie dans la cassette ---- */
  { const vue = ecran.querySelector('.ecran-vue');
    const croix = document.createElement('button'); croix.type = 'button'; croix.className = 'fen-croix'; croix.id = 'fen-croix'; 
    const red = document.createElement('button'); red.type = 'button'; red.className = 'fen-croix fen-reduire'; red.id = 'fen-reduire';   // à gauche de la croix : retour au lecteur
    red.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + D_REDUIRE + '"/></svg>'; vue.appendChild(red);
    red.addEventListener('click', (e) => { e.stopPropagation(); quitterGrand(); });
    croix.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>'; vue.appendChild(croix); majDet();
    croix.addEventListener('click', (e) => { e.stopPropagation(); if (!T) quitterGrand(); K.quitter(true); });   // la croix ferme le lecteur, comme partout ailleurs
    const arcFen = (cx, cy, r, a0, a1) => { const p = (a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)].map((x) => x.toFixed(1)); const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
    const CF = { nw: [34, 34, 190, 260], ne: [0, 34, 280, 350], sw: [34, 0, 100, 170], se: [0, 0, 10, 80] };   // les mêmes trois petits arcs orangés que les coins de la cassette : centrés sur le coin de l'image, dans la marge transparente autour
    Object.keys(CF).forEach((c) => { const [cx, cy, a0, a1] = CF[c], i = document.createElement('i'); i.className = 'fen-coin'; i.dataset.c = c; i.dataset.aide = 'Tirer pour changer la taille';
      i.innerHTML = '<svg viewBox="0 0 34 34" aria-hidden="true">' + [9, 16, 23].map((r) => `<path d="${arcFen(cx, cy, r, a0 + 4, a1 - 4)}"/>`).join('') + '</svg>'; ecran.appendChild(i);
      i.addEventListener('pointerdown', (e) => { if (e.button !== 0 || !fenetre || !window.__fen) return; e.preventDefault(); e.stopPropagation(); i.classList.add('tire'); const fin = () => { i.classList.remove('tire'); removeEventListener('pointerup', fin, true); }; addEventListener('pointerup', fin, true); window.__fen.redim(e, c, minFen(ratioFilm()), ratioFilm()); }); });   // les proportions du film sont verrouillées pendant le tirage
    v.addEventListener('pointerdown', (e) => { if (e.button === 0 && fenetre && window.__fen) window.__fen.glisser(e); });   // tirer l'image déplace la fenêtre (un simple clic reste « pause »)
    ecran.querySelector('.ecran-barre').addEventListener('pointerdown', (e) => { if (e.button === 0 && fenetre && window.__fen && e.target.closest('.ecran-barre') === e.currentTarget && !e.target.closest('button, .e-prog, .e-vol, input')) window.__fen.glisser(e); });
  }
  function cinemaOnOff(o) {
    cinema = o; clearTimeout(minuterie);
    if (o) { lecteur.classList.add('repos'); ligneSousTitres(); majTitrePause(); } else reveiller();
  }
  // en cinéma, la barre ne revient que si la souris descend tout en bas de l'écran
  lecteur.addEventListener('pointermove', (e) => {
    if (!cinema || menusOuverts()) return;
    const bas = e.clientY > innerHeight - 110, cache = lecteur.classList.contains('repos');
    if (bas && cache) { lecteur.classList.remove('repos'); ligneSousTitres(); }
    else if (!bas && !cache) { lecteur.classList.add('repos'); ligneSousTitres(); }
  });

  /* ---- vitesse de lecture et fiche du film (plein écran) ---- */
  const bInfo = $('#e-info');
  const fiche = document.createElement('aside'); fiche.className = 'fiche-film'; fiche.hidden = true; ecran.appendChild(fiche);
  /* ================= pochette VHS : la boîte du CodePen « VHS Tape (3D) » de Matthew Simpson (mêmes dimensions : 300 × 570, épaisseur 76), refaite ici ================= */
  // en repos, la pochette est plate (2D) : l'effet 3D n'existe que pendant qu'elle tourne. Un clic sur la pochette la fait changer de face.
  let EP = 38;   // épaisseur / 2 de la boîte (la VHS : 38 ; un module de design peut en choisir une autre)
  const faceDe = (i) => ({ z: i < 2 ? -EP : -150, a: [0, 180, 270, 90][i] });   // face, dos, étiquette, tranche (valeurs du CodePen)
  const PALETTES = {
    creme: { m: 'bandes', fb: '#faf3de', ft: '#1c1a17', c: ['#fdca32', '#fe5e20', '#f91e27', '#bd1e40', '#702245'] },
    lueur: { m: 'sphere', fb: '#1a130d', ft: '#f4efe6', c: ['#ffd27a', '#ff8a2a', '#e0561f', '#a8341a', '#5e1f14'] },
    phosphore: { m: 'grille', fb: '#0b120d', ft: '#5dff95', c: ['#5dff95', '#35d975', '#1aa557', '#117a40', '#0a4f2a'] },
    glace: { m: 'strata', fb: '#eef4fa', ft: '#1f2d44', c: ['#7fc4ee', '#3d9ad6', '#2c6fae', '#1f4a80', '#16335a'] },
    neon: { m: 'helix', fb: '#1a1029', ft: '#f6e9ff', c: ['#ff3ea5', '#ff7ac8', '#9b5cff', '#4d2a8a', '#2a1550'] },
    'noir-rouge': { m: 'fleche', fb: '#1a1a1a', ft: '#f2f2f2', c: ['#ffb347', '#ec1d25', '#b3121a', '#7d0d13', '#4a080c'] },
    pastel: { m: 'apex', fb: '#fff8f0', ft: '#3d3552', c: ['#f28fad', '#f7b6a0', '#ffd89a', '#b9a9dc', '#8fc7e8'] },
    blanc: { m: 'fleche', fb: '#ffffff', ft: '#111111', c: ['#5b8bff', '#2f6bff', '#1d4fd1', '#12378f', '#0a1f5c'] },
    givre: { m: 'apex', fb: '#eef7ff', ft: '#16203a', c: ['#7fd3ff', '#9ab8ff', '#c3a8ff', '#ffa8e0', '#a8f0e0'] },
    sakura: { m: 'bandes', fb: '#fffaf6', ft: '#3e1c2d', c: ['#f7a8c0', '#ec7ea0', '#c2185b', '#8c1244', '#5a0c2c'] },
    vhs: { m: 'helix', fb: '#120a22', ft: '#f4ecd6', c: ['#ff3d9a', '#ff8ad0', '#27358f', '#5d6be0', '#2a1a5a'] },
    'cassette-vhs': { m: 'bandes', fb: '#f4ecd6', ft: '#27358f', c: ['#ff3d9a', '#ffb43d', '#3dd6ff', '#27358f', '#5a2d8f'] }
  };   // un modèle de pochette et ses couleurs pour chaque design (inspirés de pochettes VHS d'époque, sans marque)
  let iFace = 0, angleC = 0, zC = -38, coverEl = null, vhsEl = null, tweenFace = null;
  const poser = () => { if (coverEl) coverEl.style.transform = 'translateZ(' + zC + 'px) rotateY(' + angleC + 'deg)'; };
  function tournerVers(i) {
    const cible = faceDe(i); let delta = (((cible.a - angleC) % 360) + 540) % 360 - 180; if (delta === -180) delta = 180;   // le plus court chemin
    const a0 = angleC, z0 = zC, a1 = a0 + delta; iFace = i;
    if (tweenFace) tweenFace.kill();
    if (reduit || !window.gsap) { angleC = a1; zC = cible.z; poser(); vhsEl.dataset.f = iFace; return; }
    vhsEl.style.perspective = '1000px'; vhsEl.dataset.f = '';
    const p = { t: 0 };
    tweenFace = gsap.to(p, { t: 1, duration: 1.1, ease: 'power3.inOut', onUpdate: () => { angleC = a0 + delta * p.t; zC = z0 + (cible.z - z0) * p.t; poser(); },
      onComplete: () => { angleC = a1; zC = cible.z; poser(); vhsEl.style.perspective = 'none'; vhsEl.dataset.f = iFace; } });   // à l'arrêt : plat
  }
  // la pochette tient dans la fenêtre : elle rétrécit si l'écran est bas ou étroit, et se centre au-dessus du lecteur quand l'écran est étroit
  function ajusterFiche() {
    const bas = parseFloat(getComputedStyle(fiche).bottom) || 71, etroit = innerWidth <= 960, zone = fiche.offsetParent || document.documentElement;
    const largeur = zone.clientWidth, hauteur = zone.clientHeight;   // la zone de l'écran vidéo (et non la fenêtre : elle peut avoir des marges)
    const s = Math.min(etroit ? 0.58 : 1, Math.max(0.3, (hauteur - bas - 20) / (+fiche.dataset.h || 570)), Math.max(0.3, (largeur - 24) / 300));   // écran étroit : boîtier nettement plus petit
    fiche.style.setProperty('--s', s); fiche.style.setProperty('--lx', etroit ? (largeur - 300 * s) / 2 / 1 + 'px' : '28px');
  }
  addEventListener('resize', () => { if (ficheOuverte) ajusterFiche(); });
  // fiche fournie par le design (window.KPInfos[nom]) : même mécanique que la pochette VHS (face, dos, tranches, rentrer, tourner)
  function monterModule(MI, c) {
    const r = MI(c), cover = r.cover, el = c.el, vhs = c.sub(el('div', 'vhs'), cover, c.encoche('d'), c.encoche('g'));
    const basculer = () => { if (r.plat) return; if (iFace === 0 || iFace === 1) tournerVers(iFace === 0 ? 1 : 0); };
    cover.addEventListener('click', basculer);
    const hint = () => { const h = el('button', 'kv-tourne'); h.type = 'button'; h.setAttribute('aria-label', K.t('Tourner la pochette')); h.title = K.t('Tourner la pochette');
      h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5"/></svg>'; h.addEventListener('click', (e) => { e.stopPropagation(); basculer(); }); return h; };
    r.front.append(hint()); r.back.append(hint());
    EP = r.ep || 38; if (iFace < 2) zC = -EP;
    fiche.textContent = ''; fiche.append(vhs); fiche.dataset.m = r.mod || 'module'; fiche.dataset.h = r.h || 570; fiche.style.setProperty('--ep', EP + 'px'); if (r.entree) fiche.dataset.entree = r.entree; else delete fiche.dataset.entree;
    coverEl = cover; vhsEl = vhs; vhs.style.perspective = 'none'; vhs.dataset.f = iFace; poser(); ajusterFiche();
  }
  function remplirFiche() {
    const m = K.st.liste[K.st.idx]; if (!m) return;
    const o = m.fichier ? m.fichier.size : 0, ext = (m.nom.match(/\.(\w+)$/) || [, ''])[1].toUpperCase(), d = v.duration || 0, titre = m.titre || m.nom;
    const poids = !o ? '—' : o > 1e9 ? (o / 1e9).toFixed(2) + ' Go' : (o / 1e6).toFixed(1) + ' Mo', debit = o && d ? (o * 8 / d / 1e6).toFixed(1) + ' Mb/s' : '—';
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const sub = (par, ...enfants) => { enfants.forEach((x) => par.append(x)); return par; };
    const logo = (h, cls) => { const l = el('span', 'kv-logo' + (cls ? ' ' + cls : ''), 'VHS'); l.style.setProperty('--h', h + 'px'); return l; };
    const kp = (h) => { const l = el('span', 'kv-kp'); l.setAttribute('role', 'img'); l.setAttribute('aria-label', 'KPlayer'); l.style.setProperty('--h', h + 'px'); return l; };   // le logo KPlayer (de la couleur du texte du modèle)
    const pal = PALETTES[document.body.dataset.skin] || PALETTES.creme, mod = pal.m;
    const bandes = () => sub(el('div', 'kv-mid'), ...['yellow', 'orange', 'red', 'magenta', 'purple'].map((c) => el('div', 'stripes stripes--' + c)));
    const fin = () => sub(el('div', 'kv-mid kv-fin'), ...[0, 1, 2, 3, 4].map((i) => el('span')));   // dos des modèles à décor : cinq filets de couleur
    const dTxt = fmt(d), decor = () => {   // le décor du modèle, à la place des bandes sur la face
      const m = el('div', 'kv-mid kv-deco kv-deco--' + mod);
      if (mod === 'strata') m.append(sub(el('div', 'kv-strata'), ...[0, 1, 2, 3, 4].map(() => el('span'))));
      else if (mod === 'grille') { const g = el('span', 'kv-gros', dTxt); g.style.fontSize = (dTxt.length <= 4 ? 104 : dTxt.length === 5 ? 84 : 58) + 'px'; m.append(g, sub(el('div', 'kv-fin-h'), ...[0, 1, 2, 3, 4].map(() => el('i')))); }
      else if (mod === 'helix') m.append(el('span', 'kv-bille'), el('span', 'kv-tri'));
      else m.append(el('span', 'kv-forme'));
      return m;
    };
    const face = (cls, ...e) => sub(el('div', 'tape-cover__face tape-cover__face--' + cls), ...e);
    const encoche = (cote) => { const b = el('button', 'kv-encoche kv-encoche--' + cote); b.type = 'button'; b.setAttribute('aria-label', K.t('Rentrer la pochette')); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + 'M15 6l-6 6 6 6' + '"/></svg>'; b.addEventListener('click', (e) => { e.stopPropagation(); ficheOnOff(false); }); return b; };
    const MI = window.KPInfos && window.KPInfos[document.body.dataset.infos || ''];
    if (MI) { monterModule(MI, { el, sub, kp, face, encoche, titre, d, dTxt, ext, poids, debit, res: v.videoWidth + '×' + v.videoHeight, haut: v.videoHeight || 0, K }); return; }   // le design apporte sa propre fiche (cartouche, disquette…)
    // face : KPLAYER · durée et format · titre
    const fTitre = el('p', 'frontdetails__text frontdetails__text--type kv-titre', titre);
    const front = face('front',
      sub(el('div', 'tape-cover__topsection'),
        sub(el('div', 'frontbrand'), sub(el('p', 'frontbrand__text'), kp(36)), el('p', 'kv-meta', fmt(d) + (ext ? ' · ' + ext : ''))),
        sub(el('div', 'frontdetails'), fTitre)),
      mod === 'bandes' ? bandes() : decor(),
      sub(el('div', 'tape-cover__bottomsection'),
        sub(el('div', 'frontbottomdetails'), logo(32, 'frontbottomdetails--logo'),
          sub(el('div', 'frontbottomdetails--textbox'), el('p', 'frontbottomdetails--text frontbottomdetails--texttop', 'video cassette'), el('p', 'frontbottomdetails--text', 'video recording and playback'), el('p', 'frontbottomdetails--text', 'enregistrement et lecture du video'))))
      );
    // dos : le tableau Mode / Time devient Durée, Résolution, Poids, Format
    const ligne = (cells, haut) => sub(el('div', 'backbrand__rectablerow'), ...cells.map((c) => sub(el('div', 'backbrand__rectablecell'), el('p', 'backbrand__rectabletext' + (haut ? ' kv-th' : ''), c))));
    const bt = (n) => { const p = el('p', 'backdetails__text'); p.append('\u25A0 ' + n); return p; };
    const back = face('back',
      sub(el('div', 'tape-cover__topsection tape-cover__topsection--alignlow'),
        sub(el('div', 'backbrand'), sub(el('div', 'backbrand__rectable'), ligne([K.t('Durée'), K.t('Résolution'), K.t('Poids'), K.t('Format')], true), ligne([fmt(d), v.videoWidth + '×' + v.videoHeight, poids, ext || '—'], false))),
        sub(el('div', 'backdetails'), logo(32, 'backdetails__logo'), sub(el('div', 'backdetails__textbox'), bt('This videocassette can be used with any video cassette player or recorder displaying the mark VHS'), bt('Cette vidéocassette peut être utilisée avec tous les magnétoscopes possédant le repère VHS')))),
      mod === 'bandes' ? bandes() : fin(),
      sub(el('div', 'tape-cover__bottomsection'), sub(el('div', 'backbottomdetails'),
        sub(el('div', 'backbottomdetails__left'), el('p', 'backbottomdetails__lefttext kv-ell', titre)),
        sub(el('div', 'backbottomdetails__right'), el('p', 'backbottomdetails__righttext', debit), sub(el('p', 'backbottomdetails__righttext kv-kp-p'), kp(11)))))
      );
    // tranche
    const spine = face('left',
      sub(el('div', 'tape-cover__topsection'), sub(el('div', 'spinebrand'), el('p', 'spinebrand__text', 'tape')),
        sub(el('div', 'spinedetails'), sub(el('div', 'spinedetails__text spinedetails__text--left'), el('p', 'spinedetails__line', 'dynamic')), sub(el('div', 'spinedetails__text spinedetails__text--right'), el('p', 'spinedetails__type', 't-120')))),
      bandes(), sub(el('div', 'tape-cover__bottomsection'), logo(30, 'spine-bottom-logo')));   // la tranche reste celle d'origine : à l'époque, on n'écrivait que sur l'étiquette
    // la cassette à l'intérieur : seule la face étiquette (côté droit) se voit, avec le titre
    const tape = sub(el('div', 'vhs-tape'), el('div', 'vhs-tape__face vhs-tape__face--front'), el('div', 'vhs-tape__face vhs-tape__face--back'),
      sub(el('div', 'vhs-tape__face vhs-tape__face--right'), el('div', 'vhs-tape__labelbuffer vhs-tape__labelbuffer--top'), sub(el('div', 'vhs-tape__label'), el('p', 'vhs-tape__labeltext kv-fit', titre)), el('div', 'vhs-tape__labelbuffer vhs-tape__labelbuffer--bottom')),
      el('div', 'vhs-tape__face vhs-tape__face--left'));
    const cover = sub(el('div', 'tape-cover'), front, back, spine, face('top'), face('bottom'), tape), vhs = sub(el('div', 'vhs'), cover, encoche('d'), encoche('g'));   // les boutons « retrait » sont posés sur l'encoche (le découpage de la face les cacherait dedans)
    const basculer = () => { if (iFace === 0 || iFace === 1) tournerVers(iFace === 0 ? 1 : 0); };   // un clic : on voit le dos, puis de nouveau la face (jamais les tranches)
    cover.addEventListener('click', basculer);
    const hint = () => { const h = el('button', 'kv-tourne'); h.type = 'button'; h.setAttribute('aria-label', K.t('Tourner la pochette')); h.title = K.t('Tourner la pochette');
      h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5"/></svg>'; h.addEventListener('click', (e) => { e.stopPropagation(); basculer(); }); return h; };
    front.append(hint()); back.append(hint());
    EP = 38; delete fiche.dataset.h; delete fiche.dataset.entree; fiche.style.removeProperty('--ep'); if (iFace < 2) zC = -EP;
    fiche.textContent = ''; fiche.append(vhs); fiche.dataset.m = mod; fiche.style.setProperty('--fb', pal.fb); fiche.style.setProperty('--ft', pal.ft); pal.c.forEach((c, i) => fiche.style.setProperty('--c' + i, c)); coverEl = cover; vhsEl = vhs; vhs.style.perspective = 'none'; vhs.dataset.f = iFace; poser();
    ajusterFiche();   // petite fenêtre : la pochette rétrécit pour tenir
  }
  // texte « responsive » : si le titre est trop long pour sa place, il est écrit plus petit (jamais en dessous de 10 px), pour entrer toujours dans l'espace prévu
  function ajusterTextes() {
    fiche.querySelectorAll('.kv-fit').forEach((t) => {
      const max = parseFloat(t.dataset.max || getComputedStyle(t).fontSize); t.dataset.max = max; t.style.fontSize = max + 'px';
      const vertical = t.classList.contains('kv-spine-titre'), place = vertical ? t.clientHeight : parseFloat(t.dataset.place || 330);
      let tail = vertical ? t.scrollHeight : t.scrollWidth, s = max;
      while (tail > place + 1 && s > 10) { s -= 1; t.style.fontSize = s + 'px'; tail = vertical ? t.scrollHeight : t.scrollWidth; }
    });
  }
  new MutationObserver(() => { if (ficheOuverte) { remplirFiche(); defilerTitres(); requestAnimationFrame(ajusterTextes); } }).observe(document.body, { attributes: true, attributeFilter: ['data-skin'] });
  const defilerTitres = () => requestAnimationFrame(() => fiche.querySelectorAll('.kv-titre').forEach((t) => K.defiler(t)));
  let tlSeq = null;
  function ficheOnOff(o) {
    ficheOuverte = o === undefined ? !ficheOuverte : o; bInfo.classList.toggle('actif', ficheOuverte); reveiller(); majTitrePause();   // l'étiquette du titre s'efface pendant que la pochette est ouverte
    gsap.killTweensOf(fiche); if (tweenFace) tweenFace.kill(); if (tlSeq) tlSeq.kill(); const d = reduit ? 0 : 1;
    const sortie = () => gsap.to(fiche, { xPercent: -135, opacity: 0, duration: 0.55 * d, ease: 'power3.in', onComplete: () => { fiche.hidden = true; fiche.querySelectorAll('.kv-titre').forEach((t) => K.arreter(t)); } });
    const sortieDouce = () => gsap.to(fiche, { xPercent: 0, y: 14, opacity: 0, duration: 0.45 * d, ease: 'power2.in', onComplete: () => { fiche.hidden = true; gsap.set(fiche, { y: 0 }); fiche.querySelectorAll('.kv-titre').forEach((t) => K.arreter(t)); } });   // fiche d'un design : elle s'efface en douceur
    if (ficheOuverte) {   // elle arrive de la gauche côté étiquette (de profil), puis se tourne toute seule sur la face
      iFace = 2; angleC = 270; zC = -150; remplirFiche(); fiche.hidden = false; defilerTitres(); requestAnimationFrame(ajusterTextes);
      if (fiche.dataset.entree === 'fondu') {   // la fiche du design apparaît en douceur, déjà de face (pas de glissement, pas de demi-tour)
        iFace = 0; angleC = 0; zC = -EP; poser(); vhsEl.dataset.f = 0;
        if (reduit) { gsap.set(fiche, { xPercent: 0, y: 0, opacity: 1 }); return; }
        tlSeq = gsap.timeline().fromTo(fiche, { xPercent: 0, y: 14, opacity: 0 }, { xPercent: 0, y: 0, opacity: 1, duration: 0.7, ease: 'power2.out' }, 0); return;
      }
      if (reduit) { gsap.set(fiche, { xPercent: 0, opacity: 1 }); tournerVers(0); return; }
      tlSeq = gsap.timeline().fromTo(fiche, { xPercent: -135, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.8, ease: 'power3.out' }, 0).add(() => tournerVers(0), 1.0);
    } else {   // à la fermeture : elle se met d'abord sur la tranche, puis repart hors de l'écran
      if (fiche.dataset.entree === 'fondu') { sortieDouce(); return; }
      if (reduit || iFace === 3) { sortie(); return; }
      tournerVers(3); tlSeq = gsap.timeline().add(sortie, 1.35);
    }
  }
  bInfo.addEventListener('click', () => ficheOnOff());

  // en grand, le rebord de la cassette redescend après quelques secondes de lecture et remonte dès que la souris bouge
  function reveiller() {
    if (cinema) return;
    if (lecteur.classList.contains('repos')) { lecteur.classList.remove('repos'); ligneSousTitres(); }    // tout réapparaît : barre, rebord, vis
    clearTimeout(minuterie);
    if (grand) minuterie = setTimeout(function attente() {
      if (!grand || v.paused || menusOuverts() || ficheOuverte) return;   // la pochette est visible : la barre reste
      if (document.querySelector('.ecran-barre:hover, .fen-croix:hover, #rebord:hover, .titre-pause:hover, #ecran .vc:hover, .menu-cc:hover')) { minuterie = setTimeout(attente, 600); return; }   // souris sur un panneau : rien ne bouge
      lecteur.classList.add('repos'); ligneSousTitres(); majTitrePause();
    }, 1000);   // tout se rétracte vite, puis en douceur
    majTitrePause();
  }
  // en pause, une petite étiquette au-dessus du rebord rappelle le titre ; elle s'efface quand les vignettes CC s'ouvrent
  const titreP = $('#titre-pause');
  function majTitrePause() {
    const m = K.st.liste[K.st.idx];
    const oui = !!(grand && video && !ficheOuverte && v.paused && m && !menusOuverts() && !lecteur.classList.contains('repos') && document.getElementById('bulle').hidden);
    if (oui) titreP.textContent = m.titre || m.nom || '';
    titreP.hidden = !oui;
  }
  v.addEventListener('loadedmetadata', majTitrePause);
  new MutationObserver(majTitrePause).observe(document.getElementById('bulle'), { attributes: true, attributeFilter: ['hidden'] });   // le titre s'efface pendant qu'une autre étiquette est posée au même endroit
  // les vis du bas : design précédent (gauche) / suivant (droite)
  [['3', 'v-skin-prec', 'Design précédent'], ['4', 'v-skin-suiv', 'Design suivant']].forEach(([n, id, t]) => {
    const vis = ecran.querySelectorAll('.vc')[n - 1]; vis.setAttribute('aria-label', t); vis.setAttribute('role', 'button'); vis.tabIndex = 0;
    const go = () => { document.getElementById(id).dispatchEvent(new MouseEvent('click', { bubbles: true })); reveiller(); };
    // même ruban adhésif que le reste du lecteur (pas d'infobulle du système)
    const bulleAide = document.getElementById('bulle'); let att = 0;
    if (window.gsap) {   // comme les vis de la cassette : un tour et demi au survol, retour en douceur
      vis.addEventListener('pointerenter', () => gsap.to(vis, { '--t': 540, duration: 1.4, ease: 'power3.inOut', overwrite: true }));
      vis.addEventListener('pointerleave', () => gsap.to(vis, { '--t': 0, duration: 1, ease: 'power3.inOut', overwrite: true }));
    }
    vis.addEventListener('pointerenter', () => { att = setTimeout(() => { const r = vis.getBoundingClientRect(); K.aide(t, r.left + r.width / 2, r.top - 6, 0); }, 450); });
    vis.addEventListener('pointerleave', () => { clearTimeout(att); if (bulleAide.dataset.survol) bulleAide.hidden = true; });
    vis.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(att); go(); });
    vis.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  document.addEventListener('pointermove', reveiller);
  // après un clic à la souris, un bouton ne garde pas le focus : Espace et les flèches reviennent à la vidéo (avant : Espace « recliquait » le dernier bouton)
  document.addEventListener('pointerup', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && e.pointerType !== '' && !b.closest('input, textarea')) setTimeout(() => b.blur(), 0); }, true);

  /* ================= écran de veille : pas de mise en veille pendant un film ================= */
  let verrou = null, demande = null;   // demande : la demande de verrou en cours (deux appels rapprochés ne prennent plus deux verrous, dont un jamais rendu)
  async function veille() {
    try {
      if (demande) await demande.catch(() => {});
      if (video && !v.paused && !verrou && navigator.wakeLock) {
        demande = navigator.wakeLock.request('screen'); const l = await demande; demande = null;
        verrou = l; l.addEventListener('release', () => { if (verrou === l) verrou = null; });
        if (!video || v.paused) { await l.release(); verrou = null; }   // la vidéo s'est arrêtée pendant la demande
      }
      else if ((!video || v.paused) && verrou) { const l = verrou; verrou = null; await l.release(); }
    } catch (e) { demande = null; verrou = null; }
  }
  v.addEventListener('play', () => { veille(); reveiller(); }); v.addEventListener('pause', () => { veille(); reveiller(); }); v.addEventListener('ended', veille);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') veille(); });

  /* ================= raccourcis clavier : espace, flèches, Échap (le reste n'est pas utile) ================= */
  document.addEventListener('keydown', (e) => {
    reveiller();
    if (e.key === 'Escape' && menusOuverts()) { fermerMenuCC(); return; }   // Échap ferme d'abord l'étiquette CC
    if (e.key === 'Escape' && mini) { basculerMini(); return; }          // puis ressort du mode minimisé
    if (e.key === 'Escape' && grand) { quitterGrand(); return; }          // puis sort du plein écran, même si un bouton a gardé le focus
    const c = e.target; if (c.closest && c.closest('input, textarea, button, [role="button"], select')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const saut = (s) => { if (v.duration) { v.currentTime = clamp(v.currentTime + s, 0, v.duration); majBarre(); } };   // pas d'autocollant : la barre et le temps bougent déjà
    switch (e.key) {
      case ' ': e.preventDefault(); K.lecturePause(); break;
      case 'ArrowLeft': e.preventDefault(); saut(e.shiftKey ? -15 : -5); break;
      case 'ArrowRight': e.preventDefault(); saut(e.shiftKey ? 15 : 5); break;
      case 'ArrowUp': e.preventDefault(); reglerVolume(K.st.volume + 0.05); break;
      case 'ArrowDown': e.preventDefault(); reglerVolume(K.st.volume - 0.05); break;
      case 'Escape': if (grand) quitterGrand(); break;
    }
  });

  /* ================= afficheur de la musique : LED segmentées ou VU-mètres ================= */
  const cv = $('#vu'), g = cv.getContext('2d');
  const MODES = ['retro', 'barres', 'rond', 'ambre', 'cuivre', 'bleu', 'or', 'creme', 'gris', 'led'];   // les afficheurs, dans l'ordre du clic
  let ctx = null, anL, anR, anF, freq, tL, tR, modeVu = 0, enBoucle = false, coul = null, nCoul = 0;
  // (18/12/2026) vidéo fabriquée par le Dashboard : pas de son joué, image par image. Les analyseurs sont remplacés par des
  // « faux » qui lisent le MP3 décodé au temps de l'image (window.__kpT) : mêmes calculs que Web Audio (fenêtre de Blackman,
  // lissage, échelle -100 … -30 dB), donc tous les afficheurs (aiguilles, LED, barres…) bougent comme en vrai.
  function analyseursRendu() {
    let L = null, R = null, sr = 44100;
    window.__kpSonPret = false;
    fetch(v.currentSrc || v.src).then((r) => r.arrayBuffer()).then((buf) => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 44100).decodeAudioData(buf))
      .then((ab) => { sr = ab.sampleRate; L = ab.getChannelData(0); R = ab.numberOfChannels > 1 ? ab.getChannelData(1) : L; })
      .catch(() => {}).then(() => { window.__kpSonPret = true; });
    const T = () => window.__kpT || 0;
    const N = 1024, fen = new Float32Array(N); for (let i = 0; i < N; i++) fen[i] = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N);
    const re = new Float32Array(N), im = new Float32Array(N), lisse = new Float32Array(N / 2);
    function fft() { // radix 2, sur place
      for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let len = 2; len <= N; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
        for (let i = 0; i < N; i += len) { let cr = 1, ci = 0;
          for (let k = 0; k < len / 2; k++) { const u = i + k, w = u + len / 2, xr = re[w] * cr - im[w] * ci, xi = re[w] * ci + im[w] * cr;
            re[w] = re[u] - xr; im[w] = im[u] - xi; re[u] += xr; im[u] += xi; const n = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = n; } } }
    }
    let dernier = -1;
    const temps = (d) => (buf) => { const i0 = Math.floor(T() * sr) - buf.length; for (let i = 0; i < buf.length; i++) { const k = i0 + i; buf[i] = d() && k >= 0 && k < d().length ? d()[k] : 0; } };
    const faux = (d) => ({ fftSize: N, frequencyBinCount: N / 2, smoothingTimeConstant: 0.6, getFloatTimeDomainData: temps(d),
      getByteFrequencyData(out) {
        const t = T();
        if (t !== dernier) { dernier = t; const i0 = Math.floor(t * sr) - N;
          for (let i = 0; i < N; i++) { const k = i0 + i, x = L && k >= 0 && k < L.length ? (L[k] + R[k]) / 2 : 0; re[i] = x * fen[i]; im[i] = 0; }
          fft(); for (let q = 0; q < N / 2; q++) lisse[q] = 0.6 * lisse[q] + 0.4 * Math.hypot(re[q], im[q]) / N; }
        for (let q = 0; q < out.length; q++) out[q] = Math.max(0, Math.min(255, Math.floor(255 * (20 * Math.log10(lisse[q] || 1e-12) + 100) / 70)));
      } });
    anL = faux(() => L); anR = faux(() => R); anF = faux(() => L);
    freq = new Uint8Array(N / 2); tL = new Float32Array(N); tR = new Float32Array(N);
    ctx = { state: 'running', resume() {}, currentTime: 0 };
  }
  function initAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    if (window.__kpRendu) return analyseursRendu();
    try {
      const ext = window.__kpDash && parent.kalixySon ? parent.kalixySon() : null; if (window.__kpDash && !ext) return;   // Dashboard : le son du site n'a qu'une prise, on écoute la sienne
      ctx = ext ? ext.ac : new (window.AudioContext || window.webkitAudioContext)();
      const src = ext ? ext.src : ctx.createMediaElementSource(v), sep = ctx.createChannelSplitter(2);
      anL = ctx.createAnalyser(); anR = ctx.createAnalyser(); anF = ctx.createAnalyser();
      anL.fftSize = anR.fftSize = 1024; anF.fftSize = 1024; anF.smoothingTimeConstant = 0.6;
      if (!ext) src.connect(ctx.destination); src.connect(sep); sep.connect(anL, 0); sep.connect(anR, 1); src.connect(anF);
      freq = new Uint8Array(anF.frequencyBinCount); tL = new Float32Array(anL.fftSize); tR = new Float32Array(anR.fftSize);
    } catch (e) { ctx = null; }
  }
  v.addEventListener('play', () => { if (ctx && ctx.state === 'suspended') ctx.resume(); });
  // rien ne joue (ni fichier, ni Spotify) : le moteur audio se met en pause au bout de 5 s, il ne consomme plus de processeur
  let tSusp = 0; const enSommeil = () => { clearTimeout(tSusp); tSusp = setTimeout(() => { if (ctx && !window.__kpDash && v.paused && !synT && ctx.state === 'running') ctx.suspend().catch(() => {}); }, 5000); };
  v.addEventListener('pause', enSommeil); v.addEventListener('ended', enSommeil);
  /* VU-mètres pour Spotify : le son protégé ne passe pas dans la page, on injecte un signal de rythme (grave en pulsation, médiums et aigus irréguliers) dans les mêmes analyseurs */
  let syn = null, synT = 0;
  K.vuSynth = (oui) => {
    if (!oui) { clearInterval(synT); synT = 0; if (syn) { const t0 = ctx.currentTime, sy = syn; syn = null; [sy.b, sy.m, sy.h].forEach((n) => n.gain.setTargetAtTime(0, t0, 0.08)); setTimeout(() => { try { sy.s.stop(); sy.s.disconnect(); } catch (e) {} }, 400); } return; }   // le bruit s'éteint en douceur puis s'arrête vraiment (avant : il tournait toute la journée)
    initAudio(); if (!ctx || synT) return;
    if (!syn) {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
      const mix = ctx.createGain(), gL = ctx.createGain(), gR = ctx.createGain();
      const voie = (type, f, q) => { const fl = ctx.createBiquadFilter(), g2 = ctx.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g2.gain.value = 0; s.connect(fl); fl.connect(g2); g2.connect(mix); return g2; };
      syn = { s, b: voie('lowpass', 160, 0.7), m: voie('bandpass', 1400, 0.6), h: voie('highpass', 6000, 0.7), L: gL, R: gR };
      mix.connect(anF); mix.connect(gL); mix.connect(gR); gL.connect(anL); gR.connect(anR); s.start();
    }
    synT = setInterval(() => {
      if (!ctx) return; const t0 = ctx.currentTime, ph = (performance.now() % 560) / 560, kick = ph < 0.18 ? 1 : 0, r = Math.random;
      syn.b.gain.setTargetAtTime(0.6 + 4.2 * kick * (0.7 + 0.3 * r()), t0, 0.02);
      syn.m.gain.setTargetAtTime(0.3 + 1.1 * r() * (ph > 0.5 && ph < 0.6 ? 1.6 : 1), t0, 0.03);
      syn.h.gain.setTargetAtTime(0.12 + 0.5 * r() * ((ph * 2) % 1 < 0.2 ? 1.5 : 0.5), t0, 0.02);
      syn.L.gain.setTargetAtTime(0.85 + 0.3 * r(), t0, 0.05); syn.R.gain.setTargetAtTime(0.85 + 0.3 * r(), t0, 0.05);
    }, 55);
  };
  // un design peut avoir ses propres afficheurs (skin.json : "afficheurs": ["led", ...]) : le premier est celui de départ, le clic ne passe que de l'un à l'autre. Sans la liste : tous (les designs de cassette).
  let permis = null;
  let noms = []; const PERSO = {};   // afficheurs fournis par un design (skin.js) : nom → fonction qui dessine une image
  const calcPermis = () => { const idx = noms.map((n) => MODES.indexOf(String(n))).filter((i) => i >= 0); permis = idx.length ? idx : null; if (permis && !permis.includes(modeVu)) modeVu = permis[0]; };
  K.afficheurs = (liste) => { noms = Array.isArray(liste) ? liste : []; calcPermis(); };
  K.nouvelAfficheur = (nom, fn) => {   // fn({ g, W, H, freq, c }) dessine une image sur le canvas g ; le premier de la liste du design devient l'afficheur de départ
    if (!MODES.includes(nom)) MODES.push(nom); PERSO[nom] = fn; calcPermis(); if (noms[0] === nom) modeVu = MODES.indexOf(nom);
    return () => { delete PERSO[nom]; const i = MODES.indexOf(nom); if (i >= 0) MODES.splice(i, 1); calcPermis(); if (!permis) modeVu = Math.min(modeVu, MODES.length - 1); };
  };
  cv.addEventListener('click', () => { if (permis) modeVu = permis[(permis.indexOf(modeVu) + 1) % permis.length]; else modeVu = (modeVu + 1) % MODES.length; });   // VU rétro (défaut) → barres → VU rond → autres cadrans (ambre, cuivre, bleu, or, crème, gris) → équaliseur LED
  K.afficheurCourant = () => MODES[modeVu];   // pour un design : savoir quel afficheur est montré, et en choisir un (ex. les chaînes de la télé de la manette)
  K.choisirAfficheur = (nom) => { const i = MODES.indexOf(nom); if (i >= 0 && (!permis || permis.includes(i))) modeVu = i; };

  const couleurs = () => { // lues dans le design en cours (rafraîchies de temps en temps)
    if (coul && nCoul++ % 20) return coul; const s = getComputedStyle(document.body), p = (n, d) => (s.getPropertyValue(n) || d).trim() || d;
    return (coul = { accent: p('--accent', '#ff7a1a'), papier: p('--et-blanc', '#f6efe0'), encre: p('--encre', '#1c1a17') });
  };
  const N = 22, S = 14, lv = new Float32Array(N), pic = new Float32Array(N);
  const bords = (() => { const b = [1]; for (let i = 1; i <= N; i++) b.push(Math.max(b[i - 1] + 1, Math.round(Math.pow(300, i / N)))); return b; })();
  // fond d'afficheur : une platine d'époque (métal brossé foncé, fentes d'aération, petites vis, traits de repère) — dessinée une fois, recopiée à chaque image
  let fondC = null;
  function platine(W, H) {
    if (fondC && fondC.width === W && fondC.height === H) return fondC;
    fondC = document.createElement('canvas'); fondC.width = W; fondC.height = H; const f = fondC.getContext('2d');
    const gd = f.createLinearGradient(0, 0, 0, H); gd.addColorStop(0, '#1b1918'); gd.addColorStop(0.5, '#121110'); gd.addColorStop(1, '#171514'); f.fillStyle = gd; f.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { f.fillStyle = y % 6 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.18)'; f.fillRect(0, y, W, 1); }            // brossé : fines lignes horizontales
    f.fillStyle = 'rgba(255,255,255,.16)'; f.fillRect(0, 0, W, 1.5); f.fillStyle = 'rgba(0,0,0,.6)'; f.fillRect(0, H - 2, W, 2);               // arêtes haute et basse
    const fentes = (x0) => { for (let i = 0; i < 9; i++) { f.fillStyle = 'rgba(0,0,0,.55)'; f.fillRect(x0 + i * 6, H / 2 - 34, 2.5, 68); f.fillStyle = 'rgba(255,255,255,.07)'; f.fillRect(x0 + i * 6 + 2.5, H / 2 - 34, 1, 68); } };
    fentes(10); fentes(W - 64);                                                                                                                   // fentes d'aération sur les côtés
    f.fillStyle = 'rgba(255,255,255,.13)'; for (let x = 90; x < W - 90; x += 14) { f.fillRect(x, 7, 1.5, x % 70 === 90 % 70 ? 8 : 4); f.fillRect(x, H - 14, 1.5, x % 70 === 90 % 70 ? 8 : 4); }   // traits de repère
    [[18, 16], [W - 18, 16], [18, H - 16], [W - 18, H - 16]].forEach(([x, y], i) => {                                                              // petites vis
      const vg = f.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, 6); vg.addColorStop(0, '#8a857b'); vg.addColorStop(1, '#2d2a27'); f.fillStyle = vg; f.beginPath(); f.arc(x, y, 6, 0, 7); f.fill();
      f.strokeStyle = 'rgba(0,0,0,.7)'; f.lineWidth = 1.6; f.beginPath(); f.moveTo(x - 4, y); f.lineTo(x + 4, y); f.stroke(); f.save(); f.translate(x, y); f.rotate(i * 0.9); f.beginPath(); f.moveTo(0, -4); f.lineTo(0, 4); f.stroke(); f.restore();
    });
    return fondC;
  }
  const poserFond = (W, H) => g.drawImage(platine(W, H), 0, 0);
  // barres horizontales (l'afficheur de platine : deux barres lumineuses avec l'échelle en dB entre elles)
  let bG = 0, bD = 0, cent = 0.5;
  const dbDe = (an, buf) => { an.getFloatTimeDomainData(buf); let q = 0; for (let i = 0; i < buf.length; i++) q += buf[i] * buf[i]; return 20 * Math.log10(Math.sqrt(q / buf.length) || 1e-6); };
  function barres(W, H) {
    poserFond(W, H);
    const dg = dbDe(anL, tL) + 3, dd = dbDe(anR, tR) + 3;                                       // +3 dB : une sinusoïde pleine échelle approche le 0
    const pg = clamp((dg + 50) / 55), pd = clamp((dd + 50) / 55);
    bG += (pg - bG) * (pg > bG ? 0.4 : 0.08); bD += (pd - bD) * (pd > bD ? 0.4 : 0.08);
    anF.getByteFrequencyData(freq); let sm = 0, sp = 0; for (let i = 1; i < 220; i++) { sm += freq[i]; sp += i * freq[i]; }
    if (sm > 600) cent += (clamp(sp / sm / 110) - cent) * 0.05;                                    // l'aiguille du cadran suit le centre de gravité du son
    const x0 = 66, x1 = W - 66, bw = x1 - x0, bh = 24, yH = 130, yB = 196;
    // cadran des fréquences (comme une radio d'époque) : vitre sombre, graduations fines, FM / AM, aiguille lumineuse
    const gv = g.createLinearGradient(0, 34, 0, 100); gv.addColorStop(0, 'rgba(255,255,255,.07)'); gv.addColorStop(1, 'rgba(255,255,255,.015)');
    g.fillStyle = gv; g.beginPath(); g.roundRect(x0, 34, bw, 64, 6); g.fill(); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#d8d2c5'; g.strokeStyle = 'rgba(216,210,197,.75)'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const fx = (f) => x0 + 78 + (bw - 130) * (f - 88) / 20;
    g.lineWidth = 1; for (let f = 88; f <= 108; f += 0.2) { const maj = Math.abs(f * 5 - Math.round(f * 5)) < 1e-6 && Math.round(f * 5) % 10 === 0, x = fx(f); g.beginPath(); g.moveTo(x, 86); g.lineTo(x, maj ? 74 : (Math.round(f * 10) % 5 === 0 ? 79 : 82)); g.stroke(); }
    g.font = '600 15px system-ui, sans-serif'; for (let f = 88; f <= 108; f += 2) g.fillText(String(f), fx(f), 69);
    g.fillStyle = 'rgba(216,210,197,.5)'; g.font = '500 11px system-ui, sans-serif'; [55, 60, 70, 80, 90, 100].forEach((n, i) => g.fillText(String(n), fx(89 + i * 3.6), 95));
    g.strokeStyle = 'rgba(216,210,197,.55)'; g.beginPath(); g.moveTo(x0 + 8, 90); g.lineTo(x0 + bw - 8, 90); g.stroke();
    g.fillStyle = '#d8d2c5'; g.textAlign = 'left'; g.font = 'italic 600 17px system-ui, sans-serif'; g.fillText('FM', x0 + 12, 56); g.font = 'italic 500 13px system-ui, sans-serif'; g.fillText('AM', x0 + 12, 78);
    const ax = fx(88 + cent * 20); g.save(); g.shadowColor = 'rgba(255,120,30,.95)'; g.shadowBlur = 10; g.strokeStyle = '#ff8a2a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(ax, 38); g.lineTo(ax, 92); g.stroke(); g.restore();
    const un = (y, niv, lettre, hautGris) => {
      g.fillStyle = '#d6d1c7'; g.font = '700 19px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lettre, x0 - 30, y + bh / 2);
      const n = 55;                                                                           // segments gris (le repère éteint) au bord de chaque barre
      for (let i = 0; i < n; i++) { const xs = x0 + i * bw / n, rouge = (i / n) > 50 / 55; g.fillStyle = rouge ? 'rgba(200,50,40,.45)' : 'rgba(255,255,255,.17)'; g.fillRect(xs + 1, hautGris ? y - 11 : y + bh + 4, bw / n - 3, 7); }
      g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x0, y, bw, bh);                       // rail éteint
      const lw = bw * niv; if (lw < 1) return;
      g.save(); g.beginPath(); g.rect(x0, y, lw, bh); g.clip();
      const gd = g.createLinearGradient(0, y, 0, y + bh); gd.addColorStop(0, '#ff3d12'); gd.addColorStop(0.5, '#ff9a3a'); gd.addColorStop(1, '#ff3d12');
      g.shadowColor = 'rgba(255,90,20,.9)'; g.shadowBlur = 16; g.fillStyle = gd; g.fillRect(x0, y, lw, bh); g.shadowBlur = 0;
      const zr = x0 + bw * 50 / 55; if (zr < x0 + lw) { g.fillStyle = 'rgba(255,40,30,.55)'; g.fillRect(zr, y, x0 + lw - zr, bh); }   // au-delà de 0 dB : rouge
      g.fillStyle = 'rgba(0,0,0,.22)'; for (let x = x0; x < x0 + lw; x += 3) g.fillRect(x, y, 1, bh);               // fines rayures verticales
      g.restore();
    };
    un(yH, bG, 'L', true); un(yB, bD, 'R', false);
    g.fillStyle = '#e8e3d8'; g.font = '600 21px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    [['-50', -50], ['-40', -40], ['-30', -30], ['-25', -25], ['-20', -20], ['-15', -15], ['-10', -10], ['-5', -5], ['0', 0], ['dB', 2.5], ['+5', 5]].forEach(([t, d]) => g.fillText(t, x0 + bw * (d + 50) / 55, 176));
  }
  function led(W, H, c) {
    poserFond(W, H);
    anF.getByteFrequencyData(freq);
    const m = 22, cw = (W - 2 * m) / N, sh = (H - 2 * m) / S;
    for (let b = 0; b < N; b++) {
      let mx = 0; for (let i = bords[b]; i < bords[b + 1]; i++) mx = Math.max(mx, freq[i] || 0);
      const val = clamp(Math.pow(mx / 255, 1.6) * (1 + b / N * 0.9));
      lv[b] = Math.max(val, lv[b] - 0.045); pic[b] = Math.max(lv[b], pic[b] - 0.012);
      const allumes = Math.round(lv[b] * S), p = Math.min(S - 1, Math.round(pic[b] * S));
      for (let s = 0; s < S; s++) {
        const y = H - m - (s + 1) * sh, haut = s / S;
        g.fillStyle = s < allumes || s === p ? (haut > 0.85 ? '#ff3a2f' : haut > 0.65 ? '#ffc233' : c.accent) : 'rgba(255,255,255,.065)';
        g.globalAlpha = s === p && s >= allumes ? 0.75 : 1;
        g.fillRect(m + b * cw + 3, y + 2, cw - 6, sh - 4);
      }
    }
    g.globalAlpha = 1;
  }
  let nG = 0, nD = 0;
  function niveau(an, buf) { an.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; const db = 20 * Math.log10(Math.sqrt(s / buf.length) || 1e-6); return clamp((db + 34) / 34); }
  const rgb = (col) => { g.fillStyle = '#000'; g.fillStyle = col; const m = /^#([0-9a-f]{6})/i.exec(g.fillStyle); if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; } const r = /(\d+)[^\d]+(\d+)[^\d]+(\d+)/.exec(g.fillStyle); return r ? [+r[1], +r[2], +r[3]] : [246, 239, 224]; };
  const mel = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
  const VUN = [[20, 0], [10, 0.2], [7, 0.31], [5, 0.42], [3, 0.53], [2, 0.6], [1, 0.66], [0, 0.72], [1, 0.8], [2, 0.9], [3, 1]];   // graduations en dB : position sur l'arc (0 à 72 %, zone rouge au-delà)
  const ORS = (c) => { const f = g.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h); f.addColorStop(0, '#f6f6f4'); f.addColorStop(0.3, '#a9aaa8'); f.addColorStop(0.55, '#ecedeb'); f.addColorStop(1, '#6d6e6f'); return f; };   // cadre chromé, gris clair (va avec tous les designs)
  function cadran(x, y, w, h, n, lettre, c, st) { // st : 'retro' (face teintée par le design), 'rond' (cadre doré rond, fond blanc)
    const rond = st === 'rond', ambre = false;
    g.save();
    let px, py, r1, face;
    if (rond) {
      const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) / 2 - 7, E = R * 0.075;
      g.fillStyle = ORS({ x: cx - R, y: cy - R, w: 2 * R, h: 2 * R }); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();               // cadre doré
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R - E, 0, 7); g.stroke();
      g.beginPath(); g.arc(cx, cy, R - E, 0, 7); g.clip(); face = R - E;
      px = cx; py = cy + face * 0.62; r1 = face * 0.92;
    } else { g.beginPath(); g.roundRect(x, y, w, h, 10); g.clip(); px = x + w / 2; py = y + h * 0.96; r1 = h * 0.7; }
    const k = r1 / 188, a0 = -50 * Math.PI / 180, a1 = 50 * Math.PI / 180, A = (f) => a0 + (a1 - a0) * f;
    const I = ambre ? '#2b1606' : '#1c1a17', ROUGE = ambre ? '#b3261b' : '#d8312a', CX = x + w / 2, CY = y + h / 2, ray = rond ? face : w * 0.72;
    if (ambre) { g.fillStyle = '#f0a22a'; g.fillRect(x, y, w, h); }
    else if (rond) { g.fillStyle = '#fbfaf5'; g.fillRect(x, y, w, h); }   // le rond : fond blanc
    else { const base = rgb(c.papier), clair = (0.2126 * base[0] + 0.7152 * base[1] + 0.0722 * base[2]) / 255 > 0.45; g.fillStyle = mel(base, [250, 244, 226], clair ? 0.3 : 0.72); g.fillRect(x, y, w, h); }   // face claire : lisible dans tous les designs
    const vg = g.createRadialGradient(CX, CY - h * 0.1, ray * 0.3, CX, CY - h * 0.1, ray); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, rond ? 'rgba(50,34,10,.12)' : 'rgba(50,34,10,.4)'); g.fillStyle = vg; g.fillRect(x, y, w, h);   // bords plus sombres
    const lu = g.createRadialGradient(px, py, 0, px, py, rond ? r1 * 0.55 : h * 0.9); lu.addColorStop(0, rond ? 'rgba(255,226,140,.75)' : 'rgba(255,238,170,.95)'); lu.addColorStop(0.45, rond ? 'rgba(255,232,160,.25)' : 'rgba(255,240,190,.38)'); lu.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = lu; g.fillRect(x, y, w, h);   // lueur du pivot
    const om = g.createLinearGradient(0, y, 0, y + h * 0.2); om.addColorStop(0, 'rgba(0,0,0,.42)'); om.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = om; g.fillRect(x, y, w, h * 0.2);   // ombre du cadre
    const arc = (r, f0, f1, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'butt'; g.beginPath(); g.arc(px, py, r, -Math.PI / 2 + A(f0), -Math.PI / 2 + A(f1)); g.stroke(); };
    arc(r1, 0, 1, I, 3 * k); if (st !== 'ambre') arc(r1 - 20 * k, 0, 0.72, I, 2 * k);
    arc(r1 - 9 * k, 0.72, 1, ROUGE, 14 * k);
    const tick = (f, r, l, lw) => { const a = A(f); g.lineWidth = lw; g.beginPath(); g.moveTo(px + Math.sin(a) * r, py - Math.cos(a) * r); g.lineTo(px + Math.sin(a) * (r + l), py - Math.cos(a) * (r + l)); g.stroke(); };
    const texte = (s, f, r, t, col, poids) => { const a = A(f); g.save(); g.translate(px + Math.sin(a) * r, py - Math.cos(a) * r); g.rotate(a); g.fillStyle = col; g.font = `${poids} ${t}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore(); };
    g.strokeStyle = I; VUN.forEach(([v, f], i) => { tick(f, r1, 13 * k, 3 * k); if (i < VUN.length - 1) tick((f + VUN[i + 1][1]) / 2, r1, 7 * k, 2 * k); });
    VUN.forEach(([v, f]) => texte(String(v), f, r1 + 32 * k, 27 * k, f > 0.72 ? '#b3261b' : I, 700));
    if (st !== 'ambre') [0, 20, 40, 60, 80, 100].forEach((p) => { const f = 0.72 * p / 100; g.strokeStyle = I; tick(f, r1 - 20 * k, -8 * k, 2 * k); texte(String(p), f, r1 - 42 * k, 17 * k, ambre ? 'rgba(43,22,6,.75)' : 'rgba(28,26,23,.7)', 600); });
    g.fillStyle = I; g.font = `700 ${34 * k}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('VU', px, py - r1 * 0.38);   // « VU » près du pivot
    g.font = `700 ${22 * k}px system-ui`; if (rond) { g.textAlign = 'center'; g.fillText(lettre, px, py + 28 * k + 26 * k); } else { g.textAlign = 'left'; g.fillText(lettre, x + 18, y + 38); }
    g.font = `700 ${30 * k}px system-ui`; g.textAlign = 'center'; g.fillText('−', px + Math.sin(a0) * (r1 + 2 * k) - 6 * k, py - Math.cos(a0) * (r1 + 2 * k) + 34 * k); g.fillStyle = '#b3261b'; g.fillText('+', px + Math.sin(a1) * (r1 + 2 * k) + 6 * k, py - Math.cos(a1) * (r1 + 2 * k) + 34 * k);
    const a = A(n); g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(px + 3, py + 3); g.lineTo(px + 3 + Math.sin(a) * (r1 + 6 * k), py + 3 - Math.cos(a) * (r1 + 6 * k)); g.stroke();   // ombre de l'aiguille
    g.strokeStyle = '#14110f'; g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(a) * (r1 + 6 * k), py - Math.cos(a) * (r1 + 6 * k)); g.stroke();
    g.fillStyle = '#0e0d0c'; g.beginPath(); g.arc(px, py, 28 * k, Math.PI, 2 * Math.PI); g.fill(); if (!rond) g.fillRect(px - 28 * k, py, 56 * k, h);   // pivot (le rond : demi-disque seul)
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 17 * k, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.restore();
    if (!rond) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, 10); g.stroke(); }
  }
  // VU rond : potards chromés et diodes autour des cadrans (comme une platine d'époque) ; celui du milieu règle vraiment le volume
  const lisse = { b: 0, m: 0, h: 0, p: 0 };
  // petites touches carrées factices, comme sur les platines hi-fi d'époque : plastique sombre, reflet en haut, certaines enfoncées avec un petit voyant
  function touche(x, y, w, h, enfonce) {
    g.save();
    g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.roundRect(x - 1, y + (enfonce ? 0 : 3), w + 2, h + 1, 3); g.fill();                         // fente / ombre
    const tg = g.createLinearGradient(0, y, 0, y + h); if (enfonce) { tg.addColorStop(0, '#1c1a19'); tg.addColorStop(1, '#2e2c2a'); } else { tg.addColorStop(0, '#4a4744'); tg.addColorStop(0.5, '#34322f'); tg.addColorStop(1, '#262422'); }
    g.fillStyle = tg; g.beginPath(); g.roundRect(x, y + (enfonce ? 2 : 0), w, h, 3); g.fill();
    g.strokeStyle = enfonce ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 3, y + (enfonce ? 2.5 : 0.5)); g.lineTo(x + w - 3, y + (enfonce ? 2.5 : 0.5)); g.stroke();   // reflet
    if (enfonce) { g.shadowColor = 'rgba(255,170,40,.9)'; g.shadowBlur = 6; g.fillStyle = '#ffb02e'; g.fillRect(x + w / 2 - 4, y + 5, 8, 2); }                // voyant de la touche enfoncée
    g.restore();
  }
  const rang2 = (x, y, a) => { touche(x, y, 22, 16, a); touche(x, y + 26, 22, 16, !a); };   // deux touches l'une sous l'autre
  const rang = (x, y, w, h, ecart, etats, noms) => { etats.forEach((e, i) => { const xx = x + i * (w + ecart); touche(xx, y, w, h, e); if (noms) { g.fillStyle = 'rgba(216,210,197,.6)'; g.font = '700 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(noms[i], xx + w / 2, y + h + 14); } }); };
  function diode(x, y, r, allume, col) {
    g.save(); if (allume) { g.shadowColor = col; g.shadowBlur = 12; }
    const dg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); dg.addColorStop(0, allume ? '#fff' : '#4a4743'); dg.addColorStop(0.35, allume ? col : '#2a2826'); dg.addColorStop(1, allume ? col : '#1a1918');
    g.fillStyle = dg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r + 1.5, 0, 7); g.stroke();
  }
  function potards(W, H, gv, dr) {   // face avant du VU rond : rangées de touches factices et voyants
    anF.getByteFrequencyData(freq); const bande = (a, b) => { let q = 0; for (let i = a; i < b; i++) q += freq[i]; return q / (b - a) / 255; };
    const val = { b: clamp(bande(1, 7) * 1.6), m: clamp(bande(7, 60) * 2.6), h: clamp(bande(60, 300) * 5), p: Math.max(gv, dr) };
    for (const k in val) lisse[k] += (val[k] - lisse[k]) * (val[k] > lisse[k] ? 0.3 : 0.06);
    const X = 428;
    for (let i = 0; i < 5; i++) diode(X - 40 + i * 20, 62, 4, lisse.p > (i + 0.5) / 5.5, i > 3 ? '#ff3a2f' : i > 2 ? '#ffc233' : '#4dff7a');   // rangée de voyants : niveau
    rang(X - 61, 100, 26, 18, 6, [false, true, false, false], ['MONO', 'LOUD', 'TAPE', 'AUX']);
    rang(X - 61, 154, 26, 18, 6, [true, false, false, true], ['FM', 'AM', 'MPX', 'MUTE']);
    [[22, 52, 'b', 1], [22, 204, 'm', 1], [W - 44, 52, 'h', -1], [W - 44, 204, 'p', -1]].forEach(([x, y, k, sens], i) => {   // sur chaque côté : une colonne de touches et une colonne de voyants
      rang2(x, y, i % 2 === 0); 
      [0.3, 0.55, 0.8].forEach((seuil, j) => diode(sens > 0 ? x + 38 : x - 16, y + 4 + j * 14, 3, lisse[k] > seuil, j > 1 ? '#ff3a2f' : '#4dff7a'));
    });
    diode(X, 252, 4.5, true, '#4dff7a'); g.fillStyle = 'rgba(216,210,197,.6)'; g.font = '700 10px system-ui'; g.textAlign = 'center'; g.fillText('POWER', X, 270);
  }
  function vu(W, H, c, st) {
    poserFond(W, H);
    const gv = niveau(anL, tL), dr = niveau(anR, tR); nG += (gv - nG) * (gv > nG ? 0.35 : 0.07); nD += (dr - nD) * (dr > nD ? 0.35 : 0.07); // inertie de l'aiguille
    const m = 16, w = (W - 3 * m) / 2, h = H - 2 * m; cadran(m, m, w, h, nG, 'L', c, st); cadran(2 * m + w, m, w, h, nD, 'R', c, st);
    if (st === 'rond') potards(W, H, gv, dr);
  }
  /* ---- autres cadrans, inspirés de vrais VU-mètres d'époque (sans marque) : même mécanique, face, cadre, graduations et décor de platine différents ---- */
  const THEMES = {
    ambre: { forme: 'arche', fond: ['#ffdf74', '#f2a92a', '#c9660f'], enc: '#2b1606', rouge: '#a8231a', cadre: '#15110d', aig: '#14110f', lueur: 'rgba(255,236,160,.85)', nom: 'VU', num: 'vu', deco: 0, gap: 150 },
    cuivre: { forme: 'rect', fond: ['#7c3d12', '#c26a22', '#f0a352'], enc: '#2a1305', rouge: '#8f1d12', cadre: '#0f0d0c', aig: '#120d08', lueur: 'rgba(255,200,120,.6)', nom: 'DECIBELS', num: 'db', deco: -1, gap: 28 },
    bleu: { forme: 'rect', fond: ['#52c3ff', '#1f94ea', '#1371cc'], enc: '#eaf6ff', rouge: '#ffffff', cadre: '#0c1b2e', aig: '#07233f', lueur: 'rgba(200,240,255,.5)', nom: 'OUTPUT LEVEL', num: 'db', deco: 2, gap: 150, plat: true },
    or: { forme: 'rect', fond: ['#1d1814', '#0e0c0b', '#0a0908'], enc: '#e2b64e', rouge: '#e8402e', cadre: '#2e2924', aig: '#f3c868', lueur: 'rgba(255,200,90,.16)', nom: 'VU', num: 'vu', deco: 0, gap: 150, pivot: '#e2b64e' },
    creme: { forme: 'rect', fond: ['#fdf4cf', '#f6e8b0', '#ecd68a'], enc: '#2a2113', rouge: '#d12a22', cadre: '#1a1816', aig: '#14110f', lueur: 'rgba(255,240,170,.8)', nom: 'dB', num: 'db', deco: -1, gap: 28 },
    gris: { forme: 'arche', fond: ['#f6f6f3', '#dcdedc', '#b9bdbd'], enc: '#232a2f', rouge: '#c3302a', cadre: '#2c2f31', aig: '#15171a', lueur: 'rgba(255,255,255,.7)', nom: 'LEVEL', num: 'vu', deco: 1, gap: 150 },
  };
  const ECH = { vu: [['20', 0], ['10', 0.2], ['7', 0.31], ['5', 0.42], ['3', 0.53], ['2', 0.6], ['1', 0.66], ['0', 0.72], ['1', 0.8], ['2', 0.9], ['3', 1]], db: [['-20', 0], ['-10', 0.22], ['-7', 0.36], ['-5', 0.5], ['-3', 0.62], ['0', 0.74], ['+3', 1]] };
  function cadranT(x, y, w, h, n, lettre, T) {
    const s = h / 250, arche = T.forme === 'arche';
    g.save();
    g.fillStyle = T.cadre; g.beginPath(); g.roundRect(x - 7, y - 7, w + 14, h + 14, arche ? [w * 0.4, w * 0.4, 12, 12] : 12); g.fill();   // cadre
    g.strokeStyle = T.liser || 'rgba(255,255,255,.14)'; g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.roundRect(x, y, w, h, arche ? [w * 0.36, w * 0.36, 8, 8] : 8); g.clip();
    const fg = g.createLinearGradient(0, y, 0, y + h); T.fond.forEach((c, i) => fg.addColorStop(i / (T.fond.length - 1), c)); g.fillStyle = fg; g.fillRect(x, y, w, h);
    const px = x + w / 2, py = y + h * 0.98, r1 = Math.min(h * 0.78, w * 0.42), a0 = -48 * Math.PI / 180, a1 = 48 * Math.PI / 180, A = (f) => a0 + (a1 - a0) * f;
    const lu = g.createRadialGradient(px, py, 0, px, py, h * 0.9); lu.addColorStop(0, T.lueur); lu.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lu; g.fillRect(x, y, w, h);   // lueur du fond
    const vg = g.createRadialGradient(px, y + h * 0.4, h * 0.3, px, y + h * 0.4, w * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = vg; g.fillRect(x, y, w, h);   // bords plus sombres
    const sc = ECH[T.num], zr = sc.find(([t]) => t === '0')[1];
    const arc = (r, f0, f1, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'butt'; g.beginPath(); g.arc(px, py, r, -Math.PI / 2 + A(f0), -Math.PI / 2 + A(f1)); g.stroke(); };
    const tick = (f, r, l, lw) => { const a = A(f); g.lineWidth = lw; g.beginPath(); g.moveTo(px + Math.sin(a) * r, py - Math.cos(a) * r); g.lineTo(px + Math.sin(a) * (r + l), py - Math.cos(a) * (r + l)); g.stroke(); };
    arc(r1, 0, 1, T.enc, 2.4 * s); arc(r1 - 9 * s, zr, 1, T.rouge, 10 * s);
    g.strokeStyle = T.enc; for (let i = 0; i <= 40; i++) tick(i / 40, r1, (i % 4 ? 5 : 9) * s, (i % 4 ? 1 : 1.6) * s);   // graduation fine
    g.fillStyle = T.enc; g.textAlign = 'center'; g.textBaseline = 'middle';
    sc.forEach(([t, f]) => { const a = A(f), rr = r1 + 24 * s; g.save(); g.translate(px + Math.sin(a) * rr, py - Math.cos(a) * rr); g.rotate(a * 0.9); g.fillStyle = f > zr + 0.01 ? T.rouge : T.enc; g.font = `800 ${19 * s}px system-ui, sans-serif`; g.fillText(t, 0, 0); g.restore(); });
    g.fillStyle = T.enc; g.font = `800 ${32 * s}px system-ui, sans-serif`; g.fillText(T.nom, px, py - r1 * 0.42);
    g.font = `800 ${17 * s}px system-ui, sans-serif`; g.textAlign = 'left'; g.fillText(lettre, x + 14, y + h - 16);
    const a = A(n); g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(px + 3, py + 3); g.lineTo(px + 3 + Math.sin(a) * (r1 + 10 * s), py + 3 - Math.cos(a) * (r1 + 10 * s)); g.stroke();
    g.strokeStyle = T.aig; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(a) * (r1 + 10 * s), py - Math.cos(a) * (r1 + 10 * s)); g.stroke();
    g.fillStyle = T.pivot || '#0e0d0c'; g.beginPath(); g.arc(px, py, 26 * s, Math.PI, 2 * Math.PI); g.fill(); g.fillRect(px - 26 * s, py, 52 * s, h);
    const rf = g.createLinearGradient(x, y, x + w * 0.7, y + h * 0.7); rf.addColorStop(0, 'rgba(255,255,255,.16)'); rf.addColorStop(0.45, 'rgba(255,255,255,0)'); g.fillStyle = rf; g.fillRect(x, y, w, h);   // reflet de la vitre
    g.restore();
  }
  // potard réaliste, vu de dessus : repères tout autour, tête cylindrique mate à bord moleté, trait blanc (il indique le volume réel)
  function potard(x, y, rr, f) {
    g.save();
    g.strokeStyle = 'rgba(216,210,197,.55)'; g.lineCap = 'round';
    for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10, l = i % 5 ? 3 : 6; g.lineWidth = i % 5 ? 1 : 1.6; g.beginPath(); g.moveTo(x + Math.cos(a) * (rr + 5), y + Math.sin(a) * (rr + 5)); g.lineTo(x + Math.cos(a) * (rr + 5 + l), y + Math.sin(a) * (rr + 5 + l)); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x + 1.5, y + 3, rr + 1, rr, 0, 0, 7); g.fill();                       // ombre portée
    g.fillStyle = '#0d0c0b'; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();                                                          // corps noir
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18; g.beginPath(); g.moveTo(x + Math.cos(a) * (rr - 3.5), y + Math.sin(a) * (rr - 3.5)); g.lineTo(x + Math.cos(a) * (rr - 0.5), y + Math.sin(a) * (rr - 0.5)); g.stroke(); }   // moletage
    const top = rr * 0.76, cg = g.createConicGradient ? g.createConicGradient(-0.6, x, y) : null;
    if (cg) { [[0, '#6a6864'], [0.25, '#8d8b86'], [0.5, '#5b5955'], [0.75, '#8a8883'], [1, '#6a6864']].forEach(([o, c]) => cg.addColorStop(o, c)); g.fillStyle = cg; } else g.fillStyle = '#7b7974';
    g.beginPath(); g.arc(x, y, top, 0, 7); g.fill();                                                                                    // tête : métal brossé, plate
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, top, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let k = 3; k < top; k += 3) { g.beginPath(); g.arc(x, y, k, 0, 7); g.stroke(); }   // stries concentriques
    const a = Math.PI * 0.75 + f * Math.PI * 1.5; g.strokeStyle = '#f3efe6'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + Math.cos(a) * top * 0.3, y + Math.sin(a) * top * 0.3); g.lineTo(x + Math.cos(a) * (top - 2), y + Math.sin(a) * (top - 2)); g.stroke();
    g.restore();
  }
  // curseur : une glissière avec ses graduations en traits, et le capuchon rainuré
  function curseur(x, y, len, f, nom) {
    g.save(); g.strokeStyle = 'rgba(216,210,197,.6)'; g.lineCap = 'butt';
    for (let i = 0; i <= 10; i++) { const xx = x + i * len / 10; g.lineWidth = i % 5 ? 1 : 1.6; g.beginPath(); g.moveTo(xx, y - 6); g.lineTo(xx, y - (i % 5 ? 11 : 15)); g.stroke(); }
    g.fillStyle = '#050505'; g.beginPath(); g.roundRect(x - 4, y - 3, len + 8, 6, 3); g.fill(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.stroke();
    const cx = x + f * len, cgd = g.createLinearGradient(0, y - 11, 0, y + 11); cgd.addColorStop(0, '#5a5855'); cgd.addColorStop(0.5, '#34322f'); cgd.addColorStop(1, '#242220');
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(cx - 7, y - 10, 15, 24, 2); g.fill(); g.fillStyle = cgd; g.beginPath(); g.roundRect(cx - 7, y - 11, 14, 22, 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.2)'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(cx - 5, y + i * 4); g.lineTo(cx + 5, y + i * 4); g.stroke(); }
    g.strokeStyle = '#f3efe6'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, y - 9); g.lineTo(cx, y + 9); g.stroke();
    g.restore(); if (nom) texteP(nom, x + len / 2, y + 28, 9);
  }
  const texteP = (t, x, y, tail = 9) => { g.fillStyle = 'rgba(216,210,197,.6)'; g.font = `700 ${tail}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };
  function decor(W, H, T, gv, dr) {   // le milieu de la platine : trois dispositions différentes (voyants, touches, potard)
    if (T.deco < 0) return;   // pas de console : les deux cadrans occupent toute la place
    const X = W / 2, mx = (gv + dr) / 2;
    if (T.deco === 0) {   // deux petits VU verticaux (L et R) faits de segments lumineux, et le voyant d'alimentation
      const bar = (xx, niv, l) => {
        const n = 14, top = 40, bot = 220, sh = (bot - top) / n;
        g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(xx - 11, top - 8, 22, bot - top + 16, 4); g.fill();
        for (let i = 0; i < n; i++) { const on = niv > (i + 0.5) / n, col = i > n - 3 ? '#ff3a2f' : i > n - 6 ? '#ffc233' : '#4dff7a'; g.save(); if (on) { g.shadowColor = col; g.shadowBlur = 7; } g.fillStyle = on ? col : 'rgba(255,255,255,.08)'; g.fillRect(xx - 8, bot - (i + 1) * sh + 1.5, 16, sh - 3); g.restore(); }
        texteP(l, xx, bot + 22, 11);
      };
      bar(X - 26, nG, 'L'); bar(X + 26, nD, 'R');
      g.fillStyle = 'rgba(216,210,197,.45)'; g.font = '600 8px system-ui'; g.textAlign = 'center'; [['+3', 0], ['0', 3], ['-10', 8], ['-20', 12]].forEach(([t, i]) => g.fillText(t, X, 40 + i * (180 / 14) + 8));
      diode(X, 262, 4.5, true, '#4dff7a'); texteP('POWER', X, 279, 9);
    } else if (T.deco === 1) {
      for (let i = 0; i < 8; i++) { const col = i > 6 ? '#ff3a2f' : i > 4 ? '#ffc233' : '#4dff7a'; g.save(); g.fillStyle = mx > (i + 0.5) / 8.5 ? col : 'rgba(255,255,255,.08)'; if (mx > (i + 0.5) / 8.5) { g.shadowColor = col; g.shadowBlur = 8; } g.beginPath(); g.roundRect(X - 62 + i * 16, 44, 11, 22, 2); g.fill(); g.restore(); }
      potard(X, 138, 26, K.st.muet ? 0 : K.st.volume); texteP('LEVEL', X, 190, 10);
      touche(X - 40, 212, 30, 18, true); touche(X + 10, 212, 30, 18, false); texteP('REC', X - 25, 244); texteP('PLAY', X + 25, 244);
    } else {   // deux curseurs gradués (entrée et sortie), trois voyants, un potard
      curseur(X - 50, 74, 100, K.st.muet ? 0 : K.st.volume, 'INPUT'); curseur(X - 50, 134, 100, clamp(mx * 1.15), 'OUTPUT');
      [0, 1, 2].forEach((i) => diode(X - 28 + i * 28, 188, 4.5, mx > (i + 0.4) / 3.4, i > 1 ? '#ff3a2f' : i > 0 ? '#ffc233' : '#4dff7a'));
      potard(X, 238, 17, K.st.muet ? 0 : K.st.volume); texteP('POWER', X, 284, 9);
    }
  }
  function vuT(W, H, T) {
    poserFond(W, H);
    const gv = niveau(anL, tL), dr = niveau(anR, tR); nG += (gv - nG) * (gv > nG ? 0.35 : 0.07); nD += (dr - nD) * (dr > nD ? 0.35 : 0.07);
    const mx = 38, my = 26, w = (W - 2 * mx - T.gap) / 2, h = H - 2 * my;   // les cadres restent à l'écart des vis de la platine
    cadranT(mx, my, w, h, nG, 'L', T); cadranT(W - mx - w, my, w, h, nD, 'R', T); decor(W, H, T, gv, dr);
  }
  function boucleVu() {
    if (enBoucle) return; enBoucle = true;
    (function tour() {
      if (!ouvert || video || !ctx) { enBoucle = false; return; }
      const c = couleurs(); const md = MODES[modeVu]; if (PERSO[md]) { anF.getByteFrequencyData(freq); PERSO[md]({ g, W: cv.width, H: cv.height, freq, c }); } else if (md === 'led') led(cv.width, cv.height, c); else if (md === 'barres') barres(cv.width, cv.height); else if (THEMES[md]) vuT(cv.width, cv.height, THEMES[md]); else vu(cv.width, cv.height, c, md);
      requestAnimationFrame(tour);
    })();
  }
  v.addEventListener('loadedmetadata', () => { if (ouvert && !video) { initAudio(); boucleVu(); } });

  /* ================= barre : mise à jour fluide ================= */
  (function tic() { if (ouvert && video) majBarre(); requestAnimationFrame(tic); })();

  /* ================= mode minimisé (aperçu dans le navigateur : « Réduire » dans le menu clic droit) =================
     Dans l'appli, ce sera la fenêtre elle-même qui rétrécit dans un coin de l'écran ; ici on simule le coin avec la page.
     Trois états : repos (petite cassette un peu transparente) · survol (commandes) · annonce (autocollant du titre quand le morceau change). */
  let mini = false, survol = false, tInfo = 0, tSortie = 0;
  let posInline = null;
  const mb = document.createElement('div'); mb.id = 'mini-barre'; mb.hidden = true;
  const ico = (d, plein) => `<svg viewBox="0 0 24 24"><path${plein ? ' class="plein"' : ''} d="${d}"/></svg>`;
  mb.innerHTML = `<button type="button" class="rb-btn" data-m="prec" title="Précédent" aria-label="Précédent">${ico('M6 5h2.5v14H6zM19 6v12L9.5 12z', 1)}</button>`
    + `<button type="button" class="rb-btn gros" data-m="lect" title="Lecture / pause" aria-label="Lecture / pause"><svg viewBox="0 0 24 24"><path class="plein" id="mn-lect" d="M8 5l11 7-11 7z"/></svg></button>`
    + `<button type="button" class="rb-btn" data-m="suiv" title="Suivant" aria-label="Suivant">${ico('M15.5 5H18v14h-2.5zM5 6v12l9.5-6z', 1)}</button>`
    + `<button type="button" class="rb-btn" data-m="ouvrir" title="Agrandir" aria-label="Agrandir">${ico('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')}</button>`
    + `<div class="mv"><div class="mv-pop"><i class="mv-rail"></i><i class="mv-plein"></i></div>`
    + `<button type="button" class="rb-btn" data-m="vol" title="Couper / remettre le son" aria-label="Couper le son"><svg viewBox="0 0 24 24"><path d="M4 9.5h4l5-4v13l-5-4H4z"/><path class="mv-onde" d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="mv-barre" d="M17 9l5 6M22 9l-5 6"/></svg></button></div>`;
  const mi = document.createElement('div'); mi.id = 'mini-info'; mi.hidden = true; mi.innerHTML = '<b></b><span></span>';
  document.body.append(mb, mi);
  function majMini() { const l = !v.paused && !v.ended; $('#mn-lect').setAttribute('d', l ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'); mb.querySelector('[data-m="lect"]').classList.toggle('actif', l); }
  v.addEventListener('play', majMini); v.addEventListener('pause', majMini);
  const mvPop = mb.querySelector('.mv-pop');
  function majMiniVol() { mvPop.style.setProperty('--v', K.st.muet ? 0 : K.st.volume); const m = K.st.muet || K.st.volume === 0; mb.querySelector('.mv-onde').style.opacity = m ? 0 : 1; mb.querySelector('.mv-barre').style.opacity = m ? 1 : 0; }
  v.addEventListener('volumechange', majMiniVol);
  mvPop.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return; e.stopPropagation(); mvPop.setPointerCapture(e.pointerId);
    const rail = mvPop.querySelector('.mv-rail'), f = (ev) => { const r = rail.getBoundingClientRect(); reglerVolume(1 - (ev.clientY - r.top) / r.height); };
    f(e); const up = () => { mvPop.removeEventListener('pointermove', f); mvPop.removeEventListener('pointerup', up); };
    mvPop.addEventListener('pointermove', f); mvPop.addEventListener('pointerup', up);
  });
  function montrerInfo(duree) {                   // l'autocollant : titre + artiste du morceau en cours
    const m = K.st.liste[K.st.idx]; if (!m) return;
    mi.querySelector('b').textContent = m.titre; mi.querySelector('span').textContent = m.artiste || '';
    mi.hidden = false; gsap.killTweensOf(mi);
    gsap.fromTo(mi, { opacity: 0, y: 10, rotation: -4 }, { opacity: 1, y: 0, rotation: -2, duration: reduit ? 0.01 : 0.4, ease: 'back.out(1.5)' });
    clearTimeout(tInfo); if (duree) tInfo = setTimeout(cacherInfo, duree);
  }
  function cacherInfo() { if (survol) return; gsap.to(mi, { opacity: 0, duration: 0.5, onComplete: () => { if (!survol) mi.hidden = true; } }); }
  // la barre et le bouton agrandir se calent sur la cassette : au centre, entre les deux bobines, juste au-dessus du bouton lecture
  function calerMini() {
    const r = lecteur.getBoundingClientRect(); if (!r.width) return;
    racine.style.setProperty('--mw', r.width + 'px');
    const g = $('#moyeu-g').getBoundingClientRect(), d = $('#moyeu-d').getBoundingClientRect();     // le milieu des deux bobines
    const dessin = document.getElementById('decor-skin'), sansBobines = !!(dessin && dessin.childElementCount) || !g.width || !d.width;   // un design sans cassette (la manette) : pas de bobines, le bouton se met au milieu du dessin
    const cx = sansBobines ? r.left + r.width / 2 : (g.left + g.width / 2 + d.left + d.width / 2) / 2, cy = sansBobines ? r.top + r.height / 2 : (g.top + g.height / 2 + d.top + d.height / 2) / 2;
    const rel = parseFloat(getComputedStyle(lecteur).getPropertyValue('--mdec')) || 0;   // le design peut relever sa miniature pour laisser la barre dessous (voir --mdec dans skin.css)
    racine.style.setProperty('--ob', Math.round(r.bottom - cy + rel - 17) + 'px');
    racine.style.setProperty('--ox', Math.round(cx - (r.left + r.width / 2)) + 'px');
  }
  function entrerMini() {
    if (!mini) return; calerMini(); clearTimeout(tSortie); if (survol) return; survol = true;
    majMiniVol(); mb.hidden = false; gsap.fromTo(mb, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.25 });
    gsap.to(lecteur, { opacity: 1, duration: 0.25 }); clearTimeout(tInfo); montrerInfo(0);
  }
  function sortirMini() { clearTimeout(tSortie); tSortie = setTimeout(() => { if (!mini) return; survol = false; mb.hidden = true; gsap.to(lecteur, { opacity: 0.6, duration: 0.4 }); cacherInfo(); }, 280); }
  [lecteur, mb, mi].forEach((el) => { el.addEventListener('pointerenter', entrerMini); el.addEventListener('pointerleave', sortirMini); });
  mb.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return; const a = b.dataset.m;
    if (a === 'prec') K.precedent(); else if (a === 'suiv') K.suivant(false); else if (a === 'lect') K.lecturePause(); else if (a === 'vol') { K.st.muet = !K.st.muet; K.majVolume(); majMiniVol(); } else basculerMini();
  });
  lecteur.addEventListener('dblclick', () => { if (mini) basculerMini(); });
  v.addEventListener('loadedmetadata', () => { if (mini) montrerInfo(4200); });     // changement de morceau : l'autocollant réapparaît un instant
  function basculerMini() {
    mini = !mini; fermerMenuCC(); clearTimeout(tInfo); survol = false; gsap.killTweensOf(lecteur);
    if (mini) {
      if (grand) quitterGrand(true);
      ['#b-tag', '#b-pl'].forEach((s) => { const b = $(s); if (b && b.classList.contains('ouvert')) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });   // tiroirs refermés : les languettes de la cassette reviennent
      lecteur.style.transform = ''; lecteur.classList.add('mini'); majMini();
      if (window.__fen) { posInline = [lecteur.style.left, lecteur.style.top]; lecteur.style.left = ''; lecteur.style.top = ''; racine.style.setProperty('--mx', '10px'); racine.style.setProperty('--my', '10px'); window.__fen.coin(); }   // l'appli place la cassette par left/top en ligne : on les retire le temps de la miniature, calée par right/bottom   // appli : la fenêtre elle-même se cale en bas à droite de l'écran
      setTimeout(() => { const r = lecteur.getBoundingClientRect(); placerMini(innerWidth - r.right, innerHeight - r.bottom - relevMini()); }, 600);
      const ech = parseFloat(getComputedStyle(lecteur).getPropertyValue('--mscale')) || 0.34;   // taille de la miniature : 0,34 par défaut, un design peut la changer (--mscale)
      gsap.fromTo(lecteur, { opacity: 0, scale: 0.12 }, { opacity: 0.6, scale: ech, transformOrigin: '100% 100%', duration: reduit ? 0.01 : 0.5, ease: 'back.out(1.5)' });
      montrerInfo(4200);
    } else {
      const echMini = parseFloat(getComputedStyle(lecteur).getPropertyValue('--mscale')) || 0.34;   // lue avant de quitter la classe « mini »
      mb.hidden = true; mi.hidden = true; lecteur.classList.remove('mini'); if (window.__fen) { if (posInline) { lecteur.style.left = posInline[0]; lecteur.style.top = posInline[1]; posInline = null; } window.__fen.retour(); }
      gsap.fromTo(lecteur, { opacity: 0.6, scale: echMini }, { opacity: 1, scale: zoom, transformOrigin: '50% 50%', duration: reduit ? 0.01 : 0.45, ease: 'power3.out', clearProps: 'transform,opacity,transformOrigin', onComplete: appliquerZoom });
    }
  }
  window.__mini = { basculer: basculerMini };

  // la miniature se déplace où l'on veut (par défaut : en bas à droite) ; la position est mémorisée
  const racine = document.documentElement;
  const relevMini = () => parseFloat(getComputedStyle(lecteur).getPropertyValue('--mdec')) || 0;   // de combien le design relève sa miniature (la manette : 40 px)
  function placerMini(mx, my) {
    const r = lecteur.getBoundingClientRect(), w = r.width || 200, h = (r.height || 150) + relevMini();
    mx = Math.max(8, Math.min(innerWidth - w - 8, mx)); my = Math.max(8, Math.min(innerHeight - h - 8, my));
    racine.style.setProperty('--mx', mx + 'px'); racine.style.setProperty('--my', my + 'px');
    calerMini();
    mi.classList.toggle('dessous', my + h + 150 > innerHeight);       // près du haut : l'autocollant passe sous la miniature
    return [mx, my];
  }
  try { const p = JSON.parse(localStorage.getItem('kplayer-mini-pos')); if (p) { racine.style.setProperty('--mx', p[0] + 'px'); racine.style.setProperty('--my', p[1] + 'px'); } } catch (e) {}
  lecteur.addEventListener('pointerdown', (e) => {
    if (!mini || e.button !== 0) return;
    if (window.__fen) { window.__fen.glisser(e); return; }   // appli : on emporte la fenêtre entière (un double-clic agrandit toujours)
    const d0 = { x: e.clientX, y: e.clientY, mx: innerWidth - lecteur.getBoundingClientRect().right, my: innerHeight - lecteur.getBoundingClientRect().bottom - relevMini() };
    let bouge = false;
    const move = (ev) => {
      if (!bouge && Math.hypot(ev.clientX - d0.x, ev.clientY - d0.y) < 5) return;
      if (!bouge) { bouge = true; lecteur.classList.add('glisse'); lecteur.setPointerCapture(e.pointerId); }
      placerMini(d0.mx - (ev.clientX - d0.x), d0.my - (ev.clientY - d0.y));
    };
    const fin = () => {
      lecteur.removeEventListener('pointermove', move); lecteur.removeEventListener('pointerup', fin); lecteur.removeEventListener('pointercancel', fin);
      if (!bouge) return; lecteur.classList.remove('glisse');
      const r = lecteur.getBoundingClientRect(); localStorage.setItem('kplayer-mini-pos', JSON.stringify([Math.round(innerWidth - r.right), Math.round(innerHeight - r.bottom)]));
      lecteur.addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true });
    };
    lecteur.addEventListener('pointermove', move); lecteur.addEventListener('pointerup', fin); lecteur.addEventListener('pointercancel', fin);
  });
  addEventListener('resize', () => { if (mini) { const r = lecteur.getBoundingClientRect(); placerMini(innerWidth - r.right, innerHeight - r.bottom - relevMini()); } });   // la fenêtre change de taille : la miniature garde sa place (sans compter deux fois le relèvement du design)

  /* ================= redimensionner : poignées aux quatre coins, à l'extérieur de la coque (loin des vis) ================= */
  let zoom = parseFloat(localStorage.getItem('kplayer-zoom')) || 1;
  const Z_MIN = 0.55, Z_MAX = 1.5;
  function appliquerZoom() { if (window.__kpDash) return; lecteur.style.transform = zoom === 1 ? '' : `scale(${zoom})`; localStorage.setItem('kplayer-zoom', zoom); }
  appliquerZoom();
  const zAff = { v: zoom };   // le zoom glisse vers sa cible (jamais de saut) : même quand la souris va vite
  function versZoom(z, d = 0.18) { zAff.v = zoom; gsap.to(zAff, { v: z, duration: reduit ? 0 : d, ease: 'power2.out', overwrite: true, onUpdate: () => { zoom = zAff.v; appliquerZoom(); } }); }
  const arc = (cx, cy, r, a0, a1) => {
    const p = (a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)].map((x) => x.toFixed(1));
    const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const COINS_DEFAUT = { tl: [29.6, 20.6, 190, 260], tr: [780.4, 20.6, 280, 350], br: [780.4, 483.4, 10, 80], bl: [29.6, 483.4, 100, 170] };
  // un design peut dire où est son corps : dimensions.coins = [x0, y0, x1, y1, rayon] (unités du skin) ; les trois arcs sont alors centrés sur l'arrondi de chaque coin, à la même courbure, avec une marge
  const coinsDe = (c) => {
    if (!Array.isArray(c) || c.length < 5 || !c.every((x) => isFinite(+x))) return { coins: COINS_DEFAUT, rayons: [27, 34, 41] };
    const [x0, y0, x1, y1, r] = c.map(Number), base = r + 9;
    return { coins: { tl: [x0 + r, y0 + r, 190, 260], tr: [x1 - r, y0 + r, 280, 350], br: [x1 - r, y1 - r, 10, 80], bl: [x0 + r, y1 - r, 100, 170] }, rayons: [base, base + 7, base + 14] };
  };
  function construireCoins(c) {
    const { coins: COINS, rayons } = coinsDe(c); svg.querySelectorAll('.poignee').forEach((e) => e.remove());
    for (const k in COINS) {
    const [cx, cy, a0, a1] = COINS[k], gr = svgEl('g', { class: 'poignee btn-zone', 'data-coin': k }, svg);
    gr.dataset.aide = 'Tirer pour changer la taille\nDouble-clic : taille d’origine';   // étiquette collée au survol (pas d'infobulle du système)
    svgEl('path', { class: 'prise', d: arc(cx, cy, rayons[1], a0, a1) }, gr);
    const ar = svgEl('g', { class: 'arcs' }, gr); rayons.forEach((r) => svgEl('path', { d: arc(cx, cy, r, a0 + 4, a1 - 4) }, ar));
    gr.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || grand) return; e.stopPropagation(); e.preventDefault(); gr.setPointerCapture(e.pointerId); gr.classList.add('tire');
      const r = lecteur.getBoundingClientRect(), cX = r.left + r.width / 2, cY = r.top + r.height / 2, d0 = Math.hypot(e.clientX - cX, e.clientY - cY), z0 = zoom;
      const f = (ev) => versZoom(clamp(z0 * Math.hypot(ev.clientX - cX, ev.clientY - cY) / d0, Z_MIN, Z_MAX));
      const up = () => { gr.classList.remove('tire'); gr.removeEventListener('pointermove', f); gr.removeEventListener('pointerup', up); };
      gr.addEventListener('pointermove', f); gr.addEventListener('pointerup', up);
    });
    gr.addEventListener('dblclick', () => versZoom(1, 0.45));
    }
  }
  construireCoins(null); K.coins = construireCoins;
})();

