# Arquitetura e decisões

## Do dado até a tela

1. O **coletor** (`relay/`) lê as fontes e grava cinco arquivos no R2: `estado.json` (avisos e contagem de focos), `focos.json` (cada foco), `rios.json`, `tremores.json` e `noticias.json`.
2. O **site** (`site/`) é estático. Ele lê esses arquivos em `alertabr-dados.arimtech.com.br` e, se a leitura direta falhar, pelo caminho reserva `/api/dados/` (`functions/api/dados`).
3. As **funções** (`functions/`) cuidam só do que é de uma cidade: previsão, histórico do rio e notícias que faltam. Todas têm cache. A função `[pagina]` põe o título e a imagem certos na prévia do link.

### O coletor em etapas

No plano grátis, um Worker tem 10 ms de CPU e 50 pedidos para fora por execução. Por isso o relógio (de 5 em 5 minutos) acorda **um** objeto durável, que faz uma etapa por alarme: cada alarme tem os próprios limites, e nunca há dois ao mesmo tempo. A etapa que falha volta em cerca de 10 minutos, sem insistir com a fonte. O registro de cada etapa aparece em Workers › `alertabr-coletor` › Observability.

### `estado.json`

```jsonc
{
  "v": 1,
  "gerado": 1798237551327,            // ms (UTC)
  "fontes": { "inmet": { "ok": true, "t": 1798237551327 }, "inpe": { "ok": true, "t": 1798237551327 } }, // t = última leitura BOA
  "resumo": { "focos": 7326, "focosRef": 575, "alertas": 6 },
  "alertas": [ { "id": 28966, "t": "Onda de Calor", "sev": 3, "ini": "2026-12-23 12:25", "fim": "2026-12-28 18:00", "r": ["riscos"], "i": ["o que fazer"], "n": 2257 } ],
  "s": [0, 0, 3],                     // gravidade de hoje por município (0 a 3), 5.570 posições
  "f": [0, 12, 0],                    // focos nas últimas 24 h por município
  "frp": { "123": 480 },              // potência dos focos (MW)
  "m": { "123": [0, 4] }              // município -> posições em "alertas"
}
```

Um município é sempre a sua **posição** (0 a 5569) em `site/data/cidades.json`, na ordem do código do IBGE. Assim nenhum arquivo repete nomes nem códigos. As horas dos avisos são de Brasília.

## Regras de segurança da informação mostrada

- Um rio em alerta aparece na placa principal da cidade mesmo sem aviso do INMET.
- Leitura velha nunca vira "sem aviso": passadas 3 horas sem o INMET, a página diz que não sabe.
- A hora na tela é a da última leitura boa, não a do arquivo.
- "Sem área mapeada" nunca é escrito como "sem risco".
- Estação de rio sem cota de referência não é chamada de "normal".
- Amarelo, laranja e vermelho são só dos avisos e dos rios. O fogo usa um magenta próprio, e as áreas de risco, azul.

## O site (`site/js/`)

Um módulo por assunto, sem montagem. O caminho principal:

| Módulo | Papel |
|---|---|
| `app.js` | estado da tela, navegação, abas e ações |
| `dados.js`, `avisos.js`, `rios.js`, `fogo.js`, `tremores.js`, `noticias.js`, `risco.js` | leitura e regras de cada dado, sem HTML |
| `lista.js`, `lugar.js`, `guia.js` | o conteúdo do painel: Brasil e estado, cidade, guia |
| `pecas.js`, `tela.js`, `icones.js` | peças de HTML e a troca só do que mudou, que preserva rolagem, foco e o que está aberto |
| `mapa.js`, `mapa-2d.js`, `mapa-comum.js` | o mapa em WebGL, o mapa em canvas e o que os dois dividem |
| `folha.js`, `regua.js`, `busca-ui.js`, `cartao.js` | painel que desliza no celular, réguas de horas, busca e imagem para compartilhar |

### Painel em abas

O nome do lugar e as abas ficam presos no topo, e só o conteúdo rola. A aba aberta mora em `history.state`: o botão voltar e o recarregar a devolvem, e o endereço continua limpo. As abas fechadas usam `hidden="until-found"`, então o Ctrl+F do navegador acha texto dentro delas onde há suporte. Um losango colorido na aba avisa que há perigo ali.

### Telas

| Tela | Desenho |
|---|---|
| Celular em pé e tablet em pé | mapa inteiro e painel que desliza, com três paradas |
| Celular deitado | painel ao lado, estreito |
| A partir de 840 px | painel ao lado, 372 a 460 px |
| A partir de 1500 px | lista de um lado e cidade do outro |

## Mapa

- A malha do IBGE é reduzida **por divisa** (topologia), uma vez por nível de zoom, e usada pelos dois lados: não surgem frestas entre vizinhos. Vira tiles vetoriais estáticos (`site/malha/`), e o navegador baixa só o que aparece.
- Ao abrir uma cidade, o contorno dela é trocado pelo de qualidade máxima do IBGE.
- Onde o WebGL falta, `mapa-2d.js` lê os mesmos tiles e desenha em `<canvas>`, com arrastar, pinça, roda e teclado.
- O fogo é um mapa de calor feito dos focos reais. As nuvens chegam da NASA com cores de arco-íris; `ceu.js` lê a cor de cada ponto e redesenha em branco, com roxo só nos topos mais frios.

## Busca

O índice (`site/data/busca/`) é fatiado pelo começo da palavra. O navegador baixa só a fatia do que a pessoa digitou, então o texto da busca não sai do aparelho. Só a procura por endereço e por CEP usa serviços de fora, e só quando a pessoa pede.

## Segurança

- Todo texto de fora é escapado (`esc()` em `site/js/texto.js`) antes de virar HTML. Link de notícia só passa se for `https`.
- As funções só consultam endereços fixos.
- Não há chave de API nem segredo no projeto.
