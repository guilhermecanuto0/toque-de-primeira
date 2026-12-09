// Núcleo da Direção B: cores, símbolo (figurinha 1ª), adesivo redondo e logotipo em paths.
const fk = require(require('path').resolve(__dirname, '../../../reels/node_modules/fontkit'));

const COR = {
  amarelo: '#FFD400', // Amarelo Figurinha (cor fixa da marca)
  tinta: '#1A1610',   // Tinta de jornal
  papel: '#E9E3D3',   // Papel-jornal / verso da figurinha
  cal: '#FFFFFF',     // Cal do gramado
  plantao: '#FF3D2E', // só etiqueta PLANTÃO (herdado do sistema)
};

const FUTURA = '/System/Library/Fonts/Supplemental/Futura.ttc';
const col = fk.openSync(FUTURA);
const F_CEB = col.fonts.find(x => x.postscriptName === 'Futura-CondensedExtraBold');
const F_BOLD = col.fonts.find(x => x.postscriptName === 'Futura-Bold');

// Texto -> path SVG. Retorna {d, w}. capH = altura de caixa-alta desejada; y = linha de base.
function texto(font, str, capH, x, y, track = 0) {
  const s = capH / font.capHeight;
  const run = font.layout(str);
  let cx = x, d = '';
  run.glyphs.forEach((g, i) => {
    const p = g.path.scale(s, -s).translate(cx + run.positions[i].xOffset * s, y);
    d += p.toSVG();
    cx += run.positions[i].xAdvance * s + track * capH;
  });
  return { d, w: cx - x - track * capH };
}

// ---------- SÍMBOLO: figurinha 72x96 com "1ª" ----------
// grade: módulo 4 (u). Cartão 18u x 24u, raio 2u, dobra 5u.
const SIMB = { w: 72, h: 96, r: 8, dobra: 26, moldura: 4.2, traco: 2.0 };

let MASK_ID = 0;
const PENT = { r: 3.7, rot: -Math.PI / 2 + 0.31, n: 5 };
// v2: ª mais pesado para ler em 32 px (anel 10,5, haste 7, linha de cal 7)
const ORD = { cx: 50, cy: 26.5, R: 10.5 };
const UM = 'M24 18 H35 V78 H21 V35.5 L11 40 V28.5 Z'; // o "1": haste 14, bandeira 45°-ish
// "ª": bola (anel) + haste do a + linha de cal; a bola encosta na linha (o toque)
function ordinal() {
  const { cx, cy, R } = ORD;
  // contraforma pentagonal (gomo da bola)
  const pr = PENT.r, pts = [];
  for (let k = 0; k < PENT.n; k++) { const a = PENT.rot + k * 2 * Math.PI / PENT.n; pts.push([cx + pr * Math.cos(a), cy + pr * Math.sin(a)]); }
  const pent = 'M' + pts.map(p => p.map(v => v.toFixed(2)).join(' ')).join(' L') + ' Z';
  const anel = `M${cx - R} ${cy} A${R} ${R} 0 1 0 ${cx + R} ${cy} A${R} ${R} 0 1 0 ${cx - R} ${cy} Z ${pent}`;
  const haste = `M55 16 H62 V37 H55 Z`;
  const linha = `M39 37 H63 V44 H39 Z`;
  return { anel, haste, linha };
}

