// Junta as fontes em UM arquivo compacto (estado.json) que o site lê.
// Os vetores s e f seguem a ORDEM de site/data/cidades.json (5.570 posições, códigos do IBGE em ordem crescente): o navegador não precisa de nomes nem de códigos.
import GEO from "../site/data/cidades.json" with { type: "json" };
import { inmet, inpe } from "./fontes.mjs";
import { compacta, REFERENCIA } from "./focos.mjs";

const IDX = new Map(GEO.c.map((c, i) => [c, i]));
export const TOTAL = GEO.c.length;
const ant = { inmet: null, inpe: null }, lido = { inmet: 0, inpe: 0 }; // último resultado bom de cada fonte e a hora dele: se uma cair, o site continua mostrando o que tinha e diz de quando é
const lidoEm = (j, nome) => { const x = j.fontes && j.fontes[nome]; return x ? x.t || (x.ok ? j.gerado : 0) : 0; };
export const focosDoDia = () => (ant.inpe && ant.inpe.pontos ? compacta(ant.inpe.pontos, (c) => IDX.get(c) ?? -1) : null); // focos.json: os pontos do mapa de fogo (só se o INPE respondeu nesta rodada)

// previo: o arquivo que já está no ar, ou uma função que o busca (só é chamada se uma fonte cair e não houver memória dela)
export async function monta(previo = null) {
  const fontes = {}, agora = Date.now();
  // prazo total por fonte: uma fonte pública lenta ou fora do ar não pode segurar o ciclo (o que já temos dela continua valendo).
  // O relógio é sempre desligado: na Cloudflare, um setTimeout esquecido manteria o objeto acordado, gastando cota à toa.
  const prazo = (p, ms, nome) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(nome + " passou do prazo de " + ms / 1000 + " s")), ms); })]).finally(() => clearTimeout(t)); };
  const [a, f] = await Promise.allSettled([prazo(inmet(), 100000, "INMET"), prazo(inpe(agora), 170000, "INPE")]);
  for (const [nome, r] of [["inmet", a], ["inpe", f]]) {
    if (r.status === "fulfilled") { ant[nome] = r.value; lido[nome] = agora; }
    fontes[nome] = { ok: r.status === "fulfilled", t: lido[nome], ...(r.status === "fulfilled" ? {} : { erro: String(r.reason && r.reason.message).slice(0, 120) }) };
  }
  if (!ant.inmet && !ant.inpe) throw new Error("nenhuma fonte respondeu");

  const avisos = (ant.inmet || []).slice().sort((x, y) => y.sev - x.sev || y.g.length - x.g.length);
  const s = new Array(TOTAL).fill(0), m = {}, alertas = [];
  avisos.forEach((x, k) => {
    const idxs = x.g.map((c) => IDX.get(c)).filter((i) => i != null);
    if (!idxs.length) return;
    const pos = alertas.length;
    alertas.push({ id: x.id, t: x.t, sev: x.sev, cor: x.cor, ini: x.ini, fim: x.fim, uf: x.uf, h: x.h, r: x.r, i: x.i, n: idxs.length });
    for (const i of idxs) { if (x.h === 0 && x.sev > s[i]) s[i] = x.sev; (m[i] || (m[i] = [])).push(pos); }
  });

  const f24 = new Array(TOTAL).fill(0), frp = {};
  let focos = 0;
  if (ant.inpe) for (const [cod, o] of ant.inpe.por) { const i = IDX.get(cod); if (i == null) continue; f24[i] = o.n; focos += o.n; if (o.frp) frp[i] = Math.round(o.frp); }

  // focos = detecções somando todos os satélites; focosRef = só o satélite de referência do INPE, o número que se usa para comparar dias
  const focosRef = ant.inpe && ant.inpe.pontos ? ant.inpe.pontos.filter((p) => p.sat === REFERENCIA).length : null;
  const r = { v: 1, gerado: agora, fontes, resumo: { focos, ...(focosRef != null ? { focosRef } : {}), alertas: alertas.filter((x) => x.h === 0).length }, alertas, s, f: f24, frp, m };
  // O coletor pode ter acabado de acordar, sem memória: se uma fonte caiu, reaproveita essa parte do arquivo anterior.
  if (typeof previo === "function") previo = ant.inmet && ant.inpe ? null : await previo();
  if (previo && previo.v === 1 && previo.s && previo.s.length === TOTAL) {
    if (!ant.inmet) { r.alertas = previo.alertas; r.s = previo.s; r.m = previo.m; r.resumo.alertas = previo.resumo.alertas; fontes.inmet.reaproveitado = true; fontes.inmet.t = lidoEm(previo, "inmet"); }
    if (!ant.inpe) { r.f = previo.f; r.frp = previo.frp; r.resumo.focos = previo.resumo.focos; if (previo.resumo.focosRef != null) r.resumo.focosRef = previo.resumo.focosRef; fontes.inpe.reaproveitado = true; fontes.inpe.t = lidoEm(previo, "inpe"); }
  }
  return r;
}
