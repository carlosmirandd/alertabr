// Painel do Brasil e de cada estado. O conteúdo acompanha a camada do mapa: avisos, enchentes, fogo, nuvens ou tremores.
import * as L from "./lugares.js";
import * as A from "./avisos.js";
import * as Q from "./quando.js";
import * as Rios from "./rios.js";
import * as Fogo from "./fogo.js";
import * as Tremores from "./tremores.js";
import * as Risco from "./risco.js";
import * as N from "./noticias.js";
import * as T from "./contatos.js";
import * as Regua from "./regua.js";
import { GUIA, ORDEM, guiasDe as GUIAS } from "./guia-dados.js";
import { esc, capitaliza } from "./texto.js";
import { ico, losango } from "./icones.js";
import { D, meusLugares, velho } from "./dados.js";
import { degradeCalor } from "./mapa-comum.js";
import { num, gente, vezes, municipios, frase, fora, secao, vazio, osso, sinal, aviso, fone, linkGuia, linhaLugar, nomeLugar, hrefLugar, leitura, comPartilha } from "./pecas.js";

const PASSO = 3; // horas por coluna da régua
export const contexto = (E) => { // o que várias seções usam, calculado uma vez por pintura
  const u = E.lu || 0, dentro = u ? (i) => L.uf(i) === u : null, agora = Date.now(), fuso = u ? L.fuso(L.posicao(L.CAPITAL[u])) : -3, t = E.t || agora;
  const sev = D.P ? A.gravidades(D.P, t) : null, lista = u ? L.daUf(u) : null;
  return { E, u, dentro, agora, t, fuso, sev, lista, conta: sev ? A.conta(sev, L.dados().h, lista) : null, regiao: D.P ? A.daRegiao(D.P, agora, dentro) : null };
};

// ---------- cabeçalho (fica preso no alto enquanto a pessoa lê) ----------
const botoes = `<button type="button" class="b-ico b-lupa" data-acao="busca" aria-label="Buscar um lugar">${ico("busca")}</button><button type="button" class="b-ico b-mapa" data-acao="ver-mapa" aria-label="Ver o mapa">${ico("mapa")}</button>`;
export function cabeca(K) {
  const { E, u } = K, [t, s] = titulos[E.camada](K);
  return `<div class="cabeca-linha">${u ? `<a class="b-ico b-volta" href="${E.camada === "avisos" ? "/" : "/?mapa=" + E.camada}" aria-label="Voltar para o Brasil">${ico("volta")}</a>` : ""}<h1 id="t-lista">${u ? esc(L.NOME_UF[u]) + `<small>${t}${s ? ". " + s : ""}</small>` : t + (s ? `<small>${s}</small>` : "")}</h1>${botoes}</div>`;
}
const quandoTxt = (K) => (K.E.t ? `${capitaliza(Q.dia(K.t, K.fuso, K.agora))}, às ${Q.hora(K.t, K.fuso)}` : "");
const titulos = {
  avisos(K) {
    if (!K.conta) return [D.erro ? "Sem conexão com os avisos" : "Lendo os avisos do INMET", ""];
    const c = K.conta, q = quandoTxt(K), n = c.com; if (!n && velho()) return ["Sem leitura recente dos avisos", ""];
    if (K.u) return [n ? `${num(n)} de ${num(c.total)} municípios sob aviso` : "Nenhum aviso em vigor", q];
    return [n ? `${num(n)} ${n === 1 ? "município" : "municípios"} sob aviso` : "Nenhum aviso em vigor", q || (n ? `Vivem neles ${gente(c.pessoas)}` : "")];
  },
  enchentes(K) {
    if (!D.rios || !Rios.vale()) return [D.rios ? "Sem leitura recente dos rios" : "Rios e áreas de risco", ""];
    const f = riosFora(K), n = f.length; return [n ? vezes(n, "rio fora do normal", "rios fora do normal") : "Nenhum rio medido fora do normal", K.u ? "" : `De ${num(Rios.todas().length)} estações do Serviço Geológico do Brasil`];
  },
  fogo(K) {
    if (!D.estado) return ["Focos de calor", ""]; const s = Fogo.soma(D.estado.f, K.dentro);
    return [s.n ? `${vezes(s.n, "foco de calor", "focos de calor")} em 24 horas` : "Nenhum foco de calor em 24 horas", s.n ? `Em ${municipios(s.municipios)}, somando todos os satélites` : ""];
  },
  nuvens: () => ["Nuvens vistas do espaço", "Satélite GOES-19, da NOAA e da NASA"],
  tremores(K) { if (!D.tremores) return ["Tremores de terra", ""]; const l = K.u ? Tremores.naUf(K.u) : Tremores.todos(); return [l.length ? `${vezes(l.length, "tremor", "tremores")} em 90 dias` : "Nenhum tremor em 90 dias", K.u ? "" : "Centro de Sismologia da USP"]; },
};
export const titulo = (K, c = K.E.camada) => titulos[c](K);
export const riosFora = (K) => Rios.fora().filter((e) => !K.u || e.mun.some((i) => L.uf(i) === K.u));

