// As nuvens no mapa. A NASA publica a imagem infravermelha do GOES-19 com uma cor para cada temperatura: cinza no que é quente, arco-íris no que é gelado.
// Aqui cada ponto volta a ser temperatura, pela tabela oficial dela, e é desenhado como nuvem: branca, mais cheia quanto mais alta, e roxa onde o topo passa de 50 graus negativos (azul se confundiria com o mar).
const LADO = 256, PONTOS = LADO * LADO, QUENTE = 40;

// ---------- da cor para a temperatura do topo da nuvem, em °C ----------
// Tabela "Clean Longwave Infrared Window Band": https://gibs.earthdata.nasa.gov/colormaps/v1.3/Clean_Longwave_Infrared_Window_Band.xml
const GELADO = { 5: -71.1, 27: -72.1, 54: -73.1, 76: -74.1, 102: -75.1, 129: -76.1, 155: -77.1, 177: -78.1, 204: -79.1, 230: -80.1, 255: -92.1 }; // cinzas que a escala quente pula, usados só no topo mais frio
export function temperatura(r, g, b) { // com folga de 3 níveis: alguns navegadores mexem de leve no que o site lê do canvas
  if (Math.max(r, g, b) - Math.min(r, g, b) <= 3) return r === 0 ? QUENTE : r === g && g === b && GELADO[r] ? GELADO[r] : -19.1 + (197 - Math.min(197, r)) * 0.3878; // preto puro é fora do disco da Terra
  if (r <= 3) return b >= 112 ? -19.6 - ((255 - g) / 255) * 10.2 : -30.6 - ((g - 21) / 234) * 10.5; // ciano a azul, azul a verde
  if (b <= 12) return g >= 252 ? -41.1 - (r / 255) * 10 : r >= 252 ? -51.1 - ((255 - g) / 255) * 10 : -61.1 - ((255 - r) / 255) * 10; // verde a amarelo, amarelo a vermelho, vermelho a preto
  return r >= 120 && b >= 120 ? -81.1 - (255 - r) / 12.8 : NaN; // rosa a roxo: o mais gelado de todos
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

const vistas = new Map(), T = new Float32Array(PONTOS), S = new Float32Array(PONTOS);
export function pinta(px) { // troca, no próprio vetor de pixels, a cor da NASA pela nuvem
  let antes = -1, t = QUENTE;
  for (let n = 0, p = 0; n < PONTOS; n++, p += 4) { const c = px[p + 3] < 128 ? 0 : (px[p] << 16) | (px[p + 1] << 8) | px[p + 2]; if (c !== antes) { antes = c; let x = vistas.get(c); if (x === undefined) { x = temperatura(px[p], px[p + 1], px[p + 2]); if (c === 0) x = QUENTE; if (vistas.size > 4000) vistas.clear(); vistas.set(c, x); } if (x === x) t = x; } T[n] = t; } // cor que não está na tabela repete a vizinha
  for (let y = 0, n = 0; y < LADO; y++) for (let x = 0; x < LADO; x++, n++) S[n] = (T[x ? n - 1 : n] + 2 * T[n] + T[x < LADO - 1 ? n + 1 : n]) / 4; // a NASA reduz a imagem pulando pontos: uma média curta tira o chuvisco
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
