# Make a KPlayer 2 design (skin): guide

[Version française](GUIDE-CREATEURS.md)

A design is a folder placed in `Documents\KPlayer2\skins\<name>\` (or imported as a `.zip`: MENU, then Import, then "A design"). **No compiling needed.**

## The files

| File | Role |
|---|---|
| `skin.css` | **Required.** Colours (variables `--coque`, `--accent`…) and style rules, applied to this design only. |
| `skin.json` | Name, order in the list, dimensions, position of the controls, choice of the video info card. |
| `skin.svg` | A drawing behind the controls (turntable, game pad…). An element with `data-kp="rotation"` spins during playback. |
| `pochette.svg` | The cover shown when a track has none. |
| `skin.js` | An optional small script (animations specific to the design). |
| `*.ttf` `*.otf` `*.woff` `*.woff2` | **The design's fonts**: loaded automatically with it. |

## Fonts
Put the font file in the design's folder. The name to use is **the file name without its extension**: `Orbitron.ttf` → `font-family: "Orbitron"` (in `skin.css` or `skin.svg`). Check the font's licence (free: SIL OFL, Apache…) and include its licence file next to it.

## skin.json
```json
{
  "nom": "My turntable", "auteur": "Me", "ordre": 20,
  "dimensions": { "vue": [810, 348], "moyeux": [[x, y], [x, y]], "oreilles": { "g": 0, "d": 0 }, "marges": { "g": 36, "d": 36, "h": 300, "b": 296 }, "tiroir": 300 },
  "infos": "cartouche",
  "afficheurs": ["led"],
  "disposition": { "<control>": { "x": 0, "y": 0, "echelle": 1, "rotation": 0, "cache": false } }
}
```
The keys are in French, as in the code: `nom` = name, `auteur` = author, `ordre` = order, `moyeux` = reel hubs, `oreilles` = side tabs, `marges` = margins, `tiroir` = drawer, `echelle` = scale, `cache` = hidden.

- **dimensions.vue**: size of the drawing (the window adapts). The reference points of the default player are in an 810 × 514 frame.
- **disposition** (layout): moves, scales, rotates or hides a control. The key is a role (`volume`, `progres`…), an `#id` or a selector (`[...]`, `.class`). `"cache": true` removes it; `"cache": "invisible"` makes it invisible but still clickable. Other form: `{"vers": [x, y], "origine": [x, y], "echelle": 1}` places the control's *origine* point at *vers*.
- **afficheurs** (displays): the displays in the top drawer while music plays: `retro` (VU meters), `barres`, `rond`, `ambre`, `cuivre`, `bleu`, `or`, `creme`, `gris`, `led` (equalizer). The first one is the starting display; a click on the display goes to the next one in the list. Missing = all of them. The drawer stays rectangular: another shape needs a display module of the design's own.
- **infos**: the card of the "i" button in fullscreen video. Empty = 3D video tape box; `"cartouche"` = grey game cartridge with a label. More modules can be added in `window.KPInfos` (see `app/infos-cartouche.js`).

## Your own drawn buttons (skin.svg)
Mark any element of the drawing with `data-kp-action="<command>"`: it becomes a button that runs the command and lights up with it. Add `data-aide="Text"` for the label shown on hover.
Commands: `b-lecture` (play) `b-suiv` (next) `b-prec` (previous) `b-alea` (shuffle) `b-repete` (repeat) `b-muet` (mute) `b-temps` `b-langue` `b-premier` `b-tag` `b-pl` `b-ecran` (top drawer) `b-sp-bas` (Spotify drawer) `oreille-g` (cover) `oreille-d` (playlist) `v-ajout` `v-skin-prec` `v-skin-suiv` `menu` (import, designs, language, minimize, close).

## Sliders
The progress and volume tracks follow the line `.prog-fond` / `.vol-fond`, in any direction (horizontal, vertical, diagonal). An area with `data-kp-type="rotatif"` (+ `data-kp-min`, `data-kp-max` in degrees, `data-kp-cx`, `data-kp-cy`) becomes a rotary knob.

