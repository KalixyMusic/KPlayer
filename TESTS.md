# KPlayer 2 — test list for the compiled app

[Version française](TESTS-FR.md)

These points can only be checked in the compiled app (the web preview and the test bench in `outils-test/` cannot see them). Tick each line; write down exactly what goes wrong (design used, steps, screenshot).

## 1. First launch
- [ ] The player appears **in the middle of the screen**, not at the bottom or half off the screen.
- [ ] The demo track "Silver Medal" (Kalixy) is in the playlist, with its **cover** and **tags** (artist, title).
- [ ] The player is **not** pinned on top.
- [ ] The app icon (taskbar) is the black and white logo: reversed K + circle, in the black square.

## 2. Window
- [ ] Grabbing the player anywhere but on a button moves it. The hand cursor only appears where it can be grabbed.
- [ ] It can be dropped anywhere, **including on a 2nd screen**, and stays where it was dropped.
- [ ] Clicks **next to** the player reach the desktop or other windows. Clicks **on** the player, its drawers and the Spotify drawer never go through.
- [ ] The corner handles make the player bigger and smaller smoothly. At 150 %, with every drawer open, nothing is cut.
- [ ] When switching designs, the window adapts and the player does not jump.
- [ ] The "always on top" button pins, then unpins on the 2nd click.
- [ ] Close: the cross asks for a 2nd click, then the app closes.

## 3. Mini mode (Minimize button)
- [ ] The thumbnail goes to the bottom-right corner, with its title label **fully visible**.
- [ ] It can be moved anywhere, on both screens, and does not jump when released.
- [ ] On hover: previous / play / next / volume bar. The middle button (or a double-click) brings back the normal size, in the same place as before.

## 4. Sound
- [ ] Double-click an MP3 in Explorer: it replaces the list and starts (also when the app is already open).
- [ ] Drag a file or folder onto the player: it replaces the list and starts. Drag it **into the open list**: it is added where the line shows.
- [ ] Cover, tags, and flipping the card.
- [ ] Only one source plays at a time (file, video, Spotify).
- [ ] The mouse wheel on a list scrolls the list; it **never** changes the volume.

## 5. Video
- [ ] A video starts in the top drawer. If another panel was open (Spotify library, menu), the video takes its place.
- [ ] Fullscreen, then the "detach" button: a window with the video's proportions, movable, resizable by its 4 corners **without distortion**; "shrink" (top right) sends it back to the player, the cross closes the player.
- [ ] Double-click a video in the file explorer, with the player closed, then open: it opens in full screen. Dropped on the player: it shows in the top drawer.
- [ ] Close with the cross from full screen, start KPlayer again: it reopens where it was before.
- [ ] "i" button (in fullscreen): the video info card appears (3D VHS box, or the design's own).
- [ ] Subtitles and audio tracks: menus in the design's style.
- [ ] A video the system cannot play (e.g. HEVC) shows a clear message.

## 6. Spotify (Premium account)
- [ ] The Spotify logo opens the sign-in drawer (grey), then the library once connected (green). A second click closes it.
- [ ] Sign-in opens in the browser, then the app takes over again on its own.
- [ ] Search, clickable artists, liked songs, playback.

## 7. Designs
- [ ] The 5 built-in designs cycle. Import a design as a `.zip` (MENU, then Import, then "A design"): it loads at once and is still there after a restart.
- [ ] For each design: correct fonts, no cut-off text, no odd shadows, custom scrollbars.
- [ ] Import a design from a folder: it appears without restarting.
- [ ] The 7 languages: nothing overflows (e.g. "Always on top" on one line).

## 8. System
- [ ] Windows: the icons of associated .mp3 files are the right ones. If the old logo is still shown, clear the icon cache (`ie4uinit -show`).
