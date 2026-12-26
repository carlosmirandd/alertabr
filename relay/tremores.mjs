// Tremores de terra dos últimos 90 dias: serviço FDSN do Centro de Sismologia da USP (Rede Sismográfica Brasileira). Só eventos classificados como terremoto
// (detonação de pedreira fica de fora). Nome de sismólogo e de estação nunca é guardado.
import GEO from "../site/data/cidades.json" with { type: "json" };
import { baixa } from "./fontes.mjs";
import * as L from "../site/js/lugares.js";

if (!L.pronto()) L.instala(GEO);
const DIAS = 90;
export const urlUsp = (agora = Date.now()) => `https://moho.iag.usp.br/fdsnws/event/1/query?format=text&starttime=${new Date(agora - DIAS * 864e5).toISOString().slice(0, 10)}&minlatitude=-34&maxlatitude=6&minlongitude=-75&maxlongitude=-28&orderby=time&limit=400`;

export function leTremores(txt) { // EventID|Time|Latitude|Longitude|Depth/km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType
  const linhas = String(txt).trim().split(/\r?\n/), cab = linhas[0].replace(/^#/, "").split("|"), c = (n) => cab.indexOf(n), out = [];
  if (c("Time") < 0 || c("Magnitude") < 0) throw new Error("USP: formato mudou");
  for (const l of linhas.slice(1)) {
    const p = l.split("|"); if (c("EventType") >= 0 && p[c("EventType")] !== "earthquake") continue;
    const lugar = /^(.*)\/([A-Z]{2})$/.exec((p[c("EventLocationName")] || "").trim()); if (!lugar || !L.COD_UF[lugar[2]]) continue; // sem a sigla do estado, o tremor é de outro país
    const t = Date.parse(p[c("Time")].slice(0, 23) + "Z"), mag = parseFloat(p[c("Magnitude")]), i = L.acha(lugar[2], L.slug(lugar[1])); if (!t || !isFinite(mag)) continue;
    out.push({ id: p[c("EventID")], t, lat: +(+p[c("Latitude")]).toFixed(3), lon: +(+p[c("Longitude")]).toFixed(3), prof: Math.round(parseFloat(p[c("Depth/km")]) || 0), mag: Math.round(mag * 10) / 10, ...(i >= 0 ? { m: i } : {}) });
  }
  return out.sort((a, b) => b.t - a.t);
}
export async function coletaTremores(agora = Date.now(), pega = (u) => baixa(u, "text", 2, 25000)) { return { v: 1, gerado: agora, dias: DIAS, itens: leTremores(await pega(urlUsp(agora))) }; }
