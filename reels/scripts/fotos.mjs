// Fotos do reel automático. Travas para nunca mostrar a pessoa (ou o clube) errado:
//   1. identidade: cada nome do roteiro vira uma entidade do Wikidata. A IA escolhe entre os candidatos
//      lendo a matéria ("André" do Corinthians não é o André Santos nem um pintor francês). Sem certeza, nenhuma.
//   2. acervo em camadas, só com licença livre: fotos ligadas a ESSA entidade (P18, "retrata" P180, categoria),
//      depois jogos recentes do clube da notícia, depois o estádio. Foto de clube rival cai pelos metadados.
//   3. olho: o Gemini vê cada candidata, reprova o que não serve e dá nota de 0 a 10 para cada trecho da fala
//      (pessoa citada, assunto e tom: nada de festa em notícia de dívida). Também marca onde está o rosto.
//   4. distribuição: cada trecho recebe a foto que mais combina, cada foto em no máximo 2 trechos, a capa com o
//      protagonista, e fotos usadas nos últimos dias perdem pontos. Sem nada bom: arte da marca.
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
    const gap = 1100 - (Date.now() - ultima); // a Wikidata corta quem pede rápido demais
    if (gap > 0) await espera(gap);
    ultima = Date.now();
    let pausa = t * 5000;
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
      if (t >= 5) throw e;
    }
    if (t >= 5) throw new Error(`Wikidata sem resposta (${params.action} ${params.srsearch ?? params.search ?? params.ids ?? ""})`);
    await espera(Math.min(pausa, 60000)); // o Retry-After observado vai de 6 a ~50 s
  }
}
const log = (...a) => console.log("  [fotos]", ...a);
const falhou = (oque) => (e) => (log(`${oque} falhou: ${e.message}`), []);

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
    const ids = await buscarIds(`${nome} haswbstatement:P31=Q476028`, 1).catch(falhou(`clube ${nome}`));
    cacheClube.set(slug, ids[0] ?? null);
  }
  return cacheClube.get(slug);
}

/** Candidatos para um nome: quem passou pelo clube, pessoas com esse nome e o que mais a busca trouxer (estádio, competição, entidade) */
async function candidatos(nome, clube) {
  const ids = new Set();
  if (clube) for (const id of await buscarIds(`${nome} haswbstatement:P54=${clube}`, 6).catch(falhou(`busca ${nome} no clube`))) ids.add(id);
  for (const id of await buscarIds(`${nome} haswbstatement:P106=Q937857|P106=Q628099`, 4).catch(falhou(`busca ${nome}`))) ids.add(id); // jogador | técnico
  const porNome = await wd({ action: "wbsearchentities", search: nome, language: "pt", uselang: "pt", type: "item", limit: "6" }).catch(falhou(`nome ${nome}`));
  for (const r of porNome.search ?? []) ids.add(r.id);
  return entidades([...ids].slice(0, 14));
}

