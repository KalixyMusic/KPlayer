# KPlayer 2 — liste de tests dans l'appli compilée (Windows et Mac)

Ces points ne peuvent être vérifiés que dans l'appli compilée. Ils reprennent les bugs vus après la compilation de la v1. Coche chaque ligne ; note précisément ce qui ne va pas (design utilisé, étapes, capture d'écran).

## 1. Premier lancement
- [ ] Le lecteur apparaît **au centre de l'écran**, pas en bas ni à moitié hors de l'écran.
- [ ] Le morceau de démo « Silver Medal » (Kalixy) est dans la playlist, avec sa **pochette** et ses **tags** (artiste, titre).
- [ ] Le lecteur n'est **pas** épinglé au premier plan.
- [ ] L'icône de l'appli (barre des tâches / Dock) est le logo noir et blanc : K inversé + rond, dans le carré noir.

## 2. Fenêtre
- [ ] Attraper le lecteur ailleurs que sur un bouton le déplace. La main n'apparaît que là où l'on peut attraper.
- [ ] On peut le poser n'importe où, **y compris sur un 2e écran**, et il reste où on l'a lâché.
- [ ] Les clics **à côté** du lecteur arrivent au bureau ou aux autres fenêtres. Les clics **sur** le lecteur, ses tiroirs, la télé, la cartouche, le boîtier et le tiroir Spotify ne traversent jamais.
- [ ] Les coins (poignées) agrandissent et réduisent le lecteur en douceur. À 150 %, avec tous les tiroirs ouverts, rien n'est coupé.
- [ ] En changeant de design (vis / menu), la fenêtre s'adapte et le lecteur ne saute pas.
- [ ] Le bouton « premier plan » épingle, puis désépingle au 2e clic.
- [ ] Fermer : la croix demande un 2e clic, puis l'appli se ferme.

## 3. Miniature (bouton Réduire)
- [ ] La miniature va dans le coin en bas à droite, avec l'étiquette du titre **entièrement visible**.
- [ ] Elle se déplace partout, sur les deux écrans, et ne saute pas quand on la lâche.
- [ ] Au survol : barre précédent / lecture / suivant / volume. Le bouton central (ou un double-clic) rend la taille normale, à la même place qu'avant.

## 4. Sons
- [ ] Double-clic sur un MP3 dans l'explorateur / le Finder : il remplace la liste et se lance (y compris quand l'appli est déjà ouverte).
- [ ] Glisser un fichier ou un dossier sur le lecteur : il remplace la liste et se lance. Le glisser **dans la liste ouverte** : il s'ajoute à l'endroit du trait.
- [ ] Pochette, tags, et retournement de la carte (designs cassette).
- [ ] Une seule source joue à la fois (fichier, vidéo, Spotify).
- [ ] La molette sur une liste fait défiler la liste ; elle ne change **jamais** le volume.

## 5. Vidéo
- [ ] Une vidéo se lance dans le tiroir du haut. Si un autre panneau était ouvert (bibliothèque Spotify, menu), la vidéo prend sa place.
- [ ] Plein écran, puis bouton « détacher » : une fenêtre aux proportions du film, déplaçable, redimensionnable par les 4 coins **sans déformation** ; la croix la renvoie au lecteur.
- [ ] Bouton i (en plein écran) : la fiche du film apparaît (cassette VHS 3D, ou cartouche pour la manette).
- [ ] Sous-titres et pistes audio : menus dans le style du design.
- [ ] Une vidéo que le système ne sait pas lire (ex. HEVC) affiche un message clair.

## 6. Spotify (compte Premium)
- [ ] Le logo Spotify ouvre le tiroir de connexion (gris), puis la bibliothèque une fois connecté (vert). Un re-clic referme.
- [ ] La connexion s'ouvre dans le navigateur, puis l'appli reprend la main toute seule.
- [ ] Recherche, artistes cliquables, coups de cœur, lecture.

## 7. Designs
- [ ] Les 5 designs intégrés défilent. Importer un inédit (MENU, puis Importer, puis « Un design », fichier `designs-inedits/a-importer/Manette-retro.zip`) : il se charge tout de suite et reste au redémarrage.
- [ ] Pour chaque design : Pour chacun : polices correctes (Orbitron pour la manette), aucun texte rogné, aucune ombre bizarre, barres de défilement maison.
- [ ] **Manette** :
  - les flèches ouvrent les tiroirs, et la flèche s'éclaircit quand son tiroir est ouvert ;
  - MENU / LECTURE / PAUSE fonctionnent ;
  - les 6 chaînes de la télé, POWER et CH -/+ marchent ; en vidéo, l'afficheur indique VIDÉO et les flèches font -10 s / +10 s ;
  - une image peut être chargée, recadrée et validée dans le boîtier.
- [ ] Importer un design depuis un dossier (vis / menu → « Un design… ») : il apparaît sans redémarrer.
- [ ] Les 7 langues : rien ne déborde (ex. « Toujours au premier plan » sur une ligne).

## 8. Système
- [ ] Windows : les icônes des fichiers .mp3 associés sont les bonnes. Si l'ancien logo reste affiché, vide le cache des icônes (`ie4uinit -show`).
- [ ] Mac : double-clic sur un .mp3 avec « Ouvrir avec » → KPlayer 2.
