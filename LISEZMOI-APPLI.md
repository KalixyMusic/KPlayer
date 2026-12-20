# KPlayer : l'appli Windows (Tauri)

- `app/` : l'interface (HTML, CSS, JS). C'est la même que la maquette web. `app.js` détecte l'appli avec `window.__TAURI__`.
- `src-tauri/` : la partie Windows en Rust (`src/main.rs`), la config (`tauri.conf.json`), les droits (`capabilities/default.json`) et les icônes (générées depuis `logo/final/export/symbole/kplayer-symbol-app-icon-1024.png`).

## Commandes (depuis `K-Player/`)
- `npm run dev` : lance l'appli en mode test. Une modification dans `app/` se voit en rechargeant la fenêtre.
- `npm run build` : crée l'installateur dans `src-tauri/target/release/bundle/nsis/`.
- `npm run maquette` : lance la maquette web sur http://localhost:8790.

## Ce que fait la partie Windows
- Fenêtre sans bord et transparente : on ne voit que la cassette. On la déplace en l'attrapant n'importe où, sauf sur un bouton.
- La fenêtre s'élargit quand un tiroir sort.
- Elle retient sa place à l'écran (plugin window-state). Si l'écran a été débranché, elle revient sur un écran visible.
- Une seule instance : un double-clic sur un MP3 alors que KPlayer est déjà ouvert l'ajoute à la cassette et le lance.
- Ouverture et enregistrement de playlists .m3u, avec les vrais chemins des fichiers.
- L'installateur propose KPlayer pour les MP3, l'audio et les .m3u. Pour en faire le lecteur par défaut, il faut le choisir dans Windows : Paramètres > Applications > Applications par défaut.

## Designs (skins) et langues — sans recompiler

- **Intégrés** (dans `app/`) : `skins/<nom>/skin.css` (+ `skin.json` facultatif : `{"nom": "...", "auteur": "..."}`) et `langues/<code>.json` (`{"nom": "English", "textes": {"texte français": "traduction"}}`). Les listes `skins/index.json` et `langues/index.json` disent ce qui est intégré à l'appli ; dans la maquette, le serveur les remplit tout seul.
- **Ajoutés par l'utilisateur** (appli Windows) : `Documents\KPlayer\skins\<nom>\` et `Documents\KPlayer\langues\<code>.json` (dossiers créés au premier lancement, avec un LISEZMOI). Relancer KPlayer suffit. Un design du même nom qu'un design intégré le remplace.
- `skin.css` : seulement ce qui change (les autres couleurs restent celles de Kalixy01). Variables (`--accent: #ff7a1a;`) et règles (`#cassette .coque { ... }`). Les images (`url("bois.png")`) sont cherchées dans le dossier du design.
- Les vis du bas passent d'un design à l'autre ; le bouton FR passe d'une langue à l'autre.
- Fichiers facultatifs d'un design : `pochette.svg` (pochette quand un morceau n'a pas d'image ; classes `pv-*` = couleurs du design ; images à côté) et `skin.js` (animations : reçoit `kp` = svg, audio, gsap, reduit, $, enLecture(), surLecture(fn), chemin(f) ; renvoie une fonction de rangement). Exemple : `skins/kalixy05/skin.js`.
- Pochette par défaut pour tous les designs : `app/images/pochette.svg` (appli : `Documents\KPlayer\images\pochette.svg` la remplace).
- Avant de compiler : `npm run build` (régénère `skins/index.json` et `langues/index.json`, puis compile).
- `apercu.png` dans chaque design : petite image pour reconnaître le design dans l'explorateur. Pour les refaire (maquette lancée) : `node app/apercus.js` (tous) ou `node app/apercus.js kalixy05` (un seul).
