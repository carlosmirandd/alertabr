// Pontos dos focos de calor para o mapa. O INPE publica cada detecção de cada satélite: o mesmo fogo aparece muitas vezes no dia.
// Aqui as detecções são juntadas por quadradinho de 0,01 grau (~1 km): 7 mil linhas viram ~3 mil pontos, com quantas detecções, a última hora e a maior potência.
const MIN = 6e4;
export function compacta(pontos, posicao, gerado = Date.now(), max = 15000) { // pontos: [{ lat, lon, t, sat, mun (código), frp }]
  const sat = [...new Set(pontos.map((p) => p.sat))].sort().slice(0, 30), cel = new Map(); let base = Infinity;
  for (const p of pontos) {
    const i = posicao(p.mun); if (i < 0) continue;
    const k = Math.round(p.lat * 100) + "," + Math.round(p.lon * 100), o = cel.get(k) || cel.set(k, { la: 0, lo: 0, n: 0, t: 0, frp: 0, s: 0, i }).get(k), m = Math.round(p.t / MIN);
    o.la += p.lat; o.lo += p.lon; o.n++; if (m > o.t) { o.t = m; o.i = i; } if (p.frp > o.frp) o.frp = p.frp; o.s |= 1 << sat.indexOf(p.sat); if (m < base) base = m;
  }
  const l = [...cel.values()].sort((a, b) => b.n - a.n || b.frp - a.frp), corte = l.length > max;
  const p = l.slice(0, max).sort((a, b) => a.i - b.i || a.la / a.n - b.la / b.n).map((o) => [Math.round(o.la / o.n * 1000), Math.round(o.lo / o.n * 1000), o.i, o.n, o.t - base, Math.round(o.frp) || "", o.s].join(",")).join(";");
  return { v: 1, gerado, base: isFinite(base) ? base : 0, n: pontos.length, cel: 0.01, sat, p, ...(corte ? { corte: l.length } : {}) };
}
export const REFERENCIA = "AQUA_M-T"; // satélite de referência do INPE: é com ele que se compara um dia com outro
