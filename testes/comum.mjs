// O que mais de um teste usa. Nenhum teste acessa a rede: quem precisa de uma fonte recebe uma resposta escrita aqui.
import { readFileSync, existsSync } from "node:fs";
import * as L from "../site/js/lugares.js";
const SITE = new URL("../site/", import.meta.url);
export const existe = (p) => existsSync(new URL(p, SITE)), bruto = (p) => readFileSync(new URL(p, SITE)), texto = (p) => bruto(p).toString("utf8"), json = (p) => JSON.parse(texto(p));
export const GEO = json("data/cidades.json"); L.instala(GEO);
export const mun = (cod) => L.posicao(cod); // posição de um município nos vetores
export const NITEROI = mun(3303302), ESTRELA = mun(4307807), MANAUS = mun(1302603), PORTO_ALEGRE = mun(4314902);
export { L };
