// Deixa o site pronto para publicar: escreve no service worker a lista e a versão dos arquivos, no index.html os módulos que o navegador
// já pode ir baixando, o mapa do site para os buscadores e o que a prévia do link usa. Rode sempre que mexer em site/, antes do commit: o npm test reclama se faltar. Uso: npm run prepara (ou node scripts/prepara.mjs --confere, que só olha)
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs"; import { createHash } from "node:crypto"; import { join, dirname, posix } from "node:path"; import { fileURLToPath } from "node:url";
import { SITE } from "../site/js/titulos.js";
const PASTA = join(dirname(fileURLToPath(import.meta.url)), "../site"), confere = process.argv.includes("--confere"), le = (p) => readFileSync(join(PASTA, p)), texto = (p) => le(p).toString("utf8"), mudou = [];
const escreve = (p, novo) => { if (existsSync(join(PASTA, p)) && texto(p) === novo) return; mudou.push(p); if (!confere) writeFileSync(join(PASTA, p), novo); };
const arvore = (p) => readdirSync(join(PASTA, p), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? arvore(posix.join(p, d.name)) : d.name === "404.html" ? [] : [posix.join(p, d.name)])).sort(); // as 404.html das pastas só existem para arquivo que falta responder 404, e não a página inicial
const resumo = (l, troca = {}) => { const h = createHash("sha256"); for (const p of l) h.update(p).update("\0").update(troca[p] ?? le(p)).update("\0"); return h.digest("hex").slice(0, 10); };

// o endereço do site, escrito uma vez só (js/titulos.js)
const comSite = (t) => t.replace(/(rel="canonical" href="|property="og:(?:url|image)" content="|^Sitemap: )https:\/\/[^/"\s]+/gm, "$1" + SITE);
for (const p of ["sobre.html", "privacidade.html", "robots.txt"]) escreve(p, comSite(texto(p)));

// módulos que o app.js importa de saída (os que ele só busca depois, como os mapas, ficam de fora)
const vistos = new Set(); (function segue(p) { if (vistos.has(p)) return; vistos.add(p); for (const [, q] of texto(p).matchAll(/^\s*(?:import|export)[^"'\n]*?from\s*["'](\.[^"']+)["']/gm)) segue(posix.join(posix.dirname(p), q)); })("js/app.js");
const pre = [...vistos].filter((p) => p !== "js/app.js").sort().map((p) => `<link rel="modulepreload" href="/${p}">`).join("\n");
const index = comSite(texto("index.html")).replace(/<!--modulos-->[\s\S]*?(<!--\/modulos-->)/, `<!--modulos-->\n${pre}\n$1`); escreve("index.html", index);

// a casca: tudo o que é preciso para abrir sem internet, menos o anúncio
const PAGINAS = { "sobre.html": "/sobre", "privacidade.html": "/privacidade" }, casca = ["index.html", "sobre.html", "privacidade.html", "estilo.css", "pagina.css", "manifest.webmanifest", ...arvore("js").filter((p) => p !== "js/anuncio.js"), "data/cidades.json", "fonts/overpass.woff2", "icons/favicon.svg", "icons/icon-192.png"].filter((p) => existsSync(join(PASTA, p)));
const daMalha = [...arvore("malha"), ...arvore("data"), ...arvore("fonts"), ...arvore("vendor"), ...arvore("icons")];
const enderecos = casca.map((p) => (p === "index.html" ? "/" : PAGINAS[p] || "/" + p));
escreve("sw.js", texto("sw.js").replace(/const CASCA = .*/, `const CASCA = "alertabr-casca-${resumo(casca, { "index.html": index })}", MALHA = "alertabr-malha-${resumo(daMalha)}", DADOS = "alertabr-dados";`).replace(/const ARQUIVOS = .*/, `const ARQUIVOS = ${JSON.stringify(enderecos)};`)
  .replace(/const RESERVA = .*/, `const RESERVA = ${JSON.stringify([...["vizinhos.json", "risco.json", "estacoes.json", "busca/indice.json"].map((p) => "/data/" + p), ...arvore("malha").filter((p) => /^malha\/[1-4]\//.test(p)).map((p) => "/" + p)])};`)); // a reserva é o mapa do país inteiro (~700 KB), guardado com a página já em pé

// mapa do site: o país, os estados, os guias e os 5.570 municípios
const { GUIA, ORDEM } = await import("../site/js/guia-dados.js"), L = await import("../site/js/lugares.js"); L.instala(JSON.parse(texto("data/cidades.json")));
const ufs = Object.keys(L.SIGLA).map((u) => L.caminhoUf(+u)), muns = Array.from({ length: L.total() }, (_, i) => L.caminho(i)), url = (p, f) => `<url><loc>${SITE}${p}</loc><changefreq>${f}</changefreq></url>`;
escreve("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[url("/", "hourly"), ...["enchentes", "fogo", "tremores"].map((c) => url("/?mapa=" + c, "hourly")), url("/guia", "monthly"), ...ORDEM.map((r) => url("/guia/" + GUIA[r].slug, "monthly")), url("/sobre", "monthly"), url("/privacidade", "yearly"), ...ufs.map((p) => url(p, "hourly")), ...muns.map((p) => url(p, "hourly"))].join("\n")}\n</urlset>\n`);

// prévia do link (functions/[pagina]): só os endereços dos estados, das cidades e do guia passam pela função; o resto é arquivo parado, sem limite de acessos
escreve("_routes.json", JSON.stringify({ version: 1, include: ["/api/*", "/guia/*", ...ufs.map((p) => p + "/*")], exclude: [] }) + "\n");
escreve("../shared/nomes.mjs", "// Gerado por scripts/prepara.mjs a partir de site/data/cidades.json: os nomes dos municípios de cada estado, para a prévia do link.\nexport const NOMES = {\n" + L.UFS.map((u) => `  ${L.SIGLA[u]}: ${JSON.stringify(L.daUf(u).map(L.nome).join("|"))},`).join("\n") + "\n};\n");

if (confere && mudou.length) { console.error("Falta rodar npm run prepara: " + mudou.join(", ")); process.exit(1); }
console.log(mudou.length ? "Atualizado: " + mudou.join(", ") : "Nada mudou.");
