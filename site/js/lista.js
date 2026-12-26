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
import { num, gente, vezes, municipios, frase, fora, secao, vazio, osso, sinal, aviso, itens, fone, linkGuia, linhaLugar, nomeLugar, hrefLugar, leitura, comPartilha } from "./pecas.js";

const PASSO = 3, DIAS = 5; // horas por coluna da régua; quantos dias a previsão mostra, no máximo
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
  return (K.conta ? `<div class="sinais${v ? " filtrando" : ""}" role="group" aria-label="Filtrar o mapa pela gravidade" data-espia>${[3, 2, 1].map((s) => sinal({ sev: s, n: n[s], texto: A.GRAVIDADE[s], ligado: v === s, acao: "sev" })).join("")}</div>` : D.erro ? "" : `<div class="sinais">${osso(66, 3)}</div>`) + (D.P ? comPartilha(leitura(D)) : leitura(D));
};
const alcance = (K) => { const fim = Math.max(0, ...[...K.regiao.agora, ...K.regiao.depois].map((a) => a.fim).filter(Number.isFinite)); return Math.min(DIAS * 24, Math.max(72, Math.ceil((fim - K.E.t0) / Q.DIA) * 24)); }; // horas: até o último aviso já marcado
function regua(K) { // o texto não depende da hora escolhida: assim a seção não é refeita enquanto a pessoa arrasta
  if (!K.regiao) return D.erro ? leitura(D) : osso(130); const h = alcance(K);
  return `<div class="regua-topo"><h2>Próximos dias</h2><button type="button" data-acao="agora" data-f="agora" class="b-agora" hidden>Voltar para agora</button></div>
<div class="regua" id="regua-br" data-t0="${K.E.t0}" data-horas="${h}"><div class="regua-tela"></div><input type="range" min="0" max="${h / PASSO}" step="1" value="0" data-f="regua" aria-label="Ver a situação em outra hora" id="regua-in"></div>
<p class="fonte">Arraste e veja no mapa os municípios sob aviso em cada hora.</p>`;
}
const ondeUf = (a, u) => {
  const es = A.estados(a, L.uf); if (u || !es.length) return "";
  const ate = 9, vis = es.slice(0, ate);
  return `<h3>${es.length === 1 ? "Estado atingido" : `${es.length} estados atingidos`}</h3><div class="fichas">${vis.map((e) => `<a class="ficha" href="${L.caminhoUf(e.uf)}">${L.SIGLA[e.uf]} <small>${num(e.n)}</small></a>`).join("")}${es.length > ate ? `<span class="ficha leve">e mais ${es.length - ate}</span>` : ""}</div>`;
};
const guiasDoAviso = (a) => { const g = GUIAS(a.risco)[0]; return `<div class="botoes"><button type="button" class="bot sec" data-acao="so-aviso" data-v="${esc(a.partes.map((p) => p.id).join(","))}">Mostrar só este no mapa</button><a class="bot sec" href="${linkGuia(g)}">O que fazer</a></div>`; };
const linhas = (K, l) => `<div class="lista avisos">${l.map((a) => aviso(a, { fuso: K.fuso, agora: K.agora, n: a.n, dentro: ondeUf(a, K.u) + guiasDoAviso(a) })).join("")}</div>`;
const doFiltro = (K, l, so) => l.filter((a) => (!K.E.sev || a.sev === K.E.sev) && (!so || so.has(a.risco)));
function agora(K, so = null, titulo = "Em vigor agora") {
  if (!K.regiao) return D.erro ? "" : secao(titulo, osso(44, 4));
  const v = K.E.sev, l = A.agrupa(doFiltro(K, K.regiao.agora, so));
  if (!l.length) return so || velho() ? "" : secao(titulo, vazio(v ? `Nenhum aviso de ${A.GRAVIDADE[v].toLowerCase()} agora ${L.noEstado(K.u)}.` : `O INMET não tem aviso em vigor agora ${L.noEstado(K.u)}. Isso não impede uma chuva forte e isolada: fique de olho no céu.`));
  return `<h2 class="com-conta">${titulo}<small aria-hidden="true">municípios</small></h2>${linhas(K, l)}<p class="fonte">Fonte: ${fora("https://alertas2.inmet.gov.br/", "INMET")}. O aviso vale para o município inteiro.</p>`;
}
// O quadro dos próximos dias: tipo de aviso nas linhas, dias nas colunas. Tocar num número mostra aquele dia no mapa e abre o texto do aviso embaixo
export const daCelula = (K, chave, so = DA_CAMADA[K.E.camada]) => { const [t, d] = chave.split("|"); return { t, d: +d, ...A.doCruzamento(doFiltro(K, [...K.regiao.agora, ...K.regiao.depois], so), t, +d, { fuso: K.fuso, agora: K.agora }) }; };
function agenda(K, so = null, titulo = "") {
  if (!K.regiao) return D.erro ? "" : osso(40, 4); const f = K.fuso, sel = K.E.cel, q = A.quadro(doFiltro(K, [...K.regiao.agora, ...K.regiao.depois], so), { dentro: K.dentro, fuso: f, agora: K.agora, max: DIAS });
  if (!q.linhas.length) return velho() ? "" : (titulo ? `<h2>${titulo}</h2>` : "") + vazio(`O INMET não tem aviso ${so ? "de chuva " : K.E.sev ? `de ${A.GRAVIDADE[K.E.sev].toLowerCase()} ` : ""}marcado para os próximos dias ${L.noEstado(K.u)}. Os avisos mudam ao longo do dia.`);
  const topo = q.dias.map((d, k) => { const t = Q.doDia(d, f); return `<th scope="col"><span aria-hidden="true">${k ? capitaliza(Q.diaCurto(t, f)) : "Hoje"}<b>${Q.noFuso(t, f).getUTCDate()}</b></span><span class="so-leitor">${Q.dia(t, f, K.agora)}</span></th>`; }).join("");
  const corpo = q.linhas.map((o, n) => `<tr><th scope="row"><span>${ico(o.risco)}${esc(frase(o.t))}</span></th>${q.dias.map((d) => { const c = o.dias[d], v = `${o.t}|${d}`; return c ? `<td><button type="button" class="cel s${c.sev}" data-acao="dia" data-v="${esc(v)}" data-f="cel${n}-${d}" aria-pressed="${sel === v}">${num(c.n)}<span class="so-leitor"> ${c.n === 1 ? "município" : "municípios"}, ${A.GRAVIDADE[c.sev].toLowerCase()}</span></button></td>` : `<td><span class="so-leitor">sem aviso</span></td>`; }).join("")}</tr>`).join("");
  const c = sel ? daCelula(K, sel, so) : null;
  return `${titulo ? `<h2>${titulo}</h2>` : ""}<table class="agenda"><caption class="so-leitor">Municípios sob aviso, por tipo e por dia</caption><thead><tr><td></td>${topo}</tr></thead><tbody>${corpo}</tbody></table>
<p class="legenda">${[1, 2, 3].map((s) => `<span class="s${s}"><i></i>${A.GRAVIDADE[s]}</span>`).join("")}</p>${c && c.lista.length ? `<div class="do-dia"><h3>${esc(frase(c.t))}, ${Q.dia(Q.doDia(c.d, f), f, K.agora)}</h3>${linhas(K, A.agrupa(c.lista))}</div>` : ""}<p class="fonte">O número é de municípios sob aviso no dia, e a cor é a do aviso mais grave. Toque nele para ${K.E.camada === "avisos" ? "ver o dia no mapa e ler o aviso" : "ler o aviso"}. Fonte: ${fora("https://alertas2.inmet.gov.br/", "INMET")}.</p>`;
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
  if (D.rios && Rios.vale()) { const f = riosFora(K); if (f.length || !K.u) l.push({ href: vai("enchentes"), icone: "enchente", sev: f.length ? Rios.COR[f[0].sit] : 0, nome: "Rios fora do normal", valor: f.length ? num(f.length) : "nenhum" }); }
  if (D.estado) { const s = Fogo.soma(D.estado.f, K.dentro); if (s.n) l.push({ href: vai("fogo"), icone: "fogo", nome: "Focos de calor", valor: `${num(s.n)} em 24 h` }); }
  if (D.tremores) { const t = (K.u ? Tremores.naUf(K.u) : Tremores.todos())[0]; if (t) l.push({ href: vai("tremores"), icone: "tremor", nome: "Último tremor", valor: `${Tremores.magnitude(t)}, ${Q.ha(t.t)}` }); }
  return l.length ? secao("Outros riscos", itens(l)) : "";
}
function cidades(K) { // no estado: as maiores cidades e, se pedir, todas
  if (!K.u || !D.P) return ""; const t = K.agora, l = [...K.lista], todas = K.E.todas, h = L.dados().h, sev = A.gravidades(D.P, t);
  l.sort((a, b) => (todas ? sev[b] - sev[a] || L.nome(a).localeCompare(L.nome(b), "pt-BR") : h[b] - h[a]));
  const vis = todas ? l : l.slice(0, 8);
  return secao(todas ? `Os ${num(l.length)} municípios` : "Maiores cidades", `<ul class="lista">${vis.map((i) => `<li>${linhaLugar({ href: L.caminho(i), titulo: L.nome(i), ...situacaoDe(i, D.P, t) })}</li>`).join("")}</ul>${!todas && l.length > 8 ? `<div class="botoes"><button type="button" class="bot sec" data-acao="todas">Ver os ${num(l.length)} municípios</button></div>` : ""}`);
}
export const fones = (u) => secao("Telefones de emergência", `<div class="fones">${T.ORDEM_FONES.map(fone).join("")}</div>`, u ? `Site da defesa civil ${L.noEstado(u).replace(/^(no|na|em) /, (_, p) => ({ no: "do ", na: "da ", em: "de " })[p])}: ${fora(T.ESTADUAL[L.SIGLA[u]], T.ESTADUAL[L.SIGLA[u]].replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}` : "Ligação gratuita de qualquer telefone.");
export const fonesCurtos = () => `<h2 class="so-leitor">Em emergência, ligue</h2><div class="fones">${T.ORDEM_FONES.slice(0, 3).map(fone).join("")}</div>`;
export const celular = () => secao("Avisos no seu celular", `<p>Mande o seu CEP por SMS para <b>${T.SMS}</b>. É de graça, e quem avisa é a Defesa Civil da sua região.</p><div class="botoes"><a class="bot" href="${T.smsCep()}">${ico("sms")}Escrever o SMS</a><a class="bot sec" href="${T.WHATS.url}" target="_blank" rel="noopener">Pelo WhatsApp</a></div>`, `No risco extremo, ${fora(T.FONTE_DCA, "a Defesa Civil Alerta")} toca uma sirene nos celulares 4G e 5G da área, mesmo no silencioso e sem cadastro. ${fora(T.FONTE_SMS, "Como funciona o SMS")}.`);
export const guias = (l = ORDEM, titulo = "O que fazer") => secao(titulo, `<div class="guias">${l.map((r) => `<a href="${linkGuia(r)}">${ico(r)}${GUIA[r].nome}</a>`).join("")}</div>`, l.length < ORDEM.length - 1 ? `<a href="/guia">Ver os ${ORDEM.length} guias</a>` : "");
export const fila = (l) => `<div class="nots">${l.map(noticia).join("")}</div>`;
export function noticias(K, tema = "todos") {
  if (!D.noticias) return secao("Notícias", osso(56, 5)); const { principal } = N.escolhe(D.noticias, { u: K.u, tema }), q = K.E.maisNoticias ? 24 : 6;
  if (!principal.length) return secao("Notícias", vazio(`Nenhuma notícia sobre ${{ chuva: "chuva e enchente", fogo: "fogo", outros: "tremores" }[tema] || "tempo ou risco"} ${L.noEstado(K.u)} nos últimos dias.`));
  return secao("Notícias", fila(principal.slice(0, q)) + (principal.length > q ? `<div class="botoes"><button type="button" class="bot sec" data-acao="mais-noticias">Mais notícias</button></div>` : ""));
}
export const noticia = (n) => `<a class="not" href="${esc(n.u)}" target="_blank" rel="noopener"><b>${esc(n.t)}</b><small>${esc(n.f || "")}, ${Q.ha(n.d)}${n.n > 1 ? ` e mais ${vezes(n.n - 1, "veículo", "veículos")}` : ""}${n.vizinha != null ? `. ${esc(L.nome(n.vizinha))} fica a ${num(n.km)} km` : ""}</small></a>`;
export const deOnde = () => secao("De onde vêm os dados", `<p class="peq">Avisos do INMET, focos do INPE, rios e áreas de risco do Serviço Geológico do Brasil, tremores da USP, mapas e população do IBGE e previsão do instituto norueguês MET Norway. ${`<a href="/sobre">Ver as fontes</a>`}.</p>`);
export const rodape = () => `<div class="rodape"><p>O AlertaBR não é um serviço oficial: em emergência, siga a Defesa Civil.</p><nav aria-label="Sobre o site"><a href="/sobre">Sobre</a><a href="/privacidade">Privacidade</a><a href="https://github.com/carlosmirandd/alertabr" target="_blank" rel="noopener">Código aberto</a><button type="button" data-acao="tema">Trocar o tema</button><button type="button" data-acao="instala" class="so-instala">Instalar no aparelho</button></nav></div>`;

