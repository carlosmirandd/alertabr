// Página de um município, bairro, distrito ou endereço: o que está valendo, o tempo, o risco conhecido e o que fazer.
import * as L from "./lugares.js";
import * as A from "./avisos.js";
import * as Q from "./quando.js";
import * as Rios from "./rios.js";
import * as Fogo from "./fogo.js";
import * as Tremores from "./tremores.js";
import * as Risco from "./risco.js";
import * as N from "./noticias.js";
import * as R from "./regua.js";
import * as Dados from "./dados.js";
import { TIPO } from "./busca.js";
import { GUIA, guiasDe } from "./guia-dados.js";
import { TEMPO } from "./icones.js";
import { sol } from "./sol.js";
import { esc, capitaliza } from "./texto.js";
import { ico, losango } from "./icones.js";
import { num, gente, vezes, frase, fora, secao, vazio, osso, placa, aviso, oficial, passos, linkGuia, leitura } from "./pecas.js";
import { fones, celular, guias, rodape, noticia, linhaTremor, linhaRio, nuvens } from "./lista.js";

const { D } = Dados;
// o que foi buscado para o lugar aberto
export const S = { chave: "", tempo: null, erroTempo: false, setores: null, lendoSetores: false, erroSetores: false, niveis: {}, extra: null, maisNoticias: false };
export const ponto = (E) => (E.lugar && E.lugar.lat != null ? [E.lugar.lon, E.lugar.lat] : L.sede(E.i)); // onde a previsão e as distâncias são medidas
const temPonto = (E) => !!(E.lugar && E.lugar.lat != null);
export const nomeDe = (E) => (E.lugar && E.lugar.nome ? E.lugar.nome : L.nome(E.i));

export function abre(E, mudou) { // busca o que é só deste lugar; cada parte aparece quando chega
  const [lon, lat] = ponto(E), chave = [E.i, lon, lat].join(); if (S.chave === chave) return; const f = L.fuso(E.i), ainda = () => S.chave === chave, pinta = () => ainda() && mudou();
  Object.assign(S, { chave, tempo: null, erroTempo: false, setores: null, lendoSetores: false, erroSetores: false, niveis: {}, extra: null, maisNoticias: false });
  Dados.tempo(lat, lon, f).then((j) => { if (ainda()) S.tempo = j; }, () => { if (ainda()) S.erroTempo = true; }).then(pinta);
  Dados.risco().then(() => { pinta(); if (ainda() && temPonto(E) && (Risco.doMunicipio(E.i) || {}).sgb) leSetores(E, mudou); }, () => {});
  Dados.rios().catch(() => Dados.estacoes()).then(() => { // sem o arquivo do coletor, ainda dá para perguntar o nível de cada estação
    pinta(); if (!ainda()) return;
    for (const { e } of estacoesDe(E)) if (e.nivel == null || Rios.velha(e)) Dados.nivelRio(e.k).then((r) => { if (!ainda() || r.nivel == null) return; e.nivel = r.nivel; e.t = r.t; if (r.sit != null) e.sit = r.sit; S.niveis[e.k] = true; pinta(); }, () => {});
  }, () => {});
  Dados.tremores().then(pinta, () => {}); Dados.focos().then(pinta, () => {});
  Dados.noticias().catch(() => {}).then(() => { pinta(); if (!ainda()) return; if (D.noticias && N.escolhe(D.noticias, { i: E.i }).principal.length >= 3) return;
    Dados.buscaNoticias(N.pergunta("todos", { i: E.i })).then((l) => { if (ainda()) S.extra = l; }, () => {}).then(pinta); });
}
export function leSetores(E, mudou) { // o desenho das áreas de risco, direto do Serviço Geológico do Brasil
  const chave = S.chave; if (S.setores || S.lendoSetores) return Promise.resolve(S.setores); S.lendoSetores = true; S.erroSetores = false; mudou();
  return Dados.setores(E.i).then((fc) => { if (S.chave === chave) S.setores = fc; return fc; }, () => { if (S.chave === chave) S.erroSetores = true; return null; }).then((fc) => { if (S.chave === chave) { S.lendoSetores = false; mudou(); } return fc; });
}
const estacoesDe = (E) => { const [lon, lat] = ponto(E), l = Rios.doMunicipio(E.i, 3); if (l.length) return temPonto(E) ? l.map((x) => ({ ...x, km: L.km([lon, lat], [x.e.lon, x.e.lat]) })).sort((a, b) => a.km - b.km) : l; return []; };

