// Fontes oficiais lidas pelo relay. Todas são públicas e sem chave.
//  - INMET: avisos meteorológicos ativos (chuva, tempestade, calor, baixa umidade, ventos...)
//  - INPE: focos de calor detectados por satélite (CSV diário do Programa Queimadas)
// Os rios (SACE/SGB) estão em rios.mjs e os tremores de terra (USP) em tremores.mjs.
export const UA = "alertabr/1.0 (+https://github.com/carlosmirandd/alertabr)";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Na Cloudflare cada execução só pode fazer 50 pedidos para fora (plano grátis). O coletor diz quantos pode gastar antes de cada etapa;
// quando sobra pouco, a segunda tentativa de uma fonte teimosa é a primeira coisa a ser cortada.
let saldo = Infinity;
export const orcamento = (n = Infinity) => { saldo = n; };

export async function baixa(url, tipo = "json", tentativas = 3, limite = 25000) {
  let ultimo;
  for (let t = 0; t < tentativas; t++) {
    if (saldo <= 0) throw ultimo || new Error("limite de pedidos desta rodada");
    saldo--;
    const corta = new AbortController(), fim = setTimeout(() => corta.abort(new Error("sem resposta em " + limite / 1000 + " s: " + url)), limite); // vale também para o corpo da resposta
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, accept: "*/*" }, signal: corta.signal });
      if (r.status === 404) { const e = new Error("404 " + url); e.naoExiste = true; throw e; }
      if (r.ok) {
        if (tipo === "json") return await r.json();
        // texto: respeita a codificação declarada no cabeçalho ou no prólogo do XML (há feeds em ISO-8859-1)
        const buf = new Uint8Array(await r.arrayBuffer()), ini = new TextDecoder("latin1").decode(buf.subarray(0, 200));
        const cs = (/charset=([\w-]+)/i.exec(r.headers.get("content-type") || "") || /encoding=["']([\w-]+)["']/i.exec(ini) || [])[1] || "utf-8";
        try { return new TextDecoder(cs).decode(buf); } catch (e) { return new TextDecoder("utf-8").decode(buf); }
      }
      ultimo = new Error(r.status + " " + url);
    } catch (e) { if (e.naoExiste) throw e; ultimo = e; } finally { clearTimeout(fim); }
    if (t < tentativas - 1) await espera(800 * (t + 1) + Math.random() * 400); // 429/5xx: espera e tenta de novo
  }
  throw ultimo;
}

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const SEV = { "perigo potencial": 1, perigo: 2, "grande perigo": 3 };

// ---------- INMET ----------
export async function inmet() {
  const j = await baixa("https://apiprevmet3.inmet.gov.br/avisos/ativos", "json");
  const mapa = new Map();
  for (const [h, lista] of [[0, j.hoje || []], [1, j.futuro || []]]) {
    for (const a of lista) {
      if (a.encerrado) continue;
      const geo = String(a.geocodes || "").split(",").map((x) => parseInt(x, 10)).filter(Boolean);
      if (!geo.length) continue;
      const id = a.id_aviso, ant = mapa.get(id + ":" + h);
      if (ant && ant.seq >= (a.id_sequencia || 0)) continue; // fica com a versão mais nova do aviso
      mapa.set(id + ":" + h, {
        seq: a.id_sequencia || 0, id, h, t: String(a.descricao || "Aviso").trim(),
        sev: SEV[norm(a.severidade)] || 1, cor: a.aviso_cor || "#FFD60A",
        ini: a.inicio || "", fim: a.fim || "", uf: String(a.estados || "").trim(),
        r: (a.riscos || []).slice(0, 3), i: (a.instrucoes || []).slice(0, 3), g: geo,
      });
    }
  }
  return [...mapa.values()].map(({ seq, ...x }) => x);
}

// ---------- INPE ----------
const dia = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
const urlFocos = (d) => `https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/diario/Brasil/focos_diario_br_${dia(d)}.csv`;

// Conta as detecções das últimas 24 h por município (código IBGE) e guarda cada ponto para o mapa. Junta o arquivo de hoje e o de ontem (UTC).
export async function inpe(agora = Date.now()) {
  const corte = agora - 24 * 3600 * 1000, por = new Map(), pontos = [];
  let total = 0, lidos = 0;
  for (const d of [new Date(agora), new Date(agora - 86400000)]) {
    let txt;
    try { txt = await baixa(urlFocos(d), "text", 3, 90000); } catch (e) { if (e.naoExiste) continue; throw e; }
    lidos++;
    const linhas = txt.split("\n"), cab = linhas[0].trim().split(",");
    const iT = cab.indexOf("data_hora_gmt"), iM = cab.indexOf("municipio_id"), iF = cab.indexOf("frp"), iLa = cab.indexOf("lat"), iLo = cab.indexOf("lon"), iS = cab.indexOf("satelite");
    if (iT < 0 || iM < 0) throw new Error("INPE: formato do CSV mudou");
    for (let k = 1; k < linhas.length; k++) {
      const c = linhas[k].split(","); if (c.length < cab.length - 1) continue;
      const t = Date.parse(c[iT].replace(" ", "T") + "Z"); if (!(t >= corte && t <= agora + 3600000)) continue;
      const m = parseInt(c[iM], 10); if (!m) continue;
      const frp = parseFloat(c[iF]) || 0, o = por.get(m) || { n: 0, frp: 0 }; o.n++; o.frp += frp; por.set(m, o); total++;
      const lat = parseFloat(c[iLa]), lon = parseFloat(c[iLo]); if (isFinite(lat) && isFinite(lon)) pontos.push({ lat, lon, t, sat: (c[iS] || "").trim(), mun: m, frp });
    }
  }
  if (!lidos) throw new Error("INPE: nenhum arquivo disponível");
  return { por, total, pontos };
}
