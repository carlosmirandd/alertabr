// Desenha a imagem que aparece quando um link do site é mandado no WhatsApp ou em outra rede: uma para o Brasil, uma por estado e uma por guia (site/previas/*.jpg).
// Só precisa rodar de novo se a marca, o mapa ou o guia mudarem. Usa o navegador do Playwright, que não faz parte do projeto: npm i --no-save playwright && node scripts/previas.mjs [nome...]
import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import { GUIA, ORDEM } from "../site/js/guia-dados.js"; import { SIGLA, NOME_UF, UFS } from "../site/js/lugares.js"; import { esc } from "../site/js/texto.js"; import { ico } from "../site/js/icones.js";
const { chromium } = createRequire(import.meta.url)("playwright"), SAIDA = fileURLToPath(new URL("../site/previas/", import.meta.url)), PORTA = 8799, so = process.argv.slice(2); mkdirSync(SAIDA, { recursive: true });
const placas = (l) => `<div class="pl">${l.map((r) => `<span class="losango" style="--fundo:var(--papel);--sobre:var(--tinta)">${ico(r)}</span>`).join("")}</div>`, marca = `<div class="mc"><img src="/icons/favicon.svg" alt="">AlertaBR</div>`;
const casos = [
  { nome: "br", alvo: { br: true }, html: `${marca}<h1>Avisos, rios e áreas de risco na sua cidade</h1>${placas(["tempestade", "enchente", "deslizamento", "fogo", "calor"])}` },
  ...UFS.map((u) => ({ nome: SIGLA[u].toLowerCase(), alvo: { u }, html: `${marca}<h1>${esc(NOME_UF[u])}</h1><p>Avisos do tempo, rios e queimadas em cada município</p>${placas(["tempestade", "enchente", "fogo", "calor"])}` })),
  { nome: "guia", grade: ORDEM.slice(0, 12), html: `${marca}<h1>O que fazer em cada risco</h1><p>Antes, na hora e depois</p>` },
  ...ORDEM.map((r) => ({ nome: "guia-" + GUIA[r].slug, risco: r, html: `${marca}<h1>${esc(GUIA[r].titulo)}</h1><p>O que fazer antes, na hora e depois</p>` })),
].filter((c) => !so.length || so.includes(c.nome));
const CSS = `*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:var(--agua);font-family:Overpass,sans-serif;color:var(--tinta)}.gl{position:absolute;inset:0}
.mapa-foto{left:0;visibility:visible;width:1200px;height:630px;z-index:0}.ca{position:absolute;z-index:2;left:36px;top:36px;bottom:36px;width:500px;padding:38px 40px 36px;border-radius:34px;background:var(--papel);display:flex;flex-direction:column;box-shadow:0 10px 50px rgba(20,17,15,.22)}
.mc{display:flex;align-items:center;gap:14px;font-weight:800;font-size:36px;letter-spacing:-.015em}.mc img{width:60px;height:60px;border-radius:15px}h1{margin:auto 0 0;font-weight:800;font-size:66px;line-height:1.02;letter-spacing:-.022em;text-wrap:balance}p{margin:16px 0 0;font-weight:500;font-size:30px;line-height:1.22;color:var(--tinta2);text-wrap:balance}
.pl{display:flex;gap:6px;margin:30px 0 -8px -10px}.pl .losango{--l:92px;margin-right:-8px}.am{background:var(--s1)}.am .ca{background:none;box-shadow:none;width:640px;left:20px}.am h1,.am p,.am .mc{color:var(--t1)}.am p{font-weight:600}.am .fig{position:absolute;right:64px;top:50%;translate:0 -50%;width:430px;height:430px;color:var(--t1)}.am .fig .ico{width:100%;height:100%}
.gr{position:absolute;right:44px;top:50%;translate:0 -50%;display:grid;grid-template-columns:repeat(3,152px);gap:0}.gr .losango{--l:152px;--fundo:var(--s1);--sobre:var(--t1)}`;
const servidor = spawn(process.execPath, [fileURLToPath(new URL("./dev.mjs", import.meta.url)), String(PORTA)], { stdio: ["ignore", "pipe", "inherit"] }); await new Promise((ok) => servidor.stdout.once("data", ok));
const b = await chromium.launch();
try {
  const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: "light", locale: "pt-BR" })).newPage(); p.on("pageerror", (e) => console.error(e.message));
  for (const c of casos) {
    await p.goto(`http://localhost:${PORTA}/robots.txt`); const risco = c.risco ? `<div class="fig">${ico(c.risco)}</div>` : c.grade ? `<div class="gr">${c.grade.map((r) => `<span class="losango">${ico(r)}</span>`).join("")}</div>` : "";
    await p.setContent(`<!doctype html><html lang="pt-BR" class="claro"><meta charset="utf-8"><link rel="stylesheet" href="/estilo.css"><style>${CSS}</style><body class="${c.risco ? "am" : ""}">${c.alvo ? `<div class="mapa-foto claro"><div class="gl"></div><div class="dica" hidden></div><p class="credito" hidden></p></div>` : ""}<div class="ca">${c.html}</div>${risco}</body></html>`, { waitUntil: "load" });
    await p.evaluate(async (alvo) => {
      for (const h of document.querySelectorAll("h1")) { let t = 66; while ((h.scrollWidth > h.clientWidth || h.offsetHeight > 215) && t > 40) h.style.fontSize = --t + "px"; } await document.fonts.ready; if (!alvo) return;
      const L = await import("/js/lugares.js"), { criaMapa } = await import("/js/mapa-2d.js"); L.instala(await (await fetch("/data/cidades.json")).json());
      const m = await criaMapa(document.querySelector(".mapa-foto"), { cena: { camada: "avisos", sev: null, filtro: 0, u: alvo.u || 0, i: -1, ponto: null, setores: null, eu: null, f: null, D: {} }, alvo, folga: { left: 566, right: 34, top: 34, bottom: 34 }, aoEscolher() {}, aoEstado() {}, dens: 1 }); await m.foto();
    }, c.alvo || null);
    await p.screenshot({ path: `${SAIDA}${c.nome}.jpg`, type: "jpeg", quality: 88 }); console.log(c.nome);
  }
} finally { await b.close(); servidor.kill(); }
