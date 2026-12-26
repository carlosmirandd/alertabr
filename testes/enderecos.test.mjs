import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../site/js/rotas.js"; import * as T from "../site/js/titulos.js"; import { pagina } from "../functions/[pagina]/[[resto]].js"; import { onRequestGet as dados } from "../functions/api/dados/[arquivo].js"; import { L, NITEROI, json, texto } from "./comum.mjs";
const le = (u) => { const x = new URL(u, T.SITE); return R.le({ pathname: x.pathname, search: x.search, hash: x.hash }); };

test("endereço -> tela -> endereço", () => {
  for (const u of ["/", "/rj", "/rj/niteroi", "/rj/niteroi/icarai", "/guia", "/guia/enchente", "/?mapa=fogo", "/rs/estrela?mapa=enchentes"]) { const e = le(u); assert.ok(!e.nao && !e.troca, u); assert.equal(R.escreve(e), u); }
  assert.equal(le("/RJ/Niteroi").i, NITEROI, "maiúscula também vale"); assert.ok(le("/rj/cidade-que-nao-existe").nao); assert.ok(le("/qualquer-coisa").nao); assert.equal(le("/?mapa=inventada").camada, "avisos");
});
test("os endereços da versão anterior continuam abrindo", () => {
  assert.equal(R.escreve(le("/#m=3303302")), "/rj/niteroi"); assert.equal(R.escreve(le("/#uf=33")), "/rj"); assert.equal(R.escreve(le("/?camada=focos")), "/?mapa=fogo"); assert.equal(R.escreve(le("/#uf=33&camada=focos")), "/rj?mapa=fogo");
});
test("todo município tem um endereço só dele, e ele volta para o mesmo município", () => { const v = new Set(); for (let i = 0; i < L.total(); i++) { const p = L.caminho(i); assert.ok(!v.has(p), p); v.add(p); assert.equal(le(p).i, i, p); } });
test("prévia do link: título, descrição e imagem do lugar; página inventada é 404", () => {
  const n = pagina("/rj/niteroi"); assert.match(n.t, /^Niterói, RJ/); assert.equal(n.url, "/rj/niteroi"); assert.equal(n.img, "rj"); assert.equal(n.nao, false);
  assert.equal(pagina("/rj/niteroi/icarai").url, "/rj/niteroi", "bairro aponta para a cidade"); assert.equal(pagina("/guia/enchente").img, "guia-enchente"); assert.ok(pagina("/rj/nao-existe").nao); assert.ok(pagina("/guia/nao-existe").nao); assert.equal(pagina("/js/app.js"), null);
  for (const t of [n.t, n.d, pagina("/rj").d]) assert.ok(!/em vigor|agora há|\d+ avisos/i.test(t), "a prévia fica guardada por dias: não pode dizer a situação do momento");
});
test("reserva dos dados: só os cinco arquivos, direto do armazenamento", async () => {
  const pede = (arquivo, DADOS) => dados({ request: new Request(T.SITE + "/api/dados/" + arquivo), env: { DADOS }, params: { arquivo }, waitUntil: () => {} }), tem = { get: async (k) => (k === "rios.json" ? { body: '{"v":1}' } : null) };
  assert.equal((await pede("segredo.json", tem)).status, 404); assert.equal((await pede("estado.json", tem)).status, 503); assert.equal((await pede("estado.json")).status, 503); const r = await pede("rios.json", tem); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { v: 1 });
});
test("o mapa do site e as funções cobrem os estados", () => { const inc = json("_routes.json").include; assert.ok(inc.length <= 100); for (const u of Object.values(L.SIGLA)) assert.ok(inc.includes(`/${u.toLowerCase()}/*`), u); assert.ok(texto("sitemap.xml").includes(`<loc>${T.SITE}/rj/niteroi</loc>`)); });
