// Motor da busca: municípios e estados na memória, os outros 96 mil lugares em fatias (data/busca/*.txt) lidas conforme a pessoa digita. Sem DOM.
import * as L from "./lugares.js";
import { normaliza, semAcento, GENERICAS, LIGACAO, esc } from "./texto.js";

export const TIPO = { b: "Bairro", d: "Distrito", r: "Região administrativa", p: "Povoado", l: "Lugarejo", n: "Núcleo urbano", u: "Núcleo rural", a: "Agrovila", i: "Aldeia indígena", q: "Comunidade quilombola", o: "Localidade" };
const PESO_TIPO = { b: 2, r: 2, d: 2, p: 1, n: 1, i: 1, q: 1, a: .5, l: .5, u: .5, o: 0 };

// ---------- o que a pessoa digitou ----------
export function interpreta(q) {
  const t = String(q || "").trim(), so = t.replace(/\D/g, "");
  if (!t) return { tipo: "vazio" };
  if (/^\d{5}-?\s?\d{3}$/.test(t)) return { tipo: "cep", cep: so };
  const c = /^\(?\s*(-?\d{1,2}[.,]\d+)\s*[,;\s]\s*(-?\d{1,3}[.,]\d+)\s*\)?$/.exec(t);
  if (c) {
    let a = parseFloat(c[1].replace(",", ".")), b = parseFloat(c[2].replace(",", "."));
    if (L.dentroDoBrasil(b, a)) return { tipo: "ponto", lon: b, lat: a };
    if (L.dentroDoBrasil(a, b)) return { tipo: "ponto", lon: a, lat: b }; // colou longitude antes da latitude
  }
  const n = normaliza(t), palavras = n.split(" ").filter(Boolean), sem = n.replace(/^(bairro|cidade|municipio|distrito|povoado) (d[eoa]s? )?(?=..)/, ""); // "bairro centro", "cidade de santos"; mas "cidade de deus" é nome mesmo, e vale o que casar melhor
  return palavras.length ? { tipo: "texto", n, palavras, sem: sem !== n ? sem : "", uteis: palavras.filter((p) => !LIGACAO.has(p)), rua: /^(rua|r|avenida|av|travessa|tv|estrada|estr|rodovia|rod|alameda|praca|largo|beco|ladeira|servidao)\b/.test(semAcento(t).toLowerCase()) } : { tipo: "vazio" };
}

// Damerau-Levenshtein com corte: "Niteori" e "Niterio" ainda acham Niterói
export function distancia(a, b, lim) {
  if (Math.abs(a.length - b.length) > lim) return lim + 1;
  let x = [], y = Array.from({ length: b.length + 1 }, (_, i) => i), z;
  for (let i = 1; i <= a.length; i++) {
    z = [i]; let menor = i;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1; let v = Math.min(y[j] + 1, z[j - 1] + 1, y[j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, x[j - 2] + 1);
      z[j] = v; if (v < menor) menor = v;
    }
    if (menor > lim) return lim + 1;
    x = y; y = z;
  }
  return y[b.length];
}
const folga = (n) => (n >= 8 ? 2 : n >= 4 ? 1 : 0);

// ---------- municípios e estados ----------
let MUN = null, EST = null;
const CAPITAIS = new Set(Object.values(L.CAPITAL));
function monta() {
  const j = L.dados(); if (MUN && MUN.j === j) return;
  MUN = Object.assign(j.n.map((n, i) => { const t = normaliza(n); return { t, p: t.split(" "), pop: Math.log10((j.h[i] || 1) + 1) }; }), { j });
  EST = L.UFS.map((u) => { const t = normaliza(L.NOME_UF[u]); return { u, t, s: L.SIGLA[u].toLowerCase(), p: [...t.split(" "), L.SIGLA[u].toLowerCase()] }; });
}
// Quem procura um nome repetido quase sempre quer o lugar onde mora mais gente: a ordem segue a população, e o lugar sem população publicada entra com uma parte da do município.
const FATIA = { d: 0.1, r: 0.3, b: 0.02 };
const gente = (x) => Math.log10(1 + (x.hab || (FATIA[x.t] ? Math.min(120000, 10 ** MUN[x.i].pop * FATIA[x.t]) : 200)));
const comeca = (palavras, k) => palavras.some((p) => p.startsWith(k));
const ufDe = (u) => EST.find((e) => e.u === u);

