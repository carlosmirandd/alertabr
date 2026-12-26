import test from "node:test"; import assert from "node:assert/strict";
import * as B from "../site/js/busca.js"; import { L, json, texto, NITEROI, PORTO_ALEGRE } from "./comum.mjs";

const primeiro = (q, perto) => { const r = B.cidades(q, perto)[0]; return !r ? null : r.tipo === "uf" ? "UF " + L.SIGLA[r.u] : L.nomeCompleto(r.i); };
test("município: certo, sem acento, com o estado junto e com erro de digitação", () => {
  for (const q of ["Niterói", "niteroi", "NITEROI rj", "Niteori", "Niterio", "niteói"]) assert.equal(primeiro(q), "Niterói, RJ", q);
  assert.equal(primeiro("bom jesus pi"), "Bom Jesus, PI", "nome repetido se resolve pela sigla");
  assert.equal(primeiro("florianopolis"), "Florianópolis, SC"); assert.equal(primeiro("xyzxyz"), null);
});
test("estado pelo nome ou pela sigla", () => { assert.equal(primeiro("rj"), "UF RJ"); assert.equal(primeiro("pernambuco"), "UF PE"); });
test("quem está perto vem antes entre nomes iguais", () => {
  const uf = (perto) => B.cidades("bom jesus", perto).filter((r) => r.tipo === "mun" && L.nome(r.i) === "Bom Jesus")[0].i; // há Bom Jesus na PB, no PI, no RN, no RS e em SC
  assert.equal(L.sigla(uf(L.sede(PORTO_ALEGRE))), "RS"); assert.equal(L.sigla(uf(L.sede(L.acha("rn", "natal")))), "RN");
});
test("CEP, coordenada e rua são reconhecidos", () => {
  assert.deepEqual(B.interpreta("24230-153"), { tipo: "cep", cep: "24230153" }); assert.equal(B.interpreta("24230153").tipo, "cep");
  assert.deepEqual(B.interpreta("-22.9, -43.1"), { tipo: "ponto", lon: -43.1, lat: -22.9 }); assert.equal(B.interpreta("-43,1 -22,9").lat, -22.9, "vírgula decimal e ordem trocada"); assert.equal(B.interpreta("48.85, 2.35").tipo, "texto", "fora do Brasil não é ponto");
  assert.equal(B.interpreta("Rua Moreira César 10").rua, true); assert.equal(B.interpreta("").tipo, "vazio");
});
test("distância entre palavras corta cedo e conta troca de letras vizinhas como um erro", () => { assert.equal(B.distancia("niteori", "niteroi", 2), 1); assert.ok(B.distancia("abc", "xyzxyz", 2) > 2); });
test("bairros, distritos e povoados: 96 mil lugares em fatias, com a cidade certa", async () => {
  const lugares = B.criaLugares({ indice: async () => json("data/busca/indice.json"), carrega: async (n) => texto(`data/busca/${n}.txt`) });
  const acha = async (q) => (await lugares.procura(q)).map((r) => `${r.nome}|${L.nomeCompleto(r.i)}`);
  assert.ok((await acha("icarai niteroi"))[0] === "Icaraí|Niterói, RJ"); assert.ok((await acha("copacabana")).includes("Copacabana|Rio de Janeiro, RJ")); assert.ok((await acha("copacabna")).includes("Copacabana|Rio de Janeiro, RJ"), "erro de digitação");
  assert.equal((await lugares.acha(NITEROI, "icarai")).nome, "Icaraí", "endereço /rj/niteroi/icarai"); assert.equal(await lugares.acha(NITEROI, "nao-existe-aqui"), null); assert.ok(lugares.total() > 96000);
});
test("nome repetido: primeiro onde mora mais gente, sem tapar as cidades que começam igual", async () => {
  const lugares = B.criaLugares({ indice: async () => json("data/busca/indice.json"), carrega: async (n) => texto(`data/busca/${n}.txt`) });
  const acha = async (q, perto) => B.junta(B.cidades(q, perto), await lugares.procura(q, perto)).map((r) => (r.tipo === "mun" ? L.nomeCompleto(r.i) : r.tipo === "uf" ? "UF " + L.SIGLA[r.u] : `${r.nome}|${L.nomeCompleto(r.i)}`));
  const sj = await acha("são josé"); assert.deepEqual(sj.slice(0, 3), ["São José, SC", "São José dos Campos, SP", "São José do Rio Preto, SP"]);
  assert.ok((await acha("barra")).slice(0, 8).includes("Barra da Tijuca|Rio de Janeiro, RJ")); assert.ok(!(await acha("nova iguaçu")).slice(0, 2).some((x) => x.includes("|")), "bairro não passa na frente da cidade com o nome exato");
  assert.equal((await acha("centro", L.sede(NITEROI)))[0], "Centro|Niterói, RJ", "perto da pessoa vem antes");
  for (const [q, certo] of [["icarai", "Icaraí|Niterói, RJ"], ["niteroi icarai", "Icaraí|Niterói, RJ"], ["bairro icaraí", "Icaraí|Niterói, RJ"], ["porto alegre centro", "Centro Histórico|Porto Alegre, RS"], ["copacabana rio", "Copacabana|Rio de Janeiro, RJ"], ["cidade de santos", "Santos, SP"], ["cidade de deus rio de janeiro", "Cidade de Deus|Rio de Janeiro, RJ"], ["município de niterói", "Niterói, RJ"], ["rua gavião peixoto niterói", "Niterói, RJ"]]) assert.equal((await acha(q))[0], certo, q);
});
test("o nome de fora nunca vira HTML", () => { assert.ok(!/<img/.test(B.realce("<img src=x onerror=alert(1)>", "img"))); });
