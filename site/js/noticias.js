// Notícias: escolhe e ordena o que o coletor publicou (noticias.json) e o que a busca por assunto (/api/noticias) trouxe. Sem DOM.
import * as L from "./lugares.js";
import { semAcento } from "./texto.js";
import { HORA, DIA } from "./quando.js";

export const TEMAS = [["todos", "Tudo"], ["chuva", "Chuva"], ["fogo", "Queimadas"], ["calor", "Calor, frio e seca"], ["outros", "Outros riscos"]];
const PERGUNTA = { todos: '(chuva OR alagamento OR queimada OR incêndio OR "Defesa Civil" OR temporal OR seca)', chuva: "(chuva OR alagamento OR enchente OR temporal OR deslizamento)", fogo: '(queimada OR incêndio OR "foco de calor" OR fumaça)', calor: '("onda de calor" OR seca OR "baixa umidade" OR geada OR "frio intenso")', outros: "(terremoto OR tremor OR ciclone OR tornado OR vendaval OR granizo OR ressaca)" };
export const pergunta = (tema, { i = -1, u = 0 } = {}) => (i >= 0 ? `"${L.nome(i)}" ${L.sigla(i)} ` : u ? `"${L.NOME_UF[u]}" ` : "") + PERGUNTA[tema];

const palavras = (t) => new Set(semAcento(t).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3));
const parecidas = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n || 1); };
export function semRepetidos(l) { const out = [], ts = []; for (const n of l) { const k = palavras(n.t); if (ts.some((x) => parecidas(x, k) > 0.55)) continue; ts.push(k); out.push(n); } return out; }

// Ordem: recência com meia-vida de 36 h + peso editorial dado pelo coletor (impacto, alerta, fonte oficial) + quantos veículos deram a mesma notícia
// + (na cidade) se o nome dela está no título. Notícia grave de ontem fica acima de rotina de hoje.
export function pontos(n, local, agora = Date.now()) {
  const h = Math.max(0, (agora - n.d) / HORA);
  return 6 * Math.pow(0.5, h / 36) + (n.p ?? 3) * 0.6 + Math.min(3, (n.n || 1) - 1) * 0.8 + (n.o ? 0.5 : 0) + (local && n.mt ? 2 : 0) + (n.nv || 0) * 2;
}
export const ordena = (l, local, agora) => l.map((n) => [pontos(n, local, agora), n]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);

export function escolhe(j, { i = -1, u = 0, tema = "todos", agora = Date.now() } = {}) {
  const ok = (n) => tema === "todos" || n.tm.includes(tema), sete = agora - 7 * DIA, tres = agora - 3 * DIA;
  const itens = (j?.itens || []).filter((n) => ok(n) && n.d > sete && (i >= 0 || !n.pv)); // previsão diária de uma cidade só aparece na página da cidade
  const ev = (j?.eventos || []).filter((e) => (tema === "outros" || (tema === "todos" ? e.nv >= 2 : e.tm.includes(tema) && e.nv >= 2)));
  if (i < 0 && u) return { principal: semRepetidos(ordena([...ev.filter(() => tema === "outros"), ...itens.filter((n) => n.s.includes(u) && n.d > tres)], false, agora)), perto: [] };
  if (i < 0) return { principal: semRepetidos(ordena([...ev, ...itens.filter((n) => n.d > tres)], false, agora)), perto: [] };
  const principal = semRepetidos(ordena(itens.filter((n) => n.m.includes(i)), true, agora)), perto = [];
  for (const n of itens) { // na região: só quando a cidade vizinha (até 50 km) está no TÍTULO
    if (n.pv || !n.mt || n.m.includes(i) || n.d < tres) continue;
    let m = null; for (const k of n.m) { const d = L.kmEntre(i, k); if (d <= 50 && (!m || d < m.km)) m = { km: d, k }; }
    if (m) perto.push({ ...n, vizinha: m.k, km: m.km });
  }
  return { principal, perto: semRepetidos(ordena(perto, false, agora)).slice(0, 5) };
}
// junta com o que a busca por assunto trouxe (na cidade, só o que cita o nome dela no título)
export function completa(principal, extra, { i = -1, agora = Date.now() } = {}) {
  const nome = i >= 0 ? semAcento(L.nome(i)).toLowerCase() : "", a = (extra || []).filter((n) => !nome || semAcento(n.t).toLowerCase().includes(nome));
  return semRepetidos(i >= 0 ? [...principal, ...a] : ordena([...principal, ...a], false, agora));
}
export const linkGoogle = (q) => `https://news.google.com/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