// ---------- enchentes ----------
const DAGUA = new Set(["chuva", "acumulado", "tempestade", "enchente", "deslizamento", "granizo", "raio"]), SECO = new Set(["seco", "calor", "fogo", "fumaca"]), DA_CAMADA = { avisos: null, enchentes: DAGUA, nuvens: DAGUA, fogo: SECO };
const escada = (nome, rotulos, titulo) => `<div class="escada" role="img" aria-label="${titulo}: ${rotulos.join(", ")}">${rotulos.map((r, k) => `<span style="--c:var(--${nome}${k + 1})">${r}</span>`).join("")}</div>`;
export const linhaRio = (e, href) => `<a class="linha" href="${href}">${losango("enchente", Rios.COR[e.sit])}<span><b>${esc(e.nome)}</b><small>${esc(e.rio)} ${Rios.estado(e)}${e.nivel != null ? `, ${Rios.metros(e.nivel)}${e.t ? (Q.diaDe(e.t) === Q.diaDe(Date.now()) ? " às " + Q.hora(e.t) : " em " + Q.dia(e.t)) : ""}` : ""}</small></span>${ico("segue", "vai")}</a>`;
function sinaisRios(K) {
  if (!D.rios) return osso(66); const f = riosFora(K), n = [0, 0, 0, 0]; f.forEach((e) => n[Rios.COR[e.sit]]++); if (!Rios.vale()) return `<p class="estado velho">A última leitura dos rios é de ${Q.dia(Rios.quandoGerado())}, às ${Q.hora(Rios.quandoGerado())}. Veja a situação de agora no ${fora("https://sace.sgb.gov.br/", "SACE")}.</p>${legendaRisco(K)}`;
  return `<div class="sinais" role="group" aria-label="Rios por situação" data-espia>${[[3, "Inundação"], [2, "Alerta"], [1, "Atenção"]].map(([s, t]) => `<div class="sinal s${s}${n[s] ? "" : " zero"}"><b>${num(n[s])}</b><span>${t}</span></div>`).join("")}</div>${comPartilha(Rios.quandoGerado() ? `<p class="estado">Rios lidos às ${Q.hora(Rios.quandoGerado())}</p>` : "")}${legendaRisco(K)}`;
}
const legendaRisco = (K) => (D.risco && Risco.doEstado(K.u).municipios ? `<div class="escada-dita">${escada("r", ["1 a 3", "4 a 9", "10 a 24", "25 a 59", "60 ou mais"], "Áreas de risco por município")}<p class="fonte">Em azul, quantas áreas de risco já foram mapeadas em cada município. Não é onde há água agora.</p></div>` : "");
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
function legendaFogo(K) { const r = D.estado && D.estado.resumo; return `<div class="rampa" role="img" aria-label="Escala de cores do mapa: quanto mais escura a mancha, mais focos juntos." data-espia><i style="background-image:linear-gradient(to right, ${degradeCalor()})"></i><span>Um foco</span><span>Muitos focos juntos</span></div><p>Cada foco é um ponto quente que o satélite viu. Aproxime o mapa para ver um por um.</p>${comPartilha(leitura(D))}${!K.u && r && r.focosRef != null ? `<p class="peq" style="margin-top:10px">O mesmo fogo é visto por vários satélites no dia. Só no satélite de referência do INPE foram ${num(r.focosRef)}: é com esse número que se compara um dia com outro.</p>` : ""}`; }
function ondeQueima(K) {
  if (!D.estado) return osso(60, 4); const l = Fogo.maiores(D.estado.f, K.E.todas ? 30 : 8, K.dentro), max = l.length ? l[0].n : 1;
  if (!l.length) return secao("Onde queima mais", vazio(`Nenhum foco de calor detectado ${L.noEstado(K.u)} nas últimas 24 horas.`));
  return secao("Onde queima mais", `<ul class="lista">${l.map(({ i, n }) => `<li><a class="linha" href="${L.caminho(i)}?mapa=fogo" style="grid-template-columns:1fr auto"><span><b>${esc(K.u ? L.nome(i) : L.nomeCompleto(i))}</b><span class="barra" style="--cor:var(--f3);display:block;width:${Math.max(2, (n / max) * 100).toFixed(1)}%"></span></span><span class="num">${num(n)}</span></a></li>`).join("")}</ul>`, `Fonte: ${fora("https://terrabrasilis.dpi.inpe.br/queimadas/portal/", "INPE, Programa Queimadas")}. Foco é um ponto quente visto do espaço: pode ser incêndio, queima autorizada ou uma indústria. Viu fogo no mato? Ligue 193.`);
}
// ---------- tremores ----------
export const linhaTremor = (x, km = null) => `<li><div class="linha"><span class="bola" style="--d:${Math.max(10, 8 + x.mag * 5).toFixed(0)}px" aria-hidden="true"></span><span><b>${esc(L.nomeCompleto(x.i))}</b><small>${km != null ? `A ${num(km)} km daqui, ` : ""}${km != null ? Q.dia(x.t) : capitaliza(Q.dia(x.t))}, às ${Q.hora(x.t)}. ${capitaliza(Tremores.sentido(x.mag))}</small></span><span class="num">${Tremores.magnitude(x)}<span class="so-leitor"> de magnitude</span></span></div></li>`;
function tremores(K) {
  if (!D.tremores) return D.erro ? "" : osso(60, 4); const l = K.u ? Tremores.naUf(K.u) : Tremores.todos();
  if (!l.length) return vazio(`Nenhum tremor registrado ${L.noEstado(K.u)} nos últimos 90 dias.`);
  return `<h2 class="com-conta">Do mais novo ao mais antigo<small aria-hidden="true">magnitude</small></h2><ul class="lista">${l.slice(0, K.E.todas ? 200 : 12).map((x) => linhaTremor(x)).join("")}</ul>${comPartilha("")}<p class="fonte">Fonte: ${fora("https://sismo.iag.usp.br/", "Centro de Sismologia da USP, Rede Sismográfica Brasileira")}. Horário de Brasília. A maioria dos tremores no Brasil é fraca e não é sentida.</p>`;
}
// ---------- nuvens ----------
export const nuvens = () => `<div class="ctl-nuvens"></div><p>Quanto mais branca, mais alta é a nuvem. O roxo marca os topos abaixo de 50 graus negativos: é ali que costuma haver temporal.</p><p class="fonte">Imagem infravermelha do ${fora("https://nasa-gibs.github.io/gibs-api-docs/", "NASA GIBS")}, com atraso de cerca de meia hora. Mostra nuvem, não chuva medida no chão.</p>`;

