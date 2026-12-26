// Letras do mapa na mesma fonte do site (Overpass, a das placas de estrada), no formato que o MapLibre lê: um arquivo por faixa de 256 letras.
// Não faz parte do "npm run geo": só rode de novo se trocar a fonte. Precisa de playwright e de @mapbox/tiny-sdf 2.x (BSD-2) à mão:
//   node geo/glifos.mjs caminho/tiny-sdf/index.js [caminho/node_modules com playwright]
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { SITE, kb } from "./comum.mjs";

const require = createRequire(import.meta.url), Pbf = require("pbf"), { chromium } = createRequire(join(process.argv[3] || process.cwd(), "x.js"))("playwright");
const sdf = readFileSync(process.argv[2], "utf8").replace("export default class", "window.TinySDF = class"), fonte = readFileSync(SITE + "fonts/overpass.woff2").toString("base64");
const FAIXAS = [0, 256, 8192], PESOS = { "Overpass Semibold": 600, "Overpass Bold": 800 }, LINHA = 26, TEM = [[32, 126], [160, 255], [305], [338, 339], [8211, 8212], [8216, 8218], [8220, 8222], [8226], [8230], [8249, 8250]].flatMap(([a, b = a]) => Array.from({ length: b - a + 1 }, (_, k) => a + k)); // TEM: letras que existem no arquivo da fonte. LINHA: altura da linha de base que o MapLibre espera para letras de 24 px

const nav = await chromium.launch(), p = await nav.newPage();
await p.setContent(`<style>@font-face { font-family: Overpass; src: url(data:font/woff2;base64,${fonte}) format("woff2"); font-weight: 100 900; }</style><p style="font:600 24px Overpass">a</p><p style="font:800 24px Overpass">a</p>`);
await p.addScriptTag({ content: sdf }); await p.evaluate(() => document.fonts.ready);
for (const [nome, peso] of Object.entries(PESOS)) {
  rmSync(join(SITE, "fonts", nome), { recursive: true, force: true }); mkdirSync(join(SITE, "fonts", nome), { recursive: true });
  for (const de of FAIXAS) {
    const l = await p.evaluate(([de, peso, tem]) => {
      const s = new TinySDF({ fontSize: 24, buffer: 3, radius: 8, cutoff: 0.25, fontFamily: "Overpass", fontWeight: String(peso) }), out = [];
      for (const c of tem) if (c >= de && c < de + 256) { const g = s.draw(String.fromCharCode(c)); out.push([c, [...g.data], g.glyphWidth, g.glyphHeight, g.glyphLeft, g.glyphTop, g.glyphAdvance]); }
      return out;
    }, [de, peso, TEM]);
    const w = new Pbf();
    w.writeMessage(1, (_, w) => { w.writeStringField(1, nome); w.writeStringField(2, `${de}-${de + 255}`); for (const [id, bits, gw, gh, esq, topo, av] of l) w.writeMessage(3, (_, w) => { w.writeVarintField(1, id); if (gw && gh) w.writeBytesField(2, Uint8Array.from(bits)); w.writeVarintField(3, gw); w.writeVarintField(4, gh); w.writeSVarintField(5, esq); w.writeSVarintField(6, topo - LINHA); w.writeVarintField(7, Math.round(av)); }, null); }, null);
    const b = Buffer.from(w.finish()); writeFileSync(join(SITE, "fonts", nome, `${de}-${de + 255}.pbf`), b); console.log(nome, `${de}-${de + 255}`, l.length, "letras", kb(b.length));
  }
}
await nav.close();
