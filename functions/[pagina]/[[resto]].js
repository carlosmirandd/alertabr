// Prévia do link: quem recebe /rj/niteroi no WhatsApp, ou acha a página no Google, já vê o nome da cidade, do estado ou do risco no título, na descrição e na imagem.
// O resto do HTML é o mesmo do site. Só passa por aqui o que está em site/_routes.json; se a cota diária de funções acabar, o Cloudflare Pages entrega a página comum.
import { NOMES } from "../../shared/nomes.mjs";
import { slug, COD_UF, SIGLA } from "../../site/js/lugares.js";
import { porSlug, GUIA } from "../../site/js/guia-dados.js";
import * as T from "../../site/js/titulos.js";

export function pagina(caminho) { // -> { t, d, url, img, nao } ou null quando a página comum já serve
  const p = caminho.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x).toLowerCase(); } catch (e) { return x; } });
  if (p[0] === "guia") { const r = p[1] ? porSlug(p[1]) : "", [t, d] = T.guia(r); return { t, d, url: "/guia" + (r ? "/" + GUIA[r].slug : ""), img: r ? "guia-" + GUIA[r].slug : "guia", nao: !!p[1] && !r }; }
  const u = COD_UF[(p[0] || "").toUpperCase()]; if (!u) return null;
  const uf = p[0], nome = p[1] && NOMES[SIGLA[u]].split("|").find((n) => slug(n) === p[1]);
  if (nome) { const [t, d] = T.cidade(`${nome}, ${SIGLA[u]}`); return { t, d, url: `/${uf}/${p[1]}`, img: uf, nao: false }; } // página de bairro aponta para a da cidade: é a mesma situação
  const [t, d] = T.estado(u); return { t, d, url: "/" + uf, img: uf, nao: !!p[1] };
}
export async function onRequest({ request, next }) {
  const r = await next(), p = /text\/html/.test(r.headers.get("content-type") || "") && pagina(new URL(request.url).pathname); if (!p || !r.body) return r;
  const poe = (valor, nome = "content") => ({ element: (e) => { e.setAttribute(nome, valor); } }), url = T.SITE + p.url;
  return new HTMLRewriter().on("title", { element: (e) => { e.setInnerContent(p.t + " | AlertaBR"); } }).on('meta[name="description"]', poe(p.d)).on('link[rel="canonical"]', poe(url, "href"))
    .on('meta[property="og:title"]', poe(p.t)).on('meta[property="og:description"]', poe(p.d)).on('meta[property="og:url"]', poe(url)).on('meta[property="og:image"]', poe(`${T.SITE}/previas/${p.img}.jpg`))
    .transform(p.nao ? new Response(r.body, { status: 404, headers: r.headers }) : r);
}
