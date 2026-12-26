// Liga tudo: endereço da página, painéis, busca e mapa. Cada parte sabe pouco das outras; o estado da tela fica todo em E.
import * as L from "./lugares.js";
import * as A from "./avisos.js";
import * as Q from "./quando.js";
import * as Rotas from "./rotas.js";
import * as Dados from "./dados.js";
import * as Lista from "./lista.js";
import * as Lugar from "./lugar.js";
import * as Guia from "./guia.js";
import { criaFolha } from "./folha.js";
import { criaBusca } from "./busca-ui.js";
import { criaPontinhos } from "./mapa-ponto.js";
import { $, $$, poe, poeAbas, troca, recado, calmo, lateral, largo, escuro } from "./tela.js";
import * as Rios from "./rios.js";
import * as Risco from "./risco.js";
import * as Tremores from "./tremores.js";
import * as Fogo from "./fogo.js";
import { esc } from "./texto.js";
import { frase, vezes, num } from "./pecas.js";
import { SITE } from "./titulos.js";

const { D } = Dados, C = window.ALERTABR || {}, raiz = document.documentElement;
const E = { vista: "br", u: 0, i: -1, lugar: null, risco: "", camada: "avisos", lu: 0, t: 0, t0: Date.now(), sev: 0, so: null, todas: false, maisNoticias: false, aba: { lista: "agora", lugar: "agora" }, cel: "" }; // cel = o quadrinho escolhido no quadro dos próximos dias
let mapa = null, pontinhos = null, busca = null, eu = null, visitas = 0, pronta = false; // eu = onde a pessoa disse que está (só na memória)

const fLista = criaFolha($("#f-lista"), { aoParar: () => enquadra() }), fLugar = criaFolha($("#f-lugar"), { aoParar: () => enquadra() });
const aberta = () => E.vista === "mun" || E.vista === "guia", daVez = () => (aberta() ? fLugar : fLista);

