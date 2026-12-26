// Malha dos municípios do IBGE (TopoJSON) -> tiles vetoriais (site/malha), contornos por estado (site/data/formas)
// e o contorno do Brasil embutido no index.html.
//
// A simplificação é TOPOLÓGICA: cada divisa ("arco") é reduzida uma vez por nível de zoom e usada pelos dois lados.
// Não surgem frestas nem sobreposições em zoom nenhum, e as linhas de estado coincidem com as dos municípios.
//
// Entrada: geo/fontes/malha-municipios.topo.json.gz, a resposta de
//   https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?intrarregiao=municipio&qualidade=intermediaria&formato=application/json
// Uso: npm run malha      (precisa de "npm install" uma vez: geojson-vt, vt-pbf e polylabel são só de montagem)
import { writeFileSync, mkdirSync, rmSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { gzipSync } from "node:zlib";
import geojsonvt from "geojson-vt";
import vtpbf from "vt-pbf";
import polylabel from "polylabel";
import { SITE, UF, ufDe, fonte, mercX, mercY, reduz, area, kb } from "./comum.mjs";

const ZMIN = 1, ZMAX = 8; // o z1 só aparece em celular bem pequeno ou deitado; acima do z8 o mapa amplia os tiles dele (grade de ~10 m, mais fina que a própria malha)
const topo = JSON.parse(fonte("malha-municipios.topo.json.gz"));
const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
const geoms = Object.values(topo.objects)[0].geometries.map((g) => ({ c: +g.properties.codarea, p: g.type === "Polygon" ? [g.arcs] : g.arcs })).sort((a, b) => a.c - b.c);
if (geoms.length !== 5570) throw new Error("a malha deveria ter 5.570 municípios e tem " + geoms.length);

// arcos em graus e em Mercator
const arcos = topo.arcs.map((a) => { let x = 0, y = 0; return a.map((p) => { x += p[0]; y += p[1]; return [x * sx + tx, y * sy + ty]; }); });
// A malha do IBGE traz cinco frestas entre vizinhos no meio do continente (a maior tem 3 km, no Paraná, quase sem largura). Sem dono, virariam um risco de costa
// ou um lago no mapa: cada uma entra no vizinho de menor código.
const usos = arcos.map(() => []); for (const g of geoms) for (const poly of g.p) for (const an of poly) for (const i of an) usos[i < 0 ? ~i : i].push([g.c, i]);
const sentido = (i) => (i < 0 ? arcos[~i].slice().reverse() : arcos[i]), no = (p) => p.join(), dono = (i) => usos[i < 0 ? ~i : i][0][0], km2 = (pts) => pts.reduce((t, q, k) => { const r = pts[(k + 1) % pts.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0) / 2 * 111.32 ** 2 * Math.cos((pts[0][1] * Math.PI) / 180);
const partida = new Map(usos.flatMap((l) => (l.length === 1 ? [[no(sentido(~l[0][1])[0]), ~l[0][1]]] : []))), fora = Math.sign(km2(geoms[0].p[0][0].flatMap(sentido))); let frestas = 0;
for (const comeco of [...partida.values()]) { // anda pelo lado de fora de cada costa, arco por arco, até fechar o anel
  const an = []; let i = comeco; while (i !== undefined && partida.delete(no(sentido(i)[0]))) { an.push(i); i = partida.get(no(sentido(i).at(-1))); }
  const a = an.length && km2(an.flatMap(sentido)), viraDentro = Math.sign(a) === fora; if (new Set(an.map(dono)).size < 2 || !(viraDentro || Math.abs(a) < 0.5)) continue; // ilha dividida entre dois municípios continua sendo costa
  const c = Math.min(...an.map(dono)); if (viraDentro) geoms.find((g) => g.c === c).p.push([an]); for (const x of an) usos[x < 0 ? ~x : x].push([c, x]); frestas++;
}
const mx = arcos.map((a) => a.map((p) => mercX(p[0]))), my = arcos.map((a) => a.map((p) => mercY(p[1])));

// quem usa cada arco: 1 = divisa entre municípios, 2 = divisa de estado, 3 = costa ou fronteira (0 = beira de fresta já tapada, não se desenha)
const donos = usos.map((l) => new Set(l.map((x) => x[0])));
const tipo = donos.map((s, i) => { const v = [...s]; return usos[i].length < 2 ? 3 : v.length < 2 ? 0 : ufDe(v[0]) !== ufDe(v[1]) ? 2 : 1; });
const estados = donos.map((s, i) => { const [a, b = 0] = [...new Set([...s].map(ufDe))]; return tipo[i] > 1 ? { a, b } : {}; }); // de que estado é o risco: serve para contornar o estado aberto

const simplifica = (eps) => arcos.map((a, i) => { const k = reduz(mx[i], my[i], eps); return k.length === a.length ? a : k.map((j) => a[j]); });
function anel(ids, arc) {
  const r = [];
  for (const i of ids) { const a = i < 0 ? arc[~i].slice().reverse() : arc[i]; for (let k = r.length ? 1 : 0; k < a.length; k++) r.push(a[k]); }
  return r;
}
const poligonos = (g, arc) => g.p.map((poly) => { const e = anel(poly[0], arc); return e.length < 4 ? null : [e, ...poly.slice(1).map((h) => anel(h, arc)).filter((h) => h.length > 3)]; }).filter(Boolean);

// ---------- tiles: um corte por nível, cada um com a sua simplificação ----------
const AREA = [-74.2, -34, -28.6, 5.4]; // a mesma caixa da fonte "mun" em site/js/mapa.js
const dir = join(SITE, "malha"); rmSync(dir, { recursive: true, force: true });
const resumo = [];
for (let z = ZMIN; z <= ZMAX; z++) {
  const px = 1 / (512 * 2 ** z), arc = z === ZMAX ? arcos : simplifica(px * (z < 4 ? 0.45 : 0.3)); // tolerância em fração de pixel do nível
  const munF = geoms.map((g) => { const c = poligonos(g, arc); return c.length ? { type: "Feature", id: g.c, properties: {}, geometry: { type: "MultiPolygon", coordinates: c } } : null; }).filter(Boolean);
  const limF = arc.map((a, i) => ({ type: "Feature", properties: { t: tipo[i], ...estados[i] }, geometry: { type: "LineString", coordinates: a } })).filter((f) => f.geometry.coordinates.length > 1 && f.properties.t && (z >= 5 || f.properties.t > 1));
  const extent = z === ZMAX ? 8192 : 4096, op = { maxZoom: z, indexMaxZoom: z, indexMaxPoints: 0, tolerance: 0, extent, buffer: extent / 64 };
  const iMun = geojsonvt({ type: "FeatureCollection", features: munF }, op), iLim = geojsonvt({ type: "FeatureCollection", features: limF }, op);
  let n = 0, bytes = 0, maior = 0, gz = 0;
  for (const t of iMun.tileCoords) {
    if (t.z !== z) continue;
    const tm = iMun.getTile(z, t.x, t.y), tl = iLim.getTile(z, t.x, t.y); if (!tm || !tm.features.length) continue;
    const buf = Buffer.from(vtpbf.fromGeojsonVt({ mun: tm, lim: tl || { features: [] } }, { version: 2, extent }));
    const f = join(dir, String(z), String(t.x), t.y + ".pbf"); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, buf);
    n++; bytes += buf.length; maior = Math.max(maior, buf.length); gz += gzipSync(buf).length;
  }
  // quadrados só de mar dentro da área do mapa: um tile válido e sem nada (sem ele, o servidor devolveria a página inicial no lugar do tile)
  const nada = Buffer.from(vtpbf.fromGeojsonVt({ mun: { features: [] } }, { version: 2, extent })), T = (v) => Math.min(2 ** z - 1, Math.floor(v * 2 ** z));
  for (let x = T(mercX(AREA[0])); x <= T(mercX(AREA[2])); x++) for (let y = T(mercY(AREA[3])); y <= T(mercY(AREA[1])); y++) { const f = join(dir, String(z), String(x), y + ".pbf"); if (!existsSync(f)) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, nada); } }
  resumo.push({ z, arquivos: n, total: kb(bytes), maior: kb(maior), gz: kb(gz), municipios: munF.length });
}
console.table(resumo); console.log(`frestas tapadas: ${frestas}`);

