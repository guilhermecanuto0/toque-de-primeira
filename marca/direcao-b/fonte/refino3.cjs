// Refino 3: avatar = a própria figurinha colada no papel (afasta do disco amarelo com números do 433)
const fs = require('fs'), path = require('path');
const N = require('./nucleo.cjs'); const { COR } = N;
const av = (fundo, alt = 78, rot = -6, extra = '') => {
  const s = alt / 96, tx = 50 - 36 * s, ty = 50 - 48 * s;
  return `<rect width="100" height="100" fill="${fundo}"/>${extra}<g transform="rotate(${rot} 50 50) translate(${tx} ${ty}) scale(${s})">${N.simbolo({})}</g>`;
};
const V = [['papel', av(COR.papel)], ['tinta', av(COR.tinta)], ['papel reto', av(COR.papel, 80, 0)], ['tinta reto', av(COR.tinta, 80, 0)], ['branco', av('#fff', 78, -6)]];
const svg = (i, s) => `<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="border-radius:50%">${i}</svg>`;
const row = (bg) => `<div class="r" style="background:${bg}">${V.map(([n, i]) => `<div class="c">${svg(i, 110)}${svg(i, 64)}${svg(i, 32)}<small>${n}</small></div>`).join('')}</div>`;
fs.writeFileSync(path.join(__dirname, 'refino3.html'), `<!doctype html><style>body{margin:0;font:13px sans-serif}.r{display:flex;gap:30px;padding:20px}.c{display:flex;gap:10px;align-items:center}small{color:#888}</style>${row('#fff')}${row('#000')}`);
