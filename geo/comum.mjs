// Peças comuns dos scripts que geram os arquivos do site a partir das fontes oficiais (geo/fontes/).
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

export const SITE = fileURLToPath(new URL("../site/", import.meta.url));
export const FONTES = fileURLToPath(new URL("./fontes/", import.meta.url));
export const UF = { 11: "RO", 12: "AC", 13: "AM", 14: "RR", 15: "PA", 16: "AP", 17: "TO", 21: "MA", 22: "PI", 23: "CE", 24: "RN", 25: "PB", 26: "PE", 27: "AL", 28: "SE", 29: "BA", 31: "MG", 32: "ES", 33: "RJ", 35: "SP", 41: "PR", 42: "SC", 43: "RS", 50: "MS", 51: "MT", 52: "GO", 53: "DF" };
export const ufDe = (cod) => Math.floor(cod / 100000);

// lê um arquivo de geo/fontes (compactado ou não)
export function fonte(nome) {
  const b = readFileSync(join(FONTES, nome));
  return (nome.endsWith(".gz") ? gunzipSync(b) : b).toString("utf8");
}
export const linhas = (nome) => fonte(nome).split("\n").filter((l) => l && l[0] !== "#");

// Mercator na faixa 0..1 (a mesma conta dos tiles)
export const mercX = (lon) => lon / 360 + 0.5;
export const mercY = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - (0.25 * Math.log((1 + s) / (1 - s))) / Math.PI; };

// Douglas-Peucker sobre pontos já projetados: devolve os ÍNDICES que ficam (as pontas nunca saem)
export function reduz(xs, ys, eps) {
  const n = xs.length; if (n < 3) return [...xs.keys()];
  const fica = new Uint8Array(n); fica[0] = fica[n - 1] = 1;
  const pilha = [[0, n - 1]];
  while (pilha.length) {
    const [a, b] = pilha.pop(), ax = xs[a], ay = ys[a], dx = xs[b] - ax, dy = ys[b] - ay, L = Math.hypot(dx, dy);
    let m = -1, im = 0;
    for (let i = a + 1; i < b; i++) {
      const px = xs[i] - ax, py = ys[i] - ay, d = L > 0 ? Math.abs(dy * px - dx * py) / L : Math.hypot(px, py);
      if (d > m) { m = d; im = i; }
    }
    if (m > eps) { fica[im] = 1; if (im - a > 1) pilha.push([a, im]); if (b - im > 1) pilha.push([im, b]); }
  }
  const r = []; for (let i = 0; i < n; i++) if (fica[i]) r.push(i); return r;
}
export const area = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
export const kb = (b) => Math.round(b / 1024) + " KB";
