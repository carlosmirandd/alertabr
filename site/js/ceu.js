// As nuvens no mapa. A NASA publica a imagem infravermelha do GOES-19 com uma cor para cada temperatura: cinza no que é quente, arco-íris no que é gelado.
// Aqui cada ponto volta a ser temperatura, pela tabela oficial dela, e é desenhado como nuvem: branca, mais cheia quanto mais alta, e roxa onde o topo passa de 50 graus negativos (azul se confundiria com o mar).
const LADO = 256, PONTOS = LADO * LADO, QUENTE = 40;

// ---------- da cor para a temperatura do topo da nuvem, em °C ----------
// Tabela "Clean Longwave Infrared Window Band": https://gibs.earthdata.nasa.gov/colormaps/v1.3/Clean_Longwave_Infrared_Window_Band.xml
// A imagem chega reduzida: quase todo ponto colorido é a média de várias cores. Por isso a conta é pelo matiz: tira a parte cinza (chão ou nuvem morna), acha a cor da tabela e vê quanto dela há no ponto.
const morno = (g) => -19.1 + (197 - Math.min(197, g)) * 0.3878, gelado = (g) => -70.9 - g / 25; // o miolo das maiores tempestades também é cinza na tabela
const ehCinza = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) <= 8;
export function temperatura(r, g, b, miolo = false) { // miolo = cinza cercado de vermelho: é o topo mais gelado, não o chão
  if (ehCinza(r, g, b)) return miolo ? gelado(g) : morno(g); const m = Math.min(r, g, b), d = Math.max(r, g, b) - m; r -= m; g -= m; b -= m; let t, cheia = 255;
  if (b === 0) t = g >= r ? -41.1 - (r / g) * 10 : g > r * 0.08 || m > 12 ? -51.1 - (1 - g / r) * 10 : -61.1 - (1 - r / 255) * 10; // verde a amarelo, amarelo a vermelho, vermelho a preto
  else if (g === 0 && r > b * 0.35) return b < r * 0.35 ? -61.1 : m >= 60 || b > r * 0.9 ? -81.1 - Math.max(0, b / r - 0.59) * 24 : -55; // rosa a roxo: o mais gelado de todos
  else if (g > b && b < 112) { const k = (105 - (21 * b) / g) / (b / g + 0.449); t = -30.6 - (k / 234) * 10.5; cheia = 21 + k; } // azul-escuro a verde
  else if (b < 112 && m < 20) { const k = Math.max(0, ((105 * g) / b - 21) / (1 + (0.449 * g) / b)); return -30.6 - (k / 234) * 10.5; }
  else { cheia = 120 / (1 - 0.529 * Math.min(1, g / b)); t = -19.6 - (1 - (Math.min(1, g / b) * cheia) / 255) * 10; } // ciano a azul
  const q = Math.min(1, d / cheia), resto = q < 0.97 ? m / (1 - q) : 0; return resto < 100 ? t : q * t + (1 - q) * morno(resto);
}

// ---------- da temperatura para a nuvem ----------
const TOM = [ // temperatura, cor, quanto cobre o mapa
  [6, [255, 255, 255], 0], [-2, [255, 255, 255], 0.09], [-12, [255, 255, 255], 0.3], [-24, [255, 255, 255], 0.56], [-36, [255, 255, 255], 0.76], [-48, [250, 252, 255], 0.88],
  [-54, [221, 203, 250], 0.92], [-60, [180, 138, 240], 0.95], [-66, [139, 84, 222], 0.97], [-72, [106, 45, 190], 0.98], [-80, [92, 20, 142], 1], [-92, [120, 10, 110], 1],
];
export function tom(t) { // [r, g, b, opacidade]
  if (!(t < TOM[0][0])) return [255, 255, 255, 0]; for (let k = 1; k < TOM.length; k++) if (t >= TOM[k][0]) { const [t0, c0, a0] = TOM[k - 1], [t1, c1, a1] = TOM[k], p = (t0 - t) / (t0 - t1); return [...c0.map((x, j) => Math.round(x + (c1[j] - x) * p)), a0 + (a1 - a0) * p]; }
  return [...TOM[TOM.length - 1][1], 1];
}
export const degrade = (de = -5, ate = -85, n = 16) => `linear-gradient(to right, ${Array.from({ length: n + 1 }, (_, k) => { const [r, g, b, a] = tom(de + ((ate - de) * k) / n); return `rgb(${r} ${g} ${b} / ${a.toFixed(2)})`; }).join(", ")})`; // a legenda usa a mesma conta do mapa
const INI = -95, PASSO = 4, TINTAS = new Uint8ClampedArray((QUENTE - INI) * PASSO * 4 + 4); for (let n = 0; n < TINTAS.length / 4; n++) { const [r, g, b, a] = tom(INI + n / PASSO); TINTAS.set([r, g, b, Math.round(a * 255)], n * 4); }

