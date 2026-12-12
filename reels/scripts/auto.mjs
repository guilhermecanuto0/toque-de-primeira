// Reel automático do Toque de Primeira: últimas notícias dos portais → escolha → roteiro → fotos livres → reel → post.
// Uma execução = um reel. O histórico do que já foi ao ar fica em estado/postados.json (o workflow faz o commit).
// Uso:
//   node scripts/auto.mjs              escolhe, gera e publica (sem WOOPSOCIAL_API_KEY: só gera)
//   node scripts/auto.mjs --dry        escolhe, gera e não publica nem grava o histórico
//   node scripts/auto.mjs --sem-video  só escolhe e escreve o roteiro (teste rápido da IA)
//   node scripts/auto.mjs --roteiro arq.json  pula a coleta e a IA: gera (e publica) um roteiro pronto
import "./env.mjs";
import { mkdir, readFile, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { ultimas, lerMateria, parecidos, mesmoFato } from "./fontes.mjs";
import { escolher, escrever, revisar } from "./redacao.mjs";
import { fotosDaPauta } from "./fotos.mjs";
import { narradoToque, legenda } from "./narrado-toque.mjs";
import { publicar } from "./postar.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ESTADO = path.resolve(REELS, "..", "estado", "postados.json");
const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const SEM_VIDEO = args.includes("--sem-video");
const NOTA_MINIMA = Number(process.env.TOQUE_NOTA_MINIMA ?? 5);
// --urgente "<título>": plantão fora da grade, disparado pelo vigia (plantao.mjs) para um fato que vários portais dão ao mesmo tempo
const URGENTE = args.includes("--urgente") ? String(args[args.indexOf("--urgente") + 1] ?? "").trim() : "";
const MAX_POR_CLUBE = Number(process.env.TOQUE_MAX_POR_CLUBE ?? 2);

const NAO_MATERIA = /melhores momentos|veja (as )?fotos|assista|ao vivo|onde assistir|escala[çc][ãa]o prov[áa]vel|palpite|; v[íi]deo$|v[íi]deo:|gols? de .* x .*:/i;

const slug = (s) =>
  String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const dataBR = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD

async function lerEstado() {
  if (!existsSync(ESTADO)) return [];
  const todos = JSON.parse(await readFile(ESTADO, "utf8"));
  const semana = Date.now() - 7 * 86400e3;
  return todos.filter((p) => new Date(p.quando).getTime() >= semana);
}

function comprimir(video) {
  const leve = video.replace(/\.mp4$/, "-leve.mp4");
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-c:v", "libx264", "-crf", "21", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", leve]);
  if (r.status !== 0) throw new Error("falha ao comprimir o vídeo");
  return leve;
}

async function main() {
  const estado = await lerEstado();
  const iRoteiro = args.indexOf("--roteiro");
  if (iRoteiro >= 0) {
    const p = JSON.parse(await readFile(path.resolve(args[iRoteiro + 1]), "utf8"));
    const item = { veiculo: p.fontes, titulo: p.titulo, link: p.link ?? "" };
    return gerarEPublicar(p, { chave: p.chave ?? slug(p.gancho), clubes: [p.time].filter(Boolean), item }, estado);
  }
  if (!process.env.GEMINI_API_KEY) {
    // sem a chave (secret ainda não cadastrado) a vaga passa sem erro, para o agendamento não encher a caixa de falhas
    console.log("::warning::GEMINI_API_KEY não cadastrada: sem reel nesta vaga. Cadastre o secret no repositório.");
    return;
  }
  const recentes = estado.filter((p) => new Date(p.quando).getTime() >= Date.now() - 36 * 3600e3);

  // 1. últimas notícias (3 h; se vier pouco, 6 h)
  let lista = await ultimas({ horas: 3 });
  if (lista.length < 12) lista = await ultimas({ horas: 6 });
  const candidatas = lista
    .filter((x) => !NAO_MATERIA.test(x.titulo))
    .filter((x) => !URGENTE || mesmoFato(x.titulo, URGENTE) >= 2)
    .filter((x) => !estado.some((p) => p.link === x.link || parecidos(p.titulo, x.titulo) >= 0.75))
    .slice(0, 45);
  console.log(`▶ ${URGENTE ? `PLANTÃO URGENTE (${URGENTE}): ` : ""}${candidatas.length} notícias candidatas (${lista.length} nas últimas horas)`);
  if (!candidatas.length) return console.log("Nada novo nos portais agora: sem reel nesta vaga.");

  // 2. escolha do editor (IA)
  const hoje = dataBR();
  const noDia = {};
  for (const p of estado) if (p.quando.startsWith(hoje) || new Date(p.quando).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) === hoje) for (const c of p.clubes ?? []) noDia[c] = (noDia[c] ?? 0) + 1;
  const escolhas = await escolher(candidatas, recentes);
  for (const e of escolhas) console.log(`  ${e.nota} · ${e.item.veiculo} · ${e.item.titulo} (${e.motivo})`);

  // 3. roteiro da primeira escolha que passa (nota, limite por clube, matéria legível, fatos suficientes)
  let pauta, escolha;
  for (const e of escolhas) {
    if (e.nota < NOTA_MINIMA && !URGENTE) break;
    if (recentes.some((p) => p.chave === e.chave)) continue;
    if (!URGENTE && e.clubes.length && e.clubes.every((c) => (noDia[c] ?? 0) >= MAX_POR_CLUBE)) {
      console.log(`  (pulada: ${e.clubes.join(", ")} já tem ${MAX_POR_CLUBE} posts hoje)`);
      continue;
    }
    try {
      const materia = await dossie(e.item, lista);
      if ((materia.texto?.length ?? 0) < 300 && (materia.linhaFina?.length ?? 0) < 120) throw new Error("matéria sem texto legível");
      let p = await escrever(e.item, materia);
      try {
        await revisar(p, materia);
      } catch (err) {
        // segunda chance: reescreve sem o que o checador apontou (a melhor notícia não cai por um detalhe)
        console.log(`  (checagem reprovou a 1ª versão, reescrevendo: ${String(err.message).slice(0, 140)})`);
        p = await escrever(e.item, materia, String(err.message).replace(/^checagem reprovou: /, ""));
        await revisar(p, materia);
      }
      pauta = p;
      escolha = { ...e, contexto: [materia.titulo, materia.linhaFina, materia.texto?.slice(0, 1500)].filter(Boolean).join("\n") };
      break;
    } catch (err) {
      console.log(`  (pulada: ${e.item.titulo.slice(0, 60)} — ${String(err.message).slice(0, 100)})`);
    }
  }
  if (!pauta) return console.log("Nenhuma notícia forte o bastante agora: sem reel nesta vaga.");
  return gerarEPublicar(pauta, escolha, estado);
}

