# KPlayer controls map (v1, 12/12/2026)

[Version française](CARTOGRAPHIE.md)

Taken from the code (`index.html`, `app.js`, `video.js`, `spotify.js`). It is the base of the design engine: each line is a **role** a design can place wherever it wants. See also [BUTTON-STATES.md](BUTTON-STATES.md) and the creators' guide [GUIDE-CREATORS.md](GUIDE-CREATORS.md).

Role names, ids and classes are in French, as in the code.

**Reading the tables**: *Code* = short reference; *Role* = meaningful name (the one a design uses); *Click* = action; *States* = what the button shows (idle / hover / pressed / active).

## Overview (from simplest to most advanced)

```
LEVEL 1  Listen                  L  play, previous, next, progress, time, volume, mute, title, artist
LEVEL 2  How to listen           A  shuffle, repeat
LEVEL 3  Window                  V  import, close, minimize, previous/next design, on top, language
LEVEL 4  Panels                  T  side tabs, TAG, PL, pull tabs, screen (top), Spotify notch (bottom)
LEVEL 5  Cover and info          P  cover, flip, info, heart
LEVEL 6  Playlist                PL name, open, export, clear, rows, drop zone
LEVEL 7  Screen and video        E  display, fullscreen, detached window, volume, subtitles, control bar
LEVEL 8  Spotify                 S  button, sign-in drawer, library, tabs, search, rows, hearts
LEVEL 9  Help                    M  tooltip, label menu, drop message
```

## Level 1 — Listen (front of the player)

| Code | Role | Current id | Click | States |
|---|---|---|---|---|
| L1 | `lecture` | `#b-lecture` | play / pause (with no music: offers to import) | ▶ / ❚❚ icon |
| L2 | `precedent` | `#b-prec` | previous track (in shuffle: follows the history) | idle / pressed |
| L3 | `suivant` | `#b-suiv` | next track | idle / pressed |
| L4 | `progression` | `#progres` (+ `#prog-plein`, `#prog-curseur`) | click or drag: seek in the track | filled 0 to 100 % |
| L5 | `temps` | `#temps`, `#b-temps` | toggles elapsed / remaining time | "1:24" / "-2:10" |
| L6 | `volume` | `#volume` (+ `#vol-plein`, `#vol-curseur`) | click or drag; mouse wheel on the player: ±5 % | 0 to 100 % |
| L7 | `muet` | `#b-muet` (+ `#hp-onde`, `#hp-barre`) | mutes / unmutes | speaker / crossed out |
| L8 | `titre` | `#titre-zone` / `#titre` | display only, scrolls if too long, freezes on hover | — |
| L9 | `artiste` | `#artiste-zone` / `#artiste` | display only (clickable with Spotify: artist page) | — |

Required: `lecture`. Everything else is optional (a minimal design can have a single button).

## Level 2 — How to listen

| Code | Role | Current id | Click | States |
|---|---|---|---|---|
| A1 | `aleatoire` | `#b-alea` | shuffle on / off. **During a video, this same button becomes "subtitles and audio"**: it opens the CC menu (see E10) | off / on; video: closed / menu open |
| A2 | `repeter` | `#b-repete` (+ `#rep1`) | 3 states in a loop: none -> whole playlist -> this track | off / on / on + "1" |
| A3 | `face` | `#face-txt` | shows side "A" or "B" | — |

## Level 3 — Window

| Code | Role | Current id | Click | States |
|---|---|---|---|---|
| V1 | `importer` | `#v-ajout` | opens a **label menu with four entries**: *Files…*, *A folder…*, *A design…*, *Spotify…* (opens the bottom drawer) | idle / pressed |
| V2 | `fermer` | `#v-fermer` | **1st click: arms** (the screw changes and **V3 appears**); **2nd click within 3 seconds: pauses, saves and closes**; without a 2nd click, it disarms on its own | idle / armed (`arme`) |
| V3 | `reduire` | `#b-reduire` | **only appears when V2 is armed**; minimizes (mini mode, or taskbar in the app) | hidden / visible |
| V4 | `design-precedent` | `#v-skin-prec` | previous design | — |
| V5 | `design-suivant` | `#v-skin-suiv` | next design | — |
| V6 | `premier-plan` | `#b-premier` | window always on top (**off by default**) | off / on |
| V7 | `langue` | `#b-langue` | next language (fr, en, es, it, de, nl, pt) | text = language code |

