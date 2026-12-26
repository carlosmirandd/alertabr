// Situação dos rios: 226 estações em 19 bacias, do SACE (Sistema de Alerta de Eventos Críticos, Serviço Geológico do Brasil).
// O mapa de cada bacia traz a situação de todas as estações de uma vez; o nível só está no relatório de cada uma, então ele é lido
// apenas para as que saíram do normal. O SACE recebe dados de hora em hora: aqui a leitura é a cada 25 min, poucas páginas por vez.
import { baixa } from "./fontes.mjs";
import { BACIAS, urlMapa, urlRelatorio, estacoesDoMapa, relatorio } from "../shared/sace.mjs";

const ESPERA = 25 * 60e3, GUARDA = 48 * 3600e3, MAX_RELATORIOS = 40, MIN = 6e4;

// executa em grupos pequenos para não pesar no servidor deles
export async function aosPoucos(lista, n, faz) {
  const out = new Array(lista.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, async () => { while (k < lista.length) { const i = k++; try { out[i] = { ok: true, v: await faz(lista[i]) }; } catch (e) { out[i] = { ok: false, erro: String(e.message || e).slice(0, 80) }; } } }));
  return out;
}
export const venceu = (previo, agora = Date.now(), espera = ESPERA) => !(previo && previo.v === 1 && agora - previo.gerado < espera);

// A leitura tem duas partes, que o coletor pode fazer em execuções separadas (cada uma com o próprio limite de pedidos):
// 1) a situação de todas as estações, pelo mapa de cada bacia -> { est, ler: [estações com relatório a abrir], falhou: [bacias] }
export async function situacoes(previo = null, pega = (u) => baixa(u, "text", 2, 15000)) {
  const antes = (previo && previo.v === 1 && previo.est) || {}, est = {}, falhou = [];
  const mapas = await aosPoucos(BACIAS, 4, async (b) => { const m = estacoesDoMapa(await pega(urlMapa(b)), b); if (!m.size) throw new Error(b + ": página sem estações"); return m; });
  mapas.forEach((r, i) => {
    const b = BACIAS[i];
    if (r.ok) for (const [k, sit] of r.v) est[k] = [sit];
    else { falhou.push(b); for (const k in antes) if (k.startsWith(b + ".")) est[k] = antes[k]; } // bacia fora do ar: vale o que já se sabia
  });
  if (falhou.length > BACIAS.length / 2) throw new Error(`SACE: ${falhou.length} de ${BACIAS.length} bacias não responderam (${mapas.find((r) => !r.ok).erro})`);
  // nível e tendência só de quem está (ou acabou de estar) fora do normal, os mais graves primeiro
  const novas = new Set(mapas.flatMap((r) => (r.ok ? [...r.v.keys()] : [])));
  const ler = Object.keys(est).filter((k) => novas.has(k) && (est[k][0] > 0 || (antes[k] && antes[k][0] > 0))).sort((a, b) => est[b][0] - est[a][0]).slice(0, MAX_RELATORIOS);
  return { est, ler, falhou };
}
// 2) o nível de quem está fora do normal -> { v: 1, gerado, est: { "bacia.pm.s.sr": [situação, nível em cm, minuto da leitura, [[minuto, nível], ...]] }, falhou: [bacias] }
export async function niveis({ est, ler, falhou }, previo = null, agora = Date.now(), pega = (u) => baixa(u, "text", 2, 15000)) {
  const antes = (previo && previo.v === 1 && previo.est) || {}, rel = await aosPoucos(ler, 4, async (k) => relatorio(await pega(urlRelatorio(k))));
  ler.forEach((k, i) => {
    const x = rel[i].ok ? rel[i].v : null, hist = ((antes[k] && antes[k][3]) || []).filter(([m]) => agora - m * MIN < GUARDA), sit = x && x.sit != null ? x.sit : est[k][0];
    if (x) { const m = Math.round(x.t / MIN); if (!hist.some((h) => h[0] === m)) hist.push([m, x.nivel]); hist.sort((a, b) => a[0] - b[0]); est[k] = [sit, x.nivel, m, hist.slice(-40)]; }
    else if (antes[k] && antes[k].length > 1) est[k] = [est[k][0], antes[k][1], antes[k][2], hist]; // relatório não abriu: última leitura conhecida, com a hora dela
  });
  return { v: 1, gerado: agora, est, ...(falhou.length ? { falhou } : {}) };
}
export const coletaRios = async (previo = null, agora = Date.now(), pega) => niveis(await situacoes(previo, pega), previo, agora, pega);
