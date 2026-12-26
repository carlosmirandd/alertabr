// Leitura das páginas públicas do SACE (Sistema de Alerta de Eventos Críticos, Serviço Geológico do Brasil).
// Usado pelo coletor (situação de todas as estações) e pela função /api/rio (nível de uma estação na hora em que a pessoa abre a cidade).
export const BACIAS = "amazonas paraguai doce cai muriae acre madeira parnaiba branco taquari xingu mundau velhas itapecuru pomba saofrancisco guaiba araguaia uruguai".split(" ");
export const urlMapa = (b) => `https://sace.sgb.gov.br/niveis/estacoes_mapa.php?bacia=${b}`;
export const urlRelatorio = (k) => { const [b, pm, s, sr] = k.split("."); return `https://sace.sgb.gov.br/niveis/relatorio.php?apenas_grafico=sim&bacia=${b}&pm=${pm || ""}&s=${s || ""}&sr=${sr || ""}`; };
export const chaveValida = (k) => /^[a-z]{3,14}\.\d{0,4}\.\d{0,4}\.\d{0,4}$/.test(k) && BACIAS.includes(k.split(".")[0]);

// A cor do marcador é a situação oficial da estação
const COR = { "#00ff33": 0, "#ffff00": 1, "#ff9933": 2 };
export function estacoesDoMapa(html, bacia) { // -> Map("bacia.pm.s.sr" -> 0 normal, 1 atenção, 2 alerta, 9 fora do normal com cor que não conhecemos)
  const out = new Map();
  for (const b of String(html).split(/const popupContent/).slice(1)) {
    const id = (/^(\w+)/.exec(b) || [])[1], c = /L\.circleMarker\(\s*\[?\s*[-\d.]+\s*,\s*[-\d.]+/.test(b), cor = (/fillColor["']?\s*:\s*["'](#?\w+)["']/.exec(b) || [])[1];
    if (!id || !c || !cor) continue;
    const n = (r) => (r.exec(id) || [])[1] || "";
    out.set([bacia, n(/_pm(\d*)/), n(/_s(\d*)_/), n(/_sr(\d*)/)].join("."), COR[cor.toLowerCase()] ?? 9);
  }
  return out;
}
const SIT = [[/inundacao severa/, 4], [/inundacao/, 3], [/alerta/, 2], [/atencao/, 1], [/normal/, 0]];
const num = (t) => (t == null ? null : Math.round(parseFloat(t.replace(/\./g, "").replace(",", "."))));
const texto = (h) => String(h).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&(\w)(acute|grave|circ|tilde|cedil);/g, "$1").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").toLowerCase();
// Texto visível do relatório: "1.298 Cota (cm) Última medição: 25/12/2026 18:30 Situação: Normal ... Cota de Atenção >= 1.500 ..."
export function relatorio(html) {
  const t = texto(html), m = /(-?[\d.]+(?:,\d+)?) cota \(cm\) ultima medicao: (\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(t); if (!m) return null;
  const sit = ((/situacao: ([a-z ]{4,40})/.exec(t) || [])[1] || "").split(/ (?:nivel|cota) /)[0], s = SIT.find(([r]) => r.test(sit)), cota = (n) => num((new RegExp(`cota de ${n} >= ([\\d.]+)`).exec(t) || [])[1]);
  return { nivel: num(m[1]), t: Date.UTC(+m[4], +m[3] - 1, +m[2], +m[5] + 3, +m[6]), sit: s ? s[1] : null, cotas: ["atencao", "alerta", "inundacao", "inundacao severa"].map(cota) }; // o SACE escreve a hora de Brasília
}
