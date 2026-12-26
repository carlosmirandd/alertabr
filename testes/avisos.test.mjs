import test from "node:test"; import assert from "node:assert/strict";
import * as A from "../site/js/avisos.js"; import { GEO, NITEROI, ESTRELA } from "./comum.mjs";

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
