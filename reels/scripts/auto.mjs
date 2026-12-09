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
import { ultimas, lerMateria, parecidos } from "./fontes.mjs";
import { escolher, escrever, revisar } from "./redacao.mjs";
import { procurar, baixarFoto } from "./commons.mjs";
import { narradoToque, legenda } from "./narrado-toque.mjs";
import { publicar } from "./postar.mjs";

const REELS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ESTADO = path.resolve(REELS, "..", "estado", "postados.json");
const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const SEM_VIDEO = args.includes("--sem-video");
const NOTA_MINIMA = Number(process.env.TOQUE_NOTA_MINIMA ?? 5);
const MAX_POR_CLUBE = Number(process.env.TOQUE_MAX_POR_CLUBE ?? 2);

// estádio de cada clube: foto ilustrativa quando não há foto livre da pessoa da notícia
const ESTADIOS = {
  flamengo: "Estádio do Maracanã", fluminense: "Estádio do Maracanã", palmeiras: "Allianz Parque", corinthians: "Neo Química Arena",
  "sao-paulo": "Estádio do Morumbi", santos: "Vila Belmiro", vasco: "Estádio São Januário", botafogo: "Estádio Nilton Santos",
  gremio: "Arena do Grêmio", internacional: "Estádio Beira-Rio", cruzeiro: "Mineirão", "atletico-mg": "Arena MRV",
  "athletico-pr": "Arena da Baixada", bahia: "Arena Fonte Nova", fortaleza: "Arena Castelão", ceara: "Arena Castelão",
  sport: "Ilha do Retiro", vitoria: "Estádio Barradão", selecao: "Estádio do Maracanã", "real-madrid": "Santiago Bernabéu",
  barcelona: "Camp Nou", psg: "Parc des Princes", bayern: "Allianz Arena", liverpool: "Anfield", arsenal: "Emirates Stadium",
  chelsea: "Stamford Bridge", "manchester-city": "Etihad Stadium", "manchester-united": "Old Trafford", juventus: "Allianz Stadium Turin",
  milan: "San Siro", inter: "San Siro",
};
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

/** Uma foto livre para cada bloco: pessoa/estádio do bloco → pessoa central → estádio do clube (ilustrativa) */
async function fotosDoRoteiro(pauta, dir) {
  await mkdir(dir, { recursive: true });
  const cache = new Map();
  const busca = async (termo) => {
    if (!termo) return [];
    if (!cache.has(termo)) cache.set(termo, await procurar(termo).catch(() => []));
    return cache.get(termo);
  };
  const usadas = new Map(); // titulo → id
  const extra = [];
  const pegar = async (candidatas, ilustrativa) => {
    const nova = candidatas.find((f) => !usadas.has(f.titulo));
    const f = nova ?? candidatas[0];
    if (!f) return null;
    if (usadas.has(f.titulo)) return usadas.get(f.titulo);
    const id = `auto-${extra.length}`;
    const arquivo = path.join(dir, `${id}.jpg`);
    await baixarFoto(f, arquivo);
    extra.push({ id, arquivo, autor: f.autor, licenca: f.licenca, ilustrativa, origem: f.pagina });
    usadas.set(f.titulo, id);
    return id;
  };
  const estadio = ESTADIOS[pauta.time] ?? "Estádio do Maracanã";
  for (const b of pauta.blocos) {
    b.imagem =
      (await pegar(await busca(b.busca), false)) ??
      (await pegar(await busca(pauta.busca_principal), false)) ??
      (await pegar(await busca(estadio), true));
    if (!b.imagem) throw new Error(`sem foto livre para "${b.busca}"`);
  }
  return extra;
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
    .filter((x) => !estado.some((p) => p.link === x.link || parecidos(p.titulo, x.titulo) >= 0.75))
    .slice(0, 45);
  console.log(`▶ ${candidatas.length} notícias candidatas (${lista.length} nas últimas horas)`);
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
    if (e.nota < NOTA_MINIMA) break;
    if (recentes.some((p) => p.chave === e.chave)) continue;
    if (e.clubes.length && e.clubes.every((c) => (noDia[c] ?? 0) >= MAX_POR_CLUBE)) {
      console.log(`  (pulada: ${e.clubes.join(", ")} já tem ${MAX_POR_CLUBE} posts hoje)`);
      continue;
    }
    try {
      const materia = await lerMateria(e.item.link);
      if ((materia.texto?.length ?? 0) < 300 && (materia.linhaFina?.length ?? 0) < 120) throw new Error("matéria sem texto legível");
      const p = await escrever(e.item, materia);
      await revisar(p, materia);
      pauta = p;
      escolha = e;
      break;
    } catch (err) {
      console.log(`  (pulada: ${e.item.titulo.slice(0, 60)} — ${String(err.message).slice(0, 100)})`);
    }
  }
  if (!pauta) return console.log("Nenhuma notícia forte o bastante agora: sem reel nesta vaga.");
  return gerarEPublicar(pauta, escolha, estado);
}

async function gerarEPublicar(pauta, escolha, estado) {
  const hoje = dataBR();
  pauta.id = `${hoje}-${slug(escolha.chave || pauta.gancho)}`;
  console.log(`\n✎ ${pauta.formato} · ${pauta.gancho}`);
  for (const b of pauta.blocos) console.log(`   - ${b.fala}${b.dado ? `  [${b.dado.tipo}]` : ""}  (foto: ${b.busca})`);
  if (SEM_VIDEO) return;

  // 4. fotos, reel, compressão
  const fotosExtra = await fotosDoRoteiro(pauta, path.join(REELS, "build", "fotos-auto", pauta.id));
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
    post,
  });
  await mkdir(path.dirname(ESTADO), { recursive: true });
  await writeFile(ESTADO, JSON.stringify(todos.filter((p) => new Date(p.quando).getTime() >= Date.now() - 30 * 86400e3), null, 2) + "\n");
}

await main();
