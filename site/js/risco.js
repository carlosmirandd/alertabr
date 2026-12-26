// Lugares com risco conhecido de enchente e deslizamento. Isto é CADASTRO, não aviso: diz onde o perigo já foi mapeado, não que ele esteja acontecendo agora.
//  - setores de risco alto e muito alto mapeados em campo pelo Serviço Geológico do Brasil (SGB)
//  - cadastro federal de municípios suscetíveis (Nota Técnica 2/2025 da Casa Civil)
import * as L from "./lugares.js";
import { semAcento } from "./texto.js";

let J = null, AGUA = new Set(), TERRA = new Set();
export function instala(j) { J = j; AGUA = new Set(j.agua); TERRA = new Set(j.terra); }
export const pronto = () => !!J;
export const total = () => J.total;
export const conferido = () => J.conferido;
export function doMunicipio(i) {
  if (!J) return null;
  const v = J.sgb[i], o = v ? Object.fromEntries(J.campos.map((c, k) => [c, v[k] || 0])) : null;
  return { sgb: o, federal: AGUA.has(i) ? "agua" : TERRA.has(i) ? "terra" : "" };
}
export const setoresPorMun = () => J.sgb;
export const naLista = (i) => AGUA.has(i) || TERRA.has(i);
export function doEstado(u) { // soma dos municípios de um estado (0 = Brasil)
  let municipios = 0, setores = 0, pessoas = 0, federal = 0;
  for (const i in J.sgb) if (!u || L.uf(i) === u) { municipios++; setores += J.sgb[i][0]; pessoas += J.sgb[i][1]; }
  for (const i of [...AGUA, ...TERRA]) if (!u || L.uf(i) === u) federal++;
  return { municipios, setores, pessoas, federal };
}

// ---------- desenho das áreas (direto do servidor de mapas do SGB) ----------
// O SGB escreve "SÃO GONÇALO (RJ)": letra acentuada, apóstrofo, hífen e a vogal de "de/do/da" viram curinga (_) porque a grafia varia
const APELIDO = { 2400208: "A_U" }; // Assú aparece como "AÇU"
export function urlSetores(i) {
  const nome = APELIDO[L.cod(i)] || L.nome(i).toUpperCase().replace(/\bD[AEO]\b/g, "D_").replace(/[^A-Z0-9_ ]/g, "_");
  const q = { where: `municipio LIKE '${nome} (${L.sigla(i)})%'`, outFields: "num_setor,data_setor,local,tipolo_g1,grau_risco,num_pess,num_domi", outSR: "4326", geometryPrecision: "5", maxAllowableOffset: "0.0002", f: "geojson" };
  return "https://geoportal.sgb.gov.br/server/rest/services/gestaoterritorial/risco/MapServer/0/query?" + Object.entries(q).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
}
export function leSetores(g) {
  return { type: "FeatureCollection", features: (g.features || []).filter((f) => f.geometry).map((f, n) => {
    const p = f.properties || {}, tip = String(p.tipolo_g1 || ""), t = semAcento(tip).toLowerCase(), agua = /inunda|enchente|enxurrada|alaga|erosao (fluvial|de margem)|solapamento/.test(t);
    const pes = Number(p.num_pess) || 0, dom = Number(p.num_domi) || 0;
    return { type: "Feature", id: n + 1, geometry: f.geometry, properties: { agua: agua ? 1 : 0, tipo: tip.trim(), muito: /muito/i.test(String(p.grau_risco || "")) ? 1 : 0, grau: String(p.grau_risco || "").trim(), pessoas: pes, casas: dom, local: String(p.local || "").trim(), data: typeof p.data_setor === "number" ? p.data_setor : Date.parse(p.data_setor) || 0 } };
  }) };
}
const dentroAnel = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const polis = (g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
export const dentro = (g, x, y) => polis(g).some((p) => dentroAnel(p[0], x, y) && !p.slice(1).some((b) => dentroAnel(b, x, y)));
function distAnel(r, x, y) { // metros até a borda, no plano local
  const kx = 111320 * Math.cos((y * Math.PI) / 180), ky = 110540; let m = Infinity;
  for (let i = 1; i < r.length; i++) {
    const ax = (r[i - 1][0] - x) * kx, ay = (r[i - 1][1] - y) * ky, bx = (r[i][0] - x) * kx, by = (r[i][1] - y) * ky, dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return m;
}
export function doPonto(fc, lon, lat) { // o setor em que o ponto está, ou o mais perto dele
  let melhor = null;
  for (const f of fc.features) {
    if (dentro(f.geometry, lon, lat)) { if (!melhor || melhor.m > 0 || f.properties.muito > melhor.f.properties.muito) melhor = { f, m: 0 }; continue; }
    if (melhor && melhor.m === 0) continue;
    const m = Math.min(...polis(f.geometry).map((p) => distAnel(p[0], lon, lat))); if (!melhor || m < melhor.m) melhor = { f, m };
  }
  return melhor;
}
// município que contém um ponto, com as fronteiras de data/formas/<UF>.json: { a: arcos em graus x 1e4 (deltas), m: { código: [[anel, buracos...], ...] } }
export function abreFormas(j) {
  const arcos = j.a.map((d) => { const o = []; let x = 0, y = 0; for (let k = 0; k < d.length; k += 2) { x += d[k]; y += d[k + 1]; o.push([x / 1e4, y / 1e4]); } return o; });
  const anel = (l) => { const r = []; for (const i of l) { const a = i < 0 ? [...arcos[~i]].reverse() : arcos[i]; r.push(...(r.length ? a.slice(1) : a)); } return r; };
  const pronto = {};
  return { cods: Object.keys(j.m).map(Number), de(c) { return (pronto[c] ||= { type: "MultiPolygon", coordinates: (j.m[c] || []).map((p) => p.map(anel)) }); } };
}
export function abreTopo(j) { // TopoJSON de um município, como o IBGE entrega
  const { scale: [sx, sy], translate: [tx, ty] } = j.transform, arcos = j.arcs.map((a) => { let x = 0, y = 0; return a.map((p) => { x += p[0]; y += p[1]; return [x * sx + tx, y * sy + ty]; }); });
  const anel = (l) => l.reduce((r, i) => { const a = i < 0 ? [...arcos[~i]].reverse() : arcos[i]; r.push(...(r.length ? a.slice(1) : a)); return r; }, []), g = Object.values(j.objects)[0].geometries[0];
  return { type: "MultiPolygon", coordinates: (g.type === "Polygon" ? [g.arcs] : g.arcs).map((p) => p.map(anel)) };
}
export const ateBorda = (g, lon, lat) => Math.min(...polis(g).map((p) => distAnel(p[0], lon, lat))); // metros
export function noMapa(formas, lon, lat) {
  for (const c of formas.cods) { const i = L.posicao(c); if (i < 0) continue; const b = L.caixa(i); if (lon < b[0] - 0.02 || lon > b[2] + 0.02 || lat < b[1] - 0.02 || lat > b[3] + 0.02) continue; if (dentro(formas.de(c), lon, lat)) return i; }
  return -1;
}
