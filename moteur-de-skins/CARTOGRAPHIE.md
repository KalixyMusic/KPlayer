# Cartographie des commandes de KPlayer (v1 du 12/12/2026)

[English version](CONTROLS-MAP.md)

Relevé du code (`index.html`, `app.js`, `video.js`, `spotify.js`). Sert de base au moteur de skins : chaque ligne
sera un **rôle** qu'un skin peut placer où il veut. Les mentions « à confirmer » seront vérifiées à l'étape 1.

**Lecture du tableau** : *Code* = repère court ; *Rôle* = nom parlant (celui qu'un skin utilisera) ; *Clic* = action ;
*États* = ce que le bouton montre (repos / survol / appuyé / actif) ; *Obligatoire ?* = un skin peut-il s'en passer.

## Organigramme (du plus simple au plus avancé)

```
NIVEAU 1  Écouter                 L  lecture, précédent, suivant, progression, temps, volume, muet, titre, artiste
NIVEAU 2  Choisir comment écouter  A  aléatoire, répéter
NIVEAU 3  Gérer la fenêtre         V  importer, fermer, réduire, design préc./suiv., premier plan, langue
NIVEAU 4  Ouvrir les panneaux      T  oreilles, TAG, PL, languettes, écran (haut), encoche Spotify (bas)
NIVEAU 5  Pochette et infos        P  pochette, retourner, infos, cœur
NIVEAU 6  Playlist                 PL nom, ouvrir, exporter, vider, lignes, dépôt de fichiers
NIVEAU 7  Écran et vidéo           E  afficheur, plein écran, fenêtre détachée, volume, sous-titres, barre de commandes
NIVEAU 8  Spotify                  S  bouton, tiroir de connexion, bibliothèque, onglets, recherche, lignes, cœurs
NIVEAU 9  Aides                    M  bulle d'aide, menu étiquette, message de dépôt
```

## Niveau 1 — Écouter (face de la cassette)

| Code | Rôle | Id actuel | Clic | États |
|---|---|---|---|---|
| L1 | `lecture` | `#b-lecture` | lecture / pause (sans musique : propose d'importer) | icône ▶ / ❚❚ |
| L2 | `precedent` | `#b-prec` | morceau précédent (en aléatoire : suit l'historique) | repos / appuyé |
| L3 | `suivant` | `#b-suiv` | morceau suivant | repos / appuyé |
| L4 | `progression` | `#progres` (+ `#prog-plein`, `#prog-curseur`) | clic ou glisser : se placer dans le morceau ; molette : n/a | rempli de 0 à 100 % |
| L5 | `temps` | `#temps`, `#b-temps` | bascule temps écoulé / temps restant | « 1:24 » / « -2:10 » |
| L6 | `volume` | `#volume` (+ `#vol-plein`, `#vol-curseur`) | clic ou glisser ; molette sur la cassette : ±5 % | 0 à 100 % |
| L7 | `muet` | `#b-muet` (+ `#hp-onde`, `#hp-barre`) | coupe / remet le son | haut-parleur / barré |
| L8 | `titre` | `#titre-zone` / `#titre` | affichage seul, défile s'il est trop long, se fige au survol | — |
| L9 | `artiste` | `#artiste-zone` / `#artiste` | affichage seul (cliquable en mode Spotify : page de l'artiste) | — |

Obligatoires : `lecture`. Tous les autres sont facultatifs (un skin minimal peut n'avoir qu'un bouton).

## Niveau 2 — Choisir comment écouter

| Code | Rôle | Id actuel | Clic | États |
|---|---|---|---|---|
| A1 | `aleatoire` | `#b-alea` | active / coupe l'aléatoire. **Pendant une vidéo, ce même bouton devient « sous-titres et audio »** : il ouvre le menu CC (voir E10) | éteint / allumé ; en vidéo : fermé / menu ouvert |
| A2 | `repeter` | `#b-repete` (+ `#rep1`) | 3 états en boucle : rien -> toute la playlist -> ce morceau | éteint / allumé / allumé + « 1 » |
| A3 | `face` | `#face-txt` | affichage « A » ou « B » du sens de la cassette | — (supprimé dans le skin cristal) |

## Niveau 3 — Gérer la fenêtre

| Code | Rôle | Id actuel | Clic | États |
|---|---|---|---|---|
| V1 | `importer` | `#v-ajout` | ouvre un **menu étiquette à quatre entrées** : *Des fichiers…*, *Un dossier…*, *Un design…* (importe le dossier d'un skin dans `Documents\KPlayer\skins`), *Spotify…* (ouvre le tiroir du bas) | repos / appuyé |
| V2 | `fermer` | `#v-fermer` | **1er clic : arme** (la vis change d'état et **fait apparaître V3**) ; **2e clic dans les 3 secondes : met en pause, sauvegarde et ferme** ; sans 2e clic, se désarme seule | repos / armé (`arme`) |
| V3 | `reduire` | `#b-reduire` | **n'apparaît que quand V2 est armé** (glisse de 12 px) ; réduit (miniature, ou barre des tâches dans l'appli) | caché / visible |
| V4 | `design-precedent` | `#v-skin-prec` | skin précédent | — |
| V5 | `design-suivant` | `#v-skin-suiv` | skin suivant | — |
| V6 | `premier-plan` | `#b-premier` | fenêtre toujours au-dessus (**éteint par défaut**) | éteint / allumé |
| V7 | `langue` | `#b-langue` | langue suivante (fr, en, es, it, de, nl, pt) | texte = code de la langue |

## Niveau 4 — Ouvrir les panneaux

| Code | Rôle | Id actuel | Clic | États |
|---|---|---|---|---|
| T1 | `tiroir-gauche` | `#oreille-g` | ouvre / ferme le tiroir pochette (animation de glissement) | fermé / ouvert |
| T2 | `tiroir-droit` | `#oreille-d` | ouvre / ferme le tiroir playlist | fermé / ouvert |
| T3 | `tag` | `#b-tag` | même effet que T1 | éteint / allumé |
| T4 | `playlist` | `#b-pl` | même effet que T2 | éteint / allumé |
| T5 | `rentrer-gauche` | `.languette[data-tiroir=tag]` | referme le tiroir pochette | — |
| T6 | `rentrer-droit` | `.languette[data-tiroir=pl]` | referme le tiroir playlist | — |
| T7 | `ecran` | `#b-ecran` | sort / rentre l'écran du haut (afficheur ou vidéo) | rentré / sorti |
| T8 | `tiroir-bas` | `#b-sp-bas` (créé par `spotify.js`) | ouvre / ferme le tiroir de connexion Spotify | fermé / ouvert (`aria-pressed`) |

## Niveau 5 — Pochette et infos (tiroir gauche)

| Code | Rôle | Id actuel | Clic | États |
|---|---|---|---|---|
| P1 | `pochette` | `#pochette` (+ `#pochette-vide`) | image du morceau ; dessin par défaut s'il n'y en a pas | — |
| P2 | `retourner` | `#carte` | retourne la pochette (clavier : Entrée / Espace) | recto / verso |
| P3 | `infos` | `#tags`, `#verso-tete` | texte au verso : titre, artiste, album, durée… | — |
| P4 | `coeur` | `#b-coeur` (cassette) et `.coeur-pochette` (tiroir) | Spotify seulement : met en favori le titre en cours (**les deux sont liés**) | contour / plein vert |

## Niveau 6 — Playlist (tiroir droit)

| Code | Rôle | Id actuel | Clic | États |
|---|---|---|---|---|
| PL1 | `nom-playlist` | `#pl-nom` | double-clic : renommer (Entrée valide, Échap annule) ; texte par défaut « MIXTAPE » | affichage / saisie |
| PL2 | `pl-ouvrir` | `#pl-ouvrir` | ouvre un fichier .m3u | — |
| PL3 | `pl-exporter` | `#pl-export` | exporte en .m3u | — |
| PL4 | `pl-vider` | `#pl-vider` | vide la liste | — |
| PL5 | `pl-liste` | `#pl-liste` | double-clic : lit la ligne ; **maintenir et déplacer : réorganise** (au pointeur, avec un trait qui marque la place) ; chaque ligne a un **✕ « Retirer »** | ligne en cours / normale / illisible / en cours de déplacement |
| PL6 | `pl-vide` | `#pl-vide` | message quand la liste est vide | affiché / masqué |
| PL7 | `depot` | `#depot` | zone « Lâche pour ajouter à la playlist » pendant un glisser-déposer | masqué / affiché |

Règle de la file : lancer un fichier **remplace** la file ; seul un dépôt dans la liste ou le « + » **ajoute**.

## Niveau 7 — Écran et vidéo (panneau du haut)

| Code | Rôle | Id actuel | Clic | États |
|---|---|---|---|---|
| E1 | `afficheur` | `#vu` (canvas) | musique : clic = changer de visualiseur ; vidéo : l'image elle-même | musique / vidéo |
| E2 | `agrandir` | `#e-agrandir` | passe en plein écran | — |
| E3 | `detacher` | `#e-detacher` | sort la vidéo en fenêtre | — |
| E4 | `infos-film` | `#e-info` | infos du film (la « cassette VHS » 3D, plein écran seulement) | fermé / ouvert |
| E5 | `volume-ecran` | `#e-vol`, `#e-muet`, `#e-vol-boite` | clic haut-parleur : muet ; survol : curseur | muet / non |
| E6 | `progression-ecran` | `#e-prog` | clic / glisser ; bulle de temps au survol | rempli |
| E7 | `temps-ecran` | `#e-t0`, `#e-t1` | début, durée / temps restant | durée / restant |
| E8 | `detacher-barre` | `#e-detacher-b` | détache (absent en fenêtre) | — |
| E9 | `plein-ecran` | `#e-grand` | réduit / plein écran / revient du mode fenêtre | selon le mode |
| E10 | `sous-titres` | `.rb-btn[data-act=cc]` (plein écran) ; `#b-alea` (cassette) | deux étiquettes : **Sous-titres** (Aucun, chaque piste, *Ouvrir un fichier…*) et **Audio** (une entrée par langue, ou « Une seule piste audio ») ; l'entrée choisie est cochée ; un message éphémère confirme | éteint / allumé / menu ouvert |
| E11 | `rebord` | `#rebord` : `prec`, `lect`, `suiv`, `rep` | mêmes actions que L2, L1, L3, A2 | comme les boutons de la cassette |
| E12 | `fermer-fenetre` | `#fen-croix` | fenêtre : renvoie la vidéo dans la cassette ; plein écran : quitte le plein écran | visible au survol |
| E13 | `poignees` | arcs aux 4 coins de la fenêtre | redimensionne en gardant le format de la vidéo | visibles au survol |
| E14 | `message-ecran` | `#osd`, `#titre-pause` | texte éphémère (volume, saut) / titre en pause | masqué / affiché |

Clavier (vidéo) : Espace = lecture / pause ; ← → = ±5 s (Maj : ±15 s) ; ↑ ↓ = volume ; Échap = quitte le plein écran / le mode minimisé.

## Niveau 8 — Spotify (tiroir du bas et bibliothèque)

| Code | Rôle | Id / classe | Clic | États |
|---|---|---|---|---|
| S1 | `spotify` | bouton rond à côté de la face (créé par `spotify.js`) | déconnecté : ouvre le tiroir du bas ; connecté : ouvre / ferme la bibliothèque | noir (déconnecté) / vert (connecté) |
| S2 | `sp-client-id` | `#sp-id` | saisie du Client ID | — |
| S3 | `sp-aide` | `#sp-aide-b` | explique comment créer l'appli (lien cliquable vers developer.spotify.com) | — |
| S4 | `sp-copier` | `#sp-copie` | copie l'adresse de retour | repos / « fait » |
| S5 | `sp-connexion` | `#sp-connexion` | se connecte | — |
| S6 | `sp-bibliotheque` | `#sp-biblio` | ouvre la bibliothèque | — |
| S7 | `sp-deconnexion` | `#sp-deco` | se déconnecte | — |
| S8 | `sp-rentrer` | `.sp-lang` | ferme le tiroir du bas | — |
| S9 | `sp-recherche` | `#sp-q` | champ de recherche (relie les résultats à l'onglet Recherche) | — |
| S10 | `sp-retour-ecran` | `#sp-vu` | revient à l'afficheur (ou à la vidéo si un film joue) | afficheur / vidéo |
| S11 | `sp-onglets` | `.sp-onglets` : `pl`, `likes`, `recent`, `new`, `res` | change la vue | onglet actif en couleur d'accent |
| S12 | `sp-genres` | `#sp-chips` | filtre les nouveautés (glisser pour faire défiler) | puce active |
| S13 | `sp-ligne` | `li` de `#sp-liste` | 1 clic : pochette + infos dans le tiroir gauche ; 2 clics : lance | choisie / normale |
| S14 | `sp-ajouter` | bouton « + » de la ligne | ajoute à la playlist (le seul moyen de mélanger local et Spotify) | repos / « fait » |
| S15 | `sp-coeur` | `.sp-coeur-l` (sur la pochette de la ligne) | favori d'un titre (rouge) ou d'un projet (vert) | contour / plein |
| S16 | `sp-artiste` | `.sp-art` | page de l'artiste | couleur au survol |
| S17 | `sp-retour` | `.sp-retour`, section `sp-nav` | revient à la liste précédente | — |
| S18 | `sp-message` | `#sp-msg`, `#sp-msg2`, `#sp-msg3`, `#sp-etat` | texte d'état (lecteur prêt, erreurs) | — |

## Niveau 9 — Aides

| Code | Rôle | Id actuel | Rôle |
|---|---|---|---|
| M1 | `bulle` | `#bulle` | infobulle « étiquette adhésive » au survol de chaque commande |
| M2 | `menu` | `#menu` | petit menu étiquette : importer, playlist, infos, premier plan, design suivant, réduire |
| M3 | `depot-global` | `#depot` | voir PL7 |

## Niveau 7 bis — Le lecteur vidéo en détail

### Les quatre modes d'affichage de la vidéo
| Mode | Où | Ce qui est visible | Comment on y entre / en sort |
|---|---|---|---|
| **Écran de la cassette** | tiroir du haut | image, boutons agrandir (E2) et détacher (E3) au survol de l'image ; la cassette garde tous ses boutons | languette T7 ; film lancé |
| **Plein écran** | tout l'écran | image, barre du bas (progression, temps, infos E4, volume E5, détacher E8, réduire E9), rebord de commandes (E10, E11), croix E12 au survol ; **la barre et le logo Spotify s'effacent après quelques secondes sans mouvement** | E2, double-clic sur l'image ; Échap, E9, E12 |
| **Fenêtre détachée** | fenêtre libre (70 % de l'écran au départ) | comme le plein écran, **sans** le bouton infos (E4) ni détacher (E8) ; E9 = retour au plein écran ; E12 = retour à la cassette ; poignées aux 4 coins (E13), format de la vidéo verrouillé | E3 ou E8 ; double-clic en plein écran bascule plein écran / fenêtre |
| **Miniature** | petite cassette en bas à droite, déplaçable | cassette réduite, vidéo repliée | V3 ; double-clic sur la cassette ou Échap pour revenir |

### Boîte d'infos du film (le bouton « i », E4)
Aujourd'hui : une cassette VHS 3D qui entre sur le côté, se retourne au clic (face avant / dos), repart au 2e clic sur « i ».
C'est un **module remplaçable**, pas une commande figée. Proposition :

| Module `infos-film` | Ce qu'il fait | Choisi dans `skin.json` |
|---|---|---|
| `vhs-3d` (actuel) | boîte VHS 3D qui tourne | `"infos-film": "vhs-3d"` |
| `pochette` | simple image de la couverture qui apparaît et disparaît en fondu | `"infos-film": "pochette"` |
| `texte` | fiche texte (titre, année, durée) sans image | `"infos-film": "texte"` |
| `aucun` | le bouton « i » n'existe pas | `"infos-film": "aucun"` |

Un skin peut aussi fournir **son propre module** (un petit fichier `module-infos.js` qui reçoit les infos du film et
dessine ce qu'il veut). Les autres commandes de la vidéo (CC, volume, progression…) sont chacune **facultative** :
un skin « lecteur simple » peut ne garder que lecture, progression, volume et sous-titres.

### Lecteur vidéo : ce qu'un skin peut personnaliser
Positions, formes et images de E2 à E14, dans chaque mode ; le cadre de l'écran (coins `vc`, rainures) ; le rebord ;
le style des étiquettes d'infos (CC, bulle de temps) ; les animations d'entrée / sortie (durées, courbes).

## Habillage : tout ce qui n'est pas une commande mais fait l'esprit d'un skin

| Élément | Où c'est défini aujourd'hui | À rendre réglable par skin |
|---|---|---|
| **Police principale « feutre »** (titres, menus, listes) | `Permanent Marker`, fichier `fonts/PermanentMarker-Regular.ttf`, déclarée sous le nom `Marker` dans `style.css` | oui : `police-feutre` (fichier de police dans le dossier du skin) |
| **Police de l'interface** (champs, petits textes) | `system-ui, Segoe UI, sans-serif` (`style.css`) | oui : `police-texte` |
| **Police de la boîte VHS** | `Besley` / sans-serif, en dur dans `video.css` | dépend du module `vhs-3d` |
| **Infobulles « étiquette adhésive »** (`#bulle`) | `style.css` (.bulle) : papier, ruban adhésif, léger angle | oui : variables `--bulle-fond`, `--bulle-encre`, `--bulle-ruban`, `--bulle-angle`, apparition (durée, courbe) |
| **Menu étiquette** (`#menu`) | `style.css` (.menu, .menu button) : police feutre, survol en couleur d'accent, coche ✓ | oui : mêmes variables que la bulle + `--menu-*` |
| **Bulle de temps de la vidéo** (`#e-bulle`), **étiquette CC** | `video.css` | oui, même famille |
| **Ruban adhésif et papier** | `style.css`, bords et ombres | oui |
| **Couleurs** | variables du skin (`--coque`, `--accent`, `--encre`, …) | déjà fait |
| **Ombres, dégradés, grain** | `skin.css` / `skin.js` | déjà fait (règle d'or : vérifier les artefacts) |
| **Animations** (tiroirs, menus, bulles) | GSAP, durées et courbes en dur dans `app.js` | oui : `--duree`, `--courbe` par famille d'animation |

## États communs à prévoir pour chaque rôle
`repos`, `survol`, `appuye`, `actif` (allumé), `desactive` (grisé), et pour les glissières `valeur` (0 à 1).
Un skin peut les dessiner par image, par classe CSS ou par couleur.

## Éléments sans fonction (décor)
Vitre, rainures, LED, fausses touches, bandes, reflets, grain : ils font l'esprit de chaque skin et n'ont aucun rôle.

## Relevé complété le 12/12/2026
- **Verso de la pochette** : lignes affichées si elles existent : Titre, Artiste (« Artiste inconnu » sinon ; chaque nom est un lien en mode Spotify), Producteur, Album, Format, Année, Genre, Piste, Durée. Le « & » s'écrit dans une autre police (le feutre le dessine comme un « + »).
- **Ce que les skins ajoutent par leur `skin.js`** : décor seulement, aucune commande : `lueur`, `phosphore` (bande du haut qui brille, logo en dégradé, lueur chaude qui respire sur les bobines pendant la lecture), `neon` (tube néon de couleur changeante, halo), `glace` (dégradé givré et grain), `vhs`, `cassette-vhs` (angles, bande en quatre couleurs, rainures, « T-120 », grande fenêtre fumée). Ils lisent `kp.enLecture()` et `kp.surLecture(fn)` pour s'animer avec la lecture : ce lien sera à garder.
- **Le menu statique de `index.html`** (`#menu` avec `data-act`) n'est plus la source des entrées : `popMenu(...)` reconstruit le menu à chaque ouverture.

## Du côté de Winamp et Windows Media Player
Les skins « modernes » de Winamp (XML + images + scripts Maki) et ceux de Windows Media Player (`.wms`, XML + JScript)
décrivent des **éléments** (bouton, curseur, texte, image, groupe), leur **position**, leurs **images par état** et
une **action** parmi une liste fixe. Notre vocabulaire (rôle + position + états) est volontairement le même.
Importer un ancien skin serait donc possible **en partie** : positions, images, boutons et curseurs reliés aux rôles
équivalents (PLAY -> `lecture`, NEXT -> `suivant`, VOLUME -> `volume`…). Les scripts (Maki, JScript) et les fonctions
que KPlayer n'a pas (égaliseur, balance, STOP…) seraient ignorés. Chantier de fin de parcours, hors priorité.

Voir aussi `CONDITIONS.md` : toutes les règles « quand je fais ceci, alors cela ; si je refais, alors l'inverse ».
