// Cores dos clubes para o destaque do reel (barra, etiqueta, palavra falada, dados).
// Cada cor é a versão da cor do clube que se LÊ sobre o preto do layout: verde do Palmeiras clareado, azul do
// Cruzeiro clareado etc. Clube preto e branco usa branco (e a palavra falada volta para a cor da marca, senão some).
// A MARCA (raio, "PRIMEIRA", selo "Siga") nunca muda de cor: amarelo neutro, que não é de nenhum clube grande.
export const MARCA = "#FFD400";

const VERDE = "#2DBE5C";
const VERMELHO = "#F2283A";
const BRANCO = "#FFFFFF";
const AZUL = "#3D8BFF";
const AMARELO = "#FFD400";
const GRENA = "#D33C5E";

export const CLUBES = {
  // Série A e grandes do Brasil
  flamengo: { nome: "Flamengo", cor: VERMELHO },
  palmeiras: { nome: "Palmeiras", cor: VERDE },
  corinthians: { nome: "Corinthians", cor: BRANCO },
  "sao-paulo": { nome: "São Paulo", cor: VERMELHO },
  santos: { nome: "Santos", cor: BRANCO },
  vasco: { nome: "Vasco", cor: BRANCO },
  botafogo: { nome: "Botafogo", cor: BRANCO },
  fluminense: { nome: "Fluminense", cor: GRENA },
  gremio: { nome: "Grêmio", cor: "#4FB3F0" },
  internacional: { nome: "Internacional", cor: VERMELHO },
  cruzeiro: { nome: "Cruzeiro", cor: AZUL },
  "atletico-mg": { nome: "Atlético-MG", cor: BRANCO },
  "athletico-pr": { nome: "Athletico-PR", cor: VERMELHO },
  bahia: { nome: "Bahia", cor: AZUL },
  fortaleza: { nome: "Fortaleza", cor: AZUL },
  ceara: { nome: "Ceará", cor: BRANCO },
  sport: { nome: "Sport", cor: VERMELHO },
  vitoria: { nome: "Vitória", cor: VERMELHO },
  bragantino: { nome: "Bragantino", cor: VERMELHO },
  coritiba: { nome: "Coritiba", cor: VERDE },
  goias: { nome: "Goiás", cor: VERDE },
  juventude: { nome: "Juventude", cor: VERDE },
  chapecoense: { nome: "Chapecoense", cor: VERDE },
  "america-mg": { nome: "América-MG", cor: VERDE },
  mirassol: { nome: "Mirassol", cor: AMARELO },
  cuiaba: { nome: "Cuiabá", cor: AMARELO },
  remo: { nome: "Remo", cor: AZUL },
  paysandu: { nome: "Paysandu", cor: "#4FB3F0" },
  selecao: { nome: "Seleção", cor: AMARELO },
  // exterior (os que mais aparecem)
  "real-madrid": { nome: "Real Madrid", cor: BRANCO },
  barcelona: { nome: "Barcelona", cor: GRENA },
  psg: { nome: "PSG", cor: AZUL },
  bayern: { nome: "Bayern", cor: VERMELHO },
  slavia: { nome: "Slavia Praga", cor: VERMELHO },
  liverpool: { nome: "Liverpool", cor: VERMELHO },
  arsenal: { nome: "Arsenal", cor: VERMELHO },
  chelsea: { nome: "Chelsea", cor: AZUL },
  "manchester-city": { nome: "Manchester City", cor: "#6CC3F5" },
  "manchester-united": { nome: "Manchester United", cor: VERMELHO },
  juventus: { nome: "Juventus", cor: BRANCO },
  milan: { nome: "Milan", cor: VERMELHO },
  inter: { nome: "Inter de Milão", cor: AZUL },
  "al-hilal": { nome: "Al-Hilal", cor: AZUL },
  "al-nassr": { nome: "Al-Nassr", cor: AMARELO },
  "inter-miami": { nome: "Inter Miami", cor: "#F7B5CD" },
  toluca: { nome: "Toluca", cor: VERMELHO },
  "mamelodi-sundowns": { nome: "Mamelodi Sundowns", cor: AMARELO },
  argentina: { nome: "Argentina", cor: "#75AADB" },
  uruguai: { nome: "Uruguai", cor: "#75AADB" },
};

/** Luminância relativa (WCAG) */
function lum(hex) {
  const [r, g, b] = hex.replace("#", "").match(/../g).map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Cor do texto sobre um fundo da cor dada (preto ou branco, o que contrastar mais) */
export const textoSobre = (hex) => (lum(hex) > 0.28 ? "#0B0F0C" : "#FFFFFF");

export const corDoClube = (id) => (id && CLUBES[id] ? CLUBES[id].cor : MARCA);

/**
 * Cores do reel a partir do time da matéria.
 * Sem time (curiosidade geral, quiz): tudo na cor da marca.
 * @param {string|undefined} time id em CLUBES
 */
export function coresDoReel(time) {
  const acento = corDoClube(time);
  const branco = lum(acento) > 0.9;
  return {
    acento,
    sobreAcento: textoSobre(acento),
    // palavra falada: branco não destaca sobre legenda branca, então clube P&B usa a cor da marca
    fala: branco ? MARCA : acento,
  };
}