function cartaoPath(ox = 0, oy = 0) {
  const { w, h, r, dobra } = SIMB;
  // cartão com o canto inferior direito cortado na diagonal (a ponta descolada)
  return `M${ox + r} ${oy} H${ox + w - r} A${r} ${r} 0 0 1 ${ox + w} ${oy + r} V${oy + h - dobra} L${ox + w - dobra} ${oy + h} H${ox + r} A${r} ${r} 0 0 1 ${ox} ${oy + h - r} V${oy + r} A${r} ${r} 0 0 1 ${ox + r} ${oy} Z`;
}
// v2: moldura impressa de figurinha (filete papel por dentro da borda); some sob a ponta descolada
function molduraPath(ox = 0, oy = 0) {
  const { w, h, r, moldura: i } = SIMB;
  const x0 = ox + i, y0 = oy + i, W = w - 2 * i, H = h - 2 * i, rr = r - i * 0.6;
  return `M${x0 + rr} ${y0} H${x0 + W - rr} A${rr} ${rr} 0 0 1 ${x0 + W} ${y0 + rr} V${y0 + H - rr} A${rr} ${rr} 0 0 1 ${x0 + W - rr} ${y0 + H} H${x0 + rr} A${rr} ${rr} 0 0 1 ${x0} ${y0 + H - rr} V${y0 + rr} A${rr} ${rr} 0 0 1 ${x0 + rr} ${y0} Z`;
}
// moldura recortada pelo próprio cartão (a parte do canto descolado fica escondida sob a aba)
function moldura(cor, ox = 0, oy = 0) {
  const id = 'cl' + (++MASK_ID);
  return `<clipPath id="${id}"><path d="${cartaoPath(ox, oy)}"/></clipPath><path d="${molduraPath(ox, oy)}" fill="none" stroke="${cor}" stroke-width="${SIMB.traco}" clip-path="url(#${id})"/>`;
}
function abaPath(ox = 0, oy = 0) {
  const { w, h, r, dobra } = SIMB;
  // aba dobrada = reflexo do canto cortado; o canto arredondado reaparece dobrado
  const ax = ox + w - dobra, ay = oy + h - dobra;
  return `M${ox + w} ${ay} L${ax} ${oy + h} V${ay + r} A${r} ${r} 0 0 1 ${ax + r} ${ay} Z`;
}