// O painel em abas: { abas: [{ aba, nome, partes }], fim }. Cada parte é [chave, html]; em telas largas elas se dividem em duas colunas
export const lado = (duas, a, b, topo = null) => (duas ? [...(topo ? [{ coluna: topo, inteira: true }] : []), { coluna: a }, { coluna: b }] : [...(topo || []), ...a, ...b]);
export function corpo(K, duas = false) {
  const c = K.E.camada, aba = (k, nome, partes) => ({ aba: k, nome, partes }), dois = (a, b, topo) => lado(duas, a, b, topo), noticia = (tema) => aba("noticias", "Notícias", [["noticias", noticias(K, tema)]]);
  const ajuda = (l) => aba("ajuda", "Ajuda", dois([["fones", fones(K.u)], ["celular", celular()]], [["guia", guias(l)], ["deonde", deOnde()]])), monta = (...abas) => ({ abas, fim: [["rodape", rodape()]] }), liga = ["fones", fonesCurtos()];
  if (c === "enchentes") return monta(aba("agora", "Agora", dois([["fora", foraDoNormal(K)]], [["chuva", agora(K, DAGUA, "Avisos de chuva agora")], liga], [["sinais", sinaisRios(K)]])), aba("previsao", "Previsão", [["agenda", agenda(K, DAGUA, "Chuva nos próximos dias")]]), aba("areas", "Áreas", [["mapeadas", mapeadas(K)]]), noticia("chuva"), ajuda(["enchente", "deslizamento", "barragem", "tempestade"]));
  if (c === "fogo") return monta(aba("agora", "Agora", dois([["sinais", legendaFogo(K)], ["seco", agora(K, SECO, "Avisos de calor e ar seco")]], [["onde", ondeQueima(K)], liga])), aba("previsao", "Previsão", [["agenda", agenda(K, SECO, "Calor e ar seco nos próximos dias")]]), noticia("fogo"), ajuda(["fogo", "fumaca", "seco", "calor"]));
  if (c === "nuvens") return monta(aba("agora", "Agora", dois([["sinais", nuvens()]], [["chuva", agora(K, DAGUA, "Avisos de chuva agora")], liga])), aba("previsao", "Previsão", [["agenda", agenda(K, DAGUA, "Chuva nos próximos dias")]]), noticia("chuva"), ajuda(["tempestade", "raio", "enchente", "granizo"]));
  if (c === "tremores") return monta(aba("agora", "Agora", [["sinais", tremores(K)], liga]), noticia("outros"), ajuda(["tremor", "barragem"]));
  return monta(aba("agora", "Agora", dois([["meus", K.u ? "" : meus()], ["agora", agora(K)]], [["outros", outros(K)], liga], [["sinais", sinais(K)]])), aba("previsao", "Previsão", dois([["regua", regua(K)]], [["agenda", agenda(K)]])), ...(K.u ? [aba("cidades", "Cidades", [["cidades", cidades(K)]])] : []), noticia(), ajuda());
}
// A régua é desenhada depois, com a largura de verdade do painel
export function desenhaRegua(el, K) {
  const r = el.querySelector("#regua-br"); if (!r || !D.P || r.closest("[hidden]")) return; const tela = r.firstElementChild, w = tela.clientWidth, t0 = +r.dataset.t0, horas = +r.dataset.horas; if (!w) return;
  const chave = [w, t0, horas, K.u, D.estado.gerado, K.fuso].join(); if (tela.dataset.k !== chave) { tela.dataset.k = chave; tela.innerHTML = Regua.brasil(A.serie(D.P, t0, horas, PASSO, K.dentro), { t0, w, h: 74, fuso: K.fuso, passo: PASSO }); }
  const campo = r.querySelector("input"), v = K.E.t ? Math.round((K.E.t - t0) / (PASSO * Q.HORA)) : 0; if (+campo.value !== v) campo.value = v;
  marcaRegua(r, K.fuso, !!K.E.cel);
}
export function marcaRegua(r, fuso = -3, escolhido = false) { // só move a marca: não redesenha as barras enquanto a pessoa arrasta
  const campo = r.querySelector("input"), v = +campo.value, svg = r.querySelector("svg"); if (!svg) return; const n = +campo.max + 1, w = svg.viewBox.baseVal.width;
  svg.querySelector(".ponteiro").style.setProperty("--x", ((v + 0.5) * w) / n + "px"); svg.classList.toggle("mexida", v > 0); svg.querySelectorAll(".col").forEach((c, k) => c.classList.toggle("on", k === v));
  campo.setAttribute("aria-valuetext", v ? `${Q.dia(horaDaRegua(r), fuso)}, às ${Q.hora(horaDaRegua(r), fuso)}` : "agora"); const b = r.parentElement.querySelector(".b-agora"); if (b) b.hidden = !v && !escolhido;
}
export const horaDaRegua = (r) => { const v = +r.querySelector("input").value; return v ? +r.dataset.t0 + v * PASSO * Q.HORA : 0; };
