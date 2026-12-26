// Os três gráficos do site, em SVG: a régua dos próximos dias (Brasil e estados), a régua do tempo hora a hora e a régua do rio. Sem DOM: devolvem texto.
import { esc } from "./texto.js";
import * as Q from "./quando.js";
import { noites } from "./sol.js";
import { frase, num } from "./pecas.js";
import { GRAVIDADE } from "./avisos.js";
import { COTAS } from "./rios.js";
import { HORA } from "./quando.js";

const f1 = (x) => Math.round(x * 10) / 10;
const topo = (x, y, w, h, r) => { r = Math.min(r, w / 2, h); return `M${f1(x)} ${f1(y + h)}v${f1(-(h - r))}q0 ${-r} ${r} ${-r}h${f1(w - 2 * r)}q${r} 0 ${r} ${r}v${f1(h - r)}z`; }; // canto redondo só na ponta do dado

// ---------- próximos dias: quantos municípios em cada gravidade, de 3 em 3 horas ----------
export function brasil(s, { t0, w = 340, h = 92, fuso = -3, passo = 3 } = {}) {
  const n = s.length, p = w / n, larg = Math.min(24, p - 2), max = Math.max(1, ...s.map((x) => x.n[1] + x.n[2] + x.n[3])), alt = h - 14, base = h, e = alt / max;
  let g = `<path class="grade" d="M0 ${14.5}H${w}M0 ${base + 0.5}H${w}"/><text class="topo-y" x="${w}" y="9.5" text-anchor="end">${num(max)} ${max === 1 ? "município" : "municípios"}</text>`, barras = "", eixo = "";
  s.forEach((x, k) => {
    let y = base, partes = ""; const px = k * p + (p - larg) / 2, cheias = [3, 2, 1].filter((v) => x.n[v]);
    cheias.forEach((v, o) => { const a = Math.max(1.5, x.n[v] * e - (o ? 2 : 0)); if (o) y -= 2; y -= a; partes += o === cheias.length - 1 ? `<path class="g${v}" d="${topo(px, y, larg, a, 4)}"/>` : `<rect class="g${v}" x="${f1(px)}" y="${f1(y)}" width="${f1(larg)}" height="${f1(a)}"/>`; });
    barras += `<g class="col" data-k="${k}">${partes}</g>`;
  });
  // dias na base
  let ini = 0;
  for (let k = 1; k <= n; k++) if (k === n || Q.diaDe(t0 + k * passo * HORA, fuso) !== Q.diaDe(t0 + ini * passo * HORA, fuso)) {
    const larguraDia = (k - ini) * p, t = t0 + ini * passo * HORA, nome = Q.diaDe(t, fuso) === Q.diaDe(t0, fuso) ? "hoje" : Q.diaCurto(t, fuso) + " " + Q.noFuso(t, fuso).getUTCDate();
    if (ini) eixo += `<path class="grade" d="M${f1(ini * p)} 14V${base + 6}"/>`;
    if (larguraDia > 26) eixo += `<text x="${f1(ini * p + (ini ? 5 : 0))}" y="${base + 16}">${nome}</text>`; ini = k;
  }
  return `<svg viewBox="0 -6 ${w} ${h + 26}" role="img" aria-label="Municípios sob aviso nas próximas ${(n - 1) * passo} horas. Agora, ${num(s[0].n[1] + s[0].n[2] + s[0].n[3])}.">${g}${barras}${eixo}<g class="ponteiro" style="--x:${f1(p / 2)}px"><path d="M0 8V${base}"/><circle cy="4" r="6.5"/></g></svg>`;
}
export const passoX = (n, w) => w / n;

