// Mapa de pontos: um ponto por município, sobre o contorno do Brasil que já vem na página.
// Aparece na hora, enquanto o mapa de verdade não carrega; se nenhum dos dois mapas puder abrir, é ele que fica (dá para arrastar, ampliar e tocar num município).
import * as L from "./lugares.js";
import * as Rios from "./rios.js";
import * as Tremores from "./tremores.js";
import { mx, my, caixaDoAlvo, classes, paleta } from "./mapa-comum.js";
import { cor } from "./tela.js";

const V = { x0: mx(-74.1), y0: my(5.4), l: mx(-34.6) - mx(-74.1) }; // viewBox do contorno: 1000 = largura V.l
export function criaPontinhos(cv, svg, { aoEscolher = () => {} } = {}) {
  const ctx = cv.getContext("2d"), px = [], py = []; let cena = null, v = null, W = 0, H = 0, vivo = true, anim = 0, pal = {}, preso = null;
  const tema = () => { pal = {}; for (const c of ["avisos", "fogo", "enchentes", "nuvens", "tremores"]) pal[c] = paleta(c); pal.fio = cor("costa"); pal.tinta = cor("rotulo"); pal.halo = cor("halo"); pal.azul = cor("elo"); }; tema();
  function tamanho() { const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); if (v) desenha(); }
  const tela = (x, y) => [(x - v.x) * v.e + W / 2, (y - v.y) * v.e + H / 2];
  function desenha() {
    if (!vivo || !v) return; const [cx, cy] = tela(V.x0, V.y0); Object.assign(svg.style, { left: cx + "px", top: cy + "px", width: V.l * v.e + "px" });
    ctx.clearRect(0, 0, W, H); if (!cena || !L.pronto()) return;
    if (!px.length) for (let i = 0; i < L.total(); i++) { const [lo, la] = L.sede(i); px.push(mx(lo)); py.push(my(la)); }
    const k = classes(cena, true), cores = pal[cena.camada], r = Math.max(1.35, Math.min(9, v.e / 5200)), quem = cena.i >= 0 ? null : cena.u;
    for (let n = 0; n <= cores.length; n++) { // do mais fraco ao mais forte: o grave fica por cima
      ctx.beginPath(); const raio = n ? r * 1.25 : r * 0.8;
      for (let i = 0; i < k.length; i++) { if (k[i] !== n || (quem && L.uf(i) !== quem)) continue; const x = (px[i] - v.x) * v.e + W / 2, y = (py[i] - v.y) * v.e + H / 2; if (x < -9 || y < -9 || x > W + 9 || y > H + 9) continue; ctx.moveTo(x + raio, y); ctx.arc(x, y, raio, 0, 7); }
      ctx.fillStyle = n ? cores[n - 1] : pal.fio; ctx.globalAlpha = n ? 1 : 0.45; ctx.fill();
    }
    ctx.globalAlpha = 1; const bola = (lon, lat, raio, c) => { const [x, y] = tela(mx(lon), my(lat)); ctx.beginPath(); ctx.arc(x, y, raio, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = pal.halo; ctx.stroke(); };
    if (cena.camada === "tremores") for (const t of Tremores.todos()) bola(t.lon, t.lat, 3 + t.mag * 2, pal.tinta);
    if (cena.camada === "enchentes") for (const e of Rios.fora()) bola(e.lon, e.lat, 6, pal.avisos[Rios.COR[e.sit] - 1]);
    if (cena.i >= 0) { const p = cena.ponto || L.sede(cena.i), [x, y] = tela(mx(p[0]), my(p[1])); ctx.beginPath(); ctx.arc(x, y, Math.max(11, r * 1.9), 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = pal.tinta; ctx.stroke(); }
    if (cena.eu) bola(cena.eu[0], cena.eu[1], 7, pal.azul);
  }
  function para(b, f) { // enquadra uma caixa no pedaço livre da tela
    const x0 = mx(b[0]), x1 = mx(b[2]), y0 = my(b[3]), y1 = my(b[1]), e = Math.min((W - f.left - f.right) / (x1 - x0), (H - f.top - f.bottom) / (y1 - y0), 512 * 2 ** 9);
    return { e, x: (x0 + x1) / 2 + (f.right - f.left) / 2 / e, y: (y0 + y1) / 2 + (f.bottom - f.top) / 2 / e };
  }
  function anda(alvo, ms) {
    cancelAnimationFrame(anim); if (!v || !ms) { v = alvo; return desenha(); } const de = v, t0 = performance.now();
    const passo = (t) => { const p = Math.min(1, (t - t0) / ms), s = 1 - (1 - p) ** 3, e = de.e * (alvo.e / de.e) ** s, q = alvo.e === de.e ? s : (1 / de.e - 1 / e) / (1 / de.e - 1 / alvo.e); v = { e, x: de.x + (alvo.x - de.x) * q, y: de.y + (alvo.y - de.y) * q }; desenha(); if (p < 1 && vivo) anim = requestAnimationFrame(passo); }; anim = requestAnimationFrame(passo);
  }
  cv.addEventListener("pointerdown", (e) => { if (!v) return; preso = { x: e.clientX, y: e.clientY, vx: v.x, vy: v.y, foi: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (!preso) return; const dx = e.clientX - preso.x, dy = e.clientY - preso.y; if (Math.hypot(dx, dy) > 6) preso.foi = true; if (preso.foi) { cancelAnimationFrame(anim); v = { ...v, x: preso.vx - dx / v.e, y: preso.vy - dy / v.e }; desenha(); } });
  cv.addEventListener("pointerup", (e) => { const p = preso; preso = null; if (!p || p.foi || !px.length) return; const b = cv.getBoundingClientRect(), x = (e.clientX - b.left - W / 2) / v.e + v.x, y = (e.clientY - b.top - H / 2) / v.e + v.y; let m = -1, d = (26 / v.e) ** 2; for (let i = 0; i < px.length; i++) { const q = (px[i] - x) ** 2 + (py[i] - y) ** 2; if (q < d) { d = q; m = i; } } if (m >= 0) aoEscolher(m); });
  cv.addEventListener("pointercancel", () => { preso = null; });
  tamanho();
  return {
    pinta(c) { cena = c; desenha(); }, tema() { tema(); desenha(); }, tamanho,
    leva(a, f, { novo = true, calmo = false } = {}) { if (vivo && W) anda(para(caixaDoAlvo(a), f), calmo || !v ? 0 : novo ? 520 : 240); },
    zoom(d) { if (v) anda({ ...v, e: Math.max(W * 0.7, Math.min(512 * 2 ** 9, v.e * 2 ** d)) }, 220); },
    para() { vivo = false; cancelAnimationFrame(anim); cv.width = cv.height = 0; }, volta() { vivo = true; tamanho(); },
  };
}