## Level 4 — Panels

| Code | Role | Current id | Click | States |
|---|---|---|---|---|
| T1 | `tiroir-gauche` | `#oreille-g` | opens / closes the cover drawer (slide animation) | closed / open |
| T2 | `tiroir-droit` | `#oreille-d` | opens / closes the playlist drawer | closed / open |
| T3 | `tag` | `#b-tag` | same as T1 | off / on |
| T4 | `playlist` | `#b-pl` | same as T2 | off / on |
| T5 | `rentrer-gauche` | `.languette[data-tiroir=tag]` | closes the cover drawer | — |
| T6 | `rentrer-droit` | `.languette[data-tiroir=pl]` | closes the playlist drawer | — |
| T7 | `ecran` | `#b-ecran` | slides the top screen out / in (display or video) | in / out |
| T8 | `tiroir-bas` | `#b-sp-bas` (created by `spotify.js`) | opens / closes the Spotify sign-in drawer | closed / open (`aria-pressed`) |

## Level 5 — Cover and info (left drawer)

| Code | Role | Current id | Click | States |
|---|---|---|---|---|
| P1 | `pochette` | `#pochette` (+ `#pochette-vide`) | track image; default drawing if there is none | — |
| P2 | `retourner` | `#carte` | flips the cover (keyboard: Enter / Space) | front / back |
| P3 | `infos` | `#tags`, `#verso-tete` | text on the back: title, artist, album, duration… | — |
| P4 | `coeur` | `#b-coeur` (player) and `.coeur-pochette` (drawer) | Spotify only: likes the current track (**both are linked**) | outline / filled green |

## Level 6 — Playlist (right drawer)

| Code | Role | Current id | Click | States |
|---|---|---|---|---|
| PL1 | `nom-playlist` | `#pl-nom` | double-click: rename (Enter confirms, Escape cancels); default text "MIXTAPE" | display / editing |
| PL2 | `pl-ouvrir` | `#pl-ouvrir` | opens a .m3u file | — |
| PL3 | `pl-exporter` | `#pl-export` | exports as .m3u | — |
| PL4 | `pl-vider` | `#pl-vider` | clears the list | — |
| PL5 | `pl-liste` | `#pl-liste` | double-click: plays the row; **hold and move: reorders** (a line marks the spot); each row has a **✕ "Remove"** | current / normal / unreadable / being moved |
| PL6 | `pl-vide` | `#pl-vide` | message when the list is empty | shown / hidden |
| PL7 | `depot` | `#depot` | "Drop to add to the playlist" area during drag and drop | hidden / shown |

Queue rule: starting a file **replaces** the queue; only a drop in the list or the "+" **adds**.

## Level 7 — Screen and video (top panel)

