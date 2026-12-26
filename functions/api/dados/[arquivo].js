// Reserva: entrega os arquivos do coletor pelo endereço do próprio site, lendo direto do R2 (ligação DADOS, nas configurações do projeto no Pages).
// O site só passa por aqui se a leitura pelo endereço dos dados falhar. A borda da Cloudflare guarda a resposta, então mil pessoas ao mesmo tempo custam uma leitura.
const ARQUIVOS = new Set(["estado.json", "rios.json", "focos.json", "tremores.json", "noticias.json"]), TIPO = "application/json; charset=utf-8";
export async function onRequestGet({ request, env, params, waitUntil }) {
  const nome = params.arquivo; if (!ARQUIVOS.has(nome)) return new Response('{"erro":"não existe"}', { status: 404, headers: { "content-type": TIPO } });
  const borda = globalThis.caches && caches.default, chave = new URL("/api/dados/" + nome, request.url).href, ja = borda && (await borda.match(chave)); if (ja) return ja;
  const o = env.DADOS && (await env.DADOS.get(nome).catch(() => null)); if (!o) return new Response('{"erro":"sem leitura"}', { status: 503, headers: { "content-type": TIPO, "cache-control": "no-store" } });
  const r = new Response(o.body, { headers: { "content-type": TIPO, "cache-control": "public, max-age=20, s-maxage=30" } });
  if (borda) waitUntil(borda.put(chave, r.clone())); return r;
}
