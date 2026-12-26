import test from "node:test"; import assert from "node:assert/strict";
import { parse, agrupa } from "../functions/api/noticias.js"; import { relevante, temasDe } from "../shared/relevancia.mjs"; import { leFeed, localiza, pesoDe } from "../relay/noticias.mjs"; import { L } from "./comum.mjs";
const nomes = (r) => r.m.map((i) => L.nome(i));

test("busca de reserva: só links https, o nome do veículo sai do título e títulos parecidos se juntam", () => {
  const it = parse(`<rss><channel>
<item><title>Chuva forte alaga ruas de Porto Alegre - GZH</title><link>https://exemplo.com/a</link><pubDate>Sat, 07 Nov 2026 10:00:00 GMT</pubDate><source url="x">GZH</source></item>
<item><title>Chuva forte alaga ruas em Porto Alegre - G1</title><link>https://exemplo.com/b</link><pubDate>Sat, 07 Nov 2026 11:00:00 GMT</pubDate><source url="x">G1</source></item>
<item><title>Queimadas avançam no Pantanal - Folha</title><link>https://exemplo.com/c</link><pubDate>Sat, 07 Nov 2026 09:00:00 GMT</pubDate><source url="x">Folha</source></item>
<item><title>Link perigoso</title><link>javascript:alert(1)</link></item></channel></rss>`);
  assert.equal(it.length, 3); assert.equal(it[0].t, "Chuva forte alaga ruas de Porto Alegre"); const g = agrupa(it); assert.equal(g.length, 2); assert.equal(g[0].n, 2);
  const b = parse(`<rss xmlns:News="x"><channel><item><title>Chuva forte alaga o Rio</title><link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=&amp;url=https%3a%2f%2fexemplo.com%2fnoticia%2f1&amp;c=1</link><pubDate>Sat, 07 Nov 2026 10:00:00 GMT</pubDate><News:Source>Exemplo</News:Source></item></channel></rss>`);
  assert.equal(b.length, 1); assert.equal(b[0].u, "https://exemplo.com/noticia/1", "usa o endereço do veículo"); assert.equal(b[0].f, "Exemplo");
});
test("assunto: entra o que é tempo, clima e desastre; futebol, novela e guerra lá fora não", () => {
  for (const t of ["Temporal derruba árvores e deixa 50 mil sem luz", "Defesa Civil emite alerta de chuva forte", "Incêndio florestal avança no Pantanal", "Inmet alerta para baixa umidade em 100 cidades", "Terremoto de magnitude 4 é sentido em Minas", "Seca afeta 160 mil famílias no Amazonas", "Queimada em terreno baldio assusta moradores", "Fumaça de queimada cobre rodovia", "Área queimada no Pantanal cresce 40%", "Queimadas batem recorde em agosto"]) assert.ok(relevante(t), "deve passar: " + t);
  for (const t of ["Flamengo vence e assume a liderança do Brasileirão", "Sob chuva, Norris conquista pole no GP de São Paulo", "Toni Tornado e os bailes do Rio", "Incêndio em prédio deixa dois feridos", "Cantor cancela show e reage a temporal", "Dólar fecha em alta", "Motociclista é preso em blitz da Lei Seca", "Ataque israelense a hospital em Gaza deixa seis mortos, diz Defesa Civil", "Mais de 100 pessoas sofrem queimaduras por caravelas em Aracaju", "Jovem é morto queimado em briga em João Pessoa", "Mulher é queimada viva pelo ex-marido", "Carro é encontrado queimado na zona rural"]) assert.ok(!relevante(t), "deve cair: " + t);
  assert.deepEqual(temasDe("Queimadas e fumaça cobrem a cidade"), ["fogo"]); assert.ok(pesoDe("Temporal deixa dois mortos e 300 desabrigados") > pesoDe("Veja a previsão para o fim de semana"));
});
test("feeds Atom, RSS e RDF", () => {
  const a = leFeed(`<feed><entry><title>Chuva forte em Petrópolis</title><link rel="alternate" href="https://exemplo.com/x"/><updated>2026-11-07T10:00:00Z</updated><summary>&lt;p&gt;Resumo&lt;/p&gt;</summary></entry></feed>`); assert.equal(a.length, 1); assert.equal(a[0].u, "https://exemplo.com/x"); assert.equal(a[0].r, "Resumo");
  assert.equal(leFeed(`<rdf:RDF><item rdf:about="https://a.gov.br/1"><title>Cemaden alerta</title><link>https://a.gov.br/1</link><dc:date>2026-11-07T10:00:00Z</dc:date></item></rdf:RDF>`).length, 1);
});
test("lugar da notícia: o município certo, sem confundir com palavra comum, rio ou estado", () => {
  const casos = [["Temporal causa estragos em Petrópolis, na Região Serrana", ["Petrópolis"]], ["Morreram 23 bezerros em fazenda", []], ["Chuva forte atinge o interior de São Paulo", []], ["Chuva em Bom Jesus (PI)", ["Bom Jesus"]], ["Chuva forte no Rio Grande do Sul", []], ["Temporal alaga ruas de BH", ["Belo Horizonte"]], ["Chuva forte atinge o Rio e fecha túnel", ["Rio de Janeiro"], 33], ["Nível do rio sobe e preocupa moradores", [], 33], ["Temporal alaga ruas da capital", ["Porto Alegre"], 43]];
  for (const [t, m, uf] of casos) assert.deepEqual(nomes(localiza(t, "", uf)), m, t);
  assert.equal(localiza("Previsão do tempo hoje para Brasília (DF): sol", "Goiânia Curitiba Niterói Recife Manaus Belém Natal", 53).m.length, 1, "resumo com lista de capitais não vira lugar da notícia");
  assert.deepEqual(localiza("Chuva forte no litoral", "", 33), { m: [], s: [33] }, "sem lugar no texto vale o estado do feed"); assert.deepEqual(localiza("Previsão do tempo para Porto Alegre", "", 33).s, [43], "e não vale quando o texto cita outro lugar");
});
