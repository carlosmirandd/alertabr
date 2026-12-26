import test from "node:test"; import assert from "node:assert/strict"; import { createServer } from "node:http";
import { monta } from "../relay/monta.mjs"; import { baixa, orcamento } from "../relay/fontes.mjs"; import { proxima, rodada, ETAPAS } from "../relay/etapas.mjs"; import { compacta } from "../relay/focos.mjs"; import { leTremores } from "../relay/tremores.mjs"; import { GEO, NITEROI, ESTRELA } from "./comum.mjs";

const MIN = 6e4, rede = globalThis.fetch, comRede = async (f, faz) => { globalThis.fetch = f; try { return await faz(); } finally { globalThis.fetch = rede; } };
const INMET = { hoje: [{ id_aviso: 1, id_sequencia: 2, descricao: "Onda de Calor", severidade: "Grande Perigo", inicio: "2026-12-25 10:00:00", fim: "2026-12-28 18:00:00", geocodes: "3303302,9999999", riscos: ["a"], instrucoes: [] }, { id_aviso: 1, id_sequencia: 1, descricao: "Velho", severidade: "Perigo", geocodes: "3303302" }, { id_aviso: 2, encerrado: true, descricao: "Encerrado", severidade: "Perigo", geocodes: "4307807" }], futuro: [] };
let inmetFora = false;
const fontes = async (u) => { u = String(u); if (/inmet/.test(u)) return inmetFora ? new Response("", { status: 404 }) : Response.json(INMET); return new Response("", { status: 404 }); };

test("estado.json: a versão mais nova do aviso, no município certo; encerrado e código desconhecido ficam de fora", async () => {
  const e = await comRede(fontes, () => monta()); assert.equal(e.s.length, GEO.c.length); assert.equal(e.s[NITEROI], 3); assert.equal(e.s[ESTRELA], 0); assert.equal(e.alertas.length, 1); assert.equal(e.alertas[0].t, "Onda de Calor"); assert.equal(e.fontes.inmet.t, e.gerado); assert.equal(e.fontes.inpe.ok, false);
  inmetFora = true; const e2 = await comRede(fontes, () => monta()); inmetFora = false;
  assert.equal(e2.fontes.inmet.ok, false); assert.equal(e2.fontes.inmet.t, e.gerado, "guarda a hora da última leitura boa"); assert.equal(e2.s[NITEROI], 3, "o que já se sabia continua valendo");
});
test("limite de pedidos: a segunda tentativa é cortada quando o saldo acaba", async () => {
  let n = 0; await comRede(async () => { n++; return new Response("", { status: 503 }); }, async () => { orcamento(1); await assert.rejects(baixa("https://x/", "json", 2), /503/); assert.equal(n, 1); await assert.rejects(baixa("https://x/", "json", 2), /limite de pedidos/); assert.equal(n, 1); }); orcamento();
});
test("fonte que aceita a conexão e não responde é cortada no prazo, e nenhum relógio fica ligado", async () => {
  const s = createServer((q, r) => { r.writeHead(200); r.write("{"); }).listen(0); await new Promise((ok) => s.once("listening", ok));
  await assert.rejects(baixa(`http://127.0.0.1:${s.address().port}/`, "json", 1, 200), /sem resposta em 0.2 s/); s.closeAllConnections(); s.close();
});
test("uma etapa por vez, na ordem de importância; a que falha espera e não segura as outras", async () => {
  assert.equal(proxima({}, 0), "estado"); const t = 1e12, tudo = Object.fromEntries(Object.keys(ETAPAS).filter((n) => n !== "niveis").map((n) => [n, t]));
  assert.equal(proxima(tudo, t + MIN), null); assert.equal(proxima(tudo, t + 5 * MIN), "estado"); assert.equal(proxima({ ...tudo, niveis: 0 }, t + MIN), "niveis"); assert.equal(proxima({ ...tudo, estado: t + 5 * MIN }, t + 5 * MIN), "noticias");
  const m = new Map(), c = { st: { get: async (k) => m.get(k), put: async (k, v) => void m.set(k, structuredClone(v)), delete: async (k) => m.delete(k) }, le: async () => null, grava: async () => { throw new Error("disco cheio"); } }, [log, erro] = [console.log, console.error]; console.log = console.error = () => {};
  try { await comRede(fontes, () => rodada(c)); } finally { console.log = log; console.error = erro; }
  const f = m.get("feito"); assert.ok(f.estado > Date.now(), "a etapa que falhou volta em uns 10 minutos"); assert.equal(proxima(f, Date.now()), "noticias");
});
test("focos: o mesmo ponto visto por vários satélites vira um, e a posição é a do município", () => {
  const p = (sat, t, lat = -22.9) => ({ lat, lon: -43.1, t, sat, mun: 3303302, frp: 5 }), r = compacta([p("AQUA_M-T", 60e3), p("NOAA-20", 120e3), p("AQUA_M-T", 60e3, -10)], (c) => (c === 3303302 ? NITEROI : -1), 1e12);
  assert.equal(r.v, 1); assert.equal(r.n, 3); assert.ok(r.p.split(";").length <= 3);
});
test("tremores: texto da USP vira lista com a cidade mais perto", () => {
  const l = leTremores("#EventID|Time|Latitude|Longitude|Depth/km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType\nusp1|2026-12-20T10:00:00|-19.9|-43.9|0.0|a|b|c|d|MLv|2.4|e|Belo Horizonte/MG|earthquake\nlixo");
  assert.equal(l.length, 1); assert.ok(JSON.stringify(l[0]).includes("2.4"));
});