// ---------- hora a hora: temperatura em cima, chuva embaixo, no mesmo eixo de tempo ----------
export function tempo(hs, avisos, { lat, lon, fuso = -3, agora = Date.now(), passo = 24 } = {}) {
  const n = hs.temp.length, w = n * passo, x = (t) => ((t - hs.t0) / HORA) * passo + passo / 2, fim = hs.t0 + n * HORA;
  const linhasAv = [], faixas = avisos.filter((a) => a.fim > hs.t0 && a.ini < fim).sort((a, b) => a.ini - b.ini || b.sev - a.sev).map((a) => { let k = linhasAv.findIndex((f) => f <= a.ini); if (k < 0) k = linhasAv.push(0) - 1; linhasAv[k] = a.fim; return { a, k }; }).filter(({ k }) => k < 4); // avisos que não se cruzam dividem a mesma fileira
  const nf = Math.min(4, linhasAv.length), hf = nf ? nf * 23 + 5 : 0, y0 = 20 + hf, hT = 64, molhado = hs.chuva.some((c) => c >= 0.1), hC = molhado ? 40 : 0, yC = y0 + hT + (molhado ? 18 : 6), base = yC + hC, H = base + 22;
  const mi = Math.min(...hs.temp), ma = Math.max(...hs.temp), y = (v) => y0 + 16 + (1 - (v - mi) / (ma - mi || 1)) * (hT - 32);
  let fundo = "", linhas = "", txt = "";
  for (const [a, b] of noites(hs.t0 - HORA / 2, fim - HORA / 2, lat, lon)) fundo += `<rect class="noite" x="${f1(Math.max(0, x(a)))}" y="${y0}" width="${f1(Math.min(w, x(b)) - Math.max(0, x(a)))}" height="${base - y0}"/>`;
  for (let k = 0; k < n; k++) {
    const t = hs.t0 + k * HORA, hh = Q.noFuso(t, fuso).getUTCHours();
    if (hh === 0 || k === 0) { if (k) linhas += `<path class="grade" d="M${k * passo} 4V${base}"/>`; if (n - k > 3 && (k || (24 - hh) * passo > 40)) txt += `<text class="forte" x="${k * passo + (k ? 6 : 2)}" y="13">${Q.dia(t, fuso, agora).replace(/^./, (c) => c.toUpperCase())}</text>`; }
    if (hh % 3 === 0) txt += `<text x="${k * passo + passo / 2}" y="${H - 5}" text-anchor="middle">${hh}h</text>`;
  }
  // avisos do INMET no período
  let av = "";
  faixas.forEach(({ a, k }) => { const xa = Math.max(0, x(a.ini) - passo / 2), xb = Math.min(w, x(a.fim) - passo / 2), yy = 20 + k * 23, larg = Math.max(8, xb - xa); av += `<g class="s${a.sev}"><rect class="fx" x="${f1(xa)}" y="${yy}" width="${f1(larg)}" height="20" rx="4"/><text class="fxt" x="${f1(xa + 8)}" y="${yy + 14.5}">${larg > 90 ? esc(frase(a.t)) + (larg > 260 ? ", " + GRAVIDADE[a.sev].toLowerCase() : "") : ""}</text></g>`; });
  // temperatura: linha e só os extremos com número
  const pts = hs.temp.map((v, k) => [k * passo + passo / 2, y(v)]), linha = "M" + pts.map((p) => p.map(f1).join(" ")).join("L");
  let marcas = "";
  for (const k of extremos(hs.temp)) { const alto = ehPico(hs.temp, k), [px, py] = pts[k]; marcas += `<circle cx="${px}" cy="${f1(py)}" r="4"/><text class="forte" x="${Math.min(w - 14, Math.max(14, px))}" y="${f1(alto ? py - 9 : py + 18)}" text-anchor="middle">${Math.round(hs.temp[k])}°</text>`; }
  // chuva: barras com número só na maior de cada pancada
  let ch = "";
  if (molhado) {
    const cm = Math.max(4, ...hs.chuva), ec = (hC - 14) / cm; ch += `<path class="grade" d="M0 ${base + 0.5}H${w}"/>`;
    hs.chuva.forEach((c, k) => { if (c < 0.1) return; const a = Math.max(2, c * ec); ch += `<path class="chuva" d="${topo(k * passo + 3, base - a, passo - 6, a, 4)}"/>`; });
    for (const k of picosChuva(hs.chuva)) ch += `<text class="forte" x="${Math.min(w - 20, Math.max(20, k * passo + passo / 2))}" y="${f1(base - Math.max(2, hs.chuva[k] * ec) - 4)}" text-anchor="middle">${milimetros(hs.chuva[k])}</text>`;
  } else ch = `<path class="grade" d="M0 ${base + 0.5}H${w}"/>`;
  return { w, h: H, passo, svg: `<svg style="width:${w}px;height:${H}px" viewBox="0 0 ${w} ${H}" role="img" aria-label="Temperatura e chuva hora a hora nas próximas ${n} horas: mínima de ${Math.round(mi)} e máxima de ${Math.round(ma)} graus. ${molhado ? "Há chuva prevista." : "Sem chuva prevista."} Os números estão na tabela, no botão acima."><g>${fundo}${linhas}${av}</g><path class="linha-temp" d="${linha}"/><g class="pontas">${marcas}</g>${ch}${txt}<g class="ponteiro" style="--x:${passo / 2}px"><path d="M0 ${y0}V${base}"/></g></svg>` };
}
export const milimetros = (c) => `${c >= 10 ? Math.round(c) : f1(c).toLocaleString("pt-BR")} mm`;
const ehPico = (v, k) => { const a = v[Math.max(0, k - 1)], b = v[Math.min(v.length - 1, k + 1)]; return v[k] >= a && v[k] >= b && !(v[k] === a && v[k] === b); };
function extremos(v) { // máxima e mínima de cada trecho de 24 h, sem números encostados
  const out = [];
  for (let a = 0; a < v.length; a += 24) { const b = Math.min(v.length, a + 24); if (b - a < 9) break; let hi = a, lo = a; for (let k = a; k < b; k++) { if (v[k] > v[hi]) hi = k; if (v[k] < v[lo]) lo = k; } out.push(hi, lo); }
  return [...new Set(out)].sort((x, y) => x - y).filter((k, n, l) => !n || k - l[n - 1] >= 2);
}
function picosChuva(c) { const out = []; let ini = -1; for (let k = 0; k <= c.length; k++) { const m = k < c.length && c[k] >= 0.1; if (m && ini < 0) ini = k; if (!m && ini >= 0) { let p = ini; for (let q = ini; q < k; q++) if (c[q] > c[p]) p = q; if (c[p] >= 0.5 && (!out.length || p - out[out.length - 1] >= 3)) out.push(p); ini = -1; } } return out; }

