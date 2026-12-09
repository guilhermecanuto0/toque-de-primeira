// Gera ../board.html (página única da Direção B). Imagens em png/ (caminho relativo); SVGs embutidos.
const fs = require('fs'), path = require('path');
const N = require('./nucleo.cjs');
const { COR } = N;
const RAIZ = path.resolve(__dirname, '..');
const svgFile = (f) => fs.readFileSync(path.join(RAIZ, 'svg', f), 'utf8').replace(/<\?xml[^>]*>/, '').replace(/ width="\d+" height="\d+"/, '');

// ---------- construção do símbolo ----------
function construcao() {
  let grade = '';
  for (let x = 0; x <= 72; x += 4) grade += `<line x1="${x}" y1="0" x2="${x}" y2="96"/>`;
  for (let y = 0; y <= 96; y += 4) grade += `<line x1="0" y1="${y}" x2="72" y2="${y}"/>`;
  const guia = (y, txt) => `<line x1="-6" y1="${y}" x2="92" y2="${y}" class="g"/><text x="94" y="${y + 1.3}" class="t">${txt}</text>`;
  return `<svg viewBox="-10 -8 150 116" class="constr" role="img" aria-label="Construção do símbolo sobre grade de 4 unidades">
<g class="grade">${grade}</g>
<g opacity=".92">${N.simbolo({})}</g>
${guia(18, 'topo do 1 e do ª')}
${guia(42.5, 'pé da linha de cal')}
${guia(78, 'base do 1 = base das letras')}
<circle cx="48.5" cy="27.5" r="9.5" class="c"/><path d="M45.5 27.5 H51.5 M48.5 24.5 V30.5" class="c"/>
<circle cx="48.5" cy="37" r="1.6" class="toque"/>
<path d="M48.5 37 L64 54" class="g"/><text x="65" y="57" class="t">o toque: a bola encosta na linha</text>
<path d="M72 76 L52 96" class="g"/><path d="M52 76 L72 96" class="g" stroke-dasharray="1.2 1.2"/>
<text x="76" y="92" class="t">dobra a 45°, 5 módulos</text>
<path d="M0 -4 H72" class="m"/><text x="36" y="-5.5" class="t" text-anchor="middle">18 módulos (72)</text>
<path d="M-4 0 V96" class="m"/><text x="-5.5" y="48" class="t" text-anchor="middle" transform="rotate(-90 -5.5 48)">24 módulos (96)</text>
</svg>`;
}
function alinhamento() {
  const capH = 60, s = 1, cardW = 72, gap = capH * 0.42;
  const L = N.logotipo({ capH, x: cardW + gap, y: 18 });
  const W = cardW + gap + L.w;
  return `<svg viewBox="-6 -4 ${W + 12} 104" class="alin" role="img" aria-label="O 1 do símbolo e as letras dividem topo e base">
${N.simbolo({})}${L.svg}
<line x1="-6" y1="18" x2="${W + 6}" y2="18" class="g"/><line x1="-6" y1="78" x2="${W + 6}" y2="78" class="g"/>
<rect x="${cardW + gap + 223}" y="16" width="0" height="0"/>
</svg>`;
}