// ---------- contornos por estado: cartão para compartilhar e "em que município estou?" ----------
// arcos em graus x 10.000, em diferenças: {a:[[x,y,dx,dy,…]], m:{código:[[anel de fora, buracos…]…]}}, anel = índices de arco (~i = ao contrário)
const fino = simplifica(0.0003 / 360), pasta = join(SITE, "data/formas"); rmSync(pasta, { recursive: true, force: true }); mkdirSync(pasta, { recursive: true });
let totF = 0, maiorF = 0;
for (const uf of Object.keys(UF)) {
  const novo = new Map(), a = [], m = {};
  const idx = (i) => { const k = i < 0 ? ~i : i; if (!novo.has(k)) { novo.set(k, a.length); let x = 0, y = 0; const v = []; fino[k].forEach((p) => { const X = Math.round(p[0] * 1e4), Y = Math.round(p[1] * 1e4); if (v.length && X === x && Y === y) return; v.push(X - x, Y - y); x = X; y = Y; }); a.push(v); } const j = novo.get(k); return i < 0 ? ~j : j; };
  for (const g of geoms) if (ufDe(g.c) === +uf) m[g.c] = g.p.map((poly) => poly.map((r) => r.map(idx)));
  const txt = JSON.stringify({ a, m }); writeFileSync(join(pasta, UF[uf] + ".json"), txt); totF += txt.length; maiorF = Math.max(maiorF, txt.length);
}

