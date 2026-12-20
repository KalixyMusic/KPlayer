# "Fake exe" test bench: find app bugs before compiling

[Version française](LISEZMOI.md)

This bench runs the **real app code** (the `if (T)` branch of `app.js`) in a browser, replacing `window.__TAURI__` with a fake one:
- `setSize` really changes the page size;
- the click zones sent to Rust are recorded;
- files go through the `asset` address, as in the app.

## Install
```
npm i -D playwright
npx playwright install chromium     (on Windows, Edge is enough)
```

## Run
1. Start the web preview in a terminal: `npm run maquette` (port 8790).
2. In another terminal:
```
node outils-test/test-zones.js captures lueur
KP_VIDEO=/path/to/a-video.mp4 node outils-test/test-video-mini.js captures lueur
node outils-test/test-lisibilite.js captures lueur
```
The 2nd argument is the design (`lueur`, `creme`, `vhs`…). Screenshots go to `captures/`.

Useful variables:
- `KP_URL`: address of the web preview;
- `KP_MP3`: a sound file;
- `KP_VIDEO`: a video under 10 MB;
- `KP_CANAL`: `msedge` or `chrome`;
- `KP_PLAYWRIGHT`: path to the module, if it is not installed in the project.

## Reading the result
- **`trous`** (gaps): visible buttons not covered by the zones. In the app, the click would go to the desktop. **Must be empty.**
- **`peints`** (painted): points drawn outside the zones. A few (`path.prise`, edges of the resize handles) are normal.
- **`coupe`** (cut): elements going past the window edge, which would be cut. **Must be empty**, including at 150 % zoom.
- **`tailles`** (sizes): the window sizes the app asks for (design, mini mode, detached video).
- **`erreurs`** (errors): JavaScript errors. **Must be empty.**
- `test-lisibilite.js` measures every visible text against its real background, in every state: it must end with "Tout est lisible" (all readable).

The bench cannot see what depends on the system: real drag and drop, high-DPI screens, moving the window between screens, double-clicking a file in Explorer. Those are checked in the compiled app (list in `TESTS.md`).
