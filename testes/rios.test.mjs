import test from "node:test"; import assert from "node:assert/strict";
import { BACIAS, chaveValida, estacoesDoMapa, relatorio } from "../shared/sace.mjs"; import { situacoes, niveis } from "../relay/rios.mjs"; import * as Rios from "../site/js/rios.js"; import { rio } from "../site/js/regua.js"; import { json, ESTRELA } from "./comum.mjs";

const T = Date.parse("2026-12-25T19:30:00-03:00"), H = 3600e3, MIN = 6e4;
const marca = (id, cor) => `const popupContent${id} = "x"; L.circleMarker([-29.5, -51.9], { fillColor: "${cor}" })`;
const RELATORIO = (n, sit) => `<b>${n}</b> Cota (cm)<br>&Uacute;ltima medi&ccedil;&atilde;o: 25/12/2026 18:30 <p>Situação: ${sit}</p> Cota de Atenção >= 1.500 Cota de Alerta >= 1.700 Cota de Inundação >= 1.900 Cota de Inundação Severa >= 2.400`;

test("mapa da bacia: a cor do marcador é a situação oficial", () => {
  const m = estacoesDoMapa(["", marca("_pm1_s2_sr3", "#00FF33"), marca("_pm4_s5_sr", "#ffff00"), marca("_pm6_s7_sr8", "#ff9933"), marca("_pm9_s1_sr2", "#abcdef")].join(" "), "taquari");
  assert.deepEqual([...m.values()], [0, 1, 2, 9], "cor desconhecida é 'fora do normal', nunca normal"); assert.ok([...m.keys()].every(chaveValida)); assert.ok(!chaveValida("taquari.1.2.3/../x")); assert.ok(!chaveValida("outra.1.2.3"));
});
test("relatório: nível, hora de Brasília, situação e cotas", () => {
  const r = relatorio(RELATORIO("1.298", "Normal")); assert.equal(r.nivel, 1298); assert.equal(r.t, Date.parse("2026-12-25T18:30:00-03:00")); assert.equal(r.sit, 0); assert.deepEqual(r.cotas, [1500, 1700, 1900, 2400]);
  assert.equal(relatorio(RELATORIO("2.500", "Inundação Severa")).sit, 4); assert.equal(relatorio("<p>em manutenção</p>"), null);
});
test("coletor: situação de todas, nível só de quem saiu do normal, bacia fora do ar fica como estava", async () => {
  const pega = async (u) => { const b = /bacia=(\w+)/.exec(u)[1]; if (/relatorio/.test(u)) return RELATORIO("1.550", "Atenção"); if (b === "doce") throw new Error("503"); return marca("_pm1_s2_sr3", b === "taquari" ? "#ffff00" : "#00ff33"); };
  const antes = { v: 1, gerado: T - H, est: { "doce.1.1.1": [2, 700, 1, []], "taquari.1.2.3": [1, 1500, Math.round((T - 3 * H) / MIN), [[Math.round((T - 3 * H) / MIN), 1500], [1, 10]]] } };
  const p = await situacoes(antes, pega); assert.deepEqual(p.ler, ["taquari.1.2.3"]); assert.deepEqual(p.falhou, ["doce"]); assert.deepEqual(p.est["doce.1.1.1"], [2, 700, 1, []]);
  const r = await niveis(p, antes, T, pega); assert.equal(Object.keys(r.est).length, BACIAS.length); assert.deepEqual(r.est["taquari.1.2.3"].slice(0, 2), [1, 1550]); assert.equal(r.est["taquari.1.2.3"][3].length, 2, "guarda a leitura anterior e joga fora a de mais de 48 h");
  await assert.rejects(situacoes(null, async () => { throw new Error("503"); }), /19 de 19 bacias/, "tudo fora do ar não apaga o que está publicado");
});
test("site: 226 estações; leitura velha não acende placa nem diz que está normal", () => {
  Rios.instala(json("data/estacoes.json")); assert.equal(Rios.todas().length, 226);
  const e = Rios.doMunicipio(ESTRELA)[0].e, est = Object.fromEntries(Rios.todas().map((x) => [x.k, [0]])); est[e.k] = [2, 1750, Math.round(T / MIN), []]; est["bacia.que.nao.existe"] = [3];
  assert.ok(Rios.poe({ v: 1, gerado: Date.now() - H, est })); assert.ok(Rios.vale()); assert.equal(Rios.foraEm(ESTRELA).length, 1); assert.equal(Rios.sinal(e), 2);
  Rios.poe({ v: 1, gerado: Date.now() - 7 * H, est }); assert.ok(!Rios.vale()); assert.equal(Rios.foraEm(ESTRELA).length, 0); assert.equal(Rios.sinal(e), 0); assert.equal(Rios.poe({ v: 2 }), false);
});
test("régua: os nomes das cotas nunca se encostam nem saem do desenho, em nenhuma estação", () => {
  Rios.instala(json("data/estacoes.json")); let vistas = 0;
  for (const e of Rios.todas()) for (const nivel of [null, 40, e.cotas ? Math.max(...e.cotas) * 1.2 : 900]) {
    const svg = rio({ ...e, nivel }), y = [...svg.matchAll(/<text class="forte" x="136" y="([\d.]+)"/g)].map((m) => +m[1]).sort((a, b) => a - b); if (y.length > 1) vistas++;
    assert.ok(!/NaN|undefined/.test(svg), e.k); assert.ok(y.every((v) => v >= 11 && v <= 178), `${e.k}: ${y}`); for (let n = 1; n < y.length; n++) assert.ok(y[n] - y[n - 1] >= 14.8, `${e.k}: ${y}`);
  }
  assert.ok(vistas > 400);
});
