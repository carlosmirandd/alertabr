// Peças de HTML usadas em mais de uma tela. Todo texto que vem de fora passa por esc().
import { esc, capitaliza } from "./texto.js";
import { ico, losango } from "./icones.js";
import { GRAVIDADE } from "./avisos.js";
import * as Q from "./quando.js";
import * as L from "./lugares.js";
import { FONES } from "./contatos.js";
import { GUIA } from "./guia-dados.js";

export const num = (x) => Math.round(x).toLocaleString("pt-BR");
export function gente(p) { // 160,6 milhões de pessoas, 45 mil pessoas, 812 pessoas
  if (p >= 1e6) { const m = Math.round(p / 1e5) / 10; return `${m.toLocaleString("pt-BR")} ${m >= 2 ? "milhões" : "milhão"} de pessoas`; }
  return p >= 1e4 ? `${num(p / 1e3)} mil pessoas` : `${num(p)} ${Math.round(p) === 1 ? "pessoa" : "pessoas"}`;
}
export const vezes = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
export const municipios = (n) => vezes(n, "município", "municípios");
export const frase = (t) => capitaliza(String(t || "").toLocaleLowerCase("pt-BR")); // "Onda de Calor" -> "Onda de calor"
export const fora = (url, texto, classe = "") => `<a href="${esc(url)}" target="_blank" rel="noopener"${classe ? ` class="${classe}"` : ""}>${texto}</a>`;

export const secao = (titulo, corpo, fonte = "") => `<h2>${titulo}</h2>${corpo}${fonte ? `<p class="fonte">${fonte}</p>` : ""}`;
export const vazio = (html) => `<div class="vazio">${html}</div>`;
export const osso = (h, n = 1) => Array.from({ length: n }, () => `<div class="osso" style="height:${h}px;margin-bottom:10px"></div>`).join("");

// Placa grande: a situação do lugar em uma olhada. Com "dentro", tocar nela abre o texto oficial; com "aba", leva à parte da página que explica
export function placa({ sev = 0, risco = "aviso", titulo, texto = "", classe = "", dentro = "", aba = "", diz = "" }) {
  const c = `placa s${sev}${classe ? " " + classe : ""}`, miolo = `${ico(risco)}<div><b>${esc(titulo)}</b>${texto ? `<span>${texto}</span>` : ""}</div>${dentro ? ico("desce", "abre") : aba ? ico("segue", "vai") : ""}`;
  if (aba) return `<button type="button" class="${c}" data-acao="aba" data-v="${aba}" data-espia>${miolo}<span class="so-leitor">${diz}</span></button>`;
  const p = `<div class="${c}" data-espia>${miolo}</div>`; return dentro ? `<details class="placa-abre" data-k="oficial"><summary>${p}<span class="so-leitor">Ler o aviso do INMET</span></summary><div class="oficial">${dentro}</div></details>` : p;
}
// Placa pequena: conta e filtro ao mesmo tempo
export const sinal = ({ sev, n, texto, ligado = false, acao, dado = sev }) => `<button type="button" class="sinal s${sev}${n ? "" : " zero"}" data-acao="${acao}" data-v="${dado}" aria-pressed="${ligado}"><b>${num(n)}</b><span>${texto}</span></button>`;

