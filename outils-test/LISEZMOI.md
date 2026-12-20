# Banc « faux exe » : trouver les bugs de l'appli avant de compiler

[English version](README.md)

Ce banc fait tourner le **vrai code de l'appli** (celui de la branche `if (T)` d'`app.js`) dans un navigateur, en remplaçant `window.__TAURI__` par un faux :
- `setSize` change vraiment la taille de la page ;
- les zones envoyées à Rust sont relevées ;
- les fichiers passent par l'adresse `asset`, comme dans l'appli.

## Installer
```
npm i -D playwright
npx playwright install chromium     (sur Windows, Edge suffit)
```

## Lancer
1. Lance la maquette dans un terminal : `npm run maquette` (port 8790).
2. Dans un autre terminal :
```
node outils-test/test-zones.js captures manette
KP_VIDEO=/chemin/une-video.mp4 node outils-test/test-video-mini.js captures manette
```
Le 2e argument est le design (`manette`, `lueur`, `vhs`…). Les captures d'écran vont dans `captures/zones/`.

Variables utiles :
- `KP_URL` : adresse de la maquette ;
- `KP_MP3` : un son ;
- `KP_VIDEO` : une vidéo de moins de 10 Mo ;
- `KP_CANAL` : `msedge` ou `chrome` ;
- `KP_PLAYWRIGHT` : chemin du module, s'il n'est pas installé dans le projet.

## Lire le résultat
- **`trous`** : des boutons visibles que les zones ne couvrent pas. Dans l'appli, le clic irait au bureau. **Doit être vide.**
- **`peints`** : des points dessinés hors des zones. Quelques points (`path.prise`, bords des poignées de zoom) sont normaux.
- **`coupe`** : des éléments qui dépassent du bord de la fenêtre et seraient coupés. **Doit être vide**, y compris au zoom 150 %.
- **`tailles`** : les tailles de fenêtre que l'appli demande (design, miniature, vidéo détachée).
- **`erreurs`** : les erreurs JavaScript. **Doit être vide.**

Ce banc ne voit pas ce qui dépend du système : vrai glisser-déposer, écrans haute définition, déplacement de la fenêtre d'un écran à l'autre, double-clic sur un fichier dans l'explorateur. Ces points-là se vérifient dans l'appli compilée (liste `TESTS-FR.md`).
