# Componentes de terceiros

| Componente | Onde | Licença |
|---|---|---|
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) 4.7.1 | `site/vendor/`, sem mudança | BSD 3-Clause |
| [Overpass](https://overpassfont.org/), fonte variável | `site/fonts/overpass.woff2` e as letras do mapa em `site/fonts/Overpass */` | SIL Open Font License 1.1 |
| [Phosphor Icons](https://phosphoricons.com/) | parte dos desenhos de `site/js/icones.js` | MIT |
| [Temaki](https://github.com/rapideditor/temaki) | parte dos desenhos de `site/js/icones.js` | CC0 1.0 |
| [Natural Earth](https://www.naturalearthdata.com/), pelo pacote [world-atlas](https://github.com/topojson/world-atlas) 2.0.2 | contorno dos países vizinhos | domínio público (dados), ISC (pacote) |
| [@mapbox/tiny-sdf](https://github.com/mapbox/tiny-sdf) 2 | usado só para gerar as letras do mapa (`geo/glifos.mjs`), não vai no site | BSD 2-Clause |

Os desenhos de enchente, acumulado de chuva e barragem foram montados aqui, com peças do Phosphor e do Temaki.

Mapa de rua: **OpenFreeMap © OpenMapTiles Data from OpenStreetMap**. O estilo é nosso; os dados são do OpenStreetMap, sob a ODbL.

As fontes dos dados estão em [DADOS.md](DADOS.md).
