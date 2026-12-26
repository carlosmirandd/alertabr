// Tudo o que vem da rede. Cada fonte tem prazo próprio e guarda a última resposta boa: se uma cair, o resto do site continua de pé.
import * as L from "./lugares.js";
import * as Rios from "./rios.js";
import * as Fogo from "./fogo.js";
import * as Tremores from "./tremores.js";
import * as Risco from "./risco.js";
import { prepara } from "./avisos.js";
import { criaLugares } from "./busca.js";
import { normaliza } from "./texto.js";

const C = window.ALERTABR || {}, LOCAL = C.LOCAL || "/data/";
// no seu computador o site lê a amostra de um dia (pasta amostra/, servida em /api/dados); ?feed=1 traz os dados ao vivo
const emCasa = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]feed=1\b/.test(location.search);

export function pega(url, { ms = 12000, tipo = "json", cache } = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  return fetch(url, { signal: c.signal, ...(cache ? { cache } : {}) }).then((r) => { if (!r.ok) throw new Error(r.status + " " + url); return tipo === "texto" ? r.text() : r.json(); }).finally(() => clearTimeout(t));
}
async function primeira(urls, serve, op) { let e = new Error("sem endereço"); for (const u of urls.filter(Boolean)) try { const j = await pega(u, op); if (serve(j)) return j; } catch (x) { e = x; } throw e; }

// arquivos do coletor: primeiro o endereço dos dados; se ele falhar, os mesmos arquivos pelo endereço do site
const temV1 = (j) => !!j && j.v === 1, publicado = (nome, serve, op) => primeira((emCasa ? [C.RESERVA] : [C.DADOS, C.RESERVA]).filter(Boolean).map((u) => u + nome), serve, op);

// guarda a resposta por um tempo; se a renovação falhar, vale a anterior
function guarda(faz, validade) {
  let p = null, t = 0, boa = null;
  return (forca = false) => {
    if (!p || forca || Date.now() - t > validade) { t = Date.now(); p = faz().then((r) => (boa = r), (e) => { p = null; if (boa) return boa; throw e; }); }
    return p;
  };
}

// ---------- base ----------
export const base = guarda(async () => L.instala(await pega(LOCAL + "cidades.json", { ms: 30000 })), Infinity);

export const D = { estado: null, P: null, erro: false, rios: false, focos: false, tremores: false, noticias: null, risco: false }; // o que já chegou
const valeEstado = (j) => !!j && j.v === 1 && Array.isArray(j.s) && j.s.length === 5570 && Array.isArray(j.f);
export async function estado() { // -> true quando chegou coisa nova
  try {
    const j = await publicado("estado.json", valeEstado, { ms: 15000 }); D.erro = false;
    if (D.estado && j.gerado <= D.estado.gerado) return false; // cópia velha nunca substitui a nova
    D.estado = j; D.P = prepara(j); return true;
  } catch (e) { const era = D.erro; D.erro = true; if (!D.estado) throw e; return !era; }
}
export const velho = () => !!D.P && Date.now() - D.P.lido > 3 * 3600e3; // sem leitura há mais de 3 horas não dá para dizer que "não há aviso"
export const aoVivo = emCasa ? [] : ["estado", "rios", "tremores", "focos", "noticias"].map((n) => C.DADOS + n + ".json");
export const rios = guarda(async () => {
  if (!Rios.todas().length) Rios.instala(await pega(LOCAL + "estacoes.json"));
  await base(); D.rios = Rios.poe(await publicado("rios.json", temV1)); return true;
}, 5 * 60e3);
export const estacoes = async () => { await base(); if (!Rios.todas().length) Rios.instala(await pega(LOCAL + "estacoes.json")); };
export const focos = guarda(async () => (D.focos = Fogo.poe(await publicado("focos.json", temV1, { ms: 20000 }))), 5 * 60e3);
export const tremores = guarda(async () => { await base(); return (D.tremores = Tremores.poe(await publicado("tremores.json", temV1))); }, 30 * 60e3);
export const risco = guarda(async () => { Risco.instala(await pega(LOCAL + "risco.json")); return (D.risco = true); }, Infinity);
export const noticias = guarda(async () => (D.noticias = await publicado("noticias.json", (j) => temV1(j) && Array.isArray(j.itens), { ms: 15000 })), 5 * 60e3);

// ---------- por pedido, com memória ----------
function memoria(faz, validade, max = 60) {
  const m = new Map();
  return (...a) => {
    const k = a.join("|"), o = m.get(k); if (o && Date.now() - o.t < validade) return o.p;
    const p = faz(...a); m.set(k, { t: Date.now(), p }); if (m.size > max) m.delete(m.keys().next().value);
    p.catch(() => m.delete(k)); return p;
  };
}
export const tempo = memoria((lat, lon, tz) => pega(`/api/tempo?lat=${(+lat).toFixed(2)}&lon=${(+lon).toFixed(2)}&tz=${tz}`, { ms: 15000 }).then((j) => { if (!j.agora) throw new Error(j.erro || "sem previsão"); return j; }), 15 * 60e3);
export const nivelRio = memoria((k) => pega("/api/rio?k=" + encodeURIComponent(k), { ms: 15000 }), 5 * 60e3);
export const buscaNoticias = memoria((q, dias = 7) => pega("/api/noticias?" + new URLSearchParams({ q, dias }), { ms: 15000 }).then((j) => j.itens || []), 10 * 60e3);
export const formas = memoria((sigla) => pega(LOCAL + "formas/" + sigla + ".json", { ms: 20000 }).then(Risco.abreFormas), Infinity);
// contorno de um município na qualidade máxima do IBGE (3 a 50 KB). O do site é mais leve e serve enquanto este não chega
export const exato = memoria((i) => pega(`https://servicodados.ibge.gov.br/api/v3/malhas/municipios/${L.cod(i)}?qualidade=maxima&formato=application/json`, { ms: 9000 }).then(Risco.abreTopo), Infinity, 40);
export const setores = memoria((i) => pega(Risco.urlSetores(i), { ms: 25000 }).then(Risco.leSetores), 60 * 60e3, 8);

