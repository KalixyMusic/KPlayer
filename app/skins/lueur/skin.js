// Kalixy02 · Lueur — noir et blanc, avec une lueur orange :
// la bande du haut brille, le logo passe en dégradé orange, et une lueur chaude se reflète sur les bobines
// (elle respire doucement pendant la lecture). Tout est retiré quand on change de design.
const NS = 'http://www.w3.org/2000/svg', svg = kp.svg, ajouts = [];
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); ajouts.push(e); return e; };
const defs = svg.querySelector('defs');

// dégradé du logo, halo de la bande, lueur des fenêtres
const lg = el('linearGradient', { id: 'kp12-logo', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
[['0', '#ffd08a'], ['.5', '#ff8a1f'], ['1', '#ff4b00']].forEach(([o, c]) => { const s = document.createElementNS(NS, 'stop'); s.setAttribute('offset', o); s.setAttribute('stop-color', c); lg.appendChild(s); });
const halo = el('filter', { id: 'kp12-halo', x: '-20%', y: '-80%', width: '140%', height: '260%' }, defs);
halo.innerHTML = '<feGaussianBlur in="SourceGraphic" stdDeviation="5" result="flou"/><feMerge><feMergeNode in="flou"/><feMergeNode in="flou"/><feMergeNode in="SourceGraphic"/></feMerge>';
const rg = el('radialGradient', { id: 'kp12-feu' }, defs);
[['0', '#ff8a1f', '.75'], ['.55', '#ff6a00', '.28'], ['1', '#ff6a00', '0']].forEach(([o, c, a]) => { const s = document.createElementNS(NS, 'stop'); s.setAttribute('offset', o); s.setAttribute('stop-color', c); s.setAttribute('stop-opacity', a); rg.appendChild(s); });

// le logo : on garde sa forme (masque) et on la remplit en dégradé orange
const logo = svg.querySelector('.logo');
if (logo) {
  const m = el('mask', { id: 'kp12-masque', style: 'mask-type:alpha' }, defs);
  const img = document.createElementNS(NS, 'image');
  ['href', 'x', 'y', 'width', 'height'].forEach((a) => img.setAttribute(a, logo.getAttribute(a)));
  m.appendChild(img);
  const r = el('rect', { x: logo.getAttribute('x'), y: logo.getAttribute('y'), width: logo.getAttribute('width'), height: logo.getAttribute('height'), fill: 'url(#kp12-logo)', mask: 'url(#kp12-masque)', 'pointer-events': 'none', style: 'filter:url(#kp12-halo)' });
  logo.after(r); logo.style.opacity = '0';
}

// la bande orange brille et s'éteint vers la droite, où le logo ressort en dégradé
const bg = el('linearGradient', { id: 'kp12-bande', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
[['0', '#ff7a1a'], ['.45', '#ff4b00'], ['.78', '#141414'], ['1', '#0c0c0c']].forEach(([o, c]) => { const s = document.createElementNS(NS, 'stop'); s.setAttribute('offset', o); s.setAttribute('stop-color', c); bg.appendChild(s); });
const bandes = svg.querySelectorAll('.et-bande');
bandes.forEach((b) => { b.style.filter = 'url(#kp12-halo)'; b.style.fill = 'url(#kp12-bande)'; });

// la lueur chaude dans les fenêtres, au-dessus des bobines (on ne la voit que par les fenêtres)
const g = el('g', { 'clip-path': 'url(#clip-bandes)', 'pointer-events': 'none', style: 'mix-blend-mode:screen' });
const moyeuD = svg.querySelector('#moyeu-d'); if (moyeuD) moyeuD.after(g);
[[234, 234, 70], [576, 234, 70], [405, 240, 120]].forEach(([cx, cy, r]) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', r); c.setAttribute('fill', 'url(#kp12-feu)'); g.appendChild(c); });

// animations : toujours un peu vivant, plus intense pendant la lecture
//  - la lumière de la bande glisse lentement d'avant en arrière
//  - la lueur des bobines respire (lentement à l'arrêt, plus vite et plus fort pendant la lecture)
//  - le logo scintille très légèrement
const tws = [];
let souffle = null;
if (kp.gsap && !kp.reduit) {
  const glisse = { v: -0.12 };
  tws.push(kp.gsap.to(glisse, { v: 0.1, duration: 4.5, ease: 'sine.inOut', yoyo: true, repeat: -1,
    onUpdate: () => bg.setAttribute('gradientTransform', `translate(${glisse.v} 0)`) }));
  const logoLueur = svg.querySelector('rect[mask]');
  if (logoLueur) tws.push(kp.gsap.to(logoLueur, { opacity: 0.75, duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
}
const arret = kp.surLecture((joue) => {
  if (!kp.gsap || kp.reduit) return;
  if (souffle) souffle.kill();
  souffle = joue
    ? kp.gsap.fromTo(g, { opacity: 1 }, { opacity: 0.4, duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: -1 })
    : kp.gsap.fromTo(g, { opacity: 0.95 }, { opacity: 0.7, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
});

return () => {
  arret(); if (souffle) souffle.kill(); tws.forEach((t) => t.kill());
  ajouts.forEach((e) => e.remove());
  if (logo) logo.style.opacity = '';
  bandes.forEach((b) => { b.style.filter = ''; b.style.fill = ''; });
};
