// Composição HyperFrames do reel NARRADO do Toque de Primeira (@toquedeprimeira).
// Mesma máquina de retenção do moqueca/vargem (foto em tela cheia, corte a cada ~2,2 s, gancho no topo desde o
// frame 0, legenda palavra por palavra) com a linguagem dos grandes perfis de futebol:
// - cor de DESTAQUE do time da matéria (clubes.mjs); a marca fica sempre no amarelo neutro;
// - etiqueta do FORMATO acima do gancho (PLANTÃO, EM NÚMEROS, HISTÓRIA, QUIZ) — o público aprende a série;
// - marca Direção B (figurinha 1ª, marca/oficial): selo no rodapé, etiqueta da série "colada", Futura Condensed ExtraBold;
// - gancho em caixa-alta condensada, branco sobre faixa tinta com barra na cor do time;
// - quadros de dado grandes: placar, número, lista, comparação, contagem e revelação;
// - barra de progresso fina no topo (segura o fim) e efeitos curtos (tick na contagem, hit no dado/revelação);
// - bloco com "borrar": a foto fica desfocada até a revelação (quiz "quem é o jogador?").
// Zonas cobertas pelo Instagram (px 1080×1920): topo até ~300; faixa direita (x > ~920) de y 1200 a 1870;
// base a partir de ~1690. Texto entre y 320 e 1670, com margem direita de 150 px na metade de baixo.

export const COR = {
  INK: "#1A1610", // tinta de jornal (marca, Direção B)
  PAPEL: "#E9E3D3", // papel-jornal (verso da figurinha)
  BRANCO: "#FFFFFF",
  GRAMA: "#12301F", // verde-escuro dos cartões
  ALERTA: "#FF3D2E", // só no PLANTÃO
};
const { INK, ALERTA, PAPEL } = COR;
import { MARCA, textoSobre } from "./clubes.mjs";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";

// marca oficial (Direção B, figurinha 1ª): SVGs em curvas, sem depender de fonte
const SVG_MARCA = fileURLToPath(new URL("../../marca/oficial/svg/", import.meta.url));
const svgMarca = (arq, altura) =>
  readFileSync(SVG_MARCA + arq, "utf8").replace(/<title>[^<]*<\/title>/, "").replace("<svg ", `<svg height="${altura}" aria-hidden="true" `);

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const r2 = (n) => Math.round(n * 100) / 100;

