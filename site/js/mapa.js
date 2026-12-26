// Mapa de verdade, com MapLibre GL. A malha dos municípios, as letras e os países vizinhos vêm do próprio site; ruas, rios e bairros vêm do OpenFreeMap quando se chega perto.
// A cor de cada município é um "estado" guardado na placa de vídeo: trocar de hora ou de camada só repinta, sem baixar nem refazer nada.
import * as L from "./lugares.js";
import * as Fogo from "./fogo.js";
import * as Rios from "./rios.js";
import * as Tremores from "./tremores.js";
import { formas, exato } from "./dados.js";
import { classes, paleta, caixaDoAlvo, caixaDe, zoomMaximo, respiro, CALOR, rampaCalor, folgaCalor, pesoFoco, mx, my, creditos as textoCreditos, poeDica, umOuDois, desenhaRio, desenhaPino, CORES, PERTO, RUAS, LONGE } from "./mapa-comum.js";
import { cor, $, calmo } from "./tela.js";

const LETRA = ["Overpass Semibold"], NEGRITO = ["Overpass Bold"], VAZIO = { type: "FeatureCollection", features: [] }, NADA = "rgba(0,0,0,0)";
let lib = null, protocolo = false, faz = null; // faz = quem transforma a imagem da NASA em nuvem
const biblioteca = () => (lib ||= new Promise((ok, erro) => { // 800 KB: só depois que a página já está de pé
  const c = document.createElement("link"); c.rel = "stylesheet"; c.href = "/vendor/maplibre-gl.css"; document.head.prepend(c);
  const s = document.createElement("script"); s.src = "/vendor/maplibre-gl.js"; s.onload = () => ok(window.maplibregl); s.onerror = () => { lib = null; erro(new Error("biblioteca do mapa não carregou")); }; document.head.append(s);
}));
const TRAMA = matchMedia("(prefers-contrast: more), (forced-colors: active)"); // riscado por cima do vermelho para quem pede mais contraste
const zoom = (...p) => ["interpolate", ["linear"], ["zoom"], ...p], dobra = (...p) => ["interpolate", ["exponential", 2], ["zoom"], ...p];