// ---------- seções ----------
const sinais = (K) => {
  const n = K.conta ? K.conta.n : [0, 0, 0, 0], v = K.E.sev;
  if (K.conta && !K.conta.com && velho()) return leitura(D); // três zeros antigos pareceriam boa notícia
  return (K.conta ? `<div class="sinais${v ? " filtrando" : ""}" role="group" aria-label="Filtrar o mapa pela gravidade">${[3, 2, 1].map((s) => sinal({ sev: s, n: n[s], texto: A.GRAVIDADE[s], ligado: v === s, acao: "sev" })).join("")}</div>` : D.erro ? "" : `<div class="sinais">${osso(66, 3)}</div>`) + (D.P ? comPartilha(leitura(D)) : leitura(D));
};
function regua(K) { // o texto não depende da hora escolhida: assim a seção não é refeita enquanto a pessoa arrasta
  if (!D.P) return "";
  return `<div class="regua-topo"><h2>Próximos 3 dias</h2><button type="button" data-acao="agora" data-f="agora" class="b-agora" hidden>Voltar para agora</button></div>
<div class="regua" id="regua-br" data-t0="${K.E.t0}"><div class="regua-tela"></div><input type="range" min="0" max="${72 / PASSO}" step="1" value="0" data-f="regua" aria-label="Ver a situação em outra hora" id="regua-in"></div>
<p class="fonte">Arraste para ver no mapa os avisos que já têm hora marcada. O INMET atualiza os avisos ao longo do dia.</p>`;
}
const ondeUf = (a, u) => {
  const es = A.estados(a, L.uf); if (u || !es.length) return "";
  const ate = 9, vis = es.slice(0, ate);
  return `<h3>${es.length === 1 ? "Estado atingido" : `${es.length} estados atingidos`}</h3><div class="fichas">${vis.map((e) => `<a class="ficha" href="${L.caminhoUf(e.uf)}">${L.SIGLA[e.uf]} <small>${num(e.n)}</small></a>`).join("")}${es.length > ate ? `<span class="ficha leve">e mais ${es.length - ate}</span>` : ""}</div>`;
};
const guiasDoAviso = (a) => { const g = GUIAS(a.risco)[0]; return `<div class="botoes"><button type="button" class="bot sec" data-acao="so-aviso" data-v="${esc(a.partes.map((p) => p.id).join(","))}">Mostrar só este no mapa</button><a class="bot sec" href="${linkGuia(g)}">O que fazer</a></div>`; };
const itens = (K, l, prev) => l.map((a) => aviso(a, { fuso: K.fuso, agora: K.agora, prev, onde: municipios(a.n), dentro: ondeUf(a, K.u) + guiasDoAviso(a) })).join("");
function agora(K, so = null, titulo = "Em vigor agora") {
  if (!K.regiao) return D.erro ? "" : secao(titulo, osso(60, 3));
  const v = K.E.sev, l = A.agrupa(K.regiao.agora.filter((a) => (!v || a.sev === v) && (!so || so.has(a.risco))));
  if (!l.length) return so || velho() ? "" : secao(titulo, vazio(v ? `Nenhum aviso de ${A.GRAVIDADE[v].toLowerCase()} agora ${L.noEstado(K.u)}.` : `O INMET não tem aviso em vigor agora ${L.noEstado(K.u)}. Isso não impede uma chuva forte e isolada: fique de olho no céu.`));
  return secao(titulo, `<div class="lista avisos">${itens(K, l, false)}</div>`, `Fonte: ${fora("https://alertas2.inmet.gov.br/", "INMET")}. O aviso vale para o município inteiro.`);
}
function depois(K, so = null) {
  if (!K.regiao) return ""; const v = K.E.sev, l = A.agrupa(K.regiao.depois.filter((a) => (!v || a.sev === v) && (!so || so.has(a.risco)))); if (!l.length) return "";
  const dias = new Map(); for (const a of l) { const d = Q.diaDe(a.ini, K.fuso); (dias.get(d) || dias.set(d, []).get(d)).push(a); }
  return `<h2>Previstos</h2>${[...dias.values()].map((g) => `<h3>${capitaliza(Q.dia(g[0].ini, K.fuso, K.agora))}</h3><div class="lista avisos">${itens(K, g, true)}</div>`).join("")}`;
}
export function situacaoDe(i, P = D.P, t = Date.now()) { // linha curta de um município: o pior aviso de agora ou o próximo
  if (!P) return { sev: 0, risco: "", texto: "Carregando" };
  const x = A.doMunicipio(P, i, t), f = L.fuso(i), a = x.agora[0], p = x.depois[0];
  const rio = P === D.P && Date.now() - t > -Q.HORA && Rios.foraEm(i)[0], w = rio && `${esc(rio.e.rio)} ${Rios.estado(rio.e)}`; // rio fora do normal também conta, com ou sem aviso do INMET
  if (rio && (!a || Rios.COR[rio.e.sit] > a.sev)) return { sev: Rios.COR[rio.e.sit], risco: "enchente", texto: w + (a ? `. ${frase(a.t)}, ${Q.ate(a.fim, f, t)}` : "") };
  if (a) return { sev: a.sev, risco: a.risco, texto: `${frase(a.t)}, ${Q.ate(a.fim, f, t)}${rio ? ". " + w : ""}` };
  if (p) return { sev: p.sev, risco: p.risco, prev: true, texto: `${frase(p.t)}: ${Q.janela(p.ini, p.fim, f, t)}` };
  return { sev: 0, risco: "", texto: P === D.P && velho() ? "Sem leitura recente" : "Sem aviso em vigor" };
}
function meus() {
  const l = meusLugares().filter((x) => L.posicao(x.c) >= 0); if (!l.length) return "";
  return secao("Meus lugares", `<ul class="lista">${l.map((x) => { const s = situacaoDe(L.posicao(x.c)); return `<li>${linhaLugar({ href: hrefLugar(x), titulo: nomeLugar(x), ...s })}</li>`; }).join("")}</ul>`);
}
function outros(K) { // o que mais está acontecendo, com atalho para a camada
  const l = [], q = K.u ? L.caminhoUf(K.u) : "/", vai = (c) => `${q}?mapa=${c}`;
  if (D.rios && Rios.vale()) { const f = riosFora(K), p = f[0]; if (f.length || !K.u) l.push([vai("enchentes"), "enchente", f.length ? Rios.COR[p.sit] : 0, f.length ? vezes(f.length, "rio fora do normal", "rios fora do normal") : "Nenhum rio medido fora do normal", p ? `${esc(p.nome)}: ${esc(p.rio)} ${Rios.estado(p)}` : "Estações do Serviço Geológico do Brasil"]); }
  if (D.estado) { const s = Fogo.soma(D.estado.f, K.dentro), m = Fogo.maiores(D.estado.f, 1, K.dentro)[0]; if (s.n) l.push([vai("fogo"), "fogo", 0, `${vezes(s.n, "foco de calor", "focos de calor")} em 24 horas`, m ? `Mais em ${esc(K.u ? L.nome(m.i) : L.nomeCompleto(m.i))}: ${num(m.n)}` : ""]); }
  if (D.tremores) { const t = (K.u ? Tremores.naUf(K.u) : Tremores.todos())[0]; if (t) l.push([vai("tremores"), "tremor", 0, `Tremor de magnitude ${Tremores.magnitude(t)}`, `${esc(L.nomeCompleto(t.i))}, ${Q.ha(t.t)}`]); }
  if (!l.length) return "";
  return secao("Outros riscos", `<ul class="lista">${l.map(([href, r, sev, t, s]) => `<li><a class="linha" href="${href}">${sev ? losango(r, sev) : `<span class="losango prev s0" aria-hidden="true">${ico(r)}</span>`}<span><b>${t}</b><small>${s}</small></span>${ico("segue", "vai")}</a></li>`).join("")}</ul>`);
}
function cidades(K) { // no estado: as maiores cidades e, se pedir, todas
  if (!K.u || !D.P) return ""; const t = K.agora, l = [...K.lista], todas = K.E.todas, h = L.dados().h, sev = A.gravidades(D.P, t);
  l.sort((a, b) => (todas ? sev[b] - sev[a] || L.nome(a).localeCompare(L.nome(b), "pt-BR") : h[b] - h[a]));
  const vis = todas ? l : l.slice(0, 6);
  return secao(todas ? `Os ${num(l.length)} municípios` : "Maiores cidades", `<ul class="lista">${vis.map((i) => `<li>${linhaLugar({ href: L.caminho(i), titulo: L.nome(i), ...situacaoDe(i, D.P, t) })}</li>`).join("")}</ul>${!todas && l.length > 6 ? `<div class="botoes"><button type="button" class="bot sec" data-acao="todas">Ver os ${num(l.length)} municípios</button></div>` : ""}`);
}
export const fones = (u) => secao("Telefones de emergência", `<div class="fones">${T.ORDEM_FONES.map(fone).join("")}</div>`, u ? `Site da defesa civil ${L.noEstado(u).replace(/^(no|na|em) /, (_, p) => ({ no: "do ", na: "da ", em: "de " })[p])}: ${fora(T.ESTADUAL[L.SIGLA[u]], T.ESTADUAL[L.SIGLA[u]].replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}` : "Ligação gratuita de qualquer telefone.");
export const celular = () => secao("Avisos no seu celular", `<p>Mande o seu CEP por SMS para <b>${T.SMS}</b>. É de graça e quem avisa é a Defesa Civil da sua região.</p><div class="botoes"><a class="bot" href="${T.smsCep()}">${ico("sms")}Escrever o SMS</a><a class="bot sec" href="${T.WHATS.url}" target="_blank" rel="noopener">Pelo WhatsApp</a></div><p class="peq leve" style="margin-top:14px">Quando o risco é extremo, a Defesa Civil Alerta toca uma sirene nos celulares 4G e 5G da área, mesmo no silencioso e sem cadastro.</p>`, `${fora(T.FONTE_SMS, "Como funciona o SMS")} e ${fora(T.FONTE_DCA, "a Defesa Civil Alerta")}`);
export const guias = (l = ORDEM, titulo = "O que fazer") => secao(titulo, `<div class="guias">${l.map((r) => `<a href="${linkGuia(r)}">${ico(r)}${GUIA[r].nome}</a>`).join("")}</div>`);
export function noticias(K, tema = "todos") {
  if (!D.noticias) return ""; const { principal } = N.escolhe(D.noticias, { u: K.u, tema }), q = K.E.maisNoticias ? 24 : 5; if (!principal.length) return "";
  return secao("Notícias", principal.slice(0, q).map(noticia).join("") + (principal.length > q ? `<div class="botoes"><button type="button" class="bot sec" data-acao="mais-noticias">Mais notícias</button></div>` : ""));
}
export const noticia = (n) => `<a class="not" href="${esc(n.u)}" target="_blank" rel="noopener"><b>${esc(n.t)}</b><small>${esc(n.f || "")}, ${Q.ha(n.d)}${n.n > 1 ? ` e mais ${vezes(n.n - 1, "veículo", "veículos")}` : ""}${n.vizinha != null ? `. ${esc(L.nome(n.vizinha))} fica a ${num(n.km)} km` : ""}</small></a>`;
export const rodape = () => `<div class="rodape"><p>Avisos do INMET, focos do INPE, rios e áreas de risco do Serviço Geológico do Brasil, tremores da USP, mapas e população do IBGE e previsão do instituto norueguês MET Norway. O AlertaBR não é um serviço oficial: em emergência, siga a Defesa Civil.</p><nav aria-label="Sobre o site"><a href="/sobre">Sobre e fontes</a><a href="/privacidade">Privacidade</a><a href="https://github.com/carlosmirandd/alertabr" target="_blank" rel="noopener">Código aberto</a><button type="button" data-acao="tema">Trocar o tema</button><button type="button" data-acao="instala" class="so-instala">Instalar no aparelho</button></nav></div>`;

