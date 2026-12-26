// O que fazer em cada risco. Texto próprio, em linguagem simples, escrito a partir das orientações oficiais citadas em "fontes" (todas abertas e lidas em 25/12/2026).
// Só entra aqui o que a fonte diz. Sem fonte, sem instrução.
const SEDEC = "https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil/informacoes-uteis/centro-nacional-de-gerenciamento-de-riscos-e-desastres-cenad/";
const PR = ["Defesa Civil do Paraná: como proceder em eventos meteorológicos", "https://www.defesacivil.pr.gov.br/Pagina/Veja-como-proceder-ao-receber-um-SMS-para-os-eventos-metereologicos-abaixo"];

export const GUIA = {
  enchente: {
    slug: "enchente", nome: "Enchente", titulo: "Enchente, enxurrada e alagamento", frase: "A água sobe mais rápido do que parece. Saia cedo e nunca tente atravessar.", ligue: [199, 193],
    agora: ["Proteja primeiro as pessoas. Móveis e objetos ficam para depois.", "Vá para o abrigo ou para o ponto seguro que a prefeitura indicar.", "Não entre na água: ela pode transmitir doenças. Só em último caso, e calçado.", "De carro, não atravesse se a água passar da metade da roda. Se ela chegar ao batente da porta, saia do carro.", "Não deixe crianças brincarem na água."],
    antes: ["Guarde documentos e objetos de valor em sacos plásticos bem fechados.", "Coloque os móveis no alto e tire os animais de casa.", "Desligue os aparelhos e o quadro de energia e feche o registro da água."],
    depois: ["Só volte quando a água baixar e o caminho estiver seguro. Volte de dia e veja se a casa corre risco de desabar.", "Mantenha a energia desligada e o gás desconectado até conferir a casa.", "Tire a lama e desinfete o que molhou. Cuidado com cobras, aranhas e ratos.", "Não beba essa água nem use água de poço ou de fonte, e jogue fora a comida que teve contato com a enchente."],
    fontes: [["Defesa Civil Nacional: inundações", SEDEC + "Inundaes.pdf"], ["Defesa Civil Nacional: enxurradas", SEDEC + "Enxurradas.pdf"], PR],
  },
  deslizamento: {
    slug: "deslizamento", nome: "Deslizamento", titulo: "Deslizamento de terra", frase: "Fique atento aos sinais. Se a terra se mexer, saia na hora.", ligue: [199, 193],
    sinais: ["Trincas no chão e rachaduras novas nas paredes", "Postes, árvores ou muros inclinados", "Terra se mexendo"],
    agora: ["Se a terra se mexer, saia na hora para o lugar seguro que você já escolheu.", "Avise a Defesa Civil pelo 199.", "Acompanhe os boletins da Defesa Civil da sua cidade."],
    antes: ["Escolha com antecedência um lugar seguro para onde a família vai.", "Observe trincas no terreno e rachaduras nas paredes."],
    depois: ["Não volte antes de a Defesa Civil avaliar o local."],
    fontes: [PR, ["Defesa Civil Nacional: chuvas intensas", SEDEC + "chuvasintensas.pdf"]],
  },
  tempestade: {
    slug: "tempestade", nome: "Tempestade e vendaval", titulo: "Tempestade e vendaval", frase: "Entre, feche tudo e espere o vento parar.", ligue: [199, 193],
    agora: ["Procure abrigo e só saia quando o vento parar.", "Feche bem portas e janelas e proteja a cabeça de objetos que possam cair.", "Fique longe de árvores e de coberturas metálicas frágeis.", "Desligue os aparelhos da tomada e feche o gás e a água.", "Se estiver dirigindo, pare em lugar seguro, longe de árvores, torres e placas."],
    antes: ["Confira se o telhado está bem preso.", "Avise a prefeitura sobre árvores doentes ou com risco de cair.", "Tire objetos pesados do alto de estantes e prateleiras."],
    depois: ["Não encoste em fios caídos. Avise logo os Bombeiros (193) ou a Defesa Civil (199)."],
    fontes: [["Ministério da Integração: como proceder em vendavais", "https://www.gov.br/mdr/pt-br/ultimas-noticias/saiba-como-proceder-em-casos-de-vendaval"], PR],
  },
  raio: {
    slug: "raios", nome: "Raios", titulo: "Raios", frase: "Entre num prédio ou num carro fechado e espere a tempestade passar.", ligue: [193, 192],
    agora: ["Abrigue-se dentro de um prédio. Um carro fechado também protege bem.", "Saia de área aberta e fique longe de árvore isolada e de objetos de metal.", "Tire os aparelhos da tomada.", "Se o cabelo arrepiar ou a pele formigar, agache-se."],
    fontes: [PR],
  },
  granizo: {
    slug: "granizo", nome: "Granizo", titulo: "Granizo", frase: "Fique abrigado até parar.", ligue: [199, 193],
    agora: ["Fique abrigado até o granizo parar.", "No carro, fique dentro dele. Se tiver papelão, proteja o para-brisa.", "Com trovoada, fique longe de estruturas de metal."],
    depois: ["Não suba no telhado molhado para consertar telhas."],
    fontes: [PR],
  },
  calor: {
    slug: "onda-de-calor", nome: "Onda de calor", titulo: "Onda de calor", frase: "Beba água antes de sentir sede e fuja do sol forte.", ligue: [192],
    sinais: ["Dor de cabeça, tontura e náusea", "Pele quente e seca, pulso rápido", "Confusão mental, desmaio ou convulsão: é emergência"],
    agora: ["Beba água mesmo sem sede. Evite álcool e cafeína.", "Fique em lugar fresco nas horas mais quentes e use roupas leves e claras.", "Deixe atividades ao ar livre para o começo da manhã ou o fim da tarde.", "Dê mais atenção a idosos, crianças e gestantes.", "Alguém passou mal? Leve para a sombra, tire o excesso de roupa, ofereça água fria e ponha compressas frias na testa, no pescoço, nas axilas e nas virilhas. Se for grave, ligue 192."],
    fontes: [["Ministério da Saúde: ondas de calor", "https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/o/ondas-de-calor"], ["Ministério da Saúde: insolação", "https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/i/insolacao"]],
  },
  seco: {
    slug: "ar-seco", nome: "Ar seco", titulo: "Baixa umidade do ar", frase: "Com a umidade abaixo de 30%, beba mais água e umedeça a casa.", ligue: [192],
    agora: ["Beba mais água ao longo do dia.", "Evite exercício ao ar livre e exposição ao sol.", "Umedeça o ambiente com umidificador, toalhas molhadas ou um recipiente com água.", "Use soro fisiológico no nariz e lubrificante nos olhos.", "Não acenda fogo perto de mato ou terreno baldio."],
    fontes: [["Prefeitura de São Paulo: baixa umidade do ar", "https://www.prefeitura.sp.gov.br/cidade/secretarias/upload/saude/Cartaz_Baixa_umidade_do_ar_11072022.pdf"], ["Ministério da Saúde: fumaça e baixa umidade", "https://agenciagov.ebc.com.br/noticias/202408/confira-orientacoes-do-ministerio-da-saude-para-evitar-exposicao-a-fumaca-e-baixa-umidade"]],
  },
  frio: {
    slug: "frio", nome: "Frio e geada", titulo: "Onda de frio e geada", frase: "Aqueça o corpo e nunca feche totalmente o cômodo com aquecedor ligado.", ligue: [192, 199],
    sinais: ["Tremores, cansaço extremo, sonolência e confusão mental são sinais de hipotermia", "Em bebês: pele vermelha, brilhante e fria, com pouca energia"],
    agora: ["Use agasalho, touca e cobertor, e troque logo a roupa molhada.", "Tome bebidas quentes e evite álcool, que favorece a hipotermia.", "Com aquecedor, lareira ou fogão a lenha, deixe uma fresta aberta para o monóxido de carbono sair.", "Não acenda álcool em latas nem seque roupa em cima do aquecedor.", "Idoso com confusão, calafrio ou falta de ar precisa de atendimento médico."],
    antes: ["Mantenha em dia as vacinas contra gripe e covid-19."],
    fontes: [["Ministério da Saúde: Nota Técnica nº 5/2025, ondas de frio", "https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/e/emergencias-climaticas/notas-tecnicas-e-informativas/nota-tecnica-no-5-2025-cgpresp-demsp-svsa-ms"], ["Defesa Civil de Curitiba: aquecedores e lareiras", "https://www.curitiba.pr.gov.br/noticias/defesa-civil-orienta-sobre-o-uso-seguro-de-aquecedores-e-lareiras/83903"]],
  },
  fogo: {
    slug: "incendio-florestal", nome: "Incêndio no mato", titulo: "Incêndio em mato e floresta", frase: "Viu fogo no mato? Ligue 193 e não tente apagar sozinho.", ligue: [193, 199],
    agora: ["Ligue para os Bombeiros (193) e diga o local exato, com pontos de referência.", "Avise os vizinhos.", "Não enfrente o fogo sozinho nem sem treinamento e equipamento.", "Siga as instruções dos Bombeiros e da Defesa Civil."],
    antes: ["Não queime lixo nem pasto, não solte balão e não jogue bituca na mata ou na estrada.", "Em sítio ou fazenda, abra e limpe o aceiro antes da seca.", "Combine com os vizinhos como avisar uns aos outros."],
    depois: ["Registre os danos com fotos e faça o boletim de ocorrência."],
    fontes: [["Governo de São Paulo: guia de prevenção a incêndios (2025)", "https://sigam.ambiente.sp.gov.br/sigam3/Repositorio/562/Documentos/Tutoriais/2025_guia_incendios.pdf"], PR],
  },
  fumaca: {
    slug: "fumaca", nome: "Fumaça", titulo: "Fumaça de queimadas", frase: "Feche a casa nas horas de mais fumaça e evite esforço ao ar livre.", ligue: [192, 193],
    agora: ["Fique dentro de casa e feche portas e janelas nas horas de mais fumaça.", "Beba mais água.", "Evite exercício ao ar livre, principalmente entre 12h e 16h.", "Se precisar sair, use máscara N95 ou PFF2 bem ajustada.", "No carro, feche os vidros e ligue o ar em recirculação.", "Crianças pequenas, idosos, gestantes e quem tem asma ou doença do coração devem procurar atendimento no primeiro sintoma."],
    depois: ["Limpe as cinzas com pano úmido, sem varrer nem usar aspirador comum."],
    fontes: [["Ministério da Saúde: queimadas, recomendações para a população (2026)", "https://www.gov.br/saude/pt-br/composicao/svsa/saude-ambiental/vigiar/publicacoes/queimadas-e-incendios-florestais-alerta-de-risco-sanitario-e-recomendacoes-para-a-populacao"]],
  },
  ressaca: {
    slug: "ressaca", nome: "Ressaca", titulo: "Ressaca do mar", frase: "Com ressaca, o mar alcança onde você não espera.", ligue: [193, 199],
    agora: ["Não entre no mar, nem para esportes.", "Fique longe de pedras, costões e mirantes: a onda pode chegar mais alto.", "Respeite as bandeiras e as ordens dos guarda-vidas.", "Não tente resgatar ninguém por conta própria. Ligue 193.", "Pescador, não saia para o mar enquanto o aviso estiver valendo."],
    fontes: [["Agência Brasil: ressaca e cuidados na praia (jan/2026)", "https://agenciabrasil.ebc.com.br/geral/noticia/2026-01/rj-praias-seguem-com-ressaca-e-banhistas-devem-evitar-entrar-no-mar"], ["Diário do Rio: recomendações dos Bombeiros e do COR-Rio", "https://diariodorio.com/marinha-alerta-para-ressaca-no-rio-com-ondas-de-ate-3-metros-entre-domingo-e-terca/"]],
  },
  tremor: {
    slug: "terremoto", nome: "Terremoto", titulo: "Terremoto", frase: "Proteja a cabeça e não saia correndo.", ligue: [199, 193],
    agora: ["Dentro de casa, fique embaixo de uma mesa ou da cama, ajoelhado e com os braços sobre a cabeça.", "Na cama, proteja a cabeça com o travesseiro.", "Na rua, vá para um espaço aberto, longe de prédios, muros e do que possa tombar.", "Não use o elevador e não saia correndo: a fuga afobada causa acidentes."],
    antes: ["Não deixe a cama perto de janela nem embaixo de lustre.", "Guarde os objetos pesados nas prateleiras de baixo."],
    depois: ["Abra portas e janelas para garantir a saída.", "Feche o gás, a luz e a água.", "Espere novos tremores e siga só informação oficial."],
    fontes: [["Centro de Sismologia da USP: saiba como agir", "https://sismo.iag.usp.br/saibacomoagir/impressao"]],
  },
  nevoeiro: {
    slug: "neblina", nome: "Neblina", titulo: "Neblina na estrada", frase: "Farol baixo, distância e nada de parar na pista.", ligue: [191, 193],
    agora: ["Reduza a velocidade aos poucos e aumente a distância do carro da frente.", "Use só o farol baixo. O alto piora a visão.", "Não ligue o pisca-alerta com o carro andando.", "Não pare na pista. Se precisar parar, procure um posto ou outro lugar fora da rodovia."],
    fontes: [["RioSP: cuidados com a neblina (jun/2026)", "https://rodovias.motiva.com.br/riosp/noticias/2026/junho/neblina-exige-atencao-redobrada-dos-motoristas-durante-o-inverno/"]],
  },
  barragem: {
    slug: "barragem", nome: "Barragem", titulo: "Rompimento de barragem", frase: "Tocou a sirene, saia na hora pela rota de fuga.", ligue: [199, 193],
    agora: ["Pare o que estiver fazendo e saia pela rota de fuga marcada com placas.", "Leve só o que couber numa sacola.", "Ajude quem tem dificuldade para andar.", "Fique no ponto de encontro até as autoridades chegarem."],
    antes: ["Descubra se a sua casa fica na área que a água ou a lama pode atingir.", "Aprenda a rota de fuga e o ponto de encontro, e participe dos simulados."],
    fontes: [["Defesa Civil de Minas Gerais: plano de segurança de barragens", "https://www.mg.gov.br/system/files/media/documento_detalhado/2025-02/plano_seguranca_barragens_03.05.19.pdf"], ["Mineração Usiminas: cartilha do plano de emergência", "https://www.usiminas.com/wp-content/uploads/2023/01/Cartilha-PAEBM-V2.pdf"], ["CPFL: o que fazer quando a sirene tocar", "https://grupocpfl.com.br/sites/default/files/2025-04/Folder%20PCH%20S%C3%A3o%20Jos%C3%A9.pdf"]],
  },
};
export const ORDEM = ["enchente", "deslizamento", "tempestade", "raio", "granizo", "calor", "seco", "fogo", "fumaca", "frio", "ressaca", "nevoeiro", "tremor", "barragem"];
export const porSlug = (s) => ORDEM.find((k) => GUIA[k].slug === s || k === s) || "";