// ---------- clube da notícia: nomes para achar foto de clube rival ----------
const NOMES_CLUBE = {
  flamengo: "flamengo|rubro-negr", palmeiras: "palmeiras|palestra italia", corinthians: "corinthians|timao", "sao-paulo": "sao paulo f|sao paulo fc|spfc|tricolor paulista",
  santos: "santos f|santos fc|santos futebol", vasco: "vasco", botafogo: "botafogo", fluminense: "fluminense", gremio: "gremio", internacional: "s\\.?c\\.? internacional|sport club internacional|inter de porto alegre|colorado",
  cruzeiro: "cruzeiro", "atletico-mg": "atletico mineiro|atletico-mg|clube atletico mineiro", "athletico-pr": "athletico", bahia: "e\\.?c\\.? bahia|esporte clube bahia",
  fortaleza: "fortaleza e\\.?c|fortaleza esporte", ceara: "ceara s", sport: "sport club do recife|sport recife", vitoria: "e\\.?c\\.? vitoria|esporte clube vitoria",
  bragantino: "bragantino", coritiba: "coritiba", goias: "goias e", juventude: "juventude", chapecoense: "chapecoense", "america-mg": "america mineiro|america-mg",
  mirassol: "mirassol", cuiaba: "cuiaba e", remo: "clube do remo", paysandu: "paysandu",
  selecao: "brazil national|selecao brasileira|brazil v |brazil vs|brasil x |brasil vs|brazil national football team",
  "real-madrid": "real madrid", barcelona: "fc barcelona|barca", psg: "paris saint|psg", bayern: "bayern", liverpool: "liverpool f", arsenal: "arsenal",
  chelsea: "chelsea", "manchester-city": "manchester city", "manchester-united": "manchester united", juventus: "juventus", milan: "a\\.?c\\.? milan",
  inter: "internazionale|inter milan|inter de milao", "al-hilal": "al-hilal|al hilal", "al-nassr": "al-nassr|al nassr", "inter-miami": "inter miami",
  argentina: "argentina national|seleccion argentina", uruguai: "uruguay national|seleccion uruguaya",
};
const reClube = (slug) => new RegExp(`\\b(${NOMES_CLUBE[slug] ?? norm(CLUBES[slug]?.nome ?? slug)})`, "i");
/** Clube que aparece nos metadados da foto e não é o da notícia (torcida do Botafogo em notícia do Flamengo) */
function outroClube(f, slug) {
  if (!slug) return null;
  const txt = norm(`${f.titulo} ${f.descricao} ${(f.categorias ?? []).join(" ")}`);
  // o clube da notícia vale com o nome simples ("Santos x Remo"); os outros só com o nome inequívoco
  const simples = new RegExp(`\\b${norm(CLUBES[slug]?.nome ?? slug).replace(/-/g, ".")}\\b`, "i");
  if (simples.test(txt) || reClube(slug).test(txt)) return null;
  return Object.keys(NOMES_CLUBE).find((k) => k !== slug && reClube(k).test(txt)) ?? null;
}

// ---------- Commons: fotos ligadas à entidade ----------
const IIPROP = { prop: "imageinfo|categories", iiprop: "url|size|mime|extmetadata", iiurlwidth: "1920", clshow: "!hidden", cllimit: "max" };
const anoAtual = new Date().getFullYear();
const notaBase = (f) => (f.ano ? Math.max(0, 12 - (anoAtual - f.ano)) : 2) + (f.oficial ? 4 : 0) + Math.min(f.altura, 3000) / 1500;
function juntar(lotes, extra) {
  const vistos = new Set();
  const todas = [];
  for (const [k, j] of lotes.entries())
    for (const f of paginasParaFotos(j)) {
      if (vistos.has(f.titulo)) continue;
      vistos.add(f.titulo);
      todas.push({ ...f, ...extra(k) });
    }
  return todas;
}
async function fotosDaEntidade(e, max = 6) {
  const lotes = [];
  // em fila (a API do Commons dá 429 em rajada), e uma consulta que falha não apaga as outras
  if (e.p18.length) lotes.push(await commons({ action: "query", titles: e.p18.slice(0, 5).map((t) => `File:${t}`).join("|"), ...IIPROP }).catch(falhou(`P18 de ${e.nome}`)));
  else lotes.push({});
  lotes.push(await commons({ action: "query", generator: "search", gsrnamespace: "6", gsrsearch: `haswbstatement:P180=${e.id} filetype:bitmap`, gsrlimit: "30", ...IIPROP }).catch(falhou(`"retrata" ${e.nome}`)));
  if (e.categoria) lotes.push(await commons({ action: "query", generator: "categorymembers", gcmtitle: `Category:${e.categoria}`, gcmtype: "file", gcmlimit: "40", gcmsort: "timestamp", gcmdir: "desc", ...IIPROP }).catch(falhou(`categoria ${e.categoria}`)));
  const todas = juntar(lotes, (k) => ({ oficial: k === 0 && e.p18.length > 0, entidade: e }));
  return todas.sort((a, b) => notaBase(b) - notaBase(a)).slice(0, max);
}