// ---------- enchentes ----------
const DAGUA = new Set(["chuva", "acumulado", "tempestade", "enchente", "deslizamento", "granizo", "raio"]);
const escada = (nome, rotulos, titulo) => `<div class="escada" role="img" aria-label="${titulo}: ${rotulos.join(", ")}">${rotulos.map((r, k) => `<span style="--c:var(--${nome}${k + 1})">${r}</span>`).join("")}</div>`;
export const linhaRio = (e, href) => `<a class="linha" href="${href}">${losango("enchente", Rios.COR[e.sit])}<span><b>${esc(e.nome)}</b><small>${esc(e.rio)} ${Rios.estado(e)}</small>${e.nivel != null ? `<small>${Rios.metros(e.nivel)}${e.t ? ", leitura " + (Q.diaDe(e.t) === Q.diaDe(Date.now()) ? "das " + Q.hora(e.t) : "de " + Q.dia(e.t)) : ""}</small>` : ""}</span>${ico("segue", "vai")}</a>`;
function sinaisRios(K) {
  if (!D.rios) return osso(66); const f = riosFora(K), n = [0, 0, 0, 0]; f.forEach((e) => n[Rios.COR[e.sit]]++); if (!Rios.vale()) return `<p class="estado velho">A última leitura dos rios é de ${Q.dia(Rios.quandoGerado())}, às ${Q.hora(Rios.quandoGerado())}. Veja a situação de agora no ${fora("https://sace.sgb.gov.br/", "SACE")}.</p>${legendaRisco(K)}`;
  return `<div class="sinais" role="group" aria-label="Rios por situação">${[[3, "Inundação"], [2, "Alerta"], [1, "Atenção"]].map(([s, t]) => `<div class="sinal s${s}${n[s] ? "" : " zero"}"><b>${num(n[s])}</b><span>${t}</span></div>`).join("")}</div>${comPartilha(Rios.quandoGerado() ? `<p class="estado">Rios lidos às ${Q.hora(Rios.quandoGerado())}</p>` : "")}${legendaRisco(K)}`;
}
const legendaRisco = (K) => (D.risco && Risco.doEstado(K.u).municipios ? `<h3>Áreas de risco já mapeadas, por município</h3>${escada("r", ["1 a 3", "4 a 9", "10 a 24", "25 a 59", "60 ou mais"], "Áreas de risco por município")}<p class="fonte">O azul do mapa mostra onde o risco é conhecido, não onde há água agora.</p>` : "");
function foraDoNormal(K) {
  if (!D.rios || !Rios.vale()) return ""; const f = riosFora(K);
  if (!f.length) return secao("Rios fora do normal", vazio(`Nenhuma das estações acompanhadas ${L.noEstado(K.u)} passou da cota de atenção. Córregos e rios pequenos não são medidos.`));
  return secao("Rios fora do normal", `<ul class="lista">${f.map((e) => `<li>${linhaRio(e, L.caminho(e.mun[0]) + "?mapa=enchentes")}</li>`).join("")}</ul>`, `Fonte: ${fora("https://sace.sgb.gov.br/", "SACE, Serviço Geológico do Brasil")}. Atenção é possibilidade moderada de inundação, alerta é possibilidade elevada.`);
}
function mapeadas(K) {
  if (!D.risco) return ""; const s = Risco.doEstado(K.u), v = Risco.setoresPorMun(), top = Object.entries(v).filter(([i]) => !K.u || L.uf(+i) === K.u).sort((a, b) => b[1][1] - a[1][1]).slice(0, 5);
  const intro = s.municipios ? `<p>O Serviço Geológico do Brasil foi a campo em ${municipios(s.municipios)} ${K.u ? L.noEstado(K.u) : "do país"} e marcou ${vezes(s.setores, "área", "áreas")} de risco alto ou muito alto de enchente e deslizamento, onde vivem ${gente(s.pessoas)}.</p>` : `<p>O Serviço Geológico do Brasil não tem área mapeada ${L.noEstado(K.u)}. Isso não quer dizer que não haja risco.</p>`;
  return secao("Onde o risco já foi mapeado", intro + (s.municipios ? `<h3>Mais gente em área de risco</h3><ul class="lista">${top.map(([i, x]) => `<li><a class="linha" href="${L.caminho(+i)}?mapa=enchentes"><span class="losango prev s0" aria-hidden="true">${ico("enchente")}</span><span><b>${esc(K.u ? L.nome(+i) : L.nomeCompleto(+i))}</b><small>${gente(x[1])} em ${vezes(x[0], "área", "áreas")}</small></span>${ico("segue", "vai")}</a></li>`).join("")}</ul>` : "") + (s.federal ? `<p class="peq" style="margin-top:12px">${municipios(s.federal)} ${K.u ? L.noEstado(K.u) : ""} ${s.federal === 1 ? "está" : "estão"} na lista federal dos mais suscetíveis a deslizamentos, enxurradas e inundações.</p>` : ""), `Fontes: Serviço Geológico do Brasil (SGB/CPRM) e ${fora("https://www.gov.br/casacivil/pt-br/assuntos/cadastro-de-municipios-suscetiveis-a-eventos-de-enxurradas-e-inundacoes/documentos", "Casa Civil, Nota Técnica 2/2025")}. É um cadastro de lugares, não um aviso de agora. Município sem área mapeada também pode ter risco.`);
}
export const faixaSetores = (n) => (n <= 0 ? 0 : n < 4 ? 1 : n < 10 ? 2 : n < 25 ? 3 : n < 60 ? 4 : 5);

