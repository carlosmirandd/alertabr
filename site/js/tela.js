// Ajudas para mexer na página sem estragar o que a pessoa está fazendo.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Troca o miolo de um painel seção por seção: só mexe no que mudou, então a rolagem, o foco e os avisos abertos ficam como estavam
// partes: [[chave, html, classe], ...] ou, em duas colunas, [{ coluna: [[...]] }, ...]
export function poe(el, partes) {
  if (partes.some((p) => p.coluna)) {
    el.classList.add("duas");
    partes.forEach((p, k) => { let c = el.children[k]; if (!c || !c.classList.contains("coluna")) { c = document.createElement("div"); c.className = "coluna"; el.children[k] ? el.children[k].replaceWith(c) : el.append(c); } listra(c, p.coluna); });
    while (el.children.length > partes.length) el.lastElementChild.remove();
  } else { if (el.classList.contains("duas")) { el.classList.remove("duas"); el.textContent = ""; } listra(el, partes); }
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
