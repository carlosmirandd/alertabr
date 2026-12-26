// Texto: normalização para comparar nomes de lugares e escape para HTML. Sem DOM: o Node usa o mesmo arquivo nos testes e na montagem.

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "");

// "Sta. Rita d'Oeste" e "santa rita do oeste" viram a mesma coisa
const ABREV = { sta: "santa", sto: "santo", s: "sao", stos: "santos", stas: "santas", n: "nossa", sra: "senhora", nsa: "nossa", jd: "jardim", jdim: "jardim", jard: "jardim", pq: "parque", pque: "parque", vl: "vila", cj: "conjunto", conj: "conjunto", res: "residencial", resid: "residencial", lot: "loteamento", cond: "condominio", mal: "marechal", mar: "marechal", gov: "governador", gal: "general", gen: "general", cel: "coronel", cap: "capitao", dr: "doutor", pres: "presidente", prof: "professor", sen: "senador", dep: "deputado", eng: "engenheiro", alm: "almirante", brig: "brigadeiro", pe: "padre", faz: "fazenda", pov: "povoado", bal: "balneario", sr: "senhor" };
export function normaliza(s) {
  return semAcento(s).toLowerCase().replace(/[ºª°]/g, "o").replace(/\bd['’`´]\s*/g, "do ").replace(/['’`´]/g, "").replace(/[^a-z0-9]+/g, " ").trim()
    .split(" ").map((p, i, a) => (ABREV[p] && !(p.length === 1 && a.length === 1) ? ABREV[p] : p)).join(" ");
}
// Palavras que começam milhares de nomes de bairro: quem procura "Madalena" também acha "Vila Madalena"
export const GENERICAS = new Set("vila jardim parque conjunto residencial loteamento condominio bairro sitio fazenda povoado comunidade nucleo chacara chacaras recanto cidade lagoa morro alto setor praia santa santo sao nossa senhora distrito assentamento balneario centro novo nova a o os as do da de dos das".split(" "));
export const LIGACAO = new Set("a o os as e do da de dos das em no na".split(" "));

export const capitaliza = (s) => { const t = String(s ?? ""); return t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1); };
export const plural = (n, um, varios) => (n === 1 ? um : varios);
