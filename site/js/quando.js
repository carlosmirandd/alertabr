// Datas e horas. Os avisos do INMET vêm em horário de Brasília ("2026-12-28 18:00"); a tela mostra no fuso do lugar aberto.
const MIN = 6e4, HORA = 36e5, DIA = 864e5;
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const d2 = (n) => String(n).padStart(2, "0");

export function deBrasilia(txt) { // "2026-12-28 18:00" (UTC-3) -> milissegundos; NaN se vier vazio
  const m = /(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(txt || "");
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + 3, +m[5]) : NaN;
}
export const noFuso = (t, fuso = -3) => new Date(t + fuso * HORA); // use só os getUTC... deste objeto
export const diaDe = (t, fuso = -3) => Math.floor((t + fuso * HORA) / DIA); // número do dia, para comparar datas
export const isoDia = (t, fuso = -3) => noFuso(t, fuso).toISOString().slice(0, 10);

export function hora(t, fuso = -3) { // 18h, 9h12; 22h59 vira 23h (é o 23h59 de Brasília visto de outro fuso)
  let d = noFuso(t, fuso); if (d.getUTCMinutes() === 59) d = noFuso(t + MIN, fuso);
  const m = d.getUTCMinutes(); return d.getUTCHours() + "h" + (m ? d2(m) : "");
}
export function dia(t, fuso = -3, agora = Date.now()) { // "hoje", "amanhã", "segunda, 28/12"
  const n = diaDe(t, fuso) - diaDe(agora, fuso), d = noFuso(t, fuso);
  if (n === 0) return "hoje"; if (n === 1) return "amanhã"; if (n === -1) return "ontem";
  return `${n > 1 && n < 7 ? SEMANA[d.getUTCDay()] + ", " : ""}${d2(d.getUTCDate())}/${d2(d.getUTCMonth() + 1)}`;
}
export const doDia = (n, fuso = -3) => n * DIA - fuso * HORA; // número do dia -> o instante em que ele começa
const diaSeco = (t, fuso, agora) => dia(t, fuso, agora).replace(/,.*/, ""); // "segunda": nos próximos 6 dias o nome basta
export const diaCurto = (t, fuso = -3) => CURTO[noFuso(t, fuso).getUTCDay()];
export const semanaDe = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();
export const CURTOS = CURTO, SEMANAS = SEMANA;

// fim do dia (23:59) lido como "até o fim do dia": é assim que o INMET fecha os avisos de um dia só
export function ate(t, fuso = -3, agora = Date.now()) {
  const d = noFuso(t, fuso), q = dia(t, fuso, agora);
  if (d.getUTCHours() === 23 && d.getUTCMinutes() >= 55) return `até o fim ${q === "hoje" ? "do dia" : q === "amanhã" ? "de amanhã" : "de " + q}`;
  return `até ${q === "hoje" ? "" : q + ", "}${q === "hoje" ? "as " : "às "}${hora(t, fuso)}${q === "hoje" ? " de hoje" : ""}`;
}
// as mesmas frases para as linhas de lista, onde o espaço é curto: "até as 18h", "até segunda, 18h", "até o fim de amanhã"
export function ateCurto(t, fuso = -3, agora = Date.now()) {
  const d = noFuso(t, fuso), q = diaSeco(t, fuso, agora), hoje = q === "hoje";
  if (d.getUTCHours() === 23 && d.getUTCMinutes() >= 55) return hoje ? "até o fim do dia" : `até o fim de ${q}`;
  return hoje ? `até as ${hora(t, fuso)}` : `até ${q}, ${hora(t, fuso)}`;
}
export function janelaCurta(ini, fim, fuso = -3, agora = Date.now()) { // "amanhã o dia todo", "amanhã até as 12h", "de amanhã até segunda, 18h"
  const a = noFuso(ini, fuso), b = noFuso(fim, fuso), cheio = a.getUTCHours() === 0 && a.getUTCMinutes() < 5, fecha = b.getUTCHours() === 23 && b.getUTCMinutes() >= 55, q = diaSeco(ini, fuso, agora);
  if (diaDe(ini, fuso) !== diaDe(fim, fuso)) return `de ${q}${cheio ? "" : ", " + hora(ini, fuso)} ${ateCurto(fim, fuso, agora)}`;
  return `${q} ${cheio && fecha ? "o dia todo" : cheio ? "até as " + hora(fim, fuso) : fecha ? "a partir das " + hora(ini, fuso) : `das ${hora(ini, fuso)} às ${hora(fim, fuso)}`}`;
}
export function de(t, fuso = -3, agora = Date.now()) {
  const d = noFuso(t, fuso), q = dia(t, fuso, agora);
  if (d.getUTCHours() === 0 && d.getUTCMinutes() < 5) return `a partir de ${q}`;
  return `a partir das ${hora(t, fuso)} de ${q}`;
}
export function janela(ini, fim, fuso = -3, agora = Date.now()) { // para aviso previsto: "amanhã, até as 12h", "domingo, 27/12, o dia todo"
  const a = noFuso(ini, fuso), b = noFuso(fim, fuso), mesmo = diaDe(ini, fuso) === diaDe(fim, fuso), cheio = a.getUTCHours() === 0 && a.getUTCMinutes() < 5, fecha = b.getUTCHours() === 23 && b.getUTCMinutes() >= 55;
  const q = dia(ini, fuso, agora);
  if (mesmo && cheio && fecha) return `${q}, o dia todo`;
  if (mesmo) return `${q}, ${cheio ? "até as " + hora(fim, fuso) : fecha ? "a partir das " + hora(ini, fuso) : `das ${hora(ini, fuso)} às ${hora(fim, fuso)}`}`;
  return `de ${q}${cheio ? "" : ", " + hora(ini, fuso)}, ${ate(fim, fuso, agora)}`;
}
export function ha(t, agora = Date.now()) {
  const m = Math.max(0, Math.round((agora - t) / MIN));
  if (m < 1) return "agora"; if (m < 60) return `há ${m} min`; if (m < 1440) return `há ${Math.floor(m / 60)} h`;
  const d = Math.floor(m / 1440); return `há ${d} ${d === 1 ? "dia" : "dias"}`;
}
export { MIN, HORA, DIA };