/** Fotos recentes do CLUBE da notícia: jogos dos últimos anos (categorias "Matches of …") e arquivos marcados "retrata" o clube */
const FORA = /amputad|amputee|paralimp|paralymp|cegos|blind|women|feminin|femenin|\bsub-?\d|\bu-?\d{2}\b|under-\d|youth|junior|futsal|beach|e-?sports|basquete|basketball|volei|volleyball|rowing/i;
async function subcats(t) {
  const j = await commons({ action: "query", list: "categorymembers", cmtitle: t, cmtype: "subcat", cmlimit: "50", cmsort: "timestamp", cmdir: "desc" }).catch(falhou(`subcategorias de ${t}`));
  return (j.query?.categorymembers ?? []).map((c) => c.title).filter((x) => !FORA.test(x));
}
const anoTitulo = (t) => Number(String(t).match(/\b(19|20)\d{2}\b/)?.[0] ?? 0);
async function fotosDoClube(ent, max = 8) {
  const lotes = [];
  lotes.push(await commons({ action: "query", generator: "search", gsrnamespace: "6", gsrsearch: `haswbstatement:P180=${ent.id} filetype:bitmap`, gsrsort: "create_timestamp_desc", gsrlimit: "40", ...IIPROP }).catch(falhou(`"retrata" ${ent.nome}`)));
  if (ent.categoria) {
    const recente = (t) => anoTitulo(t) >= anoAtual - 2;
    const n1 = await subcats(`Category:Matches of ${ent.categoria}`);
    const jogos = n1.filter((t) => recente(t) && !/ by /.test(t));
    const porAno = n1.find((t) => / by year/i.test(t));
    if (jogos.length < 3 && porAno) {
      const anos = (await subcats(porAno)).filter(recente).sort((a, b) => anoTitulo(b) - anoTitulo(a)).slice(0, 2);
      for (const a of anos) jogos.push(a, ...(await subcats(a)).slice(0, 4));
    }
    for (const c of [...new Set(jogos)].slice(0, 5))
      lotes.push(await commons({ action: "query", generator: "categorymembers", gcmtitle: c, gcmtype: "file", gcmlimit: "15", ...IIPROP }).catch(falhou(c)));
  }
  const todas = juntar(lotes, () => ({ entidade: ent })).filter((f) => !FORA.test(`${f.titulo} ${f.categorias.join(" ")}`));
  return todas.sort((a, b) => notaBase(b) - notaBase(a)).slice(0, max);
}

// ---------- IA: quem é quem, e o que a foto mostra ----------
async function identificar(pauta, contexto, mapa) {
  const lista = [...mapa.entries()]
    .map(([nome, cs]) => `NOME "${nome}":\n` + (cs.length ? cs.map((c) => `  - ${c.id}: ${c.nome} — ${c.desc}${c.nasc ? ` (nasc. ${c.nasc})` : ""}`).join("\n") : "  (sem candidatos)"))
    .join("\n");
  const r = await gerarJSON({
    sistema:
      "Você confere identidades para um perfil de notícias de futebol. Para cada NOME citado no roteiro, escolha o item do Wikidata que é EXATAMENTE a pessoa, o estádio, a competição ou a entidade (CBF, Fifa) da notícia. " +
      "Use a matéria: clube, função (jogador, técnico, dirigente, árbitro, juiz), posição, idade, nacionalidade. Homônimo é erro grave: na dúvida, null. " +
      'Responda JSON: {"escolhas": {"<NOME>": "<Qid ou null>"}}',
    pedido: `NOTÍCIA: ${pauta.titulo}\nCLUBE CENTRAL: ${pauta.contexto ?? pauta.time ?? "-"}\n\nTRECHOS:\n${contexto}\n\nCANDIDATOS:\n${lista}`,
    temperatura: 0.1,
  });
  return r?.escolhas ?? {};
}

