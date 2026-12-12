// Fontes de notícia do Toque de Primeira: as últimas notícias dos portais, lidas pelo RSS de cada um.
// O Planeta do Futebol (@futebol_info, no X) é a referência de ritmo e de pauta, mas o X não deixa ler o perfil sem
// login nem API paga: lemos direto os portais que eles creditam (ge, UOL, O Globo, ESPN, Lance!...).
// Lance! e O Globo não têm RSS aberto: entram pela busca do Google Notícias da última hora (sinal de assunto quente).
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36";

export const FEEDS = [
  { id: "ge", nome: "ge", url: "https://ge.globo.com/rss/ge/futebol/" },
  { id: "uol", nome: "UOL Esporte", url: "https://rss.uol.com.br/feed/esporte.xml" },
  { id: "espn", nome: "ESPN", url: "https://www.espn.com.br/rss/" },
  { id: "gazeta", nome: "Gazeta Esportiva", url: "https://www.gazetaesportiva.com/feed/" },
  { id: "estadao", nome: "Estadão", url: "https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/esportes/" },
  { id: "placar", nome: "Placar", url: "https://placar.com.br/feed/" },
  { id: "trivela", nome: "Trivela", url: "https://trivela.com.br/feed/" },
  // agregador: só sinal de assunto quente (o link é um redirecionamento do Google, não dá para ler a matéria)
  { id: "gnews", nome: "Google Notícias", url: "https://news.google.com/rss/search?q=futebol+when:3h&hl=pt-BR&gl=BR&ceid=BR:pt-419", sinal: true },
];

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
export const limpar = (s) =>
  String(s ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e) =>
      e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENT[e] ?? m),
    )
    .replace(/\s+/g, " ")
    .trim();

const tag = (xml, t) => {
  const m = xml.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, "i"));
  return m ? m[1] : "";
};

async function baixar(url, ms = 20000) {
  const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.text();
}

/** Lê um feed RSS e devolve itens {fonte, titulo, link, quando, resumo} */
export async function lerFeed(feed) {
  const xml = await baixar(feed.url);
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([it]) => {
    const quando = new Date(limpar(tag(it, "pubDate")) || limpar(tag(it, "dc:date")));
    // no Google Notícias o veículo vem em <source> e o título termina com " - Veículo"
    const veiculo = feed.sinal ? limpar(tag(it, "source")) : feed.nome;
    let titulo = limpar(tag(it, "title"));
    if (feed.sinal && veiculo) titulo = titulo.replace(new RegExp(`\\s+-\\s+${veiculo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "");
    return {
      fonte: feed.id,
      veiculo,
      sinal: !!feed.sinal,
      titulo,
      link: limpar(tag(it, "link")) || (it.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? ""),
      quando: isNaN(quando) ? null : quando,
      resumo: feed.sinal ? "" : limpar(tag(it, "description")).slice(0, 400),
    };
  });
}

const normal = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3);

/** Parecença entre dois títulos (palavras em comum / menor conjunto) */
export function parecidos(a, b) {
  const A = new Set(normal(a)), B = new Set(normal(b));
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size);
}

// fora do escopo (futebol masculino e feminino, nacional e internacional): outros esportes e conteúdo de aposta
const FORA = /\b(nba|nfl|f[óo]rmula ?1|\bf1\b|t[êe]nis|v[ôo]lei|basquete|ufc|mma|boxe|surfe|skate|nata[çc][ãa]o|atletismo|golfe|ciclismo|bet|aposta|odds|palpite)\b/i;

/**
 * Últimas notícias de todos os portais, das últimas `horas`, sem repetidas.
 * Cada item ganha `ecos`: quantos outros veículos deram o mesmo assunto (assunto quente).
 */
export async function ultimas({ horas = 4, log = console.log } = {}) {
  const lidos = await Promise.allSettled(FEEDS.map(lerFeed));
  const todos = [];
  lidos.forEach((r, i) => {
    if (r.status === "fulfilled") todos.push(...r.value);
    else log(`  (feed ${FEEDS[i].id} falhou: ${String(r.reason?.message ?? r.reason).slice(0, 80)})`);
  });
  const limite = Date.now() - horas * 3600e3;
  const recentes = todos.filter((x) => x.titulo && x.link && x.quando && x.quando.getTime() >= limite && x.quando.getTime() <= Date.now() + 600e3);
  const ok = recentes.filter((x) => !FORA.test(`${x.titulo} ${x.resumo}`));
  ok.sort((a, b) => b.quando - a.quando);
  // agrupa o mesmo assunto: fica a versão de um portal legível (não o Google), a mais recente
  const grupos = [];
  for (const it of ok) {
    const g = grupos.find((g) => parecidos(g.base.titulo, it.titulo) >= 0.6);
    if (g) {
      g.ecos.add(it.veiculo);
      if (g.base.sinal && !it.sinal) g.base = it;
    } else grupos.push({ base: it, ecos: new Set([it.veiculo]) });
  }
  return grupos
    .filter((g) => !g.base.sinal)
    .map((g) => ({ ...g.base, ecos: g.ecos.size - 1 }));
}

/** Texto da matéria: título, linha fina, imagem de capa e os parágrafos do corpo */
export async function lerMateria(link) {
  const html = await baixar(link, 25000);
  const meta = (p) => limpar(html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']+)`, "i"))?.[1] ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${p}["']`, "i"))?.[1] ?? "");
  const corpo = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>|<aside[\s\S]*?<\/aside>/gi, " ");
  const paragrafos = [...corpo.matchAll(/<p[\s>][\s\S]*?<\/p>/gi)]
    .map(([p]) => limpar(p))
    .filter((p) => p.length > 60 && !/^(leia (também|mais)|veja também|siga o|assine|clique|receba|newsletter|publicidade|©)/i.test(p));
  const vistos = new Set();
  const texto = paragrafos.filter((p) => !vistos.has(p) && vistos.add(p)).slice(0, 30).join("\n");
  return {
    titulo: meta("og:title") || limpar(tag(html, "title")),
    linhaFina: meta("og:description") || meta("description"),
    texto,
  };
}

// palavras que identificam um fato (clube, adversário, verbo do fato), sem as de ligação
const VAZIAS = new Set("para pelo pela pelos pelas com sem apos sobre contra entre como mais menos muito ainda depois antes desde quando onde porque diz dizem afirma revela veja confira jogo time clube partida hoje ontem amanha noite tarde vira esta sera foram tem seus suas dele dela isso essa esse este esta".split(" "));
export const termos = (s) => [...new Set(String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !VAZIAS.has(w)))];
/** Quantas palavras de fato dois títulos dividem ("elimina", "palmeiras", "mamelodi") */
export const mesmoFato = (a, b) => {
  const B = new Set(termos(b));
  return termos(a).filter((w) => B.has(w)).length;
};

if (process.argv[1]?.endsWith("fontes.mjs")) {
  const horas = Number(process.argv[2] ?? 4);
  const lista = await ultimas({ horas });
  for (const x of lista.slice(0, 40))
    console.log(`${x.quando.toISOString().slice(11, 16)} [${x.veiculo}${x.ecos ? ` +${x.ecos}` : ""}] ${x.titulo}`);
  console.log(`${lista.length} notícias nas últimas ${horas} h`);
}
