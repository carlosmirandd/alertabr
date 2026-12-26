// O que os três desenhos do mapa têm em comum (WebGL, canvas e pontos): a cor de cada município, o enquadramento, a projeção, a dica e os créditos.
import * as L from "./lugares.js";
import * as Fogo from "./fogo.js";
import * as Risco from "./risco.js";
import { faixaSetores } from "./lista.js";
import { cor } from "./tela.js";

export const LONGE = 1.2; // o mais longe que o mapa vai: o Brasil inteiro num celular pequeno deitado
export const PERTO = 7.6; // a partir deste zoom entram ruas, rios e bairros
export const RUAS = "https://tiles.openfreemap.org/planet";
export const BRASIL = [-73.99, -33.75, -34.79, 5.27], NORONHA = 2605459; // a ilha fica a 360 km da costa: Pernambuco é enquadrado sem ela
export const mx = (lon) => (lon + 180) / 360, my = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); }; // Mercator de 0 a 1

export function caixaDoAlvo(a) { // o que enquadrar
  if (a.ponto) { const [x, y] = a.ponto, d = 0.022; return [x - d, y - d, x + d, y + d]; }
  if (a.i >= 0) return L.caixa(a.i); if (a.lista) return L.caixaDe(a.lista); if (a.u) return L.caixaDe(L.daUf(a.u).filter((i) => L.cod(i) !== NORONHA)); return BRASIL;
}
export const zoomMaximo = (a) => (a.longe ? 6.7 : a.ponto ? 13.2 : a.i >= 0 ? 11.5 : 9); // longe: a região em volta da cidade, para ver as nuvens chegando
export const respiro = (f, W, H) => { const top = Math.min(f.top, H * 0.4); return { left: Math.min(f.left, W * 0.45), right: Math.min(f.right, W * 0.45), top, bottom: Math.min(f.bottom, H - top - 90) }; }; // a margem dos painéis nunca come o mapa todo
export function caixaDe(fc) { // caixa de um GeoJSON
  const b = [180, 90, -180, -90], anda = (x) => { if (typeof x[0] === "number") { b[0] = Math.min(b[0], x[0]); b[1] = Math.min(b[1], x[1]); b[2] = Math.max(b[2], x[0]); b[3] = Math.max(b[3], x[1]); } else x.forEach(anda); };
  fc.features.forEach((x) => anda(x.geometry.coordinates)); return b;
}
export function classes(c, pontos = false) { // cor de cada município conforme a camada: índice 0 (sem cor) a 5. O fogo só pinta município no mapa de pontos: nos outros ele é mancha e foco
  const k = new Uint8Array(L.total());
  if (c.camada === "avisos" && c.sev) for (let i = 0; i < k.length; i++) k[i] = !c.filtro || c.sev[i] === c.filtro ? c.sev[i] : 0;
  if (pontos && c.camada === "fogo" && c.f) for (let i = 0; i < k.length; i++) k[i] = Fogo.faixa(c.f[i]);
  if (c.camada === "enchentes" && Risco.pronto()) for (const i in Risco.setoresPorMun()) k[i] = faixaSetores(Risco.setoresPorMun()[i][0]);
  return k;
}
export const paleta = (camada, el) => (camada === "fogo" ? [1, 2, 3, 4, 5].map((n) => cor("f" + n, el)) : camada === "enchentes" ? [1, 2, 3, 4, 5].map((n) => cor("r" + n, el)) : [cor("s1", el), cor("s2", el), cor("m3", el)]);
// Mancha de calor dos focos: a densidade é a do "heatmap" do MapLibre, e o mapa em canvas repete a mesma conta. As listas são "zoom, valor, zoom, valor..."
// Um foco sozinho soma perto de 0,3 e os lugares mais cheios passam de 30: por isso as paradas da cor vão crescendo, e não de tanto em tanto
export const CALOR = { raio: [3, 7, 5, 15, 8, 46], forca: [2.5, 0.032, 3, 0.045, 5, 0.08, 7, 0.14, 8, 0.2], some: [6.6, 1, 8, 0], ponto: [6, 0, 7.2, 1], bola: [6, 1.9, 8, 4.2, 12, 9.5], lado: 11 / 8192, cheio: 60 };
export const pesoFoco = (n) => Math.min(1, 0.4 + n * 0.12), tamanhoFoco = (n) => 0.85 + Math.min(n, 12) * 0.04; // foco visto mais vezes pesa mais e é maior
const PARADAS = [[0, 1, 0], [0.0045, 1, 0.4], [0.011, 1, 0.95], [0.05, 2, 0.96], [0.17, 3, 0.98], [0.5, 4, 1], [1, 5, 1]]; // densidade, cor, opacidade
export const rampaCalor = (el, folga = 1) => PARADAS.map(([d, n, op], k) => [k < 3 ? d * folga : d, cor("f" + n, el), op]);
export const degradeCalor = () => { const l = PARADAS.slice(2), a = Math.log(l[0][0]); return l.map(([d, n]) => `var(--f${n}) ${Math.round((1 - Math.log(d) / a) * 100)}%`).join(", "); }; // a mesma escala, para a legenda
export function folgaCalor(l) { // no tempo das queimadas há dez vezes mais focos: a escala cede, para o mapa não virar uma mancha só. l = [{ x, y, p }], no quadrado 0 a 1 do mapa
  if (!l.length) return 1; const g = new Map(), k = (o) => Math.floor(o.x / CALOR.lado) * 1e5 + Math.floor(o.y / CALOR.lado); for (const o of l) g.set(k(o), (g.get(k(o)) || 0) + o.p);
  const v = Float64Array.from(l, (o) => g.get(k(o))).sort(); return Math.max(0.35, Math.min(1, CALOR.cheio / v[Math.floor((v.length - 1) * 0.95)]));
}
export const CORES = ["agua", "terra", "vizinho", "fio", "divisa", "costa", "rotulo", "halo", "veu", "tinta", "papel", "tinta2", "s1", "s2", "s3", "m3", "trama", "chuva", "tremor", "elo", "f4", "setor-agua", "setor-terra"];

