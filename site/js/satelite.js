// Nuvens vistas do espaço: imagens infravermelhas do satélite GOES-19, servidas pela NASA (GIBS), com um controle para ver as últimas 4 horas.
// Ao abrir só vem a imagem mais nova. As outras são baixadas quando a pessoa pede o movimento ou arrasta o controle.
import * as Q from "./quando.js";
import { ico } from "./icones.js";
import { nuvemDe, degrade } from "./ceu.js";
import { $ } from "./tela.js";

const BASE = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/", CAMADA = "GOES-East_ABI_Band13_Clean_Infrared/default/", GRADE = "GoogleMapsCompatible_Level6";
const QUANTAS = 9, PASSO = 30 * Q.MIN, RITMO = 560, PAUSA = 1500, VALE = 8 * Q.MIN; // 9 imagens, uma a cada meia hora

export function instantes(xml) { // lista de horários que a NASA publica ("início/fim/PT10M,..."): tem buracos, por isso nunca se soma 10 minutos no escuro
  const faixas = (/<(?:\w+:)?Domain>([^<]+)</.exec(xml) || [])[1] || "", ms = (s) => Date.parse(s.length === 10 ? s + "T00:00:00Z" : s), l = [];
  for (const f of faixas.split(",")) { const [a, b, p] = f.trim().split("/"); if (!a) continue; const m = /^PT(\d+)M$/.exec(p || ""), passo = m ? m[1] * Q.MIN : Q.DIA; for (let t = ms(a); t <= ms(b || a); t += passo) l.push(t); }
  return l;
}
export function escolhe(todos, n = QUANTAS, passo = PASSO) { // a mais nova e, antes dela, uma a cada meia hora; onde falta imagem vale a mais próxima, sem repetir
  const fim = todos[todos.length - 1], l = []; if (!fim) return l;
  for (let k = 0; k < n; k++) { const quer = fim - k * passo, t = todos.reduce((m, x) => (Math.abs(x - quer) < Math.abs(m - quer) ? x : m), fim); if (Math.abs(t - quer) <= passo / 2 && !l.includes(t)) l.unshift(t); }
  return l;
}
const iso = (t) => new Date(t).toISOString().slice(0, 19) + "Z", dia = (t) => new Date(t).toISOString().slice(0, 10);
export const pedido = (agora) => `${BASE}1.0.0/${CAMADA}${GRADE}/all/${dia(agora - Q.DIA)}--${dia(agora + Q.DIA)}.xml`; // o fim é amanhã: a NASA lê a data como meia-noite UTC, e pedindo até hoje a lista parava às 21h de Brasília da véspera