/** Legenda: uma linha por tela, até ~17 caracteres */
function trechos(palavras) {
  const linhas = [];
  let cur = [];
  let len = 0;
  for (const p of palavras) {
    const l = p.w.length + 1;
    if (cur.length && (len + l > 17 || (/[.,;:?!]$/.test(cur[cur.length - 1].w) && len > 8))) {
      linhas.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(p);
    len += l;
  }
  if (cur.length) linhas.push(cur);
  return linhas;
}

/** Marca: figurinha 1ª + "TOQUE de PRIMEIRA" (lockup horizontal negativo) */
export const selo = (altura = 46) => svgMarca("logo-horizontal-negativo.svg", altura);
export const simbolo = (altura = 64) => svgMarca("simbolo.svg", altura);

function dadoHtml(d, id) {
  if (!d) return "";
  if (d.tipo === "numero")
    return `<div class="dado" id="${id}"><div class="d-valor">${esc(d.valor)}</div><div class="d-rotulo">${esc(d.rotulo)}</div></div>`;
  if (d.tipo === "lista")
    return `<div class="dado" id="${id}">${d.titulo ? `<div class="d-tit">${esc(d.titulo)}</div>` : ""}${d.itens.map((x, i) => `<div class="d-item" id="${id}-i${i}">${esc(x)}</div>`).join("")}</div>`;
  if (d.tipo === "comparacao")
    return `<div class="dado d-comp" id="${id}"><div><div class="d-valor sm">${esc(d.a.valor)}</div><div class="d-rotulo">${esc(d.a.rotulo)}</div></div><div class="d-x">→</div><div><div class="d-valor sm">${esc(d.b.valor)}</div><div class="d-rotulo">${esc(d.b.rotulo)}</div></div></div>`;
  if (d.tipo === "troca")
    return `<div class="dado" id="${id}"><div class="d-de" id="${id}-de">${esc(d.de)}</div><div class="d-para" id="${id}-para">${esc(d.para)}</div></div>`;
  if (d.tipo === "placar")
    return `<div class="dado d-placar" id="${id}" style="border-image: linear-gradient(90deg, ${d.corCasa ?? "currentColor"} 50%, ${d.corFora ?? "currentColor"} 50%) 1;"><div class="p-time">${esc(d.casa)}</div><div class="p-gols"><span style="color:${d.corCasa ?? "inherit"}">${esc(d.golsCasa)}</span><i>×</i><span style="color:${d.corFora ?? "inherit"}">${esc(d.golsFora)}</span></div><div class="p-time">${esc(d.fora)}</div>${d.rotulo ? `<div class="p-rot">${esc(d.rotulo)}</div>` : ""}</div>`;
  if (d.tipo === "contagem")
    return `<div class="dado d-cont" id="${id}"><div class="c-tit">${esc(d.titulo ?? "VALENDO!")}</div><div class="c-num"><span id="${id}-n3">3</span><span id="${id}-n2">2</span><span id="${id}-n1">1</span></div></div>`;
  if (d.tipo === "revelacao")
    return `<div class="dado d-rev" id="${id}"><div class="r-pre">${esc(d.pre ?? "É ELE:")}</div><div class="r-nome">${esc(d.nome)}</div>${d.sub ? `<div class="r-sub">${esc(d.sub)}</div>` : ""}</div>`;
  return "";
}

/**
 * @param {object} p
 * @param {string} p.formato etiqueta da série (PLANTÃO, EM NÚMEROS, HISTÓRIA, QUIZ)
 * @param {string} p.gancho 3 a 7 palavras (topo, desde o frame 0 — é a capa)
 * @param {string} [p.contexto] texto curto ao lado da etiqueta (competição, clube)
 * @param {{inicio:number, fim:number, palavras:{w:string,s:number,e:number}[], imagens:string[], credito:string, dado?:object, borrar?:boolean}[]} p.blocos
 * @param {string} p.pergunta pergunta final (comentários)
 * @param {string} p.fontes
 * @param {number} p.duracaoVoz
 * @param {boolean} [p.music]
 */
export function buildToque({ formato, gancho, contexto, blocos, pergunta, fontes, duracaoVoz, music = false, cores = null }) {
  // destaque na cor do time da matéria (clubes.mjs); a marca (raio, PRIMEIRA, selo Siga) fica sempre em MARCA
  const ACC = cores?.acento ?? MARCA;
  const SOBRE = cores?.sobreAcento ?? textoSobre(ACC);
  const FALA = cores?.fala ?? ACC;
  const FIM_VOZ = r2(duracaoVoz + 0.25);
  const CTA_DUR = 1.8;
  const TOTAL = r2(FIM_VOZ + CTA_DUR);
  const G = String(gancho).toUpperCase();
  const ganchoSize = G.length <= 18 ? 128 : G.length <= 28 ? 108 : G.length <= 40 ? 94 : 82;
  const plantao = /plant/i.test(formato);

  // ---- cortes: 1º em 1,2 s, depois a cada 2,2 s; cada corte usa o próximo recorte da foto do bloco ----
  const inicios = [0];
  for (let t = 1.2; t < TOTAL - 0.6; t += 2.2) inicios.push(r2(t));
  // um corte extra exatamente no início de cada bloco (troca de assunto = troca de imagem)
  for (const b of blocos.slice(1)) {
    const t = r2(b.inicio - 0.1);
    if (!inicios.some((x) => Math.abs(x - t) < 0.7)) inicios.push(t);
  }
  inicios.sort((a, b) => a - b);
  const blocoEm = (t) => {
    let b = 0;
    for (let i = 0; i < blocos.length; i++) if (blocos[i].inicio - 0.15 <= t) b = i;
    return b;
  };
  const usados = new Map();
  const cortes = inicios.map((t, k) => {
    const b = blocoEm(t);
    const n = usados.get(b) ?? 0;
    usados.set(b, n + 1);
    const imgs = blocos[b].imagens;
    const fim = inicios[k + 1] ?? TOTAL;
    return { k, t, dur: r2(fim - t + 0.04), img: imgs[n % imgs.length], b, borrar: !!blocos[b].borrar };
  });
  const fotos = cortes
    .map(
      (c) =>
        `<div id="c${c.k}" class="clip foto${c.borrar ? " borrada" : ""}" data-start="${c.t}" data-duration="${c.dur}" data-track-index="${10 + (c.k % 2)}" style="z-index:${2 + (c.k % 2)}"><img id="ci${c.k}" src="${esc(c.img)}" alt=""></div>`,
    )
    .join("\n  ");
  const fotoTweens = cortes
    .map((c) => {
      const soco = c.k === 0 ? "" : `tl.fromTo("#ci${c.k}", { scale: 1.16 }, { scale: 1, duration: 0.32, ease: "power3.out" }, ${c.t});`;
      return `${soco} tl.to("#ci${c.k}", { scale: 1.07, duration: ${r2(Math.max(0.3, c.dur - 0.32))}, ease: "none" }, ${r2(c.t + (c.k === 0 ? 0 : 0.32))});`;
    })
    .join("\n  ");
  // flash branco curto em cada corte (sensação de "toque")
  const flashes = cortes
    .slice(1)
    .map((c) => `tl.fromTo("#flash", { opacity: 0.32 }, { opacity: 0, duration: 0.18, ease: "power1.out", immediateRender: false }, ${c.t});`)
    .join("\n  ");

  const creditos = blocos
    .map((b, i) => {
      const ini = i === 0 ? 0 : b.inicio - 0.15;
      const fim = i === blocos.length - 1 ? TOTAL : blocos[i + 1].inicio - 0.15;
      const txt = [b.credito, i === 0 && fontes ? `${/ e |,/.test(fontes) ? "Fontes" : "Fonte"}: ${fontes}` : ""].filter(Boolean).join(" · ");
      return txt
        ? `<div class="clip cred-clip" data-start="${r2(ini)}" data-duration="${r2(fim - ini)}" data-track-index="12" style="z-index:6"><div class="credito">${esc(txt)}</div></div>`
        : "";
    })
    .join("\n  ");

  const sfx = [];
  const dados = blocos
    .map((b, i) =>
      b.dado
        ? `<div class="clip dado-clip" data-start="${r2(b.inicio)}" data-duration="${r2(Math.min(b.fim, FIM_VOZ) - b.inicio + 0.25)}" data-track-index="13" style="z-index:8">${dadoHtml(b.dado, `d${i}`)}</div>`
        : "",
    )
    .join("\n  ");
  const dadoTweens = blocos
    .map((b, i) => {
      if (!b.dado) return "";
      const a = r2(b.inicio + (i === 0 ? 0.7 : 0.12));
      const tipo = b.dado.tipo;
      if (tipo !== "contagem") sfx.push({ f: tipo === "revelacao" ? "hit" : "pop", t: a, v: tipo === "revelacao" ? 0.5 : 0.35 });
      const base = `tl.fromTo("#d${i}", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.8)" }, ${a});`;
      if (tipo === "lista") {
        const passo = Math.max(0.3, (b.fim - b.inicio - 0.8) / b.dado.itens.length);
        return base + b.dado.itens.map((_, k) => `tl.fromTo("#d${i}-i${k}", { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.25 }, ${r2(a + 0.15 + k * passo)});`).join("");
      }
      if (tipo === "troca")
        return base + `tl.fromTo("#d${i}-para", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 }, ${r2(a + (b.fim - b.inicio) * 0.5)}); tl.to("#d${i}-de", { opacity: 0.45, duration: 0.3 }, ${r2(a + (b.fim - b.inicio) * 0.5)});`;
      if (tipo === "contagem") {
        // 3-2-1 espalhado na duração do bloco, com tick em cada número
        const passo = r2(Math.max(0.6, (b.fim - b.inicio - 0.3) / 3));
        return (
          base +
          [3, 2, 1]
            .map((n, k) => {
              const t = r2(a + 0.1 + k * passo);
              sfx.push({ f: "tick", t, v: 0.45 });
              return `tl.fromTo("#d${i}-n${n}", { opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1, duration: 0.25, ease: "power3.out" }, ${t}); tl.to("#d${i}-n${n}", { opacity: 0.18, duration: 0.2 }, ${r2(t + passo - 0.1)});`;
            })
            .join("")
        );
      }
      if (tipo === "revelacao") return `tl.fromTo("#d${i}", { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power4.out" }, ${a});`;
      return base;
    })
    .join("\n  ");

  // ---- legenda: uma linha por vez, palavra falada na cor de destaque ----
  let wid = 0;
  const legTweens = [];
  const linhas = blocos.flatMap((b) => trechos(b.palavras));
  const legendas = linhas
    .map((linha, li) => {
      const ini = Math.max(0, linha[0].s - 0.08);
      // a próxima linha entra em (s - 0.08): esta sai antes, senão as duas aparecem juntas num frame
      const prox = linhas[li + 1] ? Math.max(0, linhas[li + 1][0].s - 0.08) : FIM_VOZ;
      const fim = Math.min(prox - 0.04, linha[linha.length - 1].e + 0.9);
      const spans = linha
        .map((p) => {
          const id = `w${wid++}`;
          legTweens.push(`tl.set("#${id}", { color: "${FALA}" }, ${r2(p.s)}); tl.set("#${id}", { color: "#ffffff" }, ${r2(Math.max(p.e, p.s + 0.1))});`);
          return `<span id="${id}">${esc(p.w)}</span>`;
        })
        .join(" ");
      return `<div class="clip legenda" data-start="${r2(ini)}" data-duration="${r2(Math.max(0.25, fim - ini))}" data-track-index="14" style="z-index:9"><div class="leg-linha">${spans}</div></div>`;
    })
    .join("\n  ");

  const musicHtml = music
    ? `<audio id="music" class="clip" src="assets/music.wav" data-start="0" data-duration="${TOTAL}" data-track-index="8" data-volume="0.08"></audio>`
    : "";
  sfx.push({ f: "whoosh", t: r2(FIM_VOZ), v: 0.35 });
  const sfxHtml = sfx
    .map((s, i) => `<audio id="sfx${i}" class="clip" src="assets/sfx/${s.f}.wav" data-start="${s.t}" data-duration="${s.f === "pop" ? 0.14 : s.f === "whoosh" ? 0.32 : 0.7}" data-track-index="${20 + i}" data-volume="${s.v}"></audio>`)
    .join("\n  ");

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: "TPlacar"; src: local("Futura-CondensedExtraBold"), local("Futura Condensed ExtraBold"), local("Roboto Condensed Bold"), local("RobotoCondensed-Bold"); font-weight: 700; }
  @font-face { font-family: "TSans"; src: url("assets/fonts/Inter-Bold.ttf"); font-weight: 700; }
  @font-face { font-family: "TSans"; src: url("assets/fonts/Inter-ExtraBold.ttf"); font-weight: 800; }
  html, body { margin: 0; background: ${INK}; }
  #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${INK}; color: #fff; font-family: "TSans"; }
  .foto { position: absolute; inset: 0; overflow: hidden; background: ${INK}; }
  .foto img { position: absolute; inset: 0; width: 1080px; height: 1920px; object-fit: cover; transform-origin: 50% 42%; }
  .foto.borrada img { filter: blur(26px) saturate(1.2) brightness(.82); }
  #shade-clip, #topo-clip, #marca-clip, #fim, #flash-clip, #prog-clip { position: absolute; inset: 0; }
  #shade { position: absolute; inset: 0; background:
    linear-gradient(180deg, rgba(0,0,0,.7) 0%, rgba(0,0,0,.35) 32%, rgba(0,0,0,0) 44%, rgba(0,0,0,0) 56%, rgba(0,0,0,.55) 68%, rgba(0,0,0,.85) 100%); }
  #flash { position: absolute; inset: 0; background: #fff; opacity: 0; }
  #prog-bg { position: absolute; left: 60px; right: 60px; top: 312px; height: 8px; border-radius: 8px; background: rgba(255,255,255,.22); }
  #prog { position: absolute; left: 60px; top: 312px; height: 8px; width: 960px; border-radius: 8px; background: ${ACC}; transform-origin: 0 50%; }
  #topo { position: absolute; left: 60px; right: 60px; top: 352px; display: flex; flex-direction: column; align-items: flex-start; gap: 26px; }
  #etq { display: flex; align-items: center; gap: 14px; }
  #etq { transform: rotate(-3deg); transform-origin: left bottom; }
  #formato { position: relative; font: 700 46px/1 "TPlacar"; letter-spacing: 1.5px; color: ${SOBRE}; background: ${plantao ? ALERTA : ACC}; ${plantao ? "color:#fff;" : ""} padding: 14px 30px 10px 18px; border-radius: 6px 6px 0 6px; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%); filter: drop-shadow(0 3px 6px rgba(0,0,0,.35)); }
  #formato i { position: absolute; right: 0; bottom: 0; border-style: solid; border-width: 0 0 16px 16px; border-color: transparent transparent ${PAPEL} transparent; }
  #contexto { font: 700 34px/1 "TPlacar"; letter-spacing: 1.5px; padding-top: 6px; text-transform: uppercase; color: #fff; text-shadow: 0 2px 8px rgba(0,0,0,.7); }
  #gancho { font: 700 ${ganchoSize}px/1.04 "TPlacar"; letter-spacing: 0.5px; color: #fff; text-wrap: balance; max-width: 940px; }
  /* duas camadas iguais: faixas por linha embaixo, texto inteiro em cima. Com a Futura, a faixa da linha de baixo
     cobria a base das letras da linha de cima; assim as faixas só se fundem entre si e nunca tapam letra */
  #gancho { display: grid; }
  #gancho > div { grid-area: 1 / 1; }
  #gancho span { padding: 12px 22px 4px; box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  #gancho .faixas span { background: ${INK}; box-shadow: -14px 0 0 ${ACC}; color: transparent; }
  .cred-clip { position: absolute; inset: 0; }
  .credito { position: absolute; left: 60px; right: 160px; top: 1655px; font: 700 20px "TSans"; color: rgba(255,255,255,.8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 4px rgba(0,0,0,.8); }
  #marca { position: absolute; left: 60px; top: 1576px; filter: drop-shadow(0 2px 6px rgba(0,0,0,.55)); }
  #marca svg { display: block; }
  #meiotom { position: absolute; left: 0; right: 0; bottom: 0; height: 520px; background-image: radial-gradient(${INK} 42%, transparent 44%); background-size: 9px 9px; -webkit-mask-image: linear-gradient(transparent, #000 85%); opacity: .55; }
  .dado-clip { position: absolute; inset: 0; }
  .dado { position: absolute; left: 60px; top: 760px; max-width: 840px; background: rgba(26,22,16,.95); border-left: 14px solid ${ACC}; border-radius: 14px; padding: 22px 34px 22px; box-shadow: 0 24px 60px rgba(0,0,0,.55); transform-origin: 0 50%; }
  .d-valor { font: 700 190px/0.9 "TPlacar"; color: ${ACC}; padding-top: 18px; }
  .d-valor.sm { font-size: 110px; }
  .d-rotulo { font: 800 30px "TSans"; letter-spacing: 1px; text-transform: uppercase; margin-top: 4px; }
  .d-tit { font: 700 44px "TPlacar"; letter-spacing: 1px; color: ${ACC}; margin-bottom: 6px; padding-top: 6px; }
  .d-item { font: 800 50px/1.32 "TSans"; }
  .d-item::before { content: "▸ "; color: ${ACC}; }
  .d-comp { display: flex; align-items: center; gap: 26px; }
  .d-x { font: 800 60px "TSans"; color: rgba(255,255,255,.6); }
  .d-de { font: 700 42px "TSans"; text-decoration: line-through; text-decoration-color: ${ALERTA}; text-decoration-thickness: 5px; }
  .d-para { font: 700 96px/1 "TPlacar"; margin-top: 10px; color: ${ACC}; padding-top: 10px; }
  .d-placar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 22px; left: 60px; right: 60px; max-width: none; text-align: center; border-left: 0; border-top: 14px solid ${ACC}; }
  .p-time { font: 700 64px/1 "TPlacar"; padding-top: 10px; }
  .p-gols { font: 700 200px/0.9 "TPlacar"; color: ${ACC}; display: flex; gap: 18px; align-items: center; padding-top: 22px; }
  .p-gols i { font-style: normal; font-size: 90px; color: rgba(255,255,255,.55); }
  .p-rot { grid-column: 1 / -1; font: 800 26px "TSans"; letter-spacing: 3px; text-transform: uppercase; color: rgba(255,255,255,.8); }
  .d-cont { left: 60px; right: 60px; max-width: none; text-align: center; border-left: 0; border-top: 14px solid ${ACC}; }
  .c-tit { font: 700 60px "TPlacar"; letter-spacing: 2px; padding-top: 10px; }
  .c-num { display: flex; justify-content: center; gap: 70px; font: 700 220px/0.9 "TPlacar"; color: ${ACC}; padding-top: 24px; }
  .c-num span { opacity: 0; }
  .d-rev { left: 60px; right: 60px; max-width: none; text-align: center; background: ${ACC}; color: ${SOBRE}; border-left: 0; }
  .r-pre { font: 800 34px "TSans"; letter-spacing: 3px; }
  .r-nome { font: 700 170px/0.92 "TPlacar"; padding-top: 22px; }
  .r-sub { font: 800 30px "TSans"; letter-spacing: 1px; text-transform: uppercase; margin-top: 6px; }
  .legenda { position: absolute; left: 50px; right: 150px; top: 1200px; height: 320px; display: flex; align-items: center; justify-content: center; text-align: center; }
  .leg-linha { font: 800 80px/1.1 "TSans"; letter-spacing: -1px; white-space: nowrap; color: #fff; -webkit-text-stroke: 4px #000; paint-order: stroke fill; text-shadow: 0 6px 18px rgba(0,0,0,.55); }
  #fim-bg { position: absolute; inset: 0; background: rgba(26,22,16,.94); }
  #fim-in { position: absolute; left: 80px; right: 80px; top: 560px; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 44px; }
  #fim-q { font: 700 96px/1.02 "TPlacar"; padding-top: 10px; }
  #fim-marca svg { display: block; }
  #fim-pill { font: 700 54px/1 "TPlacar"; letter-spacing: 1px; color: ${INK}; background: ${MARCA}; padding: 26px 46px 20px; border-radius: 10px; transform: rotate(-2deg); }
</style>
<script src="assets/gsap.min.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1080" data-height="1920" data-fps="30">
  ${fotos}

  <div id="shade-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="2" style="z-index:4" data-layout-ignore><div id="shade"></div><div id="meiotom"></div></div>
  <div id="flash-clip" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="1" style="z-index:5" data-layout-ignore><div id="flash"></div></div>
  ${creditos}

  <div id="prog-clip" class="clip" data-start="0" data-duration="${FIM_VOZ}" data-track-index="5" style="z-index:9" data-layout-ignore><div id="prog-bg"></div><div id="prog"></div></div>

  <div id="topo-clip" class="clip" data-start="0" data-duration="${FIM_VOZ}" data-track-index="3" style="z-index:9">
    <div id="topo">
      <div id="etq"><div id="formato">${esc(formato)}<i></i></div>${contexto ? `<div id="contexto">${esc(contexto)}</div>` : ""}</div>
      <div id="gancho"><div class="faixas" aria-hidden="true"><span>${esc(G)}</span></div><div><span>${esc(G)}</span></div></div>
    </div>
  </div>

  <div id="marca-clip" class="clip" data-start="0" data-duration="${FIM_VOZ}" data-track-index="4" style="z-index:7">
    <div id="marca">${selo(46)}</div>
  </div>

  ${dados}

  ${legendas}

  <div id="fim" class="clip" data-start="${FIM_VOZ}" data-duration="${CTA_DUR}" data-track-index="6" style="z-index:10">
    <div id="fim-bg"></div>
    <div id="fim-in">
      <div id="fim-marca">${selo(96)}</div>
      <div id="fim-q">${esc(pergunta)}</div>
      <div id="fim-pill">Siga @toquedeprimeira</div>
    </div>
  </div>

  <audio id="voz" class="clip" src="assets/narracao.wav" data-start="0" data-duration="${r2(duracaoVoz)}" data-track-index="7" data-volume="1"></audio>
  ${musicHtml}
  ${sfxHtml}
</div>
<script>
  // cartão de dado sempre abaixo do gancho: título de 3 linhas descia sobre o cartão
  function posDado() {
    const t = document.getElementById("topo"); if (!t) return;
    const fim = t.offsetTop + t.offsetHeight;
    document.querySelectorAll(".dado").forEach((d) => { d.style.top = Math.min(900, Math.max(760, fim + 44)) + "px"; });
  }
  posDado(); if (document.fonts) document.fonts.ready.then(posDado);
  const tl = gsap.timeline({ paused: true });
  // frame 0 já é a capa completa: etiqueta + gancho no topo sobre a foto
  ${fotoTweens}
  ${flashes}
  tl.fromTo("#prog", { scaleX: 0 }, { scaleX: 1, duration: ${FIM_VOZ}, ease: "none" }, 0);
  tl.fromTo("#gancho", { scale: 1.04 }, { scale: 1, duration: 0.4, ease: "power2.out", transformOrigin: "0 0" }, 0);
  ${dadoTweens}
  ${legTweens.join("\n  ")}
  tl.fromTo("#fim-bg", { opacity: 0 }, { opacity: 1, duration: 0.2 }, ${FIM_VOZ});
  tl.fromTo("#fim-q", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.25 }, ${r2(FIM_VOZ + 0.05)});
  tl.fromTo("#fim-pill", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.6)" }, ${r2(FIM_VOZ + 0.2)});
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
</body>
</html>`;
  return { html, duration: TOTAL };
}
