// Leitor de tiles vetoriais (Mapbox Vector Tile, versão 2), só com o que o mapa em canvas usa. Sem DOM: roda também nos testes.
// https://github.com/mapbox/vector-tile-spec/tree/master/2.1
const utf = new TextDecoder();

export function abreTile(buf, quer) { // quer = nomes das camadas que interessam -> { camada: { ext, f: [{ id, t, p, g }], traca(feicao, pena) } }
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), saida = {}; let i = 0;
  const num = () => { let r = 0, m = 1, x; do { x = b[i++]; r += (x & 127) * m; m *= 128; } while (x > 127); return r; }; // inteiro de tamanho variável
  const ate = () => { const n = num(); return i + n; }; // fim do bloco que começa aqui
  const txt = () => { const e = ate(), s = utf.decode(b.subarray(i, e)); i = e; return s; };
  const pula = (t) => { if (t === 0) num(); else if (t === 1) i += 8; else if (t === 5) i += 4; else if (t === 2) i = ate(); else throw new Error("tile estragado"); };
  const campos = (fim, faz) => { while (i < fim) { const c = num(); if (!faz(c >> 3)) pula(c & 7); } };
  const valor = () => { const e = ate(); let v = null; campos(e, (c) => { if (c === 1) v = txt(); else if (c === 2) { v = dv.getFloat32(i, true); i += 4; } else if (c === 3) { v = dv.getFloat64(i, true); i += 8; } else if (c === 4 || c === 5) v = num(); else if (c === 6) { const z = num(); v = z % 2 ? -(z + 1) / 2 : z / 2; } else if (c === 7) v = !!num(); else return false; return true; }); return v; };
  const guarda = (l) => { const e = ate(); l.push([i, e]); i = e; return true; };

  campos(b.length, (camada) => {
    if (camada !== 3) return false; const fim = ate(), ini = i; let nome = "", ext = 4096; const chaves = [], valores = [], blocos = [];
    campos(fim, (c) => { if (c !== 1) return false; nome = txt(); return true; }); if (!quer.includes(nome)) { i = fim; return true; }
    i = ini; campos(fim, (c) => { if (c === 2) return guarda(blocos); if (c === 3) { chaves.push(txt()); return true; } if (c === 4) { valores.push(valor()); return true; } if (c === 5) { ext = num(); return true; } return false; });
    const f = blocos.map(([a, e]) => {
      i = a; const o = { id: 0, t: 0, p: {}, g: [0, 0] }; let marcas = null;
      campos(e, (c) => { if (c === 1) o.id = num(); else if (c === 3) o.t = num(); else if (c === 2) { const z = ate(); marcas = [i, z]; i = z; } else if (c === 4) { const z = ate(); o.g = [i, z]; i = z; } else return false; return true; });
      if (marcas) { i = marcas[0]; while (i < marcas[1]) { const k = num(), v = num(); o.p[chaves[k]] = valores[v]; } } return o;
    });
    const traca = (o, pena) => { // geometria -> moveTo, lineTo e closePath, em unidades do tile (0 a ext)
      i = o.g[0]; let x = 0, y = 0;
      while (i < o.g[1]) { const c = num(), que = c & 7; if (que === 7) { pena.closePath(); continue; } for (let n = c >> 3; n > 0; n--) { const a = num(), d = num(); x += (a >> 1) ^ -(a & 1); y += (d >> 1) ^ -(d & 1); if (que === 1) pena.moveTo(x, y); else pena.lineTo(x, y); } }
      return pena;
    };
    saida[nome] = { ext, f, traca }; i = fim; return true;
  });
  return saida;
}
