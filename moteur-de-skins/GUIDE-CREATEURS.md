# Créer un design (skin) KPlayer 2 — guide

Un design est un dossier posé dans `Documents\KPlayer2\skins\<nom>\` (ou importé avec la vis en haut à gauche → « Un design… »). **Aucune compilation n'est nécessaire.**

## Les fichiers

| Fichier | Rôle |
|---|---|
| `skin.css` | **Obligatoire.** Couleurs (variables `--coque`, `--accent`…) et règles de style, appliquées seulement à ce design. |
| `skin.json` | Nom, ordre de défilement, dimensions, place des commandes, choix de la fiche du film. |
| `skin.svg` | Un décor dessiné derrière les commandes (platine, manette…). Un élément `data-kp="rotation"` tourne pendant la lecture. |
| `pochette.svg` | La pochette affichée quand le morceau n'en a pas. |
| `skin.js` | Un petit script facultatif (animations propres au design). |
| `*.ttf` `*.otf` `*.woff` `*.woff2` | **Polices du design** : chargées automatiquement avec lui. |

## Les polices
Dépose le fichier de police dans le dossier du design. Le nom à utiliser est **le nom du fichier sans extension** : `Orbitron.ttf` → `font-family: "Orbitron"` (dans `skin.css` ou dans `skin.svg`). Vérifie la licence de la police (libre : SIL OFL, Apache…) et joins son fichier de licence à côté.

## skin.json
```json
{
  "nom": "Ma platine", "auteur": "Moi", "ordre": 20,
  "dimensions": { "vue": [810, 348], "moyeux": [[x, y], [x, y]], "oreilles": { "g": 0, "d": 0 }, "marges": { "g": 36, "d": 36, "h": 300, "b": 296 }, "tiroir": 300 },
  "infos": "cartouche",
  "afficheurs": ["led"],
  "disposition": { "<commande>": { "x": 0, "y": 0, "echelle": 1, "rotation": 0, "cache": false } }
}
```
- **dimensions.vue** : taille du dessin (la fenêtre Windows s'adapte). Les repères de la cassette sont dans un cadre de 810 × 514.
- **disposition** : déplace, agrandit, tourne ou cache une commande. La clé est un rôle (`volume`, `progres`…), un `#identifiant` ou un sélecteur (`[...]`, `.classe`). `"cache": true` la retire ; `"cache": "invisible"` la rend invisible mais cliquable. Autre forme : `{"vers": [x, y], "origine": [x, y], "echelle": 1}` pose le point *origine* de la commande en *vers*.
- **afficheurs** : les afficheurs du tiroir du haut quand on écoute de la musique : `retro` (VU), `barres`, `rond`, `ambre`, `cuivre`, `bleu`, `or`, `creme`, `gris`, `led` (équaliseur). Le premier de la liste est celui de départ ; un clic sur l'afficheur passe de l'un à l'autre, sans sortir de la liste. Absent = tous (comme les designs de cassette). Le tiroir garde la forme d'un rectangle : pour une autre forme, il faudra un module d'afficheur propre au design.
- **infos** : la fiche du bouton « i » en plein écran. Vide = cassette VHS en 3D ; `"cartouche"` = cartouche de jeu grise à étiquette. D'autres modules peuvent être ajoutés dans `window.KPInfos` (voir `app/infos-cartouche.js`).

## Des boutons dessinés par toi (skin.svg)
Marque n'importe quel élément du décor avec `data-kp-action="<commande>"` : il devient un bouton qui lance la commande et s'allume avec elle. Ajoute `data-aide="Texte"` pour l'étiquette au survol.
Commandes : `b-lecture` `b-suiv` `b-prec` `b-alea` `b-repete` `b-muet` `b-temps` `b-langue` `b-premier` `b-tag` `b-pl` `b-ecran` (tiroir du haut) `b-sp-bas` (tiroir Spotify) `oreille-g` (pochette) `oreille-d` (playlist) `v-ajout` `v-skin-prec` `v-skin-suiv` `menu` (importer, designs, langue, réduire, fermer).

## Curseurs
La piste de progression et de volume se lit sur la ligne `.prog-fond` / `.vol-fond` : dans n'importe quelle direction (horizontale, verticale, oblique). Une zone `data-kp-type="rotatif"` (+ `data-kp-min`, `data-kp-max` en degrés, `data-kp-cx`, `data-kp-cy`) devient un bouton rotatif.

## Règles
- **Pas de marque réelle** (nom, logo) dans un design distribué : dessine tes propres éléments.
- Vérifie plusieurs tailles d'écran, les ombres, et que chaque bouton a un état allumé / éteint visible.
- Les textes d'un design suivent la police et les couleurs de l'objet qu'il imite.

