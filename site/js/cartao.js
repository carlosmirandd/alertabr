// Cartão para mandar no WhatsApp ou postar. A imagem é desenhada aqui, no aparelho da pessoa, com o mesmo mapa do site; nada sai dele sem um toque.
// Quem mostrou o próprio endereço ou a localização compartilha só a cidade: o ponto exato nunca entra no cartão nem no link.
import * as L from "./lugares.js";
import * as A from "./avisos.js";
import * as Q from "./quando.js";
import * as Rios from "./rios.js";
import * as Fogo from "./fogo.js";
import * as Tremores from "./tremores.js";
import * as Lista from "./lista.js";
import * as Lugar from "./lugar.js";
import * as Rotas from "./rotas.js";
import * as Dados from "./dados.js";
import { TIPO } from "./busca.js";
import { GUIA, guiasDe } from "./guia-dados.js";
import { FONES } from "./contatos.js";
import { traco, ico } from "./icones.js";
import { num, vezes, municipios, frase, gente } from "./pecas.js";
import { capitaliza, esc } from "./texto.js";
import { cor, $ } from "./tela.js";
import { SITE as ENDERECO } from "./titulos.js";

const SITE = ENDERECO.replace(/^https:\/\//, ""), W = 432, U = 2.5; // desenha numa folha de 432 px de largura, ampliada para 1080
const FORMATOS = { post: { nome: "Publicação", h: 540, topo: 12, base: 12, livre: { mun: 146, br: 226 } }, stories: { nome: "Stories", h: 768, topo: 70, base: 58, livre: { mun: 290, br: 356 } } }; // livre = o mínimo de mapa à vista; no Stories o topo e a base ficam atrás dos botões do Instagram
const FONTE = 'Overpass, "Overpass reserva", system-ui, sans-serif';

// ---------- o que dizer ----------
// A imagem continua circulando depois de feita: nela a data é sempre escrita por extenso, nunca "hoje" ou "amanhã"
const data = (t, f = -3) => { const d = Q.noFuso(t, f); return `${Q.d2(d.getUTCDate())}/${Q.d2(d.getUTCMonth() + 1)}`; }, semana = (t, f) => `${Q.SEMANAS[Q.noFuso(t, f).getUTCDay()]}, ${data(t, f)}`;
const ate = (t, f) => { if (!Number.isFinite(t)) return ""; const d = Q.noFuso(t, f); return d.getUTCHours() === 23 && d.getUTCMinutes() >= 55 ? ` até o fim de ${semana(t, f)}` : ` até as ${Q.hora(t, f)} de ${semana(t, f)}`; };
const desde = (t, f) => { const d = Q.noFuso(t, f); return `a partir ${d.getUTCHours() || d.getUTCMinutes() > 4 ? `das ${Q.hora(t, f)} ` : ""}de ${semana(t, f)}`; };
const lido = (t, f) => (t ? `, ${data(t, f)} às ${Q.hora(t, f)}` : "");

export function modelo(E, D, agora = Date.now()) {
  if (E.vista === "guia") return doGuia(E); const c = E.camada === "nuvens" ? "avisos" : E.camada, comNome = E.lugar && E.lugar.slug, url = SITE + Rotas.escreve({ ...E, camada: c, lugar: comNome && E.lugar.slug });
  return E.vista === "mun" ? daCidade(E, D, agora, comNome, url) : daRegiao({ ...E, camada: c }, D, agora, c, url);
}
function doGuia(E) {
  const g = E.risco ? GUIA[E.risco] : null, url = SITE + Rotas.escreve(E); if (!g) return { titulo: "O que fazer em cada risco", itens: [], url, texto: `O que fazer em enchente, deslizamento, tempestade, calor, fogo e outros riscos: https://${url}` };
  return { fundo: 1, risco: E.risco, titulo: g.titulo, sub: g.frase, itens: [], fazer: { titulo: "Na hora", passos: g.agora }, fones: g.ligue, fonte: g.fontes.map((x) => x[0].split(":")[0]).filter((x, k, l) => l.indexOf(x) === k).join(", "), url, texto: `${g.titulo}: o que fazer. ${g.frase} https://${url}` };
}
function daCidade(E, D, agora, comNome, url) {
  const i = E.i, f = L.fuso(i), av = D.P ? A.doMunicipio(D.P, i, agora) : { agora: [], depois: [] }, [a, ...mais] = av.agora, p = av.depois[0], nome = comNome ? E.lugar.nome : L.nome(i), onde = comNome ? `${nome}, ${L.nomeCompleto(i)}` : L.nomeCompleto(i);
  const rios = Rios.foraEm(i).slice(0, 3).map(({ e }) => ({ fonte: "Rios: Serviço Geológico do Brasil", risco: "enchente", sev: Rios.COR[e.sit], titulo: `${e.rio} ${Rios.estado(e)}`, texto: e.nivel != null ? `${Rios.metros(e.nivel)} em ${e.nome}, ${data(e.t)} às ${Q.hora(e.t)}` : `Estação de ${e.nome}` }));
  const rio = !a && rios.shift(); // sem aviso do INMET, é o rio fora do normal que vai na placa, como na página da cidade
  // Primeiro o que ainda não foi dito na placa: rio fora do normal e outro risco, depois o previsto e só no fim o mesmo risco em grau menor
  const outros = [...rios, ...mais.map((x) => ({ risco: x.risco, sev: x.sev, titulo: frase(x.t), texto: A.GRAVIDADE[x.sev] + ate(x.fim, f) }))].sort((x, y) => y.sev - x.sev), igual = (x) => !!a && !x.fonte && x.risco === a.risco;
  const itens = [...outros.filter((x) => !igual(x)), ...av.depois.slice(0, 3).map((x) => ({ risco: x.risco, sev: x.sev, prev: true, titulo: frase(x.t), texto: `${A.GRAVIDADE[x.sev]}, ${desde(x.ini, f)}` })), ...outros.filter(igual)];
  const placa = !D.P ? { sev: 0, risco: "info", titulo: "Avisos sem leitura agora", texto: "Veja a situação atual no site." } : a ? { sev: a.sev, risco: a.risco, titulo: frase(a.t), texto: A.GRAVIDADE[a.sev] + ate(a.fim, f) } : rio ? { sev: rio.sev, risco: rio.risco, titulo: rio.titulo, texto: rio.texto } : Dados.velho() ? { sev: 0, risco: "info", titulo: "Sem leitura recente", texto: "Veja a situação atual no site." } : { sev: 0, risco: "certo", titulo: "Sem aviso agora", texto: p ? "Há aviso previsto: veja abaixo." : `Situação de ${data(D.P.gerado, f)} às ${Q.hora(D.P.gerado, f)}` };
  const j = Lugar.S.tempo, t = j && { ico: Lugar.desenhoTempo(j.agora.cod, j.agora.noite), temp: j.agora.temp + "°", texto: `${j.agora.txt}. ${Lugar.fraseChuva(j.horas, f)}`.replace(/ de amanhã/g, ` de ${data(agora + Q.DIA, f)}`), fonte: "Tempo: MET Norway", dias: j.dias.slice(a || rio ? 9 : 1, 5).map((d) => ({ q: `${Q.CURTOS[Q.semanaDe(d.d)]} ${+d.d.slice(8)}`, ico: Lugar.desenhoTempo(d.cod, false), max: d.max, min: d.min })) };
  const alvo = a || rio || p, r = alvo && guiasDe(alvo.risco)[0], g = r && GUIA[r];
  return { mapa: { i, ponto: comNome && E.lugar.lat != null ? [E.lugar.lon, E.lugar.lat] : null, camada: E.camada === "nuvens" || E.camada === "tremores" ? "avisos" : E.camada }, titulo: nome, sub: comNome ? `${TIPO[E.lugar.t] || "Lugar"} de ${L.nomeCompleto(i)}` : L.NOME_UF[L.uf(i)] === nome ? "Capital do estado" : L.NOME_UF[L.uf(i)], placa, itens, tempo: t, fazer: g ? { titulo: "O que fazer", passos: g.agora } : null, fones: a || rio ? [199, 193, 192] : null,
    fonte: `Avisos: INMET${lido(D.P && D.P.lido, f)}${rio ? ". " + rio.fonte : ""}`, url, texto: `${a ? `${frase(a.t)} em ${onde}. ${placa.texto}.` : rio ? `${rio.titulo}: ${rio.texto}.` : p ? `${onde}: ${frase(p.t).toLowerCase()} ${desde(p.ini, f)}.` : `${onde}: sem aviso do INMET${lido(D.P && D.P.lido, f)}.`} ${alvo ? "Veja o que fazer" : "Acompanhe"}: https://${url}` };
}
function daRegiao(E, D, agora, c, url) {
  const K = Lista.contexto(E), u = K.u, f = K.fuso, [t, s] = Lista.titulo(K, c), onde = L.noEstado(u), base = { mapa: { u, camada: c, sev: c === "avisos" ? K.sev : null }, url, titulo: u ? L.NOME_UF[u] : t, sub: u ? t : s, itens: [] };
  if (c === "enchentes") {
    const l = Lista.riosFora(K), n = [0, 0, 0, 0]; l.forEach((e) => n[Rios.COR[e.sit]]++);
    return { ...base, sinais: D.rios ? [[3, n[3], "Inundação"], [2, n[2], "Alerta"], [1, n[1], "Atenção"]] : null, itens: l.map((e) => ({ risco: "enchente", sev: Rios.COR[e.sit], titulo: e.nome + (u ? "" : ", " + L.sigla(e.mun[0])), texto: `${e.rio} ${Rios.estado(e)}${e.nivel != null ? ", " + Rios.metros(e.nivel) : ""}` })), fonte: `Rios: Serviço Geológico do Brasil${lido(Rios.quandoGerado())}. No azul do mapa, áreas de risco já mapeadas`, texto: `${t} ${onde}${l.length ? ": " + l.slice(0, 4).map((e) => `${e.rio} em ${e.nome} (${Rios.SITUACAO[e.sit].toLowerCase()})`).join(", ") + (l.length > 4 ? ` e mais ${l.length - 4}` : "") : ""}${lido(Rios.quandoGerado())}. https://${url}` };
  }
  if (c === "fogo") {
    const l = D.estado ? Fogo.maiores(D.estado.f, 5, K.dentro) : [], g = D.estado && D.estado.gerado; return { ...base, itens: l.map(({ i, n }) => ({ risco: "fogo", sev: 0, titulo: u ? L.nome(i) : L.nomeCompleto(i), texto: vezes(n, "foco de calor", "focos de calor") })), fonte: `Focos: INPE, 24 horas até ${data(g, f)} às ${Q.hora(g, f)}, todos os satélites`, texto: `${t} ${onde}${l[0] ? `. Mais em ${L.nomeCompleto(l[0].i)}: ${num(l[0].n)}` : ""}. Dados do INPE${lido(g, f)}. https://${url}` };
  }
  if (c === "tremores") {
    const l = D.tremores ? (u ? Tremores.naUf(u) : Tremores.todos()) : []; return { ...base, itens: l.map((x) => ({ risco: "tremor", sev: 0, titulo: `Magnitude ${Tremores.magnitude(x)} em ${u ? L.nome(x.i) : L.nomeCompleto(x.i)}`, texto: `${capitaliza(semana(x.t))}, às ${Q.hora(x.t)}` })), fonte: `Tremores: Centro de Sismologia da USP, 90 dias até ${data(agora)}`, texto: `${t} ${onde}${l[0] ? `. O último foi de magnitude ${Tremores.magnitude(l[0])}, em ${L.nomeCompleto(l[0].i)}, ${data(l[0].t)}` : ""}. https://${url}` };
  }
  const n = K.conta ? K.conta.n : [0, 0, 0, 0], g = D.P && D.P.lido, l = D.P ? A.agrupa(A.daRegiao(D.P, K.t, K.dentro).agora) : [], sub = E.t ? `${capitaliza(semana(K.t, f))}, às ${Q.hora(K.t, f)}` : u ? "" : s;
  return { ...base, sub: u ? [t, sub].filter(Boolean).join(". ") : sub, sinais: K.conta && K.conta.com ? [[3, n[3], A.GRAVIDADE[3]], [2, n[2], A.GRAVIDADE[2]], [1, n[1], A.GRAVIDADE[1]]] : null, itens: l.map((a) => ({ risco: a.risco, sev: a.sev, titulo: frase(a.t), texto: `${municipios(a.n)}${ate(a.fim, f).replace(" até", ", até")}` })), fonte: `Avisos: INMET${lido(g, f)}${D.rios && !E.t && Lista.riosFora(K).length ? ". Rios fora do normal: Serviço Geológico do Brasil" : ""}`,
    texto: `${t} ${onde}${E.t ? ` (${data(K.t, f)} às ${Q.hora(K.t, f)})` : lido(g, f)}${K.conta && K.conta.com ? `: ${[3, 2, 1].filter((x) => n[x]).map((x) => `${num(n[x])} em ${A.GRAVIDADE[x].toLowerCase()}`).join(", ")}` : ""}. Veja a sua cidade: https://${url}` };
}

// ---------- desenhar ----------
const letra = (peso, tam) => `${peso} ${tam}px ${FONTE}`, caminhos = new Map(), desenho = (nome) => caminhos.get(nome) || (caminhos.set(nome, new Path2D(traco(nome))), caminhos.get(nome));
function linhas(x, txt, larg, peso, tam, max = 2) { // quebra o texto na largura; o que não couber termina em reticências
  x.font = letra(peso, tam); const l = []; for (const p of String(txt || "").split(/\s+/).filter(Boolean)) { const t = l.length ? l[l.length - 1] + " " + p : p; if (l.length && x.measureText(t).width <= larg) l[l.length - 1] = t; else l.push(p); }
  if (l.length > max) { l.length = max; let u = l[max - 1]; while (u && x.measureText(u + "…").width > larg) u = u.slice(0, -1); l[max - 1] = u.replace(/[\s,.;:]+$/, "") + "…"; } return l;
}
const escreve = (x, l, X, Y, peso, tam, tinta, passo = tam * 1.28, alinha = "left") => { x.font = letra(peso, tam); x.fillStyle = tinta; x.textAlign = alinha; x.textBaseline = "alphabetic"; [].concat(l).forEach((t, k) => x.fillText(t, X, Y + k * passo)); x.textAlign = "left"; };
const caixa = (x, X, Y, w, h, r, tinta) => { x.beginPath(); x.roundRect(X, Y, w, h, r); x.fillStyle = tinta; x.fill(); }, filete = (x, X, Y, w, h, r, larg, tinta) => { x.beginPath(); x.roundRect(X, Y, w, h, r); x.lineWidth = larg; x.strokeStyle = tinta; x.stroke(); };
const figura = (x, nome, X, Y, lado, tinta) => { x.save(); x.translate(X, Y); x.scale(lado / 24, lado / 24); x.fillStyle = tinta; x.fill(desenho(nome)); x.restore(); };
function placaLosango(x, nome, sev, prev, X, Y, l, C) { // a mesma placa das listas do site
  const r = (lado, raio, tinta) => { x.beginPath(); x.roundRect(-lado / 2, -lado / 2, lado, lado, raio); x.fillStyle = tinta; x.fill(); }, vazia = prev || !sev, a = l * 0.704; x.save(); x.translate(X + l / 2, Y + l / 2); x.rotate(Math.PI / 4);
  if (vazia) { r(a, a * 0.17, sev ? C.s[sev] : C.tinta2); r(a - l * (sev ? 0.17 : 0.05), a * 0.12, C.papel); } else { r(a, a * 0.17, C.s[sev]); r(a - l * 0.07, a * 0.15, C.t[sev]); r(a - l * 0.156, a * 0.12, C.s[sev]); } x.restore(); figura(x, nome, X + l * 0.26, Y + l * 0.26, l * 0.48, vazia ? C.tinta : C.t[sev]);
}
function blocos(x, M, w, C) { // de cima para baixo. Quando falta espaço, sai primeiro o de menor peso
  const l = [], poe = (peso, antes, h, faz, mais) => l.push({ peso, antes, h, faz, ...mais }); let tam = 28; x.font = letra(800, tam); while (tam > 21 && x.measureText(M.titulo).width > w) x.font = letra(800, --tam); const t = linhas(x, M.titulo, w, 800, tam, 2), s = linhas(x, M.sub, w, M.fundo ? 600 : 500, M.fundo ? 16 : 14.5, 3), ps = M.fundo ? 21 : 18.5;
  poe(100, 0, t.length * tam * 1.08 + (s.length ? 3 + s.length * ps : 0), (X, Y) => { escreve(x, t, X, Y + tam * 0.82, 800, tam, C.tinta, tam * 1.08); if (s.length) escreve(x, s, X, Y + t.length * tam * 1.08 + 15, M.fundo ? 600 : 500, M.fundo ? 16 : 14.5, M.fundo ? C.tinta : C.tinta2, ps); });
  if (M.placa) {
    const p = M.placa, lt = w - 18 - 52 - 14 - 18, a = linhas(x, p.titulo, lt, 800, 23, 2), b = linhas(x, p.texto, lt, 600, 15, 2), alt = a.length * 25 + b.length * 19 + 2, h = Math.max(52, alt) + 32;
    poe(99, 13, h, (X, Y) => { caixa(x, X, Y, w, h, 16, C.s[p.sev]); if (!p.sev) filete(x, X + 0.5, Y + 0.5, w - 1, h - 1, 16, 1, C.linha); filete(x, X + 6, Y + 6, w - 12, h - 12, 11, 2.5, C.t[p.sev]); figura(x, p.risco, X + 19, Y + (h - 52) / 2, 52, C.t[p.sev]); const Y0 = Y + (h - alt) / 2; escreve(x, a, X + 84, Y0 + 19.5, 800, 23, C.t[p.sev], 25); escreve(x, b, X + 84, Y0 + a.length * 25 + 16, 600, 15, C.t[p.sev], 19); });
  }
  if (M.sinais) poe(98, 13, 60, (X, Y) => { const lw = (w - 16) / 3; M.sinais.forEach(([sev, n, txt], k) => { const x0 = X + k * (lw + 8); caixa(x, x0, Y, lw, 60, 12, n ? C.s[sev] : C.papel); if (!n) filete(x, x0 + 0.5, Y + 0.5, lw - 1, 59, 12, 1, C.linha); filete(x, x0 + 4, Y + 4, lw - 8, 52, 8.5, 2, n ? C.t[sev] : C.s[sev]); escreve(x, num(n), x0 + 13, Y + 29, 800, 22, n ? C.t[sev] : C.tinta2); escreve(x, txt, x0 + 13, Y + 46, 600, 12.5, n ? C.t[sev] : C.tinta2); }); });
  if (M.tempo) {
    const p = M.tempo, b = linhas(x, p.texto, w - 124, 500, 14.5, 3); poe(M.fones ? 62 : 90, 15, Math.max(38, b.length * 18.5 + 2), (X, Y) => { figura(x, p.ico, X, Y + 1, 35, C.tinta); escreve(x, p.temp, X + 42, Y + 30, 800, 35, C.tinta); escreve(x, b, X + 124, Y + (b.length > 1 ? 14 : 23), 500, 14.5, C.tinta, 18.5); }, { fonte: p.fonte });
    if (p.dias.length) poe(58, 14, 58, (X, Y) => { const lw = w / p.dias.length; x.fillStyle = C.linha; x.fillRect(X, Y - 5, w, 1); p.dias.forEach((d, k) => { const m = X + lw * (k + 0.5); escreve(x, d.q, m, Y + 14, 600, 13, C.tinta2, 0, "center"); figura(x, d.ico, m - 33, Y + 24, 26, C.tinta); escreve(x, d.max + "°", m + 1, Y + 38, 700, 16, C.tinta); escreve(x, d.min + "°", m + 1, Y + 53, 500, 13.5, C.tinta2); }); });
  }
  M.itens.slice(0, 7).forEach((p, k) => { const a = linhas(x, p.titulo, w - 52, 700, 16.5, 1), b = linhas(x, p.texto, w - 52, 500, 14, 1); poe(79 - k * 4, k ? 0 : 9, 49, (X, Y) => { if (k) { x.fillStyle = C.linha; x.fillRect(X, Y, w, 1); } placaLosango(x, p.risco, p.sev, p.prev, X - 3, Y + 4, 42, C); escreve(x, a, X + 50, Y + 21.5, 700, 16.5, C.tinta); escreve(x, b, X + 50, Y + 39, 500, 14, C.tinta2); }, { fonte: p.fonte }); });
  if (M.fazer) M.fazer.passos.forEach((p, k) => { const b = linhas(x, p, w - 16, 500, 14.5, 3), h = b.length * 18.8, topo = k ? 0 : 25; poe(M.fundo ? 90 - k : 82 - k * 5, k ? 5 : 16, h + topo, (X, Y) => { if (!k) escreve(x, M.fazer.titulo, X, Y + 15, 800, 17.5, C.tinta); x.save(); x.translate(X + 4.5, Y + topo + 9.5); x.rotate(Math.PI / 4); x.fillStyle = C.elo; x.fillRect(-3.2, -3.2, 6.4, 6.4); x.restore(); escreve(x, b, X + 16, Y + topo + 14.5, 500, 14.5, C.tinta, 18.8); }); });
  if (M.fones) poe(74, 14, 48, (X, Y) => { const n = M.fones.length, lw = (w - (n - 1) * 8) / n; M.fones.forEach((q, k) => { const x0 = X + k * (lw + 8), m = x0 + lw / 2; caixa(x, x0, Y, lw, 48, 11, C.azul); filete(x, x0 + 3, Y + 3, lw - 6, 42, 8.5, 1.3, "rgba(255,255,255,.85)"); escreve(x, String(q), m, Y + 25, 800, 21, "#fff", 0, "center"); escreve(x, FONES[q].nome, m, Y + 39, 600, 12, "#fff", 0, "center"); }); });
  l.push(rodape(x, M, w, C, l)); return l;
}
function rodape(x, M, w, C, l) { // só cita a fonte do que coube no cartão
  const f = [M.fonte, ...new Set(l.map((b) => b.fonte).filter(Boolean))].join(". "), t = linhas(x, f, w, 500, 11.5, 2); return { peso: 100, antes: 13, h: 17 + t.length * 14.5, faz: (X, Y) => { escreve(x, M.url.replace(/\/$/, ""), X, Y + 13, 700, 15, C.elo); escreve(x, t, X, Y + 29, 500, 11.5, C.tinta2, 14.5); } };
}
async function mapaDe(M, h, folga, D) { // o mesmo mapa do site, parado, no tema claro
  if (M.mapa.camada === "fogo") await Dados.focos().catch(() => {}); const el = document.createElement("div"); el.className = "mapa-foto claro"; el.style.width = W + "px"; el.style.height = h + "px"; el.inert = true; el.innerHTML = `<div class="gl"></div><div class="dica" hidden></div><p class="credito"></p>`; document.body.append(el); let m = null;
  try {
    const { criaMapa } = await import("./mapa-2d.js"), a = M.mapa, c = { camada: a.camada, sev: a.sev || (D.P ? A.gravidades(D.P) : null), filtro: 0, u: a.u || 0, i: a.i ?? -1, ponto: a.ponto || null, setores: null, eu: null, f: D.estado && D.estado.f, D };
    m = await criaMapa(el, { cena: c, alvo: a.i >= 0 ? { i: a.i } : a.u ? { u: a.u } : { br: true }, folga, aoEscolher() {}, aoEstado() {}, dens: U }); return await m.foto();
  } finally { if (m) m.fecha(); el.remove(); }
}
export async function desenha(M, formato, D) { // -> canvas de 1080 de largura
  const F = FORMATOS[formato], tela = document.createElement("canvas"), x = tela.getContext("2d"); tela.width = W * U; tela.height = F.h * U; x.scale(U, U);
  const molde = Object.assign(document.createElement("i"), { className: "claro", hidden: true }); document.body.append(molde); const p = (n) => cor(n, molde), C = { papel: p("papel"), tinta: p("tinta"), tinta2: p("tinta2"), linha: p("linha"), elo: p("elo"), azul: p("placa-azul"), s: [p("papel"), p("s1"), p("s2"), p("s3")], t: [p("tinta"), p("t1"), p("t2"), p("t3")] }; molde.remove();
  const marca = new Image(); marca.src = "/icons/favicon.svg"; await Promise.all([marca.decode().catch(() => {}), document.fonts ? Promise.all([500, 600, 700, 800].map((n) => document.fonts.load(letra(n, 20)))).catch(() => {}) : 0]);
  const X = 30, w = W - 60, livre = M.fundo ? 160 : F.livre[M.mapa.i >= 0 ? "mun" : "br"], l = blocos(x, M, w, C), alto = () => l.reduce((s, b, k) => s + b.h + (k ? b.antes : 0), 34);
  while (F.h - F.base - alto() < livre) { const sai = l.filter((b) => b.peso < 95).sort((a, b) => a.peso - b.peso)[0]; if (!sai) break; l.splice(l.indexOf(sai), 1); }
  l.push(rodape(x, M, w, C, l.splice(-1) && l));
  const h = alto(), y0 = F.h - F.base - h;
  if (M.fundo) { x.fillStyle = C.s[1]; x.fillRect(0, 0, W, F.h); const lado = Math.min(230, y0 - F.topo - 14); figura(x, M.risco, (W - lado) / 2, F.topo + (y0 - F.topo - lado) / 2, lado, C.t[1]); }
  else x.drawImage(await mapaDe(M, F.h, { left: 24, right: 24, top: F.topo + (M.mapa.i >= 0 ? 16 : 8), bottom: F.h - y0 + 14 }, D), 0, 0, W, F.h);
  const flutua = (X0, Y0, lw, lh, r) => { x.save(); x.shadowColor = "rgba(20,17,15,.24)"; x.shadowBlur = 26 * U; x.shadowOffsetY = 4 * U; caixa(x, X0, Y0, lw, lh, r, C.papel); x.restore(); };
  x.font = letra(800, 17.5); const nome = x.measureText("AlertaBR").width; flutua(12, F.topo, 52 + nome, 40, 20); x.drawImage(marca, 18, F.topo + 6, 28, 28); escreve(x, "AlertaBR", 53, F.topo + 26.5, 800, 17.5, C.tinta);
  flutua(12, y0, W - 24, h, 22); let y = y0 + 18; l.forEach((b, k) => { if (k) y += b.antes; b.faz(X, y); y += b.h; }); return tela;
}

// ---------- a janela ----------
let vez = 0;
export function abre(E, D) {
  const M = modelo(E, D), temImagem = !!(M.fundo || M.mapa), feitas = {}; let formato = "post", dlg = $("#compartilhar"); if (dlg) dlg.remove();
  dlg = document.createElement("dialog"); dlg.id = "compartilhar"; dlg.setAttribute("aria-labelledby", "t-cartao"); dlg.setAttribute("closedby", "any"); const zap = "https://wa.me/?text=" + encodeURIComponent(M.texto);
  dlg.innerHTML = `<div class="jan${temImagem ? "" : " so-texto"}"><div class="jan-topo"><h1 id="t-cartao">Compartilhar</h1><form method="dialog"><button class="b-ico" aria-label="Fechar">${ico("x")}</button></form></div>
${temImagem ? `<div class="quadro" data-formato="post"><img alt="" hidden><div class="osso"></div></div>` : ""}<div class="jan-lado">${temImagem ? `<fieldset class="formatos"><legend class="so-leitor">Formato da imagem</legend>${Object.entries(FORMATOS).map(([k, v]) => `<label class="ficha"><input type="radio" name="formato" value="${k}"${k === "post" ? " checked" : ""}>${v.nome}</label>`).join("")}</fieldset>` : ""}
<div class="botoes">${temImagem ? `<button type="button" class="bot todo" data-c="manda" disabled>${ico("partilha")}Compartilhar imagem</button>` : ""}<a class="bot${temImagem ? " sec" : ""} todo" href="${esc(zap)}" target="_blank" rel="noopener">${ico("sms")}Mandar o texto no WhatsApp</a><button type="button" class="bot sec" data-c="copia">${ico("copia")}Copiar texto</button>${temImagem ? `<a class="bot sec" data-c="baixa" aria-disabled="true">${ico("baixa")}Baixar</a>` : ""}</div><p class="fonte" role="status" aria-live="polite"></p><p class="jan-texto">${esc(M.texto)}</p></div></div>`;
  document.body.append(dlg); const img = $("img", dlg), q = $(".quadro", dlg), manda = $('[data-c="manda"]', dlg), baixa = $('[data-c="baixa"]', dlg), diz = $('[role="status"]', dlg), nome = "alertabr-" + (M.url.replace(SITE, "").replace(/\?.*$/, "").split("/").filter(Boolean).join("-") || "brasil");
  const arquivo = (b) => new File([b], `${nome}-${formato}.png`, { type: "image/png" }), sabeMandar = () => { try { return !!navigator.canShare && navigator.canShare({ files: [new File([new Blob(["x"], { type: "image/png" })], "x.png", { type: "image/png" })] }); } catch (e) { return false; } };
  if (manda && !sabeMandar()) { manda.remove(); baixa.classList.remove("sec"); baixa.classList.add("todo"); baixa.innerHTML = ico("baixa") + "Baixar a imagem"; $(".botoes", dlg).prepend(baixa); }
  async function mostra() { // cada formato é feito uma vez
    const minha = ++vez, f = formato; q.dataset.formato = f; img.hidden = true; if (manda) manda.disabled = true; baixa.setAttribute("aria-disabled", "true"); baixa.removeAttribute("href"); diz.textContent = "";
    try { feitas[f] ||= desenha(M, f, D).then((c) => new Promise((ok, nao) => c.toBlob((b) => (b ? ok({ b, url: URL.createObjectURL(b) }) : nao(new Error("sem imagem"))), "image/png"))); const { url } = await feitas[f]; if (minha !== vez || !dlg.isConnected) return; img.src = url; img.alt = `Cartão: ${M.texto.replace(/ (Veja[^:]*|Acompanhe): https:.*$| https:.*$/, "")}`; await img.decode().catch(() => {}); if (minha !== vez) return; img.hidden = false; if (manda) manda.disabled = false; baixa.href = url; baixa.download = `${nome}-${f}.png`; baixa.removeAttribute("aria-disabled"); }
    catch (e) { delete feitas[f]; if (minha === vez) diz.textContent = "Não deu para fazer a imagem agora. O texto com o link continua valendo."; }
  }
  dlg.addEventListener("change", (e) => { if (e.target.name === "formato") { formato = e.target.value; mostra(); } });
  dlg.addEventListener("click", async (e) => {
    if (e.target === dlg) return dlg.close(); const b = e.target.closest("[data-c]"); if (!b) return;
    if (b.dataset.c === "manda") { try { await navigator.share({ files: [arquivo((await feitas[formato]).b)], text: M.texto }); } catch (x) { if (x.name !== "AbortError") diz.textContent = "O aparelho não abriu o compartilhamento. Dá para baixar a imagem."; } }
    if (b.dataset.c === "copia") { try { await navigator.clipboard.writeText(M.texto); diz.textContent = "Texto copiado, com o link."; } catch (x) { const s = getSelection(), r = document.createRange(); r.selectNodeContents($(".jan-texto", dlg)); s.removeAllRanges(); s.addRange(r); diz.textContent = "O texto está selecionado: copie com Ctrl+C ou pelo menu."; } }
  });
  dlg.addEventListener("close", () => { vez++; for (const p of Object.values(feitas)) Promise.resolve(p).then((r) => setTimeout(() => URL.revokeObjectURL(r.url), 20000), () => {}); dlg.remove(); });
  dlg.showModal(); if (temImagem) mostra();
}
