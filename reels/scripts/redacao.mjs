// Redação automática do Toque de Primeira: escolhe a notícia mais forte das últimas horas e escreve o roteiro
// do reel narrado (mesmo formato das pautas à mão em pautas/toque.json), só com fatos da matéria original.
import { gerarJSON } from "./ia.mjs";
import { CLUBES } from "./clubes.mjs";

const IDS_CLUBES = Object.keys(CLUBES).join(", ");
const hora = (d) => d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

const SISTEMA_ESCOLHA = `Você é o editor-chefe do @toquedeprimeira, perfil nacional de futebol no Instagram (reels narrados).
Público: qualquer brasileiro que gosta de futebol, de todas as torcidas. Tom confiável e com energia, nunca meme nem deboche.
Sua tarefa: entre as notícias das últimas horas, escolher as que mais rendem um reel agora (alcance, envio entre amigos, comentário).

Pesa a favor:
- fato novo e confirmado, ou apuração de veículo grande atribuída a ele (mercado: contratação, saída, técnico, renovação);
- clubes de massa (Flamengo, Corinthians, Palmeiras, São Paulo, Vasco, Grêmio, Inter, Cruzeiro, Atlético-MG, Santos, Botafogo, Fluminense, Bahia), Seleção Brasileira, brasileiros no exterior, craques mundiais (Messi, Cristiano Ronaldo, Mbappé, Vini Jr., Neymar), Libertadores, Copa do Mundo, Champions League;
- resultado com placar marcante, recorde, número curioso, decisão;
- muitos veículos dando o mesmo assunto ("ecos" alto = assunto quente).
Pesa contra:
- assunto já postado (mesmo fato, mesmo que com outras palavras) — veja o histórico;
- mais de 2 posts do mesmo clube no dia (veja a contagem);
- fofoca, vida pessoal, polêmica sem fato, briga de torcida, violência, morte, acidente, aposta e casa de apostas;
- outros esportes (Fórmula 1, NBA, tênis, vôlei, MMA), futebol de base sem repercussão, ligas obscuras;
- página só de vídeo ou galeria de fotos ("melhores momentos", "veja fotos", "assista").

Responda só JSON: {"escolhas":[{"i":<número da notícia>,"nota":<0 a 10>,"chave":"<fato em slug curto, ex.: flamengo-rui-borges-tecnico>","clubes":["<ids>"],"motivo":"<uma frase>"}]}
Até 5 escolhas, da melhor para a pior. Ids de clube válidos: ${IDS_CLUBES}.`;

/** Escolhe as melhores notícias para o próximo reel. `historico`: posts recentes {titulo, chave, clubes, quando} */
export async function escolher(candidatas, historico = []) {
  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const contagem = {};
  for (const h of historico)
    if (new Date(h.quando).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) === hoje)
      for (const c of h.clubes ?? []) contagem[c] = (contagem[c] ?? 0) + 1;
  const pedido = [
    `Agora: ${hora(new Date())} (Brasília).`,
    "",
    "JÁ POSTADO (últimas 36 h):",
    historico.length ? historico.map((h) => `- [${h.chave}] ${h.titulo}`).join("\n") : "- nada",
    "",
    `POSTS POR CLUBE HOJE: ${Object.entries(contagem).map(([c, n]) => `${c} ${n}`).join(", ") || "nenhum"}`,
    "",
    "NOTÍCIAS:",
    ...candidatas.map((c, i) => `${i}. [${hora(c.quando)} · ${c.veiculo}${c.ecos ? ` · ecos ${c.ecos}` : ""}] ${c.titulo}${c.resumo ? ` — ${c.resumo.slice(0, 220)}` : ""}`),
  ].join("\n");
  const r = await gerarJSON({ sistema: SISTEMA_ESCOLHA, pedido, temperatura: 0.3 });
  return (r.escolhas ?? [])
    .filter((e) => Number.isInteger(e.i) && candidatas[e.i])
    .map((e) => ({ ...e, item: candidatas[e.i], clubes: (e.clubes ?? []).filter((c) => CLUBES[c]) }));
}