// Um aviso do INMET na lista: fechado, o essencial em duas linhas; aberto, o período inteiro e o texto oficial. n = quantos municípios (nas listas do país e do estado)
export function aviso(a, { fuso = -3, agora = Date.now(), n = 0, dentro = "" } = {}) {
  const prev = a.ini > agora, curto = prev ? Q.janelaCurta(a.ini, a.fim, fuso, agora) : Q.ateCurto(a.fim, fuso, agora), inteiro = prev ? Q.janela(a.ini, a.fim, fuso, agora) : Q.ate(a.fim, fuso, agora);
  return `<details class="aviso" data-k="${esc(a.id)}"><summary><div class="linha${n ? " conta" : ""}">${losango(a.risco, a.sev, prev ? "prev" : "")}<span><b>${esc(frase(a.t))}</b><small>${GRAVIDADE[a.sev]}, ${curto}</small></span>${n ? `<span class="num">${num(n)}<span class="so-leitor"> ${n === 1 ? "município" : "municípios"}</span></span>` : ""}${ico("desce", "abre")}</div></summary><div class="dentro"><p class="peq">Vale ${inteiro}${n ? `, em ${municipios(n)}` : ""}.</p>${oficial(a)}${dentro}</div></details>`;
}
// Linhas curtas, "nome ... valor", que levam a outra aba ou a outra camada do mapa
export const itens = (l) => `<ul class="itens">${l.map(({ href, aba, icone, sev = 0, prev = false, nome, valor = "" }) => { const d = `${sev ? losango(icone, sev, prev ? "prev" : "") : ico(icone)}<span>${nome}</span><b>${valor}</b>${ico("segue", "vai")}`; return `<li>${href ? `<a class="item" href="${href}">${d}</a>` : `<button type="button" class="item" data-acao="aba" data-v="${aba}">${d}</button>`}</li>`; }).join("")}</ul>`;
export const marcaAba = (sev, diz) => (sev ? `<i class="marca-aba s${sev}" aria-hidden="true"></i><span class="so-leitor">, ${diz}</span>` : ""); // o losango ao lado do nome da aba: ali dentro tem aviso
export const oficial = (a) => (a.r.length ? `<h3>O que o INMET espera</h3><p class="peq">${a.r.map((x) => esc(ponto(x))).join(" ")}</p>` : "") + (a.i.length ? `<h3>O que o INMET orienta</h3><ul class="pontos peq">${a.i.map((x) => `<li>${esc(ponto(x))}</li>`).join("")}</ul>` : "");
const ponto = (s) => (/[.!?]$/.test(s) ? s : s + ".");

export const fone = (n) => `<a class="fone" href="tel:${n}">${ico(FONES[n].ico)}<b>${n}</b><span>${FONES[n].curto || FONES[n].nome}</span></a>`;
export const linkGuia = (r) => `/guia/${GUIA[r].slug}`;
export const passos = (l) => `<ul class="pontos passos">${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
export const linhaLugar = ({ href, sev, risco, titulo, texto, prev = false, fim = "" }) => `<a class="linha" href="${href}">${sev ? losango(risco, sev, prev ? "prev" : "") : `<span class="losango prev s0" aria-hidden="true">${ico("certo")}</span>`}<span><b>${esc(titulo)}</b><small>${texto}</small></span>${fim || ico("segue", "vai")}</a>`;
export const nomeLugar = (l) => { const i = L.posicao(l.c); return l.n ? `${l.n}, ${L.nome(i)}` : L.nomeCompleto(i); };
export const hrefLugar = (l) => L.caminho(L.posicao(l.c)) + (l.s ? "/" + l.s : "");

export const comPartilha = (h, antes = "") => `<div class="estado-linha">${h || "<span></span>"}<div class="acoes">${antes}<button type="button" class="bot liso" data-acao="partilha" data-f="partilha">${ico("partilha")}<span>Compartilhar</span></button></div></div>`; // a hora da leitura e o cartão para mandar a alguém, na mesma linha
// Dado velho nunca passa por novo
export function leitura(D, velho = 30 * Q.MIN) {
  if (!D.estado) return D.erro ? `<p class="estado velho">Sem conexão com os dados agora. Tentando de novo.</p>` : "";
  const g = D.estado.gerado, f = D.estado.fontes || {}, hora = (t) => `às ${Q.hora(t)}${Q.diaDe(t) === Q.diaDe(Date.now()) ? "" : " de " + Q.dia(t)}`, caiu = (k) => f[k] && !f[k].ok;
  if (Date.now() - g > velho || D.erro) return `<p class="estado velho">Última leitura ${hora(g)}. A situação pode ter mudado.</p>`;
  const sem = (k, nome, o) => `O ${nome} não respondeu agora${f[k].t ? `: ${o} ${hora(f[k].t)}` : ""}.`;
  if (caiu("inmet")) return `<p class="estado velho">${sem("inmet", "INMET", "avisos lidos")}</p>`;
  return `<p class="estado">Atualizado ${hora(g)}${caiu("inpe") ? ". " + sem("inpe", "INPE", "focos lidos") : ""}</p>`;
}