## Rules
- **No real brand** (name, logo) in a shared design: draw your own elements.
- Check several screen sizes, the shadows, and that each button has a visible on / off state.
- The texts of a design follow the font and colours of the object it imitates.

## Mini mode (Minimize button)
A design can tune its thumbnail with two CSS variables on `#lecteur.mini`: `--mscale` (size, 0.34 by default) and `--mdec` (how far up the thumbnail sits to leave room for the previous / play / next bar below it, in px). Without reels, the Enlarge button sits in the middle of the drawing.

## Tooltips and labels
`#bulle` (tooltips and notices) and `#mini-info` (title in mini mode) can be restyled in `skin.css`: a design that is not a cassette can give them its own shapes, font and colours.

## Common oversights (check before showing a design)
Close and minimize (visible, in the design's style) · detach, enlarge, volume · when muted, the icon stays coloured · window close cross red on hover (`window.KPRetour = ''` = no tooltip) · lit state of every button · fullscreen video with no frame or screws · matching video info card (with a clearly visible "back" button) · stray shadows · rectangles of the same block with the same width · translated texts · links that change colour on hover · mini mode with a button to enlarge it again.

## Custom displays (top drawer while music plays)
In `skin.js`: `const remove = window.__kp.nouvelAfficheur('my-name', ({ g, W, H, freq }) => { /* draw on g */ });` (`freq` = spectrum 0-255, refreshed every frame; returns a clean-up function to call when the design is unloaded). List the name in `skin.json` → `"afficheurs": ["my-name", "led"]`: the first is the starting one, a click on the screen goes to the next.

## Text rule: never "cassette"
A design is not always a cassette (game pad, turntable, console…). The app's sentences, tooltips and menus say "K-Player", never "the cassette" or "the tape". Check it for each new sentence, and in the 6 files of `langues/`.

## Removed feature = remove everything
If a design removes a feature (for example flipping the cover), also remove its tooltip (`title`, `data-aide`, `aria-label`), its button role, its hand cursor and its keyboard access, then restore them in the clean-up function of `skin.js`.

## Subtitle / audio menus (fullscreen)
They are `.menu-cc` elements placed in `body`: a design can restyle them with `.menu-cc { … }` (font, background, colours) and set `window.KPMenuDroit = true` in its `skin.js` for straight labels (no tilt). Remember to remove the flag in the clean-up function.

- **Play with no music**: by default a small import card opens above the button. A design can replace it by defining `window.KPImportVide = () => { … }` in its skin.js (and removing it in its clean-up).

## Clickable areas in the app (data-kp-zone)
In the app, the window is transparent: outside the player, clicks go to the desktop. The "solid" areas are the drawing, the painted drawers (non-transparent background), their cards, the screen, the thumbnail and the menus. If your design adds a visible element somewhere else (an antenna, an object beside it…), give it the `data-kp-zone` attribute: it will catch the mouse. Check with the test bench in `outils-test/` (the "gaps" list must be empty).

## Readability (automatic check)
Before releasing a design, run `node outils-test/test-lisibilite.js captures <design>`: every visible text is measured against its real background, in every state (drawers, screen, Spotify, menu). Purely decorative lettering (logo, engraved letter) can carry the `data-kp-decor` attribute: it is not checked.

## Share a design
Compress the design's folder into a single `.zip` file (the files at the root of the zip, or the design's folder inside it). In the K-Player: MENU, then Import, then "A design", and choose the `.zip`. It is unpacked into `Documents\KPlayer2\skins\<name>`: the name is the folder's name in the zip, otherwise the file's name. A folder copied by hand into `Documents\KPlayer2\skins` is loaded too, at the next start.

Reference files for the rest of the engine: [CONTROLS-MAP.md](CONTROLS-MAP.md) (map of every control) and [BUTTON-STATES.md](BUTTON-STATES.md) (what each button does, click after click).
