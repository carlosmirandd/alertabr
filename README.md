# AlertaBR

![licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green) ![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-0f4c81)

**[alertabr.arimtech.com.br](https://alertabr.arimtech.com.br)**

Os riscos do dia em cada um dos **5.570 municípios** do Brasil, num mapa só: avisos do INMET, nível dos rios, áreas de risco, focos de calor, nuvens vistas do espaço e tremores de terra. Você procura a cidade, o bairro ou o CEP e vê o que vale agora, o que vem por aí e o que fazer.

![Tela inicial no computador](docs/prints/pc-inicio.jpg)

- Sem build, sem framework e sem chave de API: HTML, CSS e módulos JavaScript puros. A única biblioteca é o [MapLibre GL](https://maplibre.org), já incluída em `site/vendor/`.
- Funciona **com e sem placa de vídeo**: onde o WebGL falta, um segundo mapa em `<canvas>` faz os mesmos gestos e mostra as mesmas camadas.
- Instala como aplicativo e abre sem internet, com a última leitura que chegou.

## O que tem

| Camada | Fonte | O que mostra |
|---|---|---|
| **Avisos** | INMET | O que vale agora e o que começa nos próximos dias, por município, com um quadro por dia e uma régua de horas |
| **Enchentes** | SGB (SACE) e Casa Civil | 226 estações de rio, 18.936 áreas de risco mapeadas e os municípios mais suscetíveis |
| **Fogo** | INPE | Cada foco de calor das últimas 24 horas no lugar em que o satélite viu |
| **Nuvens** | NASA GIBS (GOES-East) | As últimas horas em infravermelho; o roxo marca os topos mais frios, de temporal |
| **Tremores** | USP e Rede Sismográfica Brasileira | Os últimos 90 dias |

A página de cada cidade (`/rs/estrela`, `/rj/niteroi`) junta tudo em abas: **Agora, Previsão, Riscos, Notícias e Ajuda**. Há também um [guia do que fazer](https://alertabr.arimtech.com.br/guia) em 14 riscos, com o link da fonte de cada um, os telefones de emergência e o cadastro de avisos por SMS da Defesa Civil.

![No celular: cidade, previsão, riscos e guia](docs/prints/celular.jpg)

A busca acha 96 mil lugares (municípios, distritos, bairros, povoados, aldeias) dentro do próprio site, aceita erro de digitação e entende CEP e endereço.

## Como funciona

```
INMET, INPE, SGB, USP, feeds de notícias, GDACS, USGS
        │  a cada 5 min (cada fonte no seu ritmo)
        ▼
coletor (relay/, Cloudflare Worker) ──► arquivos JSON no R2 ──► site estático (Cloudflare Pages)
                                                                   │
MET Norway, SGB, busca de notícias ──► functions/api/ (com cache) ─┘
```

O navegador nunca espera uma fonte pública lenta para abrir a página: ele lê arquivos prontos. Se uma fonte cai, fica valendo a última leitura boa, com a hora dela na tela. Leitura velha nunca aparece como "sem aviso".

Os detalhes estão em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Rodar no seu computador

Precisa só de [Node.js](https://nodejs.org) 20 ou mais novo. Não precisa instalar nada nem ter conta em lugar nenhum.

```bash
git clone https://github.com/carlosmirandd/alertabr
cd alertabr
npm run dev        # http://localhost:8788
```

Em `localhost` o site mostra a **amostra** da pasta `amostra/`, um dia de verdade (25/12/2026). Para ver os dados do ar, abra `http://localhost:8788/?feed=1`. Para trocar a amostra pelos dados de agora, rode `npm run semente`.

| Comando | Para quê |
|---|---|
| `npm run dev -- 3000` | usar outra porta |
| `npm test` | testes (sem dependências) |
| `npm run prepara` | **rode sempre que mexer em `site/`, antes do commit**: atualiza as versões do service worker, o sitemap e as rotas. O teste reclama se faltar |
| `npm run semente` | roda o coletor uma vez e grava em `amostra/` |
| `npm run geo` | refaz a malha, o índice da busca e os arquivos de risco a partir de `geo/fontes/` |
| `npm run previas` | refaz as imagens da prévia do link (precisa do Playwright) |

## Onde cada coisa mora

| Pasta | O que é |
|---|---|
| `site/` | o site publicado: `index.html`, `estilo.css`, `js/` (um módulo por assunto), `malha/` (tiles), `data/` (cidades, busca, risco, contornos), `previas/` |
| `relay/` | o coletor: uma etapa por fonte (`etapas.mjs`), a versão da Cloudflare (`worker.mjs`) e a lista de feeds (`feeds.json`) |
| `functions/` | previsão, rio, notícias, cópia dos dados e o título de cada página para a prévia do link |
| `geo/` | os programas e as fontes que geram a malha, os lugares e as letras do mapa |
| `testes/` | os testes |

## Publicar (Cloudflare)

O site é um projeto do **Cloudflare Pages** ligado a este repositório: cada push na `main` publica a pasta `site/`. Não há comando de montagem.

O coletor é publicado à parte, porque quase nunca muda:

```bash
npx wrangler login        # uma vez, na conta do projeto
npm run coletor
```

Para montar tudo numa conta nova:

1. Crie um bucket no R2 chamado `alertabr`, com CORS de leitura (`cors.json`) e um domínio seu.
2. Rode `npm run coletor`. Ele cria o Worker `alertabr-coletor`, que acorda de 5 em 5 minutos e grava no bucket. Não tem senha nem token: o R2 chega por ligação direta.
3. Crie o projeto do Pages: branch `main`, sem comando de montagem, pasta de saída `site`, e a ligação `DADOS` para o bucket `alertabr`.
4. Troque o endereço dos dados em `site/js/config.js` e o do site em `site/js/titulos.js`, e rode `npm run prepara`.

Tudo cabe no plano grátis. A cota de 100 mil pedidos por dia vale para a conta inteira e só conta as funções e o coletor: as páginas e os arquivos do site não entram nela.

> `worker-cron/` e `.github/workflows/relay.yml` são da hospedagem anterior e saem quando o endereço antigo for desligado.

## Notícias

O coletor lê os feeds de `relay/feeds.json` e guarda só título, link e nome do veículo. Um filtro (`shared/relevancia.mjs`) deixa passar só chuva, enchente, fogo, calor, frio, seca e outros riscos, e cada notícia é ligada aos municípios que ela cita. Cada feed tem os campos `licenca` (anote ali os termos de uso) e `ativo` (ponha `false` para desligar).

Quando faltam notícias da cidade, a função `/api/noticias` completa com a busca do Google e do Bing. **Os termos dessas duas buscas falam em uso não comercial**: para desligar, apague `functions/api/noticias.js`.

## Anúncios

Ficam em `ADS`, no `site/js/config.js`, e só aparecem nos domínios da lista `dominios`. A faixa tem espaço próprio e não cobre o mapa nem os botões. Para ver só o espaço, abra `?ads=demo`.

## Limites

- **Não é um serviço oficial e não substitui a Defesa Civil.** Em emergência, ligue 199 (Defesa Civil) ou 193 (Bombeiros).
- Foco de calor é detecção de satélite, não incêndio confirmado. O mesmo fogo costuma aparecer em vários satélites.
- Área de risco é um cadastro de lugares visitados por técnicos, não um aviso de agora. Município sem área mapeada não está livre de risco.
- Não mostra alagamento de rua na hora em que acontece: nenhuma fonte informa isso para o país todo.
- INMET, INPE e SGB não publicam contrato de API. Se o formato mudar, a etapa falha, o erro fica no registro do coletor e o site diz de quando é a última leitura.

## Contribuindo

Ideias e PRs são bem-vindos: [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) e [código de conduta](CODE_OF_CONDUCT.md).

Fontes e termos de cada dado: [DADOS.md](DADOS.md). Componentes de terceiros: [THIRD-PARTY.md](THIRD-PARTY.md). Código sob licença MIT.
