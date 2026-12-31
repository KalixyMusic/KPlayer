# KPlayer

**Un petit lecteur de musique et de vidéo qui a de la gueule.** Simple, rapide, poids plume, et sans traceur.

**Site : [k-player.com](https://k-player.com/fr)** · [English version](README.md)

![KPlayer, design Lueur](docs/images/kplayer-lueur.jpg)

**Télécharger :** [Windows 10 et 11, v2.2](https://github.com/KalixyMusic/KPlayer/releases/download/v2.2.0/KPlayer_2.2.0_x64-setup.exe) · [Mac, puce Apple (M1 ou plus récent), v2.1](https://github.com/KalixyMusic/KPlayer/releases/download/v2.1.0/KPlayer_2.1.0_aarch64.dmg)

> Gratuit et open source. Construit avec Tauri. Pour l'ouvrir la première fois : voir les [notes de version](https://github.com/KalixyMusic/KPlayer/releases/latest).

## L'histoire

**KPlayer est fait pour les nostalgiques de Winamp.**

Il y a vingt ans, Winamp tenait dans un coin de l'écran : on glissait ses morceaux, on choisissait un skin, et la musique jouait. Pas de compte, pas de pub, pas de chargement.

Aujourd'hui, c'est devenu difficile de trouver un lecteur à la fois **gratuit, libre, sans traceur, simple et joli**. Les lecteurs veulent tout faire : bibliothèques géantes, recommandations, statistiques, abonnements. Pour écouter un simple MP3, on attend qu'une usine à gaz démarre.

KPlayer est né de ce manque, avec une idée fixe : **garder le strict minimum, et le rendre beau.** Un petit objet rétro posé sur le bureau. On l'ouvre, on lâche ses fichiers dessus, et ça joue. Tout de suite.

Puis on a voulu y regarder nos clips. Plutôt que d'ajouter une deuxième appli, le lecteur s'est mis à lire la vidéo : un tiroir s'ouvre au-dessus du lecteur, et un clic passe en plein écran. Un double-clic sur une vidéo de ton ordinateur l'ouvre directement en plein écran.

Ensuite est venu Spotify, pour ceux qui ont un compte Premium : la bibliothèque s'ouvre dans le même tiroir, et le son sort du K-Player.

Et parce que chacun a ses goûts, l'habillage est entièrement libre. KPlayer est livré avec 5 designs, et d'autres arrivent. Chaque design est un petit dossier de fichiers modernes (SVG, CSS, JSON) : on peut le modifier, le partager et l'importer sans rien recompiler. C'est l'esprit des skins de l'époque, en plus propre et plus léger.

> KPlayer n'est pas Winamp, et ne prétend pas l'être. C'est un hommage : la même envie d'un lecteur qu'on a plaisir à regarder.

## Pourquoi KPlayer

- **Gratuit et libre.** Open source, licence MIT. Pas de version payante cachée.
- **Sans traceur.** Pas de compte, pas de publicité, pas de statistiques. Tout reste sur ton ordinateur.
- **Léger et rapide.** Environ 9 Mo à installer, et il s'ouvre presque instantanément.
- **Simple.** Lecture, pause, précédent, suivant, aléatoire, répéter. On comprend tout en un coup d'œil.
- **Personnalisable.** 5 designs livrés, d'autres à venir. Tu peux créer le tien et l'importer en un clic.
- **À la taille que tu veux.** Tire un coin pour l'agrandir ou le rapetisser (de 55 % à 150 %). Un double-clic le remet à sa taille d'origine.
- **Mode mini.** Le bouton Réduire le transforme en petite vignette dans un coin de l'écran.
- **Où tu veux sur l'écran.** Déplace-le n'importe où. L'épingle le garde au premier plan, et autour du lecteur, les clics passent au bureau.
- **Il se souvient.** Playlist, morceau, seconde exacte, volume : tout reprend là où tu t'étais arrêté.
- **Audio et vidéo.** Tes MP3, FLAC, MP4, MKV… dans le même lecteur, avec sous-titres et plein écran.
- **Spotify en option.** Avec un compte Premium, ta bibliothèque Spotify dans le lecteur.
- **7 langues.**

## En images

![Les 5 designs intégrés : Lueur, Crème, Phosphore, Glace, Néon](docs/images/kplayer-designs.jpg)

Tout ouvert : afficheur en haut, pochette à gauche, playlist à droite.

![Tout ouvert, design Lueur](docs/images/kplayer-ouvert-lueur.jpg)

![Les autres designs, tout ouverts](docs/images/kplayer-ouvert-designs.jpg)

### La vidéo

Le clip se joue dans le tiroir du haut…

![Un clip dans le tiroir du haut](docs/images/kplayer-video.jpg)

…ou en plein écran, avec une barre de commandes discrète.

![Le même clip en plein écran](docs/images/kplayer-plein-ecran.jpg)

### Spotify

Avec un compte Premium, ta bibliothèque Spotify s'ouvre dans le tiroir du haut : recherche, playlists, titres likés, nouveautés.

![La bibliothèque Spotify dans KPlayer](docs/images/kplayer-spotify.jpg)

## Fonctions

- Audio et vidéo : MP3, M4A, FLAC, WAV, OGG, Opus, MP4, MKV, MOV, WebM, playlists M3U.
- Glisser-déposer de fichiers, de dossiers (sous-dossiers compris) et de playlists.
- Tiroir playlist à droite : réordonner, retirer, exporter en `.m3u`.
- Tiroir pochette à gauche : la carte se retourne pour montrer les tags ID3.
- Vidéo : tiroir du haut, plein écran, fenêtre détachée, sous-titres (`.srt`, `.vtt`) et pistes audio.
- Reprise là où tu t'es arrêté : playlist, morceau, seconde exacte, volume et modes.
- Fenêtre sans bordure et transparente ; l'épingle la garde au premier plan. Hors du lecteur, les clics traversent vers le bureau.
- Bouton Réduire : le lecteur devient une petite vignette dans un coin de l'écran.
- 5 designs intégrés (d'autres arrivent, à importer en `.zip`), et 7 langues (français, anglais, allemand, espagnol, italien, néerlandais, portugais).
- Un morceau de démo au premier lancement : « Silver Medal » de Kalixy, déjà dans la playlist. Il n'apparaît qu'une seule fois.
- Connexion Spotify en option (voir plus bas).

## Spotify (en option)

KPlayer peut jouer ta bibliothèque Spotify dans le K-Player : recherche, playlists, titres likés, récents, nouveautés, pages d'artistes, et un cœur pour liker un titre ou enregistrer un album.

**Il faut un compte Spotify Premium.** Spotify ne laisse streamer les lecteurs tiers qu'aux comptes Premium. Sans Premium, KPlayer joue quand même tous tes propres fichiers.

### Installation rapide (environ 2 minutes, une seule fois)

Spotify demande à chaque lecteur d'utiliser sa propre « appli développeur » gratuite. Ça paraît technique, mais c'est un petit formulaire, et tu ne le fais qu'une fois.

1. Connecte-toi sur [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) avec ton compte Spotify et clique sur **Create app**.
2. Remplis le formulaire :
   - **App name** : ce que tu veux, par exemple `KPlayer`.
   - **App description** : ce que tu veux, par exemple `Mon lecteur de musique`.
   - **Redirect URI** : tape exactement `http://127.0.0.1:8791/` (avec le `/` final) et clique sur **Add**.
   - **Which API/SDKs are you planning to use?** Coche **Web API** et **Web Playback SDK**. Sans la seconde, aucun son ne peut sortir de KPlayer.
3. Accepte les conditions et clique sur **Save**.
4. Ouvre l'appli, puis **Settings**, et copie le **Client ID** (32 lettres et chiffres). Tu n'as **pas** besoin du Client secret.
5. Dans KPlayer, ouvre le tiroir du bas (le logo Spotify à côté du carré **A**, ou la petite languette sous le bouton lecture), colle le Client ID et clique sur **Se connecter à Spotify**.
6. Ton navigateur s'ouvre sur Spotify. Clique sur **Accepter**. KPlayer revient, connecté, et la bibliothèque s'ouvre.

C'est tout. Le Client ID est enregistré : la prochaine fois, c'est un seul clic.

### Bon à savoir

- **Ton propre Client ID, donc pas de limite partagée.** Spotify plafonne chaque appli développeur à une poignée d'utilisateurs. Comme chacun utilise la sienne, personne ne se dispute les places.
- **Connexion sûre.** KPlayer utilise PKCE : aucun secret n'est gardé. Les jetons restent dans le stockage local de l'appli et ne sont envoyés qu'à Spotify.
- **Une nouvelle fonction peut demander une autorisation de plus.** Si un bouton dit « reconnecte-toi une fois », déconnecte-toi puis reconnecte-toi.
- **Seulement le lecteur de Spotify.** KPlayer pilote le lecteur de Spotify et **n'enregistre ni ne copie jamais** le son.
- **La marque Spotify.** Spotify et son logo appartiennent à Spotify AB. KPlayer n'est ni affilié à Spotify, ni approuvé par lui. Le logo n'apparaît qu'une fois Spotify connecté.

### En cas de souci

- *« Premium requis »* : le compte avec lequel tu t'es connecté n'est pas sur une offre Premium.
- *Connexion refusée* : dans le tableau de bord de ton appli, ouvre **User Management** et ajoute l'e-mail de ton compte Spotify. Une appli en mode développement n'accepte que les comptes listés.
- *« Authentication failed » dans un navigateur* : utilise `127.0.0.1`, jamais `localhost`, et désactive les bloqueurs de pub ou de traceurs sur cette page. L'appli Windows n'a pas ce problème.
- *Pas de son* : vérifie que **Web Playback SDK** était coché à l'étape 2, puis reconnecte-toi.

## Formats vidéo

KPlayer utilise le moteur vidéo de ton système : il reste léger et n'embarque aucun décodeur. La liste ci-dessous vaut pour Windows ; sur Mac, les formats lus peuvent varier.

- **MP4 / MKV / MOV en H.264, WebM (VP8, VP9, AV1)** : lus directement.
- **HEVC / H.265** (vidéos d'iPhone, de nombreuses applis récentes) : il faut l'extension payante de Microsoft (environ 1 €, une seule fois) : [Extensions vidéo HEVC](https://apps.microsoft.com/detail/9nmzlz57r3t7). Sans elle, on entend le son mais l'image reste noire.
- **ProRes** (exports de montage) : non pris en charge par Windows. Convertis la vidéo en H.264, ou en WebM pour garder la transparence.

## Compiler

Prérequis : Node 18+, Rust (rustup), et sous Windows le runtime WebView2 (déjà présent sous Windows 11).

```powershell
npm install
npm run build      # installateur dans src-tauri/target/release/bundle/nsis/
npm run dev        # mode test
npm run maquette   # maquette web sur http://localhost:8790, Node seul
```

## Créer ton design

Un design est un petit dossier : `skin.css` (couleurs et styles), et en option `skin.json` (dimensions, place des commandes), `skin.svg` (le dessin), `skin.js` et ses polices. Aucune compilation : compresse le dossier en `.zip`, puis dans le K-Player : MENU, Importer, « Un design ». Le guide complet : [GUIDE-CREATEURS.md](moteur-de-skins/GUIDE-CREATEURS.md).

## Crédits

KPlayer s'inspire du travail public de plusieurs auteurs, merci à eux : voir [CREDITS.md](CREDITS.md). Police : Permanent Marker (Apache 2.0). Animation : [GSAP](https://gsap.com).

## À propos

Fait par **Kalixy**, un projet musical, comme un outil gratuit à partager. Les designs d'artistes et de graphistes sont les bienvenus.

## Soutenir KPlayer

KPlayer est gratuit et le restera : pas de pubs, pas de traceurs, pas d'abonnement. Si tu l'aimes, tu peux m'offrir un café. Ça m'aide à continuer de faire de la musique et de nouveaux designs.

[![Me soutenir sur Ko-fi](https://img.shields.io/badge/Ko--fi-M'offrir%20un%20caf%C3%A9-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/kalixy)

## Licence

MIT (voir `LICENSE`). Elle couvre le code seulement : le morceau de démo « Silver Medal » est © Kalixy, tous droits réservés.
