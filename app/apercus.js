// Fabrique skins/<id>/apercu.png (petite image du design) pour chaque design.
// Usage : la maquette doit tourner (npm run maquette), puis : node app/apercus.js [id…]
// Utilise Edge (ou Chrome) en mode sans fenêtre, puis rogne l'image avec Python + Pillow.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = __dirname, PORT = +process.env.PORT || 8790;
const NAVS = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const nav = NAVS.find((p) => fs.existsSync(p)); if (!nav) { console.error('Ni Edge ni Chrome trouvé'); process.exit(1); }
const ids = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.readdirSync(path.join(ROOT, 'skins')).filter((d) => fs.existsSync(path.join(ROOT, 'skins', d, 'skin.css')));
const ROGNER = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
fond = im.getpixel((2, 2))
# tout ce qui diffère du fond = la cassette (et son ombre) ; on rogne avec une marge
masque = Image.new('L', im.size)
px, m = im.load(), masque.load()
for y in range(im.size[1]):
    for x in range(im.size[0]):
        p = px[x, y]
        if sum(abs(p[i] - fond[i]) for i in range(3)) > 24: m[x, y] = 255
b = masque.getbbox()
im = im.crop((max(0, b[0] - 12), max(0, b[1] - 12), min(im.size[0], b[2] + 12), min(im.size[1], b[3] + 12)))
im.thumbnail((480, 480))
im.convert('RGB').save(sys.argv[2], optimize=True)
`;
const tmp = path.join(require('os').tmpdir(), 'kplayer-apercu');
fs.mkdirSync(tmp, { recursive: true });
fs.writeFileSync(path.join(tmp, 'rogner.py'), ROGNER);
for (const id of ids) {
  const brut = path.join(tmp, id + '.png'), sortie = path.join(ROOT, 'skins', id, 'apercu.png');
  execFileSync(nav, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1100,700', '--virtual-time-budget=4000',
    '--screenshot=' + brut, `http://localhost:${PORT}/?skin=${encodeURIComponent(id)}`], { stdio: 'ignore' });
  execFileSync('python', [path.join(tmp, 'rogner.py'), brut, sortie], { stdio: 'inherit' });
  console.log('apercu.png :', id);
}
