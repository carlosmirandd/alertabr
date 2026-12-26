// Título e descrição de cada página. Um lugar só para o navegador (que troca o título a cada toque) e para a prévia do link (functions/[pagina]/[[resto]].js).
// Aqui não entra a situação do momento: os aplicativos guardam a prévia por dias, e um aviso vencido assustaria, ou acalmaria, à toa.
import { NOME_UF, noEstado } from "./lugares.js";
import { GUIA } from "./guia-dados.js";

export const SITE = "https://alertabr.arimtech.com.br"; // depois de mudar, rode npm run prepara: ele leva o endereço para as páginas, o robots.txt e o mapa do site
export const BRASIL = ["AlertaBR: avisos do tempo, enchentes e queimadas na sua cidade", "Avisos do INMET, rios, áreas de risco e focos de calor em cada município do Brasil, com o que fazer em cada caso."];
export const cidade = (nome) => [`${nome}: avisos, tempo e risco de enchente`, `Avisos do INMET, previsão hora a hora, rios e áreas de risco em ${nome}. Veja a situação agora e o que fazer.`]; // nome = "Niterói, RJ" ou "Icaraí, Niterói, RJ"
export const estado = (u) => [`${NOME_UF[u]}: avisos do tempo, rios e queimadas`, `Avisos do INMET, rios fora do normal, áreas de risco, focos de calor e tremores ${noEstado(u)}, município por município.`];
export const guia = (r) => (r ? [`${GUIA[r].titulo}: o que fazer`, `${GUIA[r].frase} Veja o que fazer antes, na hora e depois, e para quem ligar.`] : ["O que fazer em cada risco", "Enchente, deslizamento, tempestade, calor, fogo e outros riscos: o que fazer antes, na hora e depois, com orientação oficial e telefones de emergência."]);