// ---------- fogo ----------
function legendaFogo(K) { const r = D.estado && D.estado.resumo; return `<div class="rampa" role="img" aria-label="Escala de cores do mapa: quanto mais escura a mancha, mais focos juntos."><i style="background-image:linear-gradient(to right, ${degradeCalor()})"></i><span>Um foco</span><span>Muitos focos juntos</span></div><p>Cada foco é um ponto quente que o satélite viu. Aproxime o mapa para ver um por um.</p>${comPartilha(leitura(D))}${!K.u && r && r.focosRef != null ? `<p class="peq" style="margin-top:10px">O mesmo fogo é visto por vários satélites no dia. Só no satélite de referência do INPE foram ${num(r.focosRef)}: é com esse número que se compara um dia com outro.</p>` : ""}`; }
function ondeQueima(K) {
  if (!D.estado) return osso(60, 4); const l = Fogo.maiores(D.estado.f, K.E.todas ? 30 : 8, K.dentro), max = l.length ? l[0].n : 1;
  if (!l.length) return secao("Onde queima mais", vazio(`Nenhum foco de calor detectado ${L.noEstado(K.u)} nas últimas 24 horas.`));
  return secao("Onde queima mais", `<ul class="lista">${l.map(({ i, n }) => `<li><a class="linha" href="${L.caminho(i)}?mapa=fogo" style="grid-template-columns:1fr auto"><span><b>${esc(K.u ? L.nome(i) : L.nomeCompleto(i))}</b><span class="barra" style="--cor:var(--f3);display:block;width:${Math.max(2, (n / max) * 100).toFixed(1)}%"></span></span><span class="num">${num(n)}</span></a></li>`).join("")}</ul>`, `Fonte: ${fora("https://terrabrasilis.dpi.inpe.br/queimadas/portal/", "INPE, Programa Queimadas")}. Foco é um ponto quente visto do espaço: pode ser incêndio, queima autorizada ou uma indústria. Viu fogo no mato? Ligue 193.`);
}
// ---------- tremores ----------
export const linhaTremor = (x, km = null) => `<li><div class="linha"><span class="bola" style="--d:${Math.max(10, 8 + x.mag * 6).toFixed(0)}px" aria-hidden="true"></span><span><b>Magnitude ${Tremores.magnitude(x)}</b><small>${esc(L.nomeCompleto(x.i))}${km != null ? `, a ${num(km)} km daqui` : ""}</small><small>${capitaliza(Q.dia(x.t))}, às ${Q.hora(x.t)}. ${capitaliza(Tremores.sentido(x.mag))}</small></span></div></li>`;
function tremores(K) {
  if (!D.tremores) return D.erro ? "" : osso(60, 4); const l = K.u ? Tremores.naUf(K.u) : Tremores.todos();
  if (!l.length) return vazio(`Nenhum tremor registrado ${L.noEstado(K.u)} nos últimos 90 dias.`);
  return `<h2>Do mais novo ao mais antigo</h2><ul class="lista">${l.slice(0, K.E.todas ? 200 : 12).map((x) => linhaTremor(x)).join("")}</ul>${comPartilha("")}<p class="fonte">Fonte: ${fora("https://sismo.iag.usp.br/", "Centro de Sismologia da USP, Rede Sismográfica Brasileira")}. Horário de Brasília. A maioria dos tremores no Brasil é fraca e não é sentida.</p>`;
}
// ---------- nuvens ----------
export const nuvens = () => `<div class="ctl-nuvens"></div><p>Quanto mais branca, mais alta é a nuvem. O roxo marca os topos abaixo de 50 graus negativos: é ali que costuma haver temporal.</p><p class="fonte">Imagem infravermelha do ${fora("https://nasa-gibs.github.io/gibs-api-docs/", "NASA GIBS")}, com atraso de cerca de meia hora. Mostra nuvem, não chuva medida no chão.</p>`;

