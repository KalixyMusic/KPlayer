/* Mode Spotify (essai) : connexion PKCE, bibliothèque, recherche et lecture par le Web Playback SDK.
   Deux endroits : le tiroir du bas (se connecter / se déconnecter, état du lecteur) et, à la place de l'afficheur, la bibliothèque du haut (recherche, playlists, titres likés).
   La cassette reste le tableau de bord : un fichier son VIDE de la durée du morceau sert d'horloge à l'interface (barre, temps, bobines, boutons) et suit Spotify, qui joue le vrai son. */
(() => {
  'use strict';
  const K = window.__kp; if (!K || window.__kpDash) return;   // Dashboard : pas de Spotify dans la cassette (pour l'instant)
  const $ = (s, r = document) => KPR.q(s, r), lecteur = $('#lecteur'), audio = $('#audio'), ecran = $('#ecran'), t = K.t;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches, NS = 'http://www.w3.org/2000/svg';
  const CLE = 'kp-sp', SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative user-library-read user-library-modify user-read-recently-played user-follow-read';
  const COEUR = 'M12 20.6s-7.6-4.7-9.7-9.5C.8 7.7 2.9 4.2 6.5 4.2c2 0 3.7 1 5.5 3 1.8-2 3.5-3 5.500-3 3.600 0 5.700 3.500 4.200 6.900-2.100 4.800-9.700 9.500-9.700 9.500z';
  const TAURI = window.__TAURI__ && window.__TAURI__.core;   // présent seulement dans l'appli Windows
  const REDIR = TAURI ? 'http://127.0.0.1:8791/' : location.origin + '/';   /* appli : l'adresse de retour est écoutée un instant par l'appli elle-même (voir ecouter_spotify en Rust) */                      // doit être écrit à l'identique dans le tableau de bord Spotify
  const loopback = !!TAURI || location.hostname === '127.0.0.1';       // Spotify refuse « localhost » : la page doit être ouverte par 127.0.0.1
  const ouvrirLien = (u) => { try { if (TAURI) return TAURI.invoke('ouvrir_lien', { url: u }).catch(() => window.open(u, '_blank', 'noopener')); } catch (e) {} window.open(u, '_blank', 'noopener'); };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mm = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  /* ---------- jetons (flux PKCE : pas de secret, le Client ID suffit) ---------- */
  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch (e) { return {}; } };
  const ecrire = (o) => localStorage.setItem(CLE, JSON.stringify({ ...lire(), ...o }));
  const alea = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((x) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~'[x % 66]).join(''); };
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function demanderJeton(corps) {
    const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(corps) });
    const j = await r.json(); if (!r.ok) { const e = new Error(j.error_description || j.error || 'jeton refusé'); e.auth = r.status === 400 || r.status === 401; throw e; }   // e.auth : Spotify refuse vraiment le jeton (révoqué, expiré) ; sinon c'est passager
    ecrire({ scope: j.scope || lire().scope, acces: j.access_token, refresh: j.refresh_token || lire().refresh, fin: Date.now() + (j.expires_in - 60) * 1000 }); return j.access_token;
  }
  let rafraichEnCours = null;   // un seul rafraîchissement à la fois : plusieurs appels simultanés attendent le même (sinon Spotify peut refuser le 2e jeton usagé)
  async function jeton(forcer) {
    const s = lire(); if (!s.acces) throw new Error('non connecté');
    if (!forcer && Date.now() < s.fin) return s.acces;
    if (!rafraichEnCours) rafraichEnCours = demanderJeton({ grant_type: 'refresh_token', refresh_token: s.refresh, client_id: s.id }).finally(() => { rafraichEnCours = null; });
    return rafraichEnCours;
  }
  async function demarrerConnexion(id) {
    const verif = alea(96), etat = alea(16), chall = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verif)));
    ecrire({ id, verif, etat });
    const url = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: REDIR, scope: SCOPES, state: etat, code_challenge_method: 'S256', code_challenge: chall });
    if (!TAURI) { location.href = url; return; }
    /* appli : le navigateur du système ouvre la page d'autorisation, l'appli écoute le retour sur 127.0.0.1, puis reprend la main */
    const btn = $('#sp-connexion span', bas), msg = $('#sp-msg', bas), etiquette = btn.dataset.lib || btn.innerHTML;
    try {
      const ecoute = TAURI.invoke('ecouter_spotify', { etatAttendu: etat });   // seule la réponse qui porte notre « state » est acceptée await new Promise((ok) => setTimeout(ok, 150)); ouvrirLien(url);
      const q = await ecoute; const rep = await retourSpotify(new URLSearchParams(q));
      try { window.__TAURI__.window.getCurrentWindow().setFocus(); } catch (e) {}
      if (rep && rep.erreur) { dire(msg, rep.erreur); btn.innerHTML = etiquette; return; }
      if (lire().acces && await connecte()) setTimeout(() => montrerBiblio(true), 600);
      btn.innerHTML = etiquette;
    } catch (e) { dire(msg, String(e && e.message || e)); btn.innerHTML = etiquette; }
  }
  async function retourSpotify(params) {   // la page (ou l'appli) revient de Spotify avec ?code=… (ou ?error=…)
    const p = params || new URLSearchParams(location.search); if (!p.has('code') && !p.has('error')) return null;
    if (!params) history.replaceState(null, '', location.pathname);
    const s = lire();
    if (p.has('error')) return { erreur: p.get('error') === 'access_denied' ? t('Autorisation refusée') : p.get('error') };
    if (p.get('state') !== s.etat) return { erreur: t('Réponse inattendue (état)') };
    try { await demanderJeton({ grant_type: 'authorization_code', code: p.get('code'), redirect_uri: REDIR, client_id: s.id, code_verifier: s.verif }); return { ok: true }; }
    catch (e) { return { erreur: e.message }; }
  }

  /* ---------- l'API web ---------- */
  async function api(chemin, opts = {}) {
    const rep = async (forcer) => fetch('https://api.spotify.com/v1' + chemin, { ...opts, headers: { Authorization: 'Bearer ' + await jeton(forcer), 'Content-Type': 'application/json' } });
    let r = await rep();
    if (r.status === 401) r = await rep(true);   // jeton refusé (révoqué ou périmé plus tôt que prévu) : un rafraîchissement, puis un nouvel essai
    for (let essai = 0; r.status === 429 && essai < 2; essai++) {   // trop de demandes : on attend le délai indiqué par Spotify (Retry-After, en secondes)
      const att = Math.min(30, Math.max(1, parseInt(r.headers.get('Retry-After'), 10) || 2));
      await new Promise((ok) => setTimeout(ok, att * 1000)); r = await rep();
    }
    if (r.status === 204) return {};
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error((j.error && j.error.message) || 'erreur ' + r.status); e.statut = r.status; throw e; } return j;
  }
  const silences = new Map();
  function silence(sec) {   // fichier son vide (8 kHz, mono, 8 bits) de la bonne durée ; 12 au plus en mémoire (chacun pèse environ 1,7 Mo pour 3 min 30)
    if (silences.has(sec)) { const u = silences.get(sec); silences.delete(sec); silences.set(sec, u); return u; }
    for (const [k, u] of silences) { if (silences.size < 12) break; if (audio.src === u) continue; URL.revokeObjectURL(u); silences.delete(k); }
    const n = sec * 8000, b = new DataView(new ArrayBuffer(44 + n)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true);
    new Uint8Array(b.buffer).fill(128, 44);
    const u = URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); silences.set(sec, u); return u;
  }
  // l'adresse du silence n'est fabriquée qu'au moment où le titre est joué (getter) : afficher 500 titres ne remplit plus la mémoire
  const avecSilence = (o) => { delete o.url; Object.defineProperty(o, 'url', { get: () => silence(Math.max(1, Math.round(o.duree || 1))), enumerable: false, configurable: true }); return o; };
  const typeDe = (al) => !al ? 'SG' : al.album_type === 'compilation' ? 'CP' : al.album_type === 'single' ? ((al.total_tracks || 1) >= 4 ? 'EP' : 'SG') : 'AL';
  const LONG = { SG: 'Single', EP: 'EP', AL: 'Album', CP: 'Compilation' };   // Spotify range les EP dans « single » : on les reconnaît à leurs 4 à 6 titres
  const piste = (x) => { const d = Math.max(1, Math.round(x.duration_ms / 1000)), im = x.album && x.album.images || [];
    return avecSilence({ nom: x.name, titre: x.name, artiste: x.artists.map((a) => a.name).join(', '), artistes: x.artists.map((a) => ({ id: a.id, name: a.name })), album: x.album && x.album.name || '', pochette: (im[0] || {}).url || '', duree: d, uri: x.uri, spotify: true, type: typeDe(x.album), format: LONG[typeDe(x.album)] || '', annee: ((x.album && x.album.release_date) || '').slice(0, 4) }); };
  const pistesDe = (liste) => liste.map((e) => e && (e.item || e.track || e)).filter((x) => x && x.type === 'track' && x.uri && !x.is_local).map(piste);

  /* ---------- le tiroir du bas : connexion ---------- */
  const GLYPHE = (c = '#1ed760', f = '#0b0b0b') => `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${c}"/><path d="M5.6 9.1c4.2-1.2 9-.8 12.8 1.4M6.4 12.4c3.5-1 7.3-.7 10.4 1.1M7.2 15.4c2.8-.8 5.7-.5 8.1.9" fill="none" stroke="${f}" stroke-width="1.7" stroke-linecap="round"/></svg>`;
  const bas = document.createElement('aside');
  bas.id = 'tiroir-sp'; bas.className = 'tiroir bas'; bas.setAttribute('aria-label', 'Spotify'); bas.hidden = true;
  bas.innerHTML = `
    <div class="jaquette">
      <header class="pl-tete"><span class="pl-face sp-titre">${GLYPHE()}<span>Spotify</span></span>
        <span class="sp-compte" hidden><span class="sp-avatar"></span><span class="sp-nom"></span><span class="sp-badge"></span></span></header>
      <section class="sp-vue sp-off">
        <p class="sp-intro">${t('Relie ton Spotify au K-Player.')}</p>
        <div class="sp-champ"><input type="text" id="sp-id" spellcheck="false" autocomplete="off" placeholder="${t('Client ID de ton appli Spotify')}" aria-label="Client ID">
          <button type="button" class="pl-btn" id="sp-aide-b" title="${t('Comment l’obtenir ?')}" aria-label="${t('Comment l’obtenir ?')}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5M12 16.6v.1"/></svg></button></div>
        <ol class="sp-aide" hidden>
          <li>${t('Ouvre')} <a href="https://developer.spotify.com/dashboard" data-lien>developer.spotify.com/dashboard</a> ${t('et crée une appli (nom libre).')}</li>
          <li>${t('Adresse de retour (Redirect URI) :')} <code>${esc(REDIR.replace('localhost', '127.0.0.1'))}</code> <button type="button" class="sp-copie" id="sp-copie">${t('Copier')}</button></li>
          <li>${t('Coche « Web API » et « Web Playback SDK », puis enregistre.')}</li>
          <li>${t('Dans Settings, copie le Client ID et colle-le ci-dessus.')}</li>
        </ol>
        <p class="sp-msg" id="sp-msg" hidden></p>
        <button type="button" class="sp-bouton" id="sp-connexion">${GLYPHE('currentColor', '#111')}<span class="sp-txt">${t('Se connecter à Spotify')}</span></button>
        <p class="sp-note">${t('Compte Premium requis · aucun mot de passe n’est gardé ici')}</p>
      </section>
      <section class="sp-vue sp-on" hidden>
        <p class="sp-intro sp-etat" id="sp-etat"></p>
        <p class="sp-msg" id="sp-msg2" hidden></p>
        <div class="sp-actions"><button type="button" class="sp-bouton" id="sp-biblio" title="${t('Ouvrir la bibliothèque')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4v16M10 4v16M15.2 5.4l4.6 14.2"/></svg><span class="sp-txt">${t('Bibliothèque')}</span></button>
          <button type="button" class="sp-bouton sp-sec" id="sp-deco" title="${t('Se déconnecter')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v8M7.2 6.6a7.6 7.6 0 1 0 9.6 0"/></svg><span class="sp-txt">${t('Se déconnecter')}</span></button></div>
      </section>
    </div>
    <button type="button" class="sp-lang" aria-label="${t('Rentrer')}" title="${t('Rentrer')}"><svg viewBox="0 0 14 8"><path d="M2 6.5 7 1.5l5 5"/></svg></button>`;
  lecteur.appendChild(bas);
  const off = $('.sp-off', bas), on = $('.sp-on', bas), compte = $('.sp-compte', bas);
  let ouvertBas = false;
  function ouvrirBas(o) {
    if (o === ouvertBas) return; ouvertBas = o;
    const rg = document.getElementById('b-sp-bas'); if (rg) { rg.classList.toggle('ouvert', o); rg.setAttribute('aria-pressed', String(o)); }   // l'encoche montre son état (chevron retourné)
    const dispo = innerHeight - lecteur.getBoundingClientRect().bottom + 46 - 10, h = Math.max(230, Math.min(300, dispo)); bas.style.height = h + 'px';
    const ecart = Math.max(0, (parseFloat(getComputedStyle(bas).top) || 0) - lecteur.offsetHeight);   // marge entre la cassette (ou la manette) et le tiroir, 0 par défaut
    const coupe = () => { bas.style.clipPath = `inset(${Math.max(0, -gsap.getProperty(bas, 'y') - ecart)}px -60px -60px -60px)`; }, dist = h + 4 + ecart;
    gsap.killTweensOf(bas); bas.classList.add('glisse');
    if (o) { if (bas.hidden) { bas.hidden = false; gsap.set(bas, { y: -dist, opacity: 0.85 }); }
      gsap.to(bas, { y: 0, opacity: 1, duration: reduit ? 0.01 : 0.5, ease: 'back.out(1.1)', onStart: coupe, onUpdate: coupe, onComplete: () => { bas.style.clipPath = ''; bas.classList.remove('glisse'); } }); }
    else gsap.to(bas, { y: -dist, opacity: 0.85, duration: 0.32, ease: 'power2.in', onStart: coupe, onUpdate: coupe, onComplete: () => { bas.hidden = true; bas.style.clipPath = ''; } });
  }
  window.__sp = { basculer: () => ouvrirBas(!ouvertBas), ouvrir: ouvrirBas, artiste: (a) => ouvrirArtisteEtBiblio(a), majCoeurs: (s) => majCoeurs(s) };
  $('.sp-lang', bas).addEventListener('click', () => ouvrirBas(false));
  const permuter = (de, vers) => { if (vers.hidden === false) return; gsap.to(de, { opacity: 0, duration: 0.18, onComplete: () => { de.hidden = true; vers.hidden = false; gsap.fromTo(vers, { opacity: 0 }, { opacity: 1, duration: 0.3, clearProps: 'opacity' }); } }); };
  const dire = (el, txt) => { el.hidden = !txt; el.textContent = txt || ''; if (txt && !reduit) gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 }); };
  $('#sp-id', bas).value = lire().id || '';
  $('#sp-aide-b', bas).addEventListener('click', () => { const a = $('.sp-aide', bas); a.hidden = !a.hidden; if (!a.hidden) gsap.from(a, { opacity: 0, y: -4, duration: 0.3 }); });
  bas.addEventListener('click', (e) => { const a = e.target.closest('[data-lien]'); if (a) { e.preventDefault(); ouvrirLien(a.href); } });
  $('#sp-copie', bas).addEventListener('click', (e) => { navigator.clipboard && navigator.clipboard.writeText(REDIR.replace('localhost', '127.0.0.1')); e.currentTarget.textContent = t('Copié'); setTimeout(() => { e.currentTarget.textContent = t('Copier'); }, 1500); });
  $('#sp-connexion', bas).addEventListener('click', () => {
    const id = $('#sp-id', bas).value.trim(), msg = $('#sp-msg', bas); { const s = $('#sp-connexion span', bas); if (!s.dataset.lib && !s.querySelector('.sp-points')) s.dataset.lib = s.innerHTML; }
    if (!loopback) return dire(msg, t('Ouvre cette page par http://127.0.0.1:') + location.port + '/ (Spotify refuse « localhost »).');
    if (!/^[0-9a-f]{32}$/i.test(id)) return dire(msg, t('Le Client ID fait 32 caractères (lettres et chiffres).'));
    dire(msg, ''); $('#sp-connexion span', bas).innerHTML = '<span class="sp-points"><i></i><i></i><i></i></span>'; demarrerConnexion(id);
  });
  $('#sp-deco', bas).addEventListener('click', () => { localStorage.removeItem(CLE); try { player && player.disconnect(); } catch (e) {} player = null; deviceId = null; playlists = likes = recents = null; localStorage.removeItem(RECENTS); fermerBiblio(); compte.hidden = true; permuter(on, off); aideCassette(t('Spotify déconnecté')); setTimeout(majLogo, 100); });
  const aideCassette = (m) => K.aide(m, null, null, 2200);

  /* ---------- la bibliothèque du haut, à la place de l'afficheur ---------- */
  const vue = $('.ecran-vue', ecran), biblio = document.createElement('div');
  biblio.className = 'sp-biblio';
  biblio.innerHTML = `
    <div class="sp-haut"><label class="sp-recherche"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="text" id="sp-q" name="kp-recherche" autocomplete="off" autocapitalize="off" enterkeyhint="search" spellcheck="false" placeholder="${t('Titre, artiste, album… (dans tout Spotify)')}" aria-label="${t('Rechercher')}"></label>
      <button type="button" class="sp-vu" id="sp-vu" title="${t('Revenir à l’afficheur')}" aria-label="${t('Revenir à l’afficheur')}"><svg class="i-vu" viewBox="0 0 24 24"><path d="M5 20V11M10 20V5M15 20V9M20 20V14"/></svg><svg class="i-film" viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M10.2 9.4l4.6 2.6-4.6 2.6z"/></svg></button></div>
    <nav class="sp-onglets"><button type="button" data-v="pl" class="actif">${t('Playlists')}</button><button type="button" data-v="likes" class="ico" data-aide="${t('Titres likés')}" aria-label="${t('Titres likés')}"><svg viewBox="0 0 24 24"><path d="${COEUR}"/></svg></button><button type="button" data-v="recent" class="ico" data-aide="${t('Récents')}" aria-label="${t('Récents')}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></button><button type="button" data-v="new" data-aide="${t('Nouveautés')}" aria-label="${t('Nouveautés')}">New</button><button type="button" data-v="res" class="ico" data-aide="${t('Recherche')}" aria-label="${t('Recherche')}"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg></button><span class="sp-tete-art" hidden><button type="button" class="sp-retour-art" data-aide="${t('Retour')}" aria-label="${t('Retour')}"><svg viewBox="0 0 24 24"><path d="M14.500 6 8.500 12l6 6"/></svg></button><span class="sp-avatar"></span><span class="sp-art-nom"></span></span></nav>
    <div class="sp-chips" id="sp-chips" hidden></div>
    <p class="sp-msg" id="sp-msg3" hidden></p>
    <ul class="sp-liste" id="sp-liste"></ul>`;
  vue.appendChild(biblio);
  const liste = $('#sp-liste', biblio), q = $('#sp-q', biblio);
  (() => {   // la rangée de genres se fait glisser à la souris (ou à la molette) ; un vrai glissé n'active pas le bouton survolé
    const ch = $('#sp-chips', biblio); let x0 = 0, s0 = 0, bas = false;
    ch.addEventListener('pointerdown', (e) => { bas = true; glisse = false; x0 = e.clientX; s0 = ch.scrollLeft; });
    window.addEventListener('pointermove', (e) => { if (!bas) return; const d = e.clientX - x0; if (Math.abs(d) > 4) { glisse = true; ch.classList.add('prise'); } if (glisse) ch.scrollLeft = s0 - d; });
    window.addEventListener('pointerup', () => { if (!bas) return; bas = false; ch.classList.remove('prise'); setTimeout(() => { glisse = false; }, 0); });
    ch.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { ch.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  })();
  let pays = 'FR', artistes = [], artisteActif = null, vueActive = 'pl', avant = 'pl', playlists = null, likes = null, recents = null, resultats = [], albums = [], plActif = null, biblioVoulue = false;
  const msg3 = (m) => dire($('#sp-msg3', biblio), m);
  const arts = (it) => it.artistes && it.artistes.length ? it.artistes.map((a, i) => a.id ? `<span class="sp-art" data-i="${i}" title="${t('Voir la page de l’artiste')}">${esc(a.name)}</span>` : esc(a.name)).join(', ') : esc(it.artiste || '');
  const ONGLETS = { pl: 'Playlists', likes: 'Titres likés', recent: 'Récents', new: 'Nouveautés', res: 'Résultats' };
  let retourArt = 'res';
  function ouvrirArtiste(a) { if (!a || !a.id) return; if (vueActive !== 'art') retourArt = vueActive; artisteActif = { id: a.id, name: a.name }; montrer('art'); }   // le nom d'un artiste, partout : sa page
  function lignes(items, quoi, ajout) {   // ajout : on prolonge la liste au lieu de la refaire
    const avant = ajout ? liste.children.length : 0; if (!ajout) liste.innerHTML = '';
    if (!items.length) { if (ajout) return; liste.innerHTML = `<li class="sp-vide">${esc(quoi)}</li>`; return; }
    items.forEach((it) => { const li = document.createElement('li'); if (it.section) { li.className = 'sp-section' + (it.nav ? ' sp-nav' : ''); li.textContent = it.section; if (it.nav) li.addEventListener('click', it.nav); liste.appendChild(li); return; } if (it.rond) li.classList.add('rond'); if (it.id && it.id === plActif) li.classList.add('en-cours');
      li.innerHTML = `<span class="sp-pochette" style="background-image:url('${esc(it.image || '')}')"></span><span class="t"><b>${esc(it.nom)}</b>${arts(it) || it.sous ? `<i>${arts(it)}${it.sous ? `<small>${esc(it.sous)}</small>` : ''}</i>` : ''}</span><span class="ty">${it.type ? `<em>${esc(it.type)}</em>` : ''}</span><span class="d">${esc(it.droite || '')}</span><span class="pc">${it.plus ? `<button type="button" class="sp-plus" title="${t('Ajouter à ma playlist')}" aria-label="${t('Ajouter à ma playlist')}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>` : ''}</span>`;
      if (it.fiche && /^spotify:(track|album):/.test(it.fiche.uri || '')) {   /* titre ou projet (album, EP, single) : un cœur sur la vignette, seulement au survol */
        const cv = $('.sp-pochette', li), cb = document.createElement('button'); cb.type = 'button'; cb.className = 'sp-coeur-l' + (/^spotify:album:/.test(it.fiche.uri) ? ' projet' : ''); cb.dataset.uri = it.fiche.uri; cb.setAttribute('aria-label', 'Favori');
        cb.innerHTML = `<svg viewBox="0 0 24 24"><path class="halo" d="${COEUR}"/><path class="trait" d="${COEUR}"/></svg>`; cv.appendChild(cb);
        cb.classList.toggle('aime', coeurs.get(it.fiche.uri) === true);
        cv.addEventListener('pointerenter', () => { if (!coeurs.has(it.fiche.uri) && !enCours.has(it.fiche.uri)) { enCours.add(it.fiche.uri); etatAime(it.fiche.uri).then((v) => { enCours.delete(it.fiche.uri); if (!coeurs.has(it.fiche.uri)) coeurs.set(it.fiche.uri, v); majCoeurs(); }); } });
        ['click', 'dblclick', 'pointerdown'].forEach((e) => cb.addEventListener(e, (ev) => ev.stopPropagation()));
        cb.addEventListener('click', () => basculerAime(it.fiche));
        cb.dataset.aide = t(texteCoeur(it.fiche));
      }
      li.querySelectorAll('.sp-art').forEach((s) => { const a = it.artistes[+s.dataset.i]; s.addEventListener('click', (e) => { e.stopPropagation(); ouvrirArtiste(a); }); s.addEventListener('dblclick', (e) => e.stopPropagation()); });
      const tt = [...li.querySelectorAll('.t > b, .t > i')]; li.addEventListener('pointerenter', () => tt.forEach((e) => K.defiler(e))); li.addEventListener('pointerleave', () => tt.forEach((e) => K.arreter(e)));   /* chaque ligne (titre, artistes) défile à part */
      const pb = $('.sp-plus', li); if (pb) pb.addEventListener('click', (e) => { e.stopPropagation(); typeof it.plus === 'function' ? it.plus(pb) : ajouter(it.plus, pb); });
      li.addEventListener('click', () => { liste.querySelectorAll('li.choisi').forEach((e) => e.classList.remove('choisi')); li.classList.add('choisi'); if (it.fiche) apercu(it.fiche); if (it.clic1) it.clic1(li); });   /* un clic : on sélectionne et on lit la fiche à gauche */
      li.addEventListener('dblclick', () => it.clic(li));                                                                                                /* un double-clic : on lance */
      liste.appendChild(li); });
    if (!reduit && garde == null) gsap.from([...liste.children].slice(avant), { opacity: 0, y: 6, duration: 0.3, stagger: 0.025, clearProps: 'opacity,transform' });
  }
  const img = (l) => (l && l.length ? l[Math.min(l.length - 1, 1)].url : '');
  function ligneTitre(x) {
    return { nom: x.titre, image: x.pochette, artiste: x.artiste, artistes: x.artistes, type: 'SG',  /* un titre seul se joue seul : c'est un single, même s'il vient d'un album (le détail est dans la fiche) */ droite: mm(x.duree), fiche: x, plus: x, clic: () => jouerPiste(x) };
  }
  function ligneAlbum(al) {
    const art = (al.artists || []).map((x) => x.name).join(', '), tp = typeDe(al);
    return { id: al.id, nom: al.name, image: img(al.images), artiste: art, artistes: al.artists, type: tp, droite: (al.release_date || '').slice(0, 4), plus: (bt) => ajouterTout(() => pistesAlbum(al), bt),
      fiche: { titre: al.name, artiste: art, artistes: al.artists, spotify: true, uri: 'spotify:album:' + al.id, pochette: (al.images[0] || {}).url || '', format: LONG[tp] || 'Album', annee: (al.release_date || '').slice(0, 4), piste: (al.total_tracks || '') + ' titres' }, clic: () => jouerAlbum(al) };
  }
  /* playlists : les plus écoutées depuis la cassette d'abord (puis la plus récente en cas d'égalité) ; celles jamais lancées gardent l'ordre de Spotify, à la suite */
  const coeurs = new Map(), enCours = new Set();
  const RECENTS = 'kp-sp-rec';
  const recentsLocaux = () => { try { return JSON.parse(localStorage.getItem(RECENTS) || '[]').filter((x) => x.artistes && x.artistes[0] && x.artistes[0].id).map((x) => avecSilence({ ...x, spotify: true })); } catch (e) { return []; } };   // les anciennes entrées sans identifiant d'artiste sont écartées : la liste de Spotify les redonne
  audio.addEventListener('loadstart', () => { const m = K.st.liste[K.st.idx]; if (!m || !m.spotify) return;
    const { url, ...nu } = m; let l = []; try { l = JSON.parse(localStorage.getItem(RECENTS) || '[]'); } catch (e) {}
    l = [nu, ...l.filter((x) => x.uri !== m.uri)].slice(0, 30); localStorage.setItem(RECENTS, JSON.stringify(l)); recents = null; });
  const STATS = 'kp-sp-pl', stats = () => { try { return JSON.parse(localStorage.getItem(STATS) || '{}'); } catch (e) { return {}; } };
  const compter = (id) => { const s = stats(), e = s[id] || { n: 0, t: 0 }; e.n++; e.t = Date.now(); s[id] = e; localStorage.setItem(STATS, JSON.stringify(s)); };
  const triPlaylists = (l) => { const s = stats(); return l.map((p, i) => ({ p, i, e: s[p.id] || { n: 0, t: 0 } })).sort((a, b) => b.e.n - a.e.n || b.e.t - a.e.t || a.i - b.i).map((x) => x.p); };
  /* nouveautés : les sorties du moment par genre (filtre « nouveautés » de la recherche Spotify) */
  const GENRES = ['hip hop', 'rap', 'r&b', 'soul', 'funk', 'pop', 'rock', 'electro', 'jazz', 'reggae', 'afrobeats', 'latin']; let genreNew = GENRES[0], glisse = false;
  const dateCourte = (d) => { const p = (d || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] : (p[1] ? p[1] + '/' + p[0].slice(2) : p[0] || ''); };
  /* un genre : Spotify ne rend que 10 sorties par appel ; on en charge 10 de plus à chaque fois qu'on arrive en bas de la liste (jusqu'à 50) */
  let pageNew = null;
  async function pageSuivante(premiere) {
    const pg = pageNew; if (!pg || pg.fini || pg.charge) return []; pg.charge = true;
    try {
      let r = await api('/search?type=album&limit=10&offset=' + pg.offset + '&q=' + encodeURIComponent(pg.q));
      let items = (r.albums.items || []).filter(Boolean);
      if (premiere && !items.length) { pg.q = 'tag:new ' + pg.genre; r = await api('/search?type=album&limit=10&q=' + encodeURIComponent(pg.q)); items = (r.albums.items || []).filter(Boolean); }
      pg.offset += 10; if (items.length < 10 || pg.offset >= 50) pg.fini = true;
      return items.filter((al) => !pg.vus.has(al.id) && pg.vus.add(al.id));
    } finally { pg.charge = false; }
  }
  liste.addEventListener('scroll', async () => {
    if (vueActive !== 'new' || !pageNew || liste.scrollTop + liste.clientHeight < liste.scrollHeight - 40) return;
    const g = pageNew.genre; try { const plus = await pageSuivante(false); if (plus.length && pageNew && pageNew.genre === g && vueActive === 'new') lignes(plus.map((al) => ({ ...ligneAlbum(al), droite: dateCourte(al.release_date) })), '', true); } catch (e) { msg3(erreurLisible(e)); }
  });
  document.addEventListener('kplayer-langue', () => { if ((vueActive === 'pl' && playlists) || (vueActive === 'likes' && likes) || (vueActive === 'recent' && recents)) montrer(vueActive); });   // la liste se réécrit dans la nouvelle langue (données déjà là : pas de nouvel appel)
  async function montrer(v) {
    couleurOnglet(); vueActive = v; if (v !== 'art') { pageArt = null; teteArtiste(null); } else teteArtiste(artisteActif); $('#sp-chips', biblio).hidden = v !== 'new'; biblio.querySelectorAll('.sp-onglets button[data-v]').forEach((b) => b.classList.toggle('actif', b.dataset.v === (v === 'art' ? 'res' : v))); msg3('');
    try {
      if (v === 'pl') {
        if (!playlists) { liste.innerHTML = `<li class="sp-vide">${t('Chargement…')}</li>`; playlists = (await api('/me/playlists?limit=50')).items.filter(Boolean); }
        lignes(triPlaylists(playlists).map((p) => ({ id: p.id, nom: p.name, image: img(p.images), artiste: p.owner && p.owner.display_name || '', type: 'PL', droite: ((p.tracks || p.items || {}).total || '') + '', plus: (bt) => ajouterTout(() => pistesPlaylist(p), bt), fiche: { titre: p.name, artiste: p.owner && p.owner.display_name || '', pochette: (p.images[0] || {}).url || '', format: 'Playlist', piste: ((p.tracks || p.items || {}).total || '') + ' titres' }, clic: () => jouerPlaylist(p) })), t('Aucune playlist'));
      } else if (v === 'likes') {
        if (!likes) { liste.innerHTML = `<li class="sp-vide">${t('Chargement…')}</li>`; likes = pistesDe((await api('/me/tracks?limit=50')).items); }
        lignes(likes.map((x, i) => ({ nom: x.titre, image: x.pochette, artiste: x.artiste, artistes: x.artistes, type: 'SG',  /* un titre seul se joue seul : c'est un single, même s'il vient d'un album (le détail est dans la fiche) */ droite: mm(x.duree), fiche: x, plus: x, clic: () => jouerPiste(x, likes) })), t('Aucun titre liké'));
      } else if (v === 'recent') {
        liste.innerHTML = `<li class="sp-vide">${t('Chargement…')}</li>`;
        const loc = recentsLocaux(); let net = [], err = null;
        try { const vus = new Set(); net = pistesDe((await api('/me/player/recently-played?limit=50')).items.map((e) => e.track).filter((x) => x && !vus.has(x.uri) && vus.add(x.uri))); } catch (e) { err = e; }
        if (err && !loc.length) throw err;
        const vus2 = new Set(); recents = [...loc, ...net].filter((x) => !vus2.has(x.uri) && vus2.add(x.uri)).slice(0, 50);   // ce que tu viens de lancer ici d'abord (Spotify met du temps à l'inscrire), puis son historique
        lignes(recents.map((x, i) => ({ nom: x.titre, image: x.pochette, artiste: x.artiste, artistes: x.artistes, type: 'SG', droite: mm(x.duree), fiche: x, plus: x, clic: () => jouerPiste(x) })), t('Rien d’écouté récemment'));
      } else if (v === 'new') {
        liste.innerHTML = `<li class="sp-vide">${t('Recherche des sorties…')}</li>`;
        const ch = $('#sp-chips', biblio);
        ch.innerHTML = GENRES.map((g) => `<button type="button" data-g="${esc(g)}" class="${g === genreNew ? 'actif' : ''}">${esc(g)}</button>`).join('');
        ch.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { if (glisse) return; genreNew = b.dataset.g; montrer('new'); }));
        const actif = ch.querySelector('button.actif'); if (actif) ch.scrollTo({ left: actif.offsetLeft - 40, behavior: reduit ? 'auto' : 'smooth' });
        pageNew = { genre: genreNew, offset: 0, fini: false, charge: false, q: 'tag:new genre:"' + genreNew + '"', vus: new Set() };
        const sel = await pageSuivante(true);
        lignes(sel.map((al) => ({ ...ligneAlbum(al), droite: dateCourte(al.release_date) })), t('Spotify ne montre rien de neuf dans ce genre'));
      } else if (v === 'art') {
        const a = artisteActif, l = [];
        liste.innerHTML = `<li class="sp-vide">${t('Chargement…')}</li>`;
        const pg = pageArt = { id: a.id, nom: a.name, mode: 'api', off: 0, lim: 0, fini: false, charge: false, vus: new Set() };
        const topsP = (async () => { try { return pistesDe((await api(`/artists/${a.id}/top-tracks?market=${pays}`)).tracks); } catch (e) { try { return pistesDe((await api('/search?type=track&limit=10&q=' + encodeURIComponent('artist:"' + a.name + '"'))).tracks.items); } catch (e2) { return []; } } })();
        const [tops, disco] = await Promise.all([topsP, pageDisco(pg)]);
        if (pg !== pageArt) return;
        if (tops.length) { l.push({ section: t('Titres populaires') }); tops.slice(0, 10).forEach((x) => l.push(ligneTitre(x))); }
        if (disco.length) { l.push({ section: t('Discographie') }); disco.forEach((al) => l.push(ligneAlbum(al))); }
        lignes(l, t('Rien trouvé'));
        remplirArt();
      } else {
        const l = [];
        if (artistes.length) { l.push({ section: t('Artistes') }); artistes.forEach((a) => l.push({ nom: a.name, image: img(a.images), rond: true, sous: (a.genres || []).slice(0, 2).join(', '), fiche: { titre: a.name, artiste: '', pochette: (a.images[0] || {}).url || '', format: t('Artiste'), piste: (a.genres || []).slice(0, 2).join(', ') }, clic1: () => ouvrirArtiste(a), clic: () => ouvrirArtiste(a) })); }
        if (albums.length) { l.push({ section: t('Albums, EP et singles') }); albums.forEach((al) => l.push(ligneAlbum(al))); }
        if (resultats.length) { l.push({ section: t('Titres') }); resultats.forEach((x) => l.push(ligneTitre(x))); }
        lignes(l, q.value.trim() ? t('Rien trouvé') : t('Tape pour chercher dans tout Spotify'));
      }
    } catch (e) { liste.innerHTML = ''; msg3(erreurLisible(e)); }
  }
  biblio.querySelectorAll('.sp-onglets button[data-v]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.v !== 'res') avant = b.dataset.v; montrer(b.dataset.v); }));
  /* onglet actif : il prend la couleur d'accent du skin (plus de trait dessous) ; si cette couleur se lit mal sur le papier, on la fonce vers l'encre */
  const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const mesure = (parent, valeur) => { const s = document.createElement('span'); parent.appendChild(s); s.style.color = valeur; const c = getComputedStyle(s).color; s.remove(); return /\d/.test(c) ? c : null; };
  const contraste = (c1, c2) => { const a = lum(c1), b = lum(c2); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  function couleurOnglet() {
    const acc = mesure(biblio, 'var(--accent)'), pap = mesure(biblio, 'var(--papier)');
    if (acc && pap) biblio.style.setProperty('--onglet-actif', contraste(acc, pap) >= 3 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 62%, currentColor)');
    /* noms d'artiste cliquables : au survol, la couleur d'accent du skin (un peu foncée si elle se lit mal sur le fond) ; un skin peut imposer la sienne avec --lien-hover / --lien-repos */
    const accB = mesure(document.body, 'var(--accent)'), papB = mesure(document.body, 'var(--papier)'), accC = mesure(document.body, 'var(--accent)'), etC = mesure(document.body, 'var(--et-blanc)');
    if (acc && pap) biblio.style.setProperty('--lien', contraste(acc, pap) >= 3 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 72%, var(--papier-encre, #000))');
    if (accB && papB) document.body.style.setProperty('--lien', contraste(accB, papB) >= 3 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 72%, var(--papier-encre, #000))');
    if (accC && etC) document.body.style.setProperty('--lien-cass', contraste(accC, etC) >= 3 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 72%, var(--encre))');
  }
  new MutationObserver(() => { setTimeout(couleurOnglet, 120); setTimeout(couleurOnglet, 700); }).observe(document.body, { attributes: true, attributeFilter: ['data-skin'] });
  setTimeout(couleurOnglet, 400);
  /* page d'un artiste : retour + photo dans la barre d'onglets, titres populaires puis toute la discographie (qui se charge en défilant) */
  let pageArt = null; const photos = new Map();
  $('.sp-retour-art', biblio).addEventListener('click', () => montrer(retourArt));
  async function teteArtiste(a) {
    const tete = $('.sp-tete-art', biblio); tete.hidden = !a; biblio.classList.toggle('sp-en-artiste', !!a); if (!a) return;
    const av = $('.sp-avatar', biblio); $('.sp-art-nom', biblio).textContent = a.name; av.style.backgroundImage = ''; av.textContent = (a.name || '?').trim().charAt(0).toUpperCase();
    let u = a.images && a.images.length ? img(a.images) : photos.get(a.id);
    if (!u) { try { u = img((await api('/artists/' + a.id)).images); photos.set(a.id, u); } catch (e) {} }
    if (u && artisteActif && artisteActif.id === a.id) { av.style.backgroundImage = `url('${u}')`; av.textContent = ''; }
  }
  async function pageDisco(pg) {   // un morceau de discographie : l'API des artistes, ou à défaut la recherche d'albums de ce nom
    if (pg.fini || pg.charge) return []; pg.charge = true;
    try {
      let items = [], ok = false;
      if (pg.mode === 'api') {
        for (const lim of pg.lim ? [pg.lim] : [50, 20, 10]) {
          try { const r = await api(`/artists/${pg.id}/albums?include_groups=album,single&limit=${lim}&offset=${pg.off}`); items = (r.items || []).filter(Boolean); pg.lim = lim; pg.off += lim; pg.fini = items.length < lim || !r.next; ok = true; break; }
          catch (e) { if (e.statut === 401) throw e; }
        }
        if (!ok) { pg.mode = 'recherche'; pg.off = 0; }
      }
      if (pg.mode === 'recherche') {
        const r = await api('/search?type=album&limit=10&offset=' + pg.off + '&q=' + encodeURIComponent('artist:"' + pg.nom + '"'));
        const brut = (r.albums.items || []).filter(Boolean); pg.off += 10; pg.fini = brut.length < 10 || pg.off >= 50;
        items = brut.filter((al) => (al.artists || []).some((x) => x.id === pg.id));
      }
      return items.filter((al) => !pg.vus.has(al.id) && pg.vus.add(al.id)).sort((x, y) => (y.release_date || '').localeCompare(x.release_date || ''));
    } finally { pg.charge = false; }
  }
  async function plusArt() {
    const pg = pageArt; if (!pg || pg.fini || pg.charge || vueActive !== 'art') return false;
    try { const plus = await pageDisco(pg); if (pg !== pageArt || vueActive !== 'art') return false; if (plus.length) lignes(plus.map(ligneAlbum), '', true); return plus.length > 0; } catch (e) { msg3(erreurLisible(e)); return false; }
  }
  async function remplirArt() { for (let i = 0; i < 6 && pageArt && !pageArt.fini && liste.scrollHeight <= liste.clientHeight + 40; i++) { if (!(await plusArt())) break; } }   // la 1re page ne remplit pas la liste : on charge la suite sans attendre
  liste.addEventListener('scroll', () => { if (vueActive === 'art' && liste.scrollTop + liste.clientHeight >= liste.scrollHeight - 40) plusArt(); });
  /* Spotify renvoie aussi des noms qui ressemblent seulement (« kal » donne Calypsian) : on classe d'abord le nom exact, puis le mot entier, puis le texte contenu, et on écarte le reste dès qu'il y a de vrais résultats */
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const note = (q, textes) => { let n = 0; for (const x of textes) { const s = norm(x); if (!s) continue; n = Math.max(n, s === q ? 3 : (' ' + s + ' ').includes(' ' + q + ' ') ? 2 : s.includes(q) ? 1 : 0); } return n; };
  function affiner(brut, titres, albs, arts, suite) {
    const q = norm(brut); if (!q) return [titres, albs, arts];
    const tri = (liste, textes) => liste.map((x, i) => ({ x, i, n: note(q, textes(x)) })).sort((a, b) => b.n - a.n || a.i - b.i);
    const T = tri(titres, (x) => [x.titre, x.artiste, x.album]), A = tri(albs, (x) => [x.name, ...(x.artists || []).map((y) => y.name)]), R = tri(arts, (x) => [x.name]);
    if (![...T, ...A, ...R].some((e) => e.n > 0)) return suite ? [[], [], []] : [titres, albs, arts];   // aucune correspondance exacte (faute de frappe ?) : on garde la liste de Spotify (sur les pages suivantes, on n'ajoute rien)
    return [T, A, R].map((l) => l.filter((e) => e.n > 0).map((e) => e.x));
  }
  let tQ = 0, pageRech = null, garde = null;
  liste.addEventListener('scroll', async () => {   // recherche : 10 titres et 10 projets de plus à chaque fois qu'on arrive en bas (jusqu'à 100)
    if (vueActive !== 'res' || !pageRech || pageRech.fini || pageRech.charge || liste.scrollTop + liste.clientHeight < liste.scrollHeight - 40) return;
    const pg = pageRech; pg.charge = true;
    try {
      const r = await api('/search?type=album,track&limit=10&offset=' + pg.offset + '&q=' + encodeURIComponent(pg.q));
      if (pg !== pageRech) return;
      const T = pistesDe(r.tracks.items), A = (r.albums.items || []).filter(Boolean);
      pg.offset += 10; if ((r.tracks.items.length < 10 && A.length < 10) || pg.offset >= 100) pg.fini = true;
      const bons = affiner(pg.q, T, A, [], true), vusT = new Set(resultats.map((x) => x.uri)), vusA = new Set(albums.map((x) => x.id));
      const nT = bons[0].filter((x) => !vusT.has(x.uri)), nA = bons[1].filter((x) => !vusA.has(x.id));
      if (nT.length || nA.length) { resultats = resultats.concat(nT); albums = albums.concat(nA); const y = liste.scrollTop; garde = y; await montrer('res'); liste.scrollTop = y; garde = null; }
    } catch (e) { msg3(erreurLisible(e)); } finally { pg.charge = false; garde = null; }
  });
  q.addEventListener('input', () => { clearTimeout(tQ); const v = q.value.trim(); if (!v) { resultats = []; albums = []; artistes = []; return montrer(avant); }   // champ vidé : on revient à l'onglet d'où l'on venait
    if (vueActive !== 'res') avant = vueActive;
    tQ = setTimeout(async () => { try { const r = await api('/search?type=artist,album,track&limit=10&q=' + encodeURIComponent(v)); resultats = pistesDe(r.tracks.items); albums = (r.albums.items || []).filter(Boolean); artistes = ((r.artists || {}).items || []).filter(Boolean);
      const bons = affiner(v, resultats, albums, artistes); resultats = bons[0]; albums = bons[1]; artistes = bons[2].slice(0, 4); pageRech = { q: v, offset: 10, fini: false, charge: false }; await montrer('res'); } catch (e) { msg3(erreurLisible(e)); } }, 350); });
  const erreurLisible = (e) => e.statut === 403 && /recently|scope|insufficient/i.test(e.message || '') ? t('Reconnecte-toi une fois (Se déconnecter, puis Se connecter) pour activer les titres récents.') : e.statut === 403 ? t('Spotify refuse cet accès (mode développeur).') : e.statut === 401 ? t('Session expirée : reconnecte-toi.') : e.message;

  /* afficher / cacher la bibliothèque : le tiroir du haut change de contenu en glissant */
  const vuBtn = $('#sp-vu', biblio);
  const majVu = () => { const film = document.body.classList.contains('mode-video'), txt = t(film ? 'Revenir à la vidéo' : 'Revenir à l’afficheur'); vuBtn.removeAttribute('title'); vuBtn.dataset.aide = txt; vuBtn.setAttribute('aria-label', txt); };   // un film en cours : l'icône est un écran de cinéma ; sinon, les barres de l'afficheur
  new MutationObserver(majVu).observe(document.body, { attributes: true, attributeFilter: ['class'] }); majVu();
  function montrerBiblio(oui) {
    biblioVoulue = oui; const deja = K.ecran.estOuvert();
    const poser = () => { ecran.classList.toggle('sp', oui); if (oui) montrer(vueActive); K.ecran.ouvrir(); };
    if (deja && ecran.classList.contains('sp') !== oui) { K.ecran.rentrer(); setTimeout(poser, reduit ? 0 : 420); } else poser();
  }
  function ouvrirArtisteEtBiblio(a) {   // depuis la cassette ou la fiche de gauche : la bibliothèque s'ouvre sur la page de l'artiste
    if (!a || !a.id) return; if (vueActive !== 'art') retourArt = vueActive; artisteActif = { id: a.id, name: a.name }; vueActive = 'art'; montrerBiblio(true);
  }
  const fermerBiblio = () => { if (ecran.classList.contains('sp')) montrerBiblio(false); };
  document.addEventListener('kplayer-film', fermerBiblio);   // un film se lance alors que la bibliothèque est ouverte : l'image prend sa place dans le tiroir du haut
  $('#sp-biblio', bas).addEventListener('click', () => montrerBiblio(true));
  /* retour à la bibliothèque depuis les VU-mètres : petit bouton en haut à gauche de l'afficheur, présent tant qu'on est connecté */
  const retour = document.createElement('button'); retour.type = 'button'; retour.className = 'sp-retour'; retour.title = retour.ariaLabel = t('Bibliothèque Spotify');
  retour.innerHTML = GLYPHE('currentColor', '#222'); retour.hidden = !lire().acces; vue.appendChild(retour);
  retour.addEventListener('click', () => montrerBiblio(true));
  const majRetour = () => { retour.hidden = !lire().acces; };
  setInterval(majRetour, 1000);
  $('#sp-vu', biblio).addEventListener('click', () => montrerBiblio(false));

  /* ---------- lecture ---------- */
  const pistesAlbum = async (al) => pistesDe((await api(`/albums/${al.id}/tracks?limit=50`)).items.map((x) => ({ ...x, album: { name: al.name, images: al.images, album_type: al.album_type, total_tracks: al.total_tracks, release_date: al.release_date } })));
  const pistesPlaylist = async (p) => { let r; try { r = await api(`/playlists/${p.id}/items?limit=100`); } catch (e) { if (e.statut === 404) r = await api(`/playlists/${p.id}/tracks?limit=100`); else throw e; } return pistesDe(r.items); };
  async function jouerAlbum(al) {
    try { const pistes = await pistesAlbum(al); if (!pistes.length) return msg3(t('Aucun titre lisible dans cet album.')); jouerListe(pistes, 0, al.name); } catch (e) { msg3(erreurLisible(e)); }
  }
  async function jouerPlaylist(p) {
    plActif = p.id; compter(p.id); liste.querySelectorAll('li').forEach((li) => li.classList.remove('en-cours'));
    try { const pistes = await pistesPlaylist(p); if (!pistes.length) return msg3(t('Aucun titre lisible dans cette playlist.')); jouerListe(pistes, 0, p.name); } catch (e) { msg3(erreurLisible(e)); }
  }
  async function ajouterTout(chercher, bouton) {   // le « + » d'un album ou d'une playlist : tous ses titres rejoignent ta sélection
    try { const st = K.st, vus = new Set(st.liste.map((m) => m.uri)), neufs = (await chercher()).filter((x) => !vus.has(x.uri));
      if (!neufs.length) return aideCassette(t('Déjà dans ta playlist')); st.liste.push(...neufs); K.rendreListe(); if ($('#tiroir-pl').hidden) K.tiroir('#tiroir-pl', '#b-pl');
      if (bouton) { bouton.classList.add('fait'); setTimeout(() => bouton.classList.remove('fait'), 1200); } aideCassette(neufs.length + ' ' + t('titres ajoutés'));
    } catch (e) { msg3(erreurLisible(e)); }
  }
  function apercu(f) {   // fiche d'un titre, d'une playlist ou d'un album, lue dans le tiroir de gauche sans rien lancer
    if ($('#tiroir-tag').hidden) K.tiroir('#tiroir-tag', '#b-tag');
    K.majTags(f);
  }
  function jouerPiste(x, contexte) {   // double-clic sur un titre : il se lance et REMPLACE la file (comme tous les lecteurs) ; seule la liste d'où il vient (titres likés) l'accompagne, sinon il joue seul
    const pistes = contexte && contexte.some((m) => m.uri === x.uri) ? contexte.slice() : [x];
    jouerListe(pistes, pistes.findIndex((m) => m.uri === x.uri), '');
  }
  function ajouter(x, bouton) {   // le « + » : on compose sa propre playlist titre par titre
    const st = K.st; if (st.liste.some((m) => m.uri === x.uri)) return aideCassette(t('Déjà dans ta playlist'));
    st.liste.push(x); K.rendreListe(); if ($('#tiroir-pl').hidden) K.tiroir('#tiroir-pl', '#b-pl');
    if (bouton) { bouton.classList.add('fait'); setTimeout(() => bouton.classList.remove('fait'), 1200); }
    aideCassette(t('Ajouté : ') + x.titre);
  }
  function jouerListe(pistes, i, nom) {   // un album, une playlist ou un titre : il remplace la file en cours (le « + » est le seul moyen d'ajouter)
    if (!deviceId) { ouvrirBas(true); return msg3(t('Le lecteur Spotify n’est pas prêt : regarde le message dans le tiroir du bas.')); }
    if (player && player.activateElement) player.activateElement();   // le navigateur veut un geste de l'utilisateur avant de laisser sortir le son
    const st = K.st; st.liste = pistes.slice(); st.idx = -1; st.histo = [];
    K.rendreListe(); K.charger(Math.max(0, i));
    if ($('#tiroir-tag').hidden) K.tiroir('#tiroir-tag', '#b-tag');
    if ($('#tiroir-pl').hidden) K.tiroir('#tiroir-pl', '#b-pl');
  }

  /* ---------- le lecteur Spotify (Web Playback SDK) et la synchronisation avec la cassette ---------- */
  let player = null, deviceId = null, attendu = null, ignore = 0;
  const ig = (ms = 700) => { ignore = Date.now() + ms; }, ignoree = () => Date.now() < ignore;
  function chargerSdk() {
    if (window.Spotify) return Promise.resolve();
    return new Promise((ok, ko) => { window.onSpotifyWebPlaybackSDKReady = ok; const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = () => ko(new Error(t('Le lecteur Spotify n’a pas pu se charger (réseau ?).'))); document.head.appendChild(s); });
  }
  async function lancerLecteur() {
    const etat = $('#sp-etat', bas), m2 = $('#sp-msg2', bas); etat.textContent = t('Réveil du lecteur…');
    try { await chargerSdk(); } catch (e) { return dire(m2, e.message); }
    player = new window.Spotify.Player({ name: 'KPlayer', getOAuthToken: (cb) => jeton().then(cb).catch((e) => { dire($('#sp-msg', bas), t('Connexion perdue : ') + (e && e.message || e)); }), volume: audio.muted ? 0 : audio.volume });
    player.addListener('ready', ({ device_id }) => { deviceId = device_id; etat.textContent = t('Lecteur prêt : le son sort du K-Player.'); dire(m2, ''); });
    player.addListener('not_ready', () => { deviceId = null; etat.textContent = t('Lecteur hors ligne…'); });
    player.addListener('initialization_error', (e) => dire(m2, e.message));
    player.addListener('authentication_error', (e) => dire(m2, t('Authentification : ') + e.message));
    player.addListener('account_error', (e) => dire(m2, t('Spotify refuse le compte : ') + (e.message || '')));
    player.addListener('playback_error', (e) => dire(m2, e.message));
    player.addListener('player_state_changed', surEtat);
    player.connect();
    setTimeout(() => { if (!deviceId) dire(m2, (m2.textContent ? m2.textContent + ' — ' : '') + t('Le lecteur ne répond pas. Firefox : Réglages > Général > Contenu DRM à cocher. Sinon essaie Edge ou Chrome.')); }, 9000);
  }
  function surEtat(s) {   // Spotify → cassette : la position et pause/lecture suivent le vrai lecteur
    const m = K.st.liste[K.st.idx]; if (!s || !m || !m.spotify || !s.track_window.current_track || s.track_window.current_track.uri !== m.uri) return;
    const pos = s.position / 1000;
    if (Math.abs(audio.currentTime - pos) > 1.5 && pos < audio.duration) { ig(); audio.currentTime = pos; }
    if (s.paused !== audio.paused && !(s.paused && pos === 0 && audio.currentTime > 1)) { ig(); if (s.paused) audio.pause(); else audio.play().catch(() => {}); }
  }
  // cassette → Spotify : un nouveau morceau, pause, lecture, déplacement dans la barre, volume
  /* une seule source à la fois : dès que la cassette charge un fichier perso ou un film, Spotify est mis en pause (et inversement, la piste de la cassette est alors le fichier vide de Spotify) */
  const taireSpotify = () => { attendu = null; if (player) { try { const r = player.pause(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } };
  audio.addEventListener('loadstart', async () => {
    const m = K.st.liste[K.st.idx]; if (!m) return;
    if (!m.spotify) { taireSpotify(); return; }
    if (!deviceId) return;
    attendu = m.uri;
    try { await api('/me/player/play?device_id=' + deviceId, { method: 'PUT', body: JSON.stringify({ uris: [m.uri] }) }); }
    catch (e) { dire($('#sp-msg2', bas), erreurLisible(e)); msg3(erreurLisible(e)); return; }
    const c = K.st.liste[K.st.idx]; if (!c || c.uri !== m.uri) taireSpotify();   // pendant l'attente, on est passé à autre chose : on ne laisse pas Spotify démarrer
  });
  audio.addEventListener('pause', () => { const m = K.st.liste[K.st.idx]; if (player && m && m.spotify && !ignoree() && !audio.ended && attendu === m.uri) player.pause(); });
  audio.addEventListener('play', () => { const m = K.st.liste[K.st.idx]; if (player && m && m.spotify && !ignoree() && attendu === m.uri) player.resume(); });
  audio.addEventListener('seeked', () => { const m = K.st.liste[K.st.idx]; if (player && m && m.spotify && !ignoree() && attendu === m.uri) player.seek(Math.round(audio.currentTime * 1000)); });
  const synthVu = () => { const m = K.st.liste[K.st.idx]; K.vuSynth && K.vuSynth(!!(m && m.spotify && !audio.paused)); };   // le son de Spotify est protégé : les VU-mètres suivent une animation de rythme
  ['play', 'pause', 'emptied', 'loadstart', 'ended'].forEach((e) => audio.addEventListener(e, () => setTimeout(synthVu, 30)));
  audio.addEventListener('volumechange', () => { if (player) player.setVolume(audio.muted ? 0 : audio.volume); });
  audio.volume = audio.volume; setInterval(() => { const m = K.st.liste[K.st.idx]; if (player && m && m.spotify && !audio.paused) player.getCurrentState().then(surEtat).catch(() => {}); }, 4000);
  // le son de la cassette (vide) reste coupé à l'oreille : Spotify joue le vrai

  /* ---------- le logo « Spotify en cours » sur la cassette, à droite du carré A ---------- */
  const logo = K.svgEl('g', { id: 'logo-sp', transform: 'translate(124 114.5) scale(.72)', style: 'cursor:pointer; pointer-events: all' }, K.svg);
  K.svgEl('circle', { r: 26, fill: 'transparent' }, logo);   // zone de clic un peu plus large que la pastille
  const dedans = K.svgEl('g', {}, logo);
  const rond = K.svgEl('circle', { r: 19, fill: '#171513' }, dedans);
  const traits = K.svgEl('path', { d: 'M-11-5.6c8.4-2.4 18-1.6 25.6 2.8M-9.6 1.1c7-1.9 14.7-1.4 20.8 2.2M-7.9 7.2c5.6-1.6 11.4-1 16.1 1.8', fill: 'none', stroke: '#f4efe3', 'stroke-width': 3.4, 'stroke-linecap': 'round' }, dedans);
  /* survol : la pastille grossit un peu, et l'étiquette adhésive de l'appli dit ce que fait le clic (jamais l'infobulle du système) */
  const texteLogo = () => lire().acces ? (ecran.classList.contains('sp') && K.ecran.estOuvert() ? 'Refermer la bibliothèque' : 'Ouvrir la bibliothèque Spotify') : 'Se connecter à Spotify';
  let attLogo = 0;
  logo.addEventListener('pointerenter', () => { gsap.to(dedans, { scale: 1.18, svgOrigin: '0 0', duration: 0.35, ease: 'back.out(2)', overwrite: true }); clearTimeout(attLogo);
    attLogo = setTimeout(() => { const rb = logo.getBoundingClientRect(); K.aide(texteLogo(), rb.left + rb.width / 2, rb.top, 0); }, 350); });
  logo.addEventListener('pointerleave', () => { gsap.to(dedans, { scale: 1, svgOrigin: '0 0', duration: 0.4, ease: 'power2.out', overwrite: true }); clearTimeout(attLogo); const b = document.getElementById('bulle'); if (b && b.dataset.survol) b.hidden = true; });
  logo.addEventListener('click', () => { clearTimeout(attLogo); const b = document.getElementById('bulle'); if (b) b.hidden = true; });
  logo.addEventListener('click', (e) => { e.stopPropagation();   // pas connecté : le tiroir du bas (identifiants) ; connecté : la bibliothèque s'ouvre, un second clic la referme
    if (!lire().acces) return ouvrirBas(!ouvertBas);
    if (ecran.classList.contains('sp') && K.ecran.estOuvert()) { K.ecran.rentrer(); setTimeout(() => { if (!K.ecran.estOuvert()) ecran.classList.remove('sp'); }, reduit ? 0 : 600); }   // deuxième clic : le tiroir se referme, point ; l'afficheur reviendra par le bouton de l'écran
    else montrerBiblio(true); });
  let logoVu = 0;   // 0 : pas connecté, ou un média personnel joue (noir et blanc) ; 1 : bibliothèque Spotify active (vert)
  const majLogo = () => { const m = K.st.liste[K.st.idx], n = (lire().acces && !(m && !m.spotify)) ? 1 : 0; if (n === logoVu) return; logoVu = n;
    gsap.to(rond, { attr: { fill: n ? '#1ed760' : '#171513' }, duration: 0.6, ease: 'power2.out' });
    gsap.to(traits, { attr: { stroke: n ? '#0b0b0b' : '#f4efe3' }, duration: 0.6, ease: 'power2.out' }); };
  ['loadstart', 'emptied', 'play'].forEach((e) => audio.addEventListener(e, () => setTimeout(majLogo, 60)));
  setTimeout(majLogo, 300);

  /* l'artiste en grand sur l'étiquette : chaque nom est un lien vers sa page (morceaux Spotify) */
  let attArt = 0, survolArt = null;
  K.svg.addEventListener('mouseover', (e) => { const s = e.target.closest && e.target.closest('.sp-art-svg'); if (s === survolArt) return; survolArt = s; clearTimeout(attArt);
    if (s) attArt = setTimeout(() => { const rb = s.getBoundingClientRect(); K.aide(t('Voir la page de l’artiste'), rb.left + rb.width / 2, rb.top, 0); }, 450);
    else { const b = document.getElementById('bulle'); if (b && b.dataset.survol) b.hidden = true; } });
  K.svg.addEventListener('click', (e) => { const s = e.target.closest && e.target.closest('.sp-art-svg'); if (!s) return;
    const m = K.st.liste[K.st.idx], a = m && m.artistes && m.artistes[+s.dataset.i]; if (!a) return;
    e.stopPropagation(); clearTimeout(attArt); const b = document.getElementById('bulle'); if (b) b.hidden = true; ouvrirArtisteEtBiblio(a); }, true);

  /* encoche sous le bouton lecture : ouvre et referme le tiroir de connexion (même geste que l'encoche du haut, en plus petit) */
  const enc = K.svgEl('g', { id: 'b-sp-bas', class: 'trap-bas', role: 'button', tabindex: '0', 'aria-label': 'Connexion et réglages Spotify', 'aria-pressed': 'false' }, K.svg);
  K.svgEl('path', { class: 'coque', d: 'M376,513H434L429.500,499Q429,496 425.500,496H384.500Q381,496 380.500,499Z' }, enc);
  K.svgEl('path', { class: 'trap-ligne', d: 'M376,513 380.500,499Q381,496 384.500,496H425.500Q429,496 429.500,499L434,513' }, enc);
  K.svgEl('path', { class: 'chev', d: 'M399.500 503.500l5.500 5 5.500-5' }, enc);
  let attEnc = 0;
  enc.addEventListener('pointerenter', () => { clearTimeout(attEnc); attEnc = setTimeout(() => { const rb = enc.getBoundingClientRect(); K.aide(t(ouvertBas ? 'Refermer la connexion Spotify' : 'Connexion et réglages Spotify'), rb.left + rb.width / 2, rb.top, 0); }, 350); });
  enc.addEventListener('pointerleave', () => { clearTimeout(attEnc); const b = document.getElementById('bulle'); if (b && b.dataset.survol) b.hidden = true; });
  enc.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(attEnc); const b = document.getElementById('bulle'); if (b) b.hidden = true; ouvrirBas(!ouvertBas); });
  enc.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrirBas(!ouvertBas); } });

  /* ---------- favoris : le cœur ajoute ou retire le titre de « Titres likés » dans Spotify ---------- */
  const estTitre = (m) => !!(m && m.spotify && m.uri && /^spotify:(track|album):/.test(m.uri) && lire().acces);   // un titre ou un projet entier (album, EP, single)
  const estAlbum = (m) => !!(m && /^spotify:album:/.test(m.uri || ''));
  const peutAimer = () => { const s = lire().scope; return !s || /user-library-modify/.test(s); };
  async function etatAime(uri) {
    try { const r = await api('/me/library/contains?uris=' + encodeURIComponent(uri)); return !!r[0]; }
    catch (e) { try { const r = await api((/^spotify:album:/.test(uri) ? '/me/albums' : '/me/tracks') + '/contains?ids=' + uri.split(':')[2]); return !!r[0]; } catch (e2) { return false; } }
  }
  const MSG_COEUR = 'Reconnecte-toi une fois (Se déconnecter, puis Se connecter) pour activer les favoris.';
  async function basculerAime(m) {
    if (!estTitre(m)) return;
    if (!peutAimer()) { K.aide(t(MSG_COEUR), null, null, 4200); return; }
    const v = !coeurs.get(m.uri); coeurs.set(m.uri, v); majCoeurs(true);
    const q = '/me/library?uris=' + encodeURIComponent(m.uri), methode = v ? 'PUT' : 'DELETE';
    try { try { await api(q, { method: methode }); } catch (e) { if (e.statut === 401 || e.statut === 403 || e.statut === 429) throw e; await api((estAlbum(m) ? '/me/albums' : '/me/tracks') + '?ids=' + m.uri.split(':')[2], { method: methode }); } }
    catch (e) { coeurs.set(m.uri, !v); majCoeurs(); K.aide(e.statut === 403 ? t(MSG_COEUR) : t('Spotify n’a pas pu enregistrer ce favori.'), null, null, 4200); }
  }
  const coeurSvg = K.svgEl('g', { id: 'b-coeur', class: 'btn', role: 'button', tabindex: '0', 'aria-label': 'Favori', style: 'opacity:0; pointer-events:none' }, K.svg);
  K.svgEl('rect', { class: 'carre', x: 544, y: 68, width: 28, height: 20 }, coeurSvg);
  K.svgEl('path', { class: 'coeur-ico', d: COEUR, transform: 'translate(551.2 70.4) scale(.6)' }, coeurSvg);
  const coeurTiroir = document.createElement('button'); coeurTiroir.type = 'button'; coeurTiroir.className = 'coeur-pochette'; coeurTiroir.setAttribute('aria-label', 'Favori');
  coeurTiroir.innerHTML = `<svg viewBox="0 0 24 24"><path class="halo" d="${COEUR}"/><path class="trait" d="${COEUR}"/></svg>`;
  document.getElementById('tiroir-tag').appendChild(coeurTiroir);
  let attC = 0;
  const texteCoeur = (m) => estAlbum(m) ? (coeurs.get(m.uri) ? 'Retirer de ma bibliothèque' : 'Ajouter à ma bibliothèque') : (coeurs.get(m.uri) ? 'Retirer des titres likés' : 'Ajouter aux titres likés');   // un projet entier va dans « ma bibliothèque » (albums), un titre dans « titres likés »
  const courant = () => K.st.liste[K.st.idx], apercuTags = () => { const dl = document.getElementById('tags'); return dl && dl._m; };
  coeurSvg.addEventListener('pointerenter', () => { clearTimeout(attC); attC = setTimeout(() => { const m = courant(); if (!m) return; const rb = coeurSvg.getBoundingClientRect(); K.aide(t(texteCoeur(m)), rb.left + rb.width / 2, rb.top, 0); }, 350); });
  coeurSvg.addEventListener('pointerleave', () => { clearTimeout(attC); const b = document.getElementById('bulle'); if (b && b.dataset.survol) b.hidden = true; });
  coeurSvg.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(attC); const b = document.getElementById('bulle'); if (b) b.hidden = true; basculerAime(courant()); });
  coeurSvg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); basculerAime(courant()); } });
  coeurTiroir.addEventListener('click', (e) => { e.stopPropagation(); basculerAime(apercuTags()); });
  function majCoeurs(saut) {
    const c = courant(), p = apercuTags(), okC = estTitre(c), okP = estTitre(p);
    coeurSvg.style.opacity = okC ? 1 : 0; coeurSvg.style.pointerEvents = okC ? 'auto' : 'none';
    document.getElementById('tiroir-tag').classList.toggle('coeurok', okP);
    [[okC, c], [okP, p]].forEach(([ok, m]) => { if (ok && !coeurs.has(m.uri) && !enCours.has(m.uri)) { enCours.add(m.uri); etatAime(m.uri).then((v) => { enCours.delete(m.uri); if (!coeurs.has(m.uri)) coeurs.set(m.uri, v); majCoeurs(); }); } });
    const aimeC = okC && coeurs.get(c.uri) === true, aimeP = okP && coeurs.get(p.uri) === true;
    coeurSvg.classList.toggle('aime', aimeC); coeurTiroir.classList.toggle('aime', aimeP); coeurTiroir.classList.toggle('projet', okP && estAlbum(p));   // un projet entier (album, EP, single) : cœur vert Spotify ; un titre : cœur rouge
    coeurTiroir.dataset.aide = okP ? t(texteCoeur(p)) : '';
    document.querySelectorAll('.sp-coeur-l').forEach((b) => { const u = b.dataset.uri, a = coeurs.get(u) === true; b.classList.toggle('aime', a); b.dataset.aide = t(texteCoeur({ uri: u })); });
    if (saut && window.gsap) {   /* petit rebond à l'ajout */
      if (aimeC) gsap.fromTo(coeurSvg.querySelector('.coeur-ico'), { scale: .35, svgOrigin: '558 78' }, { scale: .6, svgOrigin: '558 78', duration: .5, ease: 'back.out(3)' });
      document.querySelectorAll('.sp-coeur-l.aime svg').forEach((s) => gsap.fromTo(s, { scale: .5 }, { scale: 1, duration: .5, ease: 'back.out(3)', clearProps: 'transform' }));
      if (aimeP) gsap.fromTo(coeurTiroir.querySelector('svg'), { scale: .5 }, { scale: 1, duration: .5, ease: 'back.out(3)', clearProps: 'transform' });
    }
  }
  ['loadstart', 'emptied'].forEach((e) => audio.addEventListener(e, () => setTimeout(majCoeurs, 40)));
  setTimeout(majCoeurs, 400);

  /* ---------- démarrage : retour de Spotify, ou session déjà connectée ---------- */
  async function connecte() {
    try {
      const moi = await api('/me'); pays = moi.country || pays;
      compte.hidden = false; $('.sp-nom', bas).textContent = moi.display_name || moi.id; $('.sp-avatar', bas).textContent = (moi.display_name || moi.id || '?')[0].toUpperCase();
      const b = $('.sp-badge', bas); b.textContent = moi.product === 'premium' ? 'Premium' : (moi.product || ''); b.hidden = !moi.product;
      off.hidden = true; on.hidden = false; lancerLecteur(); majLogo();
      if (moi.product && moi.product !== 'premium') dire($('#sp-msg2', bas), t('Spotify annonce une offre « ') + moi.product + t(' » : le lecteur intégré demande Premium.'));
      return true;
    } catch (e) {
      // seul un vrai refus de Spotify (jeton révoqué ou expiré) déconnecte, et le Client ID est toujours gardé ;
      // une panne passagère (réseau pas encore prêt au démarrage, Spotify surchargé) ne touche à rien et on réessaie plus tard
      if (e.auth || e.statut === 401) { ecrire({ acces: null, refresh: null, fin: 0 }); dire($('#sp-msg', bas), t('Connexion perdue : ') + e.message); return false; }
      dire($('#sp-msg', bas), t('Spotify injoignable pour le moment : nouvel essai dans 30 s'));
      clearTimeout(connecte.essai); connecte.essai = setTimeout(() => { if (lire().acces) connecte(); }, 30000);
      return false;
    }
  }
  (async () => {
    const r = await retourSpotify();
    if (r) { ouvrirBas(true); if (r.erreur) return dire($('#sp-msg', bas), r.erreur); }
    if (lire().acces && await connecte() && r && r.ok) setTimeout(() => montrerBiblio(true), 600);   // juste après la connexion : la bibliothèque s'ouvre
  })();
})();
