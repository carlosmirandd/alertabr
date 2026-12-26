// Nível de um rio agora: GET /api/rio?k=taquari.1.2.3  ->  { nivel (cm), t, sit, cotas }
// Fonte: relatório público da estação no SACE (Serviço Geológico do Brasil). Cache de 10 min na borda: a estação só mede de 15 em 15 minutos.
import { relatorio, urlRelatorio, chaveValida } from "../../shared/sace.mjs";
const UA = "alertabr/1.0 https://github.com/carlosmirandd/alertabr";
const CAB = { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*" };

export async function onRequestGet({ request }) {
  const k = new URL(request.url).searchParams.get("k") || "";
  if (!chaveValida(k)) return new Response(JSON.stringify({ erro: "estação desconhecida" }), { status: 400, headers: CAB });
  const chave = new Request("https://cache.alertabr/rio?k=" + k), cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) { const hit = await cache.match(chave); if (hit) return hit; }
  try {
    const r = await fetch(urlRelatorio(k), { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error("fonte " + r.status);
    const x = relatorio(await r.text()); if (!x) throw new Error("relatório sem leitura");
    const resp = new Response(JSON.stringify({ ...x, fonte: "SACE/SGB" }), { headers: { ...CAB, "cache-control": "public, max-age=300, s-maxage=600" } });
    if (cache) await cache.put(chave, resp.clone());
    return resp;
  } catch (e) {
    return new Response(JSON.stringify({ erro: String(e.message || e) }), { status: 502, headers: { ...CAB, "cache-control": "public, max-age=60" } });
  }
}
