// Fotos do reel automático, com três travas para nunca mostrar a pessoa errada:
//   1. identidade: cada nome do roteiro vira uma entidade do Wikidata. A IA escolhe entre os candidatos
//      lendo a matéria ("André" do Corinthians não é o André Santos nem um pintor francês). Sem certeza, nenhuma.
//   2. acervo: só entram fotos ligadas a ESSA entidade (imagem oficial P18, arquivos marcados como
//      "retrata" P180 no Commons e a categoria dela), com licença livre. Nada de busca por texto solto.
//   3. olho: o Gemini vê cada candidata e reprova mapa, documento, paisagem, foto ruim, rosto escondido.
// Sem foto aprovada da pessoa: estádio do clube (marcado como ilustrativa) e, por último, a arte da marca.
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { api as commons, paginasParaFotos, baixarFoto } from "./commons.mjs";
import { gerarJSON } from "./ia.mjs";
import { CLUBES, corDoClube } from "./clubes.mjs";

const UA = "ToqueDePrimeiraReels/1.0 (reels de futebol; Wikidata API)";
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

// estádio de cada clube quando o Wikidata não traz o mando (P115)
export const ESTADIOS = {
  flamengo: "Estádio do Maracanã", fluminense: "Estádio do Maracanã", palmeiras: "Allianz Parque", corinthians: "Neo Química Arena",
  "sao-paulo": "Estádio do Morumbi", santos: "Estádio Urbano Caldeira", vasco: "Estádio São Januário", botafogo: "Estádio Nilton Santos",
  gremio: "Arena do Grêmio", internacional: "Estádio Beira-Rio", cruzeiro: "Mineirão", "atletico-mg": "Arena MRV",
  "athletico-pr": "Arena da Baixada", bahia: "Arena Fonte Nova", fortaleza: "Arena Castelão", ceara: "Arena Castelão",
  sport: "Ilha do Retiro", vitoria: "Estádio Barradão", selecao: "Estádio do Maracanã", "real-madrid": "Santiago Bernabéu",
  barcelona: "Camp Nou", psg: "Parc des Princes", bayern: "Allianz Arena", liverpool: "Anfield", arsenal: "Emirates Stadium",
  chelsea: "Stamford Bridge", "manchester-city": "Etihad Stadium", "manchester-united": "Old Trafford", juventus: "Allianz Stadium",
  milan: "San Siro", inter: "San Siro",
};
const SELECAO = "Q83459"; // seleção brasileira de futebol

// ---------- Wikidata ----------
let ultima = 0;
async function wd(params) {
  const url = "https://www.wikidata.org/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", ...params });
  for (let t = 1; ; t++) {
    const gap = 750 - (Date.now() - ultima); // a Wikidata corta quem pede rápido demais
    if (gap > 0) await espera(gap);
    ultima = Date.now();
    let pausa = t * 4000;
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
      const txt = await r.text();
      if (r.status === 429) pausa = Math.max(pausa, Number(r.headers.get("retry-after") || 0) * 1000);
      if (r.ok && txt.startsWith("{")) {
        const j = JSON.parse(txt);
        if (!j.error) return j;
        if (j.error.code !== "maxlag") throw new Error(`Wikidata: ${j.error.info}`);
      }
    } catch (e) {
      if (t >= 4) throw e;
    }
    if (t >= 5) throw new Error("Wikidata sem resposta");
    await espera(Math.min(pausa, 20000));
  }
}

const buscarIds = async (q, n = 5) => ((await wd({ action: "query", list: "search", srsearch: q, srlimit: String(n) })).query?.search ?? []).map((s) => s.title);

const valores = (claims, prop) => (claims?.[prop] ?? []).map((c) => c.mainsnak?.datavalue?.value).filter(Boolean);
async function entidades(ids) {
  if (!ids.length) return [];
  const j = await wd({ action: "wbgetentities", ids: ids.join("|"), props: "labels|descriptions|claims", languages: "pt|pt-br|en" });
  return ids
    .map((id) => j.entities?.[id])
    .filter((e) => e && !e.missing)
    .map((e) => ({
      id: e.id,
      nome: e.labels?.pt?.value ?? e.labels?.["pt-br"]?.value ?? e.labels?.en?.value ?? e.id,
      desc: e.descriptions?.pt?.value ?? e.descriptions?.["pt-br"]?.value ?? e.descriptions?.en?.value ?? "",
      p18: valores(e.claims, "P18"),
      categoria: valores(e.claims, "P373")[0] ?? null,
      mando: valores(e.claims, "P115").map((v) => v.id),
      humano: valores(e.claims, "P31").some((v) => v.id === "Q5"),
      nasc: Number(String(valores(e.claims, "P569")[0]?.time ?? "").slice(1, 5)) || null,
    }));
}

