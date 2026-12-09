// Lê reels/.env (local) sem sobrescrever o que já veio do ambiente (no GitHub, os secrets)
import { existsSync, readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const arq = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env");
if (existsSync(arq))
  for (const linha of readFileSync(arq, "utf8").split("\n")) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
