// Reel NARRADO do Toque de Primeira (@toquedeprimeira): futebol nacional, notícia + curiosidade.
// Roteiro escrito e checado à mão em pautas/toque.json; fotos com licença livre em fotos/acervo.json.
// Mesma máquina do moqueca/vargem (edge-tts com tempo por palavra + HyperFrames), com a composição própria
// (composicao-toque.mjs). Roda local, sem Supabase e sem IA.
// Uso:
//   node scripts/narrado-toque.mjs <id-da-pauta|todas> [--no-render]
import { cp, mkdir, readFile, rm, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import sharp from "sharp";
import { narrar } from "./voz.mjs";
import { buildToque } from "./composicao-toque.mjs";
import { coresDoReel, corDoClube } from "./clubes.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATE = path.join(REELS, "assets"); // gsap, efeitos (sfx) e trilha
// Voz masculina, mais rápida e mais "transmissão" que a do Correio (Antonio +8%); o edge-tts só tem 3 vozes do Brasil.
const VOZ = process.env.TOQUE_VOZ || "pt-BR-AntonioNeural";
const VELOCIDADE = process.env.TOQUE_VOZ_VELOCIDADE || "+12%";
const TOM = process.env.TOQUE_VOZ_TOM || "+0Hz";

/**
 * Três recortes verticais 1080×1920 da mesma foto: ponto de interesse, outra região e detalhe.
 * Com `foco` (rosto: centro x/y e altura, de 0 a 1), o rosto fica a 60% da altura: nunca atrás do título
 * nem do cartão de número. Foto pequena não é esticada além de 1,8×: vira um cartão sobre ela mesma desfocada.
 */
export async function recortes(entrada, base, foco) {
  const src = await sharp(entrada).rotate().toBuffer();
  const { width: w, height: h } = await sharp(src).metadata();
  const saidas = [`${base}-a.jpg`, `${base}-b.jpg`, `${base}-c.jpg`];
  const jpg = (s) => s.jpeg({ quality: 86 });
  const cobre = Math.max(1080 / w, 1920 / h);
  if (foco || cobre > 1.8) {
    const fundo = await sharp(src).resize(1080, 1920, { fit: "cover" }).blur(40).modulate({ brightness: 0.45 }).toBuffer();
    const fx = Number(foco?.x ?? 0.5);
    const fy = Number(foco?.y ?? 0.45);
    // rosto no máximo ~30% da altura da tela: close fechado não vira só um olho e meio nariz
    const limiteRosto = foco?.h > 0 ? (0.3 * 1920) / (Number(foco.h) * h) : Infinity;
    const s0 = Math.min(cobre, 1.8, limiteRosto);
    // zoom e altura do rosto na tela: abaixo do título (até 36%) e do cartão de número (até ~53%), acima da legenda (~70%)
    const variantes = [[1, 0.6], [1.15, 0.59], [1.3, 0.61]];
    for (const [k, [z, alvo]] of variantes.entries()) {
      const esc = Math.min(s0 * z, 2.2, limiteRosto * 1.2);
      const W = Math.round(w * esc);
      const H = Math.round(h * esc);
      const prende = (v, lo, hi) => Math.round(Math.min(hi, Math.max(lo, v)));
      const left = W >= 1080 ? prende(540 - fx * W, 1080 - W, 0) : Math.round((1080 - W) / 2);
      const top = prende(alvo * 1920 - fy * H, Math.min(0, 1920 - H), Math.max(0, 1920 - H) + 420);
      const x0 = Math.max(0, -left), y0 = Math.max(0, -top);
      const vis = { left: x0, top: y0, width: Math.min(W, 1080 - left) - x0, height: Math.min(H, 1920 - top) - y0 };
      let frente = await sharp(src).resize(W, H, { fit: "fill" }).extract(vis).png().toBuffer();
      // borda do cartão que fica dentro da tela some num degradê (sem linha dura sobre o fundo desfocado)
      if (top > 0 || top + H < 1920) {
        const f = Math.min(0.3, 160 / vis.height);
        const stops = [
          [0, top > 0 ? 0 : 1], [f, 1], [1 - f, 1], [1, top + H < 1920 ? 0 : 1],
        ].map(([o, a]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`).join("");
        const mascara = `<svg xmlns="http://www.w3.org/2000/svg" width="${vis.width}" height="${vis.height}"><defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs><rect width="100%" height="100%" fill="url(#v)"/></svg>`;
        frente = await sharp(frente).ensureAlpha().composite([{ input: Buffer.from(mascara), blend: "dest-in" }]).png().toBuffer();
      }
      await jpg(sharp(fundo).composite([{ input: frente, left: Math.max(0, left), top: Math.max(0, top) }])).toFile(saidas[k]);
    }
    return saidas;
  }
  await jpg(sharp(src).resize(1080, 1920, { fit: "cover", position: sharp.strategy.attention })).toFile(saidas[0]);
  const largura = Math.max(1080, Math.round((w * 1920) / h));
  const alta = await sharp(src).resize(largura, 1920, { fit: "fill" }).toBuffer();
  const sobra = largura - 1080;
  const x = sobra < 120 ? Math.round(sobra / 2) : Math.round(sobra * 0.15);
  await jpg(sharp(alta).extract({ left: x, top: 0, width: 1080, height: 1920 })).toFile(saidas[1]);
  const grande = await sharp(src).resize(1512, 2688, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
  await jpg(sharp(grande).extract({ left: 216, top: 300, width: 1080, height: 1920 })).toFile(saidas[2]);
  return saidas;
}

function trilha(build, total) {
  const loop = path.join(TEMPLATE, "music", "plantao.wav");
  if (!existsSync(loop)) return false;
  const r = spawnSync("ffmpeg", [
    "-v", "error", "-y", "-stream_loop", "-1", "-i", loop, "-t", String(total),
    "-af", `afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, total - 2.5)}:d=2.5`,
    path.join(build, "assets", "music.wav"),
  ]);
  return r.status === 0;
}

const licenca = (l) => l.replace(/^Public domain$/i, "domínio público");
const creditoDe = (f) => f.credito ?? `${f.ilustrativa ? "Imagem ilustrativa · " : ""}Foto: ${f.autor} (${licenca(f.licenca)}) via Wikimedia Commons`;

/** Confere o vídeo: 1080×1920, 12–90 s, com áudio */
function conferir(out) {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration,size", "-of", "json", out], { encoding: "utf8" });
  const j = JSON.parse(r.stdout);
  const v = j.streams.find((s) => s.codec_type === "video");
  const a = j.streams.find((s) => s.codec_type === "audio");
  const d = Number(j.format.duration);
  const erros = [];
  if (!v || v.width !== 1080 || v.height !== 1920) erros.push("tamanho diferente de 1080×1920");
  if (!a) erros.push("sem áudio");
  if (d < 12 || d > 90) erros.push(`duração ${d.toFixed(1)} s fora de 12–90 s`);
  if (erros.length) throw new Error(`Vídeo reprovado: ${erros.join(", ")}`);
  return { duracao: +d.toFixed(1), mb: +(Number(j.format.size) / 1e6).toFixed(1) };
}

/**
 * Gera o reel de uma pauta. `fotosExtra`: fotos baixadas na hora (reel automático), no mesmo formato do acervo,
 * com `arquivo` absoluto. `saida`: caminho do mp4 (padrão out/<id>.mp4).
 */
export async function narradoToque(pauta, { render = true, fotosExtra = [], saida = null } = {}) {
  console.log(`▶ ${pauta.formato}: ${pauta.titulo}`);
  const fotos = new Map([...JSON.parse(await readFile(path.join(REELS, "fotos", "acervo.json"), "utf8")), ...fotosExtra].map((f) => [f.id, f]));
  const build = path.join(REELS, "build", pauta.id);
  await rm(build, { recursive: true, force: true });
  await mkdir(path.join(build, "assets", "fonts"), { recursive: true });
  await cp(path.join(TEMPLATE, "gsap.min.js"), path.join(build, "assets", "gsap.min.js"));
  await cp(path.join(TEMPLATE, "sfx"), path.join(build, "assets", "sfx"), { recursive: true });
  await cp(path.join(REELS, "fonts"), path.join(build, "assets", "fonts"), { recursive: true });

  const arquivos = new Map();
  for (const b of pauta.blocos) {
    if (arquivos.has(b.imagem)) continue;
    const f = fotos.get(b.imagem);
    if (!f) throw new Error(`Imagem "${b.imagem}" não está em fotos/acervo.json`);
    const feitos = await recortes(path.resolve(REELS, f.arquivo), path.join(build, "assets", `img${arquivos.size}`), f.foco);
    arquivos.set(b.imagem, feitos.map((x) => `assets/${path.basename(x)}`));
  }

  console.log("  narração…");
  const voz = await narrar(pauta.blocos.map((b) => b.fala), path.join(build, "assets"), VOZ, pauta.velocidade || VELOCIDADE, TOM);
  const blocos = pauta.blocos.map((b, i) => ({
    ...voz.blocos[i],
    imagens: arquivos.get(b.imagem),
    credito: creditoDe(fotos.get(b.imagem)),
    // placar: cada time com a própria cor (casaId/foraId em clubes.mjs)
    dado: b.dado?.tipo === "placar" ? { ...b.dado, corCasa: corDoClube(b.dado.casaId), corFora: corDoClube(b.dado.foraId) } : (b.dado ?? null),
    borrar: !!b.borrar,
  }));
  const base = { formato: pauta.formato, gancho: pauta.gancho, contexto: pauta.contexto, blocos, pergunta: pauta.pergunta, fontes: pauta.fontes, duracaoVoz: voz.duracao, cores: coresDoReel(pauta.time) };
  const { duration } = buildToque(base);
  const music = trilha(build, duration);
  await rm(path.join(build, "assets", "voz"), { recursive: true, force: true });
  const { html } = buildToque({ ...base, music });
  await writeFile(path.join(build, "index.html"), html);
  console.log(`  composição: ${build} (${duration}s)`);
  if (!render) return { build };

  const out = saida ?? path.join(REELS, "out", `${pauta.id}.mp4`);
  await mkdir(path.dirname(out), { recursive: true });
  const bin = path.join(REELS, "node_modules", ".bin", "hyperframes");
  const res = spawnSync(bin, ["render", build, "-o", out, "--quality", "delivery", "--quiet"], { stdio: "inherit" });
  if (res.status !== 0 || !existsSync(out)) throw new Error("Falha ao renderizar o reel");
  const ok = conferir(out);
  console.log(`✔ ${out} (${ok.duracao} s, ${ok.mb} MB)`);
  return { out, build };
}

/** Legenda do post: gancho na 1ª linha (busca do Instagram), resumo, pergunta, envio, seguir, fontes, hashtags */
export function legenda(p) {
  return [
    `${{ "PLANTÃO": "🚨", QUIZ: "🧠", "HISTÓRIA": "📜", MERCADO: "🔁" }[p.formato] ?? "📊"} ${p.titulo}`,
    "",
    p.formato === "QUIZ" ? "Três pistas, uma resposta. Sem olhar os comentários!" : p.resumo || p.blocos[0].fala,
    "",
    `${p.pergunta} 👇`,
    "📲 Manda pra quem respira futebol.",
    "⚡ Siga @toquedeprimeira: o futebol do dia, de primeira.",
    "",
    [p.fontes ? `Fontes: ${p.fontes}.` : "", "Fotos: Wikimedia Commons, créditos no vídeo."].filter(Boolean).join(" "),
    "",
    p.hashtags.map((h) => `#${h}`).join(" "),
  ].join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [id] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
  const opts = { render: !process.argv.includes("--no-render") };
  const lista = JSON.parse(await readFile(path.join(REELS, "pautas", "toque.json"), "utf8"));
  const alvo = id === "todas" ? lista : lista.filter((p) => p.id === id);
  if (!alvo.length) {
    console.error("Uso: node scripts/narrado-toque.mjs <id-da-pauta|todas> [--no-render]");
    process.exit(1);
  }
  for (const p of alvo) {
    await narradoToque(p, opts);
    await writeFile(path.join(REELS, "out", `${p.id}-legenda.txt`), legenda(p)).catch(async () => {
      await mkdir(path.join(REELS, "out"), { recursive: true });
      await writeFile(path.join(REELS, "out", `${p.id}-legenda.txt`), legenda(p));
    });
  }
}