| Code | Role | Current id | Click | States |
|---|---|---|---|---|
| E1 | `afficheur` | `#vu` (canvas) | music: click = next display; video: the picture itself | music / video |
| E2 | `agrandir` | `#e-agrandir` | goes fullscreen | — |
| E3 | `detacher` | `#e-detacher` | moves the video to a window | — |
| E4 | `infos-film` | `#e-info` | video info card (3D VHS box, fullscreen only) | closed / open |
| E5 | `volume-ecran` | `#e-vol`, `#e-muet`, `#e-vol-boite` | click on speaker: mute; hover: slider | muted / not |
| E6 | `progression-ecran` | `#e-prog` | click / drag; time bubble on hover | filled |
| E7 | `temps-ecran` | `#e-t0`, `#e-t1` | start, duration / remaining time | duration / remaining |
| E8 | `detacher-barre` | `#e-detacher-b` | detaches (absent in window mode) | — |
| E9 | `plein-ecran` | `#e-grand` | exits / enters fullscreen / comes back from window mode | depends on mode |
| E10 | `sous-titres` | `.rb-btn[data-act=cc]` (fullscreen); `#b-alea` (player) | two labels: **Subtitles** (None, each track, *Open a file…*) and **Audio** (one entry per language, or "Single audio track"); the chosen entry is ticked; a short message confirms | off / on / menu open |
| E11 | `rebord` | `#rebord`: `prec`, `lect`, `suiv`, `rep` | same actions as L2, L1, L3, A2 | like the player's buttons |
| E12 | `fermer-fenetre` | `#fen-croix` | window: sends the video back to the player; fullscreen: exits fullscreen | visible on hover |
| E13 | `poignees` | arcs at the 4 corners of the window | resizes while keeping the video's aspect ratio | visible on hover |
| E14 | `message-ecran` | `#osd`, `#titre-pause` | short message (volume, seek) / title when paused | hidden / shown |

Keyboard (video): Space = play / pause; ← → = ±5 s (Shift: ±15 s); ↑ ↓ = volume; Escape = exits fullscreen / mini mode.

## Level 8 — Spotify (bottom drawer and library)