const semRepetir = (l, chave) => { const v = new Set(); return l.sort((a, b) => b.pontos - a.pontos).filter((r) => { const k = chave(r); return !v.has(k) && v.add(k); }); };
export function cidades(q, perto = null, max = 12) {
  monta(); const c = typeof q === "string" ? interpreta(q) : q; if (c.tipo !== "texto") return [];
  if (c.sem) return semRepetir([...cidades({ ...c, sem: "" }, perto, max), ...cidades(c.sem, perto, max).map((r) => ({ ...r, pontos: r.pontos - 4 }))], (r) => r.tipo + (r.i ?? r.u)).slice(0, max);
  const { n, uteis, palavras } = c, usa = uteis.length ? uteis : palavras, out = [];
  // estados: "rj", "rio de janeiro", "pernambuco"
  for (const e of EST) {
    if (n === e.s) out.push({ tipo: "uf", u: e.u, pontos: 104 }); else if (n === e.t) out.push({ tipo: "uf", u: e.u, pontos: 98 });
    else if (n.length >= 3 && e.t.startsWith(n)) out.push({ tipo: "uf", u: e.u, pontos: 74 });
  }
  const bonus = (i) => MUN[i].pop * 3 + (CAPITAIS.has(L.cod(i)) ? 4 : 0) + (perto ? Math.max(0, 14 - L.km(perto, L.sede(i)) / 25) : 0);
  const achou = new Set();
  for (let i = 0; i < MUN.length; i++) {
    const m = MUN[i]; let p = 0;
    if (m.t === n) p = 100; else if (m.t.startsWith(n)) p = 72;
    else {
      const e = ufDe(L.uf(i)); let nome = 0, tudo = true;
      for (const k of usa) { if (comeca(m.p, k)) nome++; else if (!(e.s === k || (k.length >= 3 && comeca(e.p, k)))) { tudo = false; break; } }
      if (tudo && nome) { const resto = usa.filter((k) => comeca(m.p, k)).join(" "), so = m.p.filter((w) => !LIGACAO.has(w)).join(" "); p = so === resto ? 96 : so.startsWith(resto) ? 66 : 50; }
    }
    if (p) { out.push({ tipo: "mun", i, pontos: p + bonus(i) }); achou.add(i); }
  }
  // com erro de digitação: só quando o certo não apareceu
  if (n.length >= 4 && !out.some((o) => o.pontos >= 96)) {
    const lim = folga(n.length);
    for (let i = 0; i < MUN.length; i++) {
      if (achou.has(i)) continue; const t = MUN[i].t; if (t[0] !== n[0] && t[1] !== n[1]) continue;
      let d = distancia(n, t, lim); if (d > lim && t.length > n.length) d = distancia(n, t.slice(0, n.length), lim) + 0.5;
      if (d <= lim + 0.5 && d <= 2.5) out.push({ tipo: "mun", i, pontos: 46 - d * 12 + bonus(i), quase: true });
    }
  }
  // "rua gavião peixoto niterói", "porto alegre centro": a cidade citada no fim ou no começo do texto também serve de resposta
  if (palavras.length > 1 && !out.some((o) => o.pontos >= 50)) {
    const citada = (ps) => {
      const u = ps.length > 1 && EST.find((e) => e.s === ps[ps.length - 1]), alvo = (u ? ps.slice(0, -1) : ps).join(" "), l = [];
      MUN.forEach((m, i) => { if (m.t === alvo && (!u || L.uf(i) === u.u) && !achou.has(i)) l.push({ tipo: "mun", i, pontos: 36 + bonus(i), parte: true }); });
      return l.sort((a, b) => b.pontos - a.pontos).slice(0, 3);
    };
    for (let k = 1; k < palavras.length; k++) { const l = [...citada(palavras.slice(k)), ...citada(palavras.slice(0, -k))]; if (l.length) { out.push(...l); break; } }
  }
  return out.sort((a, b) => b.pontos - a.pontos).slice(0, max);
}