export const creditos = (perto, nuvens) => [`<a href="https://www.ibge.gov.br/" target="_blank" rel="noopener">IBGE</a>`, perto ? `<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> Dados do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>` : "", nuvens ? "Imagens: NASA GIBS e NOAA GOES-East" : ""].filter(Boolean).join(", ");
export function poeDica(el, html, x, y, W, H) { // a dica segue o mouse sem sair da tela
  el.hidden = !html; if (!html) return; if (el.innerHTML !== html) el.innerHTML = html; const w = el.offsetWidth, a = el.offsetHeight;
  el.style.transform = `translate(${Math.round(x + 18 + w > W ? x - w - 14 : x + 16)}px, ${Math.round(y + 20 + a > H ? y - a - 10 : y + 16)}px)`;
}
// Um toque abre o município, dois toques seguidos aproximam. Sem esperar esse instante, o primeiro toque de um duplo clique já levaria a pessoa para outra página
export function umOuDois(um, dois = () => {}) { let t = 0; return (...a) => { if (t) { clearTimeout(t); t = 0; return dois(...a); } t = setTimeout(() => { t = 0; um(...a); }, 230); }; }
// desenhos pequenos usados como marca no mapa, na cor do tema
export function desenhaRio(x, n, C) { // losango com ondas, centrado em 0,0
  const r = (l, raio, k) => { x.beginPath(); x.roundRect(-l / 2, -l / 2, l, l, raio); x.fillStyle = k; x.fill(); }; x.save(); x.rotate(Math.PI / 4); r(20.5, 4.5, C.papel); r(17.5, 3.5, [C.s1, C.s2, C.s3][n - 1]); x.restore();
  x.strokeStyle = n === 3 ? "#fff" : "#14110f"; x.lineWidth = 2; x.lineCap = "round"; x.beginPath(); for (const y of [-2.2, 2.8]) { x.moveTo(-5.4, y); x.bezierCurveTo(-3, y - 2.8, -2, y + 2.8, 0, y); x.bezierCurveTo(2, y - 2.8, 3, y + 2.8, 5.4, y); } x.stroke();
}
export function desenhaPino(x, C) { // a ponta fica em 0,0
  x.save(); x.translate(-17, -40); x.beginPath(); x.moveTo(17, 40); x.bezierCurveTo(13, 32, 4, 25, 4, 15); x.arc(17, 15, 13, Math.PI, 0); x.bezierCurveTo(30, 25, 21, 32, 17, 40); x.closePath(); x.fillStyle = C.tinta; x.strokeStyle = C.papel; x.lineWidth = 2.5; x.stroke(); x.fill(); x.beginPath(); x.arc(17, 15, 5, 0, 7); x.fillStyle = C.papel; x.fill(); x.restore();
}
