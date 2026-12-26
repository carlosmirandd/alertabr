// Servidor local sem dependências: serve site/ do jeito que o Cloudflare Pages serve (página do aplicativo para endereços como /rj/niteroi) e roda as funções de functions/api.
// Uso: npm run dev [porta]. Em localhost os dados vêm da pasta amostra/ (um dia de verdade, 25/12/2026); com ?feed=1 vêm do ar.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = fileURLToPath(new URL("../site/", import.meta.url)), FUNCOES = fileURLToPath(new URL("../functions/api/", import.meta.url)), AMOSTRA = fileURLToPath(new URL("../amostra/", import.meta.url)), PORTA = +process.argv[2] || 8788;
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".pbf": "application/x-protobuf" };
const le = (p) => readFile(join(RAIZ, p)).catch(() => null);
createServer(async (req, res) => {
  const u = new URL(req.url, "http://" + (req.headers.host || "localhost"));
  try {
    if (u.pathname.startsWith("/api/dados/")) { const b = await readFile(AMOSTRA + u.pathname.slice(11).replace(/[^a-z.]/g, "")).catch(() => null); res.writeHead(b ? 200 : 404, { "content-type": TIPOS[".json"], "cache-control": "no-store" }); return res.end(b || "{}"); } // no ar, a função lê do R2
    if (u.pathname.startsWith("/api/")) {
      const nome = u.pathname.slice(5).replace(/[^a-z]/g, ""), mod = await import(pathToFileURL(join(FUNCOES, nome + ".js")).href), r = await mod.onRequestGet({ request: new Request(u.href), env: process.env });
      res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer()));
    }
    let p = normalize(decodeURIComponent(u.pathname)).replace(/^([/\\])+/, ""); if (!p || /[/\\]$/.test(p)) p += "index.html"; if (p.includes("..")) { res.writeHead(400); return res.end(); }
    let b = await le(p); if (!b && !extname(p)) { b = await le(p + ".html"); p = "index.html"; b ||= await le(p); } // /sobre é sobre.html; /rj/niteroi é o aplicativo
    if (!b) { res.writeHead(404, { "content-type": TIPOS[".txt"] }); return res.end("não encontrado"); }
    res.writeHead(200, { "content-type": TIPOS[extname(p)] || "application/octet-stream", "cache-control": "no-store" }); res.end(b);
  } catch (e) { res.writeHead(500, { "content-type": TIPOS[".txt"] }); res.end(String((e && e.message) || e)); }
}).listen(PORTA, () => console.log("AlertaBR em http://localhost:" + PORTA));
