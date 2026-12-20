/* Module « fiche du film » : la cartouche de jeu (cartouche grise à étiquette, sans marque ni image reprise).
   Un design l'active avec  "infos": "cartouche"  dans skin.json. Le moteur appelle la fonction avec de quoi construire ;
   elle rend { cover, front, back, h, ep, mod, plat } : la boîte (faces .tape-cover__face), sa hauteur et son épaisseur. Le moteur la tourne et la range.
   Si le design a posé le dessin de sa cartouche (window.KPInfosCorps = adresse d'un .svg, voir le skin.js de la manette), la fiche est ce dessin avec,
   sur l'étiquette, une image du film et ses infos ; elle ne se retourne pas (plat : true). Sinon, la cartouche dessinée plus bas sert de secours. */
(function () {
  window.KPInfos = window.KPInfos || {};
  window.KPInfos.cartouche = function (c) {
    const { el, sub, kp, face, titre, dTxt, ext, poids, debit, res, haut, K } = c;
    const corps = window.KPInfosCorps;
    if (corps) {
      // dessin de la cartouche (350 x 393 à l'origine, ramené à 300 de large) ; l'image du film est prise à l'instant où l'on ouvre la fiche
      const v = document.getElementById('audio'), cv = el('canvas', 'kc2-img');
      cv.width = cv.height = 280;
      try {
        const g = cv.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, 280, 280);
        if (v && v.videoWidth > 0) { const r = Math.max(280 / v.videoWidth, 280 / v.videoHeight), w = v.videoWidth * r, h = v.videoHeight * r; g.drawImage(v, (280 - w) / 2, (280 - h) / 2, w, h); }
      } catch (e) { /* image illisible : le fond sombre reste */ }
      let langue = '';
      try { const pistes = v && v.audioTracks ? [...v.audioTracks] : []; const p = pistes.find((x) => x.enabled) || pistes[0]; langue = p ? (p.label || p.language || '') : ''; } catch (e) {}
      const ligne = (k, val) => [el('dt', null, k), el('dd', null, val)];
      const tags = el('dl', 'kc2-tags'); tags.append(...ligne(K.t('Durée'), dTxt), ...ligne(K.t('Résolution'), res), ...ligne(K.t('Format'), ext || '—'), ...ligne(K.t('Poids'), poids));
      if (langue) tags.append(...ligne(K.t('Langue'), langue));
      const nom = el('p', 'kc2-titre', titre);
      const img = el('img', 'kc2-corps'); img.src = corps; img.alt = ''; img.draggable = false;
      const front = face('front', img, sub(el('div', 'kc2-pochette'), cv), sub(el('div', 'kc2-infos'), nom, tags), el('p', 'kc2-jeu', 'video game'));
      const back = face('back');
      const cover = sub(el('div', 'tape-cover'), front, back);
      return { cover, front, back, h: 337, ep: 4, mod: 'cartouche2', plat: true, entree: 'fondu' };
    }
    const q = haut >= 2000 ? '4K' : haut >= 1080 ? 'FHD' : haut >= 720 ? 'HD' : haut > 0 ? 'SD' : '—';
    // face : épaulements, bande de rainures à gauche, étiquette noire (logo, durée et format, titre, sceau de qualité), ergot, contacts
    const fTitre = el('p', 'kc-titre kv-titre', titre);
    const etiquette = sub(el('div', 'kc-label'),
      sub(el('div', 'kc-head'), kp(20), el('span', 'kc-seal', q)),
      el('p', 'kc-meta', dTxt + (ext ? ' · ' + ext : '')),
      fTitre,
      el('p', 'kc-foot', 'video game pak'));
    const front = face('front', el('i', 'kc-tenon kc-tenon--g'), el('i', 'kc-tenon kc-tenon--d'), el('div', 'kc-rainures'), etiquette, el('i', 'kc-fleche'), el('div', 'kc-contacts'));
    // dos : étiquette crème (durée, résolution, poids, format, débit), vis
    const ligne = (k, v) => sub(el('div', 'kc-ligne'), el('span', null, k), el('b', null, v));
    const back = face('back', el('i', 'kc-vis kc-vis--a'), el('i', 'kc-vis kc-vis--b'), el('i', 'kc-vis kc-vis--c'), el('i', 'kc-vis kc-vis--d'),
      sub(el('div', 'kc-notice'), el('p', 'kc-notice-t', 'KPLAYER'), ligne(K.t('Durée'), dTxt), ligne(K.t('Résolution'), res), ligne(K.t('Poids'), poids), ligne(K.t('Format'), ext || '—'), ligne('Mb/s', debit)),
      el('div', 'kc-contacts'));
    const bordG = face('left', el('div', 'kc-bord')), bordD = el('div', 'tape-cover__face kc-droit'); bordD.append(el('div', 'kc-bord'));
    const cover = sub(el('div', 'tape-cover'), front, back, bordG, bordD);
    return { cover, front, back, h: 330, ep: 20, mod: 'cartouche', entree: 'fondu' };   // entree « fondu » : elle apparaît en douceur, de face (sans glisser depuis la gauche)
  };
})();
