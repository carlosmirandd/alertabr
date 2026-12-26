// O que fazer em cada risco: índice e página de cada um. O texto está em guia-dados.js, com a fonte oficial.
import { GUIA, ORDEM } from "./guia-dados.js";
import { esc } from "./texto.js";
import { ico, losango } from "./icones.js";
import { fora, fone, linkGuia, passos, secao } from "./pecas.js";
import { celular, rodape } from "./lista.js";

export const cabeca = (E) => `<div class="cabeca-linha"><a class="b-ico b-volta" href="${E.risco ? "/guia" : "/"}" data-acao="volta" aria-label="Voltar">${ico("volta")}</a><h1 id="t-lugar" tabindex="-1">${E.risco ? esc(GUIA[E.risco].titulo) : "O que fazer"}<small>${E.risco ? "O que fazer" : "Em cada tipo de risco"}</small></h1><button type="button" class="b-ico b-mapa" data-acao="ver-mapa" aria-label="Ver o mapa">${ico("mapa")}</button></div>`;
export function corpo(E, duas = false) {
  if (!E.risco) return [["indice", `<ul class="lista">${ORDEM.map((r) => `<li><a class="linha" href="${linkGuia(r)}">${losango(r, 1)}<span><b>${esc(GUIA[r].nome)}</b><small>${esc(GUIA[r].frase)}</small></span>${ico("segue", "vai")}</a></li>`).join("")}</ul>`], ["celular", celular()], ["rodape", rodape()]];
  const g = GUIA[E.risco], a = [["frase", `<div class="placa s1">${ico(E.risco)}<div><b>${esc(g.frase)}</b></div></div>`],
    ["sinais", g.sinais ? secao(E.risco === "deslizamento" ? "Sinais de perigo" : "Sinais no corpo", `<ul class="pontos">${g.sinais.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : ""],
    ["agora", secao("Na hora", passos(g.agora))], ["ligue", secao("Ligue", `<div class="fones">${g.ligue.map(fone).join("")}</div><div class="botoes"><button type="button" class="bot sec" data-acao="partilha" data-f="partilha">${ico("partilha")}Compartilhar este guia</button></div>`)]];
  const b = [["antes", g.antes ? secao("Antes", passos(g.antes)) : ""], ["depois", g.depois ? secao("Depois", passos(g.depois)) : ""], ["fontes", secao("De onde vem", `<ul class="pontos peq">${g.fontes.map(([n, u]) => `<li>${fora(u, esc(n))}</li>`).join("")}</ul>`)],
    ["mais", secao("Outros riscos", `<div class="guias">${ORDEM.filter((r) => r !== E.risco).map((r) => `<a href="${linkGuia(r)}">${ico(r)}${GUIA[r].nome}</a>`).join("")}</div>`)], ["rodape", rodape()]];
  return duas ? [{ coluna: a }, { coluna: b }] : [...a, ...b];
}
