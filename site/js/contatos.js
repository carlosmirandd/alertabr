// Telefones e canais. Só o que foi conferido em página oficial (25/12/2026). Telefone de defesa civil municipal ou estadual não entra: errar um número de emergência é pior do que não ter.
export const FONES = {
  199: { nome: "Defesa Civil", quando: "Enchente, deslizamento, casa com risco de cair", ico: "sirene" },
  193: { nome: "Bombeiros", quando: "Fogo, resgate, afogamento", ico: "bombeiro" },
  192: { nome: "SAMU", quando: "Alguém passou mal ou se feriu", ico: "samu" },
  190: { nome: "Polícia Militar", quando: "Crime ou perigo na rua", ico: "policia" },
  191: { nome: "Polícia Rodoviária Federal", curto: "PRF, rodovias", quando: "Acidente em rodovia federal", ico: "estrada" },
  188: { nome: "Linha da Vida", quando: "Conversa e apoio emocional, 24 horas", ico: "coracao" },
};
export const ORDEM_FONES = [199, 193, 192, 190, 191, 188];
export const FONTE_FONES = "https://www.gov.br/anatel/pt-br/regulado/numeracao/codigos-nacionais/servicos-de-utilidade-publica-e-de-emergencia";
export const SMS = "40199";
export const smsCep = (cep = "") => `sms:${SMS}?&body=${encodeURIComponent(cep || "SEU CEP")}`; // o "?&" funciona no Android e no iPhone
export const WHATS = { fone: "(61) 2034-4611", url: "https://wa.me/556120344611" };
export const FONTE_SMS = "https://www.gov.br/pt-br/servicos/solicitar-cadastro-para-recebimento-de-avisos-e-alertas-de-desastres";
export const FONTE_DCA = "https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil/defesa-civil-alerta";
// Sites das defesas civis dos estados, da lista publicada pela Defesa Civil de Minas Gerais (07/08/2026)
export const ESTADUAL = {
  AC: "https://defesacivil.ac.gov.br/", AL: "https://defesacivil.al.gov.br/", AM: "https://www.defesacivil.am.gov.br/", AP: "http://defesacivil.ap.gov.br/", BA: "https://www.instagram.com/defesacivildabahia/", CE: "https://www.defesacivil.ce.gov.br/", DF: "https://www.defesacivil.df.gov.br/", ES: "https://defesacivil.es.gov.br/", GO: "https://www.bombeiros.go.gov.br/defesa-civil", MA: "https://www.defesacivil.ma.gov.br/", MG: "https://www.mg.gov.br/defesacivil", MS: "https://www.defesacivil.ms.gov.br/", MT: "https://www.defesacivil.mt.gov.br/", PA: "https://defesacivil.pa.gov.br/", PB: "https://www.instagram.com/defesacivilpb", PE: "https://www.defesacivil.pe.gov.br/", PI: "https://portal.pi.gov.br/defesacivil/", PR: "https://www.defesacivil.pr.gov.br/", RJ: "https://www.defesacivil.rj.gov.br/", RN: "https://www.instagram.com/defesacivilrn", RO: "https://www.cbm.ro.gov.br/", RR: "https://www.cbm.rr.gov.br/", RS: "https://www.defesacivil.rs.gov.br/inicial", SC: "https://www.defesacivil.sc.gov.br/", SE: "https://defesacivil.se.gov.br/", SP: "https://www.defesacivil.sp.gov.br/sec_defesa_civil", TO: "https://www.to.gov.br/defesacivil/",
};
export const FONTE_ESTADUAL = "https://www.mg.gov.br/defesacivil/pagina/defesas-civis-estaduais";
