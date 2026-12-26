// Ajudas para mexer na página sem estragar o que a pessoa está fazendo.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Troca o miolo de um painel seção por seção: só mexe no que mudou, então a rolagem, o foco e os avisos abertos ficam como estavam
// partes: [[chave, html, classe], ...] ou, em duas colunas, [{ coluna: [[...]] }, ...]
export function poe(el, partes) { if ($(":scope > .painel", el)) el.textContent = ""; enche(el, partes); }
function enche(el, partes) {
  const colunas = partes.some((p) => p.coluna); if (el.classList.contains("duas") !== colunas) { el.classList.toggle("duas", colunas); el.textContent = ""; }
  if (!colunas) return listra(el, partes);
  partes.forEach((p, k) => { let c = el.children[k]; if (!c) { c = document.createElement("div"); el.append(c); } c.className = p.inteira ? "coluna inteira" : "coluna"; listra(c, p.coluna); });
  while (el.children.length > partes.length) el.lastElementChild.remove();
}
// Painel em abas: { abas: [{ aba, nome, marca, partes }], fim: [partes que ficam embaixo de qualquer aba] }. Devolve a aba que ficou à vista.
// O texto das outras continua na página (hidden="until-found"): a busca do navegador (Ctrl+F) acha a palavra e abre a aba dela
export function poeAbas(folha, { abas, fim = [] }, quer) {
  const fila = $(".abas", folha), miolo = $(".miolo", folha), atual = abas.some((a) => a.aba === quer) ? quer : abas[0].aba, foco = fila.contains(document.activeElement);
  troca(fila, abas.map((a) => `<button type="button" role="tab" class="aba" id="${folha.id}-${a.aba}" data-acao="aba" data-v="${a.aba}">${a.nome}${a.marca || ""}</button>`).join(""));
  for (const b of fila.children) { const sim = b.dataset.v === atual; if (b.getAttribute("aria-selected") !== String(sim)) { b.setAttribute("aria-selected", sim); b.tabIndex = sim ? 0 : -1; if (sim) { if (foco) b.focus({ preventScroll: true }); fila.scrollLeft = b.offsetLeft - (fila.clientWidth - b.offsetWidth) / 2; } } }
  if (miolo.classList.contains("duas")) { miolo.classList.remove("duas"); miolo.textContent = ""; }
  const velhos = new Map([...miolo.children].map((c) => [c.dataset.s, c])); let aqui = miolo.firstElementChild;
  for (const a of [...abas, null]) {
    const chave = a ? "aba-" + a.aba : "fim"; let p = velhos.get(chave); velhos.delete(chave);
    if (!p) { p = document.createElement("div"); p.dataset.s = chave; if (a) { p.className = "painel"; p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", `${folha.id}-${a.aba}`); } }
    enche(p, a ? a.partes : fim); if (a) { const some = a.aba !== atual; if (some !== !!p.hidden) p.hidden = some ? "until-found" : false; }
    if (p !== aqui) miolo.insertBefore(p, aqui); else aqui = aqui.nextElementSibling;
  }
  for (const p of velhos.values()) p.remove(); return atual;
}
const feito = new WeakMap(); // seção -> html já posto
function listra(el, partes) {
  const velhas = new Map([...el.children].map((c) => [c.dataset.s, c])); let aqui = el.firstElementChild;
  for (const [k, html, classe = ""] of partes) {
    if (!html) continue;
    let s = velhas.get(k); velhas.delete(k);
    if (!s) { s = document.createElement("section"); s.dataset.s = k; }
    if (s.className !== classe) s.className = classe;
    if (feito.get(s) !== html) {
      const abertos = new Set($$("details[open][data-k]", s).map((d) => d.dataset.k)), fechados = new Set($$("details:not([open])[data-k]", s).map((d) => d.dataset.k)), foco = s.contains(document.activeElement) ? document.activeElement.dataset.f : "";
      s.innerHTML = html; feito.set(s, html);
      for (const d of $$("details[data-k]", s)) { if (abertos.has(d.dataset.k)) d.open = true; else if (fechados.has(d.dataset.k)) d.open = false; }
      if (foco) { const f = $(`[data-f="${foco}"]`, s); if (f) f.focus({ preventScroll: true }); }
    }
    if (s !== aqui) el.insertBefore(s, aqui); else aqui = aqui.nextElementSibling;
  }
  for (const s of velhas.values()) s.remove();
}
export function troca(el, html) { if (el && feito.get(el) !== html) { el.innerHTML = html; feito.set(el, html); return true; } return false; }

let tRecado = 0;
// Aviso curto no rodapé. A região já existe vazia na página, e só o conteúdo muda: é assim que o leitor de tela o anuncia. Com "acao", ele fica até a pessoa decidir
export function recado(texto, ms = 6000, acao = null) {
  const el = $("#recados"); clearTimeout(tRecado); el.textContent = ""; if (!texto) return;
  const r = document.createElement("div"), botao = (t, faz) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = () => { r.remove(); faz && faz(); }; return b; }; r.className = "recado";
  r.append(Object.assign(document.createElement("p"), { textContent: texto })); if (acao) { const b = document.createElement("div"); b.append(botao(acao.texto, acao.faz), botao("Agora não")); r.append(b); } el.append(r);
  if (ms && !acao) tRecado = setTimeout(() => r.remove(), ms);
}
export const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const lateral = matchMedia("(min-width: 840px), (orientation: landscape) and (min-width: 560px)"); // coluna ao lado do mapa (senão, folha que sobe)
export const largo = matchMedia("(min-width: 1500px) and (min-height: 600px)"); // lista e lugar ao mesmo tempo
export const escuro = () => { const t = document.documentElement.dataset.tema; return t ? t === "escuro" : matchMedia("(prefers-color-scheme: dark)").matches; };
export const cor = (nome, el = document.documentElement) => getComputedStyle(el).getPropertyValue("--" + nome).trim();
