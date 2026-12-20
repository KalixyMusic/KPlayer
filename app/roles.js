/* KPlayer 2 — rôles des commandes (étape 1 du moteur de skins).
   Chaque élément de l'interface a un RÔLE (lecture, volume, tiroir-playlist…). Les scripts cherchent d'abord l'élément
   qui porte data-kp="<rôle>" (un skin peut donc fournir le sien, placé où il veut), puis retombent sur l'ancien identifiant.
   Rien ne change à l'écran : les éléments actuels reçoivent simplement leur data-kp au passage. */
(function () {
  const ROLES = {
 "b-lecture": "lecture",
 "b-prec": "precedent",
 "b-suiv": "suivant",
 "progres": "progression",
 "prog-plein": "progression-prog-plein",
 "prog-curseur": "progression-prog-curseur",
 "temps": "temps",
 "b-temps": "temps-b-temps",
 "volume": "volume",
 "vol-plein": "volume-vol-plein",
 "vol-curseur": "volume-vol-curseur",
 "b-muet": "muet",
 "hp-onde": "muet-hp-onde",
 "hp-barre": "muet-hp-barre",
 "titre": "titre-titre",
 "artiste": "artiste-artiste",
 "b-alea": "sous-titres",
 "b-repete": "repeter",
 "rep1": "repeter-rep1",
 "face-txt": "face",
 "v-ajout": "importer",
 "v-fermer": "fermer",
 "b-reduire": "reduire",
 "v-skin-prec": "design-precedent",
 "v-skin-suiv": "design-suivant",
 "b-premier": "premier-plan",
 "b-langue": "langue",
 "oreille-g": "tiroir-gauche",
 "oreille-d": "tiroir-droit",
 "b-tag": "tag",
 "b-pl": "playlist",
 "b-ecran": "ecran",
 "pochette": "pochette",
 "pochette-vide": "pochette-pochette-vide",
 "carte": "retourner",
 "tags": "infos",
 "verso-tete": "infos-verso-tete",
 "pl-nom": "nom-playlist",
 "pl-ouvrir": "pl-ouvrir",
 "pl-export": "pl-exporter",
 "pl-vider": "pl-vider",
 "pl-liste": "pl-liste",
 "pl-vide": "pl-vide",
 "depot": "depot-global",
 "vu": "afficheur",
 "e-agrandir": "agrandir",
 "e-detacher": "detacher",
 "e-info": "infos-film",
 "e-vol": "volume-ecran",
 "e-muet": "volume-ecran-e-muet",
 "e-vol-boite": "volume-ecran-e-vol-boite",
 "e-prog": "progression-ecran",
 "e-t0": "temps-ecran",
 "e-t1": "temps-ecran-e-t1",
 "e-detacher-b": "detacher-barre",
 "e-grand": "plein-ecran",
 "rebord": "rebord",
 "osd": "message-ecran",
 "titre-pause": "message-ecran-titre-pause",
 "bulle": "bulle",
 "menu": "menu"
};
  const ROLE_DE = ROLES;
  function q(sel, racine) {
    const r = racine || document, m = /^#([\w-]+)$/.exec(sel);
    if (!m) return r.querySelector(sel);
    const role = ROLE_DE[m[1]];
    if (!role) return r.querySelector(sel);
    const el = r.querySelector('[data-kp="' + role + '"]') || r.querySelector(sel);
    if (el && !el.dataset.kp) el.dataset.kp = role;
    return el;
  }
  window.KPR = { q, ROLES };
})();
