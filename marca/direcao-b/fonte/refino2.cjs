// Refino 2: variações da contraforma do ª e do descolamento do adesivo
const fs = require('fs'), path = require('path');
const N = require('./nucleo.cjs');
const { COR } = N;
const simb = (s) => `<svg viewBox="-4 -4 80 104" width="${s * 0.8}" height="${s * 1.04}">${N.simbolo({})}</svg>`;
const av = (s, o = {}) => `<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="border-radius:50%">${N.adesivo({ conteudo: N.umOrdinal(COR.tinta, o.esc || 0.8, o.dx || -2, o.dy || -3), ...o })}</svg>`;
let rows = '';
const vars = [['ponta p/ cima r4', 4, -Math.PI / 2], ['girado 18° r4', 4, -Math.PI / 2 + 0.31], ['ponta p/ baixo r4', 4, Math.PI / 2], ['redondo (r=4.6, 40 lados)', 4.6, 0, 40]];
for (const [n, r, rot, lados] of vars) {
  N.PENT.r = r; N.PENT.rot = rot; N.PENT.n = lados || 5;
  rows += `<div class="r"><b>${n}</b>${simb(220)}${simb(90)}${simb(46)}${av(110)}${av(64)}${av(32)}</div>`;
}
N.PENT.r = 4; N.PENT.rot = -Math.PI / 2 + 0.31; N.PENT.n = 5;
rows += `<div class="r"><b>descola k</b>${[0.72, 0.76, 0.8].map(k => av(160, { k }) + av(48, { k })).join('')}${av(160, { k: 0.76, vao: '#B89600' })}${av(48, { k: 0.76, vao: '#B89600' })}</div>`;
fs.writeFileSync(path.join(__dirname, 'refino2.html'), `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:20px;background:${COR.papel};font:14px "Avenir Next"}.r{display:flex;gap:20px;align-items:center;margin-bottom:14px}b{width:120px}</style>${rows}`);
