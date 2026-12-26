// Os 5.570 municípios (data/cidades.json) e as 27 unidades da federação. Sem DOM: o relay, os testes e o navegador usam o mesmo arquivo.
// Um município é tratado pela POSIÇÃO dele em cidades.json (0 a 5.569, códigos do IBGE em ordem crescente): os vetores do estado.json seguem essa ordem.
import { normaliza } from "./texto.js";

export const SIGLA = { 11: "RO", 12: "AC", 13: "AM", 14: "RR", 15: "PA", 16: "AP", 17: "TO", 21: "MA", 22: "PI", 23: "CE", 24: "RN", 25: "PB", 26: "PE", 27: "AL", 28: "SE", 29: "BA", 31: "MG", 32: "ES", 33: "RJ", 35: "SP", 41: "PR", 42: "SC", 43: "RS", 50: "MS", 51: "MT", 52: "GO", 53: "DF" };
export const NOME_UF = { 11: "Rondônia", 12: "Acre", 13: "Amazonas", 14: "Roraima", 15: "Pará", 16: "Amapá", 17: "Tocantins", 21: "Maranhão", 22: "Piauí", 23: "Ceará", 24: "Rio Grande do Norte", 25: "Paraíba", 26: "Pernambuco", 27: "Alagoas", 28: "Sergipe", 29: "Bahia", 31: "Minas Gerais", 32: "Espírito Santo", 33: "Rio de Janeiro", 35: "São Paulo", 41: "Paraná", 42: "Santa Catarina", 43: "Rio Grande do Sul", 50: "Mato Grosso do Sul", 51: "Mato Grosso", 52: "Goiás", 53: "Distrito Federal" };
export const UFS = Object.keys(SIGLA).map(Number);
export const COD_UF = Object.fromEntries(UFS.map((u) => [SIGLA[u], u]));
export const CAPITAL = { 11: 1100205, 12: 1200401, 13: 1302603, 14: 1400100, 15: 1501402, 16: 1600303, 17: 1721000, 21: 2111300, 22: 2211001, 23: 2304400, 24: 2408102, 25: 2507507, 26: 2611606, 27: 2704302, 28: 2800308, 29: 2927408, 31: 3106200, 32: 3205309, 33: 3304557, 35: 3550308, 41: 4106902, 42: 4205407, 43: 4314902, 50: 5002704, 51: 5103403, 52: 5208707, 53: 5300108 };
// "no Acre", "em Alagoas", "na Bahia"
const PREP = { 11: "em", 12: "no", 13: "no", 14: "em", 15: "no", 16: "no", 17: "no", 21: "no", 22: "no", 23: "no", 24: "no", 25: "na", 26: "em", 27: "em", 28: "em", 29: "na", 31: "em", 32: "no", 33: "no", 35: "em", 41: "no", 42: "em", 43: "no", 50: "em", 51: "em", 52: "em", 53: "no" };
export const noEstado = (u) => (u ? `${PREP[u]} ${NOME_UF[u]}` : "no Brasil");

let M = null, idx = new Map(), porUf = {}, slugs = null;
export function instala(j) { // j = conteúdo de data/cidades.json
  M = j; idx = new Map(j.c.map((c, i) => [c, i])); porUf = {}; slugs = null;
  j.c.forEach((c, i) => (porUf[Math.floor(c / 1e5)] ||= []).push(i));
  return j;
}
export const pronto = () => !!M;
export const total = () => (M ? M.c.length : 5570);
export const dados = () => M;
export const cod = (i) => M.c[i];
export const posicao = (c) => idx.get(+c) ?? -1;
export const nome = (i) => M.n[i];
export const uf = (i) => Math.floor(M.c[i] / 1e5);
export const sigla = (i) => SIGLA[uf(i)];
export const nomeCompleto = (i) => `${M.n[i]}, ${sigla(i)}`;
export const sede = (i) => [M.s[2 * i] / 1000, M.s[2 * i + 1] / 1000]; // [lon, lat] da sede: é onde as pessoas moram e onde a previsão do tempo é pedida
export const rotulo = (i) => [M.p[2 * i] / 1000, M.p[2 * i + 1] / 1000]; // ponto para escrever o nome no mapa
export const hab = (i) => M.h[i];
export const caixa = (i) => [M.b[4 * i] / 100, M.b[4 * i + 1] / 100, M.b[4 * i + 2] / 100, M.b[4 * i + 3] / 100];
export const daUf = (u) => porUf[u] || [];
export const rotuloUf = (u) => { const p = M.uf[SIGLA[u]]; return [p[0] / 1e4, p[1] / 1e4]; };
export function caixaDe(lista) {
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  for (const i of lista) { const b = caixa(i); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  return [x0, y0, x1, y1];
}

// ---------- endereço de cada página: /rj/niteroi ----------
export const slug = (s) => normaliza(s).replace(/ /g, "-");
export const caminho = (i) => `/${sigla(i).toLowerCase()}/${slug(M.n[i])}`;
export const caminhoUf = (u) => `/${SIGLA[u].toLowerCase()}`;
export function acha(siglaUf, s) {
  if (!slugs) { slugs = new Map(); M.n.forEach((n, i) => slugs.set(sigla(i) + "/" + slug(n), i)); }
  return slugs.get(String(siglaUf).toUpperCase() + "/" + String(s || "").toLowerCase()) ?? -1;
}

// ---------- fuso ----------
// Decreto 2.784/1913 com a Lei 12.876/2013. No Amazonas, -5 vale para os municípios com a sede a oeste da linha Tabatinga (AM) a Porto Acre (AC).
const MENOS5 = new Set([1301654, 1301803, 1301506, 1301407, 1300201, 1300607, 1304062]);
export function fuso(i) {
  const u = uf(i), c = M.c[i];
  if (c === 2605459) return -2; // Fernando de Noronha
  if (u === 12 || MENOS5.has(c)) return -5;
  return u === 11 || u === 13 || u === 14 || u === 50 || u === 51 ? -4 : -3;
}
export const nomeFuso = (f) => ({ "-2": "horário de Noronha", "-3": "horário de Brasília", "-4": "horário do Amazonas", "-5": "horário do Acre" })[f] || "";

// ---------- distância ----------
const R = Math.PI / 180;
export function km([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin((lat2 - lat1) * R / 2) ** 2 + Math.cos(lat1 * R) * Math.cos(lat2 * R) * Math.sin((lon2 - lon1) * R / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
export const kmEntre = (a, b) => km(sede(a), sede(b));
export const dentroDoBrasil = (lon, lat) => lon > -74.2 && lon < -28.6 && lat > -34 && lat < 5.5;