// ---------- cabeçalho ----------
export function cabeca(E) {
  const i = E.i, l = E.lugar, u = L.uf(i);
  const linha = l ? (l.t ? `${TIPO[l.t]} de ${L.nomeCompleto(i)}${l.hab ? `, ${num(l.hab)} moradores` : ""}` : l.onde || L.nomeCompleto(i)) : `${L.NOME_UF[u]}, ${num(L.hab(i))} moradores`;
  return `<div class="cabeca-linha"><a class="b-ico b-volta" href="/" data-acao="volta" aria-label="Voltar">${ico("volta")}</a><h1 id="t-lugar" tabindex="-1">${esc(nomeDe(E))}<small>${esc(linha)}</small></h1><button type="button" class="b-ico b-lupa" data-acao="busca" aria-label="Buscar um lugar">${ico("busca")}</button><button type="button" class="b-ico b-mapa" data-acao="ver-mapa" aria-label="Ver o mapa">${ico("mapa")}</button></div>`;
}

// ---------- situação ----------
const leituraRio = ({ e, km, propria }) => [e.nivel != null ? Rios.metros(e.nivel) + (e.t ? `, leitura ${Q.diaDe(e.t) === Q.diaDe(Date.now()) ? "das " + Q.hora(e.t) : "de " + Q.dia(e.t)}` : "") : "Sem leitura do nível agora", propria ? "" : `Medido em ${esc(e.nome)}, a ${num(km)} km`].filter(Boolean).join(". ");
const placaRio = (x, resto = "") => placa({ sev: Rios.COR[x.e.sit], risco: "enchente", titulo: `${x.e.rio} ${Rios.estado(x.e)}`, texto: leituraRio(x) + resto });
const linhaDoRio = (E, x) => `<a class="linha" href="${L.caminho(E.i)}${E.lugar && E.lugar.slug ? "/" + E.lugar.slug : ""}?mapa=enchentes">${losango("enchente", Rios.COR[x.e.sit])}<span><b>${esc(x.e.rio)} ${Rios.estado(x.e)}</b><small>${leituraRio(x)}</small></span>${ico("segue", "vai")}</a>`;
function situacao(K) { // o rio fora do normal vale tanto quanto o aviso do INMET: sem aviso, a placa é dele
  const { E, fuso, agora, rios } = K;
  if (!D.P) return D.erro ? (rios.length ? placaRio(rios[0]) : "") + placa({ classe: "semdado", risco: "info", titulo: "Sem os avisos agora", texto: "Não deu para ler os avisos do INMET. Tentando de novo." }) : osso(96);
  const { agora: em, depois } = K.av, a = em[0];
  if (!a && !rios.length && Dados.velho()) return placa({ classe: "semdado", risco: "info", titulo: "Sem leitura recente", texto: D.P.lido ? `O último dado do INMET que chegou aqui é de ${Q.dia(D.P.lido, fuso, agora)}, às ${Q.hora(D.P.lido, fuso)}.` : "O INMET não está respondendo agora." }) + `<div class="botoes">${fora("https://alertas2.inmet.gov.br/", "Ver no site do INMET", "bot sec")}</div>`;
  let h = a ? placa({ sev: a.sev, risco: a.risco, titulo: frase(a.t), texto: `${A.GRAVIDADE[a.sev]} ${Q.ate(a.fim, fuso, agora)}` })
    : rios.length ? placaRio(rios[0], ". O INMET não tem aviso para agora.") : placa({ classe: "nada", risco: "certo", titulo: "Sem aviso agora", texto: depois.length ? `Próximo: ${frase(depois[0].t).toLowerCase()}, ${Q.janela(depois[0].ini, depois[0].fim, fuso, agora)}` : "O INMET não tem aviso previsto para este município." });
  const mais = rios.slice(a ? 0 : 1).map((x) => linhaDoRio(E, x)).join("") + em.slice(1).map((x) => aviso(x, { fuso, agora })).join(""); if (mais) h += `<div class="lista avisos">${mais}</div>`;
  if (a && (a.r.length || a.i.length)) h += `<details class="ver-tabela" data-k="oficial"><summary>Ler o aviso do INMET</summary>${oficial(a)}</details>`;
  return h + leitura(D);
}
const acoes = (E) => { const tem = Dados.guardado(Dados.chaveDe(E.i, E.lugar)); return `<div class="botoes duplo"><button type="button" class="bot sec" data-acao="guarda" data-f="guarda" aria-pressed="${tem}">${ico(tem ? "estrelaCheia" : "estrela")}${tem ? "Guardado" : "Guardar"}</button><button type="button" class="bot sec" data-acao="partilha">${ico("partilha")}Compartilhar</button></div>`; };
const previstos = (K) => (K.av && K.av.depois.length ? secao("Previstos", `<div class="lista avisos">${K.av.depois.map((a) => aviso(a, { fuso: K.fuso, agora: K.agora, prev: true })).join("")}</div>`) : "");