const sw = (nome, hex, uso, fg = COR.tinta, borda = false) => `<div class="sw"><div class="chip" style="background:${hex};color:${fg};${borda ? 'box-shadow:inset 0 0 0 1px #0002' : ''}"><span>${hex}</span></div><h4>${nome}</h4><p>${uso}</p></div>`;
const clubes = [['Palmeiras', '#2DBE5C'], ['Flamengo', '#F2283A'], ['Cruzeiro', '#3D8BFF'], ['Grêmio', '#4FB3F0'], ['Corinthians', '#FFFFFF'], ['Fluminense', '#D33C5E']];

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Toque de Primeira: Direção B, cultura de bola</title>
<style>
@font-face{font-family:TPFutura;src:local("Futura Condensed ExtraBold"),local("Futura-CondensedExtraBold");}
@font-face{font-family:TPFuturaB;src:local("Futura Bold"),local("Futura-Bold");}
@font-face{font-family:TPPlacar;src:local("DIN Condensed Bold"),local("DINCondensed-Bold");}
@font-face{font-family:TPLegenda;src:url("../../reels/fonts/Inter-ExtraBold.ttf");}
:root{--amarelo:${COR.amarelo};--tinta:${COR.tinta};--papel:${COR.papel};--cal:#fff;--plantao:${COR.plantao}}
*{box-sizing:border-box}
html{background:var(--papel);color:var(--tinta)}
body{margin:0;font:500 17px/1.6 "Avenir Next","Helvetica Neue",sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:1180px;margin:0 auto;padding:0 40px 120px}
h1,h2,h3{font-family:TPFutura,"Avenir Next Condensed",sans-serif;font-weight:800;line-height:1;margin:0;letter-spacing:.01em}
h2{font-size:56px;margin-bottom:28px;display:inline-block}
h2::after{content:"";display:block;height:6px;width:64px;background:var(--tinta);margin-top:14px}
h3{font-size:28px;margin:0 0 10px}
p{max-width:64ch;margin:0 0 14px}
section{padding:88px 0 0}
img{display:block;max-width:100%;height:auto}
:focus-visible{outline:3px solid var(--tinta);outline-offset:3px}

/* abertura */
.abre{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:64px;align-items:center;padding-top:72px}
.abre .simb{background:var(--tinta);padding:72px;display:flex;justify-content:center;border-radius:4px}
.abre .simb svg{width:min(300px,100%);height:auto;transform:rotate(-6deg)}
.abre h1{font-size:92px;line-height:.92}
.abre h1 small{display:block;font:600 20px/1.4 "Avenir Next",sans-serif;margin-top:18px;letter-spacing:0}
.conceito{font-size:22px;line-height:1.5;margin-top:28px;max-width:34em}

/* assinaturas */
.lock{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
.lock figure{margin:0}.lock img{border-radius:4px;box-shadow:inset 0 0 0 1px #1a161026;outline:1px solid #1a161026}
.lock .larga{grid-column:1/-1}
figcaption{font-size:15px;line-height:1.45;margin-top:10px;max-width:60ch}
.pecas{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px;margin-top:20px;align-items:end}
.pecas .p{background:#fff;border-radius:4px;padding:24px;display:flex;align-items:center;justify-content:center;aspect-ratio:1}
.pecas .p.esc{background:var(--tinta)}
.pecas svg{max-height:100%;max-width:100%;width:auto;height:150px}

/* construção */
.constr-wrap{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,4fr);gap:48px;align-items:start}
.constr,.alin{width:100%;height:auto;background:#fff;border-radius:4px}
.constr .grade line{stroke:#0000001a;stroke-width:.15}
.constr .g,.alin .g{stroke:var(--plantao);stroke-width:.3;fill:none}
.constr .m{stroke:var(--tinta);stroke-width:.3}
.constr .c{stroke:var(--plantao);stroke-width:.35;fill:none}
.constr .toque{fill:none;stroke:var(--plantao);stroke-width:.5}
.constr .t{font:600 3px "Avenir Next",sans-serif;fill:var(--tinta)}
.regras{margin:0;padding:0;list-style:none}
.regras li{padding:12px 0;border-bottom:1px solid #1a161033}
.regras b{font-weight:700}
.alin{margin-top:24px;padding:10px}

/* cores */
.paleta{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:20px}
.sw .chip{aspect-ratio:1/1.1;border-radius:4px;display:flex;align-items:flex-end;padding:14px;font:600 15px "Avenir Next",sans-serif}
.sw h4{font:800 24px TPFutura,sans-serif;margin:12px 0 4px}
.sw p{font-size:15px;line-height:1.45}
.neutro{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;margin-top:36px}

/* tipografia */
.tipos{display:grid;gap:0}
.tipo{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,4fr);gap:32px;padding:24px 0;border-top:1px solid #1a161033;align-items:baseline}
.tipo .amostra{font-size:64px;line-height:1}
.tipo p{font-size:15px;margin:0}

/* aplicações */
.apps{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:24px}
.apps figure{margin:0}
.c3{grid-column:span 3}.c4{grid-column:span 4}.c5{grid-column:span 5}.c6{grid-column:span 6}.c7{grid-column:span 7}.c12{grid-column:span 12}
.apps img{border-radius:4px}
.avatarimg{border-radius:50%!important}

/* faça / não faça */
.fn{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px}
.fn ol{margin:0;padding-left:1.2em}
.fn li{margin-bottom:14px;max-width:46ch}
.fn h3{display:flex;align-items:center;gap:12px}
.fn .marca{width:28px;height:28px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font:800 18px TPFutura;color:#fff}

/* sistema */
.sis{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;align-items:start}
.clubes{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.clubes span{display:inline-flex;align-items:center;gap:8px;background:var(--tinta);color:#fff;border-radius:3px;padding:8px 12px 6px 8px;font:800 20px TPFutura}
.clubes i{width:6px;height:22px;display:inline-block}
.fixo{display:flex;flex-direction:column;gap:12px;margin-top:16px}
.fixo div{display:flex;gap:14px;align-items:center}
.fixo svg{flex:none}

@media (max-width:860px){
  .abre,.constr-wrap,.neutro,.fn,.sis,.tipo{grid-template-columns:1fr}
  .paleta{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pecas{grid-template-columns:repeat(2,minmax(0,1fr))}
  .apps>figure{grid-column:span 12}
  .abre h1{font-size:64px} h2{font-size:42px}
  main{padding:0 20px 80px}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style></head>
<body><main>

<section class="abre" aria-labelledby="t1">
  <div class="simb">${svgFile('simbolo.svg').replace('<svg', '<svg aria-hidden="true"')}</div>
  <div>
    <h1 id="t1">Toque de Primeira<small>Direção B: cultura de bola. Proposta de marca para @toquedeprimeira, dezembro de 2026.</small></h1>
    <p class="conceito">A marca é uma figurinha, o objeto que todo torcedor, de qualquer time, já colou num álbum. Dentro dela está o 1ª, como “primeira” aparece na tabela e no jornal, e o “a” é uma bola encostando na linha de cal: o instante do toque. Amarelo, tinta e papel-jornal, sem cor de clube.</p>
  </div>
</section>

<section aria-labelledby="t2">
  <h2 id="t2">Assinaturas</h2>
  <div class="lock">
    <figure><img src="png/logo-horizontal-claro.png" alt="Logo horizontal sobre papel-jornal: figurinha 1ª e o nome TOQUE de PRIMEIRA em tinta"><figcaption>Horizontal, versão principal. O “1” da figurinha e as letras dividem a mesma linha de topo e a mesma linha de base.</figcaption></figure>
    <figure><img src="png/logo-horizontal-escuro.png" alt="Logo horizontal sobre tinta: TOQUE em branco e PRIMEIRA em amarelo"><figcaption>Negativo, para foto e fundo escuro. PRIMEIRA vai para o amarelo, como já acontece no selo dos reels.</figcaption></figure>
    <figure class="larga"><img src="png/logo-vertical.png" alt="Logo vertical em versão clara e negativa"><figcaption>Vertical, para capa de destaque, vinheta e peças quadradas.</figcaption></figure>
  </div>
  <h3 style="margin-top:40px">O símbolo sozinho e em uma cor</h3>
  <div class="pecas">
    <div class="p">${svgFile('simbolo.svg')}</div>
    <div class="p">${svgFile('simbolo-mono-preto.svg')}</div>
    <div class="p esc">${svgFile('simbolo-mono-branco.svg')}</div>
    <div class="p" style="background:var(--amarelo)">${svgFile('simbolo-mono-preto.svg')}</div>
  </div>
  <p style="margin-top:16px;font-size:15px">Em uma cor, o 1ª fica vazado e a ponta dobrada se separa do cartão por um respiro. Funciona em carimbo, bordado, gravação e sobre o próprio amarelo.</p>
  <h3 style="margin-top:32px">A ligadura “de”</h3>
  <p>O “de” do nome é desenhado como o ª: pequeno, no alto e sublinhado pela mesma linha de cal. O “d” e o “e” se encostam. É o único detalhe em caixa-baixa da marca, e é ele que faz o nome ser lido como uma frase de narrador, sem virar sigla.</p>
</section>

<section aria-labelledby="t3">
  <h2 id="t3">Construção do símbolo</h2>
  <div class="constr-wrap">
    <div>${construcao()}${alinhamento()}</div>
    <ul class="regras">
      <li><b>Grade de 4.</b> O cartão tem 18 × 24 módulos (proporção 3:4 da figurinha), raio de 2 módulos e a ponta dobrada a 45°, com 5 módulos.</li>
      <li><b>A ponta é o canto refletido.</b> A aba dobrada é o mesmo canto arredondado, espelhado pela linha da dobra. Por isso ela tem o raio do cartão.</li>
      <li><b>O 1.</b> Haste de 14 unidades e bandeira curta, sem pé, como os números de placar. Ocupa 60 das 96 unidades de altura, centrado na vertical.</li>
      <li><b>O ª.</b> Um “a” de um andar só. O bojo é uma bola de raio 9,5 com um gomo pentagonal girado 18° no miolo e encosta na linha de cal num ponto só.</li>
      <li><b>Linhas comuns.</b> O topo do ª é o topo do 1. Na assinatura horizontal, o 1 tem a altura exata das maiúsculas do nome.</li>
      <li><b>Tamanho mínimo.</b> Figurinha com 24 px de altura na tela e 8 mm no impresso. Abaixo disso, use só o nome.</li>
    </ul>
  </div>
</section>

<section aria-labelledby="t4">
  <h2 id="t4">Cores</h2>
  <div class="paleta">
    ${sw('Amarelo figurinha', COR.amarelo, 'Cor fixa da marca: a figurinha, PRIMEIRA no negativo, etiquetas HISTÓRIA e QUIZ.')}
    ${sw('Tinta de jornal', COR.tinta, 'Letras, o 1ª, a faixa do gancho. Um preto quente, de impressão.', '#fff')}
    ${sw('Papel-jornal', COR.papel, 'Fundo do avatar, dos destaques e das peças claras. O verso da figurinha.')}
    ${sw('Cal', '#FFFFFF', 'Texto sobre foto e sobre a faixa. As linhas do gramado.', COR.tinta, true)}
    ${sw('Vermelho plantão', COR.plantao, 'Só na etiqueta PLANTÃO. Nunca na marca.', '#fff')}
  </div>
  <div class="neutro">
    <div><h3>Por que é neutro</h3><p>O amarelo é a cor da Seleção, que é de todas as torcidas. Nenhum dos 12 grandes do Brasil usa amarelo como cor principal. Os casos mais próximos são o Mirassol (amarelo com verde) e o Amazonas (amarelo com preto).</p></div>
    <div><h3>Como evitar parecer de alguém</h3><p>O amarelo nunca aparece ao lado do verde na marca, para não lembrar o Mirassol. Também nunca vira listra amarela e preta, para não lembrar Amazonas, Peñarol ou Dortmund. O papel-jornal é o que tira o amarelo e o preto do território do 433: lá é bloco chapado; aqui é figurinha colada no papel.</p></div>
  </div>
</section>

<section aria-labelledby="t5">
  <h2 id="t5">Tipografia</h2>
  <div class="tipos">
    <div class="tipo"><div class="amostra" style="font-family:TPFutura">TOQUE PRIMEIRA 1962</div><p><b>Futura Condensed ExtraBold.</b> O nome (convertido em curvas no SVG), ganchos, etiquetas de série e títulos. É a letra das revistas esportivas dos anos 70, ainda moderna.</p></div>
    <div class="tipo"><div class="amostra" style="font-family:TPFuturaB;font-size:48px">de</div><p><b>Futura Bold.</b> Só na ligadura “de” do nome. Não use em outro lugar.</p></div>
    <div class="tipo"><div class="amostra" style="font-family:TPPlacar;font-size:68px">PALMEIRAS 2 × 1 TOLUCA</div><p><b>DIN Condensed Bold.</b> Placar, números grandes e contagem. Mantida do sistema atual dos reels.</p></div>
    <div class="tipo"><div class="amostra" style="font-family:TPLegenda;font-size:40px">Nem sempre a camisa foi amarela</div><p><b>Inter ExtraBold.</b> A legenda falada, uma linha por vez. Mantida do sistema atual.</p></div>
    <div class="tipo"><div class="amostra" style="font-size:28px;line-height:1.3">Foto: El Gráfico nº 2233 (domínio público), via Wikimedia Commons</div><p><b>Avenir Next Medium.</b> Créditos, fontes e textos de apoio.</p></div>
  </div>
</section>

<section aria-labelledby="t6">
  <h2 id="t6">Aplicações</h2>
  <div class="apps">
    <figure class="c4"><img class="avatarimg" src="png/avatar.png" alt="Foto de perfil: figurinha amarela 1ª inclinada sobre papel-jornal, recortada em círculo"><figcaption>Foto de perfil, 1080 × 1080. A figurinha inclinada 6°, como se tivesse acabado de ser colada.</figcaption></figure>
    <figure class="c8" style="grid-column:span 8"><img src="png/teste-pequeno.png" alt="Avatar em 110, 64 e 32 px no Instagram claro e escuro"><figcaption>Teste de tamanho: 110, 64 e 32 px, no modo claro e no escuro. Aos 32 px ainda se lê um cartão amarelo com um 1.</figcaption></figure>
    <figure class="c12"><img src="png/destaques.png" alt="Seis capas de destaque: Plantão, Mercado, História, Quiz, Seleção e Sobre"><figcaption>Destaques: cada capa é uma figurinha da coleção, com o desenho em tinta. A inclinação muda de uma para outra, como num álbum colado à mão.</figcaption></figure>
    <figure class="c4"><img src="png/capa-reel.png" alt="Capa de reel da série HISTÓRIA com foto de Garrincha"><figcaption>Capa de reel, série HISTÓRIA. A etiqueta é uma figurinha colada sobre a faixa do gancho.</figcaption></figure>
    <figure class="c4"><img src="png/capa-reel-plantao.png" alt="Capa de reel da série PLANTÃO com destaque verde do Palmeiras"><figcaption>O mesmo layout num PLANTÃO do Palmeiras: barra, progresso e contexto em verde; a marca continua amarela.</figcaption></figure>
    <figure class="c4"><img src="png/rascunhos.png" alt="Folha de rascunhos com quatro conceitos de símbolo"><figcaption>Rascunhos. Escolhido o C: lê “primeira” em português, tem o toque dentro do desenho e ainda se reconhece aos 32 px.</figcaption></figure>
    <figure class="c12"><img src="png/selo-reel.png" alt="Selo do rodapé do reel em tamanho real sobre a foto"><figcaption>Selo do rodapé em tamanho real: figurinha com 46 px de altura e o nome na altura do 1, sobre um meio-tom de impressão que escurece o pé da foto.</figcaption></figure>
  </div>
</section>

<section aria-labelledby="t7">
  <h2 id="t7">Faça e não faça</h2>
  <div class="fn">
    <div><h3><span class="marca" style="background:var(--tinta)" aria-hidden="true">✓</span>Faça</h3><ol>
      <li>Use a figurinha amarela sobre foto, tinta ou papel-jornal. Sobre o próprio amarelo, use a versão em uma cor.</li>
      <li>Mantenha a marca sempre amarela, tinta e branca. Quem muda de cor é o destaque do time, nunca a figurinha.</li>
      <li>Use o meio-tom só no pé da foto, para dar leitura ao selo e ao crédito.</li>
    </ol></div>
    <div><h3><span class="marca" style="background:var(--plantao)" aria-hidden="true">✕</span>Não faça</h3><ol>
      <li>Não pinte a figurinha com a cor de um clube, nem ponha escudo, estrela ou troféu ao lado dela.</li>
      <li>Não redesenhe o ª como “º” nem troque a bola por um desenho de bola com gomos. O detalhe só funciona porque é discreto.</li>
      <li>Não junte amarelo com verde na marca, nem faça listras amarelas e pretas.</li>
    </ol></div>
  </div>
</section>

<section aria-labelledby="t8">
  <h2 id="t8">Como entra no sistema dos reels</h2>
  <div class="sis">
    <div>
      <h3>Fixo: a marca</h3>
      <p>Sempre no amarelo figurinha, em qualquer matéria.</p>
      <div class="fixo">
        <div>${N.simbolo ? `<svg viewBox="0 0 72 96" width="27" height="36">${N.simbolo({})}</svg>` : ''}<span>Selo do rodapé e selo final “Siga @toquedeprimeira”.</span></div>
        <div><svg viewBox="0 0 72 96" width="27" height="36"><path d="${N.cartaoPath()}" fill="${COR.amarelo}"/><path d="${N.abaPath()}" fill="${COR.papel}"/></svg><span>Etiquetas HISTÓRIA, EM NÚMEROS e QUIZ, desenhadas como figurinha com a ponta dobrada. PLANTÃO usa o vermelho.</span></div>
        <div><svg viewBox="0 0 40 40" width="36" height="36"><rect x="0" y="12" width="40" height="16" fill="${COR.tinta}"/></svg><span>Faixa do gancho em tinta, letra Futura Condensed em branco.</span></div>
      </div>
    </div>
    <div>
      <h3>Variável: a cor do time</h3>
      <p>Vem de <code>reels/scripts/clubes.mjs</code> e entra na barra à esquerda do gancho, na barra de progresso, no contexto, na palavra falada e no placar. Sem time na matéria, o destaque volta para o amarelo.</p>
      <div class="clubes">${clubes.map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
      <p style="margin-top:16px;font-size:15px">Para trocar o raio atual: no <code>composicao-toque.mjs</code>, a função <code>monograma(46)</code> passa a devolver <code>svg/simbolo.svg</code> com 46 px de altura, e o texto do selo usa <code>svg/logotipo.svg</code> negativo.</p>
    </div>
  </div>
</section>

</main></body></html>
`;
fs.writeFileSync(path.join(RAIZ, 'board.html'), html);
console.log('board ok');