const cacheClube = new Map();
async function clubeQ(slug) {
  if (!slug) return null;
  if (slug === "selecao") return SELECAO;
  if (!cacheClube.has(slug)) {
    const nome = CLUBES[slug]?.nome ?? slug.replace(/-/g, " ");
    const ids = await buscarIds(`${nome} haswbstatement:P31=Q476028`, 1).catch(() => []);
    cacheClube.set(slug, ids[0] ?? null);
  }
  return cacheClube.get(slug);
}

/** Candidatos para um nome: quem passou pelo clube, pessoas com esse nome e o que mais a busca trouxer (estádios) */
async function candidatos(nome, clube) {
  const ids = new Set();
  if (clube) for (const id of await buscarIds(`${nome} haswbstatement:P54=${clube}`, 6).catch(() => [])) ids.add(id);
  for (const id of await buscarIds(`${nome} haswbstatement:P106=Q937857|P106=Q628099`, 4).catch(() => [])) ids.add(id); // jogador | técnico
  const porNome = await wd({ action: "wbsearchentities", search: nome, language: "pt", uselang: "pt", type: "item", limit: "6" }).catch(() => ({}));
  for (const r of porNome.search ?? []) ids.add(r.id);
  return entidades([...ids].slice(0, 14));
}

// ---------- Commons: fotos ligadas à entidade ----------
const IIPROP = { prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "1600" };
async function fotosDaEntidade(e, max = 4) {
  const lotes = [];
  if (e.p18.length) lotes.push(commons({ action: "query", titles: e.p18.slice(0, 5).map((t) => `File:${t}`).join("|"), ...IIPROP }));
  lotes.push(commons({ action: "query", generator: "search", gsrnamespace: "6", gsrsearch: `haswbstatement:P180=${e.id} filetype:bitmap`, gsrlimit: "30", ...IIPROP }));
  if (e.categoria) lotes.push(commons({ action: "query", generator: "categorymembers", gcmtitle: `Category:${e.categoria}`, gcmtype: "file", gcmlimit: "40", ...IIPROP }));
  const vistos = new Set();
  const todas = [];
  for (const [k, r] of (await Promise.allSettled(lotes)).entries()) {
    if (r.status !== "fulfilled") continue;
    for (const f of paginasParaFotos(r.value)) {
      if (vistos.has(f.titulo)) continue;
      vistos.add(f.titulo);
      todas.push({ ...f, oficial: k === 0 && e.p18.length > 0, entidade: e });
    }
  }
  // recente primeiro (jogador com o clube de agora); a imagem oficial ganha um empurrão; resolução desempata
  const anoAtual = new Date().getFullYear();
  const nota = (f) => (f.ano ? Math.max(0, 12 - (anoAtual - f.ano)) : 3) + (f.oficial ? 4 : 0) + Math.min(f.altura, 3000) / 1500;
  return todas.sort((a, b) => nota(b) - nota(a)).slice(0, max);
}

// ---------- IA: quem é quem, e o que a foto mostra ----------
async function identificar(pauta, contexto, mapa) {
  const lista = [...mapa.entries()]
    .map(([nome, cs]) => `NOME "${nome}":\n` + (cs.length ? cs.map((c) => `  - ${c.id}: ${c.nome} — ${c.desc}${c.nasc ? ` (nasc. ${c.nasc})` : ""}`).join("\n") : "  (sem candidatos)"))
    .join("\n");
  const r = await gerarJSON({
    sistema:
      "Você confere identidades para um perfil de notícias de futebol. Para cada NOME citado no roteiro, escolha o item do Wikidata que é EXATAMENTE a pessoa ou o lugar da notícia. " +
      "Use a matéria: clube, função (jogador, técnico, dirigente, árbitro, juiz), posição, idade, nacionalidade. Homônimo é erro grave: na dúvida, null. " +
      'Responda JSON: {"escolhas": {"<NOME>": "<Qid ou null>"}}',
    pedido: `NOTÍCIA: ${pauta.titulo}\nCLUBE CENTRAL: ${pauta.contexto ?? pauta.time ?? "-"}\n\nTRECHOS:\n${contexto}\n\nCANDIDATOS:\n${lista}`,
    temperatura: 0.1,
  });
  return r?.escolhas ?? {};
}