// variantes: cor | mono
function simbolo({ card = COR.amarelo, tinta = COR.tinta, aba = COR.papel, mono = null, ox = 0, oy = 0, sombra = true, moldura: corMoldura = COR.papel } = {}) {
  const o = ordinal();
  const g = (d) => `<path d="${d}" transform="translate(${ox} ${oy})"/>`;
  if (mono) {
    // uma cor: cartão sólido com o 1ª vazado; a aba é recortada com um respiro (2.4) e volta cheia
    const id = 'mk' + (++MASK_ID);
    return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="100" height="120">
<rect x="-10" y="-10" width="100" height="120" fill="#fff"/>
<g fill="#000" fill-rule="evenodd"><path d="${UM}"/><path d="${o.anel}"/><path d="${o.haste}"/><path d="${o.linha}"/></g>
<path d="${abaPath()}" fill="#000" stroke="#000" stroke-width="4.8" stroke-linejoin="round"/>
</mask></defs>
<g transform="translate(${ox} ${oy})" fill="${mono}"><path d="${cartaoPath()}" mask="url(#${id})"/><path d="${abaPath()}"/></g>`;
  }
  return `<path d="${cartaoPath(ox, oy)}" fill="${card}"/>
${corMoldura ? moldura(corMoldura, ox, oy) : ''}
${sombra ? `<path d="${abaSombra(ox, oy)}" fill="${tinta}" opacity=".18"/>` : ''}
<path d="${abaPath(ox, oy)}" fill="${aba}"/>
<g fill="${tinta}" fill-rule="evenodd">${g(UM)}${g(o.anel)}${g(o.haste)}${g(o.linha)}</g>`;
}
function shift(d, ox, oy) {
  if (!ox && !oy) return d;
  // desloca coordenadas absolutas de paths simples (M/H/V/L/A/Z)
  return d.replace(/([MLHVA])\s*([^MLHVAZ]*)/g, (m, c, args) => {
    const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (c === 'H') return `H${n[0] + ox} `;
    if (c === 'V') return `V${n[0] + oy} `;
    if (c === 'A') return `A${n[0]} ${n[1]} ${n[2]} ${n[3]} ${n[4]} ${n[5] + ox} ${n[6] + oy} `;
    const out = []; for (let i = 0; i < n.length; i += 2) out.push(`${n[i] + ox} ${n[i + 1] + oy}`);
    return `${c}${out.join(' L')} `;
  });
}
function pentFill(ox, oy) {
  // no mono, o gomo pentagonal volta a ser cheio dentro do anel vazado
  const cx = ORD.cx + ox, cy = ORD.cy + oy, pr = PENT.r, pts = [];
  for (let k = 0; k < PENT.n; k++) { const a = PENT.rot + k * 2 * Math.PI / PENT.n; pts.push(`${(cx + pr * Math.cos(a)).toFixed(2)} ${(cy + pr * Math.sin(a)).toFixed(2)}`); }
  return `<path d="M${pts.join(' L')} Z"/>`;
}
function abaMono(ox, oy) {
  const { w, h, r, dobra } = SIMB; const gap = 2.6;
  const ax = ox + w - dobra + gap, ay = oy + h - dobra + gap; // aba recuada do corte
  const W = ox + w + gap * 0.0, H = oy + h;
  return `M${W} ${ay + gap * .6} L${ax + gap * .6} ${H + 0} V${ay + r} A${r - gap} ${r - gap} 0 0 1 ${ax + r - gap * 0} ${ay} Z`;
}
function abaSombra(ox, oy) {
  const { w, h, r, dobra } = SIMB;
  const ax = ox + w - dobra, ay = oy + h - dobra;
  return `M${ox + w} ${ay} L${ax} ${oy + h} L${ax - 3} ${oy + h - 1} V${ay + r - 2} A${r} ${r} 0 0 1 ${ax + r - 2} ${ay - 3} Z`;
}

// ---------- ADESIVO REDONDO (avatar e destaques) ----------
// círculo r=50 em viewBox 100; a ponta inferior direita descola ao longo de uma corda.
function adesivo({ fundo = COR.papel, disco = COR.amarelo, aba = COR.papel, vao = COR.tinta, conteudo = '', descola = true, k = 0.78 } = {}) {
  // corda perpendicular à diagonal (45°), a distância k*r do centro
  const c = 50, r = 50, dd = k * r;
  const ux = Math.SQRT1_2, uy = Math.SQRT1_2; // direção da diagonal
  const half = Math.sqrt(r * r - dd * dd);
  const mx = c + ux * dd, my = c + uy * dd;
  const p1 = [mx - uy * half, my + ux * half], p2 = [mx + uy * half, my - ux * half];
  const f = (p) => p.map(v => v.toFixed(2)).join(' ');
  if (!descola) return `<rect width="100" height="100" fill="${fundo}"/><circle cx="50" cy="50" r="50" fill="${disco}"/>${conteudo}`;
  // disco sem o segmento; aba = segmento refletido pela corda (vira lente sobre o disco)
  const discoD = `M${f(p1)} A${r} ${r} 0 1 1 ${f(p2)} Z`;
  // centro refletido
  const rc = [c + 2 * ux * dd, c + 2 * uy * dd];
  const abaD = `M${f(p1)} A${r} ${r} 0 0 0 ${f(p2)} Z`; // arco do círculo refletido (convexo para dentro)
  const segD = `M${f(p1)} A${r} ${r} 0 0 0 ${f(p2)} Z`;
  return `<rect width="100" height="100" fill="${fundo}"/>
<path d="M${f(p2)} A${r} ${r} 0 0 1 ${f(p1)} Z" fill="${vao}"/>
<path d="${discoD}" fill="${disco}"/>
${conteudo}
<path d="${abaD}" fill="${aba}" transform="rotate(180 ${mx.toFixed(2)} ${my.toFixed(2)})" />
<path d="M${f(p1)} L${f(p2)}" stroke="${vao}" stroke-opacity=".25" stroke-width=".6"/>`;
}

// figurinha colada: o cartão (com ou sem 1ª) inclinado sobre um fundo, em viewBox 100 (avatar e destaques)
function colada({ fundo = COR.papel, alt = 80, rot = -6, conteudo = null } = {}) {
  const s = alt / 96, tx = 50 - 36 * s, ty = 50 - 48 * s;
  const card = conteudo === null ? simbolo({}) :
    `<path d="${cartaoPath()}" fill="${COR.amarelo}"/>${moldura(COR.papel)}<path d="${abaSombra(0, 0)}" fill="${COR.tinta}" opacity=".18"/><path d="${abaPath()}" fill="${COR.papel}"/>` +
    `<g transform="translate(${36 - 50 * 0.6} ${44 - 50 * 0.6}) scale(0.6)">${conteudo}</g>`;
  return `${fundo ? `<rect width="100" height="100" fill="${fundo}"/>` : ''}<g transform="rotate(${rot} 50 50) translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${s.toFixed(4)})">${card}</g>`;
}

// "1ª" centralizado para o adesivo (escala relativa ao viewBox 100)
function umOrdinal(tinta = COR.tinta, escala = 0.78, dx = 0, dy = 0) {
  const o = ordinal();
  // bbox do 1ª: x 11..61, y 18..78 -> centro 36,48
  const tx = 50 - 36 * escala + dx, ty = 50 - 48 * escala + dy;
  return `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${escala})" fill="${tinta}" fill-rule="evenodd"><path d="${UM}"/><path d="${o.anel}"/><path d="${o.haste}"/><path d="${o.linha}"/></g>`;
}