// risco de um aviso -> guias que servem para ele (o primeiro é o principal)
const PARA = { chuva: ["enchente", "tempestade", "raio"], acumulado: ["enchente", "deslizamento"], tempestade: ["tempestade", "raio", "granizo"], vendaval: ["tempestade"], vento: ["tempestade"], calor: ["calor"], seco: ["seco", "fogo"], frio: ["frio"], granizo: ["granizo", "tempestade"], nevoeiro: ["nevoeiro"], enchente: ["enchente"], deslizamento: ["deslizamento"], fogo: ["fogo", "fumaca"], fumaca: ["fumaca"], tremor: ["tremor"], ressaca: ["ressaca"], raio: ["raio", "tempestade"], barragem: ["barragem"], aviso: ["tempestade"] };
export const guiasDe = (risco) => PARA[risco] || PARA.aviso;
// palavras que levam ao guia na busca
export const SINONIMOS = { enchente: "enchente enxurrada alagamento inundacao cheia rio transbordou alagou", deslizamento: "deslizamento desmoronamento desabamento encosta morro barranco terra", tempestade: "tempestade temporal vendaval vento ventania ciclone tornado chuva forte", raio: "raio raios relampago trovao trovoada", granizo: "granizo pedra gelo", calor: "calor insolacao onda de calor quente", seco: "seco seca umidade estiagem tempo seco ar seco", fogo: "fogo incendio queimada queimadas mato floresta foco", fumaca: "fumaca ar poluicao respirar mascara", frio: "frio geada neve friagem hipotermia aquecedor", ressaca: "ressaca mar onda praia maremoto", nevoeiro: "neblina nevoeiro cerracao estrada", tremor: "terremoto tremor sismo abalo", barragem: "barragem rompimento sirene mineracao" };
