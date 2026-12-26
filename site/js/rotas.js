// Endereço da página <-> o que está na tela. /  /rj  /rj/niteroi  /rj/niteroi/icarai  /guia  /guia/enchente   e a camada do mapa em ?mapa=fogo
import * as L from "./lugares.js";
import { porSlug, GUIA } from "./guia-dados.js";
import * as T from "./titulos.js";

export const CAMADAS = ["avisos", "enchentes", "fogo", "nuvens", "tremores"];
const VAZIO = { vista: "br", u: 0, i: -1, lugar: "", risco: "", camada: "avisos" };

export function le(loc = location) { // -> estado; troca = endereço novo quando o antigo mudou de lugar; nao = página que não existe
  const p = loc.pathname.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } }), q = new URLSearchParams(loc.search), h = new URLSearchParams(loc.hash.slice(1));
  const o = { ...VAZIO }, c = q.get("mapa") || q.get("camada") || h.get("camada");
  if (c) o.camada = c === "focos" ? "fogo" : CAMADAS.includes(c) ? c : "avisos";
  // endereços da versão anterior: #m=3303302, #uf=33
  if (h.get("m") || h.get("uf")) {
    const i = h.get("m") ? L.posicao(h.get("m")) : -1, u = +h.get("uf") || 0;
    if (i >= 0) return { ...o, vista: "mun", i, u: L.uf(i), troca: true };
    if (L.SIGLA[u]) return { ...o, vista: "uf", u, troca: true };
    return { ...o, troca: true };
  }
  if (!p.length || p[0] === "index.html") return o;
  if (p[0].toLowerCase() === "guia") { const r = p[1] ? porSlug(p[1].toLowerCase()) : ""; return p[1] && !r ? { ...o, vista: "guia", troca: true } : { ...o, vista: "guia", risco: r }; }
  const u = L.COD_UF[p[0].toUpperCase()]; if (!u) return { ...o, nao: true };
  if (!p[1]) return { ...o, vista: "uf", u };
  const i = L.acha(p[0], p[1]); if (i < 0) return { ...o, vista: "uf", u, nao: true };
  return { ...o, vista: "mun", i, u, lugar: p[2] ? p[2].toLowerCase() : "" };
}
export function escreve(e) {
  const p = e.vista === "guia" ? "/guia" + (e.risco ? "/" + GUIA[e.risco].slug : "") : e.vista === "mun" ? L.caminho(e.i) + (e.lugar ? "/" + e.lugar : "") : e.vista === "uf" ? L.caminhoUf(e.u) : "/";
  return p + (e.camada && e.camada !== "avisos" ? "?mapa=" + e.camada : "");
}
export function titulo(e, nomeLugar = "") {
  return e.vista === "br" ? T.BRASIL[0] : (e.vista === "guia" ? T.guia(e.risco) : e.vista === "uf" ? T.estado(e.u) : T.cidade((nomeLugar ? nomeLugar + ", " : "") + L.nomeCompleto(e.i)))[0] + " | AlertaBR";
}