// ---------- pintar ----------
let marcada = false;
const pede = () => { if (!marcada) { marcada = true; requestAnimationFrame(() => { marcada = false; pinta(); }); } };
function monta(folha, r, qual) { // painel em abas ou, no índice dos guias, corrido
  if (r.abas) E.aba[qual] = poeAbas(folha, r, E.aba[qual]); else { troca($(".abas", folha), ""); poe($(".miolo", folha), r); }
}
function pinta() {
  if (!L.pronto()) return; const lista = $("#f-lista"), lugar = $("#f-lugar"), agora = Date.now();
  if (!E.t && (agora - E.t0 > 10 * Q.MIN || agora < E.t0)) E.t0 = agora;
  if (!lista.hidden) {
    const K = Lista.contexto(E); troca($(".cabeca-topo", lista), Lista.cabeca(K)); monta(lista, Lista.corpo(K, larga(lista)), "lista"); Lista.desenhaRegua(lista, K); fLista.mede();
  }
  if (aberta()) {
    const cab = $(".cabeca-topo", lugar);
    if (E.vista === "guia") { troca(cab, Guia.cabeca(E)); monta(lugar, Guia.corpo(E, larga(lugar)), "lugar"); }
    else if (!(E.lugar && E.lugar.espera)) { const K = Lugar.contexto(E); troca(cab, Lugar.cabeca(E)); monta(lugar, Lugar.corpo(K, larga(lugar)), "lugar"); ligaHoras(); }
    fLugar.mede();
  }
  soEste(); camadas(); controleNuvens(); pintaMapa();
}
// ---------- abas ----------
const lembraAba = () => history.replaceState({ ...history.state, abas: { ...E.aba } }, ""); // só no histórico do navegador: voltar e recarregar abrem na mesma aba
function trocaAba(folha, nova, foco = false) {
  const qual = folha.id === "f-lista" ? "lista" : "lugar", velha = E.aba[qual], f = qual === "lista" ? fLista : fLugar, ordem = $$("[role=tab]", folha).map((b) => b.dataset.v); if (!ordem.includes(nova)) return;
  if (nova !== velha) { E.aba[qual] = nova; if (qual === "lista" && velha === "previsao") agoraMesmo(); lembraAba(); pinta(); }
  const p = $(".painel:not([hidden])", folha); if (nova !== velha && p && !calmo()) { const d = ordem.indexOf(nova) > ordem.indexOf(velha) ? 14 : -14; p.animate([{ opacity: 0, transform: `translateX(${d}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.22, .8, .24, 1)" }); }
  f.topo(); if (foco) $("[role=tab][aria-selected=true]", folha)?.focus({ preventScroll: true });
}
function agoraMesmo() { E.t = 0; E.cel = ""; E.so = null; } // o mapa volta para a situação de agora, com todos os avisos
document.addEventListener("beforematch", (e) => { const p = e.target.closest(".painel"); if (p) trocaAba(p.closest(".folha"), p.dataset.s.slice(4)); }); // a busca do navegador achou a palavra numa aba fechada
const larga = (el) => el.clientWidth >= 620;
let camadaVista = "";
function camadas() {
  for (const r of $$('input[name="mapa"]')) r.checked = r.value === E.camada;
  if (camadaVista === E.camada) return;
  const fila = $(".camadas"), b = $(`input[name="mapa"][value="${E.camada}"]`).parentElement; // a camada escolhida nunca fica escondida fora da tela
  fila.scrollTo({ left: b.offsetLeft - (fila.clientWidth - b.offsetWidth) / 2, behavior: camadaVista && !calmo() ? "smooth" : "auto" }); camadaVista = E.camada;
}

// ---------- mapa ----------
function cena() { // o que o mapa precisa saber para se desenhar
  const t = E.t || Date.now(), sev = D.P ? A.gravidades(D.P, t, E.so && E.so.ids) : null;
  return { camada: E.camada, sev, filtro: E.sev, u: E.vista === "mun" ? 0 : E.lu, i: E.vista === "mun" ? E.i : -1, ponto: E.vista === "mun" && E.lugar && E.lugar.lat != null ? [E.lugar.lon, E.lugar.lat] : null, setores: E.vista === "mun" ? Lugar.S.setores : null, eu, f: D.estado && D.estado.f, semRios: !!(E.t || E.so || E.sev), D };
}
let marcado = false;
function pintaMapa() { if (marcado) return; marcado = true; requestAnimationFrame(() => { marcado = false; if (!L.pronto()) return; const c = cena(); if (mapa) mapa.pinta(c); else pontinhos.pinta(c); }); }
const alvo = () => (E.vista === "mun" ? { i: E.i, ponto: E.lugar && E.lugar.lat != null ? [E.lugar.lon, E.lugar.lat] : null, longe: E.camada === "nuvens" } : E.so ? { lista: E.so.lista } : E.lu ? { u: E.lu } : { br: true });
function folga() { // o pedaço do mapa que os painéis não cobrem
  const b = 14 + parseFloat(getComputedStyle(raiz).getPropertyValue("--ad-h") || 0);
  if (lateral.matches) return { left: 44, right: (largo.matches && aberta() ? 420 : 0) + 64, top: innerHeight < 500 ? 52 : 64, bottom: b + (innerHeight < 500 ? 22 : 10) };
  return { left: 18, right: 18, top: 126, bottom: Math.min(innerHeight * 0.62, daVez().visivel()) + b };
}
let ultimoAlvo = "";
function enquadra(forca = false) { // leva o mapa ao lugar; quando só o painel mudou de altura, ajusta a margem sem mexer se a pessoa já arrastou o mapa
  if (!pronta) return; const a = alvo(), k = JSON.stringify([a.br, a.u, a.i, a.ponto, a.longe, a.lista && a.lista.length]); const novo = forca || k !== ultimoAlvo; ultimoAlvo = k; (mapa || pontinhos).leva(a, folga(), { novo, calmo: calmo() });
}
const temWebgl = () => { try { const c = document.createElement("canvas"); const g = c.getContext("webgl2") || c.getContext("webgl"); const sim = !!g; g?.getExtension("WEBGL_lose_context")?.loseContext(); return sim; } catch (e) { return false; } };
async function ligaMapa(tipos = temWebgl() ? ["./mapa.js", "./mapa-2d.js"] : ["./mapa-2d.js"]) { // com placa de vídeo, MapLibre; sem ela, o mapa em canvas; se nada abrir, ficam os pontos
  const [tipo, ...resto] = tipos; if (!tipo) return semMapa(); let novo = null, caiu = false;
  const falhou = (e) => { if (caiu) return; caiu = true; console.warn(tipo + " não abriu:", e); if (mapa && mapa === novo) mapa = null; try { novo && novo.fecha(); } catch (x) { /* já caiu */ } $("#mapa").classList.remove("pronto"); pontinhos.volta(); if (nuvens) nuvens.solta(); ligaMapa(resto); };
  try {
    const M = await import(tipo);
    novo = await M.criaMapa($("#mapa"), { cena: cena(), alvo: alvo(), folga: folga(), dica, aoEscolher: (i) => vai(L.caminho(i) + sufixo(), { doMapa: true }), aoEstado: (u) => vai(L.caminhoUf(u) + sufixo()), aoSetor: (s) => recado(s.camada === "focos" ? textoFoco(s) : textoSetor(s), 9000), aoFalhar: falhou });
    mapa = novo; enquadra(); await novo.primeira; if (caiu) return; $("#mapa").classList.add("pronto"); setTimeout(() => { if (mapa === novo) pontinhos.para(); }, 500); pintaMapa(); controleNuvens();
  } catch (e) { falhou(e); }
}
function semMapa() { mapa = null; $("#mapa").classList.remove("pronto"); $("#mapa .credito").textContent = "IBGE"; pontinhos.volta(); pintaMapa(); enquadra(true); controleNuvens(); }
function dica(i, f) { // o que aparece ao passar o mouse
  if (f && f.camada === "setor-f") return `<b>${f.agua ? "Área de enchente" : "Área de deslizamento"}</b>Risco ${f.muito ? "muito alto" : "alto"}`;
  if (f && f.camada.startsWith("rios")) { const e = Rios.todas()[f.e]; return `<b>${esc(e.nome)}</b>${esc(e.rio)}${!Rios.vale() ? ": sem leitura recente" : (e.sit > 0 ? " " + Rios.estado(e) : Rios.temSituacao(e) ? ": normal" : ": sem cota de referência") + (e.nivel != null ? ", " + Rios.metros(e.nivel) : "")}`; }
  if (f && f.camada === "focos") return `<b>${i >= 0 ? esc(L.nomeCompleto(i)) : "Foco de calor"}</b>${esc(textoFoco(f))}`;
  if (f && f.camada === "tremores") { const t = Tremores.todos()[f.n]; return `<b>Magnitude ${Tremores.magnitude(t)}</b>${esc(L.nomeCompleto(t.i))}, ${Q.dia(t.t)}`; }
  if (i < 0) return ""; const nome = `<b>${esc(L.nomeCompleto(i))}</b>`;
  if (E.camada === "fogo") { const n = D.estado ? D.estado.f[i] || 0 : 0; return nome + (n ? vezes(n, "foco de calor", "focos de calor") + " em 24 horas" : "Nenhum foco de calor"); }
  if (E.camada === "enchentes") { const r = D.risco && Risco.doMunicipio(i); return nome + (r && r.sgb ? `${vezes(r.sgb.setores, "área de risco mapeada", "áreas de risco mapeadas")}` : "Sem área mapeada pelo SGB"); }
  if (E.camada === "tremores") return nome; const s = Lista.situacaoDe(i, D.P, E.t || Date.now()); return nome + (s.sev ? `<i class="s s${s.sev}"></i>` : "") + esc(s.texto);
}
const textoFoco = ({ k }) => { const o = Fogo.todos()[k], z = L.fuso(o.i); return `Foco visto ${Q.dia(o.t, z)}, às ${Q.hora(o.t, z)}${o.n > 1 ? `. Os satélites viram este ponto ${num(o.n)} vezes em 24 horas` : ""}.`; };
const textoSetor = (s) => `${s.agua ? "Área de enchente" : "Área de deslizamento"}, risco ${s.muito ? "muito alto" : "alto"}${s.local ? ". " + s.local : ""}${s.pessoas ? `. ${vezes(s.pessoas, "pessoa", "pessoas")}` : ""}. Serviço Geológico do Brasil.`;
const sufixo = () => (E.camada === "avisos" ? "" : "?mapa=" + E.camada);

// ---------- navegar ----------
function vai(url, { ponto = null, doMapa = false, troca: sub = false } = {}) {
  const u = new URL(url, location.href), r = Rotas.le(u), st = { n: visitas + 1, ponto, abas: { lista: E.aba.lista, lugar: "agora" } }; let destino = u.pathname + u.search;
  if (r.troca || r.nao) destino = Rotas.escreve(r);
  if (sub || destino === location.pathname + location.search || (doMapa && E.vista === "mun")) { st.n = visitas; history.replaceState(st, "", destino); } else { history.pushState(st, "", destino); visitas++; }
  return aplica(r, { ponto, navega: true });
}
function voltar() { if (visitas > 0) history.back(); else vai(E.vista === "guia" && E.risco ? "/guia" : (E.lu ? L.caminhoUf(E.lu) : "/") + sufixo(), { troca: true }); }
addEventListener("popstate", (e) => { visitas = (e.state && e.state.n) || 0; if (L.pronto()) aplica(Rotas.le(), { ponto: e.state && e.state.ponto, abas: e.state && e.state.abas, navega: true, volta: true }); });

async function aplica(r, { ponto = null, navega = false, volta = false, abas = null } = {}) {
  const eraAberta = aberta(), antes = [E.vista, E.i, E.risco, E.lugar && (E.lugar.slug || E.lugar.lat)].join(), camadaNova = r.camada !== E.camada, listaAntes = E.lu;
  if (camadaNova) { agoraMesmo(); E.sev = 0; E.todas = false; E.aba.lista = "agora"; }
  E.camada = r.camada; E.vista = r.vista; E.i = r.i; E.u = r.u; E.risco = r.risco; if (r.vista === "br") E.lu = 0; if (r.vista === "uf") E.lu = r.u;
  if (E.lu !== listaAntes) { E.todas = false; E.maisNoticias = false; E.so = null; E.cel = ""; if (E.t && E.aba.lista !== "previsao") E.t = 0; }
  if (r.vista === "mun") agoraMesmo();
  E.lugar = r.vista !== "mun" ? null : ponto ? { ...ponto } : r.lugar ? { slug: r.lugar, nome: "", espera: true } : null;
  if (r.nao) recado("Essa página não existe. Procure o lugar pelo nome.");
  if (camadaNova || r.vista !== "br") carregaCamada();

  // painéis
  const abre = aberta(), mudou = antes !== [E.vista, E.i, E.risco, r.lugar || (ponto && ponto.lat)].join(), elLista = $("#f-lista"), elLugar = $("#f-lugar");
  if (abre && !eraAberta) fLista.guarda(); raiz.classList.toggle("tem-lugar", abre); elLugar.hidden = !abre; elLista.hidden = abre && !largo.matches;
  if (abas && !abre) E.aba.lista = abas.lista;
  if (abre && mudou) { E.aba.lugar = (abas && abas.lugar) || "agora"; poe($(".miolo", elLugar), []); elLugar.classList.remove("lendo"); elLugar.classList.toggle("entra", !eraAberta && navega && !volta); fLugar.vai(E.vista === "guia" ? 2 : 1, false); if (lateral.matches) elLugar.scrollTop = 0; }
  if (!abre && eraAberta) fLista.volta(); else if (!abre && listaAntes !== E.lu) { if (lateral.matches) elLista.scrollTop = 0; else fLista.vai(Math.min(1, fLista.parada), false); }

  if (E.lugar && E.lugar.espera) { // bairro ou distrito: o índice diz o nome certo e onde fica
    const s = E.lugar.slug, i = E.i, meu = E.lugar; pinta(); let x = null, falha = false; try { x = await Dados.lugares.acha(i, s); } catch (e) { falha = true; }
    if (E.lugar !== meu) return; if (x) E.lugar = { ...x, slug: s }; else { E.lugar = null; if (!falha) { history.replaceState(history.state, "", L.caminho(i) + sufixo()); recado(`Esse lugar não está na lista do IBGE. Aqui está ${L.nome(i)}.`); } }
  }
  if (E.vista === "mun") { if (!E.lugar || E.lugar.slug) Dados.lembra(Dados.chaveDe(E.i, E.lugar)); Lugar.abre(E, pede); }
  document.title = Rotas.titulo(E, E.lugar && E.lugar.slug ? E.lugar.nome : ""); const can = $('link[rel="canonical"]'); if (can) can.href = SITE + Rotas.escreve({ ...E, camada: "avisos", lugar: "" }); // a página do bairro mostra a situação da cidade
  if (E.vista === "mun" && camadaNova && !mudou) { E.aba.lugar = ["enchentes", "fogo", "tremores"].includes(E.camada) ? "riscos" : "agora"; if (lateral.matches) elLugar.scrollTop = 0; } // a aba acompanha o que o mapa passou a mostrar
  pinta(); lembraAba(); enquadra();
  if (navega && mudou && (abre || eraAberta)) { const t = $(abre ? "#t-lugar" : "#t-lista"); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
}
function carregaCamada() {
  const p = { enchentes: [Dados.rios, Dados.risco], fogo: [Dados.focos], tremores: [Dados.tremores] }[E.camada] || [];
  for (const f of p) f().then(pede, () => { if (f === Dados.rios) Dados.estacoes().catch(() => {}); pede(); });
}

// ---------- o que os botões fazem ----------
const ACOES = {
  busca: () => busca.abre(),
  "fecha-busca": () => busca.fecha(),
  "ver-mapa": () => daVez().vai(0),
  puxa: () => daVez().alterna(),
  volta: voltar,
  sev: (b) => { const s = +b.dataset.v; E.sev = E.sev === s ? 0 : s; pede(); },
  aba: (b) => trocaAba(b.closest(".folha"), b.dataset.v, true),
  dia: (b) => { // um quadrinho do quadro: aquele aviso, naquele dia, no mapa
    const v = b.dataset.v; if (E.cel === v) { agoraMesmo(); pinta(); return enquadra(true); } agoraMesmo(); E.cel = v;
    if (E.camada === "avisos") { const c = Lista.daCelula(Lista.contexto(E), v); E.so = { ids: c.ids, nome: frase(c.t), lista: c.mun }; E.t = c.hora; } pinta(); enquadra(true);
    if (lateral.matches) requestAnimationFrame(() => $(".painel:not([hidden]) .do-dia", elLista)?.scrollIntoView({ block: "nearest", behavior: calmo() ? "instant" : "smooth" })); // o texto do aviso abre embaixo do quadro: traz para a vista
  },
  tabela: () => { Lugar.S.tabela = !Lugar.S.tabela; pede(); },
  agora: () => { agoraMesmo(); pinta(); enquadra(true); $("#regua-in")?.focus({ preventScroll: true }); },
  "so-aviso": (b) => { if (E.camada !== "avisos") trocaCamada("avisos"); const ids = new Set(b.dataset.v.split(",")), l = D.P.lista.filter((a) => ids.has(String(a.id))), mun = new Set(l.flatMap((a) => [...a.mun])); E.so = { ids, nome: frase(l[0].t), lista: [...mun] }; E.sev = 0; if (l[0].ini > Date.now()) E.t = l[0].ini; else E.t = 0; if (!lateral.matches) fLista.vai(0); pinta(); enquadra(true); },
  "tira-so": () => { const foco = $("#so-este").contains(document.activeElement); agoraMesmo(); pinta(); enquadra(true); if (foco) $("#t-lista")?.focus({ preventScroll: true }); },
  todas: () => { E.todas = true; pede(); },
  "mais-noticias": () => { if (E.vista === "mun") Lugar.S.maisNoticias = true; else E.maisNoticias = true; pede(); },
  tenta: () => { Lugar.S.chave = ""; Lugar.abre(E, pede); pede(); },
  areas: async () => { const fc = await Lugar.leSetores(E, pede); if (!fc) return; if (!fc.features.length) return recado("O servidor do Serviço Geológico do Brasil não devolveu nenhuma área para este município."); if (!lateral.matches) fLugar.vai(0); if (mapa) mapa.areas(fc, folga()); else recado("Este aparelho não consegue mostrar o mapa detalhado."); },
  guarda: () => { const l = Dados.chaveDe(E.i, E.lugar), pos = Dados.alterna(l); recado(pos ? "Guardado em Meus lugares, neste aparelho." : "Tirado de Meus lugares."); pede(); },
  partilha: async () => { try { (await import("./cartao.js")).abre(E, D); } catch (e) { recado("Não deu para abrir o cartão agora. Copie o endereço da página."); } },
  // voltou ao tema do aparelho: apaga a escolha, e o site torna a seguir o aparelho
  tema: () => {
    const novo = escuro() ? "claro" : "escuro", doAparelho = matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro", segue = novo === doAparelho;
    if (segue) delete raiz.dataset.tema; else raiz.dataset.tema = novo;
    try { if (segue) localStorage.removeItem("alertabr-tema"); else localStorage.setItem("alertabr-tema", novo); } catch (e) { /* vale só nesta visita */ }
    corDoTopo();
  },
  instala: () => instala(),
  localiza: () => localiza(),
  mais: () => (mapa || pontinhos).zoom(1), menos: () => (mapa || pontinhos).zoom(-1), brasil: () => { if (E.vista === "br" && !E.so) return enquadra(true); agoraMesmo(); vai("/" + sufixo()); },
  recolhe: (b) => { const f = raiz.classList.toggle("sem-lado"); b.setAttribute("aria-expanded", !f); b.setAttribute("aria-label", f ? "Mostrar a coluna" : "Esconder a coluna"); if (mapa) mapa.tamanho(); enquadra(true); },
};
function soEste() { // a etiqueta sobre o mapa: qual aviso e de que hora, sempre que não for a situação de agora
  const p = $("#so-este"), f = E.lu ? L.fuso(L.posicao(L.CAPITAL[E.lu])) : -3, q = E.t ? `${Q.dia(E.t, f)} às ${Q.hora(E.t, f)}` : ""; p.hidden = !(E.so || E.t) || E.camada !== "avisos"; if (p.hidden) return;
  $("span", p).textContent = E.so ? `Só ${E.so.nome.toLowerCase()}${q ? ", " + q : " no mapa"}` : q[0].toUpperCase() + q.slice(1);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-acao]"); if (b) { e.preventDefault(); return ACOES[b.dataset.acao]?.(b, e); }
  const a = e.target.closest("a[href]"); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download") || a.origin !== location.origin || !L.pronto()) return;
  if (/^\/(sobre|privacidade)/.test(a.pathname) || (a.pathname === location.pathname && a.hash)) return; e.preventDefault(); vai(a.pathname + a.search);
});
document.addEventListener("change", (e) => { if (e.target.name === "mapa") trocaCamada(e.target.value); });
function trocaCamada(c) { if (c === E.camada) return; const url = Rotas.escreve({ ...E, camada: c, lugar: E.lugar && E.lugar.slug }); history.replaceState(history.state, "", url); aplica(Rotas.le(), { ponto: E.lugar && !E.lugar.slug ? E.lugar : null }); const f = daVez(); if (!lateral.matches && f.parada === 2) f.vai(1); }
document.addEventListener("input", (e) => {
  if (e.target.id === "regua-in") { const r = e.target.closest(".regua"), f = E.lu ? L.fuso(L.posicao(L.CAPITAL[E.lu])) : -3; Lista.marcaRegua(r, f); agoraMesmo(); E.t = Lista.horaDaRegua(r); pede(); }
  if (e.target.id === "hora-in") { const rolo = $("#rolo-tempo"), k = +e.target.value, n = +e.target.max; rolo.scrollLeft = (k / n) * (rolo.scrollWidth - rolo.clientWidth); mostraHora(k); }
});
document.addEventListener("keydown", (e) => {
  const tab = e.target.closest?.("[role=tab]"), rumo = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key]; // as setas andam entre as abas
  if (tab && rumo && !e.metaKey && !e.ctrlKey && !e.altKey) { const l = $$("[role=tab]", tab.parentElement), k = l.indexOf(tab) + rumo; e.preventDefault(); return trocaAba(tab.closest(".folha"), l[Math.abs(rumo) > 1 ? (rumo < 0 ? 0 : l.length - 1) : (k + l.length) % l.length].dataset.v, true); }
  const digitando = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== "range"; if (digitando || e.metaKey || e.ctrlKey || e.altKey || $("dialog[open]")) return;
  if (e.key === "/") { e.preventDefault(); busca.abre(); } else if (e.key === "Escape") { if (E.so || E.t) ACOES["tira-so"](); else if (aberta()) voltar(); }
});

// ---------- hora a hora: a leitura acompanha a rolagem, o ponteiro do mouse ou o teclado ----------
function mostraHora(k) {
  const h = Lugar.S.tempo && Lugar.S.tempo.horas, rolo = $("#rolo-tempo"); if (!h || !rolo) return; k = Math.max(0, Math.min(h.temp.length - 1, k)); const passo = rolo.firstElementChild.viewBox.baseVal.width / h.temp.length;
  $(".ponteiro", rolo).style.setProperty("--x", (k + 0.5) * passo + "px"); const l = $("#leitura-tempo"), txt = Lugar.leituraHora(h, k, L.fuso(E.i)); if (l.innerHTML !== txt) l.innerHTML = txt; const c = $("#hora-in"); if (document.activeElement !== c) c.value = k; c.setAttribute("aria-valuetext", l.textContent);
}
function ligaHoras() {
  const rolo = $("#rolo-tempo"); if (!rolo || rolo.dataset.ligado) return; rolo.dataset.ligado = 1; const n = Lugar.S.tempo.horas.temp.length, daRolagem = () => { const m = rolo.scrollWidth - rolo.clientWidth; return m > 0 ? Math.round((rolo.scrollLeft / m) * (n - 1)) : 0; };
  rolo.addEventListener("scroll", () => mostraHora(daRolagem()), { passive: true }); const noPonteiro = (e) => { const s = rolo.firstElementChild, b = s.getBoundingClientRect(); mostraHora(Math.floor(((e.clientX - b.left) / b.width) * n)); };
  rolo.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") noPonteiro(e); }); rolo.addEventListener("click", noPonteiro); rolo.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") mostraHora(daRolagem()); }); mostraHora(0);
}

// ---------- onde a pessoa está ----------
function localiza() {
  if (!navigator.geolocation) return recado("Este navegador não informa a localização. Procure a sua cidade pelo nome."); recado("Procurando onde você está.", 0);
  navigator.geolocation.getCurrentPosition(async (p) => {
    const lon = p.coords.longitude, lat = p.coords.latitude; let i = -1; try { i = await Dados.municipioEm(lon, lat); } catch (e) { /* diz abaixo */ }
    if (i < 0) return recado("A sua localização está fora do Brasil ou não pôde ser lida. Procure a cidade pelo nome."); recado(""); eu = [lon, lat]; vai(L.caminho(i) + sufixo(), { ponto: { nome: "Onde você está", onde: L.nomeCompleto(i), lon, lat, meu: true } });
  }, (e) => recado(e.code === 1 ? "O acesso à localização está bloqueado para este site. Dá para procurar a cidade pelo nome." : "Não deu para achar a sua localização. Procure a cidade pelo nome."), { maximumAge: 5 * 60e3, timeout: 12e3 });
}

// ---------- nuvens (o módulo só é baixado quando a camada é aberta) ----------
let nuvens = null, baixando = false;
function controleNuvens() {
  if (E.camada !== "nuvens") { if (nuvens) nuvens.desliga(); return; }
  if (nuvens) return nuvens.liga($$(".folha:not([hidden]) .ctl-nuvens"), $("#mapa").classList.contains("pronto") ? mapa : null, E.vista === "mun" ? L.fuso(E.i) : E.lu ? L.fuso(L.posicao(L.CAPITAL[E.lu])) : -3);
  if (!baixando) { baixando = true; import("./satelite.js").then((m) => { nuvens = m.criaNuvens(); controleNuvens(); }, () => { baixando = false; }); }
}

// ---------- instalar no aparelho ----------
let convite = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); convite = e; raiz.classList.add("pode-instalar"); });
addEventListener("appinstalled", () => { convite = null; raiz.classList.remove("pode-instalar"); recado("Pronto: o AlertaBR está na tela inicial."); });
async function instala() { if (!convite) return recado("No iPhone, toque em Compartilhar e em Adicionar à Tela de Início.", 9000); const c = convite; convite = null; raiz.classList.remove("pode-instalar"); await c.prompt(); }
if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) raiz.classList.add("pode-instalar");

// ---------- tema ----------
function corDaBarra() { for (const m of $$('meta[name="theme-color"]')) m.content = (raiz.dataset.tema ? escuro() : m.media.includes("dark")) ? "#0e1317" : "#bfd3de"; }
corDaBarra();
function corDoTopo() { corDaBarra(); if (mapa) mapa.tema(); pontinhos.tema(); pintaMapa(); }
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", corDoTopo);

// ---------- tamanho da tela ----------
let tTela = 0, largura = 0;
function mudouTela() {
  const w = innerWidth, virou = w !== largura; largura = w; $("#f-lista").hidden = aberta() && !largo.matches; if (virou) for (const f of [fLista, fLugar]) f.ajusta();
  if (mapa) mapa.tamanho(); else pontinhos.tamanho(); pinta(); enquadra(virou);
}
addEventListener("resize", () => { clearTimeout(tTela); tTela = setTimeout(mudouTela, 90); });

// ---------- começo e ritmo ----------
let lendo = null, ultima = 0;
function atualiza() {
  if (lendo) return lendo; ultima = Date.now();
  return (lendo = Dados.estado().then((novo) => { if (novo) { if (E.so && ![...E.so.ids].some((x) => D.P.lista.some((a) => String(a.id) === x))) agoraMesmo(); document.dispatchEvent(new Event("alertabr-pronto")); } pede(); }, () => { document.dispatchEvent(new Event("alertabr-erro")); pede(); }).finally(() => { lendo = null; }));
}
const cadaMinuto = () => { if (document.hidden) return; atualiza(); if (aberta() && E.vista === "mun") Lugar.abre(E, pede); for (const f of [Dados.rios, Dados.tremores, Dados.noticias, ...(D.focos ? [Dados.focos] : [])]) f().then(pede, () => {}); };
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultima > 45e3) cadaMinuto(); });
addEventListener("online", cadaMinuto); addEventListener("offline", () => recado("Sem internet. Os dados na tela são os últimos que chegaram."));

(async function comeca() {
  largura = innerWidth; pontinhos = criaPontinhos($("#mapa .pontinhos"), $("#mapa .contorno"), { aoEscolher: (i) => vai(L.caminho(i) + sufixo(), { doMapa: true }) }); busca = criaBusca({ vai: (u, o) => vai(u + (u.startsWith("/guia") || u.includes("?") ? "" : sufixo()), o), localiza, perto: () => eu || (E.vista === "mun" ? L.sede(E.i) : null) }); const avisos = atualiza();
  try { await Dados.base(); } catch (e) { $("#f-lista .abas").textContent = ""; $("#f-lista .miolo").innerHTML = `<div class="vazio"><b>Não deu para carregar a lista de municípios.</b> Confira a internet e abra a página de novo. Em emergência, ligue 199 (Defesa Civil) ou 193 (Bombeiros).</div>`; document.dispatchEvent(new Event("alertabr-erro")); return; }
  const r = Rotas.le(), st = history.state || {}; visitas = st.n || 0; if (r.troca || r.nao) history.replaceState({ n: visitas }, "", Rotas.escreve(r)); else history.replaceState({ ...st, n: visitas }, "", location.pathname + location.search);
  pronta = true; await Promise.race([avisos, new Promise((f) => setTimeout(f, 250))]); // quase sempre os avisos chegam junto: a tela nasce pronta
  await aplica(r, { ponto: st.ponto, abas: st.abas }); raiz.classList.add("de-pe"); if (!aberta()) fLista.vai(0, false);
  ligaMapa(); const folgado = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  folgado(() => { for (const f of [Dados.rios, Dados.tremores, Dados.noticias, Dados.risco]) f().then(pede, () => {}); }); setInterval(cadaMinuto, C.INTERVALO || 60e3);
})();
// ---------- versão nova e uso sem internet ----------
(function guardaNoAparelho() { // a versão nova é baixada ao lado e só entra quando a pessoa aceita: nada muda na frente de quem está lendo
  const sw = navigator.serviceWorker; if (!sw || Dados.emCasa) return; let pediu = false;
  sw.addEventListener("controllerchange", () => { if (pediu) location.reload(); });
  addEventListener("load", () => sw.register("/sw.js").then((r) => {
    const avisa = async () => { if (!r.waiting || !sw.controller || (await caches.keys()).some((k) => /^alertabr-v\d/.test(k))) return; recado("Há uma versão nova do AlertaBR.", 0, { texto: "Atualizar", faz: () => { pediu = true; if (r.waiting) r.waiting.postMessage("troca"); else location.reload(); } }); };
    avisa(); r.addEventListener("updatefound", () => { const n = r.installing; if (n) n.addEventListener("statechange", () => { if (n.state === "installed") avisa(); }); });
    setInterval(() => { if (!document.hidden) r.update().catch(() => {}); }, 30 * 60e3);
    if (!(navigator.connection && navigator.connection.saveData)) sw.ready.then((x) => setTimeout(() => x.active.postMessage({ reserva: Dados.aoVivo }), 6000)); // quem economiza dados não baixa a reserva
  }, () => {}));
})();
if (Dados.emCasa) window.ALERTA = { E, D, Q, vai, mapa: () => mapa }; // para conferir pelo console, só no seu computador