// ---------- busca ----------
export const lugares = criaLugares({ indice: () => pega(LOCAL + "busca/indice.json"), carrega: (c) => pega(LOCAL + "busca/" + c + ".txt", { tipo: "texto" }) });

// CEP: ViaCEP e, se não responder, BrasilAPI. Só o CEP digitado é enviado.
export const cep = memoria(async (c) => {
  try {
    const j = await pega(`https://viacep.com.br/ws/${c}/json/`, { ms: 6000 }); if (j.erro) return null;
    return { i: L.posicao(j.ibge), rua: j.logradouro || "", bairro: j.bairro || "", cidade: j.localidade || "" };
  } catch (e) {
    const j = await pega(`https://brasilapi.com.br/api/cep/v2/${c}`, { ms: 8000 }), g = j.location && j.location.coordinates;
    return { i: L.acha(j.state, L.slug(j.city)), rua: j.street || "", bairro: j.neighborhood || "", cidade: j.city || "", ...(g && +g.latitude ? { lat: +g.latitude, lon: +g.longitude } : {}) };
  }
}, Infinity);

// Endereço: Photon (komoot), com dados do OpenStreetMap. Só quando a pessoa pede, nunca a cada letra.
const numeroDe = (t) => (/[\s,]+(?:n[º°o.]?\s*)?(\d{1,5}[a-z]?)\s*$/i.exec(t.trim()) || [])[1];
export const enderecos = memoria(async (texto, lon, lat) => {
  const j = await pega("https://photon.komoot.io/api?" + new URLSearchParams({ q: texto, countrycode: "BR", limit: "8", ...(lat ? { lat: (+lat).toFixed(1), lon: (+lon).toFixed(1) } : {}) }), { ms: 6000 });
  const num = numeroDe(texto), vistos = new Set(), out = [];
  for (const f of j.features || []) {
    const p = f.properties || {}, [x, y] = f.geometry.coordinates; if (p.countrycode && p.countrycode !== "BR") continue;
    const rua = p.street ? [p.street, p.housenumber].filter(Boolean).join(", ") : "", via = p.osm_key === "highway" && !p.housenumber;
    let nome = p.name && p.name !== p.street ? p.name : rua || p.name || "Endereço"; if (num && via && !new RegExp("\\b" + num + "\\b").test(nome)) nome += ", " + num; // o OpenStreetMap quase não tem número de casa: o ponto fica no meio da rua
    const onde = [p.name && p.name !== p.street ? rua : "", p.district || p.locality, p.city, p.state].filter((s, k, a) => s && a.indexOf(s) === k).join(", "), k = nome + "|" + onde;
    if (vistos.has(k)) continue; vistos.add(k); out.push({ tipo: "ponto", nome, onde, lon: x, lat: y, aprox: via });
  }
  return out.slice(0, 6);
}, 10 * 60e3);

// Em que município fica um ponto: caixa de cada um primeiro, contorno do site depois. Perto de uma divisa quem decide é o contorno exato do IBGE
export async function municipioEm(lon, lat) {
  await base(); const perto = [], F = 0.02;
  for (let i = 0; i < L.total(); i++) { const b = L.caixa(i); if (lon >= b[0] - F && lon <= b[2] + F && lat >= b[1] - F && lat <= b[3] + F) perto.push(i); }
  const mapas = new Map(await Promise.all([...new Set(perto.map(L.sigla))].map(async (s) => [s, await formas(s)]))), lista = perto.map((i) => { const g = mapas.get(L.sigla(i)).de(L.cod(i)); return { i, dentro: Risco.dentro(g, lon, lat), m: Risco.ateBorda(g, lon, lat) }; }), eu = lista.find((x) => x.dentro);
  if (eu && eu.m > 1500) return eu.i;
  const duvida = lista.filter((x) => x.dentro || x.m <= 1500).sort((a, b) => a.m - b.m).slice(0, 6), certos = await Promise.all(duvida.map((x) => exato(x.i).then((g) => Risco.dentro(g, lon, lat), () => false))), k = certos.indexOf(true);
  return k >= 0 ? duvida[k].i : eu ? eu.i : -1;
}

// ---------- meus lugares (ficam só neste aparelho) ----------
const K = "alertabr-lugares", R = "alertabr-recentes";
const le = (k) => { try { const l = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
const poe = (k, l) => { try { localStorage.setItem(k, JSON.stringify(l)); } catch (e) { /* sem armazenamento: vale só nesta visita */ } };
let meus = null, recentes = null;
export const meusLugares = () => (meus ||= le(K));
const igual = (a, b) => a.c === b.c && (a.s || "") === (b.s || "");
export const guardado = (l) => meusLugares().some((x) => igual(x, l));
export function alterna(l) { const tem = guardado(l); meus = tem ? meusLugares().filter((x) => !igual(x, l)) : [...meusLugares(), l].slice(-12); poe(K, meus); return !tem; }
export const ultimos = () => (recentes ||= le(R));
export function lembra(l) { recentes = [l, ...ultimos().filter((x) => !igual(x, l))].slice(0, 6); poe(R, recentes); }
export function esquece() { recentes = []; poe(R, []); }
export const chaveDe = (i, lugar) => ({ c: L.cod(i), ...(lugar && lugar.slug ? { s: lugar.slug, n: lugar.nome } : {}) });
export { emCasa, normaliza };
