// A caixa de busca. Aceita município, bairro, distrito, povoado, aldeia, estado, CEP, endereço, coordenada, nome de risco e telefone.
import * as L from "./lugares.js";
import * as B from "./busca.js";
import * as Dados from "./dados.js";
import { GUIA, SINONIMOS } from "./guia-dados.js";
import { FONES } from "./contatos.js";
import { esc, normaliza } from "./texto.js";
import { ico, losango } from "./icones.js";
import { $, $$, lateral } from "./tela.js";
import { num, municipios, linkGuia, nomeLugar, hrefLugar, fora } from "./pecas.js";
import { situacaoDe } from "./lista.js";

const PALAVRAS_FONE = { 199: "defesa civil 199", 193: "bombeiro bombeiros resgate 193", 192: "samu ambulancia 192", 190: "policia militar 190", 191: "policia rodoviaria federal prf 191", 188: "cvv linha da vida apoio emocional suicidio 188" };
const bate = (lista, n) => lista.split(" ").some((p) => p === n || (n.length >= 4 && p.startsWith(n)));

export function criaBusca({ vai, localiza, perto, aoMudar = () => {} }) {
  const campo = $("#q"), caixa = $("#achados"), limpa = $("#b-limpa"), diz = $("#diz"), raiz = document.documentElement;
  let itens = [], sel = -1, vez = 0, aberta = false, vigia = null, pintado = "";

  // ---------- linhas ----------
  const linha = ({ frente, nome, sub = "", href, classe = "", fim = "" }, k) => `<a class="achado ${classe}" role="option" id="r-${k}" data-k="${k}" aria-selected="false" tabindex="-1" href="${esc(href || "#")}">${frente}<span><b>${nome}</b>${sub ? `<small>${sub}</small>` : ""}</span>${fim ? `<span class="fim">${fim}</span>` : ""}</a>`;
  const marca = (i) => { const s = situacaoDe(i); return s.sev ? losango(s.risco, s.sev, s.prev ? "prev" : "") : ico("pino"); };
  const situ = (i) => { const s = situacaoDe(i); return s.sev ? `<span class="so-leitor">. ${esc(s.texto)}</span>` : ""; };
  const deUf = (u) => ({ nome: esc(L.NOME_UF[u]), sub: `Estado, ${municipios(L.daUf(u).length)}`, frente: ico("mapa"), href: L.caminhoUf(u) });
  const deMun = (i, q = "") => ({ nome: q ? B.realce(L.nome(i), q) : esc(L.nome(i)), sub: `${esc(L.NOME_UF[L.uf(i)])}${situ(i)}`, frente: marca(i), href: L.caminho(i), fim: L.hab(i) >= 1e6 ? (L.hab(i) / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi hab." : L.hab(i) >= 1e4 ? num(L.hab(i) / 1e3) + " mil hab." : "" });
  const deLugar = (r, q) => ({ nome: B.realce(r.nome, q), sub: esc(B.localDe(r)) + situ(r.i), frente: marca(r.i), href: `${L.caminho(r.i)}/${L.slug(r.nome)}` });
  const dePonto = (p) => ({ nome: esc(p.nome), sub: esc(p.onde), frente: ico("pino"), ponto: p, href: "#endereco" });
  const deSalvo = (l) => { const i = L.posicao(l.c); return { nome: esc(nomeLugar(l)), sub: esc(situacaoDe(i).texto), frente: marca(i), href: hrefLugar(l) }; };

  function mostra(grupos, { nota = "", ocupado = false } = {}) { // grupos: [[título, [linhas], classe], ...]
    itens = []; let h = "";
    grupos.filter((g) => g && g[1].length).forEach(([t, l, classe = ""], n) => {
      h += `<div role="group"${t ? ` aria-labelledby="g-${n}"` : ' aria-label="Resultados"'}${classe ? ` class="${classe}"` : ""}>${t ? `<h2 id="g-${n}">${t}</h2>` : ""}${l.map((x) => { itens.push(x); return linha(x, itens.length - 1); }).join("")}</div>`;
    });
    h += nota; if (h !== pintado) { caixa.innerHTML = pintado = h; sel = -1; campo.removeAttribute("aria-activedescendant"); }
    caixa.setAttribute("aria-busy", ocupado); const n = itens.length; diz.textContent = ocupado || !campo.value.trim() ? "" : n ? `${n} ${n === 1 ? "resultado" : "resultados"}` : "Nenhum resultado";
  }
  function vazia() {
    const meus = Dados.meusLugares().filter((x) => L.posicao(x.c) >= 0), igual = (a, b) => a.c === b.c && (a.s || "") === (b.s || ""), vistos = Dados.ultimos().filter((x) => L.posicao(x.c) >= 0 && !meus.some((m) => igual(m, x))).slice(0, 4);
    mostra([["", [{ nome: "Usar minha localização", sub: "Fica só no seu aparelho", frente: ico("mira"), classe: "azul", faz: localiza }]], ["Meus lugares", meus.map(deSalvo)], ["Vistos por último", vistos.map(deSalvo)],
      ["Estados", L.UFS.slice().sort((a, b) => L.NOME_UF[a].localeCompare(L.NOME_UF[b], "pt-BR")).map((u) => ({ nome: esc(L.NOME_UF[u]), frente: "", href: L.caminhoUf(u) })), "estados"]]);
  }

  // ---------- o que procurar ----------
  const guiasPara = (n) => Object.entries(SINONIMOS).filter(([, s]) => bate(s, n) || (n.includes(" ") && s.includes(n))).map(([r]) => ({ nome: esc(GUIA[r].titulo), sub: "O que fazer", frente: ico(r), href: linkGuia(r) }));
  const fonesPara = (n) => Object.entries(PALAVRAS_FONE).filter(([, s]) => bate(s, n) || (n.length > 5 && s.includes(n))).map(([f]) => ({ nome: `${f}, ${FONES[f].nome}`, sub: esc(FONES[f].quando), frente: ico(FONES[f].ico), classe: "azul", href: "tel:" + f }));
  async function procura() {
    const q = campo.value, eu = ++vez, vale = () => eu === vez && aberta, c = B.interpreta(q); limpa.hidden = !q;
    if (!L.pronto()) { caixa.innerHTML = pintado = `<p class="nota">Carregando os municípios.</p>`; await Dados.base().catch(() => {}); if (!vale() || !L.pronto()) return; return procura(); }
    if (c.tipo === "vazio") return vazia();
    if (c.tipo === "cep") return porCep(c.cep, vale);
    if (c.tipo === "ponto") return mostra([["", [{ nome: `${c.lat.toLocaleString("pt-BR")}, ${c.lon.toLocaleString("pt-BR")}`, sub: "Abrir este ponto do mapa", frente: ico("pino"), ponto: { lon: c.lon, lat: c.lat, nome: "Ponto no mapa" }, href: "#ponto" }]]]);
    const n = c.n, a = B.cidades(c, perto()), g = guiasPara(n), f = fonesPara(n), forte = g.some((x) => normaliza(x.nome) === n) || Object.values(SINONIMOS).some((s) => s.split(" ").includes(n)), end = [{ nome: `Procurar o endereço “${esc(q.trim())}”`, sub: "Rua, avenida, praça ou ponto conhecido", frente: ico("busca"), classe: "azul", faz: porEndereco, fica: true }];
    const pinta = (l, ocupado) => { const r = l.slice(0, 14).map((x) => (x.tipo === "uf" ? deUf(x.u) : x.tipo === "mun" ? deMun(x.i, q) : deLugar(x, q))), guia = ["O que fazer", g], fone = ["Telefone", f], ender = ["Endereço", end];
      mostra(c.rua ? [ender, ["", r], guia, fone] : forte || f.length ? [fone, guia, ["Lugares", r], ender] : [["", r], guia, fone, ender], { ocupado, nota: !ocupado && !r.length && !g.length && !f.length && !c.rua ? `<p class="nota">Nenhum município, bairro ou povoado com esse nome. Confira a grafia ou procure como endereço.</p>` : "" }); };
    pinta(a, true);
    let b = []; try { b = await Dados.lugares.procura(c, perto()); } catch (e) { /* sem rede: ficam os municípios, que já estão no aparelho */ }
    if (vale()) pinta(B.junta(a, b), false);
  }
  async function porCep(cep, vale) {
    mostra([], { nota: `<p class="nota">Procurando o CEP ${cep.slice(0, 5)}-${cep.slice(5)}.</p>`, ocupado: true }); let r = null, erro = false; try { r = await Dados.cep(cep); } catch (e) { erro = true; }
    if (!vale()) return; if (!r || r.i < 0) return mostra([], { nota: `<p class="nota">${erro ? "A consulta de CEP não respondeu. Procure pelo nome do bairro ou da cidade." : "Esse CEP não existe. Confira os números."}</p>` });
    const s = r.bairro ? L.slug(r.bairro) : "", b = s ? await Dados.lugares.acha(r.i, s).catch(() => null) : null; if (!vale()) return; const rua = [r.rua, r.bairro].filter(Boolean).join(", "), l = [];
    if (r.lat) l.push({ ...dePonto({ nome: r.rua || r.bairro || "CEP " + cep, onde: [r.bairro, L.nomeCompleto(r.i)].filter(Boolean).join(", "), lon: r.lon, lat: r.lat, aprox: true }), href: L.caminho(r.i) }); else if (b) l.push({ nome: esc(b.nome), sub: esc([r.rua, L.nomeCompleto(r.i)].filter(Boolean).join(", ")), frente: marca(r.i), href: `${L.caminho(r.i)}/${s}` });
    l.push({ ...deMun(r.i), sub: esc(l.length || !rua ? L.NOME_UF[L.uf(r.i)] : `${rua}. ${L.NOME_UF[L.uf(r.i)]}`) }); mostra([["", l]]);
  }
  async function porEndereco() {
    const q = campo.value.trim(), eu = ++vez, p = perto(); mostra([], { nota: `<p class="nota">Procurando o endereço.</p>`, ocupado: true }); let l = null; try { l = await Dados.enderecos(q, ...(p || [])); } catch (e) { /* diz abaixo */ }
    if (eu !== vez || !aberta) return; const credito = `<p class="nota">Endereços do ${fora("https://www.openstreetmap.org/copyright", "OpenStreetMap")}, procurados pelo Photon.</p>`;
    mostra([["Endereços", (l || []).map(dePonto)]], { nota: l && l.length ? credito : `<p class="nota">${l ? "Endereço não encontrado. Escreva a rua e a cidade, como “Rua da Praia, Porto Alegre”." : "A busca de endereços não respondeu. Tente pelo nome do bairro."}</p>` });
  }

  // ---------- escolher ----------
  async function escolhe(k) {
    const x = itens[k]; if (!x) return;
    if (x.faz) { if (!x.fica) fecha(); return x.faz(); }
    if (x.href.startsWith("tel:")) { fecha(); location.href = x.href; return; }
    if (x.ponto) { diz.textContent = "Abrindo"; const p = x.ponto; let i = -1; try { i = await Dados.municipioEm(p.lon, p.lat); } catch (e) { /* sem a malha do estado */ } if (i < 0) { mostra([], { nota: `<p class="nota">Esse ponto não fica em nenhum município do Brasil.</p>` }); return; } fecha(); return vai(L.caminho(i), { ponto: { ...p, onde: p.onde || L.nomeCompleto(i) } }); }
    fecha(); vai(x.href);
  }
  function marcaSel(k) {
    const l = $$(".achado", caixa); if (!l.length) return; sel = (k + l.length) % l.length; l.forEach((e, n) => e.setAttribute("aria-selected", n === sel)); l[sel].scrollIntoView({ block: "nearest" }); campo.setAttribute("aria-activedescendant", l[sel].id);
  }

  // ---------- abrir e fechar ----------
  function abre(foca = true) {
    if (foca && document.activeElement !== campo) campo.focus({ preventScroll: true }); if (aberta) return; aberta = true; raiz.classList.add("buscando"); campo.setAttribute("aria-expanded", "true"); caixa.scrollTop = 0; procura(); Dados.lugares.pegaIndice().catch(() => {}); aoMudar(true);
    if (window.CloseWatcher) try { vigia = new CloseWatcher(); vigia.onclose = () => { vigia = null; fecha(); }; } catch (e) { vigia = null; } // o voltar do Android fecha a busca em vez de sair da página
  }
  function fecha() {
    if (!aberta) return; aberta = false; vez++; raiz.classList.remove("buscando"); campo.setAttribute("aria-expanded", "false"); campo.removeAttribute("aria-activedescendant"); campo.value = ""; limpa.hidden = true; campo.blur(); if (vigia) { const v = vigia; vigia = null; v.destroy(); } aoMudar(false);
  }
  campo.addEventListener("focus", () => abre(false)); campo.addEventListener("click", () => abre(false));
  campo.addEventListener("input", () => { abre(false); procura(); });
  campo.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!aberta) abre(); else marcaSel(sel < 0 ? (e.key === "ArrowDown" ? 0 : -1) : sel + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (itens.length && campo.value.trim()) escolhe(Math.max(0, sel)); else if (sel >= 0) escolhe(sel); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (campo.value) { campo.value = ""; procura(); } else fecha(); }
    else if (e.key === "Tab" && aberta) fecha();
  });
  caixa.addEventListener("click", (e) => { const a = e.target.closest(".achado"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; const x = itens[+a.dataset.k]; if (!x) return; e.preventDefault(); e.stopPropagation(); escolhe(+a.dataset.k); });
  caixa.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.target.closest(".achado")) e.preventDefault(); }); // o clique não tira o foco do campo
  caixa.addEventListener("touchmove", () => { if (document.activeElement === campo) campo.blur(); }, { passive: true }); // rolar a lista guarda o teclado
  limpa.addEventListener("click", () => { campo.value = ""; campo.focus(); procura(); });
  document.addEventListener("pointerdown", (e) => { if (aberta && lateral.matches && !e.target.closest(".topo, .achados")) fecha(); });
  return { abre, fecha, get aberta() { return aberta; }, renova: () => { if (aberta) procura(); } };
}
