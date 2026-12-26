// Lugares do Brasil -> arquivos que o site lê:
//   site/data/cidades.json        municípios: código, nome, caixa, ponto do rótulo, SEDE (de onde saem previsão e distâncias) e população
//   site/data/busca/*.txt     índice da busca (bairros, distritos, povoados, aldeias, quilombos...) fatiado por começo de palavra
//   site/data/risco.json      áreas de risco do SGB e cadastro federal de municípios suscetíveis (Casa Civil), por município
// Entradas em geo/fontes/ (a origem de cada uma está na primeira linha do arquivo e no DADOS.md).
// Uso: npm run lugares      (rode "npm run malha" antes: ele gera geo/fontes/caixas.json)
import { writeFileSync, mkdirSync, rmSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { SITE, FONTES, linhas, kb } from "./comum.mjs";
import { normaliza, GENERICAS } from "../site/js/texto.js";

const cx = JSON.parse(readFileSync(join(FONTES, "caixas.json"), "utf8"));
const IDX = new Map(cx.c.map((c, i) => [c, i])), N = cx.c.length;
const velho = JSON.parse(readFileSync(join(SITE, "data/cidades.json"), "utf8")); // nomes do IBGE e posição das siglas dos estados
if (velho.c.length !== N || velho.c.some((c, i) => c !== cx.c[i])) throw new Error("cidades.json e a malha não têm os mesmos municípios");

// ---------- municípios ----------
const pop = new Array(N).fill(0), sede = new Array(N * 2).fill(0);
for (const l of linhas("populacao.txt.gz")) { const [c, p] = l.split(";"), i = IDX.get(+c); if (i != null) pop[i] = +p; }
const loc = linhas("localidades.txt.gz").map((l) => { const [cab, ...r] = l.split("|"), [c, la, lo, nome] = cab.split(";"); return { c: +c, lat: la / 1e4, lon: lo / 1e4, nome, r }; });
for (const m of loc) { const i = IDX.get(m.c); if (i != null) { sede[i * 2] = Math.round(m.lon * 1e3); sede[i * 2 + 1] = Math.round(m.lat * 1e3); } }
{ const i = IDX.get(2605459); if (!sede[i * 2]) { sede[i * 2] = -32413; sede[i * 2 + 1] = -3841; } } // Fernando de Noronha (distrito estadual) não tem sede no cadastro: Vila dos Remédios
const faltam = cx.c.filter((_, i) => !pop[i] || !sede[i * 2]); if (faltam.length) throw new Error("sem sede ou população: " + faltam);
writeFileSync(join(SITE, "data/cidades.json"), JSON.stringify({ c: cx.c, n: velho.n, b: cx.b, p: cx.p, s: sede, h: pop, uf: velho.uf }));

// ---------- índice da busca ----------
// Tipos: b bairro, d distrito, r região administrativa do DF, p povoado, l lugarejo, n núcleo urbano, u núcleo rural, a agrovila, i aldeia indígena, q quilombola, o localidade
const TIPO = { V: "d", P: "p", L: "l", N: "n", U: "u", A: "a", I: "i", Q: "q", O: "o", R: "r", F: "d" };
const FORCA = { r: 5, b: 4, d: 4, p: 2.2, n: 1.8, i: 1.8, q: 1.8, a: 1.4, l: 1.2, u: 1.2, o: 1 };
const limpa = (n) => n.replace(/^Aldeia Indígena\s+/i, "\0i").replace(/^Comunidade Quilombola\s+/i, "\0q").replace(/^Agrovila do PA\s+/i, "\0a");
const lugares = new Map(); // município + nome -> melhor registro
function poe(i, nome, tipo, lat, lon, hab = 0) {
  const m = limpa(nome.trim()); if (m[0] === "\0") { tipo = m[1]; nome = m.slice(2); } else nome = m;
  const t = normaliza(nome); if (!t) return;
  const nomeMun = normaliza(velho.n[i]); if (t === nomeMun && tipo !== "q" && tipo !== "i") return; // o próprio município já aparece na busca
  const k = i + "|" + t, a = lugares.get(k), forca = FORCA[tipo] + Math.log10(hab + 1);
  if (a) { if (forca > a.forca) Object.assign(a, { nome, tipo, forca, hab: hab || a.hab, lat: lat || a.lat, lon: lon || a.lon }); else { if (!a.lat && lat) { a.lat = lat; a.lon = lon; } if (!a.hab) a.hab = hab; } return; }
  lugares.set(k, { i, nome, tipo, forca, hab, lat, lon, t });
}
for (const l of linhas("bairros.txt.gz")) { const [c, ...r] = l.split("|"), i = IDX.get(+c); if (i == null) continue; for (const b of r) { const [n, h, la, lo] = b.split("~"); poe(i, n, "b", +la || 0, +lo || 0, +h || 0); } }
for (const m of loc) { const i = IDX.get(m.c); if (i == null) continue; for (const x of m.r) { const [n, a, o] = x.slice(1).split("~"); if (x[0] === "C") continue; poe(i, n, TIPO[x[0]], m.lat + a / 1e3, m.lon + o / 1e3); } }
for (const l of linhas("distritos.txt.gz")) { const [, c, n] = l.split("|"), i = IDX.get(+c); if (i != null) poe(i, n, "d", 0, 0); }

// relevância para ordenar cada fatia: gente no bairro, tipo do lugar e tamanho do município
const lista = [...lugares.values()].map((x) => ({ ...x, peso: x.forca + Math.log10(pop[x.i]) * 0.35 }));
const linha = (x) => [x.nome, x.tipo, x.i, x.lat ? Math.round(x.lat * 1e3) : "", x.lat ? Math.round(x.lon * 1e3) : "", x.hab || ""].join("|").replace(/\|+$/, "");
// cada lugar entra pela primeira palavra e, se ela for genérica (vila, jardim, parque...), também pela segunda
const entradas = [];
for (const x of lista) { const p = x.t.split(" "); let k = 0; entradas.push([p[0], x]); while (k < p.length - 1 && k < 2 && GENERICAS.has(p[k])) { k++; entradas.push([p[k], x]); } }
const MAX = 700, TOPO = 60, fatias = new Map();
(function divide(pref, itens) {
  if (pref.length >= 2 && (itens.length <= MAX || pref.length >= 6)) { fatias.set(pref, { itens }); return; }
  const mapa = new Map(); for (const e of itens) { const c = e[0].slice(0, pref.length + 1); if (c.length === pref.length) { (mapa.get("") || mapa.set("", []).get("")).push(e); continue; } (mapa.get(c) || mapa.set(c, []).get(c)).push(e); }
  if (pref.length >= 2) fatias.set(pref, { itens: [...(mapa.get("") || []), ...itens], no: true });
  mapa.delete(""); for (const [c, v] of mapa) divide(c, v);
})("", entradas);
const pasta = join(SITE, "data/busca"); rmSync(pasta, { recursive: true, force: true }); mkdirSync(pasta, { recursive: true });
let total = 0, maior = 0; const folhas = [], nos = [];
for (const [pref, f] of fatias) {
  if (!/^[a-z0-9]+$/.test(pref)) continue;
  // num galho dividido: a palavra exata inteira ("sao", "vila") não tem continuação; guarda os mais relevantes de todo o galho
  const ord = [...new Set(f.itens.map((e) => e[1]))].sort((a, b) => b.peso - a.peso), usa = f.no ? ord.slice(0, TOPO) : ord;
  const exatos = f.no ? [...new Set(f.itens.filter((e) => e[0] === pref).map((e) => e[1]))].sort((a, b) => b.peso - a.peso).slice(0, MAX) : [];
  const txt = [...new Set([...usa, ...exatos])].map(linha).join("\n"); writeFileSync(join(pasta, pref + ".txt"), txt); total += txt.length; maior = Math.max(maior, txt.length); (f.no ? nos : folhas).push(pref);
}
writeFileSync(join(SITE, "data/busca/indice.json"), JSON.stringify({ n: lista.length, folhas: folhas.sort().join(" "), nos: nos.sort().join(" ") }));

// ---------- risco ----------
const sgb = {}; let ts = 0, tp = 0; for (const l of linhas("sgb-setores.txt.gz")) { const v = l.split(";").map(Number), i = IDX.get(v[0]); if (i == null) throw new Error("SGB: código fora da malha " + v[0]); sgb[i] = v.slice(1); ts += v[1]; tp += v[2]; }
const cc = JSON.parse(readFileSync(join(FONTES, "casa-civil.json"), "utf8")), ids = (a) => a.map((c) => { const i = IDX.get(c); if (i == null) throw new Error("Casa Civil: código fora da malha " + c); return i; });
writeFileSync(join(SITE, "data/risco.json"), JSON.stringify({ v: 1, conferido: "2026-12-25", campos: ["setores", "pessoas", "domicilios", "setoresAgua", "pessoasAgua", "setoresTerra", "pessoasTerra", "muitoAlto", "anoIni", "anoFim"], total: { municipios: Object.keys(sgb).length, setores: ts, pessoas: tp }, sgb, agua: ids(cc.agua), terra: ids(cc.soTerra) }));

const tam = (f) => { const b = readFileSync(join(SITE, "data", f)); return `${f} ${kb(b.length)} (gz ${kb(gzipSync(b).length)})`; };
const porTipo = {}; for (const x of lista) porTipo[x.tipo] = (porTipo[x.tipo] || 0) + 1;
console.log(`busca: ${lista.length} lugares em ${folhas.length + nos.length} fatias, ${kb(total)} no total, maior ${kb(maior)}`, porTipo, "sem posição", lista.filter((x) => !x.lat).length);
console.log(["cidades.json", "risco.json", "busca/indice.json", ...(existsSync(join(SITE, "data/estacoes.json")) ? ["estacoes.json"] : [])].map(tam).join(" | "));
