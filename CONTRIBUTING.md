# Como contribuir

Obrigado por ajudar! O alertabr é pequeno de propósito: HTML + JS puro, sem build e sem dependências. Contribuições que mantêm isso são as mais fáceis de aceitar.

## Começando

```bash
git clone https://github.com/carlosmirandd/alertabr && cd alertabr
npm run dev       # http://localhost:8788, com um dia de amostra
npm test
```

Precisa só de Node 20+ (passo a passo completo no README, em "Rodar no seu computador").

## O que ajuda

- Corrigir erros nos dados ou nas fontes (se o INMET ou o INPE mudar o formato, o relay deve falhar de forma clara).
- Desempenho do mapa em celulares fracos.
- Acessibilidade (teclado, leitor de tela, contraste).
- Novas fontes oficiais por município, sempre com link para a fonte, licença que permita o uso e sem exigir chave. O que já foi olhado e ficou de fora está no `DADOS.md`.
- Traduções e melhorias nos cartões.

## Regras do projeto

- **Só dados oficiais e verificáveis.** Nada de estimativa própria apresentada como fato. Cite a fonte na interface.
- **Sem dependências novas** sem uma boa razão. Se precisar, explique no PR.
- **Texto vindo de fora é sempre escapado** antes de ir para o HTML (veja `esc()` em `site/js/texto.js`).
- **Mexeu em `site/`? Rode `npm run prepara`** antes do commit.
- Rode `npm test` antes de abrir o PR e descreva como testou a mudança (de preferência com uma captura de tela se mexer na interface).

## Pull requests

1. Abra uma issue antes de mudanças grandes, para alinharmos a ideia.
2. Um PR por assunto, com mensagem de commit clara.
3. Ao contribuir, você concorda que seu código é licenciado sob a MIT (`LICENSE`).

Dúvidas de segurança: veja `SECURITY.md`. Convivência: veja `CODE_OF_CONDUCT.md`.
