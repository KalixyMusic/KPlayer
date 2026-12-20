// Petit serveur statique pour tester la maquette du KPlayer dans le navigateur (aucune dépendance).
// « node app/serve.js --index » écrit seulement skins/index.json et langues/index.json (à lancer avant de compiler l'appli).
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = __dirname, PORT = +process.env.PORT || 8790;
const INEDITS = path.join(ROOT, '..', 'designs-inedits');   // designs vendus à part : servis par la maquette (pour les tester), jamais mis dans l'appli
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

// la liste à jour des designs (avec leurs fichiers) et des langues : un nouveau dossier apparaît sans rien déclarer
function entrees(dir) { try { return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }); } catch (e) { return []; } }
function dossierSkin(id) { const a = path.join(ROOT, 'skins', id); return fs.existsSync(a) ? a : path.join(INEDITS, id); }
function ordre(id) { try { const o = +JSON.parse(fs.readFileSync(path.join(dossierSkin(id), 'skin.json'), 'utf8')).ordre; return o > 0 ? o : 1e6; } catch (e) { return 1e6; } }
function indexSkins(avecInedits) {   // avecInedits : la maquette montre aussi les designs à part ; l'index de l'appli (--index), non
  const dirs = (racine) => { try { return fs.readdirSync(racine, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(racine, e.name, 'skin.css'))).map((e) => path.join(racine, e.name)); } catch (e) { return []; } };
  return [...dirs(path.join(ROOT, 'skins')), ...(avecInedits ? dirs(INEDITS) : [])]
    .map((d) => ({ id: path.basename(d), fichiers: fs.readdirSync(d).filter((f) => ['skin.json', 'skin.js', 'pochette.svg', 'skin.svg'].includes(f) || /\.(ttf|otf|woff2?)$/i.test(f)) }))
    .sort((a, b) => (ordre(a.id) - ordre(b.id)) || a.id.localeCompare(b.id));   // ordre de défilement : champ « ordre » de skin.json, puis alphabétique
}
function indexLangues() { return entrees('langues').filter((e) => e.isFile() && e.name.endsWith('.json') && e.name !== 'index.json').map((e) => e.name.replace(/\.json$/, '')).sort((x, y) => rang(x) - rang(y) || x.localeCompare(y)); }
const ORDRE = ['en', 'es', 'it', 'de', 'pt']; // le français est la langue du code, il passe toujours en premier
function rang(c) { const i = ORDRE.indexOf(c); return i < 0 ? ORDRE.length : i; }

if (process.argv.includes('--index')) {
  fs.writeFileSync(path.join(ROOT, 'skins', 'index.json'), JSON.stringify(indexSkins(), null, 1));
  fs.writeFileSync(path.join(ROOT, 'langues', 'index.json'), JSON.stringify(indexLangues()));
  console.log('index des designs et des langues à jour');
  process.exit(0);
}

http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/skins/index.json' || u === '/langues/index.json') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(u.startsWith('/skins') ? indexSkins(true) : indexLangues()));
  }
  const p = path.normalize(path.join(ROOT, u === '/' ? 'index.html' : u));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  const m = /^\/skins\/([^/]+)\/(.+)$/.exec(u);   // un fichier d'un design inédit
  if (m && !fs.existsSync(p)) { const q = path.normalize(path.join(INEDITS, m[1], m[2])); if (q.startsWith(INEDITS)) return fs.readFile(q, (e, d) => { if (e) { res.writeHead(404); return res.end('404'); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(q)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); }); }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end('404'); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
}).listen(PORT, () => console.log('KPlayer maquette : http://localhost:' + PORT));
