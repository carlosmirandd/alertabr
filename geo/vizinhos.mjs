// Países vizinhos (só o desenho, para o Brasil não flutuar sozinho no mapa). Fonte: Natural Earth 1:50 milhões, domínio público, no pacote world-atlas 2.0.2 (ISC).
// Uso: baixe https://registry.npmjs.org/world-atlas/-/world-atlas-2.0.2.tgz e rode: node geo/vizinhos.mjs caminho/countries-50m.json
import { readFileSync, writeFileSync } from "node:fs";
import { SITE, kb, reduz, area, mercX, mercY } from "./comum.mjs";

const j = JSON.parse(readFileSync(process.argv[2], "utf8")), { scale, translate } = j.transform, BRASIL = "076", CAIXA = [-96, -60, -22, 22];
const arcos = j.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * scale[0] + translate[0], y * scale[1] + translate[1]]; }); }).map((a) => reduz(a.map((p) => mercX(p[0])), a.map((p) => mercY(p[1])), 0.03 / 360).map((k) => a[k])); // simplifica o arco, não o país: a fronteira continua igual dos dois lados
const anel = (l) => { const r = []; for (const i of l) { const a = i < 0 ? [...arcos[~i]].reverse() : arcos[i]; r.push(...(r.length ? a.slice(1) : a)); } return r; };
const arred = (r) => { const o = []; for (const p of r) { const q = [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100], u = o[o.length - 1]; if (!u || u[0] !== q[0] || u[1] !== q[1]) o.push(q); } return o; };
const perto = (r) => r.some(([x, y]) => x > CAIXA[0] && x < CAIXA[2] && y > CAIXA[1] && y < CAIXA[3]);
const polis = [];
for (const g of j.objects.countries.geometries) {
  if (g.id === BRASIL) continue;
  for (const p of g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : []) { const a = p.map(anel); if (Math.abs(area(a[0])) > 0.02 && perto(a[0]) && a[0].every(([x]) => x > -130 && x < 0)) { const r = a.map(arred).filter((q) => q.length > 3); if (r.length) polis.push(r); } }
}
const txt = JSON.stringify({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: polis } });
writeFileSync(SITE + "data/vizinhos.json", txt); console.log("site/data/vizinhos.json:", polis.length, "polígonos,", kb(txt.length));