// ---------- régua do rio: nível de agora contra as cotas oficiais ----------
export function rio(e, { w = 136, h = 178 } = {}) {
  const cotas = (e.cotas || []).map((c, k) => (c ? { c, k } : null)).filter(Boolean), alto = Math.max(e.nivel || 0, ...cotas.map((c) => c.c)) * 1.07 || 100, baixo = Math.min(0, e.nivel ?? 0), y = (v) => 6 + (1 - (v - baixo) / (alto - baixo)) * (h - 12), base = h - 6, L = 30;
  let out = "", rot = ""; const passo = [10, 25, 50, 100, 200, 250, 500, 1000].find((p) => (alto - baixo) / p <= 12) || 2000;
  for (let v = Math.ceil(baixo / passo) * passo, k = 0; v < alto; v += passo, k++) out += k % 2 ? "" : `<rect class="dente" x="0" y="${f1(y(Math.min(alto, v + passo)))}" width="9" height="${f1(y(v) - y(Math.min(alto, v + passo)))}"/>`;
  out = `<rect class="haste" x="0" y="6" width="${L}" height="${h - 12}" rx="3"/>` + out;
  if (e.nivel != null) out += `<rect class="agua" x="9" y="${f1(y(e.nivel))}" width="${L - 9}" height="${f1(base - y(e.nivel))}"/><path class="nivel" d="M0 ${f1(y(e.nivel))}H${L + 6}"/>`;
  const rs = cotas.map((o) => ({ ...o, y: y(o.c), r: y(o.c) })).sort((p, q) => p.c - q.c); // r = a altura do rótulo; cotas próximas afastam os rótulos, e o traço faz a ligação
  for (let n = 1; n < rs.length; n++) rs[n].r = Math.min(rs[n].r, rs[n - 1].r - 15);
  for (let n = rs.length - 1, teto = 7; n >= 0; n--) { rs[n].r = Math.max(rs[n].r, teto); teto = rs[n].r + 15; }
  for (const o of rs) {
    out += `<path class="cota" d="M${L} ${f1(o.y)}h3L${L + 9} ${f1(o.r)}h3"/>`;
    rot += `<text x="${L + 15}" y="${f1(o.r + 4)}">${["Atenção", "Alerta", "Inundação", "Severa"][o.k]}</text><text class="forte" x="${w}" y="${f1(o.r + 4)}" text-anchor="end">${metro(o.c)}</text>`;
  }
  return `<svg class="regua-rio" viewBox="0 0 ${w} ${h}" role="img" aria-label="Nível do rio${e.nivel != null ? ": " + metro(e.nivel) + " metros" : " sem leitura"}. ${cotas.map(({ c, k }) => `Cota de ${COTAS[k].toLowerCase()}: ${metro(c)} metros`).join(". ")}.">${out}${rot}</svg>`;
}
const metro = (cm) => (cm / 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
