import test from "node:test"; import assert from "node:assert/strict"; import { simbolo, resume } from "../functions/api/tempo.js";
const hora = (h, t, cod, mm) => ({ time: new Date(Date.UTC(2026, 10, 11, h)).toISOString(), data: { instant: { details: { air_temperature: t, wind_speed: 5, relative_humidity: 80 } }, next_1_hours: { summary: { symbol_code: cod }, details: { precipitation_amount: mm } } } });

test("símbolos do MET Norway em português", () => { assert.equal(simbolo("rainshowersandthunder_day").tipo, "tempestade"); assert.equal(simbolo("clearsky_night").tipo, "sol"); assert.equal(simbolo("heavyrain").txt, "Chuva forte"); });
test("o dia é representado pelo pior tempo, no fuso da cidade", () => {
  const r = resume({ properties: { meta: { updated_at: "2026-11-11T12:00:00Z" }, timeseries: [hora(12, 20, "cloudy", 0), hora(15, 26, "rain", 2), hora(18, 24, "rainandthunder", 5), hora(36, 18, "clearsky_day", 0)] } }, -3, Date.UTC(2026, 10, 11, 12));
  assert.equal(r.agora.temp, 20); assert.equal(r.agora.tipo, "nuvem"); assert.equal(r.dias[0].max, 26); assert.equal(r.dias[0].tipo, "tempestade"); assert.equal(r.dias[0].chuva, 7);
});