export async function criaMapa(el, { cena, alvo, folga, aoEscolher, aoEstado, aoSetor = () => {}, aoFalhar = () => {}, dica = () => "" }) {
  const ml = await biblioteca(), caixaDica = $(".dica", el), credito = $(".credito", el), raiz = location.origin;
  let c = cena, C = {}, camadaPosta = "", posto = new Uint8Array(L.total()), pronto = false, solto = false, perto = false, selPosta = -1, tremPosto = 0, fogoPosto = 0, rioPosto = 0, folgaFogo = 1, quadros = [], naTela = -1, apontado = -1, comAgua = false;
  const cores = () => { el.dataset.camada = c.camada; for (const n of CORES) C[n] = cor(n, el); }; cores();

  // ---------- camadas, de baixo para cima ----------
  const pinturaCor = (camada) => { const p = paleta(camada, el); return ["match", ["coalesce", ["feature-state", "k"], 0], ...p.flatMap((x, n) => [n + 1, x]), NADA]; };
  const forca = (longe) => (longe ? zoom(6, 0.6, 8, 0.36, 10, 0.2, 12, 0.13) : zoom(5.5, 1, 8, 0.72, 10, 0.5, 12, 0.36)); // quanto mais perto, mais a cor deixa ver o mapa embaixo
  const corDoLugar = () => { const k = c.i >= 0 ? classes(c)[c.i] : 0; return k ? paleta(c.camada, el)[k - 1] : NADA; };
  const menosA = (i) => ["all", [">=", ["get", "h"], ["step", ["zoom"], 9e5, 5.6, 25e4, 6.4, 8e4, 7.2, 25e3, 8, 0]], ["!=", ["get", "i"], i]]; // nomes das cidades conforme o tamanho, menos a escolhida, que tem letreiro próprio
  const pinturaCalor = () => ["interpolate", ["linear"], ["heatmap-density"], ...rampaCalor(el, folgaFogo).flatMap(([q, tinta, op]) => [q, tinta + Math.round(op * 255).toString(16).padStart(2, "0")])], forcaCalor = () => zoom(...CALOR.forca.map((x, k) => (k % 2 ? x * folgaFogo : x)));
  const camadas = () => [
    { id: "fundo", type: "background", paint: { "background-color": C.agua } },
    { id: "viz-borda", type: "line", source: "vizinhos", layout: { "line-join": "round" }, paint: { "line-color": C.vizinho, "line-width": dobra(3, 1, 12, 330) } }, // cobre a fresta entre o desenho dos vizinhos (1:50 milhões) e a nossa fronteira, que é bem mais fina
    { id: "viz", type: "fill", source: "vizinhos", paint: { "fill-color": C.vizinho, "fill-antialias": false } },
    { id: "viz-fio", type: "line", source: "vizinhos", maxzoom: 7, paint: { "line-color": C.fio, "line-width": 0.7 } },
    { id: "terra", type: "fill", source: "mun", "source-layer": "mun", paint: { "fill-color": C.terra, "fill-antialias": false } },
    { id: "terra-costura", type: "line", source: "mun", "source-layer": "mun", maxzoom: 7, paint: { "line-color": C.terra, "line-width": 0.8 } },
    { id: "cor", type: "fill", source: "mun", "source-layer": "mun", paint: { "fill-color": pinturaCor(c.camada), "fill-antialias": false, "fill-opacity": forca(c.i >= 0) } },
    { id: "cor-costura", type: "line", source: "mun", "source-layer": "mun", maxzoom: 7, paint: { "line-color": pinturaCor(c.camada), "line-width": 0.7, "line-opacity": zoom(5.5, 1, 7, 0) } },
    { id: "sel-chao", type: "fill", source: "sel", paint: { "fill-color": C.terra, "fill-antialias": false } },
    { id: "sel-f", type: "fill", source: "sel", paint: { "fill-color": corDoLugar(), "fill-antialias": false, "fill-opacity": forca(false) } },
    { id: "trama", type: "fill", source: "mun", "source-layer": "mun", layout: { visibility: "none" }, paint: { "fill-pattern": "hachura", "fill-antialias": false, "fill-opacity": ["case", ["==", ["feature-state", "k"], 3], 1, 0] } },
    { id: "toque", type: "fill", source: "mun", "source-layer": "mun", paint: { "fill-color": C.tinta, "fill-antialias": false, "fill-opacity": ["case", ["boolean", ["feature-state", "h"], false], 0.14, 0] } },
    { id: "calor", type: "heatmap", source: "focos", maxzoom: 8, layout: { visibility: "none" }, paint: { "heatmap-weight": ["min", 1, ["+", 0.4, ["*", 0.12, ["get", "n"]]]], "heatmap-radius": zoom(...CALOR.raio), "heatmap-intensity": forcaCalor(), "heatmap-opacity": zoom(...CALOR.some), "heatmap-color": pinturaCalor() } },
    { id: "fio", type: "line", source: "mun", "source-layer": "lim", minzoom: 5, filter: ["==", ["get", "t"], 1], paint: { "line-color": C.fio, "line-width": zoom(5, 0.3, 7, 0.7, 11, 1.4), "line-opacity": zoom(5, 0.35, 6.5, 1) } },
    { id: "divisa", type: "line", source: "mun", "source-layer": "lim", filter: ["==", ["get", "t"], 2], layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": C.divisa, "line-width": zoom(3, 0.7, 6, 1.2, 10, 2) } },
    { id: "costa", type: "line", source: "mun", "source-layer": "lim", filter: ["==", ["get", "t"], 3], layout: { "line-join": "round" }, paint: { "line-color": C.costa, "line-width": zoom(3, 0.8, 8, 1.3) } },
    { id: "veu", type: "fill", source: "mun", "source-layer": "mun", layout: { visibility: "none" }, paint: { "fill-color": C.veu, "fill-antialias": false } },
    { id: "uf-casca", type: "line", source: "mun", "source-layer": "lim", layout: { "line-join": "round", "line-cap": "round", visibility: "none" }, paint: { "line-color": C.papel, "line-width": zoom(4, 3.6, 8, 5.4) } },
    { id: "uf", type: "line", source: "mun", "source-layer": "lim", layout: { "line-join": "round", "line-cap": "round", visibility: "none" }, paint: { "line-color": C.tinta, "line-width": zoom(4, 1.5, 8, 2.4) } },
    { id: "setor-f", type: "fill", source: "setores", paint: { "fill-color": ["match", ["get", "agua"], 1, C["setor-agua"], C["setor-terra"]], "fill-opacity": ["match", ["get", "muito"], 1, 0.72, 0.5] } },
    { id: "setor-l", type: "line", source: "setores", paint: { "line-color": ["match", ["get", "agua"], 1, C["setor-agua"], C["setor-terra"]], "line-width": zoom(9, 1.2, 14, 2.4) } },
    { id: "sel-casca", type: "line", source: "sel", layout: { "line-join": "round" }, paint: { "line-color": C.papel, "line-width": zoom(4, 4.5, 10, 6.5), "line-opacity": 0.95 } },
    { id: "sel", type: "line", source: "sel", layout: { "line-join": "round" }, paint: { "line-color": C.tinta, "line-width": zoom(4, 2, 10, 3) } },
    { id: "focos", type: "circle", source: "focos", minzoom: 6, layout: { visibility: "none", "circle-sort-key": ["get", "n"] }, paint: { "circle-color": C.f4, "circle-radius": zoom(...CALOR.bola.map((x, k) => (k % 2 ? ["*", x, ["+", 0.85, ["*", 0.04, ["min", 12, ["get", "n"]]]]] : x))), "circle-stroke-color": C.papel, "circle-stroke-width": zoom(6, 0.6, 8, 1.3), "circle-opacity": zoom(...CALOR.ponto), "circle-stroke-opacity": zoom(...CALOR.ponto) } },
    { id: "rios-n", type: "circle", source: "rios", minzoom: 4.6, filter: ["==", ["get", "s"], 0], layout: { visibility: "none" }, paint: { "circle-color": C.chuva, "circle-radius": zoom(4.6, 2.4, 9, 6), "circle-stroke-color": C.papel, "circle-stroke-width": 1.5 } },
    { id: "rios-f", type: "symbol", source: "rios", filter: [">", ["get", "s"], 0], layout: { visibility: "none", "icon-image": ["concat", "rio", ["get", "s"]], "icon-size": zoom(3, 0.72, 7, 1), "icon-allow-overlap": true, "symbol-sort-key": ["get", "s"] } },
    { id: "tremores", type: "circle", source: "tremores", layout: { visibility: "none", "circle-sort-key": ["get", "m"] }, paint: { "circle-color": C.tremor, "circle-opacity": 0.62, "circle-radius": ["interpolate", ["linear"], ["get", "m"], 1, 4, 3, 10, 5, 22], "circle-stroke-color": C.papel, "circle-stroke-width": 1.8 } },
    { id: "nomes", type: "symbol", source: "nomes", minzoom: 4.8, filter: menosA(c.i), layout: { "text-field": ["get", "n"], "text-font": LETRA, "text-size": ["interpolate", ["linear"], ["zoom"], 5, ["step", ["get", "h"], 11, 5e5, 13], 9, ["step", ["get", "h"], 13, 1e5, 15, 5e5, 18], 13, ["step", ["get", "h"], 16, 5e5, 22]], "symbol-sort-key": ["-", ["get", "h"]], "text-padding": 5, "text-max-width": 8, "text-variable-anchor": ["center", "top", "bottom"], "text-line-height": 1.05 }, paint: { "text-color": C.rotulo, "text-halo-color": C.halo, "text-halo-width": 1.5, "text-halo-blur": 0.3 } },
    { id: "ufs", type: "symbol", source: "ufs", maxzoom: 5.6, layout: { "text-field": ["get", "n"], "text-font": NEGRITO, "text-size": zoom(3, 11, 5, 15), "text-allow-overlap": false, "text-padding": 0 }, paint: { "text-color": C.rotulo, "text-halo-color": C.halo, "text-halo-width": 1.6 } },
    { id: "sel-n", type: "symbol", source: "nome-sel", minzoom: 4.4, layout: { "text-field": ["get", "n"], "text-font": NEGRITO, "text-size": zoom(5, 13, 9, 15.5, 13, 18), "text-anchor": ["match", ["get", "p"], 0, "top", "center"], "text-offset": ["match", ["get", "p"], 0, ["literal", [0, 0.45]], ["literal", [0, 0]]], "text-allow-overlap": true, "text-max-width": 8, "text-line-height": 1.05, "text-padding": 5 }, paint: { "text-color": C.rotulo, "text-halo-color": C.halo, "text-halo-width": 1.8 } },
    { id: "trem-n", type: "symbol", source: "tremores", minzoom: 4.4, layout: { visibility: "none", "text-field": ["number-format", ["get", "m"], { locale: "pt-BR", "min-fraction-digits": 1, "max-fraction-digits": 1 }], "text-font": NEGRITO, "text-size": 12, "text-offset": [0, 1.5], "text-anchor": "top", "text-optional": true }, paint: { "text-color": C.rotulo, "text-halo-color": C.halo, "text-halo-width": 1.6 } },
    { id: "ponto", type: "symbol", source: "ponto", layout: { "icon-image": "pino", "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-ignore-placement": true } },
    { id: "eu-halo", type: "circle", source: "eu", paint: { "circle-color": C.elo, "circle-opacity": 0.2, "circle-radius": 18 } },
    { id: "eu", type: "circle", source: "eu", paint: { "circle-color": C.elo, "circle-radius": 7, "circle-stroke-color": C.papel, "circle-stroke-width": 2.5 } },
  ];
  // com a água do OpenStreetMap na tela, o fundo passa a ser terra: a costa fica exata, e o que a nossa malha tem de simplificada some debaixo da água
  const chao = () => ({ id: "chao", type: "background", minzoom: PERTO, paint: { "background-color": C.terra } }), costaPerto = zoom(7.6, 1, 8.6, 0);
  // ruas, rios e bairros (esquema OpenMapTiles). Entram por baixo das divisas e por cima da cor: dá para ler a rua dentro da área pintada
  const via = (id, classe, minzoom, larg, op = 0.95) => ({ id, type: "line", source: "ofm", "source-layer": "transportation", minzoom, filter: ["match", ["get", "class"], classe, true, false], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": C.papel, "line-width": larg, "line-opacity": op } });
  const doPerto = () => [
    [{ id: "o-agua", type: "fill", source: "ofm", "source-layer": "water", minzoom: 7, filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": C.agua, "fill-opacity": zoom(7, 0, 8, 1) } }, "fio"],
    [{ id: "o-rio", type: "line", source: "ofm", "source-layer": "waterway", minzoom: 7.5, filter: ["match", ["get", "class"], ["river", "canal", "stream"], true, false], layout: { "line-cap": "round" }, paint: { "line-color": C.costa, "line-opacity": 0.8, "line-width": dobra(8, ["match", ["get", "class"], "river", 1, 0.2], 14, ["match", ["get", "class"], "river", 5, 1.6]) } }, "fio"],
    [{ id: "o-casa", type: "fill", source: "ofm", "source-layer": "building", minzoom: 14, paint: { "fill-color": C.divisa, "fill-opacity": zoom(14, 0, 14.6, 0.2) } }, "fio"],
    [via("o-r4", ["minor", "service"], 12, dobra(12, 0.5, 16, 9), 0.85), "fio"], [via("o-r3", ["tertiary", "secondary"], 9.5, dobra(9.5, 0.5, 16, 14)), "fio"], [via("o-r2", ["primary", "trunk"], 7.5, dobra(7.5, 0.6, 16, 18)), "fio"], [via("o-r1", ["motorway"], 7.5, dobra(7.5, 1, 16, 20)), "fio"],
    [{ id: "o-n-rio", type: "symbol", source: "ofm", "source-layer": "waterway", minzoom: 9.5, filter: ["==", ["get", "class"], "river"], layout: { "symbol-placement": "line", "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]], "text-font": LETRA, "text-size": 12, "symbol-spacing": 320 }, paint: { "text-color": C.elo, "text-halo-color": C.halo, "text-halo-width": 1.4 } }, "nomes"],
    [{ id: "o-n-rua", type: "symbol", source: "ofm", "source-layer": "transportation_name", minzoom: 13.2, layout: { "symbol-placement": "line", "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]], "text-font": LETRA, "text-size": 12, "symbol-spacing": 280 }, paint: { "text-color": C.tinta2, "text-halo-color": C.halo, "text-halo-width": 1.4 } }, "nomes"],
    [{ id: "o-n-bairro", type: "symbol", source: "ofm", "source-layer": "place", minzoom: 10.5, filter: ["match", ["get", "class"], ["village", "hamlet", "suburb", "quarter", "neighbourhood"], true, false], layout: { "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]], "text-font": LETRA, "text-size": zoom(10.5, 11.5, 14, 14), "text-max-width": 8, "symbol-sort-key": ["get", "rank"], "text-padding": 6 }, paint: { "text-color": C.tinta2, "text-halo-color": C.halo, "text-halo-width": 1.4 } }, "nomes"],
  ];
  const pontos = (l) => ({ type: "FeatureCollection", features: l.map(([lon, lat, properties = {}], k) => ({ type: "Feature", id: k + 1, geometry: { type: "Point", coordinates: [lon, lat] }, properties })) });
  const geo = (data, mais = {}) => ({ type: "geojson", data, ...mais });

  const m = new ml.Map({
    container: $(".gl", el), attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false, maxZoom: 16.5, minZoom: LONGE, maxBounds: [[-175, -84], [70, 78]], fadeDuration: 160, pixelRatio: Math.min(devicePixelRatio || 1, 2), bounds: caixaDoAlvo(alvo), fitBoundsOptions: { padding: folga, maxZoom: zoomMaximo(alvo) },
    transformRequest: (url, tipo) => (tipo === "Glyphs" && !/\/(0-255|256-511|8192-8447)\.pbf$/.test(url) ? { url: url.replace(/\d+-\d+\.pbf$/, "256-511.pbf") } : { url }), // letra que a fonte não tem é pulada, sem derrubar o resto do rótulo
    style: { version: 8, glyphs: raiz + "/fonts/{fontstack}/{range}.pbf", layers: camadas(), sources: {
      mun: { type: "vector", tiles: [raiz + "/malha/{z}/{x}/{y}.pbf"], minzoom: 1, maxzoom: 8, bounds: [-74.2, -34, -28.6, 5.4] }, vizinhos: geo(raiz + "/data/vizinhos.json", { maxzoom: 7 }),
      nomes: geo(pontos(Array.from({ length: L.total() }, (_, i) => [...L.rotulo(i), { n: L.nome(i), h: L.hab(i) || 1, i }]))), ufs: geo(pontos(L.UFS.map((u) => [...L.rotuloUf(u), { n: L.SIGLA[u] }]))),
      sel: geo(VAZIO), "nome-sel": geo(VAZIO), setores: geo(VAZIO), focos: geo(VAZIO), rios: geo(VAZIO), tremores: geo(VAZIO), ponto: geo(VAZIO), eu: geo(VAZIO) } },
  });
  m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation(); m.scrollZoom.setWheelZoomRate(1 / 150); const tela = m.getCanvas(); tela.setAttribute("aria-label", "Mapa. Setas movem, mais e menos mudam o zoom, Enter abre o município do centro.");

  // ---------- desenhos feitos na hora, na cor do tema ----------
  function imagens() {
    const px = 2, faz = (nome, w, h, fn) => { const cv = document.createElement("canvas"); cv.width = w * px; cv.height = h * px; const x = cv.getContext("2d"); x.scale(px, px); fn(x); const d = x.getImageData(0, 0, cv.width, cv.height); if (m.hasImage(nome)) m.updateImage(nome, d); else m.addImage(nome, d, { pixelRatio: px }); };
    faz("hachura", 9, 9, (x) => { x.strokeStyle = C.trama; x.lineWidth = 1.1; x.beginPath(); for (const o of [-9, 0, 9]) { x.moveTo(o, 9); x.lineTo(o + 9, 0); } x.stroke(); });
    for (const n of [1, 2, 3]) faz("rio" + n, 30, 30, (x) => { x.translate(15, 15); desenhaRio(x, n, C); });
    faz("pino", 34, 42, (x) => { x.translate(17, 40); desenhaPino(x, C); });
  }
  const ve = (id, sim) => m.getLayer(id) && m.setLayoutProperty(id, "visibility", sim ? "visible" : "none");

  // ---------- pintar a cena ----------
  function pinta(nova) {
    c = nova; if (!pronto) return; const k = classes(c);
    if (camadaPosta !== c.camada) {
      if ((camadaPosta === "nuvens") !== (c.camada === "nuvens")) recolore(); camadaPosta = c.camada; for (const [id, p] of [["cor", "fill-color"], ["cor-costura", "line-color"]]) m.setPaintProperty(id, p, pinturaCor(c.camada));
      ve("trama", c.camada === "avisos" && TRAMA.matches); for (const id of ["calor", "focos"]) ve(id, c.camada === "fogo"); ve("rios-n", c.camada === "enchentes"); for (const id of ["tremores", "trem-n"]) ve(id, c.camada === "tremores"); creditos();
    }
    for (let i = 0; i < k.length; i++) if (k[i] !== posto[i]) m.setFeatureState({ source: "mun", sourceLayer: "mun", id: L.cod(i) }, { k: k[i] }); posto = k;
    if (c.camada === "fogo" && Fogo.pronto() && fogoPosto !== Fogo.quando()) { fogoPosto = Fogo.quando(); m.getSource("focos").setData(Fogo.geojson()); folgaFogo = folgaCalor(Fogo.todos().map((o) => ({ x: mx(o.lon), y: my(o.lat), p: pesoFoco(o.n) }))); m.setPaintProperty("calor", "heatmap-intensity", forcaCalor()); m.setPaintProperty("calor", "heatmap-color", pinturaCalor()); }
    const comRios = c.camada === "enchentes" || (c.camada === "avisos" && !c.semRios); ve("rios-f", comRios); // no mapa de avisos entram os rios fora do normal; numa hora futura não, porque a leitura é de agora
    const rioAgora = (Rios.quandoGerado() || 1) + (Rios.vale() ? "" : " velho"); if (comRios && Rios.todas().length && rioPosto !== rioAgora) { rioPosto = rioAgora; m.getSource("rios").setData(pontos(Rios.todas().map((e) => [e.lon, e.lat, { s: Rios.sinal(e), e: e.n }]))); }
    if (c.camada === "tremores" && Tremores.todos().length && tremPosto !== Tremores.todos()[0].t) { tremPosto = Tremores.todos()[0].t; m.getSource("tremores").setData(pontos(Tremores.todos().map((t, n) => [t.lon, t.lat, { m: t.mag, n }]))); }
    for (const id of ["veu", "uf-casca", "uf"]) ve(id, !!c.u); if (c.u) { m.setFilter("veu", ["any", ["<", ["id"], c.u * 1e5], [">=", ["id"], (c.u + 1) * 1e5]]); for (const id of ["uf-casca", "uf"]) m.setFilter(id, ["any", ["==", ["get", "a"], c.u], ["==", ["get", "b"], c.u]]); }
    if (selPosta !== c.i) {
      const i = (selPosta = c.i), poe = (g) => { if (selPosta === i) { m.getSource("sel").setData(g); fora(i); } }, fora = (x) => { for (const id of ["cor", "cor-costura"]) m.setFilter(id, x >= 0 ? ["!=", ["id"], L.cod(x)] : null); m.setPaintProperty("cor", "fill-opacity", forca(x >= 0)); };
      if (i < 0) { m.getSource("sel").setData(VAZIO); fora(-1); } else { let bom = false; formas(L.sigla(i)).then((f) => { if (!bom) poe(f.de(L.cod(i))); }, () => { if (selPosta === i && !bom) selPosta = -2; }); exato(i).then((g) => { bom = true; poe(g); }, () => {}); } // o do site chega antes; o do IBGE, mais fino, entra por cima
      if (i < 0 || !c.setores) m.getSource("setores").setData(VAZIO);
      m.setFilter("nomes", menosA(i)); if (i < 0) m.getSource("nome-sel").setData(VAZIO); else { const b = L.caixa(i), [lo, la] = L.rotulo(i), n = L.nome(i), cabe = Math.ceil(Math.log2(64 / (512 * (my(b[1]) - my(b[3]))))); m.getSource("nome-sel").setData(pontos([[lo, b[1], { n, p: 0 }], [lo, la, { n, p: 1 }]])); m.setFilter("sel-n", ["==", ["get", "p"], ["step", ["zoom"], 0, cabe, 1]]); } // o nome fica embaixo do contorno enquanto a cidade é pequena na tela
    }
    m.setPaintProperty("sel-f", "fill-color", corDoLugar());
    m.getSource("ponto").setData(c.ponto && !(c.eu && c.ponto[0] === c.eu[0] && c.ponto[1] === c.eu[1]) ? pontos([c.ponto]) : VAZIO); m.getSource("eu").setData(c.eu ? pontos([c.eu]) : VAZIO);
  }
  function recolore() { // o tema mudou, ou o mapa passou a ser "visto do espaço", que tem cores próprias
    cores(); imagens(); for (const l of [...camadas(), ...(perto ? doPerto().map((x) => x[0]) : []), ...(comAgua ? [chao()] : [])]) if (m.getLayer(l.id)) for (const [p, x] of Object.entries(l.paint || {})) m.setPaintProperty(l.id, p, x); if (comAgua) m.setPaintProperty("costa", "line-opacity", costaPerto);
  }
  function creditos() { credito.innerHTML = textoCreditos(perto, quadros.length); }
  function chegaPerto() { // só quem se aproxima baixa as ruas
    if (perto || !pronto || m.getZoom() < PERTO) return; perto = true; m.addSource("ofm", { type: "vector", url: RUAS }); for (const [l, antes] of doPerto()) m.addLayer(l, antes); creditos();
    const chegou = (e) => { if (e.sourceId !== "ofm" || !e.tile || e.tile.state !== "loaded") return; m.off("sourcedata", chegou); comAgua = true; m.addLayer(chao(), "terra"); m.setPaintProperty("costa", "line-opacity", costaPerto); }; m.on("sourcedata", chegou);
  }

  // ---------- mover ----------
  function leva(a, f, { novo = true, calmo = false } = {}) {
    if (novo) solto = false; else if (solto) return; const b = caixaDoAlvo(a), p = respiro(f, tela.clientWidth, tela.clientHeight);
    const cam = m.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: p, maxZoom: zoomMaximo(a) }); if (!cam) return; m.stop(); if (calmo) m.jumpTo(cam); else m.easeTo({ ...cam, duration: novo ? 750 : 320, easing: (t) => 1 - (1 - t) ** 3 });
  }
  m.on("movestart", (e) => { if (e.originalEvent) solto = true; }); m.on("moveend", chegaPerto); m.on("zoomend", chegaPerto);

  // ---------- apontar e tocar ----------
  const PONTOS = ["setor-f", "rios-f", "rios-n", "tremores", "focos"], fino = matchMedia("(hover: hover) and (pointer: fine)");
  function embaixo(p, raio = 0) {
    const vis = PONTOS.filter((id) => m.getLayer(id) && m.getLayoutProperty(id, "visibility") !== "none"), area = raio ? [[p.x - raio, p.y - raio], [p.x + raio, p.y + raio]] : p, f = vis.length ? m.queryRenderedFeatures(area, { layers: vis })[0] : null;
    const t = m.queryRenderedFeatures(p, { layers: ["terra"] })[0]; return { i: t ? L.posicao(t.id) : -1, f: f ? { camada: f.layer.id, ...f.properties } : null };
  }
  const acende = (i) => { if (i === apontado) return; for (const [x, h] of [[apontado, false], [i, true]]) if (x >= 0) m.setFeatureState({ source: "mun", sourceLayer: "mun", id: L.cod(x) }, { h }); apontado = i; };
  let espera = 0, ultimo = null;
  m.on("mousemove", (e) => { if (!fino.matches) return; ultimo = e; espera ||= requestAnimationFrame(() => { espera = 0; if (!ultimo || m.isMoving()) return some(); const { i, f } = embaixo(ultimo.point, 3), h = i >= 0 || f ? dica(i, f) : ""; acende(f ? -1 : i); tela.style.cursor = h ? "pointer" : ""; poeDica(caixaDica, h, ultimo.point.x, ultimo.point.y, tela.clientWidth, tela.clientHeight); }); });
  const some = () => { ultimo = null; caixaDica.hidden = true; acende(-1); }; m.on("mouseout", some); m.on("movestart", some);
  m.on("click", umOuDois((e) => { // o duplo clique, quem trata é a própria biblioteca
    const dedo = e.originalEvent.pointerType === "touch" || !fino.matches, { i, f } = embaixo(e.point, dedo ? 14 : 4);
    if (f && (f.camada === "setor-f" || (f.camada === "focos" && i === c.i))) return aoSetor(f); if (f && f.camada.startsWith("rios")) return aoEscolher(Rios.todas()[f.e].mun[0]); if (f && f.camada === "tremores") return aoEscolher(Tremores.todos()[f.n].i);
    if (i < 0) return; if (dedo && m.getZoom() < 5.4 && c.i < 0 && c.u !== L.uf(i)) return aoEstado(L.uf(i)); aoEscolher(i); // com o dedo, no Brasil inteiro, primeiro abre o estado: município ali tem 2 ou 3 pixels
  }));
  tela.addEventListener("keydown", (e) => { if (e.key !== "Enter") return; const { i } = embaixo(m.project(m.getCenter())); if (i >= 0) aoEscolher(i); });

  const prontos = new Set(); m.on("sourcedata", (e) => { if (e.tile && quadros.includes(e.sourceId) && m.isSourceLoaded(e.sourceId)) prontos.add(e.sourceId); }); // imagens de satélite que já chegaram inteiras

  // ---------- nascer e falhar ----------
  const temMalha = () => { try { return m.querySourceFeatures("mun", { sourceLayer: "mun" }).length > 0; } catch (e) { return false; } };
  const primeira = new Promise((ok, nao) => {
    const prazo = setTimeout(() => { if (temMalha()) ok(); else nao(new Error("a malha não chegou")); }, 20000); m.on("styleimagemissing", () => {});
    const olha = () => { if (!pronto || !m.isSourceLoaded("mun") || !temMalha()) return; m.off("sourcedata", olha); m.off("render", olha); clearTimeout(prazo); m.once("render", () => { ok(); chegaPerto(); }); m.triggerRepaint(); };
    m.on("sourcedata", olha); m.on("render", olha); // o "load" do MapLibre espera TODAS as fontes: aqui basta a malha
    const nasce = () => { if (pronto || !m.style || !m.style._loaded) return; m.off("styledata", nasce); imagens(); pronto = true; pinta(c); creditos(); olha(); }; m.on("styledata", nasce); nasce();
  });
  m.on("error", (e) => { const t = String((e.error && e.error.message) || e.error || ""); if (!/openfreemap|gibs|Failed to fetch|NetworkError|AbortError/i.test(t)) console.warn("mapa:", t); });
  tela.addEventListener("webglcontextlost", () => { aoFalhar(); });

  return {
    m, pinta, leva, primeira, tamanho: () => m.resize(), zoom: (d) => { solto = true; m.easeTo({ zoom: m.getZoom() + d, duration: 260 }); },
    tema() { if (!pronto) return cores(); recolore(); camadaPosta = c.camada === "nuvens" ? "nuvens" : ""; for (const [id, p] of [["cor", "fill-color"], ["cor-costura", "line-color"]]) m.setPaintProperty(id, p, pinturaCor(c.camada)); pinta(c); },
    areas(fc, f) { m.getSource("setores").setData(fc); const b = caixaDe(fc); solto = true; const cam = m.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: respiro(f, tela.clientWidth, tela.clientHeight), maxZoom: 14 }); if (cam) m.easeTo({ ...cam, duration: 800 }); },
    quadros(lista) { // imagens de satélite, uma fonte por horário: trocar de hora é só trocar a opacidade. Cada uma só é baixada quando pedida
      if (lista.length && !protocolo) { protocolo = true; ml.addProtocol("nuvem", (r, corta) => faz(r.url.replace(/^nuvem:/, "https:"), corta.signal).then((data) => ({ data }))); } if (lista.length) faz = lista[0].faz;
      const ids = lista.map((q) => q.id); for (const id of quadros) if (!ids.includes(id)) { if (m.getLayer(id)) m.removeLayer(id); if (m.getSource(id)) m.removeSource(id); prontos.delete(id); } quadros = ids; naTela = -1;
      lista.forEach((q) => { if (m.getSource(q.id)) return; m.addSource(q.id, { type: "raster", tiles: [q.url.replace(/^https:/, "nuvem:")], tileSize: 294, maxzoom: q.zoom, bounds: [-100, -60, -15, 25] }); m.addLayer({ id: q.id, type: "raster", source: q.id, layout: { visibility: "none" }, paint: { "raster-opacity": 0, "raster-fade-duration": 0 } }, "fio"); }); creditos();
    },
    carrega(n) { ve(quadros[n], true); },
    mostraQuadro(n, suave = false) { // o velho começa a sumir um instante depois de o novo aparecer: é o que deixa o brilho das nuvens quase igual durante a troca
      if (n === naTela) return; const velho = quadros[naTela], muda = (id, op, duration, delay) => { if (!m.getLayer(id)) return; m.setPaintProperty(id, "raster-opacity-transition", { duration, delay }); m.setPaintProperty(id, "raster-opacity", op); }, anda = suave && !calmo(); naTela = n; ve(quadros[n], true);
      quadros.forEach((id, k) => muda(id, k === n ? 1 : 0, anda && (k === n || id === velho) ? 340 : 0, anda && id === velho ? 90 : 0));
    },
    carregou: (n) => prontos.has(quadros[n]),
    fecha: () => m.remove(),
  };
}
