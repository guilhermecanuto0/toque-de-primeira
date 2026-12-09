// Folha de refino (não é entrega): símbolo, adesivo e logotipo em vários tamanhos
const fs = require('fs'), path = require('path');
const N = require('./nucleo.cjs');
const { COR } = N;
const simb = (o) => `<svg viewBox="-4 -4 80 104" width="${o.s * 0.8}" height="${o.s * 1.04}">${N.simbolo(o)}</svg>`;
const av = (s, o = {}) => `<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="border-radius:50%">${N.adesivo({ conteudo: N.umOrdinal(COR.tinta, o.esc || 0.74, o.dx || 0, o.dy || -2), ...o })}</svg>`;
const L = N.logotipo({ capH: 60, x: 0, y: 0 });
const L2 = N.logotipo({ capH: 60, x: 0, y: 0, cor1: '#fff', cor2: COR.amarelo });
const LV = N.logotipo({ capH: 60, x: 0, y: 0, linhas: 2, alinhar: 'centro' });
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:30px;background:${COR.papel};display:flex;flex-direction:column;gap:30px}
.r{display:flex;gap:24px;align-items:center}.dk{background:#222;padding:20px}</style>
<div class="r">${simb({ s: 300 })}${simb({ s: 110 })}${simb({ s: 46 })}${simb({ s: 24 })}
<div class="dk r">${simb({ s: 110 })}${simb({ s: 46 })}</div>
${simb({ s: 110, mono: COR.tinta })}<div class="dk">${simb({ s: 110, mono: '#fff' })}</div></div>
<div class="r">${av(300)}${av(110)}${av(64)}${av(32)}${av(300, { vao: COR.papel, fundo: COR.papel })}${av(110, { vao: COR.papel })}</div>
<div class="r"><svg width="${L.w + 4}" height="80" viewBox="-2 -6 ${L.w + 4} 80">${L.svg}</svg></div>
<div class="r dk"><svg width="${L2.w + 4}" height="80" viewBox="-2 -6 ${L2.w + 4} 80">${L2.svg}</svg></div>
<div class="r"><svg width="${LV.w + 4}" height="160" viewBox="-2 -6 ${LV.w + 4} 160">${LV.svg}</svg></div>
`;
fs.writeFileSync(path.join(__dirname, 'refino.html'), html);
