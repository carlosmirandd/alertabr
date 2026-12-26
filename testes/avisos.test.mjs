import test from "node:test"; import assert from "node:assert/strict";
import * as A from "../site/js/avisos.js"; import * as Q from "../site/js/quando.js"; import { GEO, NITEROI, ESTRELA } from "./comum.mjs";

const T = Date.parse("2026-12-25T19:30:00-03:00"), H = 3600e3, N = GEO.c.length;
const aviso = (id, t, sev, ini, fim) => ({ id, t, sev, ini, fim, r: [" Risco de  algo. ", ""], i: [] });
const estado = (alertas, m, extra = {}) => ({ v: 1, gerado: T, fontes: { inmet: { ok: true, t: T }, inpe: { ok: true, t: T } }, alertas, s: new Array(N).fill(0), f: [], m, ...extra });

test("o mesmo aviso em hoje e nos próximos dias vira um só", () => {
  const P = A.prepara(estado([aviso(7, "Tempestade", 1, "2026-12-25 10:00:00", "2026-12-26 10:00:00"), aviso(7, "Tempestade", 1, "2026-12-25 10:00:00", "2026-12-26 10:00:00")], { [ESTRELA]: [0, 1] }));
  assert.equal(P.lista.length, 1); assert.equal(P.lista[0].n, 1); assert.deepEqual(P.lista[0].r, ["Risco de algo."], "texto limpo, sem vazio");
  assert.equal(P.lista[0].ini, Date.parse("2026-12-25T10:00:00-03:00"), "o INMET escreve a hora de Brasília");
});
test("em vigor antes, o mais grave primeiro; previsto depois", () => {
  const P = A.prepara(estado([aviso(1, "Chuvas Intensas", 1, "2026-12-25 10:00:00", "2026-12-26 10:00:00"), aviso(2, "Onda de Calor", 3, "2026-12-25 10:00:00", "2026-12-28 18:00:00"), aviso(3, "Vendaval", 2, "2026-12-27 00:00:00", "2026-12-27 23:59:59")], { [NITEROI]: [0, 1, 2] }));
  const { agora, depois } = A.doMunicipio(P, NITEROI, T);
  assert.deepEqual(agora.map((a) => a.t), ["Onda de Calor", "Chuvas Intensas"]); assert.deepEqual(depois.map((a) => a.t), ["Vendaval"]);
  assert.equal(A.gravidades(P, T)[NITEROI], 3); assert.equal(A.gravidades(P, T + 60 * H)[NITEROI], 3); assert.equal(A.gravidades(P, T + 90 * H)[NITEROI], 0, "aviso vencido some sozinho");
  assert.equal(A.serie(P, T, 72, 3)[0].n[3], 1);
});
test("aviso repetido dia após dia é emendado; com intervalo, não", () => {
  const a = (ini, fim) => ({ t: "Tempestade", sev: 1, ini, fim, r: [], i: [], mun: new Set([1]) });
  assert.deepEqual(A.emenda([a(24 * H, 48 * H), a(0, 24 * H)]).map((x) => [x.ini, x.fim]), [[0, 48 * H]]);
  assert.equal(A.emenda([a(0, 10 * H), a(20 * H, 30 * H)]).length, 2);
});
test("se o INMET não respondeu, vale a hora da última leitura boa, não a do arquivo", () => {
  const antes = T - 5 * H; assert.equal(A.prepara(estado([], {})).lido, T);
  assert.equal(A.prepara(estado([], {}, { fontes: { inmet: { ok: false, t: antes }, inpe: { ok: true, t: T } } })).lido, antes);
  assert.equal(A.prepara(estado([], {}, { fontes: { inmet: { ok: false } } })).lido, 0, "sem saber de quando é, conta como velho");
});
test("cada título do INMET encontra o seu desenho", () => {
  for (const [t, r] of [["Tempestade", "tempestade"], ["Acumulado de Chuva", "chuva"], ["Baixa Umidade", "seco"], ["Onda de Calor", "calor"], ["Declínio de Temperatura", "frio"]]) assert.notEqual(A.riscoDe(t), "aviso", t + " deveria ser " + r);
  assert.equal(A.riscoDe("Coisa Nova"), "aviso");
});
const doQuadro = () => A.prepara(estado([aviso(1, "Tempestade", 1, "2026-12-25 10:00:00", "2026-12-26 23:59:59"), aviso(2, "Tempestade", 2, "2026-12-26 00:00:00", "2026-12-26 12:00:00"), aviso(3, "Onda de Calor", 3, "2026-12-25 10:00:00", "2026-12-28 18:00:00"), aviso(4, "Vendaval", 1, "2026-12-27 15:00:00", "2026-12-27 23:59:59")], { [NITEROI]: [0, 2, 3], [ESTRELA]: [0, 1] }));
test("quadro dos próximos dias: pior gravidade e municípios sem contar duas vezes", () => {
  const P = doQuadro(), q = A.quadro(P.lista, { agora: T }), de = (t) => q.linhas.find((o) => o.t === t), d0 = q.dias[0];
  assert.deepEqual(q.linhas.map((o) => o.t), ["Onda de Calor", "Tempestade", "Vendaval"], "o mais grave em cima"); assert.equal(q.dias.length, 4);
  assert.deepEqual(de("Tempestade").dias[d0], { sev: 1, n: 2 }); assert.deepEqual(de("Tempestade").dias[d0 + 1], { sev: 2, n: 2 }, "Estrela tem os dois avisos e conta uma vez"); assert.equal(de("Tempestade").dias[d0 + 2], undefined);
  assert.equal(A.quadro(P.lista, { agora: T, dentro: (i) => i === ESTRELA }).linhas.find((o) => o.t === "Tempestade").dias[d0].n, 1, "no estado, só os municípios dele"); assert.equal(A.quadro([], { agora: T }).linhas.length, 0);
});
test("tocar num número do quadro leva para uma hora em que aquele aviso vale", () => {
  const P = doQuadro(), d0 = A.quadro(P.lista, { agora: T }).dias[0];
  assert.equal(A.doCruzamento(P.lista, "Onda de Calor", d0, { agora: T }).hora, 0, "hoje e já em vigor: agora mesmo");
  const v = A.doCruzamento(P.lista, "Vendaval", d0 + 2, { agora: T }); assert.equal(v.hora, Date.parse("2026-12-27T15:00:00-03:00")); assert.deepEqual(v.mun, [NITEROI]);
  const t = A.doCruzamento(P.lista, "Tempestade", d0 + 1, { agora: T }); assert.equal(t.lista.length, 2); assert.ok(t.lista.some((a) => A.vigente(a, t.hora)));
});
test("prazo curto das linhas da lista", () => {
  const h = (s) => Date.parse(s + "-03:00"), a = (s) => Q.ateCurto(h(s), -3, T), j = (i, f) => Q.janelaCurta(h(i), h(f), -3, T);
  assert.equal(a("2026-12-25T23:59:59"), "até o fim do dia"); assert.equal(a("2026-12-25T22:00:00"), "até as 22h"); assert.equal(a("2026-12-28T18:00:00"), "até segunda, 18h"); assert.equal(a("2026-12-26T23:59:59"), "até o fim de amanhã");
  assert.equal(j("2026-12-26T00:00:00", "2026-12-26T12:00:00"), "amanhã até as 12h"); assert.equal(j("2026-12-27T00:00:00", "2026-12-27T23:59:59"), "domingo o dia todo"); assert.equal(j("2026-12-26T00:00:00", "2026-12-28T18:00:00"), "de amanhã até segunda, 18h");
});