/**
 * Dossiê do fato: a matéria escolhida + até 2 matérias de outros portais sobre o mesmo fato. Logo depois do jogo a
 * primeira matéria costuma estar curta (o checador recusou "pênaltis" com o título dizendo "vence nos pênaltis").
 */
async function dossie(item, lista) {
  const principal = await lerMateria(item.link);
  const outras = lista
    .filter((x) => x.link !== item.link && x.veiculo !== item.veiculo && !x.sinal && mesmoFato(x.titulo, item.titulo) >= 2)
    .sort((a, b) => mesmoFato(b.titulo, item.titulo) - mesmoFato(a.titulo, item.titulo))
    .slice(0, 2);
  const textos = [];
  for (const x of outras) {
    const m = await lerMateria(x.link).catch(() => null);
    if (m?.texto?.length > 300) textos.push(`\n\n--- Mesmo fato, por ${x.veiculo}: ${m.titulo}\n${m.linhaFina ?? ""}\n${m.texto.slice(0, 2500)}`);
  }
  if (textos.length) console.log(`  dossiê: ${item.veiculo} + ${textos.length} outro(s) portal(is)`);
  return { ...principal, texto: `${principal.texto ?? ""}${textos.join("")}` };
}

async function gerarEPublicar(pauta, escolha, estado) {
  const hoje = dataBR();
  pauta.id = `${hoje}-${slug(escolha.chave || pauta.gancho)}`;
  console.log(`\n✎ ${pauta.formato} · ${pauta.gancho}`);
  for (const b of pauta.blocos) console.log(`   - ${b.fala}${b.dado ? `  [${b.dado.tipo}]` : ""}  (foto: ${b.busca})`);
  if (SEM_VIDEO) return;

  // 4. fotos, reel, compressão
  // fotos dos reels dos últimos 3 dias: a mesma imagem não volta logo (perfil com 12 reels por dia)
  const anteriores = existsSync(ESTADO) ? JSON.parse(await readFile(ESTADO, "utf8")) : [];
  const recentes = new Set(anteriores.filter((p) => Date.now() - new Date(p.quando).getTime() < 3 * 86400e3).flatMap((p) => p.fotos ?? []));
  const fotosExtra = await fotosDaPauta(pauta, path.join(REELS, "build", "fotos-auto", pauta.id), {
    contexto: escolha.contexto ?? [pauta.titulo, pauta.resumo].filter(Boolean).join("\n"),
    recentes,
  });
  const saida = path.join(REELS, "out", "auto", `${pauta.id}.mp4`);
  await mkdir(path.dirname(saida), { recursive: true });
  await narradoToque(pauta, { fotosExtra, saida });
  const leve = comprimir(saida);
  const texto = legenda(pauta);
  await writeFile(saida.replace(/\.mp4$/, "-legenda.txt"), texto);
  await writeFile(saida.replace(/\.mp4$/, "-pauta.json"), JSON.stringify({ ...pauta, fotos: fotosExtra, link: escolha.item.link }, null, 2));

  // 5. publicação e histórico
  if (DRY) return console.log(`\n(teste: não publicado) ${leve}`);
  let post = null;
  if (process.env.TOQUE_PUBLICAR === "0") return console.log(`\n(TOQUE_PUBLICAR=0: reel gerado, não publicado) ${leve}`);
  if (process.env.WOOPSOCIAL_API_KEY) post = await publicar({ video: leve, legenda: texto });
  else console.log("\n(sem WOOPSOCIAL_API_KEY: reel gerado, não publicado)");
  const todos = existsSync(ESTADO) ? JSON.parse(await readFile(ESTADO, "utf8")) : [];
  todos.push({
    quando: new Date().toISOString(),
    chave: escolha.chave,
    titulo: escolha.item.titulo,
    link: escolha.item.link,
    veiculo: escolha.item.veiculo,
    clubes: escolha.clubes,
    formato: pauta.formato,
    gancho: pauta.gancho,
    fotos: fotosExtra.map((f) => f.origem).filter(Boolean),
    post,
  });
  await mkdir(path.dirname(ESTADO), { recursive: true });
  await writeFile(ESTADO, JSON.stringify(todos.filter((p) => new Date(p.quando).getTime() >= Date.now() - 30 * 86400e3), null, 2) + "\n");
}

await main();