export function corpo(K) { // -> [[chave, html, classe], ...]
  const c = K.E.camada, base = [["fones", fones(K.u)], ["celular", celular()]], fim = [["rodape", rodape()]];
  if (c === "enchentes") return [["sinais", sinaisRios(K)], ["fora", foraDoNormal(K)], ["chuva", agora(K, DAGUA, "Avisos de chuva agora")], ["chuva2", depois(K, DAGUA)], ["mapeadas", mapeadas(K)], ["guia", guias(["enchente", "deslizamento", "barragem", "tempestade"])], ...base, ["noticias", noticias(K, "chuva")], ...fim];
  if (c === "fogo") return [["sinais", legendaFogo(K)], ["onde", ondeQueima(K)], ["seco", agora(K, new Set(["seco", "calor", "fogo", "fumaca"]), "Avisos de calor e ar seco")], ["guia", guias(["fogo", "fumaca", "seco", "calor"])], ...base, ["noticias", noticias(K, "fogo")], ...fim];
  if (c === "nuvens") return [["sinais", nuvens()], ["chuva", agora(K, DAGUA, "Avisos de chuva agora")], ["chuva2", depois(K, DAGUA)], ["guia", guias(["tempestade", "raio", "enchente", "granizo"])], ...base, ...fim];
  if (c === "tremores") return [["sinais", tremores(K)], ["guia", guias(["tremor", "barragem"])], ...base, ["noticias", noticias(K, "outros")], ...fim];
  return [["sinais", sinais(K)], ["regua", regua(K)], ["meus", K.u ? "" : meus()], ["agora", agora(K)], ["depois", depois(K)], ["outros", outros(K)], ["cidades", cidades(K)], ...base, ["guia", guias()], ["noticias", noticias(K)], ...fim];
}
// A régua é desenhada depois, com a largura de verdade do painel
export function desenhaRegua(el, K) {
  const r = el.querySelector("#regua-br"); if (!r || !D.P) return; const tela = r.firstElementChild, w = tela.clientWidth, t0 = +r.dataset.t0; if (!w) return;
  const chave = [w, t0, K.u, D.estado.gerado, K.fuso].join(); if (tela.dataset.k !== chave) { tela.dataset.k = chave; tela.innerHTML = Regua.brasil(A.serie(D.P, t0, 72, PASSO, K.dentro), { t0, w, h: 96, fuso: K.fuso, passo: PASSO }); }
  const campo = r.querySelector("input"), v = K.E.t ? Math.round((K.E.t - t0) / (PASSO * Q.HORA)) : 0; if (+campo.value !== v) campo.value = v;
  marcaRegua(r, K.fuso);
}
export function marcaRegua(r, fuso = -3) { // só move a marca: não redesenha as barras enquanto a pessoa arrasta
  const campo = r.querySelector("input"), v = +campo.value, svg = r.querySelector("svg"); if (!svg) return; const n = 72 / PASSO + 1, w = svg.viewBox.baseVal.width;
  svg.querySelector(".ponteiro").style.setProperty("--x", ((v + 0.5) * w) / n + "px"); svg.classList.toggle("mexida", v > 0); svg.querySelectorAll(".col").forEach((c, k) => c.classList.toggle("on", k === v));
  campo.setAttribute("aria-valuetext", v ? `${Q.dia(horaDaRegua(r), fuso)}, às ${Q.hora(horaDaRegua(r), fuso)}` : "agora"); const b = r.parentElement.querySelector(".b-agora"); if (b) b.hidden = !v;
}
export const horaDaRegua = (r) => { const v = +r.querySelector("input").value; return v ? +r.dataset.t0 + v * PASSO * Q.HORA : 0; };
