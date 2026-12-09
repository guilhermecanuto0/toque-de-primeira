// Gera os SVGs finais e as páginas HTML usadas para renderizar os PNGs da Direção B.
// uso: node gerar.cjs && ./renderizar.sh
const fs = require('fs'), path = require('path');
const N = require('./nucleo.cjs');
const { COR } = N;
const RAIZ = path.resolve(__dirname, '..');
const SVGDIR = path.join(RAIZ, 'svg');
const FOTOS = path.resolve(RAIZ, '../../reels/fotos');
const FONTS = path.resolve(RAIZ, '../../reels/fonts');
const w = (f, s) => fs.writeFileSync(f, s);
const doc = (vb, inner, W, H, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${W ? ` width="${W}" height="${H}"` : ''}>${title ? `<title>${title}</title>` : ''}${inner}</svg>\n`;

// ---------- símbolo ----------
const VB_S = '0 0 72 96';
const simbolo = (o = {}) => N.simbolo(o);

// ---------- adesivo (avatar) ----------
// a própria figurinha, inclinada 3° como se tivesse acabado de ser colada no papel-jornal
const avatar = (o = {}) => N.colada({ fundo: COR.papel, alt: 76, rot: -3, ...o });

// ---------- lockups ----------
// horizontal: o "1" do símbolo e as letras dividem linha de topo e linha de base
function lockH({ neg = false, capH = 60 } = {}) {
  const s = capH / 60;                       // 1 vai de y18 a y78 no cartão (60 unidades)
  const cardW = 72 * s, cardH = 96 * s;
  const gap = capH * 0.42;
  const topo = 18 * s;
  const L = N.logotipo({ capH, x: cardW + gap, y: topo, cor1: neg ? COR.cal : COR.tinta, cor2: neg ? COR.amarelo : COR.tinta });
  const W = cardW + gap + L.w;
  return { inner: `<g transform="scale(${s})">${simbolo()}</g>${L.svg}`, W, H: cardH };
}
function lockV({ neg = false, capH = 60 } = {}) {
  const L0 = N.logotipo({ capH, x: 0, y: 0, linhas: 2, alinhar: 'centro' });
  const W = L0.w;
  const s = (capH * 2.2) / 96;               // cartão com 2,2x a caixa-alta
  const cardW = 72 * s, cardH = 96 * s;
  const gap = capH * 0.5;
  const L = N.logotipo({ capH, x: 0, y: cardH + gap, linhas: 2, alinhar: 'centro', cor1: neg ? COR.cal : COR.tinta, cor2: neg ? COR.amarelo : COR.tinta });
  return { inner: `<g transform="translate(${(W - cardW) / 2} 0) scale(${s})">${simbolo()}</g>${L.svg}`, W, H: cardH + gap + L.h };
}

// ---------- pictogramas dos destaques (viewBox 100, tinta) ----------
const T = COR.tinta, A = COR.amarelo;
const PICTO = {
  'Plantão': `<g fill="${T}"><circle cx="42" cy="58" r="24"/><path d="M40 34 H96 V56 H60 Z"/><rect x="74" y="25" width="12" height="11"/></g><circle cx="42" cy="58" r="7" fill="${A}"/>`,
  'Mercado': `<g fill="${T}"><rect x="12" y="30" width="56" height="11"/><path d="M64 18 L88 35.5 L64 53 Z"/><rect x="32" y="59" width="56" height="11"/><path d="M36 47 L12 64.5 L36 82 Z"/></g>`,
  'História': `<path d="M6 26 Q28 17 50 28 Q72 17 94 26 V80 Q72 71 50 82 Q28 71 6 80 Z" fill="${T}"/><path d="M50 32 V77" stroke="${A}" stroke-width="3.5"/><path d="M15 40 Q28 35 41 41 M15 51 Q28 46 41 52 M15 62 Q28 57 41 63 M59 41 Q72 35 85 40 M59 52 Q72 46 85 51 M59 63 Q72 57 85 62" stroke="${A}" stroke-width="3" fill="none"/>`,
  'Quiz': (() => { const q = N.texto(N.F_CEB, '?', 74, 0, 0); return `<path d="${q.d}" fill="${T}" transform="translate(${50 - q.w / 2} 87)"/>`; })(),
  'Seleção': `<path d="M34 12 L18 18 L0 38 L13 52 L23 43 V90 H77 V43 L87 52 L100 38 L82 18 L66 12 Q50 30 34 12 Z" fill="${T}"/><path d="M40 15 L50 28 L60 15" stroke="${A}" stroke-width="4" fill="none"/>`,
  'Sobre': null,
};

// ---------- grava SVGs ----------
w(path.join(SVGDIR, 'simbolo.svg'), doc(VB_S, simbolo(), 288, 384, 'Toque de Primeira: símbolo'));
w(path.join(SVGDIR, 'simbolo-mono-preto.svg'), doc(VB_S, N.simbolo({ mono: '#000000' }), 288, 384, 'símbolo mono preto'));
w(path.join(SVGDIR, 'simbolo-mono-branco.svg'), doc(VB_S, N.simbolo({ mono: '#FFFFFF' }), 288, 384, 'símbolo mono branco'));
w(path.join(SVGDIR, 'avatar.svg'), doc('0 0 100 100', avatar(), 1080, 1080, 'avatar'));
const h1 = lockH(), h2 = lockH({ neg: true }), v1 = lockV(), v2 = lockV({ neg: true });
const vb = (o, p = 0) => `${-p} ${-p} ${(o.W + 2 * p).toFixed(2)} ${(o.H + 2 * p).toFixed(2)}`;
w(path.join(SVGDIR, 'logo-horizontal.svg'), doc(vb(h1), h1.inner, null, null, 'logo horizontal'));
w(path.join(SVGDIR, 'logo-horizontal-negativo.svg'), doc(vb(h2), h2.inner, null, null, 'logo horizontal negativo'));
w(path.join(SVGDIR, 'logo-vertical.svg'), doc(vb(v1), v1.inner, null, null, 'logo vertical'));
w(path.join(SVGDIR, 'logo-vertical-negativo.svg'), doc(vb(v2), v2.inner, null, null, 'logo vertical negativo'));
const lw = N.logotipo({ capH: 60 });
w(path.join(SVGDIR, 'logotipo.svg'), doc(`0 -4 ${lw.w.toFixed(2)} 70`, lw.svg, null, null, 'logotipo'));

// ---------- páginas para PNG ----------
const FONTES = `
@font-face{font-family:TPFutura;src:local("Futura Condensed ExtraBold"),local("Futura-CondensedExtraBold");}
@font-face{font-family:TPPlacar;src:url("file://${FONTS}/DINCondensed-Bold.ttf");}
@font-face{font-family:TPLegenda;src:url("file://${FONTS}/Inter-ExtraBold.ttf");}
@font-face{font-family:TPTexto;src:local("Avenir Next Medium"),local("AvenirNext-Medium");}
@font-face{font-family:TPTexto;font-weight:700;src:local("Avenir Next Demi Bold"),local("AvenirNext-DemiBold");}`;
const pg = (nome, css, body) => w(path.join(__dirname, `pg-${nome}.html`), `<!doctype html><meta charset="utf-8"><style>${FONTES}*{box-sizing:border-box}html,body{margin:0}${css}</style>${body}`);
const svgI = (vbx, inner, W, H, st = '') => `<svg viewBox="${vbx}" width="${W}" height="${H}" style="display:block;${st}">${inner}</svg>`;

// avatar
pg('avatar', 'body{width:1080px;height:1080px}', svgI('0 0 100 100', avatar(), 1080, 1080));

// logos claro / escuro
const lg = (o, bg) => `body{width:1600px;height:640px;background:${bg};display:flex;align-items:center;justify-content:center}`;
const hW = 1240, hH = hW * h1.H / h1.W;
pg('logo-claro', lg(h1, COR.papel), svgI(vb(h1), h1.inner, hW, hH));
pg('logo-escuro', lg(h2, COR.tinta), svgI(vb(h2), h2.inner, hW, hH));
const vW = 620, vH = vW * v1.H / v1.W;
pg('logo-vertical', `body{width:1600px;height:900px;display:flex}div{flex:1;display:flex;align-items:center;justify-content:center}`,
  `<div style="background:${COR.papel}">${svgI(vb(v1), v1.inner, vW * .8, vH * .8)}</div><div style="background:${COR.tinta}">${svgI(vb(v2), v2.inner, vW * .8, vH * .8)}</div>`);

// selo do rodapé do reel: cartão com 46 px de altura, letras na altura do "1"
function selo(alt = 46) {
  const capH = alt * 60 / 96;
  const o = lockH({ neg: true, capH });
  return svgI(vb(o), o.inner, o.W, o.H, 'filter:drop-shadow(0 2px 6px rgba(0,0,0,.55))');
}
// meio-tom (pontos de impressão) no pé da foto
const MEIOTOM = `background-image:radial-gradient(${COR.tinta} 42%, transparent 44%);background-size:9px 9px;`;

const FOTO = `file://${FOTOS}/garrincha-grafico.jpg`;
const etiqueta = (txt, bg = COR.amarelo, fg = COR.tinta) => `<span class="etq" style="background:${bg};color:${fg}">${txt}<i style="border-color:transparent transparent ${COR.papel} transparent"></i></span>`;
const capaCSS = `
body{width:1080px;height:1920px;position:relative;overflow:hidden;background:${COR.tinta};font-family:TPTexto}
.foto{position:absolute;inset:0;background:var(--foto) var(--pos, center 0)/var(--tam, auto 1920px) no-repeat}
.topo{position:absolute;left:0;right:0;top:0;height:460px;background:linear-gradient(${COR.tinta}f0 30%,transparent)}
.pe{position:absolute;left:0;right:0;bottom:0;height:640px;background:linear-gradient(transparent,${COR.tinta}f2 70%)}
.pe2{position:absolute;left:0;right:0;bottom:0;height:520px;${MEIOTOM}-webkit-mask-image:linear-gradient(transparent,#000 85%);opacity:.75}
.prog{position:absolute;left:60px;right:60px;top:312px;height:6px;background:rgba(255,255,255,.28)}.prog b{display:block;width:4%;height:100%;background:var(--destaque)}
.serie{position:absolute;left:46px;top:1010px;transform:rotate(-3deg);transform-origin:left bottom;z-index:2;filter:drop-shadow(0 3px 6px rgba(0,0,0,.35))}
.etq{position:relative;font:46px/1 TPFutura;letter-spacing:1.5px;padding:14px 26px 10px 18px;border-radius:6px 6px 0 6px;clip-path:polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%)}
.etq i{position:absolute;right:0;bottom:0;width:0;height:0;border-style:solid;border-width:0 0 16px 16px;border-color:transparent transparent ${COR.papel} transparent}
.ctx{font:34px/1 TPFutura;letter-spacing:1.5px;color:var(--destaque);margin:0 0 14px 250px}
.gancho{position:absolute;left:60px;top:1040px;max-width:860px;background:${COR.tinta};border-left:12px solid var(--destaque);padding:26px 30px 12px 26px;font:100px/0.98 TPFutura;letter-spacing:1px;color:#fff;text-transform:uppercase}
.selo{position:absolute;left:60px;top:1580px}
.cred{position:absolute;left:60px;top:1668px;font:500 24px/1.3 TPTexto;color:rgba(255,255,255,.82);letter-spacing:.2px}
`;
const capa = ({ foto, pos, tam, serie, serieBg = COR.amarelo, serieFg = COR.tinta, ctx, gancho, destaque, cred }) =>
  `<div style="--foto:url('file://${FOTOS}/${foto}');--destaque:${destaque};${pos ? `--pos:${pos};` : ''}${tam ? `--tam:${tam};` : ''}">
<div class="foto"></div><div class="topo"></div><div class="pe"></div><div class="pe2"></div>
<div class="prog"><b></b></div>
<div class="serie">${etiqueta(serie, serieBg, serieFg)}</div>
<div class="gancho"><div class="ctx">${ctx}</div>${gancho}</div>
<div class="selo">${selo(46)}</div>
<div class="cred">${cred}</div></div>`;
const CAPA_HIST = { foto: 'garrincha-grafico.jpg', serie: 'HISTÓRIA', ctx: 'SELEÇÃO, COPA DE 1962', gancho: 'Sem Pelé, Garrincha carregou o Brasil em 62', destaque: COR.amarelo, cred: 'Foto: El Gráfico nº 2233 (domínio público), via Wikimedia Commons' };
pg('capa-reel', capaCSS, capa(CAPA_HIST));
// mesmo layout num PLANTÃO de clube: a marca continua amarela; barra, progresso e contexto vão para a cor do time (Palmeiras #2DBE5C)
pg('capa-reel-plantao', capaCSS, capa({ foto: 'sosa-jacuipense.jpg', tam: 'auto 1920px', pos: 'center 0', serie: 'PLANTÃO', serieBg: COR.plantao, serieFg: '#fff', ctx: 'INTERCONTINENTAL', gancho: 'Sosa decide e o Palmeiras vence', destaque: '#2DBE5C', cred: 'Foto: NullReason (CC BY-SA 4.0), via Wikimedia Commons' }));

// selo em tamanho real sobre a foto (recorte do pé do reel)
pg('selo-reel', capaCSS.replace('width:1080px;height:1920px', 'width:1080px;height:1920px;margin-top:-1500px') + 'html{width:1080px;height:420px;overflow:hidden}',
  capa(CAPA_HIST).replace(/<div class="(topo|prog|serie|gancho)">[\s\S]*?<\/div>(<\/div>)?/g, ''));

// destaques
const ROT = [-4, 3, -3, 4, -3, -3];
const destaque = (g, i) => N.colada({ fundo: COR.papel, alt: 80, rot: ROT[i], conteudo: g });
const destaques = Object.entries(PICTO).map(([nome, g], i) => `<figure>${svgI('0 0 100 100', destaque(g, i), 200, 200, 'border-radius:50%')}<figcaption>${nome}</figcaption></figure>`).join('');
Object.entries(PICTO).forEach(([nome, g], i) => w(path.join(SVGDIR, `destaque-${nome.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}.svg`), doc('0 0 100 100', destaque(g, i), 1080, 1080, 'destaque ' + nome)));
pg('destaques', `body{width:1600px;height:420px;background:#fff;display:flex;align-items:center;justify-content:center;gap:52px;font-family:TPTexto}
figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:16px}figure svg{outline:3px solid #fff;box-shadow:0 0 0 6px #DBDBDB}
figcaption{font:500 26px TPTexto;color:#262626}`, destaques);

// teste de tamanho pequeno: modo claro e escuro do Instagram
const av = (s) => svgI('0 0 100 100', avatar(), s, s, 'border-radius:50%');
const linhaTeste = (bg, fg) => `<div class="l" style="background:${bg};color:${fg}">${[110, 64, 32].map(s => `<div class="c">${av(s)}<span>${s} px</span></div>`).join('')}
<div class="c feed">${av(32)}<span><b>toquedeprimeira</b><br>o futebol do dia, de primeira</span></div></div>`;
pg('teste-pequeno', `body{width:1200px;height:440px;font-family:TPTexto}
.l{height:220px;display:flex;align-items:center;gap:56px;padding:0 60px}.c{display:flex;flex-direction:column;align-items:center;gap:12px;font:500 20px TPTexto}
.c.feed{flex-direction:row;gap:14px;margin-left:40px;align-items:center;font-size:20px;line-height:1.3}`,
  linhaTeste('#FFFFFF', '#262626') + linhaTeste('#000000', '#F5F5F5'));

console.log('ok', { h: [h1.W, h1.H], v: [v1.W, v1.H] });
module.exports = { PICTO };
