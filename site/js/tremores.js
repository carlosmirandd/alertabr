// Tremores de terra da Rede Sismográfica Brasileira (Centro de Sismologia da USP), só os eventos classificados como terremoto. Sem DOM.
import * as L from "./lugares.js";
let T = [];
export function poe(j) {
  if (!j || j.v !== 1) return false;
  T = (j.itens || []).map((x) => ({ ...x, i: x.m ?? maisPerto(x.lon, x.lat) })).sort((a, b) => b.t - a.t);
  return true;
}
function maisPerto(lon, lat) { let m = -1, d = Infinity; for (let i = 0; i < L.total(); i++) { const s = L.sede(i), q = (s[0] - lon) ** 2 + (s[1] - lat) ** 2; if (q < d) { d = q; m = i; } } return m; }
export const todos = () => T;
export const perto = (i, km = 150) => T.map((x) => ({ x, km: L.km(L.sede(i), [x.lon, x.lat]) })).filter((x) => x.km <= km).sort((a, b) => a.km - b.km);
export const naUf = (u) => T.filter((x) => x.i >= 0 && L.uf(x.i) === u);
export const magnitude = (x) => x.mag.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const sentido = (m) => (m < 3 ? "em geral não é sentido" : m < 4 ? "pode ser sentido perto do epicentro" : m < 5 ? "costuma ser sentido, raramente causa dano" : "pode causar danos"); // faixas usadas pelo Centro de Sismologia da USP e pelo USGS
