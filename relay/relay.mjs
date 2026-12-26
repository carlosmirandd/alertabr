#!/usr/bin/env node
// Roda o coletor UMA vez neste computador e grava os arquivos em disco, para desenvolver o site com dados de agora.
//   npm run semente                          grava em amostra/, a pasta que o npm run dev usa
//   node relay/relay.mjs --out outra/pasta
// No ar, quem faz isto de 5 em 5 minutos é a Cloudflare (worker.mjs).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { rodada } from "./etapas.mjs";

const i = process.argv.indexOf("--out"), PASTA = (i > 0 && process.argv[i + 1]) || fileURLToPath(new URL("../amostra", import.meta.url)), mem = new Map();
mkdirSync(PASTA, { recursive: true });
const chao = {
  st: { get: async (k) => mem.get(k), put: async (k, v) => { mem.set(k, v); }, delete: async (k) => mem.delete(k) },
  le: async (k) => { try { return JSON.parse(readFileSync(join(PASTA, k), "utf8")); } catch (e) { return null; } },
  grava: async (k, corpo) => writeFileSync(join(PASTA, k), JSON.stringify(corpo)),
};
while (await rodada(chao));
console.log("arquivos em " + PASTA);
process.exit(0);
