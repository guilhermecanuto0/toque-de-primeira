// Cliente do Gemini com chave reserva: se a principal ficar sem cota (429) ou for recusada (401/403),
// a mesma chamada vai pela GEMINI_API_KEY_RESERVA. Modelos em GEMINI_MODELS, do preferido ao reserva.
import "./env.mjs";
import { GoogleGenAI } from "@google/genai";

const semCota = (e) => /429|RESOURCE_EXHAUSTED|quota|401|403|API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(String(e?.message ?? e));
export const MODELOS = (process.env.GEMINI_MODELS || "gemini-3.5-flash,gemini-3.5-flash-lite,gemini-2.5-flash").split(",").map((m) => m.trim()).filter(Boolean);

/** Gera JSON com o Gemini: tenta cada chave e cada modelo; devolve o objeto já lido */
export async function gerarJSON({ sistema, pedido, temperatura = 0.6 }) {
  const chaves = [...new Set([process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_RESERVA].map((k) => k?.trim()).filter(Boolean))];
  if (!chaves.length) throw new Error("Defina GEMINI_API_KEY");
  let erro, real;
  // duas rodadas: um pico de 503/429 costuma passar em poucos segundos
  for (let rodada = 0; rodada < 2; rodada++) {
    if (rodada) await new Promise((ok) => setTimeout(ok, 20000));
    for (const modelo of MODELOS)
    for (const chave of chaves) {
      try {
        const ia = new GoogleGenAI({ apiKey: chave, apiVersion: "v1beta" });
        const r = await ia.models.generateContent({
          model: modelo,
          contents: pedido,
          config: { systemInstruction: sistema, responseMimeType: "application/json", temperature: temperatura },
        });
        const txt = r.text?.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
        return JSON.parse(txt);
      } catch (e) {
        erro = e;
        if (!semCota(e) && !(e instanceof SyntaxError) && !/503|500|404|NOT_FOUND|no longer available|UNAVAILABLE|overloaded/i.test(String(e?.message))) throw e;
        if (!/no longer available|NOT_FOUND/i.test(String(e?.message))) real = e; // o 404 do modelo velho não esconde o erro de verdade
      }
    }
  }
  throw real ?? erro;
}
