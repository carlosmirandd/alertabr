import test from "node:test"; import assert from "node:assert/strict"; import { gunzipSync } from "node:zlib";
import { abreTile } from "../site/js/mvt.js"; import * as Risco from "../site/js/risco.js"; import { bruto, existe, json, L } from "./comum.mjs";
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.window ??= globalThis; globalThis.location ??= { hostname: "", search: "" }; globalThis.document ??= { documentElement: { dataset: {} }, querySelector: () => null, addEventListener() {} }; // o módulo das nuvens também desenha botões
const Sat = await import("../site/js/satelite.js"), Ceu = await import("../site/js/ceu.js"), Mapa = await import("../site/js/mapa-comum.js");

test("malha: os quadros do mapa existem e abrem, com os municípios pela posição", () => {
  const [z, x, y] = [7, 48, 72]; let b = bruto(`malha/${z}/${x}/${y}.pbf`); if (b[0] === 0x1f) b = gunzipSync(b); // o quadro onde fica Niterói
  const t = abreTile(b, ["mun", "lim"]); assert.ok(t.mun.f.some((f) => f.id === 3303302), "Niterói não está no quadro dela"); assert.ok(t.lim.f.length); assert.ok(!existe("malha/0/0/0.pbf"), "o mapa começa no zoom 1");
});
test("satélite: horários com buraco nunca são inventados", () => {
  const H = 3600e3, t0 = Date.parse("2026-12-25T12:00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 19) + "Z", l = Sat.instantes(`<Domain>${iso(t0)}/${iso(t0 + 2 * H)}/PT10M,${iso(t0 + 3 * H)}/${iso(t0 + 4 * H)}/PT10M</Domain>`);
  assert.equal(l.length, 13 + 7); const e = Sat.escolhe(l, 9, 30 * 6e4); assert.equal(e.at(-1), t0 + 4 * H); assert.ok(e.every((x) => l.includes(x))); assert.equal(new Set(e).size, e.length);
});
test("satélite: a lista é pedida até amanhã, senão a imagem mais nova para às 21h da véspera", () => {
  assert.match(Sat.pedido(Date.parse("2026-12-26T01:34:00Z")), /\/2026-12-25--2026-12-27\.xml$/); // 22h34 do dia 25 em Brasília
});
test("nuvens: a cor da NASA volta a ser temperatura, pela tabela oficial", () => {
  const tabela = [[197, 197, 197, -19.1], [100, 100, 100, 18.5], [1, 1, 1, 56.9], [0, 255, 255, -19.6], [0, 0, 121, -29.6], [0, 21, 105, -30.6], [0, 255, 0, -41.1], [255, 255, 0, -51.1], [255, 0, 0, -61.1], [26, 0, 0, -70.1], [255, 127, 203, -81.1], [127, 0, 127, -91.1]]; // cor, temperatura
  for (const [r, g, b, t] of tabela) assert.ok(Math.abs(Ceu.temperatura(r, g, b) - t) < 1, `${r},${g},${b}: ${Ceu.temperatura(r, g, b)} em vez de ${t}`);
  for (const [g, t] of [[27, -72.1], [102, -75.1], [204, -79.1]]) assert.ok(Math.abs(Ceu.temperatura(g, g, g, true) - t) < 1); // o mesmo cinza dentro de uma tempestade
  for (const c of [[176, 181, 181], [166, 176, 177], [98, 212, 218], [39, 153, 193]]) { const t = Ceu.temperatura(...c); assert.ok(t > -25 && t < -8, `mistura de cinza com azul na borda da nuvem não é temporal: ${c} deu ${t}`); } // cores de um quadro real
});
test("nuvens: cinza só é topo gelado quando está cercado de vermelho", () => {
  const px = new Uint8ClampedArray(256 * 256 * 4).fill(255), cor = (x, y) => px.slice((y * 256 + x) * 4, (y * 256 + x) * 4 + 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const d = Math.hypot(x - 128, y - 128); px.set(d < 20 ? [102, 102, 102] : d < 40 ? [120, 0, 0] : [102, 102, 102], (y * 256 + x) * 4); }
  Ceu.pinta(px); const m = cor(128, 128), fora = cor(20, 20); assert.ok(m[3] > 240 && m[2] > m[1] + 60, "miolo da tempestade"); assert.ok(fora[3] < 8, "chão com o mesmo cinza");
});
test("nuvens: céu limpo é transparente, nuvem alta é branca e só o topo de temporal tem cor", () => {
  assert.equal(Ceu.tom(20)[3], 0); let antes = -1; for (let t = 6; t >= -90; t -= 2) { const [, , , a] = Ceu.tom(t); assert.ok(a >= antes); antes = a; } // quanto mais fria, mais cobre
  for (const t of [-10, -30, -45]) { const [r, g, b] = Ceu.tom(t); assert.ok(Math.min(r, g, b) > 245, `${t} graus devia ser branco`); } for (const t of [-62, -75, -85]) { const [r, g, b] = Ceu.tom(t); assert.ok(b > g + 60 && r > g + 40, `${t} graus devia ser roxo`); }
  const px = new Uint8ClampedArray(256 * 256 * 4).fill(255); for (let n = 0; n < px.length; n += 4) { const c = n % 1024 < 512 ? [120, 120, 120] : [255, 60, 0]; px.set(c, n); } Ceu.pinta(px); assert.ok(px[3] < 8, "chão quente some"); assert.ok(px[1023] > 230 && px[1021] < px[1022], "topo a 58 graus negativos fica roxo e cobre o mapa");
});
test("fogo: o mapa mostra os pontos, não o município inteiro, e a escala cede em dia de muita queimada", () => {
  const f = new Array(L.total()).fill(0); f[7] = 40; assert.equal(Mapa.classes({ camada: "fogo", f })[7], 0); assert.ok(Mapa.classes({ camada: "fogo", f }, true)[7] > 0); // só o mapa de pontos, usado enquanto o de verdade não abre, pinta município
  const lugar = (n, x) => Array.from({ length: n }, () => ({ x, y: 0.6, p: 1 })); assert.equal(Mapa.folgaCalor([]), 1); assert.equal(Mapa.folgaCalor(lugar(30, 0.35)), 1); assert.equal(Mapa.folgaCalor(lugar(120, 0.35)), 0.5); assert.equal(Mapa.folgaCalor(lugar(9000, 0.35)), 0.35);
  assert.match(Mapa.degradeCalor(), /^var\(--f1\) 0%, .*var\(--f5\) 100%$/);
});
test("áreas de risco: setor em que o ponto está, e 'sem setor' separado de 'sem risco'", () => {
  Risco.instala(json("data/risco.json")); assert.equal(Risco.doEstado(0).setores, 18936); assert.equal(Risco.doEstado(0).municipios, 1602); const q = (x, y, l) => ({ type: "Polygon", coordinates: [[[x, y], [x + l, y], [x + l, y + l], [x, y + l], [x, y]]] });
  assert.ok(Risco.dentro(q(-43.1, -22.9, 0.01), -43.095, -22.895)); assert.ok(!Risco.dentro(q(-43.1, -22.9, 0.01), -43.2, -22.895)); assert.ok(Risco.ateBorda(q(-43.1, -22.9, 0.01), -43.1005, -22.895) < 100);
  assert.equal(Risco.doMunicipio(L.posicao(4307807)).sgb.setores ?? Object.values(Risco.doMunicipio(L.posicao(4307807)).sgb)[0], 38, "Estrela"); assert.ok(Object.values(Risco.doEstado(33)).every((n) => n > 0));
});