const T = new Float32Array(PONTOS), S = new Float32Array(PONTOS), V = new Uint8Array(PONTOS), CINZA = 1, FRIO = 2, OUTRO = 16; // V: se o ponto é cinza e os votos dos quatro lados
function miolos(px) { // cinza é chão ou topo gelado? Olha a primeira cor que aparece em cada lado: miolo de tempestade é cercado de vermelho
  const anda = (ini, passo) => { for (let k = 0, n = ini, u = 0; k < LADO; k++, n += passo) if (V[n] & CINZA) V[n] += u; else u = T[n] < -60 ? FRIO : OUTRO; };
  for (let k = 0; k < LADO; k++) { anda(k * LADO, 1); anda(k * LADO + LADO - 1, -1); anda(k, LADO); anda(PONTOS - LADO + k, -LADO); }
  for (let n = 0; n < PONTOS; n++) if (V[n] & CINZA) { const frios = (V[n] & 15) >> 1; if (frios >= 3 || (frios === 2 && V[n] < OUTRO)) T[n] = gelado(px[n * 4 + 1]); }
}
export function pinta(px) { // troca, no próprio vetor de pixels, a cor da NASA pela nuvem
  let tempestade = false;
  for (let n = 0, p = 0; n < PONTOS; n++, p += 4) { const r = px[p], g = px[p + 1], b = px[p + 2]; V[n] = 0; if (px[p + 3] < 128 || !(r | g | b)) { T[n] = QUENTE; continue; } if (ehCinza(r, g, b)) V[n] = CINZA; if ((T[n] = temperatura(r, g, b)) < -60) tempestade = true; } // preto puro é fora do disco da Terra
  if (tempestade) miolos(px);
  for (let y = 0, n = 0; y < LADO; y++) for (let x = 0; x < LADO; x++, n++) S[n] = (T[x ? n - 1 : n] + 2 * T[n] + T[x < LADO - 1 ? n + 1 : n]) / 4; // uma média curta tira o chuvisco
  for (let y = 0, n = 0; y < LADO; y++) for (let x = 0; x < LADO; x++, n++) { const v = (S[y ? n - LADO : n] + 2 * S[n] + S[y < LADO - 1 ? n + LADO : n]) / 4, i = Math.max(0, Math.min(QUENTE - INI, v - INI)) * PASSO | 0, p = n * 4; px[p] = TINTAS[i * 4]; px[p + 1] = TINTAS[i * 4 + 1]; px[p + 2] = TINTAS[i * 4 + 2]; px[p + 3] = TINTAS[i * 4 + 3]; }
  return px;
}

// ---------- um quadro da NASA pronto para o mapa ----------
let mesa = null, vez = Promise.resolve();
export async function nuvemDe(url, sinal) {
  const r = await fetch(url, { signal: sinal }); if (!r.ok) throw new Error("satélite " + r.status); const im = await createImageBitmap(await r.blob());
  await (vez = vez.then(() => new Promise((ok) => setTimeout(ok)))); // um quadro por vez: a tela continua respondendo enquanto eles chegam
  if (!mesa) { const cv = document.createElement("canvas"); cv.width = cv.height = LADO; mesa = cv.getContext("2d", { willReadFrequently: true }); } mesa.clearRect(0, 0, LADO, LADO); mesa.drawImage(im, 0, 0, LADO, LADO); im.close?.();
  const d = mesa.getImageData(0, 0, LADO, LADO); pinta(d.data); return createImageBitmap(d);
}
