// O que fazer em cada risco: índice e página de cada um. O texto está em guia-dados.js, com a fonte oficial.
import { GUIA, ORDEM } from "./guia-dados.js";
import { esc } from "./texto.js";
import { ico } from "./icones.js";
import { fora, fone, linkGuia, passos, secao } from "./pecas.js";
import { celular, lado, rodape } from "./lista.js";

export const cabeca = (E) => `<div class="cabeca-linha"><a class="b-ico b-volta" href="${E.risco ? "/guia" : "/"}" data-acao="volta" aria-label="Voltar">${ico("volta")}</a><h1 id="t-lugar" tabindex="-1">${E.risco ? esc(GUIA[E.risco].titulo) : "O que fazer"}<small>${E.risco ? "O que fazer" : "Em cada tipo de risco"}</small></h1><button type="button" class="b-ico b-mapa" data-acao="ver-mapa" aria-label="Ver o mapa">${ico("mapa")}</button></div>`;
const outros = (fora = "") => `<div class="guias">${ORDEM.filter((r) => r !== fora).map((r) => `<a href="${linkGuia(r)}">${ico(r)}${GUIA[r].nome}</a>`).join("")}</div>`;
export function corpo(E, duas = false) {
  if (!E.risco) return lado(duas, [["indice", outros()]], [["celular", celular()]]).concat(duas ? [{ coluna: [["rodape", rodape()]], inteira: true }] : [["rodape", rodape()]]);
  const g = GUIA[E.risco], aba = (k, nome, partes) => ({ aba: k, nome, partes });
  return { abas: [
    aba("hora", "Na hora", lado(duas, [["frase", `<div class="placa s1" data-espia>${ico(E.risco)}<div><b>${esc(g.frase)}</b></div></div>`], ["agora", passos(g.agora)]],
      [["sinais", g.sinais ? secao(E.risco === "deslizamento" ? "Sinais de perigo" : "Sinais no corpo", `<ul class="pontos">${g.sinais.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : ""], ["ligue", secao("Ligue", `<div class="fones">${g.ligue.map(fone).join("")}</div><div class="botoes"><button type="button" class="bot sec" data-acao="partilha" data-f="partilha">${ico("partilha")}Compartilhar este guia</button></div>`)]])),
    ...(g.antes ? [aba("antes", "Antes", [["antes", secao("Para se preparar", passos(g.antes))]])] : []), ...(g.depois ? [aba("depois", "Depois", [["depois", secao("Quando passar", passos(g.depois))]])] : []),
    aba("outros", "Outros riscos", [["mais", outros(E.risco)]]),
  ], fim: [["fontes", `<p class="fonte">Fontes: ${g.fontes.map(([n, u]) => fora(u, esc(n))).join("; ")}.</p>`], ["rodape", rodape()]] };
}
