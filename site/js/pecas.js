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

// Placa grande: a situação do lugar em uma olhada
export const placa = ({ sev = 0, risco = "aviso", titulo, texto = "", classe = "" }) => `<div class="placa s${sev}${classe ? " " + classe : ""}">${ico(risco)}<div><b>${esc(titulo)}</b>${texto ? `<span>${texto}</span>` : ""}</div></div>`;
// Placa pequena: conta e filtro ao mesmo tempo
export const sinal = ({ sev, n, texto, ligado = false, acao, dado = sev }) => `<button type="button" class="sinal s${sev}${n ? "" : " zero"}" data-acao="${acao}" data-v="${dado}" aria-pressed="${ligado}"><b>${num(n)}</b><span>${texto}</span></button>`;

// Um aviso do INMET na lista: fechado mostra o essencial, aberto mostra o texto oficial
export function aviso(a, { fuso = -3, agora = Date.now(), prev = false, onde = "", dentro = "", aberto = false } = {}) {
  const quando = prev ? Q.janela(a.ini, a.fim, fuso, agora) : Q.ate(a.fim, fuso, agora);
  return `<details class="aviso" data-k="${esc(a.id)}"${aberto ? " open" : ""}><summary><div class="linha">${losango(a.risco, a.sev, prev ? "prev" : "")}<span><b>${esc(frase(a.t))}</b><small>${GRAVIDADE[a.sev]}${onde ? " em " + onde : ""}</small><small>${capitaliza(quando)}</small></span>${ico("desce", "abre")}</div></summary><div class="dentro">${oficial(a)}${dentro}</div></details>`;
}
export const oficial = (a) => (a.r.length ? `<h3>O que o INMET espera</h3><p class="peq">${a.r.map((x) => esc(ponto(x))).join(" ")}</p>` : "") + (a.i.length ? `<h3>O que o INMET orienta</h3><ul class="pontos peq">${a.i.map((x) => `<li>${esc(ponto(x))}</li>`).join("")}</ul>` : "");
const ponto = (s) => (/[.!?]$/.test(s) ? s : s + ".");

export const fone = (n) => `<a class="fone" href="tel:${n}">${ico(FONES[n].ico)}<b>${n}</b><span>${FONES[n].nome}</span></a>`;
export const linkGuia = (r) => `/guia/${GUIA[r].slug}`;
export const passos = (l) => `<ul class="pontos passos">${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
export const linhaLugar = ({ href, sev, risco, titulo, texto, prev = false, fim = "" }) => `<a class="linha" href="${href}">${sev ? losango(risco, sev, prev ? "prev" : "") : `<span class="losango prev s0" aria-hidden="true">${ico("certo")}</span>`}<span><b>${esc(titulo)}</b><small>${texto}</small></span>${fim || ico("segue", "vai")}</a>`;
export const nomeLugar = (l) => { const i = L.posicao(l.c); return l.n ? `${l.n}, ${L.nome(i)}` : L.nomeCompleto(i); };
export const hrefLugar = (l) => L.caminho(L.posicao(l.c)) + (l.s ? "/" + l.s : "");

export const comPartilha = (h) => `<div class="estado-linha">${h || "<span></span>"}<button type="button" class="bot liso" data-acao="partilha" data-f="partilha">${ico("partilha")}Compartilhar</button></div>`; // a hora da leitura e o cartão para mandar a alguém, na mesma linha
// Dado velho nunca passa por novo
export function leitura(D, velho = 30 * Q.MIN) {
  if (!D.estado) return D.erro ? `<p class="estado velho">Sem conexão com os dados agora. Tentando de novo.</p>` : "";
  const g = D.estado.gerado, f = D.estado.fontes || {}, hora = (t) => `às ${Q.hora(t)}${Q.diaDe(t) === Q.diaDe(Date.now()) ? "" : " de " + Q.dia(t)}`, caiu = (k) => f[k] && !f[k].ok;
  if (Date.now() - g > velho || D.erro) return `<p class="estado velho">Última leitura ${hora(g)}. A situação pode ter mudado.</p>`;
  const sem = (k, nome, o) => `O ${nome} não respondeu agora${f[k].t ? `: ${o} ${hora(f[k].t)}` : ""}.`;
  if (caiu("inmet")) return `<p class="estado velho">${sem("inmet", "INMET", "avisos lidos")}</p>`;
  return `<p class="estado">Atualizado ${hora(g)}${caiu("inpe") ? ". " + sem("inpe", "INPE", "focos lidos") : ""}</p>`;
}
