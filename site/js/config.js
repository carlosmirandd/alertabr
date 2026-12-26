// Configuração do site. O endereço do próprio site fica em js/titulos.js (SITE).
window.ALERTABR = {
  // onde o coletor (relay/) publica estado.json, rios.json, focos.json, tremores.json e noticias.json
  DADOS: "https://alertabr-dados.arimtech.com.br/",
  RESERVA: "/api/dados/",                                              // os mesmos arquivos pelo endereço do site (functions/api/dados), se a leitura direta falhar. No seu computador é a pasta amostra/
  LOCAL: "/data/",                                                     // arquivos fixos do site: municípios, busca, contornos
  INTERVALO: 60000,                                                    // ms entre leituras (pausa com a aba escondida)
  VELHO: 30 * 60 * 1000,                                               // dados mais velhos que isso ganham aviso na tela
  // Anúncios (Google AdSense). Enquanto "cliente" estiver vazio NADA de anúncio é carregado e a faixa não aparece.
  //   cliente: "ca-pub-0000000000000000"   (seu ID de editor)      slotDesk: unidade 728x90      slotMovel: unidade 320x50
  // Para ver o espaço sem conta no AdSense, abra o site com ?ads=demo
  ADS: { dominios: ["alertabr.arimtech.com.br"], /* os anúncios só rodam nestes endereços (acrescente o seu domínio próprio aqui). Quem copiar o código para outro endereço não usa o seu ID */ cliente: "ca-pub-9830692597088821", slotDesk: "4129561005", slotMovel: "5343579484" }, // blocog (728x90) e blocop (320x50). A faixa só aparece quando o Google entrega um anúncio
};
