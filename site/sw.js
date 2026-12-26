/* Service worker do AlertaBR: abre rápido, funciona sem internet e nunca mistura duas versões do site.
   - casca (página, estilo e módulos): vem inteira da cópia guardada; quando há versão nova, ela é baixada à parte e só entra quando a pessoa toca em "Atualizar" ou volta outro dia
   - malha, fontes, busca e desenhos: a cópia guardada, porque só mudam junto com a malha
   - avisos, rios, focos, tremores e notícias: sempre a rede; sem rede, a última leitura (a tela diz de que horas ela é)
   - previsão do tempo, endereços e imagens de satélite: nunca passam por aqui
   As três linhas abaixo são escritas por scripts/prepara.mjs. */
const CASCA = "alertabr-casca-acc1adee60", MALHA = "alertabr-malha-955df6244a", DADOS = "alertabr-dados";
const ARQUIVOS = ["/","/sobre","/privacidade","/estilo.css","/pagina.css","/manifest.webmanifest","/js/app.js","/js/avisos.js","/js/busca-ui.js","/js/busca.js","/js/cartao.js","/js/ceu.js","/js/config.js","/js/contatos.js","/js/dados.js","/js/fogo.js","/js/folha.js","/js/guia-dados.js","/js/guia.js","/js/icones.js","/js/lista.js","/js/lugar.js","/js/lugares.js","/js/mapa-2d.js","/js/mapa-comum.js","/js/mapa-ponto.js","/js/mapa.js","/js/mvt.js","/js/noticias.js","/js/pecas.js","/js/quando.js","/js/regua.js","/js/rios.js","/js/risco.js","/js/rotas.js","/js/satelite.js","/js/sol.js","/js/tela.js","/js/texto.js","/js/titulos.js","/js/tremores.js","/data/cidades.json","/fonts/overpass.woff2","/icons/favicon.svg","/icons/icon-192.png"];
const RESERVA = ["/data/vizinhos.json","/data/risco.json","/data/estacoes.json","/data/busca/indice.json","/malha/1/0/0.pbf","/malha/1/0/1.pbf","/malha/2/1/1.pbf","/malha/2/1/2.pbf","/malha/3/2/3.pbf","/malha/3/2/4.pbf","/malha/3/3/3.pbf","/malha/3/3/4.pbf","/malha/4/4/7.pbf","/malha/4/4/8.pbf","/malha/4/4/9.pbf","/malha/4/5/7.pbf","/malha/4/5/8.pbf","/malha/4/5/9.pbf","/malha/4/6/7.pbf","/malha/4/6/8.pbf","/malha/4/6/9.pbf"];

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(CASCA); await c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: "no-cache" }))); // tudo ou nada: com um arquivo faltando, continua a versão de antes
  if ((await caches.keys()).some((k) => /^alertabr-v\d/.test(k))) await self.skipWaiting(); // quem vem do site antigo passa direto para o novo
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (![CASCA, MALHA, DADOS].includes(k)) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener("message", (e) => { if (e.data === "troca") self.skipWaiting(); if (e.data && e.data.reserva) e.waitUntil(guardaMapa(e.data.reserva)); });
async function guardaMapa(vivos) { // com a página já em pé, guarda o mapa do país e a última leitura para quando faltar internet
  const c = await caches.open(MALHA); for (const u of RESERVA) if (!(await c.match(u))) try { const r = await fetch(u, { cache: "no-cache" }); if (r.ok) await c.put(u, r); } catch (x) { return; }
  const d = await caches.open(DADOS); for (const u of vivos) if (!(await d.match(u))) await daRede(new Request(u), 12000).catch(() => {});
}

async function daRede(req, ms) { // rede primeiro; sem ela, a última cópia boa
  const c = await caches.open(DADOS), k = req.url.replace(/\?.*$/, ""), ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(req, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); await c.put(k, r.clone()); return r; } catch (x) { const g = await c.match(k); if (g) return g; throw x; } finally { clearTimeout(t); }
}
async function daCopia(req, nome) {
  const c = await caches.open(nome), g = await c.match(req, { ignoreSearch: true }); if (g) return g;
  const r = await fetch(req, { cache: "no-cache" }); if (r.ok && !(/html/.test(r.headers.get("content-type") || "") && !/\.html$/.test(new URL(req.url).pathname))) c.put(req, r.clone()); return r; // vem do servidor, nunca do cache comum do navegador, que pode ser de outra versão; endereço que não existe volta como página: isso não se guarda
}
self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return; const u = new URL(req.url), daqui = u.origin === location.origin;
  if (/\/(estado|rios|focos|tremores|noticias)\.json$/.test(u.pathname)) return e.respondWith(daRede(req, 12000));
  if (!daqui || u.pathname.startsWith("/api/")) return;
  if (req.mode === "navigate") { if (/\.\w+$/.test(u.pathname)) return; const p = ARQUIVOS.includes(u.pathname) ? u.pathname : "/"; return e.respondWith(daCopia(new Request(p), CASCA)); }
  if (ARQUIVOS.includes(u.pathname)) return e.respondWith(daCopia(req, CASCA));
  if (/^\/(malha|data|fonts|vendor|icons)\//.test(u.pathname)) e.respondWith(daCopia(req, MALHA));
});
