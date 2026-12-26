// Focos de calor do INPE. O mesmo fogo aparece várias vezes por dia (cada satélite passa em um horário): por isso o mapa junta as detecções por quadradinho de ~1 km. Sem DOM.
export const FAIXAS = [1, 2, 4, 10, 25]; // detecções no município: 1, 2 a 3, 4 a 9, 10 a 24, 25 ou mais
export const NOME_FAIXA = ["1", "2 a 3", "4 a 9", "10 a 24", "25 ou mais"];
export const faixa = (n) => (n <= 0 ? 0 : n === 1 ? 1 : n < 4 ? 2 : n < 10 ? 3 : n < 25 ? 4 : 5);

let P = null;
// focos.json: { v, gerado, base (minuto), n, sat: [...], p: "lat*1000,lon*1000,município,detecções,minuto da última,FRP máx.,satélites;..." }
export function poe(j) {
  if (!j || j.v !== 1) return false;
  P = { ...j, l: j.p ? j.p.split(";").map((s) => { const [la, lo, i, n, m, f, st] = s.split(",").map(Number); return { lat: la / 1000, lon: lo / 1000, i, n, t: (j.base + m) * 6e4, frp: f || 0, sat: st }; }) : [] };
  return true;
}
export const pronto = () => !!P;
export const quando = () => (P ? P.gerado : 0);
export const todos = () => (P ? P.l : []);
export const doMunicipio = (i) => (P ? P.l.filter((p) => p.i === i).sort((a, b) => b.t - a.t) : []);
export const satelites = (m) => (P ? P.sat.filter((_, k) => m & (1 << k)) : []);
export const geojson = () => ({ type: "FeatureCollection", features: todos().map((p, k) => ({ type: "Feature", id: k + 1, geometry: { type: "Point", coordinates: [p.lon, p.lat] }, properties: { k, n: p.n, t: p.t, frp: p.frp } })) });
export function maiores(f, max = 5, dentro = null) { // municípios com mais detecções, do vetor f do estado.json
  const l = []; for (let i = 0; i < f.length; i++) if (f[i] > 0 && (!dentro || dentro(i))) l.push([i, f[i]]);
  return l.sort((a, b) => b[1] - a[1]).slice(0, max).map(([i, n]) => ({ i, n }));
}
export const soma = (f, dentro = null) => { let n = 0, m = 0; for (let i = 0; i < f.length; i++) if (f[i] > 0 && (!dentro || dentro(i))) { n += f[i]; m++; } return { n, municipios: m }; };