// ---------- LOGOTIPO ----------
// "TOQUE" + "de" (ligadura sobrescrita e sublinhada, como o ª) + "PRIMEIRA"
function logotipo({ capH = 60, x = 0, y = 0, cor1 = COR.tinta, cor2 = COR.tinta, corDe = null, track = 0.03, linhas = 1, alinhar = 'esq' } = {}) {
  // y = topo da caixa-alta
  const base = y + capH;
  const sp = capH * 0.16;
  const t1 = texto(F_CEB, 'TOQUE', capH, x, base, track);
  const deX = x + t1.w + sp;
  const de = ligaDe(capH, deX, y);
  if (linhas === 1) {
    const pX = deX + de.w + sp;
    const t2 = texto(F_CEB, 'PRIMEIRA', capH, pX, base, track);
    return { svg: `<path d="${t1.d}" fill="${cor1}"/>${de.svg(corDe || cor1)}<path d="${t2.d}" fill="${cor2}"/>`, w: pX + t2.w - x, h: capH };
  }
  // duas linhas: TOQUE de / PRIMEIRA
  const lead = capH * 1.18;
  const t2probe = texto(F_CEB, 'PRIMEIRA', capH, 0, 0, track);
  const l1w = t1.w + sp + de.w;
  const W = Math.max(l1w, t2probe.w);
  let off1 = 0, off2 = 0;
  if (alinhar === 'centro') { off1 = (W - l1w) / 2; off2 = (W - t2probe.w) / 2; }
  const a = texto(F_CEB, 'TOQUE', capH, x + off1, base, track);
  const de2 = ligaDe(capH, x + off1 + a.w + sp, y);
  const b = texto(F_CEB, 'PRIMEIRA', capH, x + off2, base + lead, track);
  return { svg: `<path d="${a.d}" fill="${cor1}"/>${de2.svg(corDe || cor1)}<path d="${b.d}" fill="${cor2}"/>`, w: W, h: capH + lead };
}
// ligadura "de": d e e de Futura Bold encostados (o bojo do e toca a haste do d), sobre a linha de cal
function ligaDe(capH, x, yTop) {
  const asc = capH * 0.58;               // altura do "d" (ascendente) = 58% da caixa-alta
  const sz = asc / (F_BOLD.ascent * 0.74 / F_BOLD.capHeight); // aproximação
  const s = sz / F_BOLD.capHeight;
  const gd = F_BOLD.layout('d').glyphs[0], ge = F_BOLD.layout('e').glyphs[0];
  const bd = gd.bbox, be = ge.bbox;
  const hD = (bd.maxY - bd.minY) * s;
  const base = yTop + hD;                  // topo do d alinhado ao topo da caixa-alta
  const dPath = gd.path.scale(s, -s).translate(x - bd.minX * s, base);
  const dW = (bd.maxX - bd.minX) * s;
  const ov = capH * 0.035;                 // sobreposição: a ligadura
  const eX = x + dW - ov - be.minX * s;
  const ePath = ge.path.scale(s, -s).translate(eX, base);
  const w = dW - ov + (be.maxX - be.minX) * s;
  const lh = capH * 0.085, gap = capH * 0.06;
  const ly = base + gap;
  return { w, svg: (c) => `<path d="${dPath.toSVG()}${ePath.toSVG()}" fill="${c}"/><rect x="${x.toFixed(2)}" y="${ly.toFixed(2)}" width="${w.toFixed(2)}" height="${lh.toFixed(2)}" fill="${c}"/>` };
}

module.exports = { molduraPath, ORD, colada, PENT, COR, SIMB, simbolo, adesivo, umOrdinal, logotipo, texto, F_CEB, F_BOLD, ordinal, UM, cartaoPath, abaPath };