// ---------- caixa e ponto do rótulo de cada município (o ponto fica sempre DENTRO do território) ----------
const b = [], p = [];
for (const g of geoms) {
  const caixas = g.p.map((poly) => { const r = anel(poly[0], arcos), xs = r.map((q) => q[0]), ys = r.map((q) => q[1]); return { poly, ar: Math.abs(area(r)), x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)] }; }).sort((u, v) => v.ar - u.ar), [M] = caixas, maior = M.poly;
  const perto = caixas.filter((o) => o.x[0] < M.x[1] + 1 && o.x[1] > M.x[0] - 1 && o.y[0] < M.y[1] + 1 && o.y[1] > M.y[0] - 1); // Trindade e Martim Vaz são de Vitória, a 1.100 km dela: ficam no mapa, mas não no enquadramento
  const x0 = Math.min(...perto.map((o) => o.x[0])), x1 = Math.max(...perto.map((o) => o.x[1])), y0 = Math.min(...perto.map((o) => o.y[0])), y1 = Math.max(...perto.map((o) => o.y[1]));
  b.push(Math.floor(x0 * 100), Math.floor(y0 * 100), Math.ceil(x1 * 100), Math.ceil(y1 * 100));
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180), c = polylabel(maior.map((r) => anel(r, arcos).map((q) => [q[0] * k, q[1]])), 0.002);
  p.push(Math.round((c[0] / k) * 1000), Math.round(c[1] * 1000));
}
writeFileSync(join(dirname(dir), "..", "geo", "fontes", "caixas.json"), JSON.stringify({ c: geoms.map((g) => g.c), b, p }));

// ---------- contorno do Brasil (costa, fronteira e estados) embutido no index.html ----------
function emenda(ls) { // junta trechos que se tocam nas pontas em linhas contínuas
  const k = (q) => q[0].toFixed(5) + "," + q[1].toFixed(5), pontas = new Map(), usado = new Set();
  ls.forEach((l, i) => { for (const q of [l[0], l[l.length - 1]]) { const kk = k(q); (pontas.get(kk) || pontas.set(kk, []).get(kk)).push(i); } });
  const out = [];
  for (let i = 0; i < ls.length; i++) {
    if (usado.has(i)) continue; usado.add(i); let cur = ls[i].slice();
    for (let lado = 0; lado < 2; lado++) {
      for (;;) {
        const fim = cur[cur.length - 1], prox = (pontas.get(k(fim)) || []).filter((j) => !usado.has(j)); if (prox.length !== 1) break;
        usado.add(prox[0]); const l = ls[prox[0]]; cur = cur.concat(k(l[0]) === k(fim) ? l.slice(1) : l.slice().reverse().slice(1));
      }
      cur.reverse();
    }
    out.push(cur);
  }
  return out;
}
const X0 = mercX(-74.1), X1 = mercX(-34.6), Y0 = mercY(5.4), Y1 = mercY(-33.9), E = 1000 / (X1 - X0);
const traco = (t) => emenda(arcos.filter((_, i) => tipo[i] === t)).map((l) => { const xs = l.map((q) => mercX(q[0])), ys = l.map((q) => mercY(q[1])); return reduz(xs, ys, 1.6 / E).map((i) => [Math.round((xs[i] - X0) * E), Math.round((ys[i] - Y0) * E)]); })
  .filter((l) => l.length > 2 || (l.length === 2 && Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) > 6)).filter((l) => Math.max(...l.map((q) => q[0])) <= 1000)
  .map((l) => { let s = "M" + l[0].join(" ") + "l"; for (let i = 1; i < l.length; i++) s += (i > 1 ? " " : "") + (l[i][0] - l[i - 1][0]) + " " + (l[i][1] - l[i - 1][1]); return s; }).join("");
const svg = `<svg class="contorno" viewBox="0 0 1000 ${Math.round((Y1 - Y0) * E)}" aria-hidden="true" focusable="false"><path class="costa" d="${traco(3)}"/><path d="${traco(2)}"/></svg>`;
const ip = join(SITE, "index.html"), html = readFileSync(ip, "utf8"), re = /<!--contorno-->[\s\S]*?<!--\/contorno-->/;
if (re.test(html)) writeFileSync(ip, html.replace(re, `<!--contorno-->${svg}<!--/contorno-->`)); else console.warn("aviso: marcadores <!--contorno--> não encontrados no index.html");
console.log(`formas: ${kb(totF)} em 27 arquivos (maior ${kb(maiorF)}) | contorno ${kb(svg.length)} (gz ${kb(gzipSync(svg).length)})`);