## Miniature (bouton Réduire)
Un design peut régler sa miniature avec deux variables CSS sur `#lecteur.mini` : `--mscale` (taille, 0,34 par défaut) et `--mdec` (de combien la miniature est relevée pour laisser la barre précédent / lecture / suivant dessous, en px). Sans bobines (design sans cassette), le bouton Agrandir se place au milieu du dessin.

## Infobulles et autocollants
`#bulle` (infobulles et annonces) et `#mini-info` (titre de la miniature) se restylent dans `skin.css` : un design qui n'est pas une cassette peut leur donner ses propres rectangles, sa police et ses couleurs.

## Liste des oublis fréquents (à vérifier avant de montrer un skin)
Fermer et réduire (visibles, dans le style du skin) · détacher, agrandir, volume · son coupé : l'icône reste colorée · croix de la fenêtre rouge au survol (`window.KPRetour = ''` = aucune info-bulle) · état allumé de chaque bouton · plein écran vidéo sans cadre ni vis · fiche du film assortie (bouton « rentrer » bien visible) · ombres parasites · rectangles d'un même bloc de même largeur · textes traduits · liens qui changent de couleur au survol · miniature avec un bouton pour la réagrandir.

## Afficheurs personnalisés (tiroir du haut en mode musique)
Dans `skin.js` : `const retirer = window.__kp.nouvelAfficheur('mon-nom', ({ g, W, H, freq }) => { /* dessiner une image sur g */ });` (`freq` = spectre 0-255, rafraîchi à chaque image ; renvoie une fonction de rangement à appeler dans le nettoyage). Lister le nom dans `skin.json` → `"afficheurs": ["mon-nom", "led"]` : le premier est celui de départ, un clic sur l'écran passe au suivant. Exemple complet : `skins/manette/skin.js` (pixel art sur une image de 214 x 75 agrandie sans lissage).

## Règle des textes : jamais « cassette »
Un design n'est pas forcément une cassette (manette, platine, console…). Les phrases, info-bulles et menus de l'appli disent « K-Player », jamais « la cassette » ou « la K7 ». À vérifier à chaque nouvelle phrase, et dans les 6 fichiers de `langues/`.

## Fonction retirée = tout retirer
Si un design supprime une fonction (ex. retourner la pochette), retirer aussi son info-bulle (`title`, `data-aide`, `aria-label`), son rôle de bouton, son curseur « main » et son accès au clavier, puis les remettre dans la fonction de rangement du `skin.js`. Exemple : `skins/manette/skin.js` (pochette `#carte`).

## Menus sous-titres / audio (plein écran)
Ce sont des `.menu-cc` posés dans le `body` : un design peut les restyler avec `.menu-cc { … }` (police, fond, couleurs) et mettre `window.KPMenuDroit = true` dans son `skin.js` pour des étiquettes bien droites (sans inclinaison). Penser à retirer l'indicateur dans la fonction de rangement.

- **Lecture sans musique** : par défaut une petite fiche d'import s'ouvre au-dessus du bouton. Un design peut la remplacer en définissant `window.KPImportVide = () => { … }` dans son skin.js (et la supprimer dans son rangement). Ex. : la manette ouvre son MENU.

## Zones cliquables dans l'appli (data-kp-zone)
Dans l'appli, la fenêtre est transparente : hors du lecteur, les clics vont au bureau. Les zones « solides » sont le dessin, les tiroirs peints (fond non transparent), leurs cartes, l'écran, la miniature et les menus. Si ton design ajoute un élément visible ailleurs (une antenne, un objet posé à côté…), ajoute-lui l'attribut `data-kp-zone` : il arrêtera la souris. Vérifie avec le banc `outils-test/` (liste « trous » vide).

## Lisibilité (contrôle automatique)
Avant de livrer un design, lance `node outils-test/test-lisibilite.js captures <design>` : chaque texte visible est mesuré contre son vrai fond, dans tous les états (tiroirs, écran, Spotify, menu). Un lettrage purement décoratif (logo, lettre gravée) peut porter l'attribut `data-kp-decor` : il n'est pas contrôlé.


## Distribuer un design
Compresse le dossier du design en un seul fichier `.zip` (les fichiers à la racine du zip, ou le dossier du design dedans). Dans le K-Player : MENU, puis Importer, puis « Un design », et choisir le `.zip`. Il est décompressé dans `Documents\KPlayer2\skins\<nom>` : le nom est celui du dossier dans le zip, sinon celui du fichier. Un dossier copié à la main dans `Documents\KPlayer2\skins` est aussi chargé, au démarrage suivant.
