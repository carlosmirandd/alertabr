// Rios: 226 estações do Sistema de Alerta de Eventos Críticos (SACE) do Serviço Geológico do Brasil.
// data/estacoes.json traz o que não muda (lugar e cotas de referência); rios.json, do coletor, traz a situação e o nível de cada estação. Sem DOM.
import * as L from "./lugares.js";
import { capitaliza } from "./texto.js";
import { HORA } from "./quando.js";

export const SITUACAO = { 0: "Normal", 1: "Atenção", 2: "Alerta", 3: "Inundação", 4: "Inundação severa", 9: "Fora do normal" };
export const COR = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 3, 9: 1 }; // situação do rio -> cor da placa (amarela, laranja, vermelha)
export const COTAS = ["Atenção", "Alerta", "Inundação", "Inundação severa"];
export const estado = (e) => (e.sit === 9 ? "fora do normal" : "em " + SITUACAO[e.sit].toLowerCase()); // "em alerta"
export const EXPLICA = { // definições do próprio SACE
  1: "possibilidade moderada de inundação", 2: "possibilidade elevada de inundação", 3: "nível em que o rio causa o primeiro dano no município", 4: "nível em que o rio causa danos severos no município",
};
let E = [], porMun = new Map(), gerado = 0;

export function instala(j) {
  porMun = new Map();
  E = j.e.map(([k, nome, rio, lon, lat, cods, cotas], n) => {
    const e = { n, k, nome, rio: capitaliza(rio || ""), lon, lat, mun: (cods || []).map(L.posicao).filter((i) => i >= 0), cotas: cotas && cotas.some((c) => c > 0) ? cotas.map((c) => (c > 0 ? c : null)) : null, sit: null, nivel: null, t: 0, hist: [] };
    e.mun.forEach((i, o) => (porMun.get(i) || porMun.set(i, []).get(i)).push({ e, o }));
    return e;
  });
  return E;
}
// rios.json: { v: 1, gerado, est: { "bacia.pm.s.sr": [situação, nível cm, minuto da leitura, [[minuto, nível], ...]] } }
export function poe(j) {
  if (!j || j.v !== 1 || !j.est) return false;
  gerado = j.gerado;
  for (const e of E) { const x = j.est[e.k]; if (!x) { e.sit = null; continue; } e.sit = x[0]; e.nivel = x[1] ?? null; e.t = x[2] ? x[2] * 6e4 : 0; e.hist = (x[3] || []).map(([m, n]) => [m * 6e4, n]); }
  return true;
}
export const quandoGerado = () => gerado;
export const vale = (agora = Date.now()) => gerado > 0 && agora - gerado < 6 * HORA; // leitura de ontem não diz como o rio está agora
export const sinal = (e) => (vale() && e.sit > 0 ? COR[e.sit] : 0); // a cor da placa no mapa: leitura velha não acende placa
export const todas = () => E;
export const estacao = (k) => E.find((e) => e.k === k);
export const temSituacao = (e) => e.sit != null && (!!e.cotas || e.sit > 0); // sem cota de referência o SACE responde sempre "Normal": isso não é uma avaliação
export const fora = () => (vale() ? E : []).filter((e) => e.sit > 0).sort((a, b) => ordem(b) - ordem(a) || a.nome.localeCompare(b.nome));
const ordem = (e) => (e.sit === 9 ? 1.5 : e.sit);
export function doMunicipio(i, max = 4) { // a estação da própria cidade primeiro, depois as mais perto da sede
  const s = L.sede(i);
  return (porMun.get(i) || []).map(({ e }) => ({ e, propria: e.mun[0] === i, km: L.km(s, [e.lon, e.lat]) })).sort((a, b) => b.propria - a.propria || (b.e.sit || 0) - (a.e.sit || 0) || a.km - b.km).slice(0, max);
}
export const foraEm = (i) => (vale() ? doMunicipio(i, 99) : []).filter(({ e }) => e.sit > 0).sort((a, b) => ordem(b.e) - ordem(a.e) || a.km - b.km); // os rios fora do normal que o SGB acompanha para esta cidade
export function perto(lon, lat, kmMax = 80, max = 2) { return E.map((e) => ({ e, km: L.km([lon, lat], [e.lon, e.lat]) })).filter((x) => x.km <= kmMax).sort((a, b) => a.km - b.km).slice(0, max); }

export const velha = (e, agora = Date.now()) => !e.t || agora - e.t > 6 * HORA;
// Algumas estações mostram leitura acima da cota de inundação com situação oficial "Normal" (régua trocada, sensor com defeito): não tiramos conclusão, mandamos conferir no SACE
export const contradiz = (e) => !!(e.cotas && e.nivel != null && e.sit === 0 && e.cotas.some((c) => c && e.nivel >= c));
export function tendencia(e, agora = Date.now()) { // diferença entre a última leitura e a de ~3 h antes
  if (!e.hist.length || velha(e, agora) || e.nivel == null) return null;
  const alvo = e.t - 3 * HORA; let m = null;
  for (const h of e.hist) if (h[0] < e.t - HORA && (!m || Math.abs(h[0] - alvo) < Math.abs(m[0] - alvo))) m = h;
  if (!m || Math.abs(m[0] - alvo) > 2.5 * HORA) return null;
  const dif = e.nivel - m[1], horas = Math.round((e.t - m[0]) / HORA);
  return { dif, horas, sentido: Math.abs(dif) < 3 ? 0 : Math.sign(dif) };
}
export const metros = (cm) => (cm / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " m";
export function proxima(e) { // quanto falta para a próxima cota
  if (!e.cotas || e.nivel == null) return null;
  for (let n = 0; n < e.cotas.length; n++) if (e.cotas[n] && e.nivel < e.cotas[n]) return { nome: COTAS[n], falta: e.cotas[n] - e.nivel, n: n + 1 };
  return null;
}
export const linkSace = (e) => { const [b, pm, s, sr] = e.k.split("."); return `https://sace.sgb.gov.br/niveis/relatorio.php?bacia=${encodeURIComponent(b)}&pm=${pm || ""}&s=${s || ""}&sr=${sr || ""}`; };
