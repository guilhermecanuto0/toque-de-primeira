// Narração grátis por blocos (vozes neurais da Microsoft via edge-tts) com o tempo de cada palavra.
// Cada bloco vira um trecho de áudio; os trechos são unidos com uma pausa curta.
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const VOZ_PADRAO = process.env.CORREIO_VOZ || "pt-BR-AntonioNeural";
const VELOCIDADE = process.env.CORREIO_VOZ_VELOCIDADE || "+8%";
const PAUSA = 0.28; // segundos entre blocos

const dur = (f) =>
  Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).stdout.toString().trim());

/** A voz devolve as palavras sem pontuação: recupera vírgulas, pontos e interrogações do texto original */
function pontuar(texto, palavras) {
  let cur = 0;
  return palavras.map((p) => {
    const i = texto.indexOf(p.w, cur);
    if (i < 0) return p;
    let fim = i + p.w.length;
    while (fim < texto.length && /[.,;:!?…»”"')]/.test(texto[fim])) fim++;
    cur = fim;
    return { ...p, w: texto.slice(i, fim) };
  });
}

/**
 * @param {string[]} falas texto de cada bloco
 * @param {string} dir pasta de saída (recebe narracao.wav)
 * @returns {Promise<{arquivo:string, duracao:number, blocos:{inicio:number, fim:number, palavras:{w:string,s:number,e:number}[]}[]}>}
 */
export async function narrar(falas, dir, voz = VOZ_PADRAO, velocidade = VELOCIDADE, tom = "") {
  const tmp = path.join(dir, "voz");
  await mkdir(tmp, { recursive: true });
  const blocos = [];
  const partes = [];
  let t = 0.15; // pequena entrada antes da primeira palavra
  for (let i = 0; i < falas.length; i++) {
    const txt = path.join(tmp, `b${i}.txt`);
    const mp3 = path.join(tmp, `b${i}.mp3`);
    const js = path.join(tmp, `b${i}.json`);
    await writeFile(txt, falas[i]);
    let ok = false;
    for (let tentativa = 0; tentativa < 3 && !ok; tentativa++) {
      const r = spawnSync("python3", [path.join(HERE, "voz_edge.py"), txt, mp3, js, voz, velocidade, tom], { encoding: "utf8" });
      ok = r.status === 0;
      if (!ok) console.warn(`  (voz falhou no bloco ${i + 1}: ${(r.stderr || "").trim().split("\n").pop()})`);
    }
    if (!ok) throw new Error("Não foi possível gerar a narração");
    const palavras = pontuar(falas[i], JSON.parse(await readFile(js, "utf8"))).map((p) => ({ w: p.w, s: +(p.s + t).toFixed(3), e: +(p.e + t).toFixed(3) }));
    // mesmo formato de todos os trechos (o concat do ffmpeg exige)
    const wav = path.join(tmp, `b${i}.wav`);
    spawnSync("ffmpeg", ["-v", "error", "-y", "-i", mp3, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", wav]);
    const d = dur(wav);
    blocos.push({ inicio: +t.toFixed(3), fim: +(t + d).toFixed(3), palavras });
    partes.push(wav);
    t += d + PAUSA;
  }
  // une os trechos com silêncio entre eles
  const lista = path.join(tmp, "lista.txt");
  const silencio = path.join(tmp, "pausa.wav");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", String(PAUSA), "-c:a", "pcm_s16le", silencio]);
  const entrada = path.join(tmp, "entrada.wav");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "0.15", "-c:a", "pcm_s16le", entrada]);
  const itens = [entrada, ...partes.flatMap((p, i) => (i < partes.length - 1 ? [p, silencio] : [p]))];
  await writeFile(lista, itens.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"));
  const arquivo = path.join(dir, "narracao.wav");
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-ar", "48000", "-ac", "1", arquivo]);
  if (r.status !== 0) throw new Error("Falha ao juntar a narração: " + r.stderr?.toString().slice(0, 200));
  return { arquivo, duracao: +dur(arquivo).toFixed(2), blocos };
}
