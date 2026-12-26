// O que o coletor faz, em etapas pequenas e independentes: se uma fonte falhar, o arquivo dela continua no ar como estava e o resto segue.
// Quem roda as etapas passa um "chão" com { le(arquivo), grava(arquivo, corpo), st: { get, put, delete }, fatias }:
//   worker.mjs = Cloudflare (R2 e objeto durável)      relay.mjs = este computador (pasta em disco)
import { monta, focosDoDia } from "./monta.mjs";
import { coletaNoticias } from "./noticias.mjs";
import { situacoes, niveis } from "./rios.mjs";
import { coletaTremores } from "./tremores.mjs";
import { orcamento } from "./fontes.mjs";

const MIN = 6e4, DE_NOVO = 9 * MIN; // etapa que falhou volta em ~10 min, sem insistir com a fonte
const segundos = (ms) => (ms / 1000).toFixed(1).replace(".", ",") + " s";
const fonte = (f) => (f.ok ? "ok" : "FALHOU: " + f.erro);

async function publicaRios(c, parcial, antes) {
  const r = await niveis(parcial, antes); await c.grava("rios.json", r);
  return `${Object.keys(r.est).length} estações, ${Object.values(r.est).filter((x) => x[0] > 0).length} fora do normal, ${Object.values(r.est).filter((x) => x.length > 1).length} com nível${r.falhou ? ", sem resposta: " + r.falhou.join(" ") : ""}`;
}
// na ordem de importância. cada = intervalo mínimo entre duas leituras (o relógio bate de 5 em 5 min)
export const ETAPAS = {
  // estado.json: avisos do INMET e focos do INPE por município. focos.json: os pontos do mapa de fogo
  estado: { cada: 4 * MIN, async faz(c) {
    const e = await monta(() => c.le("estado.json")); await c.grava("estado.json", e);
    const f = focosDoDia(); if (f) await c.grava("focos.json", f);
    return `${e.resumo.alertas} avisos hoje, ${e.resumo.focos} focos em 24 h, INMET ${fonte(e.fontes.inmet)}, INPE ${fonte(e.fontes.inpe)}`;
  } },
  // segunda parte dos rios: só roda quando a primeira deixou relatórios para abrir
  niveis: { cada: Infinity, async faz(c) { const p = await c.st.get("rios"); if (!p) return "nada a abrir"; await c.st.delete("rios"); return publicaRios(c, p, await c.le("rios.json")); } },
  // noticias.json: uma fatia dos feeds por vez
  noticias: { cada: 4 * MIN, async faz(c) {
    const partes = c.fatias || 1, parte = (((await c.st.get("fatia")) ?? -1) + 1) % partes; await c.st.put("fatia", parte);
    const n = await coletaNoticias(await c.le("noticias.json"), { parte, partes }); await c.grava("noticias.json", n);
    const f = Object.entries(n.fontes), mudas = f.filter(([, x]) => !x.ok).map(([id, x]) => `${id} (${x.erro})`);
    return `${n.itens.length} notícias, ${n.eventos.length} eventos, ${f.length - mudas.length} de ${f.length} fontes ok${mudas.length ? ", sem resposta: " + mudas.join(", ") : ""}`;
  } },
  // rios.json: situação das estações do SACE/SGB
  rios: { cada: 24 * MIN, async faz(c) {
    const antes = await c.le("rios.json"), p = await situacoes(antes); if (!p.ler.length) return publicaRios(c, p, antes);
    await c.st.put("rios", p); return { depois: "niveis", txt: `${Object.keys(p.est).length} estações, ${p.ler.length} relatórios a abrir` };
  } },
  // tremores.json: Centro de Sismologia da USP
  tremores: { cada: 55 * MIN, async faz(c) { const t = await coletaTremores(); await c.grava("tremores.json", t); return `${t.itens.length} em ${t.dias} dias`; } },
};

// feito[nome] = quando a etapa rodou; 0 = outra etapa pediu para rodar já
export const proxima = (feito, agora) => Object.keys(ETAPAS).find((n) => feito[n] === 0 || (ETAPAS[n].cada !== Infinity && agora - (feito[n] ?? -Infinity) >= ETAPAS[n].cada)) || null;

// Faz UMA etapa vencida. Devolve true se ainda há outra esperando.
export async function rodada(c, pedidos = Infinity) {
  const feito = (await c.st.get("feito")) || {}, t0 = Date.now(), nome = proxima(feito, t0); if (!nome) return false;
  const { cada, faz } = ETAPAS[nome], fim = (t) => { if (cada === Infinity) delete feito[nome]; else feito[nome] = t; };
  fim(t0 - cada + DE_NOVO); await c.st.put("feito", feito); // se a execução morrer no meio, esta etapa espera a vez dela e as outras seguem
  orcamento(pedidos);
  try {
    const r = await faz(c); fim(t0); if (r && r.depois) feito[r.depois] = 0;
    console.log(`${nome}: ${(r && r.txt) || r} (${segundos(Date.now() - t0)})`);
  } catch (e) { console.error(`${nome}: ERRO ${String((e && e.message) || e).replace(/\s+/g, " ").slice(0, 240)} (${segundos(Date.now() - t0)})`); }
  await c.st.put("feito", feito);
  return !!proxima(feito, Date.now());
}