// ---------- tempo ----------
const NOITE = { sol: "lua", solnuvem: "luanuvem" };
export function desenhoTempo(cod, noite = /_night$/.test(cod)) { // símbolo do MET Norway -> desenho
  const c = String(cod || "").replace(/_(day|night|polartwilight)$/, ""), r = /thunder/.test(c) ? "tempestade" : /heavy(rain|sleet|snow)/.test(c) ? "acumulado" : /rain|sleet|drizzle/.test(c) ? "chuva" : /snow/.test(c) ? "frio" : c === "fog" ? "nevoeiro" : c === "clearsky" ? "sol" : c === "fair" || c === "partlycloudy" ? "solnuvem" : "nuvem";
  return noite ? NOITE[r] || r : r;
}
const RUMO = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"], UV = (v) => (v < 2.5 ? "baixo" : v < 5.5 ? "moderado" : v < 7.5 ? "alto" : v < 10.5 ? "muito alto" : "extremo");
export function fraseChuva(h, fuso) { // a pergunta que todo mundo faz: vai chover?
  if (!h) return ""; const c = h.chuva.slice(0, 24), molha = (k) => c[k] >= 0.2, t = (k) => h.t0 + k * Q.HORA, as = (k) => { const x = Q.hora(t(k), fuso); return (x === "0h" ? "da meia-noite" : x === "1h" ? "da 1h" : "das " + x) + (Q.diaDe(t(k), fuso) !== Q.diaDe(h.t0, fuso) && k > 0 ? " de amanhã" : ""); };
  const p = c.findIndex((_, k) => molha(k)), total = c.reduce((a, b) => a + b, 0); if (p < 0) return "Sem chuva prevista para as próximas 24 horas.";
  let f = p; while (f < c.length && (molha(f) || molha(f + 1))) f++; let pico = p; for (let k = p; k < c.length; k++) if (c[k] > c[pico]) pico = k;
  const soma = total >= 1 ? ` Em 24 horas, ${R.milimetros(total)}.` : "";
  if (p === 0) return (f >= c.length ? "Chuva durante as próximas 24 horas." : `Chuva agora, com pausa por volta ${as(f)}.`) + soma;
  return `Chuva a partir ${as(p)}${c[pico] >= 4 && pico !== p ? `, mais forte por volta ${as(pico)}` : ""}.` + soma;
}
function tempo(K) {
  const { E, fuso } = K, j = S.tempo; if (S.erroTempo) return secao("Tempo agora", vazio(`A previsão não respondeu. <button type="button" class="bot liso" data-acao="tenta">Tentar de novo</button>`)); if (!j) return secao("Tempo agora", osso(52) + osso(120));
  const a = j.agora, h = j.horas, des = desenhoTempo(a.cod, a.noite), [lon, lat] = ponto(E), meio = Math.floor((K.agora + fuso * Q.HORA) / Q.DIA) * Q.DIA + Q.DIA / 2 - fuso * Q.HORA, s = sol(meio, lat, lon);
  const d0 = j.dias.find((d) => d.d === Q.isoDia(K.agora, fuso)), d1 = j.dias[j.dias.indexOf(d0) + 1], escuro = s && K.agora > s.poe - 2 * Q.HORA, dUv = escuro ? d1 : d0, seca = h ? Math.min(...h.umid.slice(0, 24)) : null;
  const sensacao = a.sens != null && Math.abs(a.sens - a.temp) >= 2 ? ` Sensação de ${a.sens}°.` : "";
  return secao("Tempo agora", `<div class="agora"><div class="grau">${ico(des)}${a.temp}°</div><p><b>${esc(a.txt)}.</b>${sensacao} ${fraseChuva(h, fuso)}</p></div>
<dl class="medidas"><div><dt>Vento</dt><dd>${a.vento} <small>km/h${a.dir != null && a.vento >= 4 ? ", de " + RUMO[Math.round(a.dir / 45) % 8] : ""}</small></dd></div><div><dt>Umidade</dt><dd>${a.umid}%${seca != null && seca < a.umid - 4 ? ` <small>cai a ${seca}%</small>` : ""}</dd></div>${dUv && dUv.uv != null ? `<div><dt>UV máximo ${escuro ? "amanhã" : "hoje"}</dt><dd>${Math.round(dUv.uv)} <small>${UV(dUv.uv)}</small></dd></div>` : ""}${s ? `<div><dt>Sol</dt><dd>${escuro ? Q.hora(sol(meio + Q.DIA, lat, lon).nasce, fuso) : Q.hora(s.poe, fuso)} <small>${escuro ? "nasce amanhã" : "se põe"}</small></dd></div>` : ""}</dl>`);
}
export const faixasDe = (K) => (K.av ? [...K.av.agora, ...K.av.depois] : []);
function horas(K) {
  const h = S.tempo && S.tempo.horas; if (!h) return "";
  const [lon, lat] = ponto(K.E), g = R.tempo(h, faixasDe(K), { lat, lon, fuso: K.fuso, agora: K.agora }), t = (k) => h.t0 + k * Q.HORA;
  return `<h2>Hora a hora</h2><p class="regua-leitura" id="leitura-tempo" aria-live="polite"></p><div class="tempo-rolo" id="rolo-tempo" data-t0="${h.t0}" tabindex="-1">${g.svg}</div><input type="range" class="so-leitor" id="hora-in" min="0" max="${h.temp.length - 1}" value="0" aria-label="Hora da previsão" aria-describedby="leitura-tempo" data-f="hora">
<details class="ver-tabela" data-k="tabela"><summary>Ver em tabela</summary><table class="tabela"><thead><tr><th>Hora</th><th>Temp.</th><th>Chuva</th><th>Vento</th><th>Umidade</th></tr></thead><tbody>${h.temp.map((v, k) => `<tr><td>${Q.diaCurto(t(k), K.fuso)} ${Q.hora(t(k), K.fuso)}</td><td>${Math.round(v)}°</td><td>${h.chuva[k] >= 0.1 ? R.milimetros(h.chuva[k]) : "0"}</td><td>${h.vento[k]} km/h</td><td>${h.umid[k]}%</td></tr>`).join("")}</tbody></table></details>`;
}
export function leituraHora(h, k, fuso, agora = Date.now()) {
  const t = h.t0 + k * Q.HORA, s = h.sens[k], c = h.chuva[k];
  return `<b>${k ? `${capitaliza(Q.dia(t, fuso, agora))}, ${Q.hora(t, fuso)}` : "Agora"}: ${Math.round(h.temp[k])}°</b>${s != null && Math.abs(s - h.temp[k]) >= 1.5 ? `, sensação de ${Math.round(s)}°` : ""}<br>${c >= 0.1 ? `Chuva de ${R.milimetros(c)}` : "Sem chuva"}, vento de ${h.vento[k]} km/h, umidade de ${h.umid[k]}%`;
}
function dias(K) {
  const j = S.tempo; if (!j || !j.dias.length) return ""; const hoje = Q.isoDia(K.agora, K.fuso);
  return secao("Próximos dias", `<ul class="dias">${j.dias.map((d) => { const eh = d.d === hoje, dd = +d.d.slice(8), s = Q.semanaDe(d.d); return `<li><span class="q">${eh ? "Hoje" : `${capitaliza(Q.CURTOS[s])} ${dd}`}</span>${ico(desenhoTempo(d.cod, false))}<span>${esc(d.txt)}${d.chuva >= 1 ? `<small>${R.milimetros(d.chuva)} de chuva</small>` : eh ? "<small>de agora até meia-noite</small>" : ""}</span><span class="g"><i>${d.min}°</i>${d.max}°</span></li>`; }).join("")}</ul>`, `Previsão do ${fora("https://www.met.no/en", "MET Norway")} para ${temPonto(K.E) ? "este ponto" : "a área central do município"}. Uso livre com crédito (CC BY 4.0).`);
}