const SISTEMA_ROTEIRO = `Você escreve o roteiro de um reel narrado do @toquedeprimeira (futebol, Instagram) a partir de UMA matéria.
O reel tem 25 a 35 segundos: uma voz lê as falas, e na tela aparecem um gancho fixo no topo, fotos e, às vezes, um quadro de dado.

REGRAS DE FATO (as mais importantes):
- Use SÓ fatos, nomes, números e datas que estão no texto da matéria. Nada de completar com memória.
- Informação de bastidor ou negociação é atribuída ao veículo: "segundo o ge", "de acordo com o UOL". Rumor nunca vira fato.
- Não invente citação. Se citar alguém, use as palavras da matéria.
- Nada de opinião sobre arbitragem, torcida rival, política ou aposta.

TOM: narrador de plantão esportivo, direto, frases curtas, português do Brasil falado. Sem gíria de meme, sem emoji, sem "galera".

FORMATO (escolha um):
- "PLANTÃO": notícia do dia, resultado, lesão, decisão, anúncio.
- "MERCADO": contratação, saída, proposta, renovação, técnico novo.
- "EM NÚMEROS": recorde ou estatística é o centro da notícia.

CAMPOS:
- formato, contexto (competição ou clube, até 22 caracteres, ex.: "Brasileirão", "Champions League", "Flamengo");
- time: id do clube principal da notícia (lista abaixo) ou null se não houver um. "selecao" SÓ quando a notícia é sobre a Seleção Brasileira (jogo, convocação, técnico da Seleção); notícia de competição, regulamento ou CBF sem clube central: null;
- gancho: 3 a 6 palavras, até 34 caracteres, o fato em si, forte e verdadeiro (ex.: "Mbappé passa Messi na Champions"). Sem ponto final, sem pergunta forçada;
- titulo: manchete completa para a legenda, até 90 caracteres;
- resumo: 1 ou 2 frases para a legenda do post;
- pergunta: pergunta curta para os comentários, até 42 caracteres (ex.: "Acertou na escolha?", "Quem ganha a final?");
- hashtags: 5 a 7, sem #, sem acento (ex.: futebol, palmeiras, brasileirao);
- busca_principal: nome completo e inequívoco da pessoa central da notícia (jogador, técnico, dirigente) como no título da Wikipédia, nunca só o primeiro nome ou apelido comum ("André Trindade", não "André"; "Paulo Henrique Ganso", não "Ganso"). Se a matéria só traz o apelido, use o nome completo que você tiver certeza que é dessa pessoa; sem certeza, use o apelido mesmo. Sem pessoa central (regulamento, sorteio, tabela), o nome oficial da competição ou entidade ("Copa do Brasil", "Confederação Brasileira de Futebol");
- blocos: 4 ou 5. Cada bloco: {"fala": "...", "busca": "...", "dado": {...} ou null}
  - fala: 1 ou 2 frases, até 200 caracteres. O 1º bloco já entrega a notícia (quem, o quê). O último diz o que vem agora (próximo jogo, prazo, decisão). Total de 65 a 95 palavras somando as falas;
  - busca: quem a FOTO desse trecho deve mostrar: nome completo e inequívoco de uma pessoa do futebol citada na matéria (mesma regra do busca_principal) ou o nome oficial de um estádio, competição ou entidade ("Copa do Brasil", "FIFA"). Se o trecho fala de alguém de fora do futebol (juiz, advogado, político) ou de algo abstrato (dinheiro, contrato, tabela), repita o busca_principal. Nunca time genérico, nunca "torcida";
  - dado (no máximo 2 no reel, só com números da matéria). Tipos:
    {"tipo":"placar","casa":"PALMEIRAS","fora":"TOLUCA","golsCasa":"2","golsFora":"1","casaId":"palmeiras","foraId":"toluca","rotulo":"Copa Intercontinental"}
    {"tipo":"numero","valor":"19","rotulo":"gols na temporada"}
    {"tipo":"comparacao","a":{"valor":"10","rotulo":"estrangeiros antes"},"b":{"valor":"16","rotulo":"a partir de 2027"}}
    {"tipo":"troca","de":"Sporting","para":"Flamengo"}
    {"tipo":"lista","titulo":"Na mira","itens":["Dudu","Scarpa"]}  (até 4 itens curtos)
Ids de clube válidos (casaId, foraId, time): ${IDS_CLUBES}. Clube fora da lista: id null.

Se a matéria não tiver fato suficiente para um reel honesto, responda {"recusar": "<motivo>"}.
Responda só JSON.`;

/** Escreve o roteiro (pauta) a partir da matéria lida */
export async function escrever(item, materia, aviso = "") {
  const pedido = [
    `Veículo: ${item.veiculo}`,
    `Publicada: ${item.quando.toISOString()}`,
    `Título: ${materia.titulo || item.titulo}`,
    `Linha fina: ${materia.linhaFina || item.resumo}`,
    "",
    "Texto:",
    (materia.texto || item.resumo).slice(0, 9000),
    ...(aviso ? ["", `ATENÇÃO: uma versão anterior deste roteiro foi reprovada pelo checador de fatos: ${aviso}. Tire ou corrija essas afirmações; escreva só o que está no texto acima.`] : []),
  ].join("\n");
  const p = await gerarJSON({ sistema: SISTEMA_ROTEIRO, pedido, temperatura: 0.5 });
  if (p.recusar) throw new Error(`roteiro recusado: ${p.recusar}`);
  return validar(p, `${materia.titulo} ${materia.linhaFina} ${materia.texto} ${item.titulo} ${item.resumo}`, item);
}

