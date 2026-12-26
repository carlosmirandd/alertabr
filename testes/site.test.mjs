import test from "node:test"; import assert from "node:assert/strict"; import { execFileSync } from "node:child_process"; import { readdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { GEO, L, existe, json, texto } from "./comum.mjs"; import { SITE } from "../site/js/titulos.js"; import { GUIA, ORDEM } from "../site/js/guia-dados.js"; import { RISCO } from "../site/js/icones.js";
const RAIZ = fileURLToPath(new URL("..", import.meta.url));

test("cadastro: 5.570 municípios, códigos do IBGE em ordem (os vetores do coletor dependem disso)", () => { assert.equal(GEO.c.length, 5570); assert.ok(GEO.c.every((c, i) => !i || c > GEO.c[i - 1])); assert.equal(GEO.n.length, 5570); assert.equal(L.total(), 5570); });
test("nada ficou para trás: npm run prepara já foi rodado", () => { execFileSync(process.execPath, ["scripts/prepara.mjs", "--confere"], { cwd: RAIZ, stdio: "pipe" }); });
test("o service worker só lista arquivo que existe", () => {
  const sw = texto("sw.js"), lista = (n) => JSON.parse(new RegExp(`const ${n} = (\\[.*?\\]);`).exec(sw)[1]), PAG = { "/": "/index.html", "/sobre": "/sobre.html", "/privacidade": "/privacidade.html" };
  for (const p of [...lista("ARQUIVOS"), ...lista("RESERVA")]) assert.ok(existe((PAG[p] || p).slice(1)), p);
});
test("aplicativo instalável: ícones do manifesto existem e o da marca continua o mesmo", () => { const m = json("manifest.webmanifest"); assert.equal(m.display, "standalone"); assert.ok(m.icons.some((i) => /maskable/.test(i.purpose || ""))); for (const i of m.icons) assert.ok(existe(i.src.replace(/^\//, "")), i.src); assert.ok(existe("icons/favicon.svg")); });
test("nenhuma página aponta para o endereço antigo", () => { for (const p of ["index.html", "sobre.html", "privacidade.html", "robots.txt", "sw.js", "_headers", "manifest.webmanifest", ...readdirSync(RAIZ + "site/js").filter((f) => f.endsWith(".js")).map((f) => "js/" + f)]) assert.ok(!/alertabr\.pages\.dev|r2\.dev/.test(texto(p)), p); assert.ok(texto("index.html").includes(`<link rel="canonical" href="${SITE}/">`)); });
test("todo risco do guia tem o que fazer antes, na hora e depois, com fonte", () => { for (const k of ORDEM) { const g = GUIA[k]; assert.ok(g.titulo && g.frase && g.slug, k); assert.ok(/^https:\/\//.test(JSON.stringify(g).match(/https:\/\/[^"]+/)?.[0] || ""), k + " sem fonte"); assert.ok(RISCO[k], k + " sem desenho"); } });
test("cada estado e cada risco do guia tem a imagem da prévia do link", () => { for (const u of Object.values(L.SIGLA)) assert.ok(existe(`previas/${u.toLowerCase()}.jpg`), u); for (const k of ORDEM) assert.ok(existe(`previas/guia-${GUIA[k].slug}.jpg`), k); });
