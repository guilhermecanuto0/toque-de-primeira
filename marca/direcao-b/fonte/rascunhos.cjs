// Rascunhos de símbolo (4 conceitos) -> png/rascunhos.png
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(__dirname, '..');
const Y = '#FFD400', INK = '#16130E', PAPER = '#F1EADB';

// A. Meia-lua "P": linha da grande área + meia-lua + marca do pênalti
const A = (fg, bg) => `
<rect x="0" y="0" width="100" height="100" fill="${bg}"/>
<rect x="29" y="16" width="11" height="68" fill="${fg}"/>
<path d="M40 16 A21 21 0 0 1 40 58" fill="none" stroke="${fg}" stroke-width="11"/>
<circle cx="45" cy="37" r="5.5" fill="${fg}"/>`;

// B. Bandeirinha "1": o mastro do escanteio é o 1, o arco do escanteio é a base
const B = (fg, bg) => `
<rect x="0" y="0" width="100" height="100" fill="${bg}"/>
<rect x="46" y="16" width="10" height="66" fill="${fg}"/>
<path d="M46 16 L24 26 L46 36 Z" fill="${fg}"/>
<path d="M26 82 H80" stroke="${fg}" stroke-width="6"/>
<path d="M66 82 A15 15 0 0 0 51 67" fill="none" stroke="${fg}" stroke-width="5"/>`;

// C. "1ª" na figurinha: o "a" do ordinal é a bola encostando na linha de cal
const C = (fg, bg, card) => `
<rect x="0" y="0" width="100" height="100" fill="${bg}"/>
<path d="M22 10 H78 Q86 10 86 18 V72 L70 90 H22 Q14 90 14 82 V18 Q14 10 22 10 Z" fill="${card}"/>
<path d="M86 72 L70 90 L72 74 Z" fill="${bg === Y ? '#C9A600' : '#d8cfbb'}"/>
<path d="M32 24 H46 V78 H32 V40 L23 44 V33 Z" fill="${fg}"/>
<circle cx="61" cy="38" r="8" fill="none" stroke="${fg}" stroke-width="5.5"/>
<rect x="66.5" y="27" width="5.5" height="19" fill="${fg}"/>
<rect x="51" y="50" width="22" height="5" fill="${fg}"/>`;

// D. Placa de placar: chapa pendurada com o 1 (placar manual de estádio)
const D = (fg, bg) => `
<rect x="0" y="0" width="100" height="100" fill="${bg}"/>
<rect x="22" y="14" width="56" height="74" rx="4" fill="${fg}"/>
<circle cx="34" cy="22" r="3" fill="${bg}"/><circle cx="66" cy="22" r="3" fill="${bg}"/>
<path d="M44 32 H58 V78 H44 V46 L36 50 V40 Z" fill="${bg}"/>
<rect x="22" y="56" width="56" height="2" fill="${bg}" opacity=".5"/>`;

const concepts = [
  ['A', 'Meia-lua em P', 'A linha da área, a meia-lua e a marca do pênalti desenham um P.', A(INK, Y)],
  ['B', 'Bandeirinha 1', 'O mastro do escanteio vira o número 1; o arco de canto é a base.', B(INK, Y)],
  ['C', 'Figurinha 1ª', 'O ordinal de "1ª": o "a" é a bola encostando na linha de cal. Dentro de uma figurinha com a ponta descolando.', C(INK, Y, PAPER)],
  ['D', 'Placa de placar', 'A chapa do placar manual de estádio, com o 1 vazado.', D(INK, Y)],
];

const N = require('./nucleo.cjs');
const refinado = `<div class="row" style="border-top-width:6px"><div class="lab"><b>Escolhido: C, refinado</b><p>Lê “primeira” em português, tem o toque (bola encostando na linha) e se reconhece aos 32 px. O adesivo redondo amarelo (à direita) foi descartado: disco amarelo com número preto ficava perto demais do 433.</p></div>
<svg viewBox="-4 -4 80 104" width="200" height="260">${N.simbolo({})}</svg><div class="sm">${[110, 64, 32].map(z => `<svg viewBox="0 0 100 100" width="${z}" height="${z}" style="border-radius:50%">${N.colada({ alt: 82 })}</svg>`).join('')}
<svg viewBox="0 0 100 100" width="64" height="64" style="border-radius:50%;opacity:.55">${N.adesivo({ conteudo: N.umOrdinal(INK, 0.86, -3, -4) })}</svg></div></div>`;
const svg = (inner, s, round) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100" style="${round ? 'border-radius:50%' : ''}">${inner}</svg>`;
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:${PAPER};font-family:"Avenir Next";color:${INK};padding:40px}
h1{font:800 34px "Futura";font-stretch:condensed;margin:0 0 24px}
.row{display:flex;gap:28px;align-items:flex-start;margin-bottom:28px;border-top:2px solid ${INK};padding-top:20px}
.lab{width:300px}.lab b{font:800 30px "Futura";display:block}.lab p{font-size:17px;line-height:1.4;margin:6px 0}
.sm{display:flex;gap:18px;align-items:center}
</style><h1>Direção B: rascunhos de símbolo</h1>
${concepts.map(([k, n, d, inner]) => `<div class="row"><div class="lab"><b>${k}. ${n}</b><p>${d}</p></div>
${svg(inner, 260)}<div class="sm">${svg(inner, 110, 1)}${svg(inner, 64, 1)}${svg(inner, 32, 1)}</div></div>`).join('')}
${refinado}`;
fs.writeFileSync(path.join(__dirname, 'rascunhos.html'), html);