// ---------- o que fazer ----------
function fazer(K) {
  const em = K.av && K.av.agora[0], prev = K.av && K.av.depois[0], l = [...new Set([...(em ? guiasDe(em.risco) : []), ...(K.rios.length ? ["enchente"] : []), ...(!em && !K.rios.length && prev ? guiasDe(prev.risco) : [])])]; if (!l.length) return ""; const [r, ...mais] = l, g = GUIA[r];
  return secao(`O que fazer: ${g.nome.toLowerCase()}`, `<p><b>${esc(g.frase)}</b></p>${passos(g.agora.slice(0, 4))}<div class="botoes"><a class="bot sec" href="${linkGuia(r)}">Ver o guia completo</a>${mais.map((x) => `<a class="bot sec" href="${linkGuia(x)}">${GUIA[x].nome}</a>`).join("")}</div>`);
}

// ---------- enchente e deslizamento ----------
function rioDe({ e, km, propria }) {
  const sit = Rios.temSituacao(e) ? e.sit : null, contra = Rios.contradiz(e), v = Rios.velha(e), t = Rios.tendencia(e), p = Rios.proxima(e);
  const situ = contra ? `<p class="peq">O nível está acima de uma cota, mas o SGB marca a estação como normal. Confira no SACE.</p>` : sit ? `<p style="margin-top:6px"><span class="selo s${Rios.COR[sit]}">${Rios.SITUACAO[sit]}</span></p>` : sit === 0 ? `<p class="peq">Situação normal, segundo o SGB.</p>` : e.nivel != null && !e.cotas ? `<p class="peq leve">Esta estação não tem cota de referência.</p>` : "";
  const mov = t ? (t.sentido ? `${t.sentido > 0 ? "Subiu" : "Baixou"} ${num(Math.abs(t.dif))} cm em ${vezes(t.horas, "hora", "horas")}.` : `Estável nas últimas ${t.horas} horas.`) : "";
  return `<div class="rio">${R.rio(e)}<div class="lado"><p class="peq leve">${esc(e.rio)}, ${propria ? "na cidade" : `em ${esc(e.nome)}, a ${num(km)} km`}</p>${e.nivel != null ? `<b>${Rios.metros(e.nivel)}</b>` : `<p>Sem leitura agora.</p>`}${situ}<p class="peq">${e.nivel != null && e.t ? `Leitura de ${Q.dia(e.t)}, às ${Q.hora(e.t)}${v ? ". Está atrasada" : ""}. ` : ""}${mov} ${p && !contra && !v ? `Faltam ${p.falta >= 100 ? Rios.metros(p.falta) : num(p.falta) + " cm"} para a cota de ${p.nome.toLowerCase()}.` : ""}</p><p class="peq">${fora(Rios.linkSace(e), "Ver no SACE")}</p></div></div>`;
}
function noPonto(K) { // só para bairro, endereço ou localização: a distância até a área mapeada mais próxima
  if (!temPonto(K.E)) return ""; if (S.lendoSetores) return osso(40); const fc = S.setores; if (!fc || !fc.features.length) return "";
  const [lon, lat] = ponto(K.E), r = Risco.doPonto(fc, lon, lat); if (!r) return ""; const p = r.f.properties, tipo = p.agua ? "enchente" : "deslizamento", centro = K.E.lugar.t ? "O centro deste lugar" : K.E.lugar.aprox ? "O meio desta rua" : "Este ponto";
  if (r.m === 0) return `<div class="placa s${p.muito ? 3 : 2}">${ico(tipo)}<div><b>Área de risco ${p.muito ? "muito alto" : "alto"}</b><span>${centro} fica dentro de uma área de ${tipo} mapeada pelo Serviço Geológico do Brasil.</span></div></div>`;
  return r.m < 5000 ? `<p>${centro} fica a <b>${r.m < 950 ? num(Math.max(10, Math.round(r.m / 10) * 10)) + " m" : (r.m / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " km"}</b> da área mapeada mais próxima, de ${tipo}.</p>` : "";
}
function agua(K) {
  const i = K.E.i, r = D.risco ? Risco.doMunicipio(i) : null, est = estacoesDe(K.E); if (!r) return est.length ? secao("Enchente e deslizamento", est.map(rioDe).join("")) : "";
  const s = r.sgb; let h = noPonto(K);
  if (s) h += `<p>O Serviço Geológico do Brasil marcou <b>${vezes(s.setores, "área", "áreas")} de risco alto ou muito alto</b> em ${esc(L.nome(i))}, onde vivem ${gente(s.pessoas)}.</p><ul class="pontos">${s.setoresAgua ? `<li>${vezes(s.setoresAgua, "área", "áreas")} de enchente, ${gente(s.pessoasAgua)}</li>` : ""}${s.setoresTerra ? `<li>${vezes(s.setoresTerra, "área", "áreas")} de deslizamento, ${gente(s.pessoasTerra)}</li>` : ""}${s.muitoAlto ? `<li>${num(s.muitoAlto)} de risco muito alto</li>` : ""}</ul>
<div class="botoes"><button type="button" class="bot" data-acao="areas"${S.lendoSetores ? " disabled" : ""}>${ico("mapa")}${S.lendoSetores ? "Buscando as áreas" : "Ver as áreas no mapa"}</button></div>${S.erroSetores ? `<p class="peq">O servidor do Serviço Geológico do Brasil não respondeu. Tente de novo em alguns minutos.</p>` : ""}`;
  else h += `<p>O Serviço Geológico do Brasil não tem área de risco mapeada em ${esc(L.nome(i))}. Isso não quer dizer que não haja risco: a defesa civil da cidade pode ter o próprio mapa.</p>`;
  if (r.federal) h += `<p>A cidade está na lista federal das mais suscetíveis a ${r.federal === "agua" ? "deslizamentos, enxurradas e inundações" : "deslizamentos"}.</p>`;
  if (est.length) h += `<h3>${est.length > 1 ? "Rios medidos aqui" : "Rio medido aqui"}</h3>${est.map(rioDe).join("")}`;
  return secao("Enchente e deslizamento", h, `Fontes: Serviço Geológico do Brasil${s ? `, levantamentos de ${s.anoIni === s.anoFim ? s.anoIni : `${s.anoIni} a ${s.anoFim}`}` : ""}${r.federal ? `${s ? "," : ""} e ${fora("https://www.gov.br/casacivil/pt-br/assuntos/cadastro-de-municipios-suscetiveis-a-eventos-de-enxurradas-e-inundacoes/documentos", "Casa Civil, Nota Técnica 2/2025")}` : ""}. É um cadastro de lugares, não um aviso de agora.`);
}
function fogo(K, sempre) {
  if (!D.estado) return ""; const n = D.estado.f[K.E.i] || 0, pts = Fogo.doMunicipio(K.E.i); if (!n && !sempre) return "";
  if (!n) return secao("Fogo", vazio("Nenhum foco de calor detectado aqui nas últimas 24 horas."));
  const u = pts[0], frp = D.estado.frp && D.estado.frp[K.E.i];
  return secao("Fogo", `<p><b>${vezes(n, "foco de calor", "focos de calor")}</b> nas últimas 24 horas, somando todos os satélites.${u ? ` O mais recente foi visto ${Q.dia(u.t, K.fuso, K.agora)}, às ${Q.hora(u.t, K.fuso)}.` : ""}</p><div class="botoes"><a class="bot sec" href="${L.caminho(K.E.i)}?mapa=fogo">Ver no mapa</a><a class="bot sec" href="${linkGuia("fogo")}">O que fazer</a></div>`, `Fonte: ${fora("https://terrabrasilis.dpi.inpe.br/queimadas/portal/", "INPE, Programa Queimadas")}. Foco é um ponto quente visto do espaço, nem sempre um incêndio.`);
}
function tremores(K, sempre) {
  if (!D.tremores) return ""; const l = Tremores.perto(K.E.i, 150).filter(({ x, km }) => sempre || x.mag >= 2.5 || km <= 50).slice(0, 3); if (!l.length) return sempre ? secao("Tremores de terra", vazio("Nenhum tremor registrado a menos de 150 km daqui nos últimos 90 dias.")) : "";
  return secao("Tremores por perto", `<ul class="lista">${l.map(({ x, km }) => linhaTremor(x, km)).join("")}</ul>`, `Fonte: ${fora("https://sismo.iag.usp.br/", "Centro de Sismologia da USP")}, últimos 90 dias.`);
}
function noticias(K) {
  if (!D.noticias && !S.extra) return ""; const { principal, perto } = N.escolhe(D.noticias || { itens: [], eventos: [] }, { i: K.E.i }), l = N.completa(principal, S.extra, { i: K.E.i }), q = S.maisNoticias ? 20 : 5, n = L.nome(K.E.i);
  if (!l.length && !perto.length) return secao("Notícias", `<p class="leve">Nenhuma notícia sobre tempo ou risco em ${esc(n)} nos últimos dias.</p><div class="botoes"><a class="bot sec" href="${esc(N.linkGoogle(`"${n}" ${L.sigla(K.E.i)} chuva OR temporal OR queimada`))}" target="_blank" rel="noopener">Procurar no Google Notícias</a></div>`);
  return secao("Notícias", l.slice(0, q).map(noticia).join("") + (l.length > q ? `<div class="botoes"><button type="button" class="bot sec" data-acao="mais-noticias">Mais notícias</button></div>` : "") + (perto.length ? `<h3>Na região</h3>${perto.map(noticia).join("")}` : ""));
}

