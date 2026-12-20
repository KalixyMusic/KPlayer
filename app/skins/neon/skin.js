// Néon — la bande du haut est un tube néon dont la couleur glisse en permanence (rose → violet → cyan),
// avec un halo ; une lueur rose et cyan se reflète sur les bobines et respire (plus fort pendant la lecture).
// kp : svg, audio, gsap, reduit, $, enLecture(), surLecture(fn), chemin(f). La fonction renvoyée range tout.
const NS = 'http://www.w3.org/2000/svg', svg = kp.svg, ajouts = [];
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); ajouts.push(e); return e; };
const stops = (grad, liste) => liste.forEach(([o, c, a]) => { const s = document.createElementNS(NS, 'stop'); s.setAttribute('offset', o); s.setAttribute('stop-color', c); if (a != null) s.setAttribute('stop-opacity', a); grad.appendChild(s); });
const defs = svg.querySelector('defs');

// le tube : un dégradé qui se répète, qu'on fait défiler
const bg = el('linearGradient', { id: 'kp05-tube', x1: 0, y1: 0, x2: 0.5, y2: 0, spreadMethod: 'repeat' }, defs);
stops(bg, [['0', '#ff3ea5'], ['.33', '#b14bff'], ['.66', '#20e3ff'], ['1', '#ff3ea5']]);
const halo = el('filter', { id: 'kp05-halo', x: '-20%', y: '-80%', width: '140%', height: '260%' }, defs);
halo.innerHTML = '<feGaussianBlur in="SourceGraphic" stdDeviation="5" result="flou"/><feMerge><feMergeNode in="flou"/><feMergeNode in="flou"/><feMergeNode in="SourceGraphic"/></feMerge>';
const rose = el('radialGradient', { id: 'kp05-rose' }, defs);
stops(rose, [['0', '#ff3ea5', '.7'], ['.55', '#ff3ea5', '.25'], ['1', '#ff3ea5', '0']]);
const cyan = el('radialGradient', { id: 'kp05-cyan' }, defs);
stops(cyan, [['0', '#20e3ff', '.6'], ['.55', '#20e3ff', '.2'], ['1', '#20e3ff', '0']]);

const bandes = svg.querySelectorAll('.et-bande');
bandes.forEach((b) => { b.style.filter = 'url(#kp05-halo)'; b.style.fill = 'url(#kp05-tube)'; });

// reflets dans les fenêtres, au-dessus des bobines
const g = el('g', { 'clip-path': 'url(#clip-bandes)', 'pointer-events': 'none', style: 'mix-blend-mode:screen' });
const moyeuD = svg.querySelector('#moyeu-d'); if (moyeuD) moyeuD.after(g);
[[234, 234, 70, 'rose'], [576, 234, 70, 'cyan'], [405, 240, 110, 'rose']].forEach(([cx, cy, r, c]) => {
  const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', cx); e.setAttribute('cy', cy); e.setAttribute('r', r); e.setAttribute('fill', `url(#kp05-${c})`); g.appendChild(e);
});

const tws = [];
let souffle = null;
if (kp.gsap && !kp.reduit) {
  const pas = { v: 0 }; // le dégradé défile : la couleur du tube change en continu
  tws.push(kp.gsap.to(pas, { v: 1, duration: 6, ease: 'none', repeat: -1, onUpdate: () => bg.setAttribute('gradientTransform', `translate(${pas.v * 0.5} 0)`) }));
}
const arret = kp.surLecture((joue) => {
  if (!kp.gsap || kp.reduit) return;
  if (souffle) souffle.kill();
  souffle = joue
    ? kp.gsap.fromTo(g, { opacity: 1 }, { opacity: 0.4, duration: 1.2, ease: 'sine.inOut', yoyo: true, repeat: -1 })
    : kp.gsap.fromTo(g, { opacity: 0.9 }, { opacity: 0.6, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
});

return () => {
  arret(); if (souffle) souffle.kill(); tws.forEach((t) => t.kill());
  ajouts.forEach((e) => e.remove());
  bandes.forEach((b) => { b.style.filter = ''; b.style.fill = ''; });
};
