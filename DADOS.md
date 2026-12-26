# Fontes de dados e atribuição

O AlertaBR mostra anúncios, então cada fonte foi olhada como **uso comercial**. "A confirmar" quer dizer que a fonte é pública, mas não achamos a licença escrita.

## Lidas pelo coletor

| Dado | Fonte | Ritmo | Uso |
|---|---|---|---|
| Avisos do tempo | [INMET](https://alertas2.inmet.gov.br/) | 5 min | Dado público federal, sem contrato de API. O horário dos avisos é o de Brasília |
| Focos de calor | [INPE, Programa Queimadas](https://terrabrasilis.dpi.inpe.br/queimadas/portal/) | 5 min | Dados abertos, citar a fonte. Para comparar dias, usar só o satélite de referência (AQUA_M-T) |
| Nível dos rios | [SACE, Serviço Geológico do Brasil](https://sace.sgb.gov.br/) | 25 min | Público, licença a confirmar. 226 estações em 19 bacias; 161 têm cotas de atenção, alerta e inundação |
| Tremores | [Centro de Sismologia da USP](https://sismo.iag.usp.br/) e Rede Sismográfica Brasileira | 1 h | Público, licença a confirmar |
| Notícias | Feeds de `relay/feeds.json` | cada feed a cada 15 min | Só título, link e nome do veículo. Cada veículo tem os seus termos: anote em `licenca` |
| Desastres | [GDACS](https://www.gdacs.org/) (ONU e União Europeia) e [USGS](https://earthquake.usgs.gov/) | com as notícias | Dados abertos, citar a fonte |

## Pedidas na hora

| Dado | Fonte | Uso |
|---|---|---|
| Previsão hora a hora | [MET Norway, Locationforecast 2.0](https://api.met.no/weatherapi/locationforecast/2.0/documentation) | CC BY 4.0. Passa por `functions/api/tempo.js`, com cache, como os termos pedem |
| Nuvens | [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/), camada `GOES-East_ABI_Band13_Clean_Infrared` (satélite da NOAA) | Uso livre, com o agradecimento que está na página Sobre |
| Desenho das áreas de risco | [SGB](https://geoportal.sgb.gov.br/) | Público, licença a confirmar |
| Contorno exato da cidade aberta | [IBGE, API de malhas](https://servicodados.ibge.gov.br/api/docs/malhas) | Dados abertos, citar a fonte |
| Ruas e rios de perto | [OpenFreeMap](https://openfreemap.org) | "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", sempre visível no mapa |
| CEP e endereço | [ViaCEP](https://viacep.com.br/), [BrasilAPI](https://brasilapi.com.br/) e [Photon](https://photon.komoot.io/) (OpenStreetMap) | Só quando a pessoa procura |
| Notícias que faltam | Busca do Google Notícias e do Bing Notícias | **Os termos falam em uso não comercial.** Decisão de quem publica |

## Guardadas no repositório (`geo/fontes/`)

| Dado | Fonte | Data |
|---|---|---|
| Malha dos municípios | IBGE, qualidade intermediária | consultada em 12/2026 |
| Bairros | IBGE, Censo 2022 | 2022 |
| Localidades (povoados, aldeias, quilombos) | IBGE, Localidades do Brasil 2022 | arquivo de 19/11/2025 |
| Distritos | IBGE, API de localidades | consultada em 12/2026 |
| População | IBGE, estimativa de 1º de julho de 2026 (tabela 6579) | 2026 |
| Áreas de risco | SGB: 18.936 áreas em 1.602 municípios, 4,9 milhões de pessoas | contagem de 25/12/2026 |
| Municípios mais suscetíveis | [Casa Civil, Nota Técnica 2/2025](https://www.gov.br/casacivil/pt-br/assuntos/cadastro-de-municipios-suscetiveis-a-eventos-de-enxurradas-e-inundacoes/documentos): 2.095 municípios | CC BY-ND 3.0. Dizer "mais suscetível", nunca "em alerta" |
| Países vizinhos | Natural Earth 1:50 milhões | domínio público |

O guia do que fazer cita a fonte no fim de cada risco: Defesa Civil Nacional e estaduais, Ministério da Saúde, governos e prefeituras e a USP. Ressaca, neblina e barragem usam também textos da imprensa, da concessionária da estrada e das empresas, por falta de um guia público completo.

## O que ficou de fora, e por quê

| Fonte | Motivo |
|---|---|
| Cemaden, painel de alertas | O `robots.txt` do painel proíbe leitura automática. Precisa de autorização do órgão |
| IDAP e Defesa Civil Alerta | O feed público não respondeu nas tentativas de 12/2026 |
| Open-Meteo grátis, RainViewer, Blitzortung, CARTO, EOX, Nominatim para sugestões | Os termos do acesso grátis não servem para site com anúncios ou para esse tipo de uso |
| InfoDengue | Licença não encontrada |

Este projeto não é afiliado nem endossado por nenhuma das instituições citadas. Em emergência: 199 (Defesa Civil) e 193 (Bombeiros).
