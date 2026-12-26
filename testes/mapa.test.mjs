import test from "node:test"; import assert from "node:assert/strict"; import { gunzipSync } from "node:zlib";
import { abreTile } from "../site/js/mvt.js"; import * as Risco from "../site/js/risco.js"; import { bruto, existe, json, L } from "./comum.mjs";
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.document ??= { documentElement: { dataset: {} }, querySelector: () => null, addEventListener() {} }; // o módulo das nuvens também desenha botões
const Sat = await import("../site/js/satelite.js");

test("malha: os quadros do mapa existem e abrem, com os municípios pela posição", () => {
  const [z, x, y] = [7, 48, 72]; let b = bruto(`malha/${z}/${x}/${y}.pbf`); if (b[0] === 0x1f) b = gunzipSync(b); // o quadro onde fica Niterói
  const t = abreTile(b, ["mun", "lim"]); assert.ok(t.mun.f.some((f) => f.id === 3303302), "Niterói não está no quadro dela"); assert.ok(t.lim.f.length); assert.ok(!existe("malha/0/0/0.pbf"), "o mapa começa no zoom 1");
});
test("satélite: horários com buraco nunca são inventados", () => {
  const H = 3600e3, t0 = Date.parse("2026-12-25T12:00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 19) + "Z", l = Sat.instantes(`<Domain>${iso(t0)}/${iso(t0 + 2 * H)}/PT10M,${iso(t0 + 3 * H)}/${iso(t0 + 4 * H)}/PT10M</Domain>`);
  assert.equal(l.length, 13 + 7); const e = Sat.escolhe(l, 9, 30 * 6e4); assert.equal(e.at(-1), t0 + 4 * H); assert.ok(e.every((x) => l.includes(x))); assert.equal(new Set(e).size, e.length);
});
test("áreas de risco: setor em que o ponto está, e 'sem setor' separado de 'sem risco'", () => {
  Risco.instala(json("data/risco.json")); assert.equal(Risco.doEstado(0).setores, 18936); assert.equal(Risco.doEstado(0).municipios, 1602); const q = (x, y, l) => ({ type: "Polygon", coordinates: [[[x, y], [x + l, y], [x + l, y + l], [x, y + l], [x, y]]] });
  assert.ok(Risco.dentro(q(-43.1, -22.9, 0.01), -43.095, -22.895)); assert.ok(!Risco.dentro(q(-43.1, -22.9, 0.01), -43.2, -22.895)); assert.ok(Risco.ateBorda(q(-43.1, -22.9, 0.01), -43.1005, -22.895) < 100);
  assert.equal(Risco.doMunicipio(L.posicao(4307807)).sgb.setores ?? Object.values(Risco.doMunicipio(L.posicao(4307807)).sgb)[0], 38, "Estrela"); assert.ok(Object.values(Risco.doEstado(33)).every((n) => n > 0));
});
