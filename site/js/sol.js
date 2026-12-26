// Nascer e pôr do sol (equações do NOAA, erro de ~1 minuto): usado para sombrear a noite na régua do tempo. Sem DOM.
const R = Math.PI / 180, DIA = 864e5;
export function sol(diaUtc, lat, lon) { // diaUtc = meio-dia UTC do dia local; -> { nasce, poe } em milissegundos (null no sol da meia-noite, que não existe no Brasil)
  const jd = diaUtc / DIA + 2440587.5, n = Math.round(jd - 2451545 + 0.0008), jl = n - lon / 360; // meio-dia solar médio
  const M = (357.5291 + 0.98560028 * jl) % 360, Ce = 1.9148 * Math.sin(M * R) + 0.02 * Math.sin(2 * M * R) + 0.0003 * Math.sin(3 * M * R), la = (M + Ce + 180 + 102.9372) % 360;
  const meio = 2451545 + jl + 0.0053 * Math.sin(M * R) - 0.0069 * Math.sin(2 * la * R), dec = Math.asin(Math.sin(la * R) * Math.sin(23.44 * R));
  const cosH = (Math.sin(-0.833 * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec)); if (cosH < -1 || cosH > 1) return null;
  const H = Math.acos(cosH) / R / 360, ms = (j) => (j - 2440587.5) * DIA;
  return { nasce: ms(meio - H), poe: ms(meio + H) };
}
export function noites(t0, t1, lat, lon) { // trechos de noite entre dois instantes
  const out = []; let ini = t0;
  for (let d = Math.floor(t0 / DIA) - 1; d <= Math.floor(t1 / DIA) + 1; d++) {
    const s = sol(d * DIA + DIA / 2, lat, lon); if (!s) continue;
    if (s.poe <= t0) { ini = t0; continue; }
    if (s.nasce > ini && s.nasce > t0) { out.push([Math.max(ini, t0), Math.min(s.nasce, t1)]); }
    ini = s.poe; if (ini >= t1) break;
  }
  if (ini < t1 && ini > t0) out.push([ini, t1]);
  return out.filter(([a, b]) => b > a);
}
