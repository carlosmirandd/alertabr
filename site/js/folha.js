// A folha do celular em pé: sobe de baixo e para em três alturas (espiando, na metade e cheia).
// Quem move é a rolagem do próprio navegador, com encaixe por CSS: nada de arrastar feito à mão. Em telas largas o mesmo elemento é uma coluna comum.
import { $, lateral, calmo } from "./tela.js";

const raiz = document.documentElement;
export function criaFolha(el, { aoParar = () => {} } = {}) {
  const corpo = $(".folha-corpo", el), vao = $(".folha-vao", el), meio = $(".p1", el);
  let quadro = 0, relogio = 0, tocando = false, parada = 0, guardada = null, indo = 0;
  const viva = () => !el.hidden && !lateral.matches;
  const cheia = () => vao.offsetHeight, alturas = () => [0, meio.offsetTop, cheia()];
  const visivel = () => Math.min(el.clientHeight, el.clientHeight - cheia() + el.scrollTop); // quanto da folha aparece, em px

  function medidas() { // o resto da tela acompanha: botões do mapa sobem junto, o topo sai quando a folha chega nele
    if (el.hidden) return; if (lateral.matches) { raiz.classList.remove("alta", "meia"); raiz.style.removeProperty("--folha"); return; }
    const v = visivel(), sobra = el.clientHeight - v; raiz.style.setProperty("--folha", Math.round(v) + "px"); raiz.classList.toggle("meia", sobra < 236); raiz.classList.toggle("alta", sobra < 112);
  }
  function rolou() {
    quadro = 0; if (!viva()) return; const t = el.scrollTop, c = cheia();
    if (el.classList.contains("lendo") && !tocando && t < c - 1) { el.scrollTop = c; el.classList.remove("lendo"); } // o embalo da leitura para no topo: não derruba a folha
    else if (t > c + 2) el.classList.add("lendo"); // dentro do texto o encaixe fica desligado
    medidas(); clearTimeout(relogio); relogio = setTimeout(parou, 140);
  }
  function parou() {
    if (tocando || !viva()) return; const t = el.scrollTop, hs = alturas();
    if (el.classList.contains("lendo")) { if (t >= hs[2] - 1) { parada = 2; return aoParar(visivel()); } el.classList.remove("lendo"); }
    parada = hs.reduce((m, h, k) => (Math.abs(h - t) < Math.abs(hs[m] - t) ? k : m), 0); indo = 0; aoParar(visivel());
  }
  el.addEventListener("scroll", () => { quadro ||= requestAnimationFrame(rolou); }, { passive: true });
  el.addEventListener("touchstart", () => { tocando = true; }, { passive: true });
  for (const e of ["touchend", "touchcancel"]) el.addEventListener(e, (x) => { if (!x.touches.length) { tocando = false; clearTimeout(relogio); relogio = setTimeout(parou, 160); } }, { passive: true });

  const f = {
    el, corpo, get parada() { return parada; }, visivel: () => (viva() ? visivel() : 0),
    vai(k, suave = true) { // 0 espiando, 1 metade, 2 cheia
      if (el.hidden) return; if (lateral.matches) { el.scrollTo({ top: 0, behavior: suave && !calmo() ? "smooth" : "instant" }); return; }
      parada = k; el.classList.remove("lendo"); el.scrollTo({ top: alturas()[k], behavior: suave && !calmo() ? "smooth" : "instant" }); if (!suave || calmo()) { medidas(); aoParar(visivel()); } else indo = k;
    },
    alterna: () => f.vai(parada === 0 ? 1 : parada === 1 ? 2 : 0),
    mede() { // a espiada mostra o cabeçalho, as abas e a situação (data-espia); numa aba sem ela, só o começo do texto
      if (!viva() || el.scrollTop > meio.offsetTop + 4) return; const s = $(".miolo", corpo), a = $(".painel:not([hidden])", s) || s, m = $("[data-espia]", a), topo = corpo.getBoundingClientRect().top;
      const pe = m ? m.getBoundingClientRect().bottom + 14 : $(".cabeca", corpo).getBoundingClientRect().bottom + 66, h = Math.round(Math.min(innerHeight * 0.46, Math.max(180, innerHeight - 330), Math.max(132, pe - topo)));
      if (Math.abs(h - (parseFloat(el.style.getPropertyValue("--espia")) || 0)) > 1) { el.style.setProperty("--espia", h + "px"); if (parada === 1 && !tocando) el.scrollTop = meio.offsetTop; medidas(); aoParar(visivel()); }
    },
    topo() { // trocou de aba: a leitura recomeça do alto. No celular a folha fica na altura em que estava, ou sobe se só espiava
      if (el.hidden) return; if (lateral.matches) { el.scrollTop = 0; return; } if (parada === 0) return f.vai(1); if (el.scrollTop > cheia()) { el.classList.remove("lendo"); el.scrollTop = cheia(); medidas(); }
    },
    guarda() { guardada = { t: el.scrollTop, parada }; },
    volta() { if (guardada) { el.classList.toggle("lendo", viva() && guardada.t > cheia() + 2); el.scrollTop = guardada.t; parada = guardada.parada; } medidas(); if (viva()) aoParar(visivel()); },
    ajusta() { if (el.hidden) return; if (lateral.matches) { el.classList.remove("lendo"); medidas(); aoParar(0); } else f.vai(parada, false); }, // girou ou mudou de tamanho
    medidas,
  };
  return f;
}