export function contexto(E) { const agora = Date.now(); return { E, agora, fuso: L.fuso(E.i), av: D.P ? A.doMunicipio(D.P, E.i, agora) : null, rios: Rios.foraEm(E.i) }; }
export function corpo(K, duas = false) {
  const c = K.E.camada, foco = c === "enchentes" ? [["agua", agua(K)]] : c === "fogo" ? [["fogo", fogo(K, true)]] : c === "tremores" ? [["tremores", tremores(K, true)]] : c === "nuvens" ? [["nuvens", `<h2>Nuvens vistas do espaço</h2>${nuvens()}`]] : [];
  const a = [["situacao", situacao(K)], ["acoes", acoes(K.E)], ...foco, ["previstos", previstos(K)], ["tempo", tempo(K)], ["horas", horas(K)], ["dias", dias(K)], ["fazer", fazer(K)]];
  const b = [...(c === "enchentes" ? [] : [["agua", agua(K)]]), ...(c === "fogo" ? [] : [["fogo", fogo(K)]]), ...(c === "tremores" ? [] : [["tremores", tremores(K)]]), ["fones", fones(L.uf(K.E.i))], ["celular", celular()], ["noticias", noticias(K)], ["guia", guias(undefined, "Outros riscos: o que fazer")], ["rodape", rodape()]];
  return duas ? [{ coluna: a }, { coluna: b }] : [...a, ...b];
}
export { linhaRio, losango, TEMPO };