const miniatura = async (f) => {
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f.titulo)}?width=500`;
  for (let t = 1; ; t++) {
    await espera(400); // o servidor de imagens também limita rajadas
    const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
    if (r.status === 429 && t < 4) {
      await espera(Math.min(30000, Math.max(t * 4000, Number(r.headers.get("retry-after") || 0) * 1000)));
      continue;
    }
    if (!r.ok) throw new Error(`miniatura ${r.status}`);
    return (await sharp(Buffer.from(await r.arrayBuffer())).resize(512, 512, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer()).toString("base64");
  }
};

const ALVO = { pessoa: "PESSOA", clube: "CLUBE", lugar: "LUGAR", outro: "TEMA" };
const OLHO = [
  "Você é editor de fotografia de um perfil sério de notícias de futebol no Instagram (vídeo vertical, a foto ocupa a tela toda, um título cobre o terço de cima).",
  "Para cada IMAGEM, diga se serve e para quais trechos do roteiro ela combina.",
  "Reprove sempre: mapa, gráfico, documento, captura de tela ou frame de vídeo, desenho, logotipo, camisa/objeto de museu, foto tremida/escura/minúscula, marca d'água, logotipo ou nome de canal/perfil/site sobreposto à imagem (ex.: \"Central do Timão\", @perfil), imagem que não combine com o alvo.",
  "Alvo PESSOA: reprove grupo em que ninguém se destaca e pessoa de costas ou com o rosto escondido. Pessoa com camisa de outro clube ou da seleção pode ser aprovada como arquivo, mas com nota no máximo 6.",
  "Alvo CLUBE: aprove jogo, elenco, comemoração ou torcida DO CLUBE DA NOTÍCIA (cores dele). Reprove se o destaque é outro clube, torcida ou bandeira de outro clube, ou foto antiga em preto e branco.",
  "Alvo LUGAR (estádio): aprove vista do estádio por fora ou por dentro, jogo, arquibancada; reprove se o estádio não aparece, e reprove bandeiras/torcida de outro clube que não o da notícia.",
  "Alvo TEMA (competição, troféu, entidade): aprove troféu, jogo da competição, sede; reprove o resto.",
  "Não tente reconhecer rostos pelo nome: julgue se a imagem é compatível com o alvo e boa para o vídeo.",
  'Campo "blocos": para cada trecho do roteiro, 0 a 10 de quanto a imagem combina com o que é dito ali. A pessoa citada no trecho vale muito. Tom importa: festa, taça, confete ou sorriso em trecho de dívida, punição, salário atrasado, demissão ou crise vale no máximo 3.',
  'Campo "antiga": true só para foto claramente de outra era (preto e branco, cores desbotadas de filme, anos 1950 a 1990); foto digital de qualquer ano recente é false. ' +
    'Campo "rosto" (só alvo PESSOA aprovado): centro do rosto principal (x, y de 0 a 1 a partir do canto de cima à esquerda) e altura do rosto (h, 0 a 1). Senão null.',
  'Responda JSON: {"avaliacoes": [{"i": 0, "aprovada": true, "nota": 0-10, "antiga": false, "clube_visivel": "nome ou null", "rosto": {"x":0.5,"y":0.3,"h":0.2} ou null, "blocos": [0-10, ...], "motivo": "curto"}]}',
].join(" ");

/** O Gemini olha as candidatas (em lotes): devolve só as aprovadas, com nota geral e nota por trecho */
async function olhar(cands, { pauta, clubeNome }) {
  const falas = pauta.blocos.map((b, i) => `TRECHO ${i + 1}: ${b.fala}`).join("\n");
  const saida = [];
  for (let k = 0; k < cands.length; k += 12) {
    const partes = [{ text: `NOTÍCIA: ${pauta.titulo ?? pauta.gancho}\nCLUBE DA NOTÍCIA: ${clubeNome ?? "nenhum em especial"}\n${falas}\n` }];
    const ok = [];
    for (const f of cands.slice(k, k + 12)) {
      try {
        const img = await miniatura(f);
        partes.push({ text: `IMAGEM ${ok.length} [alvo ${ALVO[f.camada]}]: deveria mostrar ${f.entidade.nome} (${f.entidade.desc || "-"}). Arquivo: ${f.titulo}. Ano: ${f.ano || "?"}` });
        partes.push({ inlineData: { mimeType: "image/jpeg", data: img } });
        ok.push(f);
      } catch (e) {
        log(`miniatura falhou: ${f.titulo.slice(0, 50)} (${e.message})`);
      }
    }
    if (!ok.length) continue;
    const avaliar = (ps) => gerarJSON({ sistema: OLHO, pedido: [{ role: "user", parts: ps }], temperatura: 0.1 }).catch((e) => (log("checagem visual falhou:", e.message.slice(0, 160)), null));
    let r = await avaliar(partes);
    if (!r && ok.length > 3) {
      // lote menor costuma passar quando o modelo está sobrecarregado
      const meio = Math.ceil(ok.length / 2);
      const [cab, ...imgs] = partes;
      const a = await avaliar([cab, ...imgs.slice(0, meio * 2)]);
      const b = await avaliar([cab, ...imgs.slice(meio * 2).map((p) => (p.text ? { text: p.text.replace(/^IMAGEM (\d+)/, (_, n) => `IMAGEM ${n - meio}`) } : p))]);
      r = { avaliacoes: [...(a?.avaliacoes ?? []), ...(b?.avaliacoes ?? []).map((x) => ({ ...x, i: Number(x.i) + meio }))] };
    }
    const av = new Map((r?.avaliacoes ?? []).map((a) => [Number(a.i), a]));
    ok.forEach((f, i) => saida.push({ ...f, olho: av.get(i) }));
  }
  return saida;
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
 * recentes: páginas do Commons usadas nos últimos dias (a mesma foto não volta em reel atrás de reel).
 */
export async function fotosDaPauta(pauta, dir, { contexto = "", recentes = new Set() } = {}) {
  await mkdir(dir, { recursive: true });
  const clube = await clubeQ(pauta.time).catch(() => null);

  // 1. identidade
  const nomes = [...new Set([pauta.busca_principal, ...pauta.blocos.map((b) => b.busca)].map((n) => String(n ?? "").trim()).filter(Boolean))];
  const mapa = new Map();
  for (const n of nomes) mapa.set(n, await candidatos(n, clube).catch(falhou(`candidatos de ${n}`)));
  const falas = pauta.blocos.map((b, i) => `${i + 1}. ${b.fala}`).join("\n");
  const escolhas = await identificar(pauta, `${contexto}\n${falas}`.slice(0, 4000), mapa).catch((e) => (log("identificação falhou:", e.message), {}));
  const entDe = new Map();
  const escolhaDe = new Map(Object.entries(escolhas).map(([k, v]) => [norm(k), v]));
  for (const [n, cs] of mapa) {
    const e = cs.find((c) => c.id === escolhaDe.get(norm(n)));
    entDe.set(n, e ?? null);
    log(`${n} (${cs.length} candidatos) → ${e ? `${e.id} ${e.nome} (${e.desc})` : "ninguém com certeza"}`);
  }

  // 2. acervo em camadas: pessoas/temas confirmados → clube da notícia (jogos recentes) → estádio
  const ehEstadio = (e) => /est[áa]dio|stadium|arena|campo de futebol/i.test(e.desc);
  const camadaDe = (e) => (e.humano ? "pessoa" : e.id === clube ? "clube" : ehEstadio(e) ? "lugar" : "outro");
  const pool = [];
  for (const e of new Set([...entDe.values()].filter(Boolean))) {
    const fs = await fotosDaEntidade(e, e.humano ? 6 : 4);
    log(`${e.nome}: ${fs.length} fotos livres`);
    pool.push(...fs.map((f) => ({ ...f, camada: camadaDe(e) })));
  }
  const entClube = clube && clube !== SELECAO ? (await entidades([clube]).catch(falhou("clube")))[0] : null;
  if (entClube) {
    const fs = await fotosDoClube(entClube);
    log(`${entClube.nome} (clube): ${fs.length} fotos livres recentes`);
    pool.push(...fs.map((f) => ({ ...f, camada: "clube" })));
  }
  // estádio: a lista curada vem antes do Wikidata (lá o Galo ainda aparece no Mineirão, e não na Arena MRV)
  let estadio = null;
  if (ESTADIOS[pauta.time]) {
    const ids = await buscarIds(ESTADIOS[pauta.time], 4).catch(falhou("estádio"));
    estadio = (await entidades(ids).catch(falhou("estádio"))).find(ehEstadio) ?? null;
  }
  if (!estadio && entClube?.mando?.[0]) estadio = (await entidades([entClube.mando[0]]).catch(falhou("mando")))[0] ?? null;
  if (estadio && !pool.some((f) => f.entidade.id === estadio.id)) pool.push(...(await fotosDaEntidade(estadio, 4)).map((f) => ({ ...f, camada: "lugar" })));

  // trava do clube rival pelos metadados (título, descrição, categorias)
  const candidatas = [];
  const vistos = new Set();
  for (const f of pool) {
    if (vistos.has(f.titulo)) continue;
    vistos.add(f.titulo);
    const rival = outroClube(f, pauta.time);
    if (rival && f.camada !== "pessoa") {
      log(`✖ ${f.titulo.slice(0, 60)} (é do ${CLUBES[rival]?.nome ?? rival})`);
      continue;
    }
    candidatas.push({ ...f, rival });
  }

  // 3. olho
  const vistas = await olhar(candidatas, { pauta, clubeNome: CLUBES[pauta.time]?.nome });
  const n = pauta.blocos.length;
  const aprovadas = vistas.filter((f) => {
    const o = f.olho;
    const ok = o && o.aprovada !== false && Number(o.nota) >= 6 && !((f.camada === "clube" || f.camada === "lugar") && o.antiga === true);
    log(`${ok ? "✔" : "✖"} [${f.camada}] ${f.entidade.nome}: ${f.titulo.slice(0, 60)} · nota ${o?.nota ?? "-"} · trechos ${JSON.stringify(o?.blocos ?? [])}${ok ? "" : ` · ${o ? `aprovada=${o.aprovada} antiga=${o.antiga} · ${o.motivo ?? ""}` : "sem avaliação"}`}`);
    return ok;
  });

  // 4. distribuição: cada trecho recebe a foto que mais combina com a fala, sem repetir enquanto houver opção
  const principal = entDe.get(String(pauta.busca_principal ?? "").trim());
  const usos = new Map();
  const pontos = (f, i) => {
    const eb = entDe.get(String(pauta.blocos[i].busca ?? "").trim());
    let p = Number(f.olho.blocos?.[i] ?? 0);
    if (eb && f.entidade.id === eb.id) p += 3;
    if (principal && f.entidade.id === principal.id) p += i === 0 ? 4 : 1; // capa: o protagonista
    if (f.camada === "clube") p += 1;
    if (f.rival) p -= 2; // pessoa com camisa de outro clube/seleção: arquivo
    if (f.olho.antiga === true) p -= 2;
    if (recentes.has(f.pagina)) p -= 4;
    p += (Number(f.olho.nota) - 7) * 0.3;
    return p - 6 * (usos.get(f.titulo) ?? 0);
  };
  const ordem = [0, ...[...Array(n).keys()].slice(1).sort((a, b) => aprovadas.filter((f) => (f.olho.blocos?.[a] ?? 0) >= 5).length - aprovadas.filter((f) => (f.olho.blocos?.[b] ?? 0) >= 5).length)];
  const escolhida = new Array(n).fill(null);
  for (const i of ordem) {
    const melhor = aprovadas
      .filter((f) => (usos.get(f.titulo) ?? 0) < 2 && Number(f.olho.blocos?.[i] ?? 0) >= 4)
      .map((f) => [pontos(f, i), f])
      .sort((a, b) => b[0] - a[0])[0];
    if (melhor && melhor[0] >= 3) {
      escolhida[i] = melhor[1];
      usos.set(melhor[1].titulo, (usos.get(melhor[1].titulo) ?? 0) + 1);
    }
  }

  // trecho sem foto que combine com a fala (dinheiro, eleição, contrato): uma boa foto do clube/estádio/tema,
  // a menos usada e diferente do trecho vizinho, é melhor que a arte
  for (const i of ordem) {
    if (escolhida[i]) continue;
    const vizinhas = [escolhida[i - 1], escolhida[i + 1]].filter(Boolean).map((f) => f.titulo);
    const reserva = aprovadas
      .filter((f) => f.camada !== "pessoa" && Number(f.olho.nota) >= 7 && (usos.get(f.titulo) ?? 0) < 2 && !vizinhas.includes(f.titulo) && !(pauta.time && f.rival))
      .sort((a, b) => (usos.get(a.titulo) ?? 0) - (usos.get(b.titulo) ?? 0) || (recentes.has(a.pagina) ? 1 : 0) - (recentes.has(b.pagina) ? 1 : 0) || Number(b.olho.blocos?.[i] ?? 0) - Number(a.olho.blocos?.[i] ?? 0) || b.olho.nota - a.olho.nota)[0];
    if (reserva) {
      escolhida[i] = reserva;
      usos.set(reserva.titulo, (usos.get(reserva.titulo) ?? 0) + 1);
    }
  }

  const extra = [];
  const ids = new Map();
  let arte = null;
  const baixar = async (f) => {
    if (ids.has(f.titulo)) return ids.get(f.titulo);
    const id = `auto-${extra.length}`;
    const arquivo = path.join(dir, `${id}.jpg`);
    const ok = await baixarFoto(f, arquivo).then(() => true, (e) => (log(`download falhou (${e.message}): ${f.titulo.slice(0, 60)}`), false));
    if (ok) {
      const rosto = f.camada === "pessoa" && f.olho.rosto && Number(f.olho.rosto.h) > 0 ? f.olho.rosto : null;
      extra.push({ id, arquivo, autor: f.autor, licenca: f.licenca, ilustrativa: f.camada !== "pessoa" && f.camada !== "outro", origem: f.pagina, ...(rosto && { foco: rosto }) });
    }
    ids.set(f.titulo, ok ? id : null);
    return ids.get(f.titulo);
  };
  for (const [i, b] of pauta.blocos.entries()) {
    let f = escolhida[i];
    // foto que não baixou: a próxima aprovada que combine com o trecho (sem repetir mais de 2 vezes), até 3 tentativas
    for (let t = 0; f && t < 3 && !(await baixar(f)); t++) {
      f = aprovadas
        .filter((x) => ids.get(x.titulo) !== null && x !== f && (usos.get(x.titulo) ?? 0) < 2 && Number(x.olho.blocos?.[i] ?? 0) >= 3)
        .sort((a, c) => pontos(c, i) - pontos(a, i))[0];
      if (f) usos.set(f.titulo, (usos.get(f.titulo) ?? 0) + 1);
    }
    escolhida[i] = f && ids.get(f.titulo) ? f : null;
    if (escolhida[i]) {
      b.imagem = ids.get(f.titulo);
      continue;
    }
    if (!arte) {
      arte = "auto-arte";
      const arquivo = path.join(dir, `${arte}.jpg`);
      await arteDaMarca(pauta, arquivo);
      extra.push({ id: arte, arquivo, credito: "Arte: Toque de Primeira" });
    }
    b.imagem = arte;
  }
  log(`imagens: ${pauta.blocos.map((b, i) => `${b.imagem}${escolhida[i] ? ` (${escolhida[i].camada})` : ""}`).join(", ")}`);
  return extra;
}

// teste: node scripts/fotos.mjs pauta.json
if (process.argv[1]?.endsWith("fotos.mjs")) {
  const { readFile } = await import("fs/promises");
  const p = JSON.parse(await readFile(process.argv[2], "utf8"));
  const out = path.resolve(process.argv[3] ?? "build/teste-fotos");
  const fotos = await fotosDaPauta(p, out, { contexto: p.titulo });
  await writeFile(path.join(out, "fotos.json"), JSON.stringify({ blocos: p.blocos.map((b) => [b.busca, b.imagem]), fotos }, null, 2));
  // prova visual: o primeiro recorte de cada trecho, lado a lado (como vai aparecer no vídeo)
  const { recortes } = await import("./narrado-toque.mjs");
  const telas = [];
  for (const [i, b] of p.blocos.entries()) {
    const f = fotos.find((x) => x.id === b.imagem);
    const [a] = await recortes(f.arquivo, path.join(out, `prova-${i}`), f.foco);
    telas.push(await sharp(a).resize(360, 640).toBuffer());
  }
  await sharp({ create: { width: 360 * telas.length, height: 640, channels: 3, background: "#000" } })
    .composite(telas.map((input, i) => ({ input, left: 360 * i, top: 0 })))
    .jpeg({ quality: 82 })
    .toFile(path.join(out, "prova.jpg"));
  console.log(out);
}
