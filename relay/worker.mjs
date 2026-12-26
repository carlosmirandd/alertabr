// Coletor do alertabr na Cloudflare: lê as fontes oficiais e grava no R2 os arquivos que o site abre (as etapas estão em etapas.mjs).
// Não há senha nem token: o R2 chega por ligação direta (DADOS) e o Worker não tem endereço público.
// Um relógio (cron, a cada 5 min) acorda UM objeto durável, que faz uma etapa por alarme, uma depois da outra. É assim porque, no plano grátis,
// um Worker comum só tem 10 ms de CPU e 50 pedidos para fora por execução: cada alarme tem os próprios limites, e nunca há dois rodando juntos.
import { DurableObject } from "cloudflare:workers";
import { rodada } from "./etapas.mjs";

const PEDIDOS = 48, FATIAS = 3; // cada feed de notícia é lido de 15 em 15 min
// Por quanto tempo o navegador e a borda da Cloudflare podem guardar cada arquivo
const CACHE = (k) => (k === "estado.json" ? "public, max-age=15, s-maxage=15, stale-while-revalidate=60, stale-if-error=600" : "public, max-age=60, s-maxage=60, stale-while-revalidate=300, stale-if-error=1800");

export class Coletor extends DurableObject {
  chao = {
    fatias: FATIAS, st: this.ctx.storage,
    le: async (k) => { try { const o = await this.env.DADOS.get(k); return o ? await o.json() : null; } catch (e) { return null; } },
    grava: (k, corpo) => this.env.DADOS.put(k, JSON.stringify(corpo), { httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: CACHE(k) } }),
  };
  async acorda() { if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now()); }
  async alarm() { if (await rodada(this.chao, PEDIDOS)) await this.ctx.storage.setAlarm(Date.now()); }
}
export default { async scheduled(ev, env) { await env.COLETOR.get(env.COLETOR.idFromName("unico"), { locationHint: "sam" }).acorda(); } };