const corta = (s, n) => {
  s = String(s ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  // corta na palavra e nunca deixa conectivo pendurado no fim ("…confirma técnico e")
  let c = s.slice(0, n + 1).replace(/\s+\S*$/, "");
  while (/\s(e|ou|de|do|da|dos|das|o|a|os|as|em|no|na|nos|nas|com|para|pra|por|que|sem|ao|à|um|uma|seu|sua|após|contra|sobre)$/i.test(c)) c = c.replace(/\s+\S+$/, "");
  return c.replace(/[,;:–-]$/, "").trim();
};
const digitos = (s) => String(s ?? "").match(/\d+([.,]\d+)?/g) ?? [];

/** Confere e ajeita o roteiro: tamanhos, ids de clube e números que precisam estar na matéria */
export function validar(p, fonteTexto, item) {
  const formatos = ["PLANTÃO", "MERCADO", "EM NÚMEROS"];
  const formato = formatos.includes(String(p.formato).toUpperCase()) ? String(p.formato).toUpperCase() : "PLANTÃO";
  const clube = (id) => (id && CLUBES[id] ? id : null);
  const numeroNaMateria = (v) => digitos(v).every((d) => fonteTexto.includes(d) || fonteTexto.includes(d.replace(".", ",")));
  let dados = 0;
  const blocos = (p.blocos ?? []).slice(0, 5).map((b) => {
    let dado = b.dado && typeof b.dado === "object" ? { ...b.dado } : null;
    if (dado) {
      const valores = [dado.valor, dado.golsCasa, dado.golsFora, dado.a?.valor, dado.b?.valor].filter((x) => x != null);
      const ok =
        dados < 2 &&
        ["placar", "numero", "comparacao", "troca", "lista"].includes(dado.tipo) &&
        valores.every(numeroNaMateria) &&
        (dado.tipo !== "placar" || (dado.casa && dado.fora && dado.golsCasa != null && dado.golsFora != null)) &&
        (dado.tipo !== "lista" || (Array.isArray(dado.itens) && dado.itens.length)) &&
        (dado.tipo !== "troca" || (dado.de && dado.para));
      if (!ok) dado = null;
      else {
        dados++;
        if (dado.tipo === "placar") Object.assign(dado, { casaId: clube(dado.casaId), foraId: clube(dado.foraId), casa: corta(dado.casa, 14).toUpperCase(), fora: corta(dado.fora, 14).toUpperCase() });
        if (dado.tipo === "lista") dado.itens = dado.itens.slice(0, 4).map((x) => corta(x, 26));
        if (dado.rotulo) dado.rotulo = corta(dado.rotulo, 40);
      }
    }
    return { fala: corta(b.fala, 230), busca: corta(b.busca, 60), dado };
  });
  if (blocos.length < 3 || blocos.some((b) => b.fala.length < 15)) throw new Error("roteiro curto demais");
  const palavras = blocos.reduce((n, b) => n + b.fala.split(/\s+/).length, 0);
  if (palavras < 45 || palavras > 130) throw new Error(`roteiro com ${palavras} palavras (fora de 45–130)`);
  return {
    formato,
    contexto: corta(p.contexto, 22),
    time: clube(p.time),
    gancho: corta(p.gancho, 38),
    titulo: corta(p.titulo || item.titulo, 100),
    resumo: corta(p.resumo, 300),
    pergunta: corta(p.pergunta, 48),
    hashtags: [...new Set(["futebol", ...(p.hashtags ?? []).map((h) => String(h).replace(/[#\s]/g, "").toLowerCase())])].filter(Boolean).slice(0, 8),
    busca_principal: corta(p.busca_principal, 60),
    fontes: item.veiculo,
    velocidade: formato === "PLANTÃO" ? "+14%" : "+12%",
    blocos,
  };
}

const SISTEMA_REVISAO = `Você é o checador de fatos do @toquedeprimeira. Recebe o texto de uma matéria e o roteiro de um reel feito a partir dela.
Marque como problema qualquer afirmação do roteiro (falas, gancho, dados) que NÃO esteja no texto: nome, número, data, placar,
clube, competição, citação ou rumor apresentado como fato. Também é problema erro de digitação ou palavra deformada que o narrador vai ler em voz alta (ex.: "sul-africanana"). Paráfrase fiel não é problema.
Responda só JSON: {"ok": true|false, "problemas": ["<trecho do roteiro> — <por quê>"]}`;

/** Checagem final: cada afirmação do roteiro precisa estar na matéria. Lança erro se reprovar. */
export async function revisar(pauta, materia) {
  const roteiro = [
    `Gancho: ${pauta.gancho}`,
    ...pauta.blocos.map((b, i) => `Fala ${i + 1}: ${b.fala}${b.dado ? ` | dado: ${JSON.stringify(b.dado)}` : ""}`),
  ].join("\n");
  const r = await gerarJSON({
    sistema: SISTEMA_REVISAO,
    pedido: `MATÉRIA:\n${materia.titulo}\n${materia.linhaFina}\n${materia.texto.slice(0, 9000)}\n\nROTEIRO:\n${roteiro}`,
    temperatura: 0,
  });
  if (r.ok === false || r.problemas?.length) throw new Error(`checagem reprovou: ${(r.problemas ?? []).join("; ").slice(0, 300)}`);
}
