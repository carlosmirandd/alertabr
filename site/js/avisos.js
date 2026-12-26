// Avisos do INMET: junta repetidos, diz quais valem em cada hora e conta municípios e pessoas. Sem DOM.
import { semAcento } from "./texto.js";
import { deBrasilia, diaDe, doDia, HORA, DIA } from "./quando.js";

export const GRAVIDADE = { 1: "Perigo potencial", 2: "Perigo", 3: "Grande perigo" }; // nomes oficiais do INMET (amarelo, laranja e vermelho)
export const SEM_AVISO = "Sem aviso";

// nome do aviso -> desenho e guia do que fazer (a primeira regra que casar vale)
const REGRAS = [
  [/acumulado/, "acumulado"], [/granizo/, "granizo"], [/\braios?\b/, "raio"], [/tempest|trovo/, "tempestade"], [/alag|inunda|enxurr|enchente/, "enchente"], [/desliz|escorreg/, "deslizamento"],
  [/chuva|precipit/, "chuva"], [/costeir/, "vento"], [/ressaca|\bmar\b|\bonda alta/, "ressaca"], [/vendaval|vento|rajada|ciclone/, "vendaval"], [/umidade|seca|estiagem/, "seco"],
  [/calor|altas? temperatura/, "calor"], [/frio|geada|declinio|neve|friagem|baixas? temperatura/, "frio"], [/nevoeiro|neblina|nevoa/, "nevoeiro"], [/fumaca/, "fumaca"], [/incend|queimad|fogo/, "fogo"],
];
export function riscoDe(titulo) { const t = semAcento(titulo).toLowerCase(); for (const [r, nome] of REGRAS) if (r.test(t)) return nome; return "aviso"; }

// Lê o estado.json. O INMET repete o mesmo aviso em "hoje" e em "próximos dias": aqui ele vira um só, com o começo e o fim oficiais.
export function prepara(estado) {
  const lista = [], porId = new Map(), novo = [];
  (estado.alertas || []).forEach((a, p) => {
    const chave = a.id != null ? String(a.id) : "p" + p;
    let k = porId.get(chave);
    if (k == null) {
      k = lista.length; porId.set(chave, k);
      const ini = deBrasilia(a.ini), fim = deBrasilia(a.fim);
      lista.push({ id: chave, t: a.t, sev: a.sev, risco: riscoDe(a.t), ini: Number.isNaN(ini) ? -Infinity : ini, fim: Number.isNaN(fim) ? Infinity : fim, r: limpa(a.r), i: limpa(a.i), mun: new Set() });
    }
    novo[p] = k;
  });
  const porMun = {};
  for (const i in estado.m || {}) {
    const l = [...new Set(estado.m[i].map((p) => novo[p]).filter((k) => k != null))];
    if (l.length) { porMun[i] = l; for (const k of l) lista[k].mun.add(+i); }
  }
  const f = (estado.fontes || {}).inmet; // quando o INMET não responde, o arquivo novo repete os avisos da última leitura boa: a hora que vale é a dela
  return { lista: lista.map((a) => ({ ...a, n: a.mun.size })), porMun, lido: f && !f.ok ? f.t || 0 : estado.gerado, n: (estado.s || []).length };
}
const limpa = (l) => [...new Set((l || []).map((x) => String(x || "").replace(/\s+/g, " ").trim()).filter(Boolean))];

export const vigente = (a, t) => a.ini <= t && t < a.fim;
const pior = (x, y) => y.sev - x.sev || x.fim - y.fim || x.ini - y.ini;