// ---------- bairros, distritos, povoados, aldeias, quilombos ----------
export function criaLugares({ indice, carrega }) { // indice() -> {folhas, nos}; carrega(chave) -> texto da fatia
  let ind = null; const fatias = new Map();
  const pegaIndice = async () => { if (!ind) { const j = await indice(); ind = { folhas: new Set(j.folhas.split(" ")), nos: new Set(j.nos.split(" ")), n: j.n }; } return ind; };
  function chaveDe(k) { // a fatia mais funda que cobre a palavra
    for (let t = Math.min(6, k.length); t >= 2; t--) { const c = k.slice(0, t); if (ind.folhas.has(c)) return c; if (t === k.length && ind.nos.has(c)) return c; }
    return null;
  }
  function fatia(c) {
    if (!fatias.has(c)) fatias.set(c, carrega(c).then((txt) => txt.split("\n").filter(Boolean).map((l) => {
      const [nome, tipo, i, la, lo, hab] = l.split("|"), t = normaliza(nome);
      return { nome, t: tipo, i: +i, lat: la ? la / 1000 : null, lon: lo ? lo / 1000 : null, hab: +hab || 0, n: t, p: t.split(" ") };
    })).catch((e) => { fatias.delete(c); throw e; }));
    return fatias.get(c);
  }
  async function procura(q, perto = null, max = 12) {
    monta(); const c = typeof q === "string" ? interpreta(q) : q; if (c.tipo !== "texto") return [];
    if (c.sem) { const [a, b] = await Promise.all([procura({ ...c, sem: "" }, perto, max), procura(c.sem, perto, max)]); return semRepetir([...a, ...b.map((r) => ({ ...r, pontos: r.pontos - 4 }))], (r) => r.i + r.nome).slice(0, max); }
    await pegaIndice();
    const { n, uteis, palavras } = c, usa = uteis.length ? uteis : palavras;
    let chaves = usa.filter((k) => k.length >= 2 && !GENERICAS.has(k)); if (!chaves.length) chaves = usa.filter((k) => k.length >= 2);
    for (const k of [usa[0], usa[usa.length - 1]]) if (k?.length >= 2 && !chaves.includes(k)) chaves.unshift(k); // "centro niterói", "porto alegre centro", "vila isabel"
    const ids = [...new Set(chaves.slice(0, 5).map(chaveDe).filter(Boolean))]; if (!ids.length) return [];
    const partes = await Promise.allSettled(ids.map(fatia)); if (partes.every((p) => p.status === "rejected")) throw new Error("busca fora do ar");
    const vistos = new Set(), out = [];
    for (const p of partes) if (p.status === "fulfilled") for (const x of p.value) {
      const id = x.i + "|" + x.n; if (vistos.has(id)) continue; vistos.add(id);
      let pts = 0;
      if (x.n === n) pts = 72; else if (x.n.startsWith(n)) pts = 69;
      else {
        const m = MUN[x.i], e = ufDe(L.uf(x.i)); let noNome = 0, noLugar = 0, forte = 0, tudo = true, erro = 0; const casou = [];
        for (const k of usa) {
          if (comeca(x.p, k)) { noNome++; casou.push(k); } else if (comeca(m.p, k) || e.s === k || (k.length >= 4 && comeca(e.p, k))) { noLugar++; if (!GENERICAS.has(k)) forte++; }
          else { const lim = folga(k.length); let d = 9; if (lim) for (const w of x.p) d = Math.min(d, distancia(k, w, lim), w.length > k.length ? distancia(k, w.slice(0, k.length), lim) + 0.5 : 9); if (d <= lim) { erro += d; noNome++; casou.push(k); } else { tudo = false; break; } }
        }
        // só palavra comum no nome não basta: "nova iguaçu" não é a Nova América de Nova Iguaçu
        if (tudo && noNome) { const so = x.p.filter((w) => !LIGACAO.has(w)).join(" "), dito = casou.join(" "); pts = (so === dito ? 72 : (so.startsWith(dito) ? 62 : 46) - (noLugar && casou.every((k) => GENERICAS.has(k)) ? 14 : 0)) + forte * 10 - erro * 16; }
      }
      if (pts > 0) out.push({ tipo: "lugar", nome: x.nome, t: x.t, i: x.i, lat: x.lat, lon: x.lon, hab: x.hab, pontos: pts + gente(x) * 3 + PESO_TIPO[x.t] + (perto ? Math.max(0, 18 - L.km(perto, L.sede(x.i)) / 20) : 0) });
    }
    return out.sort((a, b) => b.pontos - a.pontos).slice(0, max);
  }
  // o lugar de um endereço /uf/municipio/lugar
  async function acha(i, slug) {
    await pegaIndice(); const p = slug.split("-").filter(Boolean), alvo = p.join(" ");
    for (const k of [p[0], ...p.slice(1, 3)]) { const c = k && k.length >= 2 && chaveDe(k); if (!c) continue; const r = (await fatia(c)).find((x) => x.i === i && x.n === alvo); if (r) return { tipo: "lugar", nome: r.nome, t: r.t, i, lat: r.lat, lon: r.lon, hab: r.hab }; }
    return null;
  }
  return { procura, acha, total: () => (ind ? ind.n : 0), pegaIndice };
}
export const junta = (a, b, max = 14) => [...a, ...b].sort((x, y) => y.pontos - x.pontos).slice(0, max);

// destaca no nome o pedaço que a pessoa digitou
export function realce(nome, q) {
  const ps = normaliza(q).split(" ").filter((p) => p && !(LIGACAO.has(p) && p.length < 3));
  return String(nome).split(/([\s-]+)/).map((w) => { const s = semAcento(w).toLowerCase(), k = ps.filter((p) => s.startsWith(p)).sort((a, b) => b.length - a.length)[0]; return k ? `<mark>${esc(w.slice(0, k.length))}</mark>${esc(w.slice(k.length))}` : esc(w); }).join("");
}
export const localDe = (r) => (r.tipo === "uf" ? "Estado" : r.tipo === "mun" ? `Município ${L.noEstado(L.uf(r.i)).replace(/^(no|na|em) /, (_, p) => ({ no: "do ", na: "da ", em: "de " })[p])}` : `${TIPO[r.t] || "Lugar"} de ${L.nomeCompleto(r.i)}`);
