// Kalixy04 · Glace — ajoute au dessin de la cassette le dégradé givré et le grain du verre.
// Tout est retiré quand on change de design.
const NS = 'http://www.w3.org/2000/svg';
const defs = kp.svg.querySelector('defs') || kp.svg.insertBefore(document.createElementNS(NS, 'defs'), kp.svg.firstChild);
const ajout = document.createElementNS(NS, 'g');
ajout.innerHTML = `
  <linearGradient id="kp-glace" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff" stop-opacity=".93"/>
    <stop offset=".45" stop-color="#eef4fa" stop-opacity=".88"/>
    <stop offset="1" stop-color="#d6e2ef" stop-opacity=".9"/>
  </linearGradient>
  <filter id="kp-givre" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="bruit"/>
    <feColorMatrix in="bruit" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .22 0" result="grain"/>
    <feComposite in="grain" in2="SourceGraphic" operator="in" result="grainCoque"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="grainCoque"/></feMerge>
  </filter>`;
// les éléments doivent être de vrais enfants de <defs> (le <g> sert juste à les fabriquer)
const elements = [...ajout.children];
elements.forEach((e) => defs.appendChild(e));
return () => elements.forEach((e) => e.remove());