export function criaNuvens() {
  let mapa = null, posto = "", horas = [], k = 0, lido = 0, lendo = null, relogio = 0, tocando = false, erro = false, fuso = -3, chegaram = 0; const els = new Set();
  const cada = (faz) => { for (const el of els) if (el.isConnected) faz(el); else els.delete(el); };
  function mostra() {
    const fim = horas.length - 1, t = horas[k], faltam = tocando && chegaram < horas.length;
    const diz = erro ? "As imagens do satélite não responderam. Tentando de novo em instantes." : !mapa ? "Preparando o mapa." : !horas.length ? "Buscando a imagem mais nova." : faltam ? `Carregando ${chegaram} de ${horas.length} imagens` : `Imagem das ${Q.hora(t, fuso)}${Q.diaDe(t, fuso) === Q.diaDe(Date.now(), fuso) ? "" : " de " + Q.dia(t, fuso)}, ${Q.ha(t)}`;
    cada((el) => {
      const b = $("button", el), r = $("input", el); if (b.getAttribute("aria-pressed") !== String(tocando)) { b.setAttribute("aria-pressed", tocando); b.innerHTML = ico(tocando ? "pausa" : "play"); b.setAttribute("aria-label", tocando ? "Parar" : "Ver as últimas 4 horas em movimento"); } b.disabled = r.disabled = !horas.length || !mapa;
      r.max = Math.max(1, fim); if (+r.value !== k) r.value = k; r.style.setProperty("--p", fim > 0 ? k / fim : 1); r.setAttribute("aria-valuetext", horas.length ? Q.hora(t, fuso) : ""); const [a, z] = $(".nuvem-horas", el).children; a.textContent = horas.length ? Q.hora(horas[0], fuso) : ""; z.textContent = horas.length ? Q.hora(horas[fim], fuso) : "";
      const p = $(".nuvem-diz", el); if (p.textContent !== diz) p.textContent = diz;
    });
  }
  function noMapa() { // põe no mapa a lista atual, se ainda não estiver lá
    const chave = horas.join(); if (!mapa || !horas.length || posto === chave) return; posto = chave;
    mapa.quadros(horas.map((t) => ({ id: "nuvem" + t, url: `${BASE}${CAMADA}${iso(t)}/${GRADE}/{z}/{y}/{x}.png`, zoom: 6, faz: nuvemDe }))); mapa.mostraQuadro(k);
  }
  function le() { // horários novos: a NASA publica uma imagem a cada 10 minutos, com cerca de meia hora de atraso
    if (lendo || Date.now() - lido < VALE) return lendo; const url = pedido(Date.now()), c = new AbortController(), prazo = setTimeout(() => c.abort(), 15000);
    return (lendo = fetch(url, { signal: c.signal }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then((x) => { const novas = escolhe(instantes(x)); if (!novas.length) throw new Error("sem horário"); const noFim = k >= horas.length - 1; lido = Date.now(); erro = false; if (novas.join() !== horas.join()) { para(false); horas = novas; k = noFim ? horas.length - 1 : Math.min(k, horas.length - 1); } }).catch(() => { erro = !horas.length; lido = Date.now() - VALE + 45e3; }).finally(() => { clearTimeout(prazo); lendo = null; noMapa(); mostra(); }));
  }
  function para(diz = true) { clearTimeout(relogio); tocando = false; if (diz) mostra(); }
  function toca() {
    tocando = true; chegaram = 0; const t0 = Date.now(); for (let n = 0; n < horas.length; n++) mapa.carrega(n);
    const espera = () => { if (!tocando || !mapa) return; chegaram = horas.filter((_, n) => mapa.carregou(n)).length; mostra(); if (chegaram === horas.length || Date.now() - t0 > 20000) { chegaram = horas.length; k = horas.length - 1; return anda(); } relogio = setTimeout(espera, 150); };
    const anda = () => { if (!tocando || !mapa) return; k = (k + 1) % horas.length; mapa.mostraQuadro(k, true); mostra(); relogio = setTimeout(anda, k === horas.length - 1 ? PAUSA : RITMO); }; espera();
  }
  function monta(el) {
    el.innerHTML = `<div class="nuvem"><button type="button" class="nuvem-toca" aria-pressed="false" aria-label="Ver as últimas 4 horas em movimento">${ico("play")}</button><div class="nuvem-regua"><input type="range" min="0" max="1" step="1" value="1" aria-label="Horário da imagem do satélite" data-f="nuvem"><div class="nuvem-horas" aria-hidden="true"><span></span><span></span></div></div></div><p class="estado nuvem-diz" role="status"></p><div class="ceu-escala" data-camada="nuvens" role="img" aria-label="Escala de cores: branco é nuvem alta, roxo é nuvem de temporal, com o topo abaixo de 50 graus negativos."><i style="background-image:${degrade()}"></i><span>Nuvem baixa</span><span>Nuvem alta</span><span>Nuvem de temporal</span></div>`;
    $("button", el).addEventListener("click", () => (tocando ? para() : toca())); $("input", el).addEventListener("input", (e) => { para(false); k = +e.target.value; mapa.carrega(k); mapa.mostraQuadro(k); mostra(); });
  }
  return {
    liga(novos, m, f = -3) { fuso = f; for (const el of novos) if (!els.has(el)) { els.add(el); monta(el); } if (mapa !== m) { mapa = m; posto = ""; } le(); noMapa(); mostra(); }, // pode ser chamado a cada pintura: só faz o que falta
    desliga() { para(false); if (mapa && posto) mapa.quadros([]); posto = ""; if (horas.length) k = horas.length - 1; }, // a pessoa trocou de camada
    solta() { para(false); mapa = null; posto = ""; mostra(); }, // o mapa caiu: espera o próximo
  };
}