export function doMunicipio(P, i, t = Date.now()) { // em vigor (o mais grave primeiro) e previstos (o que começa antes primeiro)
  const l = emenda((P.porMun[i] || []).map((k) => P.lista[k]).filter((a) => a.fim > t));
  return { agora: l.filter((a) => vigente(a, t)).sort(pior), depois: l.filter((a) => a.ini > t).sort((x, y) => x.ini - y.ini || y.sev - x.sev) };
}
// O INMET repete o mesmo aviso dia após dia. Para quem mora no lugar é um só: do primeiro começo ao último fim, se não houver intervalo
export function emenda(lista) {
  const l = [];
  for (const a of [...lista].sort((x, y) => x.ini - y.ini || y.fim - x.fim)) {
    const o = l.find((x) => x.t === a.t && x.sev === a.sev && a.ini <= x.fim + HORA);
    if (o) { o.fim = Math.max(o.fim, a.fim); o.r = [...new Set([...o.r, ...a.r])]; o.i = [...new Set([...o.i, ...a.i])]; } else l.push({ ...a });
  }
  return l;
}
export function gravidades(P, t = Date.now(), so = null) { // a pior gravidade de cada município na hora t (0 = sem aviso). so = Set com o id dos avisos que interessam
  const s = new Uint8Array(P.n);
  for (const a of P.lista) if ((!so || so.has(a.id)) && vigente(a, t)) for (const i of a.mun) if (a.sev > s[i]) s[i] = a.sev;
  return s;
}
export function conta(s, hab = null, lista = null) { // municípios e pessoas por gravidade; lista = só estes municípios
  const r = { n: [0, 0, 0, 0], p: [0, 0, 0, 0] }, soma = (i) => { r.n[s[i]]++; if (hab) r.p[s[i]] += hab[i] || 0; };
  if (lista) lista.forEach(soma); else for (let i = 0; i < s.length; i++) soma(i);
  return { ...r, com: r.n[1] + r.n[2] + r.n[3], pessoas: r.p[1] + r.p[2] + r.p[3], total: r.n[0] + r.n[1] + r.n[2] + r.n[3] };
}
// avisos que atingem um conjunto de municípios (um estado) ou o país, com a contagem só daquele conjunto
export function daRegiao(P, t = Date.now(), dentro = null) {
  const l = [];
  for (const a of P.lista) { if (a.fim <= t) continue; let n = a.n; if (dentro) { n = 0; for (const i of a.mun) if (dentro(i)) n++; } if (n) l.push({ ...a, n }); }
  return { agora: l.filter((a) => vigente(a, t)).sort((x, y) => y.sev - x.sev || y.n - x.n), depois: l.filter((a) => a.ini > t).sort((x, y) => x.ini - y.ini || y.sev - x.sev || y.n - x.n) };
}
// Vários avisos do mesmo tipo e gravidade para a mesma hora (o INMET separa por região) viram uma linha na lista
export function agrupa(lista) {
  const g = new Map();
  for (const a of lista) {
    const k = [a.t, a.sev, a.ini > Date.now() ? a.ini : 0, a.fim].join("|"), o = g.get(k);
    if (o) { o.n += a.n; o.partes.push(a); for (const i of a.mun) o.mun.add(i); } else g.set(k, { ...a, mun: new Set(a.mun), partes: [a] });
  }
  return [...g.values()].map((o) => ({ ...o, n: Math.min(o.n, o.partes.length > 1 && o.n > o.mun.size ? o.mun.size : o.n) }));
}
// quantos municípios em cada gravidade, de "passo" em "passo" horas: a régua das próximas 72 horas
export function serie(P, t0, horas = 72, passo = 3, dentro = null) {
  const out = [];
  for (let h = 0; h <= horas; h += passo) { const s = gravidades(P, t0 + h * HORA), n = [0, 0, 0, 0]; for (let i = 0; i < s.length; i++) if (!dentro || dentro(i)) n[s[i]]++; out.push({ h, n }); }
  return out;
}
// Quadro dos próximos dias: uma linha por tipo de aviso, uma coluna por dia e, em cada cruzamento, a pior gravidade e quantos municípios
export function quadro(lista, { dentro = null, fuso = -3, agora = Date.now(), max = 5 } = {}) {
  const hoje = diaDe(agora, fuso), tipos = new Map(); let ultimo = hoje + 3;
  for (const a of lista) for (let d = Math.max(hoje, diaDe(a.ini, fuso)), fim = Math.min(hoje + max - 1, diaDe(a.fim - 1, fuso)); d <= fim; d++) {
    const o = tipos.get(a.t) || tipos.set(a.t, { t: a.t, risco: a.risco, sev: 0, n: 0, dias: {} }).get(a.t), c = (o.dias[d] ||= { sev: 0, mun: new Set() });
    if (a.sev > c.sev) c.sev = a.sev; for (const i of a.mun) if (!dentro || dentro(i)) c.mun.add(i); if (d > ultimo) ultimo = d;
  }
  const linhas = [...tipos.values()]; for (const o of linhas) for (const c of Object.values(o.dias)) { c.n = c.mun.size; delete c.mun; o.sev = Math.max(o.sev, c.sev); o.n = Math.max(o.n, c.n); }
  return { dias: Array.from({ length: ultimo - hoje + 1 }, (_, k) => hoje + k), linhas: linhas.sort((x, y) => y.sev - x.sev || y.n - x.n) };
}
export function doCruzamento(lista, t, d, { fuso = -3, agora = Date.now() } = {}) { // os avisos de um tipo num dia, os municípios e a hora daquele dia em que mais gente está sob ele (0 = agora)
  const a0 = doDia(d, fuso), l = lista.filter((a) => a.t === t && a.ini < a0 + DIA && a.fim > Math.max(a0, agora)), soma = (h) => l.reduce((n, a) => n + (vigente(a, h) ? a.n : 0), 0);
  const horas = [a0 + 12 * HORA, ...l.map((a) => Math.max(a.ini, a0))].filter((h) => h > agora), t1 = soma(agora) && a0 <= agora ? 0 : horas.reduce((m, h) => (soma(h) > soma(m) ? h : m), horas[0] || 0);
  return { lista: l, ids: new Set(l.map((a) => a.id)), mun: [...new Set(l.flatMap((a) => [...a.mun]))], hora: t1 };
}
export function estados(a, ufDe) { // estados de um aviso, do que tem mais municípios para o que tem menos
  const c = {}; for (const i of a.mun) { const u = ufDe(i); c[u] = (c[u] || 0) + 1; }
  return Object.entries(c).sort((x, y) => y[1] - x[1]).map(([u, n]) => ({ uf: +u, n }));
}
