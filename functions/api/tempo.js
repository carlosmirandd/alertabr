// Previsão do tempo de um ponto (a sede do município ou o lugar que a pessoa escolheu), resumida para o site.
// GET /api/tempo?lat=-22.9&lon=-43.2&tz=-3  ->  { atual, fuso, agora: { temp, sens, cod, tipo, txt, noite, chuva, vento, dir, umid, uv },
//   horas: { t0, temp: [], sens: [], chuva: [], umid: [], vento: [], uv: [], cod: [] }, dias: [{ d, min, max, chuva, uv, umid, cod, tipo, txt }] }
// Fonte: MET Norway Locationforecast 2.0 (api.met.no), dados CC BY 4.0. Os termos pedem User-Agent identificado, no máximo 4 casas
// decimais nas coordenadas e respeito ao cache: por isso o navegador nunca chama a API deles direto, só esta função (cache de 30 min na borda).
const UA = "alertabr/1.0 https://github.com/carlosmirandd/alertabr";
const CAB = { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*" };

// símbolo do MET Norway -> cena do cartão + texto em português
const BASE = {
  clearsky: ["sol", "Céu limpo"], fair: ["sol", "Poucas nuvens"], partlycloudy: ["nuvem", "Parcialmente nublado"], cloudy: ["nuvem", "Nublado"], fog: ["neblina", "Neblina"],
  lightrain: ["chuva", "Chuva fraca"], rain: ["chuva", "Chuva"], heavyrain: ["chuva", "Chuva forte"],
  lightrainshowers: ["chuva", "Pancadas fracas de chuva"], rainshowers: ["chuva", "Pancadas de chuva"], heavyrainshowers: ["chuva", "Pancadas fortes de chuva"],
  lightsleet: ["frio", "Chuva com neve fraca"], sleet: ["frio", "Chuva com neve"], heavysleet: ["frio", "Chuva com neve forte"],
  lightsleetshowers: ["frio", "Pancadas de chuva com neve"], sleetshowers: ["frio", "Pancadas de chuva com neve"], heavysleetshowers: ["frio", "Pancadas de chuva com neve"],
  lightsnow: ["frio", "Neve fraca"], snow: ["frio", "Neve"], heavysnow: ["frio", "Neve forte"], lightsnowshowers: ["frio", "Pancadas de neve"], snowshowers: ["frio", "Pancadas de neve"], heavysnowshowers: ["frio", "Pancadas de neve"],
};
const PESO = { sol: 0, nuvem: 1, neblina: 2, frio: 3, chuva: 4, tempestade: 6 }; // para escolher o símbolo que representa o dia
export function simbolo(cod) {
  const c = String(cod || "").replace(/_(day|night|polartwilight)$/, ""), trovao = /andthunder$/.test(c), b = BASE[c.replace(/s?andthunder$/, "")] || BASE[c.replace(/andthunder$/, "")] || ["nuvem", "Tempo instável"];
  const forte = /^heavy/.test(c);
  return { tipo: trovao ? "tempestade" : b[0], txt: trovao ? b[1] + " com trovoadas" : b[1], peso: (PESO[trovao ? "tempestade" : b[0]] || 0) + (forte ? 1 : 0) + (/^light/.test(c) ? -0.5 : 0) };
}

// Série do MET Norway -> resumo. tz = horas em relação ao UTC (ex.: -3).
const HORA = 36e5, r1 = (n) => Math.round(n * 10) / 10;
export function resume(j, tz = -3, agora = Date.now()) {
  const st = (j && j.properties && j.properties.timeseries) || []; if (!st.length) return null;
  const local = (iso) => new Date(Date.parse(iso) + tz * HORA), dia = (d) => d.toISOString().slice(0, 10), chuvaDe = (p) => (p && p.details && p.details.precipitation_amount) || 0;
  // "agora" = a entrada mais próxima da hora atual
  let k = 0; for (let i = 0; i < st.length; i++) if (Math.abs(Date.parse(st[i].time) - agora) < Math.abs(Date.parse(st[k].time) - agora)) k = i;
  const a = st[k], ad = a.data.instant.details, prox = a.data.next_1_hours || a.data.next_6_hours || a.data.next_12_hours || {};
  const cod = (prox.summary && prox.summary.symbol_code) || "cloudy", s = simbolo(cod), sens = ad.apparent_air_temperature;
  const out = { atual: Date.parse(j.properties.meta.updated_at) || agora, fuso: tz,
    agora: { temp: Math.round(ad.air_temperature), sens: sens == null ? null : Math.round(sens), cod, tipo: s.tipo, txt: s.txt, noite: /_night$/.test(cod), chuva: chuvaDe(prox), vento: Math.round((ad.wind_speed || 0) * 3.6), dir: ad.wind_from_direction == null ? null : Math.round(ad.wind_from_direction), umid: Math.round(ad.relative_humidity || 0), uv: ad.ultraviolet_index_clear_sky ?? null }, dias: [], horas: null };
  // hora a hora: só enquanto a série é horária (as primeiras ~60 h)
  const h = { t0: Date.parse(st[k].time), temp: [], sens: [], chuva: [], umid: [], vento: [], uv: [], cod: [] };
  for (let i = k; i < st.length && h.temp.length < 60; i++) {
    const e = st[i], d = e.data.instant.details, p = e.data.next_1_hours; if (!p || Date.parse(e.time) !== h.t0 + h.temp.length * HORA) break;
    h.temp.push(r1(d.air_temperature)); h.sens.push(d.apparent_air_temperature == null ? null : r1(d.apparent_air_temperature)); h.chuva.push(r1(chuvaDe(p))); h.umid.push(Math.round(d.relative_humidity || 0)); h.vento.push(Math.round((d.wind_speed || 0) * 3.6)); h.uv.push(d.ultraviolet_index_clear_sky ?? null); h.cod.push(p.summary.symbol_code);
  }
  if (h.temp.length > 6) out.horas = h;
  const porDia = new Map();
  for (const e of st) {
    const l = local(e.time), d = dia(l), hh = l.getUTCHours(), o = porDia.get(d) || porDia.set(d, { d, min: 99, max: -99, chuva: 0, uv: null, umid: 101, peso: -1, cod: "", ate: 0 }).get(d);
    const x = e.data.instant.details, t = x.air_temperature; if (t < o.min) o.min = t; if (t > o.max) o.max = t; if (x.relative_humidity < o.umid) o.umid = x.relative_humidity; const uv = x.ultraviolet_index_clear_sky; if (uv != null && (o.uv == null || uv > o.uv)) o.uv = uv;
    const t0 = Date.parse(e.time), p1 = e.data.next_1_hours, p6 = e.data.next_6_hours;
    // na parte de 6 em 6 h, a máxima e a mínima do período pegam o pico que cai entre duas entradas
    if (!p1 && p6 && dia(local(new Date(t0 + 5 * HORA).toISOString())) === d) { const q = p6.details || {}; if (q.air_temperature_min < o.min) o.min = q.air_temperature_min; if (q.air_temperature_max > o.max) o.max = q.air_temperature_max; }
    if (t0 >= o.ate) { // soma a chuva sem contar o mesmo período duas vezes (série horária no começo, de 6 em 6 h depois)
      if (p1) { o.chuva += chuvaDe(p1); o.ate = t0 + HORA; } else if (p6) { o.chuva += chuvaDe(p6); o.ate = t0 + 6 * HORA; }
    }
    const sc = (p1 || p6 || {}).summary; if (sc && hh >= 6 && hh <= 21) { const y = simbolo(sc.symbol_code); if (y.peso > o.peso) { o.peso = y.peso; o.cod = sc.symbol_code.replace(/_night$/, "_day"); } }
  }
  for (const o of [...porDia.values()].slice(0, 8)) {
    if (!o.cod) continue; const s2 = simbolo(o.cod);
    out.dias.push({ d: o.d, min: Math.round(o.min), max: Math.round(o.max), chuva: r1(o.chuva), uv: o.uv == null ? null : r1(o.uv), umid: Math.round(o.umid), cod: o.cod, tipo: s2.tipo, txt: s2.txt });
  }
  out.dias = out.dias.slice(0, 7);
  return out;
}

export async function onRequestGet({ request }) {
  const u = new URL(request.url), lat = +u.searchParams.get("lat"), lon = +u.searchParams.get("lon"), tz = Math.max(-5, Math.min(-2, +u.searchParams.get("tz") || -3));
  if (!isFinite(lat) || !isFinite(lon) || lat < -35 || lat > 6 || lon < -75 || lon > -28) return new Response(JSON.stringify({ erro: "ponto fora do Brasil" }), { status: 400, headers: CAB });
  const la = lat.toFixed(2), lo = lon.toFixed(2); // 2 casas (~1 km): mais acertos de cache e dentro do limite de 4 casas dos termos
  const chave = new Request(`https://cache.alertabr/tempo2?lat=${la}&lon=${lo}&tz=${tz}`), cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) { const hit = await cache.match(chave); if (hit) return hit; }
  try {
    const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${la}&lon=${lo}`, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error("fonte " + r.status);
    const res = resume(await r.json(), tz); if (!res) throw new Error("sem dados");
    const resp = new Response(JSON.stringify({ ...res, fonte: "MET Norway" }), { headers: { ...CAB, "cache-control": "public, max-age=900, s-maxage=1800" } });
    if (cache) await cache.put(chave, resp.clone());
    return resp;
  } catch (e) {
    return new Response(JSON.stringify({ erro: String(e.message || e) }), { status: 502, headers: { ...CAB, "cache-control": "public, max-age=30" } });
  }
}
