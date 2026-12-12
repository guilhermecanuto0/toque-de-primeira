// Vigia de plantão: a cada ~10 min lê os portais e, se um fato grande acabou de estourar (vários portais dando ao
// mesmo tempo: eliminação, título, demissão, contratação, lesão...), dispara um reel urgente fora da grade.
// Sem IA aqui (roda a cada 10 min): só RSS, palavras do fato e o histórico. Quem escreve e checa é o auto.mjs --urgente.
// Uso: node reels/scripts/plantao.mjs   (PLANTAO_SECO=1 só mostra o que faria)
import { execFileSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { ultimas, mesmoFato, parecidos } from "./fontes.mjs";
import { CLUBES } from "./clubes.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SECO = !!process.env.PLANTAO_SECO;
const MAX_DIA = Number(process.env.PLANTAO_MAX_DIA ?? 4); // plantões por dia, além da grade
const MIN_PORTAIS = Number(process.env.PLANTAO_MIN_PORTAIS ?? 3);

// o verbo do fato: o que faz o torcedor parar o dedo
const FATO = /elimin|campe[aã]o|conquista|t[ií]tulo|rebaix|acesso [àa]|demit|demiss|deixa o (comando|clube|cargo)|anuncia|contrat|acert|fecha com|assina|vend[ei]|morre|morte|falec|les[aã]o|cirurgia|fratura|rompe|convoca|goleada|vexame|vira(da)?\b|final\b|classifica|aposenta|expuls|banido|suspens|transfer ban|pol[eê]mica/i;
const NAO = /onde assistir|ao vivo|escala[çc][ãa]o|palpite|provavel|prov[áa]vel|memes|melhores momentos|veja os lances|confira os lances|atua[çc][õo]es|d[êe] suas notas/i;
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const NOMES = Object.values(CLUBES).map((c) => norm(c.nome)).concat(["selecao", "brasil", "cbf", "neymar", "vini", "ancelotti"]);
const grande = (t) => NOMES.some((n) => new RegExp(`\\b${n.replace(/[-]/g, ".")}\\b`).test(norm(t)));

const gh = (...a) => execFileSync("gh", a, { encoding: "utf8" });
const agora = Date.now();

// 1. fatos das últimas 2 h, agrupados por palavras do fato (títulos diferentes do mesmo acontecimento)
const lista = (await ultimas({ horas: 2, log: () => {} })).filter((x) => !NAO.test(x.titulo));
const grupos = [];
for (const it of lista) {
  const g = grupos.find((g) => g.itens.some((x) => mesmoFato(x.titulo, it.titulo) >= 3 || (mesmoFato(x.titulo, it.titulo) >= 2 && FATO.test(x.titulo) && FATO.test(it.titulo))));
  if (g) g.itens.push(it);
  else grupos.push({ itens: [it] });
}
const fatos = grupos
  .map((g) => {
    const portais = new Set(g.itens.map((x) => x.veiculo));
    const ecos = Math.max(0, ...g.itens.map((x) => x.ecos ?? 0));
    const comFato = g.itens.filter((x) => FATO.test(x.titulo));
    const lider = (comFato.length ? comFato : g.itens).sort((a, b) => (b.ecos ?? 0) - (a.ecos ?? 0) || a.quando - b.quando)[0];
    const primeiro = Math.min(...g.itens.map((x) => x.quando.getTime()));
    return { lider, itens: g.itens, forca: portais.size + ecos, fato: comFato.length > 0, idade: (agora - primeiro) / 60e3 };
  })
  .filter((f) => f.fato && grande(f.lider.titulo) && f.forca >= MIN_PORTAIS && f.idade <= 150)
  .sort((a, b) => b.forca - a.forca);

for (const f of fatos.slice(0, 5)) console.log(`fato: força ${f.forca} · ${Math.round(f.idade)} min · ${f.lider.veiculo} · ${f.lider.titulo}`);
if (!fatos.length) {
  console.log("nenhum fato urgente agora");
  process.exit(0);
}

// 2. já foi ao ar? (reel postado nas últimas 8 h sobre o mesmo fato)
const postados = existsSync(path.join(RAIZ, "estado", "postados.json")) ? JSON.parse(readFileSync(path.join(RAIZ, "estado", "postados.json"), "utf8")) : [];
const recentes = postados.filter((p) => agora - new Date(p.quando).getTime() < 8 * 3600e3);
const coberto = (f) =>
  recentes.some((p) => f.itens.some((x) => parecidos(p.titulo, x.titulo) >= 0.5 || (mesmoFato(p.titulo, x.titulo) >= 3 && FATO.test(p.titulo) && FATO.test(x.titulo))));

// 3. reels em andamento e plantões de hoje
const runs = JSON.parse(gh("run", "list", "--workflow", "reel.yml", "--limit", "30", "--json", "createdAt,displayTitle,status,conclusion"));
if (runs.some((r) => r.status !== "completed")) {
  console.log("há um reel em andamento: o plantão espera o próximo toque");
  process.exit(0);
}
const hojeBR = new Date(agora - 3 * 3600e3).toISOString().slice(0, 10);
const urgentes = runs.filter((r) => /^Urgente/.test(r.displayTitle) && new Date(new Date(r.createdAt).getTime() - 3 * 3600e3).toISOString().slice(0, 10) === hojeBR);
const jaDisparado = (f) => urgentes.some((r) => f.itens.some((x) => mesmoFato(r.displayTitle, x.titulo) >= 3));

const alvo = fatos.find((f) => !coberto(f) && !jaDisparado(f));
if (!alvo) {
  console.log("os fatos fortes de agora já foram ao ar (ou já têm plantão disparado)");
  process.exit(0);
}
if (urgentes.length >= MAX_DIA) {
  console.log(`já houve ${urgentes.length} plantões hoje (máximo ${MAX_DIA}): fica para a grade`);
  process.exit(0);
}
const titulo = alvo.lider.titulo.slice(0, 120);
if (SECO) {
  console.log(`dispararia plantão: ${titulo}`);
  process.exit(0);
}
gh("workflow", "run", "reel.yml", "--ref", "main", "-f", `urgente=${titulo}`);
console.log(`plantão disparado: ${titulo}`);