const miniatura = async (f) => {
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f.titulo)}?width=512`;
  const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`miniatura ${r.status}`);
  return (await sharp(Buffer.from(await r.arrayBuffer())).resize(512, 512, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer()).toString("base64");
};

/** O Gemini olha as candidatas; devolve só as aprovadas, com nota de 0 a 10 */
async function olhar(cands) {
  if (!cands.length) return [];
  const partes = [];
  const ok = [];
  for (const f of cands) {
    try {
      const tipo = f.entidade.humano ? "PESSOA" : "LUGAR";
      partes.push({ text: `IMAGEM ${ok.length} [alvo ${tipo}]: deveria mostrar ${f.entidade.nome} (${f.entidade.desc || "-"}). Arquivo: ${f.titulo}` });
      partes.push({ inlineData: { mimeType: "image/jpeg", data: await miniatura(f) } });
      ok.push(f);
    } catch {
      partes.pop();
    }
  }
  if (!ok.length) return [];
  const r = await gerarJSON({
    sistema:
      "Você é editor de fotografia de um perfil de notícias de futebol no Instagram (vídeo vertical, a foto ocupa a tela toda). " +
      "Avalie cada IMAGEM. Reprove sempre: mapa, gráfico, documento, captura de tela, desenho, logotipo, camisa/objeto de museu, foto tremida/escura/minúscula, marca d'água, " +
      "e imagem que claramente não combine com o alvo (ex.: alvo é jogador adulto e a foto mostra criança; alvo é estádio e a foto mostra uma igreja). " +
      "Alvo PESSOA: reprove também grupo em que ninguém se destaca e pessoa de costas ou com o rosto escondido. " +
      "Alvo LUGAR (estádio): APROVE vista do estádio por fora ou por dentro, jogo acontecendo, arquibancada cheia ou torcida, mesmo com cabeças de torcedores em primeiro plano; " +
      "reprove só se o estádio não aparecer. " +
      "Não tente reconhecer rostos: julgue só se a imagem é compatível com o alvo e boa para o vídeo. " +
      'Responda JSON: {"avaliacoes": [{"i": 0, "aprovada": true, "nota": 0-10, "motivo": "curto"}]}',
    pedido: [{ role: "user", parts: partes }],
    temperatura: 0.1,
  });
  const av = new Map((r?.avaliacoes ?? []).map((a) => [Number(a.i), a]));
  return ok
    .map((f, i) => ({ ...f, olho: av.get(i) }))
    .filter((f) => f.olho?.aprovada && Number(f.olho.nota) >= 6)
    .sort((a, b) => b.olho.nota - a.olho.nota);
}

// ---------- arte da marca: último recurso, melhor que foto errada ----------
const SIMBOLO = (await import("fs")).readFileSync(new URL("../../marca/oficial/svg/simbolo.svg", import.meta.url)).toString("base64");
async function arteDaMarca(pauta, arquivo) {
  const cor = corDoClube?.(pauta.time) ?? "#FFD400";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="2400" viewBox="0 0 1600 2400">
  <defs>
    <pattern id="m" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="4.2" fill="#E9E3D3" fill-opacity=".07"/></pattern>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A241B"/><stop offset="1" stop-color="#120F0B"/></linearGradient>
  </defs>
  <rect width="1600" height="2400" fill="url(#g)"/>
  <rect width="1600" height="2400" fill="url(#m)"/>
  <g transform="rotate(-12 800 1200)" opacity=".9">
    <rect x="-400" y="1180" width="2400" height="150" fill="${cor}" fill-opacity=".85"/>
    <rect x="-400" y="1370" width="2400" height="28" fill="#FFD400"/>
  </g>
  <g transform="translate(420 380) rotate(-8 380 506)" opacity=".2">
    <image width="760" height="1013" href="data:image/svg+xml;base64,${SIMBOLO}"/>
  </g>
</svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toFile(arquivo);
}

/**
 * Uma imagem para cada bloco do roteiro. Preenche b.imagem e devolve a lista para o narradoToque.
 * contexto: trechos da matéria (título, linha fina, começo do texto) para a IA desfazer homônimos.
 */
export async function fotosDaPauta(pauta, dir, { contexto = "" } = {}) {
  await mkdir(dir, { recursive: true });
  const log = (...a) => console.log("  [fotos]", ...a);
  const clube = await clubeQ(pauta.time).catch(() => null);

  // 1. identidade
  const nomes = [...new Set([pauta.busca_principal, ...pauta.blocos.map((b) => b.busca)].map((n) => String(n ?? "").trim()).filter(Boolean))];
  const mapa = new Map();
  for (const n of nomes) mapa.set(n, await candidatos(n, clube).catch(() => []));
  const falas = pauta.blocos.map((b, i) => `${i + 1}. ${b.fala}`).join("\n");
  const escolhas = await identificar(pauta, `${contexto}\n${falas}`.slice(0, 4000), mapa).catch((e) => (log("identificação falhou:", e.message), {}));
  const entDe = new Map();
  const escolhaDe = new Map(Object.entries(escolhas).map(([k, v]) => [norm(k), v]));
  for (const [n, cs] of mapa) {
    const e = cs.find((c) => c.id === escolhaDe.get(norm(n)));
    entDe.set(n, e ?? null);
    log(`${n} (${cs.length} candidatos) → ${e ? `${e.id} ${e.nome} (${e.desc})` : "ninguém com certeza"}`);
  }

  // 2. acervo: pessoas/lugares confirmados + estádio do clube (ilustrativa)
  const porEnt = new Map();
  for (const e of new Set([...entDe.values()].filter(Boolean))) porEnt.set(e.id, await fotosDaEntidade(e).catch(() => []));
  // estádio: a lista curada vem antes do Wikidata (lá o Galo ainda aparece no Mineirão, e não na Arena MRV)
  let estadio = null;
  if (ESTADIOS[pauta.time]) {
    const ids = await buscarIds(ESTADIOS[pauta.time], 4).catch(() => []);
    estadio = (await entidades(ids).catch(() => [])).find((e) => /est[áa]dio|stadium|arena|campo de futebol/i.test(e.desc)) ?? null;
  }
  if (!estadio && clube) {
    const mandoId = (await entidades([clube]).catch(() => []))[0]?.mando?.[0];
    if (mandoId) estadio = (await entidades([mandoId]).catch(() => []))[0] ?? null;
  }
  const fotosEstadio = estadio ? await fotosDaEntidade(estadio, 6).catch(() => []) : [];

  // 3. olho
  const todas = [...[...porEnt.values()].flat(), ...fotosEstadio];
  const aprovadas = await olhar(todas).catch((e) => (log("checagem visual falhou:", e.message), []));
  for (const f of todas) {
    const a = aprovadas.find((x) => x.titulo === f.titulo);
    log(`${a ? "✔" : "✖"} ${f.entidade.nome}: ${f.titulo.slice(0, 70)}${a ? ` (nota ${a.olho.nota})` : ""}`);
  }
  const boas = (id) => aprovadas.filter((f) => f.entidade.id === id);

  // 4. uma imagem por bloco: pessoa do bloco → pessoa central → estádio (ilustrativa) → arte da marca
  const extra = [];
  const usadas = new Map();
  const pegar = async (lista, ilustrativa) => {
    if (!lista.length) return null;
    const f = lista.find((x) => !usadas.has(x.titulo)) ?? lista[0];
    if (usadas.has(f.titulo)) return usadas.get(f.titulo);
    const id = `auto-${extra.length}`;
    const arquivo = path.join(dir, `${id}.jpg`);
    await baixarFoto(f, arquivo);
    extra.push({ id, arquivo, autor: f.autor, licenca: f.licenca, ilustrativa, origem: f.pagina });
    usadas.set(f.titulo, id);
    return id;
  };
  let arte = null;
  const principal = entDe.get(String(pauta.busca_principal ?? "").trim());
  for (const b of pauta.blocos) {
    const e = entDe.get(String(b.busca ?? "").trim());
    b.imagem =
      (e && (await pegar(boas(e.id), false))) ??
      (principal && (await pegar(boas(principal.id), false))) ??
      (estadio && (await pegar(boas(estadio.id), true)));
    if (!b.imagem) {
      if (!arte) {
        arte = "auto-arte";
        const arquivo = path.join(dir, `${arte}.jpg`);
        await arteDaMarca(pauta, arquivo);
        extra.push({ id: arte, arquivo, credito: "Arte: Toque de Primeira" });
      }
      b.imagem = arte;
    }
  }
  log(`imagens: ${pauta.blocos.map((b) => b.imagem).join(", ")}`);
  return extra;
}

// teste: node scripts/fotos.mjs pauta.json
if (process.argv[1]?.endsWith("fotos.mjs")) {
  const { readFile } = await import("fs/promises");
  const p = JSON.parse(await readFile(process.argv[2], "utf8"));
  const out = path.resolve(process.argv[3] ?? "build/teste-fotos");
  const fotos = await fotosDaPauta(p, out, { contexto: p.titulo });
  await writeFile(path.join(out, "fotos.json"), JSON.stringify({ blocos: p.blocos.map((b) => [b.busca, b.imagem]), fotos }, null, 2));
  console.log(out);
}
