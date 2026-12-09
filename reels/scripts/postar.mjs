// Publica o reel no Instagram @toquedeprimeira via WoopSocial (mesma integração do moqueca, Correio e Vargem).
// Só posta no perfil conectado com o @ exato de PERFIL: nunca em outro perfil da mesma conta do WoopSocial.
import "./env.mjs";
import { readFile } from "fs/promises";
import path from "path";
import { spawnSync } from "child_process";

const API = "https://api.woopsocial.com/v1";
export const PERFIL = (process.env.WOOPSOCIAL_IG_TOQUE || "toquedeprimeira").replace(/^@/, "").toLowerCase();

async function woop(p, init = {}) {
  const res = await fetch(`${API}${p}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.WOOPSOCIAL_API_KEY?.trim()}`, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(180000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`WoopSocial ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function upload(projectId, buf, name, type) {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buf)], { type }), name);
  // o WoopSocial às vezes devolve 502 no envio: repetir o envio da mídia não publica nada
  for (let t = 1; ; t++) {
    try {
      return (await woop(`/media?projectId=${projectId}`, { method: "POST", body: form })).mediaId;
    } catch (e) {
      if (t >= 4 || /WoopSocial 4\d\d/.test(e.message)) throw e;
      console.warn(`  (envio de ${name} falhou: ${e.message.slice(0, 60)}; tentando de novo)`);
      await new Promise((ok) => setTimeout(ok, t * 15000));
    }
  }
}

/** Conta do Instagram @toquedeprimeira no WoopSocial ({projectId, account}) */
export async function contaToque() {
  if (!process.env.WOOPSOCIAL_API_KEY) throw new Error("Defina WOOPSOCIAL_API_KEY");
  const projects = await woop("/projects");
  const projetos = process.env.WOOPSOCIAL_PROJECT_ID ? [{ id: process.env.WOOPSOCIAL_PROJECT_ID }] : projects;
  const vistos = [];
  for (const p of projetos) {
    const accounts = await woop(`/social-accounts?projectId=${p.id}`);
    const ig = accounts.filter((x) => x.platform === "INSTAGRAM" && x.status === "CONNECTED");
    vistos.push(...ig.map((x) => "@" + x.username));
    const account = ig.find((x) => String(x.username ?? "").replace(/^@/, "").toLowerCase() === PERFIL);
    if (account) return { projectId: p.id, account };
  }
  throw new Error(`@${PERFIL} não está conectado no WoopSocial (conectados: ${vistos.join(", ") || "nenhum"})`);
}

/** Envia o vídeo como reel e publica na hora. Devolve o id do post no WoopSocial. */
export async function publicar({ video, legenda }) {
  const { projectId, account } = await contaToque();
  // capa = primeiro frame (etiqueta + gancho + foto)
  const capa = video.replace(/\.mp4$/, "-capa.jpg");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", "0.05", "-i", video, "-frames:v", "1", "-q:v", "2", capa]);
  const [videoId, capaId] = await Promise.all([
    upload(projectId, await readFile(video), path.basename(video), "video/mp4"),
    upload(projectId, await readFile(capa), path.basename(capa), "image/jpeg"),
  ]);
  const post = await woop("/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: [{ text: legenda, media: [{ type: "MEDIA_LIBRARY", mediaId: videoId }] }],
      schedule: { type: "PUBLISH_NOW" },
      autoDeleteMediaAfterPublish: true,
      // o Instagram às vezes demora a processar o vídeo: o WoopSocial tenta de novo 15 e 30 min depois
      retryPolicy: { maxRetries: 2, delaySeconds: 900 },
      socialAccounts: [{ platform: "INSTAGRAM", socialAccountId: account.id, postType: "REEL", cover: { type: "MEDIA_LIBRARY", mediaId: capaId } }],
    }),
  });
  console.log(`✔ reel enviado em @${account.username} (post ${post.id})`);
  return post.id;
}

if (process.argv[1]?.endsWith("postar.mjs") && process.argv[2] === "--conferir") {
  const { account } = await contaToque();
  console.log(`✔ @${account.username} conectado no WoopSocial`);
}