| Code | Role | Id / class | Click | States |
|---|---|---|---|---|
| S1 | `spotify` | round button next to the side letter (created by `spotify.js`) | signed out: opens the bottom drawer; signed in: opens / closes the library | black (signed out) / green (signed in) |
| S2 | `sp-client-id` | `#sp-id` | Client ID field | — |
| S3 | `sp-aide` | `#sp-aide-b` | explains how to create the app (link to developer.spotify.com) | — |
| S4 | `sp-copier` | `#sp-copie` | copies the redirect address | idle / "done" |
| S5 | `sp-connexion` | `#sp-connexion` | signs in | — |
| S6 | `sp-bibliotheque` | `#sp-biblio` | opens the library | — |
| S7 | `sp-deconnexion` | `#sp-deco` | signs out | — |
| S8 | `sp-rentrer` | `.sp-lang` | closes the bottom drawer | — |
| S9 | `sp-recherche` | `#sp-q` | search field (results go to the Search tab) | — |
| S10 | `sp-retour-ecran` | `#sp-vu` | back to the display (or to the video if one is playing) | display / video |
| S11 | `sp-onglets` | `.sp-onglets`: `pl`, `likes`, `recent`, `new`, `res` | changes the view | active tab in accent colour |
| S12 | `sp-genres` | `#sp-chips` | filters new releases (drag to scroll) | active chip |
| S13 | `sp-ligne` | `li` of `#sp-liste` | 1 click: cover + info in the left drawer; 2 clicks: plays | selected / normal |
| S14 | `sp-ajouter` | row's "+" button | adds to the playlist (the only way to mix local files and Spotify) | idle / "done" |
| S15 | `sp-coeur` | `.sp-coeur-l` (on the row's cover) | likes a track (red) or a release (green) | outline / filled |
| S16 | `sp-artiste` | `.sp-art` | artist page | colour on hover |
| S17 | `sp-retour` | `.sp-retour`, `sp-nav` section | back to the previous list | — |
| S18 | `sp-message` | `#sp-msg`, `#sp-msg2`, `#sp-msg3`, `#sp-etat` | status text (player ready, errors) | — |

## Level 9 — Help

| Code | Role | Current id | Role |
|---|---|---|---|
| M1 | `bulle` | `#bulle` | "sticky label" tooltip on hover of each control |
| M2 | `menu` | `#menu` | small label menu: import, playlist, info, on top, next design, minimize |
| M3 | `depot-global` | `#depot` | see PL7 |

## Level 7 bis — The video player in detail

### The four video display modes
| Mode | Where | What is visible | How to enter / leave |
|---|---|---|---|
| **Player screen** | top drawer | picture, enlarge (E2) and detach (E3) buttons on hover; the player keeps all its buttons | pull tab T7; video started |
| **Fullscreen** | whole screen | picture, bottom bar (progress, time, info E4, volume E5, detach E8, exit E9), control ledge (E10, E11), cross E12 on hover; **the bar and the Spotify logo fade out after a few seconds without movement** | E2, double-click on the picture; Escape, E9, E12 |
| **Detached window** | free window (70 % of the screen at first) | like fullscreen, **without** the info (E4) and detach (E8) buttons; E9 = back to fullscreen; E12 = back to the player; handles at the 4 corners (E13), aspect ratio locked | E3 or E8; double-click in fullscreen toggles fullscreen / window |
| **Mini mode** | small player in the bottom-right corner, movable | reduced player, video folded | V3; double-click on it or Escape to come back |

### Video info card (the "i" button, E4)
By default: a 3D VHS box that slides in from the side, flips on click (front / back), and leaves on the 2nd click on "i". It is a **replaceable module**, chosen with `"infos"` in `skin.json` (see the creators' guide). The other video controls (CC, volume, progress…) are each **optional**: a "simple player" design can keep only play, progress, volume and subtitles.

### What a design can customize in the video player
Positions, shapes and images of E2 to E14 in each mode; the screen frame (corners, grooves); the ledge; the style of the info labels (CC, time bubble); the in / out animations (durations, curves).

## Look and feel: everything that is not a control but gives a design its spirit

| Element | Where it is defined | Adjustable per design |
|---|---|---|
| **Main "marker" font** (titles, menus, lists) | `Permanent Marker`, file `fonts/PermanentMarker-Regular.ttf`, declared as `Marker` in `style.css` | yes: font file in the design's folder |
| **Interface font** (fields, small texts) | `system-ui, Segoe UI, sans-serif` (`style.css`) | yes |
| **VHS box font** | `Besley` / sans-serif, in `video.css` | depends on the info module |
| **"Sticky label" tooltips** (`#bulle`) | `style.css` (.bulle): paper, tape, slight angle | yes, in `skin.css` |
| **Label menu** (`#menu`) | `style.css` (.menu): marker font, accent colour on hover, ✓ tick | yes, in `skin.css` |
| **Video time bubble** (`#e-bulle`), **CC label** | `video.css` | yes |
| **Colours** | design variables (`--coque`, `--accent`, `--encre`, …) | yes |
| **Shadows, gradients, grain** | `skin.css` / `skin.js` | yes (check for visual artefacts) |
| **Animations** (drawers, menus, tooltips) | GSAP, in `app.js` | partly |

## Common states for every role
`repos` (idle), `survol` (hover), `appuye` (pressed), `actif` (on), `desactive` (greyed out), and for sliders `valeur` (0 to 1). A design can draw them with images, CSS classes or colours.

## Elements with no function (decoration)
Glass, grooves, LEDs, fake keys, stripes, reflections, grain: they give each design its spirit and have no role.

## Notes
- **Back of the cover**: lines shown when they exist: Title, Artist ("Unknown artist" otherwise; each name is a link with Spotify), Producer, Album, Format, Year, Genre, Track, Duration.
- **What designs add with their `skin.js`**: decoration only, no controls (glowing top band, breathing light on the reels, changing neon tube, frosted gradient and grain…). They read `kp.enLecture()` and `kp.surLecture(fn)` to animate with playback.

## About Winamp and Windows Media Player skins
Winamp "modern" skins (XML + images + Maki scripts) and Windows Media Player skins (`.wms`, XML + JScript) describe **elements** (button, slider, text, image, group), their **position**, their **images per state** and an **action** from a fixed list. Our vocabulary (role + position + states) is deliberately the same. Importing an old skin would therefore be **partly** possible: positions, images, buttons and sliders linked to the matching roles (PLAY -> `lecture`, NEXT -> `suivant`, VOLUME -> `volume`…). Scripts (Maki, JScript) and features KPlayer does not have (equalizer, balance, STOP…) would be ignored. Not a priority.
