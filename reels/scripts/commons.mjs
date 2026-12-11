// Fotos com licença livre do Wikimedia Commons para o reel automático.
// Foto de agência (Getty, AGIF, assessoria do clube) dá derrubada de post por direito autoral: aqui só entra
// CC BY, CC BY-SA, CC0 ou domínio público, com autor e licença no crédito do vídeo.
// Escudo e logotipo ficam de fora (marca registrada do clube).
import { writeFile } from "fs/promises";
import { limpar } from "./fontes.mjs";

const API = "https://commons.wikimedia.org/w/api.php";
// a Wikimedia pede um User-Agent que identifique o robô
const UA = "ToqueDePrimeiraReels/1.0 (reels de futebol; Wikimedia Commons API)";
export const LIVRE = /^(cc[ -]?by(-sa)?([ -][\d.]+)?|cc0|public domain|pd\b|pd-|domínio público)/i;
export const PROIBIDO = /\b(nc|nd)\b|non-?commercial|no ?deriv/i;
export const NAO_FOTO = /logo|escudo|crest|badge|emblem|coat of arms|bras[ãa]o|kit|uniforme|shirt template|map|mapa|diagram|chart|signature|assinatura|flag of|bandeira d/i;

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
// fila única: a API do Commons devolve 429 a quem pede em rajada (Retry-After de até ~50 s)
let fila = Promise.resolve();
let ultima = 0;
export function api(params) {
  const vez = fila.then(() => chamar(params));
  fila = vez.catch(() => {});
  return vez;
}
async function chamar(params) {
  const url = `${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let t = 1; ; t++) {
    const gap = 1000 - (Date.now() - ultima);
    if (gap > 0) await espera(gap);
    ultima = Date.now();
    let pausa = t * 5000;
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
      if (r.status === 429 || r.status >= 500) pausa = Math.max(pausa, Number(r.headers.get("retry-after") || 0) * 1000);
      else if (!r.ok) throw new Error(`Commons ${r.status}`);
      else {
        const j = await r.json();
        if (!j.error) return j;
        if (!/busy|maxlag|ratelimit/i.test(j.error.code + j.error.info)) throw new Error(`Commons: ${j.error.info}`);
      }
    } catch (e) {
      if (/^Commons/.test(e.message) || t >= 5) throw e;
    }
    if (t >= 5) throw new Error("Commons sem resposta");
    await espera(Math.min(pausa, 60000));
  }
}

const ano = (s) => Number(String(s ?? "").match(/\b(19|20)\d{2}\b/)?.[0] ?? 0);
const anoDe = (...ss) => ss.map(ano).find(Boolean) ?? 0;
// foto de agência reenviada como "livre" (license laundering) e arquivos com cara de print/SEO
const AGENCIA = /divulga[çc][ãa]o|getty|reuters|\bafp\b|ap photo|associated press|\bagif\b|lancepress|gazeta press|photopress|mowa press|\bepa\b|imago|shutterstock|reprodu[çc][ãa]o|fair use|instagram|twitter\.com|\/ ?(cbf|fifa|conmebol)\b|assessoria|youtube|tiktok|frame from|captured from|central do tim/i;
const PRINT = /how[- ]old|wikipedia|template|screenshot|screen ?shot|captura de tela|img-wa|whatsapp|[\u0600-\u06ff]/i;
const PEQUENA = (f) => Math.min(f.largura, f.altura) < 480 || f.largura * f.altura < 400_000;

/**
 * Páginas de arquivo do Commons (com imageinfo, e categories se pedidas) → fotos com licença livre,
 * sem logo/mapa/print, com pelo menos ~0,4 MP. `ano` é quando a foto foi TIRADA (data original, título,
 * descrição ou categoria "in 20xx"), nunca a data do envio: foto dos anos 60 enviada em 2025 não é recente.
 */
export function paginasParaFotos(j, tokens = []) {
  return (j.query?.pages ?? [])
    .map((p) => {
      const ii = p.imageinfo?.[0];
      if (!ii) return null;
      const md = ii.extmetadata ?? {};
      const lic = limpar(md.LicenseShortName?.value);
      const titulo = p.title.replace(/^File:/, "");
      const nome = titulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const descricao = limpar(md.ImageDescription?.value).slice(0, 300);
      const categorias = (p.categories ?? []).map((c) => c.title.replace(/^Category:/, ""));
      const autor = limpar(md.Artist?.value).replace(/\s*\(talk\)$/i, "").slice(0, 60) || "autor desconhecido";
      return {
        titulo,
        url: ii.thumburl || ii.url,
        largura: ii.width,
        altura: ii.height,
        mime: ii.mime,
        licenca: lic,
        autor,
        ano: anoDe(md.DateTimeOriginal?.value, titulo, descricao, categorias.find((c) => /\b(in|em) (19|20)\d{2}\b/.test(c))),
        descricao,
        categorias,
        suspeita: AGENCIA.test(`${descricao} ${autor} ${limpar(md.Credit?.value)}`) || PRINT.test(titulo),
        acerto: tokens.length ? tokens.filter((t) => nome.includes(t)).length / tokens.length : 1,
        pagina: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
      };
    })
    .filter((f) => f && /jpe?g|png|webp/.test(f.mime) && !PEQUENA(f) && LIVRE.test(f.licenca) && !PROIBIDO.test(f.licenca) && !NAO_FOTO.test(f.titulo) && !f.suspeita);
}

/**
 * Procura fotos para um termo (nome do jogador, técnico, estádio). Devolve candidatas ordenadas:
 * nome no arquivo, foto mais recente e maior primeiro.
 */
export async function procurar(termo, { max = 6 } = {}) {
  const j = await api({
    action: "query",
    generator: "search",
    gsrnamespace: "6",
    gsrsearch: `${termo} filetype:bitmap`,
    gsrlimit: "25",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: "1920", // larguras padrão do Wikimedia (500, 960, 1280, 1920…): fora delas a miniatura dá 429
  });
  const tokens = termo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const fotos = paginasParaFotos(j, tokens);
  // nome do assunto no arquivo vale mais; depois foto recente (jogador no clube atual) e resolução
  fotos.sort((a, b) => b.acerto - a.acerto || b.ano - a.ano || b.altura - a.altura);
  return fotos.filter((f) => f.acerto >= 0.5).slice(0, max);
}

/** Baixa a foto (versão de 1920 px) para `arquivo` */
export async function baixarFoto(f, arquivo) {
  for (let t = 1; ; t++) {
    const r = await fetch(f.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) }).catch((e) => ({ ok: false, status: 0, erro: e, headers: new Headers() }));
    if ((r.status === 429 || r.status === 0 || r.status >= 500) && t < 6) {
      await espera(Math.min(60000, Math.max(t * 5000, Number(r.headers.get("retry-after") || 0) * 1000)));
      continue;
    }
    if (!r.ok) throw new Error(`foto ${r.status}`);
    await writeFile(arquivo, Buffer.from(await r.arrayBuffer()));
    return arquivo;
  }
}

if (process.argv[1]?.endsWith("commons.mjs")) {
  for (const termo of process.argv.slice(2)) {
    const r = await procurar(termo);
    console.log(`\n${termo}: ${r.length}`);
    for (const f of r) console.log(`  ${f.ano || "----"} ${f.largura}x${f.altura} ${f.licenca} · ${f.autor} · ${f.titulo}`);
  }
}
