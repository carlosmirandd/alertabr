// Mapa em canvas comum, para o navegador sem WebGL: placa de vídeo desligada, PC antigo, máquina virtual, acesso remoto.
// Desenha as mesmas peças do mapa principal (a malha do IBGE que está no site, as ruas e os rios do OpenFreeMap, as áreas de risco), sem biblioteca nenhuma.
// Durante o movimento a imagem pronta é arrastada e esticada; quando o aparelho dá conta, ela é refeita a cada quadro e fica sempre nítida.
import * as L from "./lugares.js";
import * as Fogo from "./fogo.js";
import * as Rios from "./rios.js";
import * as Tremores from "./tremores.js";
import { formas, exato } from "./dados.js";
import { abreTile } from "./mvt.js";
import { classes, paleta, caixaDoAlvo, caixaDe, zoomMaximo, respiro, CALOR, pesoFoco, tamanhoFoco, rampaCalor, folgaCalor, creditos, poeDica, umOuDois, desenhaRio, desenhaPino, mx, my, CORES, PERTO, RUAS, LONGE } from "./mapa-comum.js";
import { cor, $, calmo as semMovimento } from "./tela.js";

const TAU = Math.PI * 2, LENTO = 24; // desenho que passa de 24 ms não é refeito a cada quadro
function tabelaCalor(rampa) { // 1.024 cores prontas, da densidade 0 à 1. O índice é a raiz da densidade, para sobrar passo onde há um foco só
  const t = new Uint8ClampedArray(4096), l = rampa.map(([d, c, op]) => [d, ...[1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) * op), op]); let k = 0;
  for (let n = 0; n < 1024; n++) { const d = (n / 1023) ** 2; while (k < l.length - 2 && d > l[k + 1][0]) k++; const [a, b] = [l[k], l[k + 1]], q = Math.min(1, (d - a[0]) / (b[0] - a[0])), m = a.map((x, j) => x + (b[j] - x) * q); if (m[4] > 0) for (let j = 0; j < 4; j++) t[n * 4 + j] = j < 3 ? m[j + 1] / m[4] : m[4] * 255; }
  return new Uint32Array(t.buffer);
}
const entre = (z, ...p) => { // valor entre paradas de zoom: entre(z, 5, 1, 9, 3)
  if (z <= p[0]) return p[1]; for (let k = 2; k < p.length; k += 2) if (z <= p[k]) return p[k - 1] + ((p[k + 1] - p[k - 1]) * (z - p[k - 2])) / (p[k] - p[k - 2]); return p[p.length - 1];
};
const dobra = (z, z0, a, z1, b) => (z <= z0 ? a : z >= z1 ? b : a + ((b - a) * (2 ** (z - z0) - 1)) / (2 ** (z1 - z0) - 1)); // largura de rua: dobra a cada zoom
const VIA = { motorway: 1, primary: 2, trunk: 2, secondary: 3, tertiary: 3, minor: 4, service: 4 }, LARGURA = [null, [7.5, 1, 16, 20], [7.5, 0.6, 16, 18], [9.5, 0.5, 16, 14], [12, 0.5, 16, 9]];
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, mistura = (a, b, f) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, k) => Math.round(v * f + y[k] * (1 - f))).join()})`; };
const BAIRRO = new Set(["village", "hamlet", "suburb", "quarter", "neighbourhood"]);

export async function criaMapa(el, { cena, alvo, folga, aoEscolher, aoEstado, aoSetor = () => {}, dica = () => "", dens = 0 }) { // dens = pontos por pixel, quando não é a tela que manda (cartão de compartilhar)
  const tela = document.createElement("canvas"), g = tela.getContext("2d"), folha = document.createElement("canvas"), baixo = folha.getContext("2d", { alpha: false }), folha2 = document.createElement("canvas"), alto = folha2.getContext("2d"), misto = document.createElement("canvas"), fusao = misto.getContext("2d"), prova = document.createElement("canvas").getContext("2d"), caixaDica = $(".dica", el), credito = $(".credito", el);
  tela.className = "plano"; tela.tabIndex = 0; tela.setAttribute("role", "region"); tela.setAttribute("aria-label", "Mapa. Setas movem, mais e menos mudam o zoom, Enter abre o município do centro."); $(".gl", el).replaceChildren(tela);
  let f = baixo; // onde se desenha agora. Com as nuvens ligadas, o chão vai na folha de baixo e as linhas e letras na de cima: as nuvens passam no meio sem refazer nenhuma das duas
  let c = cena, C = {}, pal = [], k = new Uint8Array(L.total()), versao = 0, W = 0, H = 0, d = 1, v = null, solto = false; // v = centro (Mercator de 0 a 1) e zoom, na escala do MapLibre
  let sel = null, selPosta = -1, setores = [], setoresDe = null, marcas = [], vizinhos = null, acesa = -1, comRuas = false, ceu = { lista: [], on: -1, de: -1, t0: 0 };
  const cores = () => { el.dataset.camada = c.camada; for (const n of CORES) C[n] = cor(n, el); }; cores();
  const escala = (z = v.z) => 512 * 2 ** z, prende = (q) => ({ x: Math.max(0.2, Math.min(0.46, q.x)), y: Math.max(0.42, Math.min(0.64, q.y)), z: Math.max(LONGE, Math.min(16.5, q.z)) });

  // ---------- tiles ----------
  const pena = (p, b) => ({ moveTo(x, y) { p.moveTo(x, y); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }, lineTo(x, y) { p.lineTo(x, y); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }, closePath() { p.closePath(); } });
  function fazMun(buf) { // malha do site: um desenho por município, mais os riscos das divisas
    const t = abreTile(buf, ["mun", "lim"]), T = { ext: (t.mun || t.lim || {}).ext || 4096, mun: [], terra: new Path2D(), lim: [0, 1, 2, 3].map(() => new Path2D()), uf: {}, versao: -1, cores: [], veuDe: -1, veu: null };
    if (t.mun) for (const o of t.mun.f) { const i = L.posicao(o.id); if (i < 0 || o.t !== 3) continue; const p = new Path2D(), b = [1e9, 1e9, -1e9, -1e9]; t.mun.traca(o, pena(p, b)); T.mun.push({ i, p, b }); T.terra.addPath(p); }
    if (t.lim) for (const o of t.lim.f) { t.lim.traca(o, T.lim[o.p.t]); for (const u of [o.p.a, o.p.b]) if (u) t.lim.traca(o, (T.uf[u] ||= new Path2D())); } return T;
  }
  function fazRuas(buf) { // ruas, rios e bairros (esquema OpenMapTiles)
    const t = abreTile(buf, ["water", "waterway", "transportation", "transportation_name", "place", "building"]), T = { ext: 4096, agua: new Path2D(), rio: new Path2D(), corrego: new Path2D(), casa: new Path2D(), via: [0, 1, 2, 3, 4].map(() => new Path2D()), nomes: [], linhas: [] };
    const linha = (cam, o, rio) => { const n = o.p["name:pt"] || o.p.name; if (!n) return; let l = null; cam.traca(o, { moveTo(x, y) { l = [[x, y]]; T.linhas.push({ n, l, rio }); }, lineTo(x, y) { l.push([x, y]); }, closePath() {} }); };
    if (t.water) for (const o of t.water.f) if (o.t === 3 && o.p.brunnel !== "tunnel") t.water.traca(o, T.agua);
    if (t.waterway) for (const o of t.waterway.f) { if (o.t !== 2) continue; t.waterway.traca(o, o.p.class === "river" ? T.rio : T.corrego); if (o.p.class === "river") linha(t.waterway, o, true); }
    if (t.transportation) for (const o of t.transportation.f) if (o.t === 2 && VIA[o.p.class]) t.transportation.traca(o, T.via[VIA[o.p.class]]);
    if (t.transportation_name) for (const o of t.transportation_name.f) if (o.t === 2) linha(t.transportation_name, o, false);
    if (t.building) for (const o of t.building.f) if (o.t === 3) t.building.traca(o, T.casa);
    if (t.place) for (const o of t.place.f) if (BAIRRO.has(o.p.class)) t.place.traca(o, { moveTo: (x, y) => T.nomes.push({ x, y, n: o.p["name:pt"] || o.p.name || "", r: o.p.rank || 99 }), lineTo() {}, closePath() {} });
    T.nomes.sort((a, b) => a.r - b.r); return T;
  }
  const MUN = { m: new Map(), min: 1, max: 8, url: (z, x, y) => `/malha/${z}/${x}/${y}.pbf`, faz: fazMun, caixa: [mx(-74.2), my(5.4), mx(-28.6), my(-34)] }, OFM = { m: new Map(), min: 7, max: 14, url: null, faz: fazRuas, caixa: [0, 0, 1, 1] };
  function pede(F, z, x, y) { // o tile guardado, ou um vazio que se preenche quando chegar
    const n = z + "/" + x + "/" + y; let T = F.m.get(n); if (T) { F.m.delete(n); F.m.set(n, T); return T; } T = { z, x, y, veio: false }; F.m.set(n, T); if (F.m.size > 110) F.m.delete(F.m.keys().next().value);
    fetch(F.url(z, x, y)).then((r) => (r.ok && !/html/.test(r.headers.get("content-type") || "") ? r.arrayBuffer() : new ArrayBuffer(0))).then((b) => { if (b.byteLength) Object.assign(T, F.faz(b)); T.veio = true; }).catch(() => { T.veio = true; setTimeout(() => F.m.delete(n), 6000); }).then(suja); return T;
  }
  function melhores(F, z, x, y) { // enquanto o tile não chega, serve o de um zoom acima ou os de um zoom abaixo
    const T = pede(F, z, x, y); if (T.veio) return T.ext ? [T] : []; for (let s = 1; s <= 6 && z - s >= F.min; s++) { const A = F.m.get([z - s, x >> s, y >> s].join("/")); if (A && A.ext) return [A]; }
    return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => F.m.get([z + 1, 2 * x + a, 2 * y + b].join("/"))).filter((q) => q && q.ext);
  }
  const vista = (w, h) => { const E = escala(); return { E, w, h, ox: w / 2 - v.x * E, oy: h / 2 - v.y * E }; };
  function cada(x, q, F, faz) { // roda por tile à vista, já recortado e na escala dele: 1 px da tela = u unidades do tile
    const z = Math.max(F.min, Math.min(F.max, Math.floor(v.z + 1e-6))), n = 2 ** z, l = [-q.ox / q.E, -q.oy / q.E, (q.w - q.ox) / q.E, (q.h - q.oy) / q.E].map((a, j) => (j < 2 ? Math.max(a, F.caixa[j]) : Math.min(a, F.caixa[j]))), P = (a, o) => Math.round(((a / n) * q.E + o) * d);
    for (let ty = Math.floor(l[1] * n); ty <= Math.min(n - 1, Math.floor(l[3] * n)); ty++) for (let tx = Math.floor(l[0] * n); tx <= Math.min(n - 1, Math.floor(l[2] * n)); tx++) {
      const X = P(tx, q.ox), Y = P(ty, q.oy), X2 = P(tx + 1, q.ox), Y2 = P(ty + 1, q.oy);
      for (const T of melhores(F, z, tx, ty)) { const e = (q.E * d) / 2 ** T.z / T.ext; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(X, Y, X2 - X, Y2 - Y); x.clip(); x.setTransform(e, 0, 0, e, ((T.x / 2 ** T.z) * q.E + q.ox) * d, ((T.y / 2 ** T.z) * q.E + q.oy) * d); faz(T, d / e); x.restore(); }
    }
  }
  const completo = (F) => { if (!v) return false; let sim = true; const q = vista(W, H), z = Math.max(F.min, Math.min(F.max, Math.floor(v.z + 1e-6))), n = 2 ** z; for (let y = Math.floor(Math.max(F.caixa[1], -q.oy / q.E) * n); y <= Math.min(n - 1, Math.floor(Math.min(F.caixa[3], (H - q.oy) / q.E) * n)); y++) for (let x = Math.floor(Math.max(F.caixa[0], -q.ox / q.E) * n); x <= Math.min(n - 1, Math.floor(Math.min(F.caixa[2], (W - q.ox) / q.E) * n)); x++) if (!pede(F, z, x, y).veio) sim = false; return sim; };

  // ---------- contornos soltos (GeoJSON), guardados em coordenadas locais para não perder precisão perto do chão ----------
  function contorno(geo) {
    const ps = geo.type === "Polygon" ? [geo.coordinates] : geo.type === "MultiPolygon" ? geo.coordinates : []; if (!ps.length || !ps[0].length) return null; const S = 2 ** 24, ox = mx(ps[0][0][0][0]), oy = my(ps[0][0][0][1]), p = new Path2D();
    for (const q of ps) for (const anel of q) { anel.forEach(([lo, la], n) => { const x = (mx(lo) - ox) * S, y = (my(la) - oy) * S; n ? p.lineTo(x, y) : p.moveTo(x, y); }); p.closePath(); } return { p, ox, oy, S };
  }
  function solta(x, q, o, faz) { const e = (q.E * d) / o.S; x.save(); x.setTransform(e, 0, 0, e, (o.ox * q.E + q.ox) * d, (o.oy * q.E + q.oy) * d); faz(d / e); x.restore(); }

  // ---------- desenhar ----------
  let feita = null, custo = 8;
  function desenha() {
    const t0 = performance.now(), mar = custo > LENTO ? 140 : 0, w = W + 2 * mar, h = H + 2 * mar, fw = Math.round(w * d), fh = Math.round(h * d); if (folha.width !== fw || folha.height !== fh) { folha.width = fw; folha.height = fh; }
    const q = vista(w, h), z = v.z, ruas = z >= PERTO && !!OFM.url, longe = !!sel, forca = longe ? entre(z, 6, 0.6, 8, 0.36, 10, 0.2, 12, 0.13) : entre(z, 5.5, 1, 8, 0.72, 10, 0.5, 12, 0.36); feita = { ...v, w: fw / d, h: fh / d, ceu: ceu.on >= 0 }; caixas = [];
    f.globalAlpha = 1; f.setTransform(1, 0, 0, 1, 0, 0); f.fillStyle = C.agua; f.fillRect(0, 0, fw, fh); f.lineJoin = "round"; f.lineCap = "round";
    if (vizinhos && z < 12) solta(f, q, vizinhos, (u) => { f.strokeStyle = C.vizinho; f.lineWidth = dobra(z, 3, 1, 12, 330) * u; f.stroke(vizinhos.p); f.fillStyle = C.vizinho; f.fill(vizinhos.p); if (z < 7) { f.strokeStyle = C.fio; f.lineWidth = 0.7 * u; f.stroke(vizinhos.p); } });
    if (ruas) cada(f, q, OFM, (T) => { f.fillStyle = C.terra; f.fillRect(0, 0, T.ext, T.ext); }); // com a água do OpenStreetMap na tela, o fundo é terra: a costa fica exata
    cada(f, q, MUN, (T, u) => {
      f.fillStyle = C.terra; f.fill(T.terra); if (T.versao !== versao) { T.versao = versao; T.cores = pal.map(() => null); for (const o of T.mun) if (k[o.i] && !(sel && o.i === selPosta)) (T.cores[k[o.i] - 1] ||= new Path2D()).addPath(o.p); }
      T.cores.forEach((p, n) => { if (!p) return; f.fillStyle = f.strokeStyle = mistura(pal[n], C.terra, forca); f.fill(p); f.lineWidth = 0.7 * u; f.stroke(p); });
    });
    if (sel) solta(f, q, sel, () => { f.fillStyle = C.terra; f.fill(sel.p, "evenodd"); const n = k[selPosta]; if (n) { f.fillStyle = mistura(pal[n - 1], C.terra, entre(z, 5.5, 1, 8, 0.72, 10, 0.5, 12, 0.36)); f.fill(sel.p, "evenodd"); } });
    if (ruas) cada(f, q, OFM, (T, u) => {
      f.globalAlpha = entre(z, PERTO, 0.3, 8.1, 1); f.fillStyle = C.agua; f.fill(T.agua); f.globalAlpha *= 0.8; f.strokeStyle = C.costa; f.lineWidth = dobra(z, 8, 1, 14, 5) * u; f.stroke(T.rio); f.lineWidth = dobra(z, 8, 0.2, 14, 1.6) * u; f.stroke(T.corrego);
      if (z > 14) { f.globalAlpha = entre(z, 14, 0, 14.6, 0.2); f.fillStyle = C.divisa; f.fill(T.casa); } f.strokeStyle = C.papel; for (let n = 4; n > 0; n--) { const [z0, a, z1, b] = LARGURA[n]; if (z < z0) continue; f.globalAlpha = 0.93; f.lineWidth = dobra(z, z0, a, z1, b) * u; f.stroke(T.via[n]); } f.globalAlpha = 1;
    });
    if (c.camada === "fogo") calor(q);
    if (ceu.on >= 0) { if (folha2.width !== fw || folha2.height !== fh) { folha2.width = fw; folha2.height = fh; } f = alto; f.globalAlpha = 1; f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, fw, fh); f.lineJoin = f.lineCap = "round"; }
    cada(f, q, MUN, (T, u) => {
      const risco = (n, tinta, larg, op = 1) => { f.globalAlpha = op; f.strokeStyle = tinta; f.lineWidth = larg * u; f.stroke(T.lim[n]); };
      if (z >= 5) risco(1, C.fio, entre(z, 5, 0.3, 7, 0.7, 11, 1.4), entre(z, 5, 0.35, 6.5, 1)); risco(2, C.divisa, entre(z, 3, 0.7, 6, 1.2, 10, 2)); if (!ruas || z < 8.6) risco(3, C.costa, entre(z, 3, 0.8, 8, 1.3), ruas ? entre(z, PERTO, 1, 8.6, 0) : 1); f.globalAlpha = 1;
      if (c.u) { if (T.veuDe !== c.u) { T.veuDe = c.u; T.veu = new Path2D(); for (const o of T.mun) if (L.uf(o.i) !== c.u) T.veu.addPath(o.p); } f.fillStyle = C.veu; f.fill(T.veu); }
    });
    if (c.u) for (const [tinta, a, b] of [[C.papel, 3.6, 5.4], [C.tinta, 1.5, 2.4]]) cada(f, q, MUN, (T, u) => { if (T.uf[c.u]) { f.strokeStyle = tinta; f.lineWidth = entre(z, 4, a, 8, b) * u; f.stroke(T.uf[c.u]); } });
    for (const s of setores) solta(f, q, s, (u) => { f.fillStyle = f.strokeStyle = s.agua ? C["setor-agua"] : C["setor-terra"]; f.globalAlpha = s.muito ? 0.72 : 0.5; f.fill(s.p, "evenodd"); f.globalAlpha = 1; f.lineWidth = entre(z, 9, 1.2, 14, 2.4) * u; f.stroke(s.p); });
    if (sel) solta(f, q, sel, (u) => { f.strokeStyle = C.papel; f.lineWidth = entre(z, 4, 4.5, 10, 6.5) * u; f.stroke(sel.p); f.strokeStyle = C.tinta; f.lineWidth = entre(z, 4, 2, 10, 3) * u; f.stroke(sel.p); });
    f.setTransform(d, 0, 0, d, 0, 0); marca(q); letras(q, ruas); fim(q); f = baixo; custo = custo * 0.6 + (performance.now() - t0) * 0.4;
  }
  const mesa = document.createElement("canvas"); let tintas = null, tintasDe = "", mesaDe = "", cede = 1;
  function calor(q) { // mancha onde há muitos focos juntos: espalha cada foco num quadro menor, em duas passadas, e amplia com suavização
    const z = v.z, op = entre(z, ...CALOR.some); if (op <= 0 || !focos.length) return; const raio = entre(z, ...CALOR.raio), passo = Math.max(1.5, raio / 4.5), R = raio / passo, n = Math.ceil(R), w = Math.ceil(q.w / passo) + 2 * n + 1, h = Math.ceil(q.h / passo) + 2 * n + 1, chave = [v.x, v.y, z, q.w, q.h, fogoPosto, C.f4].join();
    if (chave !== mesaDe) {
      mesaDe = chave; const a = new Float32Array(w * h), b = new Float32Array(w * h), cheia = new Uint8Array(h), nu = Float32Array.from({ length: 2 * n + 1 }, (_, k) => Math.exp(-4.5 * ((k - n) / R) ** 2)), I = entre(z, ...CALOR.forca) * cede * 0.3989;
      for (const o of focos) { const x = (o.x * q.E + q.ox) / passo + n - 0.5, y = (o.y * q.E + q.oy) / passo + n - 0.5, i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) continue; const s = x - i, t = y - j, k = j * w + i; a[k] += o.p * (1 - s) * (1 - t); a[k + 1] += o.p * s * (1 - t); a[k + w] += o.p * (1 - s) * t; a[k + w + 1] += o.p * s * t; cheia[j] = cheia[j + 1] = 1; }
      for (let j = 0; j < h; j++) if (cheia[j]) for (let i = 0; i < w; i++) { const p = a[j * w + i]; if (p) for (let k = Math.max(0, i - n), f = Math.min(w - 1, i + n); k <= f; k++) b[j * w + k] += p * nu[k - i + n]; }
      a.fill(0); for (let j = 0; j < h; j++) if (cheia[j]) for (let k = Math.max(0, j - n), f = Math.min(h - 1, j + n); k <= f; k++) { const p = nu[k - j + n], de = j * w, ate = k * w; for (let i = 0; i < w; i++) a[ate + i] += b[de + i] * p; }
      if (tintasDe !== C.f4 + cede) { tintasDe = C.f4 + cede; tintas = tabelaCalor(rampaCalor(el, cede)); } if (mesa.width !== w || mesa.height !== h) { mesa.width = w; mesa.height = h; }
      const x = mesa.getContext("2d"), im = x.createImageData(w, h), px = new Uint32Array(im.data.buffer); for (let k = 0; k < px.length; k++) if (a[k] > 0) px[k] = tintas[(Math.sqrt(Math.min(1, a[k] * I)) * 1023) | 0]; x.putImageData(im, 0, 0);
    }
    f.save(); f.setTransform(d, 0, 0, d, 0, 0); f.globalAlpha = op; f.imageSmoothingEnabled = true; f.imageSmoothingQuality = "high"; f.drawImage(mesa, -n * passo, -n * passo, w * passo, h * passo); f.restore();
  }
  function marca(q) { // focos, rios e tremores
    const z = v.z, X = (o) => o.x * q.E + q.ox, Y = (o) => o.y * q.E + q.oy, dentro = (x, y) => x > -30 && y > -30 && x < q.w + 30 && y < q.h + 30, bola = (x, y, r, tinta, op, casca) => { f.beginPath(); f.arc(x, y, r, 0, TAU); f.globalAlpha = op; f.fillStyle = tinta; f.fill(); f.globalAlpha = 1; f.lineWidth = casca; f.strokeStyle = C.papel; f.stroke(); };
    if (c.camada === "fogo" && z >= CALOR.ponto[0] && focos.length) { const r = entre(z, ...CALOR.bola); f.fillStyle = C.f4; f.strokeStyle = C.papel; f.lineWidth = entre(z, 6, 0.6, 8, 1.3); f.globalAlpha = entre(z, ...CALOR.ponto); for (const o of focos) { const x = X(o), y = Y(o); if (!dentro(x, y)) continue; f.beginPath(); f.arc(x, y, r * o.g, 0, TAU); f.fill(); f.stroke(); } f.globalAlpha = 1; }
    for (const o of marcas) { const x = X(o), y = Y(o); if (!dentro(x, y)) continue; if (o.camada === "tremores") bola(x, y, (o.r = entre(o.m, 1, 4, 3, 10, 5, 22)), C.tremor, 0.62, 1.8); else if (!o.s) { if (z >= 4.6) bola(x, y, (o.r = entre(z, 4.6, 2.4, 9, 6)), C.chuva, 1, 1.5); else o.r = 0; } else { const e = entre(z, 3, 0.72, 7, 1); o.r = 15 * e; f.save(); f.translate(x, y); f.scale(e, e); desenhaRio(f, o.s, C); f.restore(); } }
  }
  function fim(q) { // o pino do endereço e o "você está aqui" ficam por cima de tudo
    const ponto = ([lon, lat]) => [mx(lon) * q.E + q.ox, my(lat) * q.E + q.oy], mesmo = c.eu && c.ponto && c.ponto[0] === c.eu[0] && c.ponto[1] === c.eu[1];
    if (c.ponto && !mesmo) { f.save(); f.translate(...ponto(c.ponto)); desenhaPino(f, C); f.restore(); }
    if (c.eu) { const [x, y] = ponto(c.eu); f.fillStyle = C.elo; f.globalAlpha = 0.2; f.beginPath(); f.arc(x, y, 18, 0, TAU); f.fill(); f.globalAlpha = 1; f.beginPath(); f.arc(x, y, 7, 0, TAU); f.fill(); f.lineWidth = 2.5; f.strokeStyle = C.papel; f.stroke(); }
  }

  // ---------- letras: o maior município escreve primeiro e ninguém escreve por cima de ninguém ----------
  let caixas = []; const ordem = Array.from({ length: L.total() }, (_, i) => i).sort((a, b) => L.hab(b) - L.hab(a)).map((i) => { const [lo, la] = L.rotulo(i); return { i, x: mx(lo), y: my(la), h: L.hab(i) || 1 }; }), medidas = new Map();
  const largura = (txt, fonte) => { const n = fonte + txt; let w = medidas.get(n); if (w == null) { f.font = fonte; w = f.measureText(txt).width; if (medidas.size > 6000) medidas.clear(); medidas.set(n, w); } return w; };
  function quebra(txt, fonte, max) { if (largura(txt, fonte) <= max) return [txt]; const l = [""]; for (const p of txt.split(" ")) { const t = l[l.length - 1] ? l[l.length - 1] + " " + p : p; if (l[l.length - 1] && largura(t, fonte) > max) l.push(p); else l[l.length - 1] = t; } return l; }
  const cabe = (b) => caixas.every((o) => b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]);
  const risca = (txt, x, y, tinta, halo) => { f.lineWidth = halo * 2; f.strokeStyle = C.halo; f.strokeText(txt, x, y); f.fillStyle = tinta; f.fillText(txt, x, y); };
  function letreiro(x, y, txt, tam, { peso = 600, tinta = C.rotulo, vao = 5, halo = 1.5, outros = true } = {}) {
    const fonte = `${peso} ${tam}px Overpass, sans-serif`, l = quebra(txt, fonte, tam * 8), w = Math.max(...l.map((t) => largura(t, fonte))), a = l.length * tam * 1.08;
    for (const dy of outros ? [0, a / 2 + 3, -a / 2 - 3] : [0]) { const b = [x - w / 2 - vao, y + dy - a / 2 - vao, x + w / 2 + vao, y + dy + a / 2 + vao]; if (!cabe(b)) continue; caixas.push(b); f.font = fonte; f.textAlign = "center"; f.textBaseline = "middle"; f.lineJoin = "round"; l.forEach((t, n) => risca(t, x, y + dy + (n - (l.length - 1) / 2) * tam * 1.08 + 1, tinta, halo)); return true; }
    return false;
  }
  function aoLongo(o, tam, tinta) { // nome de rua ou de rio escrito no trecho mais reto do meio da linha
    const fonte = `600 ${tam}px Overpass, sans-serif`, w = largura(o.n, fonte), p = o.l; let total = 0; const s = p.map((a, n) => (total += n ? Math.hypot(a[0] - p[n - 1][0], a[1] - p[n - 1][1]) : 0)); if (total < w + 12) return;
    const em = (m) => { let n = 1; while (n < s.length - 1 && s[n] < m) n++; const t = (m - s[n - 1]) / (s[n] - s[n - 1] || 1); return [p[n - 1][0] + (p[n][0] - p[n - 1][0]) * t, p[n - 1][1] + (p[n][1] - p[n - 1][1]) * t]; };
    const a = em(total / 2 - w / 2), b = em(total / 2 + w / 2), m = em(total / 2), corda = Math.hypot(b[0] - a[0], b[1] - a[1]); if (corda < w * 0.965) return; const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; if (Math.hypot(m[0] - cx, m[1] - cy) > 4) return;
    let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(r) > Math.PI / 2) r += Math.PI; const lx = Math.abs(Math.cos(r)) * w / 2 + 9, ly = Math.abs(Math.sin(r)) * w / 2 + 9, cx2 = [cx - lx, cy - ly, cx + lx, cy + ly]; if (!cabe(cx2)) return; caixas.push(cx2);
    f.save(); f.translate(cx, cy); f.rotate(r); f.font = fonte; f.textAlign = "center"; f.textBaseline = "middle"; risca(o.n, 0, 1, tinta, 1.4); f.restore(); return true;
  }
  function letras(q, ruas) {
    const z = v.z, noQuadro = (x, y) => x > -40 && y > -20 && x < q.w + 40 && y < q.h + 20;
    if (c.camada === "tremores") for (const o of marcas) { const x = o.x * q.E + q.ox, y = o.y * q.E + q.oy; caixas.push([x - o.r, y - o.r, x + o.r, y + o.r]); if (z >= 4.4 && noQuadro(x, y)) letreiro(x, y + o.r + 9, Tremores.magnitude(Tremores.todos()[o.n]), 12, { peso: 700, vao: 1, outros: false }); }
    for (const o of marcas) if (o.s) { const x = o.x * q.E + q.ox, y = o.y * q.E + q.oy; caixas.push([x - 9, y - 9, x + 9, y + 9]); }
    const sel = c.i >= 0 && z >= 4.4 ? ordem.find((o) => o.i === c.i) : null; // a cidade escolhida sempre tem nome: embaixo do contorno enquanto ela é pequena na tela, no meio dela depois
    if (sel) { const b = L.caixa(c.i), alto = my(b[3]) * q.E + q.oy, pe = my(b[1]) * q.E + q.oy; letreiro(sel.x * q.E + q.ox, pe - alto > 64 ? sel.y * q.E + q.oy : pe + 13, L.nome(c.i), Math.round(entre(z, 5, 13, 9, 15.5, 13, 18) * 2) / 2, { peso: 700, halo: 1.8 }); }
    if (z < 5.6) for (const u of L.UFS) { const [lo, la] = L.rotuloUf(u), x = mx(lo) * q.E + q.ox, y = my(la) * q.E + q.oy; if (noQuadro(x, y)) letreiro(x, y, L.SIGLA[u], Math.round(entre(z, 3, 11, 5, 15) * 2) / 2, { peso: 700, vao: 0, halo: 1.6, outros: false }); }
    if (z >= 4.8) { const min = z < 5.6 ? 9e5 : z < 6.4 ? 25e4 : z < 7.2 ? 8e4 : z < 8 ? 25e3 : 0; for (const o of ordem) { if (o.h < min) break; if (o === sel) continue; const x = o.x * q.E + q.ox, y = o.y * q.E + q.oy; if (!noQuadro(x, y)) continue; const t = entre(z, 5, o.h >= 5e5 ? 13 : 11, 9, o.h >= 5e5 ? 18 : o.h >= 1e5 ? 15 : 13, 13, o.h >= 5e5 ? 22 : 16); letreiro(x, y, L.nome(o.i), Math.round(t * 2) / 2); } }
    if (!ruas || z < 9.5) return; const linhas = [], nomes = [];
    cada(f, q, OFM, (T, u) => { const e = 1 / u, n = 2 ** T.z, bx = (T.x / n) * q.E + q.ox, by = (T.y / n) * q.E + q.oy; for (const o of T.nomes) nomes.push({ x: bx + o.x * e, y: by + o.y * e, n: o.n, r: o.r }); for (const o of T.linhas) if (o.rio || z >= 13.2) linhas.push({ n: o.n, rio: o.rio, l: o.l.map(([x, y]) => [bx + x * e, by + y * e]) }); });
    if (z >= 10.5) for (const o of nomes.sort((a, b) => a.r - b.r)) if (noQuadro(o.x, o.y)) letreiro(o.x, o.y, o.n, Math.round(entre(z, 10.5, 11.5, 14, 14) * 2) / 2, { tinta: C.tinta2, vao: 6, halo: 1.4, outros: false });
    const onde = new Map(); for (const o of linhas) { const m = o.l[o.l.length >> 1], ja = onde.get(o.n) || []; if (!noQuadro(m[0], m[1]) || ja.some((p) => Math.hypot(p[0] - m[0], p[1] - m[1]) < 280)) continue; if (aoLongo(o, 12, o.rio ? C.elo : C.tinta2)) onde.set(o.n, [...ja, m]); }
  }

  // ---------- satélite ----------
  const FUSAO = 460, CEU = [mx(-100), my(25), mx(-15), my(-60)];
  function azulejos(n, w = W, h = H) { // as imagens de um horário que cobrem a tela
    const o = ceu.lista[n]; if (!o || !v) return []; const q = vista(w, h), z = Math.max(0, Math.min(o.zoom, Math.round(v.z + 0.8))), t = 2 ** z, l = [];
    for (let y = Math.floor(Math.max(CEU[1], -q.oy / q.E) * t); y <= Math.floor(Math.min(CEU[3], (h - q.oy) / q.E) * t); y++) for (let x = Math.floor(Math.max(CEU[0], -q.ox / q.E) * t); x <= Math.floor(Math.min(CEU[2], (w - q.ox) / q.E) * t); x++) {
      const id = z + "/" + x + "/" + y; let im = o.m.get(id); if (!im) { im = { veio: false, cv: null, z, x, y }; o.m.set(id, im); o.faz(o.url.replace("{z}", z).replace("{y}", y).replace("{x}", x)).then((b) => { im.cv = b; }, () => { setTimeout(() => o.m.delete(id), 20000); }).then(() => { im.veio = true; pedeQuadro(); }); } l.push(im);
    } return l;
  }
  function poeNuvens(x, q, n, op) { // enquanto o quadro certo não chega, serve o de um zoom vizinho do mesmo horário
    const o = ceu.lista[n], l = azulejos(n, q.w, q.h), falta = l.some((a) => !a.cv), z = l.length ? l[0].z : 0, usa = falta ? [...o.m.values()].filter((a) => a.cv && a.z !== z).sort((a, b) => Math.abs(b.z - z) - Math.abs(a.z - z)) : []; x.globalAlpha = op;
    if (falta) for (const a of l) if (!a.cv) for (const b of usa) { const k = 2 ** (a.z - b.z); if (k >= 1 && Math.floor(a.x / k) === b.x && Math.floor(a.y / k) === b.y) { const L0 = 256 / k; borda(a, q, (X, Y, w, h) => x.drawImage(b.cv, (a.x % k) * L0, (a.y % k) * L0, L0, L0, X, Y, w, h)); break; } }
    for (const a of l) if (a.cv) borda(a, q, (X, Y, w, h) => x.drawImage(a.cv, X, Y, w, h)); x.globalAlpha = 1;
  }
  const borda = (a, q, faz) => { const t = 2 ** a.z, X = Math.round(((a.x / t) * q.E + q.ox) * d), Y = Math.round(((a.y / t) * q.E + q.oy) * d); faz(X, Y, Math.round((((a.x + 1) / t) * q.E + q.ox) * d) - X, Math.round((((a.y + 1) / t) * q.E + q.oy) * d) - Y); };
  function nuvens(x) { // um horário vira o outro aos poucos. As duas imagens somadas dão sempre 100%, então nada pisca no meio
    const q = vista(W, H), p = ceu.de < 0 ? 1 : Math.min(1, (performance.now() - ceu.t0) / FUSAO); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
    if (p >= 1) { ceu.de = -1; poeNuvens(x, q, ceu.on, 1); } else {
      if (misto.width !== tela.width || misto.height !== tela.height) { misto.width = tela.width; misto.height = tela.height; } fusao.globalCompositeOperation = "source-over"; fusao.clearRect(0, 0, misto.width, misto.height); fusao.imageSmoothingQuality = "high"; const s = p * p * (3 - 2 * p);
      poeNuvens(fusao, q, ceu.de, 1 - s); fusao.globalCompositeOperation = "lighter"; poeNuvens(fusao, q, ceu.on, s); x.drawImage(misto, 0, 0); pedeQuadro();
    } x.restore();
  }

  // ---------- um quadro por vez ----------
  let quadroId = 0, mov = null, sujo = true, ultimo = 0, refez = 0; const dedos = new Map();
  const pedeQuadro = () => { quadroId ||= requestAnimationFrame(quadro); };
  function suja() { sujo = true; pedeQuadro(); }
  function quadro(t) {
    quadroId = 0; if (!W || !v) return; if (refez && mov) custo = custo * 0.7 + Math.max(0, t - refez - 8) * 0.3; refez = 0; // o tempo até o quadro seguinte inclui o trabalho que o navegador faz depois deste código
    if (mov && !mov(t)) mov = null; if (v.z >= PERTO) chegaPerto(); const mexendo = !!mov || (dedos.size > 0 && toque && toque.foi), igual = feita && feita.x === v.x && feita.y === v.y && feita.z === v.z;
    if (!feita || ((sujo || !igual) && (!mexendo || custo <= LENTO || (t - ultimo > 140 && descoberto())))) { sujo = false; desenha(); compoe(); ultimo = refez = t; } else compoe(); // aparelho lento: durante o movimento só arrasta a imagem pronta
    if (mov || sujo || !(feita.x === v.x && feita.y === v.y && feita.z === v.z)) pedeQuadro();
  }
  function descoberto() { const e = escala() / escala(feita.z), E = escala(), x = (feita.x - v.x) * E + W / 2, y = (feita.y - v.y) * E + H / 2, w = (feita.w * e) / 2, h = (feita.h * e) / 2; return e > 1.9 || e < 0.6 || x - w > 0 || y - h > 0 || x + w < W || y + h < H; } // a imagem pronta já não cobre a tela, ou ficou borrada demais
  function compoe() {
    const E = escala(), e = E / escala(feita.z), x = (feita.x - v.x) * E + W / 2, y = (feita.y - v.y) * E + H / 2; g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.fillStyle = C.agua; g.fillRect(0, 0, W, H);
    const igual = e === 1 && feita.x === v.x && feita.y === v.y && feita.w === folha.width / d, poe = (im) => { if (igual) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(im, Math.round((tela.width - im.width) / 2), Math.round((tela.height - im.height) / 2)); g.setTransform(d, 0, 0, d, 0, 0); } else g.drawImage(im, x - (feita.w * e) / 2, y - (feita.h * e) / 2, feita.w * e, feita.h * e); };
    poe(folha); if (ceu.on >= 0) { nuvens(g); if (feita.ceu) poe(folha2); }
    if (acesa >= 0) cada(g, vista(W, H), MUN, (T) => { g.fillStyle = C.tinta; g.globalAlpha = 0.14; for (const o of T.mun) if (o.i === acesa) g.fill(o.p); });
  }

  // ---------- mover ----------
  function enquadra(b, p, max) { const x0 = mx(b[0]), x1 = mx(b[2]), y0 = my(b[3]), y1 = my(b[1]), z = Math.max(LONGE, Math.min(max, Math.log2(Math.min((W - p.left - p.right) / (x1 - x0), (H - p.top - p.bottom) / (y1 - y0)) / 512))), E = escala(z); return { z, x: (x0 + x1) / 2 + (p.right - p.left) / 2 / E, y: (y0 + y1) / 2 + (p.bottom - p.top) / 2 / E }; }
  function voa(para, ms) {
    if (!v || !ms) { v = para; mov = null; return suja(); } const de = v, t0 = performance.now(), dz = para.z - de.z;
    mov = (t) => { const p = Math.max(0, Math.min(1, (t - t0) / ms)), s = 1 - (1 - p) ** 3, m = Math.abs(dz) < 1e-6 ? s : (1 - 2 ** (-dz * s)) / (1 - 2 ** -dz); v = p === 1 ? para : { z: de.z + dz * s, x: de.x + (para.x - de.x) * m, y: de.y + (para.y - de.y) * m }; return p < 1; }; pedeQuadro();
  }
  function leva(a, fo, { novo = true, calmo = false } = {}) { if (novo) solto = false; else if (solto) return; voa(enquadra(caixaDoAlvo(a), respiro(fo, W, H), zoomMaximo(a)), calmo ? 0 : novo ? 750 : 320); }
  const zoomEm = (X, Y, z) => { const e0 = escala(), wx = v.x + (X - W / 2) / e0, wy = v.y + (Y - H / 2) / e0, n = Math.max(LONGE, Math.min(16.5, z)), e1 = escala(n); return prende({ z: n, x: wx - (X - W / 2) / e1, y: wy - (Y - H / 2) / e1 }); };
  let ancora = null, toque = null, rastro = [], roda = null;
  const aqui = (e) => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, meio = (l) => [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length], abertura = (l) => (l.length > 1 ? Math.max(20, Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1])) : 1);
  const ancoraAgora = () => { const l = [...dedos.values()]; ancora = l.length ? { m: meio(l), a: abertura(l), v } : null; };
  tela.addEventListener("pointerdown", (e) => { if (e.button) return; const p = aqui(e); dedos.set(e.pointerId, p); try { tela.setPointerCapture(e.pointerId); } catch (x) { /* o ponteiro já saiu */ } mov = null; roda = null; toque = dedos.size === 1 ? { p, foi: false } : { p, foi: true }; rastro = []; ancoraAgora(); some(); });
  tela.addEventListener("pointermove", (e) => {
    if (!dedos.has(e.pointerId)) { if (e.pointerType === "mouse") aponta(aqui(e)); return; } const p = aqui(e); dedos.set(e.pointerId, p); if (!toque.foi) { if (Math.hypot(p[0] - toque.p[0], p[1] - toque.p[1]) < (e.pointerType === "mouse" ? 4 : 9)) return; toque.foi = true; tela.classList.add("arrasta"); }
    const l = [...dedos.values()], m = meio(l), z = ancora.v.z + (l.length > 1 ? Math.log2(abertura(l) / ancora.a) : 0), n = Math.max(LONGE, Math.min(16.5, z)), e0 = escala(ancora.v.z), e1 = escala(n); solto = true;
    v = prende({ z: n, x: ancora.v.x + (ancora.m[0] - W / 2) / e0 - (m[0] - W / 2) / e1, y: ancora.v.y + (ancora.m[1] - H / 2) / e0 - (m[1] - H / 2) / e1 }); rastro.push([e.timeStamp, m[0], m[1]]); if (rastro.length > 6) rastro.shift(); pedeQuadro();
  });
  function solta1(e) {
    if (!dedos.delete(e.pointerId)) return; const l = [...dedos.values()]; if (l.length) return ancoraAgora(); tela.classList.remove("arrasta"); const q = toque; toque = null; if (e.type === "pointercancel") return pedeQuadro(); if (q && !q.foi) return toca(q.p, e.pointerType !== "mouse");
    const a = rastro[0], b = rastro[rastro.length - 1]; pedeQuadro(); if (!a || a === b || e.timeStamp - b[0] > 60 || semMovimento()) return; // embalo: solta com velocidade e vai parando
    let vx = (b[1] - a[1]) / (b[0] - a[0] || 1), vy = (b[2] - a[2]) / (b[0] - a[0] || 1), antes = performance.now(); if (Math.hypot(vx, vy) < 0.15) return; const teto = Math.min(1, 2.6 / Math.hypot(vx, vy)); vx *= teto; vy *= teto;
    mov = (t) => { const dt = Math.max(0, Math.min(48, t - antes)); antes = t; const E = escala(); v = prende({ z: v.z, x: v.x - (vx * dt) / E, y: v.y - (vy * dt) / E }); const freio = Math.exp(-dt / 210); vx *= freio; vy *= freio; return Math.hypot(vx, vy) > 0.02; };
  }
  tela.addEventListener("pointerup", solta1); tela.addEventListener("pointercancel", solta1);
  tela.addEventListener("wheel", (e) => {
    e.preventDefault(); solto = true; const p = aqui(e), giro = -e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1) * (e.ctrlKey ? 0.012 : 0.0046); roda = { p, z: Math.max(LONGE, Math.min(16.5, (roda ? roda.z : v.z) + Math.max(-1.2, Math.min(1.2, giro)))) }; let antes = performance.now(); some();
    mov = (t) => { if (!roda) return false; const dt = Math.max(0, Math.min(50, t - antes)), falta = roda.z - v.z, fecha = Math.abs(falta) < 0.004; antes = t; v = zoomEm(roda.p[0], roda.p[1], fecha ? roda.z : v.z + falta * (1 - Math.exp(-dt / 75))); if (fecha) roda = null; return !fecha; }; pedeQuadro();
  }, { passive: false });
  tela.addEventListener("keydown", (e) => {
    const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (s) { e.preventDefault(); solto = true; voa(prende({ z: v.z, x: v.x + (s[0] * 110) / escala(), y: v.y + (s[1] * 110) / escala() }), semMovimento() ? 0 : 200); } else if (/^[+=]$/.test(e.key)) zoom(1); else if (/^[-_]$/.test(e.key)) zoom(-1); else if (e.key === "Enter") { const { i } = embaixo(W / 2, H / 2); if (i >= 0) aoEscolher(i); }
  });
  function zoom(n) { solto = true; voa(zoomEm(W / 2, H / 2, v.z + n), semMovimento() ? 0 : 260); }

  // ---------- apontar e tocar ----------
  function embaixo(X, Y, raio = 0) {
    const E = escala(), x = v.x + (X - W / 2) / E, y = v.y + (Y - H / 2) / E; let achado = null, perto = 1e9, i = -1;
    for (const s of setores) if (prova.isPointInPath(s.p, (x - s.ox) * s.S, (y - s.oy) * s.S, "evenodd")) achado = { camada: "setor-f", ...s.dados };
    for (const o of marcas) { const m = Math.hypot((o.x - x) * E, (o.y - y) * E); if (o.r && m <= o.r + raio && m < perto) { perto = m; achado = { camada: o.camada, ...o.dados }; } }
    if (c.camada === "fogo" && v.z >= CALOR.ponto[2] - 0.6) { const r = entre(v.z, ...CALOR.bola) + raio; for (const o of focos) { const m = Math.hypot((o.x - x) * E, (o.y - y) * E); if (m <= r && m < perto) { perto = m; achado = { camada: "focos", k: o.k }; } } }
    const z = Math.max(MUN.min, Math.min(MUN.max, Math.floor(v.z + 1e-6))), n = 2 ** z; if (x >= MUN.caixa[0] && x <= MUN.caixa[2] && y >= MUN.caixa[1] && y <= MUN.caixa[3]) for (const T of melhores(MUN, z, Math.floor(x * n), Math.floor(y * n))) { const t = 2 ** T.z, ux = (x * t - T.x) * T.ext, uy = (y * t - T.y) * T.ext; for (const o of T.mun) if (ux >= o.b[0] && ux <= o.b[2] && uy >= o.b[1] && uy <= o.b[3] && prova.isPointInPath(o.p, ux, uy)) i = o.i; }
    return { i, f: achado };
  }
  let mira = 0, onde = null;
  function aponta(p) { onde = p; mira ||= requestAnimationFrame(() => { mira = 0; if (!onde || mov || !v) return some(); const { i, f: o } = embaixo(onde[0], onde[1], 3), h = i >= 0 || o ? dica(i, o) : ""; tela.style.cursor = h ? "pointer" : ""; poeDica(caixaDica, h, onde[0], onde[1], W, H); if (acesa !== (o ? -1 : i)) { acesa = o ? -1 : i; pedeQuadro(); } }); }
  function some() { onde = null; caixaDica.hidden = true; if (acesa >= 0) { acesa = -1; pedeQuadro(); } }
  tela.addEventListener("pointerleave", some);
  const toca = umOuDois((p, dedo) => clica(p, dedo), (p) => { solto = true; voa(zoomEm(p[0], p[1], v.z + 1), semMovimento() ? 0 : 260); });
  function clica([X, Y], dedo) {
    const { i, f: o } = embaixo(X, Y, dedo ? 14 : 4); if (o && (o.camada === "setor-f" || (o.camada === "focos" && i === c.i))) return aoSetor(o); if (o && o.camada.startsWith("rios")) return aoEscolher(Rios.todas()[o.e].mun[0]); if (o && o.camada === "tremores") return aoEscolher(Tremores.todos()[o.n].i);
    if (i < 0) return; if (dedo && v.z < 5.4 && c.i < 0 && c.u !== L.uf(i)) return aoEstado(L.uf(i)); aoEscolher(i);
  }

  // ---------- a cena ----------
  let focos = [], fogoPosto = 0, camadaPosta = "";
  function pinta(nova) {
    c = nova; const novas = classes(c); if (camadaPosta !== c.camada) { camadaPosta = c.camada; cores(); pal = paleta(c.camada, el); versao++; } if (novas.some((x, n) => x !== k[n])) versao++; k = novas;
    marcas = c.camada === "enchentes" || (c.camada === "avisos" && !c.semRios) ? (c.camada === "avisos" ? Rios.fora() : Rios.todas()).map((e) => ({ x: mx(e.lon), y: my(e.lat), s: Rios.sinal(e), camada: "rios", dados: { e: e.n } })).sort((a, b) => a.s - b.s) : c.camada === "tremores" ? Tremores.todos().map((t, n) => ({ x: mx(t.lon), y: my(t.lat), m: t.mag, n, camada: "tremores", dados: { n } })) : [];
    if (c.camada === "fogo" && Fogo.pronto() && fogoPosto !== Fogo.quando()) { fogoPosto = Fogo.quando(); focos = Fogo.todos().map((o, k) => ({ x: mx(o.lon), y: my(o.lat), k, n: o.n, p: pesoFoco(o.n), g: tamanhoFoco(o.n) })).sort((a, b) => a.n - b.n); cede = folgaCalor(focos); }
    if (selPosta !== c.i) {
      const i = (selPosta = c.i), poe = (geo) => { if (selPosta === i) { sel = contorno(geo); versao++; suja(); } }; sel = null; versao++; let bom = false;
      if (i >= 0) { formas(L.sigla(i)).then((q) => { if (!bom) poe(q.de(L.cod(i))); }, () => { if (selPosta === i && !bom) selPosta = -2; }); exato(i).then((q) => { bom = true; poe(q); }, () => {}); }
    }
    if (!c.setores) { setores = []; setoresDe = null; } suja();
  }
  function poeSetores(fc) { if (setoresDe === fc) return; setoresDe = fc; setores = fc.features.map((q) => { const o = contorno(q.geometry); return o && { ...o, agua: q.properties.agua, muito: q.properties.muito, dados: q.properties }; }).filter(Boolean); }
  function chegaPerto() { if (comRuas) return; comRuas = true; fetch(RUAS).then((r) => r.json()).then((j) => { const u = j.tiles[0]; OFM.max = j.maxzoom || 14; OFM.url = (z, x, y) => u.replace("{z}", z).replace("{x}", x).replace("{y}", y); credito.innerHTML = creditos(true, ceu.lista.length); suja(); }, () => { OFM.caiu = true; setTimeout(() => { comRuas = false; }, 20000); }); }
  function tamanho() { const w = el.clientWidth, h = el.clientHeight, r = dens || Math.min(devicePixelRatio || 1, 2); if (!w || !h || (w === W && h === H && d === r)) return; W = w; H = h; d = r; tela.width = Math.round(W * d); tela.height = Math.round(H * d); if (v) suja(); }

  // ---------- nascer ----------
  fetch("/data/vizinhos.json").then((r) => r.json()).then((j) => { const l = j.type === "FeatureCollection" ? j.features.map((q) => q.geometry) : [j.geometry || j]; vizinhos = contorno({ type: "MultiPolygon", coordinates: l.flatMap((q) => (q.type === "Polygon" ? [q.coordinates] : q.type === "MultiPolygon" ? q.coordinates : [])) }); suja(); }, () => {});
  tamanho(); v = enquadra(caixaDoAlvo(alvo), respiro(folga, W, H), zoomMaximo(alvo)); pinta(c); credito.innerHTML = creditos(false, 0); let letra = !document.fonts; if (!letra) document.fonts.load("600 12px Overpass").then(() => { medidas.clear(); suja(); }, () => {}).then(() => { letra = true; });
  const primeira = new Promise((ok, nao) => { const t0 = Date.now(), olha = () => { if (completo(MUN) && feita) { desenha(); compoe(); return ok(); } if (Date.now() - t0 > 20000) return [...MUN.m.values()].some((T) => T.ext) ? ok() : nao(new Error("a malha não chegou")); setTimeout(olha, 60); }; olha(); });
  if (typeof matchMedia === "function") matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", tamanho, { once: true });

  return {
    pinta, leva, primeira, tamanho, zoom, tema() { cores(); pal = paleta(c.camada, el); versao++; suja(); }, fecha() { cancelAnimationFrame(quadroId); quadroId = -1; tela.remove(); }, get vista() { return { ...v, custo }; },
    foto: () => new Promise((ok) => { // o quadro inteiro pronto: espera a malha, o contorno, as ruas e a letra
      const t0 = Date.now(), olha = () => { const perto = v.z >= PERTO; if (perto) chegaPerto(); if (Date.now() - t0 > 6000 || (completo(MUN) && vizinhos && letra && (c.i < 0 || sel) && (!perto || OFM.caiu || (OFM.url && completo(OFM))))) { desenha(); compoe(); return ok(tela); } setTimeout(olha, 50); }; olha();
    }),
    areas(fc, fo) { poeSetores(fc); const b = caixaDe(fc); solto = true; voa(enquadra(b, respiro(fo, W, H), 14), semMovimento() ? 0 : 800); },
    quadros(lista) { const antes = new Map(ceu.lista.map((q) => [q.id, q])); ceu = { lista: lista.map((q) => antes.get(q.id) || { ...q, m: new Map() }), on: -1, de: -1, t0: 0 }; credito.innerHTML = creditos(!!OFM.url, lista.length); suja(); }, // horário que continua na lista não é baixado de novo
    carrega(n) { azulejos(n); }, mostraQuadro(n, suave = false) { if (n === ceu.on) return; const liga = ceu.on < 0; ceu.de = suave && !semMovimento() ? ceu.on : -1; ceu.on = n; ceu.t0 = performance.now(); if (liga || !feita || !feita.ceu) suja(); else pedeQuadro(); }, carregou: (n) => { const l = azulejos(n); return l.length > 0 && l.every((a) => a.veio); },
  };
}
