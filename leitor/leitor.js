// Lê no próprio aparelho o print da tela de Sono do app Saúde (visão do dia, em inglês ou português).
// O print não sai daqui: o leitor de texto (Tesseract) e o idioma ficam nesta pasta e só carregam quando um print é escolhido.
// Regra: nunca adivinhar. Cada número é lido mais de uma vez e tem de fechar com o total, com as porcentagens
// (quando aparecem) e com o tamanho das barras do gráfico. Se algo não fecha, devolve erro e nada é salvo.
'use strict';
(function () {
  const AQUI = new URL('.', document.currentScript.src).href;
  const MES = { jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dez: 12 };
  // nome, como a Apple escreve, cor na tela escura, cor na tela clara (a Apple muda as cores de uma para a outra)
  const FASES = [['acordado', /^(awake|acordad[oa])$/i, [255, 105, 80], [255, 130, 107]], ['rem', /^rem$/i, [64, 211, 255], [0, 192, 232]], ['essencial', /^(core|essencial|leve)$/i, [0, 145, 255], [0, 136, 255]], ['profundo', /^(deep|profund[oa])$/i, [54, 52, 163], [54, 52, 163]]];
  const ORIGINAL = ' Escolha o print original, sem corte e sem zoom.', NOME = { acordado: 'Acordado', rem: 'REM', essencial: 'Essencial', profundo: 'Profundo' };
  const lista = (v) => { const n = v.map((x) => NOME[x]); return n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n[0]; };
  class Erro extends Error { constructor(msg, onde) { super(msg); this.leitor = msg; this.onde = onde || ''; } }

  // ---------- leitor de texto ----------
  let pronto = null;
  const script = (src) => new Promise((ok, ruim) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ruim(new Erro('O leitor não carregou. Abra o app com internet uma vez e tente de novo.')); }; document.head.append(s); });
  function abrir() {
    return pronto ||= (async () => {
      if (!self.Tesseract) await script(AQUI + 'tesseract.min.js');
      let falha; const quebrou = new Promise((_, ruim) => { falha = ruim; });
      const criar = Tesseract.createWorker('eng', 1, { workerPath: AQUI + 'worker.min.js', corePath: AQUI + 'tesseract-core-simd-lstm.wasm.js', langPath: AQUI.replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', errorHandler: (e) => falha(e) });
      const demora = new Promise((_, ruim) => setTimeout(() => ruim(new Error('demora')), 90000));
      try { return await Promise.race([criar, quebrou, demora]); } catch { throw new Erro('O leitor não carregou. Abra o app com internet uma vez e tente de novo.'); }
    })().catch((e) => { pronto = null; throw e; });
  }
  async function texto(w, tela, psm, letras) {
    await w.setParameters({ tessedit_pageseg_mode: String(psm), tessedit_char_whitelist: letras || '' });
    const { data } = await w.recognize(tela, {}, { blocks: true });
    const p = [];
    for (const b of data.blocks || []) for (const g of b.paragraphs) for (const l of g.lines) for (const x of l.words) p.push({ t: x.text.trim(), x0: x.bbox.x0, x1: x.bbox.x1, y0: x.bbox.y0, y1: x.bbox.y1, c: x.confidence });
    return p.filter((x) => x.t);
  }

  // ---------- imagem ----------
  async function carregar(f) {
    const u = URL.createObjectURL(f), i = new Image();
    try { i.src = u; await i.decode(); } catch { throw new Erro('Essa imagem não abriu. Tente outro print.'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
    const W = i.naturalWidth, H = i.naturalHeight; if (Math.min(W, H) < 500) throw new Erro('Esse print está pequeno demais para ler com certeza. Use o original, sem corte.');
    const k = Math.min(1, 2800 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height); let s = 0, n = 0;
    for (let q = 0; q < px.data.length; q += 4 * 97) { s += px.data[q] * .3 + px.data[q + 1] * .59 + px.data[q + 2] * .11; n++; }
    return { c, W: c.width, H: c.height, px: px.data, escuro: s / n < 128 };
  }
  // recorta, amplia e deixa letra escura em fundo claro
  function pedaco(im, x0, y0, x1, y1, k) {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(im.W, Math.ceil(x1)); y1 = Math.min(im.H, Math.ceil(y1));
    if (x1 - x0 < 4 || y1 - y0 < 4) return null;
    const m = 14, c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * k) + 2 * m; c.height = Math.round((y1 - y0) * k) + 2 * m;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im.c, x0, y0, x1 - x0, y1 - y0, m, m, c.width - 2 * m, c.height - 2 * m);
    const d = g.getImageData(m, m, c.width - 2 * m, c.height - 2 * m), p = d.data, h = new Uint32Array(256);
    for (let i = 0; i < p.length; i += 4) { let v = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; if (im.escuro) v = 255 - v; p[i] = v; h[p[i]]++; }
    const T = p.length / 4; let a = 0, b = 255; for (let s = 0; a < 255 && (s += h[a]) < T * .004; a++); for (let s = 0; b > 0 && (s += h[b]) < T * .3; b--);
    const f = b - a > 25 ? 255 / (b - a) : 1; for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = f === 1 ? p[i] : Math.max(0, Math.min(255, (p[i] - a) * f));
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.putImageData(d, m, m);
    return Object.assign(c, { volta: (x) => (x - m) / k + x0, voltaY: (y) => (y - m) / k + y0 });
  }

  // separa as letras de uma linha: posição, altura, largura e se é forte (número) ou cinza (hr, min)
  function letras(im, x0, y0, x1, y1, altura) {
    const t = pedaco(im, x0, y0, x1, y1, 48 / altura); if (!t) return [];
    const W = t.width, H = t.height, p = t.getContext('2d').getImageData(0, 0, W, H).data, S = [];
    for (let x = 0, s = null; x <= W; x++) {
      let a = -1, b = -1, e = 255; if (x < W) for (let y = 0; y < H; y++) { const v = p[(y * W + x) * 4]; if (v < 165) { if (a < 0) a = y; b = y; if (v < e) e = v; } }
      if (a >= 0) { s ||= { x0: x, a: H, b: 0, e: 255 }; s.a = Math.min(s.a, a); s.b = Math.max(s.b, b); s.e = Math.min(s.e, e); s.x1 = x; } else if (s) { if (s.x1 - s.x0 > 1 || s.b - s.a > 6) S.push(s); s = null; }
    }
    return S.map((s) => ({ x0: s.x0, x1: s.x1 + 1, h: s.b - s.a + 1, w: s.x1 - s.x0 + 1, e: s.e, fundo: s.b }));
  }
  // o tempo dormido mistura número grande com "hr" pequeno; aqui tudo fica da mesma altura, em preto, para o leitor não errar
  function igualar(im, x0, y0, x1, y1, altura, corte) {
    const t = pedaco(im, x0, y0, x1, y1, 1); if (!t) return null;
    const W = t.width, H = t.height, d = t.getContext('2d').getImageData(0, 0, W, H), p = d.data, S = [];
    const tinta = (x, y) => p[(y * W + x) * 4] < 255 - corte;
    for (let x = 0, s = null; x <= W; x++) {
      let a = -1, b = -1; if (x < W) for (let y = 0; y < H; y++) if (tinta(x, y)) { if (a < 0) a = y; b = y; }
      if (a >= 0) { s ||= { x0: x, a: H, b: 0 }; s.a = Math.min(s.a, a); s.b = Math.max(s.b, b); s.x1 = x; } else if (s) { if (s.b - s.a > 4) S.push(s); s = null; }
    }
    if (S.length < 2) return null; const maior = Math.max(...S.map((s) => s.b - s.a)), base = Math.max(...S.filter((s) => s.b - s.a === maior).map((s) => s.b));
    const L = S.filter((s) => Math.abs(s.b - base) < maior * .15); L.forEach((s) => { s.g = s.b - s.a > maior * .8; });
    // letra cinza vira preta, igual ao número
    for (const s of L) { let e = 255; for (let y = s.a; y <= s.b; y++) for (let x = s.x0; x <= s.x1; x++) e = Math.min(e, p[(y * W + x) * 4]); const f = 255 / Math.max(40, 255 - e); for (let y = 0; y < H; y++) for (let x = Math.max(0, s.x0 - 1); x <= Math.min(W - 1, s.x1 + 1); x++) { const i = (y * W + x) * 4, v = Math.max(0, 255 - (255 - p[i]) * f); p[i] = p[i + 1] = p[i + 2] = v; } }
    t.getContext('2d').putImageData(d, 0, 0);
    const kg = altura / maior, kp = altura / (maior * .66), c = document.createElement('canvas'); c.width = Math.ceil((W + 60) * kp) + 80; c.height = Math.ceil(altura * 2.2);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.filter = 'none';
    let x = 20, ant = null;
    for (const s of L) { const k = s.g ? kg : kp; if (ant) x += s.g === ant.g ? (s.x0 - ant.x1) * k : altura * .42; const w = (s.x1 - s.x0 + 3) * k, h = (s.b - s.a + 3) * k; g.drawImage(t, s.x0 - 1, s.a - 1, s.x1 - s.x0 + 3, s.b - s.a + 3, x, altura * 1.6 - h, w, h); x += w - 2 * k; ant = s; }
    const f = g.getImageData(0, 0, c.width, c.height), q = f.data; for (let i = 0; i < q.length; i += 4) { const v = Math.max(0, Math.min(255, (q[i] - 40) * 1.6)); q[i] = q[i + 1] = q[i + 2] = v; } g.putImageData(f, 0, 0);
    return c;
  }

  // ---------- texto em número ----------
  const limpo = (s) => s.replace(/[|]/g, ' ').replace(/(?<=\d)[oO](?=\d|\b)|(?<![A-Za-z])[oO](?=\d)/g, '0').replace(/(?<=\d)[lI](?=\d|\b)|(?<![A-Za-z])[lI](?=\d)/g, '1').replace(/\s+/g, ' ').trim();
  // confere o texto lido com o desenho das letras: quantos algarismos há em cada número e quais são "1" (os únicos estreitos).
  // Sem isso, "11 min" lido como "1 min" passaria.
  const estreita = (l) => l.w / l.h < .57;
  function numero(lido, g) { // g = letras de um número
    if (g.length > 2 || !g.length) return null; if (g.every(estreita)) return +'1'.repeat(g.length);
    const d = limpo(lido).replace(/ /g, ''); if (!/^\d+$/.test(d) || d.length !== g.length || g.some((l, i) => estreita(l) !== (d[i] === '1'))) return null;
    return +d;
  }
  function duracao(s, L) {
    const G = []; let ant = null; for (const l of L) { if (l.e < 75 && l.h > 20) { if (!ant) G.push([]); G[G.length - 1].push(l); ant = l; } else ant = null; }
    s = s.replace(/[|]/g, ' ').trim(); let m;
    if (G.length === 2 && (m = s.match(/^\W*(.+?)\s*[hn][a-z]*\.?\s*([^hn]*?)\s*m[a-z]*\W*$/i))) { const h = numero(m[1], G[0]), n = numero(m[2], G[1]); return h == null || n == null || h > 16 || n > 59 ? null : h * 60 + n; }
    if (G.length === 1 && !/h/i.test(s) && (m = s.match(/^\W*(.*?)\s*m[a-z]*\W*$/i))) { const n = numero(m[1], G[0]); return n == null || n > 59 ? null : n; }
    if (G.length === 1 && !/m/i.test(s) && (m = s.match(/^\W*(.+?)\s*h[a-z]*\W*$/i))) { const n = numero(m[1], G[0]); return n == null || n > 16 ? null : n * 60; }
    return null;
  }
  // o dia da data: conta os algarismos no desenho
  function diaCerto(d, s, L) {
    if (!d || d === 'faixa' || !L.length) return d; const alto = L.map((l) => l.h).sort((a, b) => a - b)[Math.floor(L.length * .6)], P = []; let ant = null;
    for (const l of L) { if (!ant || l.x0 - ant.x1 > alto * .2) P.push([]); P[P.length - 1].push(l); ant = l; }
    const w = P[/^\W*\d/.test(s) ? 0 : 1]; if (!w) return null; const n = String(+d.slice(8)), g = w.filter((l) => l.h > alto * .62).slice(0, n.length + 1);
    const sobra = g.length > n.length && !/^\W*\d{1,2}[a-z]/i.test(s); // letra colada no número ("21de") não conta
    return !sobra && g.length >= n.length && [...n].every((c, i) => estreita({ w: g[i].w, h: Math.min(g[i].h, alto) }) === (c === '1')) ? d : null;
  }
  const porcento = (s) => { const m = limpo(s).replace(/ /g, '').match(/^(\d{1,2})%$/); return m ? +m[1] : null; };
  // devolve AAAA-MM-DD, 'faixa' para semana ou mês, ou null
  function data(s, hoje) {
    s = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.,]/g, ' ').replace(/([a-z]{3})(?=\d)/g, '$1 ').replace(/\s+/g, ' '); // o "1" é estreito e o leitor às vezes cola: "Jan1"
    if (/\d ?[–—-] ?(\d|[a-z]{3})/.test(s)) return 'faixa';
    let d, m, a, r = s.match(/\b([a-z]{3,9}) (\d{1,2})(?: (\d{4}))?\b/);
    if (r && MES[r[1].slice(0, 3)]) { m = MES[r[1].slice(0, 3)]; d = +r[2]; a = r[3]; } else { r = s.match(/\b(\d{1,2}) ?(?:de )?([a-z]{3,9})(?: (?:de )?(\d{4}))?\b/); if (!r || !MES[r[2].slice(0, 3)]) return null; m = MES[r[2].slice(0, 3)]; d = +r[1]; a = r[3]; }
    const f = (y) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, y = +hoje.slice(0, 4);
    if (d < 1 || d > new Date(a || y, m, 0).getDate()) return null;
    return a ? f(a) : f(y) <= hoje ? f(y) : f(y - 1); // sem o ano escrito: a data mais recente que não passe de hoje
  }

  // ---------- leitura ----------
  const meio = (p) => (p.y0 + p.y1) / 2, alt = (p) => p.y1 - p.y0;
  // lê o mesmo pedaço em tamanhos diferentes até haver duas leituras iguais (três no tempo acordado, que não entra na soma); sem isso, não vale
  async function duasVezes(w, im, cx, altura, vira, precisa = 2) {
    const v = [], L = letras(im, ...cx, altura);
    for (const a of [34, 26, 44, 20, 30, 54, 38]) { const t = pedaco(im, ...cx, a / altura); if (!t) return null; const r = vira((await texto(w, t, 7)).map((p) => p.t).join(' '), L); if (r != null) { v.push(r); if (v.filter((x) => x === r).length >= precisa) return r; } }
    return null;
  }

  async function ler(f, hoje) {
    const im = await carregar(f), w = await abrir(), base = Math.min(im.W, im.H);
    const k = Math.max(.6, Math.min(1.5, 1640 / base)), t1 = pedaco(im, 0, 0, im.W, im.H, k), P = [];
    const junta = (l, t) => l.forEach((p) => { const q = { ...p, x0: t.volta(p.x0), x1: t.volta(p.x1), y0: t.voltaY(p.y0), y1: t.voltaY(p.y1) }; if (!P.some((z) => z.t === q.t && Math.abs(z.x0 - q.x0) < 8 && Math.abs(z.y0 - q.y0) < 8)) P.push(q); });
    junta(await texto(w, t1, 11), t1); junta(await texto(w, t1, 6), t1);
    const nome = (p) => p.t.replace(/^[^A-Za-z]+|[^A-Za-zçã]+$/g, '');

    // 1. o rótulo do tempo dormido
    const linha = (p) => P.filter((q) => q !== p && Math.abs(meio(q) - meio(p)) < alt(p) * .6 && q.x0 > p.x0 - 1).sort((a, b) => a.x0 - b.x0);
    const rot = P.find((p) => /^(time|tempo)$/i.test(nome(p)) && linha(p).slice(0, 3).some((q) => /^(asleep|dormindo|dormid[oa]|adormecid[oa]|sono)$/i.test(nome(q))));
    if (!rot) throw new Erro('Não achei o tempo dormido nesse print. Use a tela Sono do app Saúde, no Dia, com as fases aparecendo.');
    if (P.some((p) => /^(avg|average|media|média|med|méd)$/i.test(nome(p)) && Math.abs(meio(p) - meio(rot)) < alt(rot))) throw new Erro('Esse print é de uma média, não de uma noite. Toque em Dia no app Saúde e tire outro.');

    // 2. data, embaixo do tempo dormido
    const perto = P.filter((p) => p.y0 > rot.y1 && p.y0 < rot.y1 + alt(rot) * 12 && Math.abs(p.x0 - rot.x0) < base * .3);
    const cd = perto.filter((p) => MES[nome(p).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 3)] && linha({ ...p, x0: 0 }).some((q) => /\d/.test(q.t) && Math.abs(q.x0 - p.x0) < alt(p) * 9)).sort((a, b) => a.y0 - b.y0)[0];
    if (!cd) throw new Erro('Não achei a data nesse print. Use a tela do dia, com a data aparecendo.');
    const ld = P.filter((q) => Math.abs(meio(q) - meio(cd)) < alt(cd) * .6 && Math.abs(q.x0 - cd.x0) < alt(cd) * 14);
    const hd = Math.max(...ld.map(alt)), dia = await duasVezes(w, im, [Math.min(rot.x0, ...ld.map((q) => q.x0)) - 8, cd.y0 - hd * .5, Math.max(...ld.map((q) => q.x1)) + hd * 3, cd.y1 + hd * .5], hd, (s, L) => diaCerto(data(s, hoje), s, L));
    if (dia === 'faixa') throw new Erro('Esse print é de vários dias. Toque em Dia no app Saúde e tire outro.');
    if (!dia) throw new Erro('Não consegui ler a data desse print com certeza. Escolha o print original, sem corte.');

    // 3. as quatro fases: nome à esquerda, tempo (e porcentagem) à direita
    const F = {}, C = {}, pos = {}, sem = [], ruim = []; let pct = 0;
    for (const [n, re] of FASES) {
      const T = [], Q = []; let viu = false;
      for (const p of P.filter((p) => re.test(nome(p)))) {
        if ([...T, ...Q].some((z) => Math.abs(meio(z.p) - meio(p)) < alt(p) && Math.abs(z.p.x0 - p.x0) < alt(p) * 2)) continue;
        const d = linha(p).filter((q) => q.x0 > p.x1 - 2 && /\d|^h|^m/i.test(q.t)); if (!d.length) continue;
        const h = Math.max(alt(p), 12), x1 = Math.max(...d.map((q) => q.x1)), cx = [Math.min(...d.map((q) => q.x0)) - h * .8, meio(p) - h, Math.min(im.W, x1 + h * .8), meio(p) + h];
        const s = d.map((q) => q.t).join(' ');
        if (/%/.test(s)) Q.push({ p, cx, h }); else if (/[hm]/i.test(s)) { viu = true; const v = await duasVezes(w, im, cx, h, duracao, n === 'acordado' ? 3 : 2); if (v != null) T.push({ p, v }); }
      }
      if (Q.length) pct++;
      if (!T.length && !viu) { sem.push(n); continue; }
      if (!T.length || T.some((z) => z.v !== T[0].v)) { ruim.push(n); continue; }
      F[n] = T[0].v; pos[n] = { p: T[0].p, h: Math.max(alt(T[0].p), 12) }; if (Q.length === 1) C[n] = Q[0];
    }
    // diz o que falta: fase fora da tela é diferente de fase que apareceu e não deu para ler
    if (pct > 1 && sem.length > 1 && sem.length + ruim.length === 4) throw new Erro('Esse print mostra as porcentagens, mas não o tempo de cada fase. Role a tela até aparecerem as horas e os minutos das quatro fases e tire outro.', 'só porcentagens');
    if (sem.length === 4) throw new Erro('Faltam números nesse print. Ele precisa mostrar o tempo dormido e as quatro fases.', 'sem fases');
    if (sem.length) throw new Erro(`Falta o tempo de ${lista(sem)} nesse print. Role a tela até aparecerem as quatro fases e tire outro.`, 'falta fase');
    if (ruim.length) throw new Erro(`Não consegui ler com certeza o tempo de ${lista(ruim)}, então não guardei nada.` + ORIGINAL, 'fase ilegível');

    // 4. tempo dormido, em letra grande entre o rótulo e a data
    const grandes = perto.filter((p) => p.y1 < cd.y0 + 2 && p.x0 < rot.x0 + base * .4), topo = rot.y1 + 1, chao = Math.min(cd.y0, ...ld.map((q) => q.y0)) - 3, hg = (chao - topo) * .72, dir = Math.max(rot.x0 + hg * 8.6, ...grandes.map((p) => p.x1 + 10));
    const soma = F.rem + F.essencial + F.profundo, tot = [], LT = letras(im, rot.x0 - hg * .25, topo, Math.min(dir, im.W), chao, hg);
    for (const [a, corte] of [[34, 110], [44, 110], [28, 140], [34, 150], [54, 90], [24, 110]]) {
      const t = igualar(im, rot.x0 - hg * .25, topo, Math.min(dir, im.W), chao, a, corte); if (!t) break;
      const v = duracao((await texto(w, t, 7)).map((p) => p.t).join(' '), LT); if (v != null && Math.abs(v - soma) <= 2) tot.push(v);
      if (tot.length === 2) break;
    }
    // o total escrito precisa confirmar, duas vezes, a soma das fases (o arredondamento da Apple dá até 2 min)
    if (tot.length < 2 || tot[0] !== tot[1]) throw new Erro('O tempo dormido que li não bate com a soma das fases, então não guardei nada.' + ORIGINAL, 'total');
    const total = tot[0];
    // 5. prova: o tamanho das barras do gráfico tem de bater com as quatro fases; sem gráfico legível, valem as quatro porcentagens
    const G = await grafico(w, im, base, cores(im, pos)).catch(() => 'horas'); let ini = null, fim = null;
    if (G.min) {
      for (const [n] of FASES) if (Math.abs(G.min[n] - F[n]) > 8 + F[n] * .04) throw new Erro('Os números que li não batem com as barras do gráfico, então não guardei nada.' + ORIGINAL, `barras ${n} ${F[n]} ${G.min[n].toFixed(1)}`);
      ini = G.ini; fim = G.fim;
    } else for (const [n] of FASES) if (!C[n] || !(Math.abs(F[n] / (soma + F.acordado) * 100 - ((await duasVezes(w, im, C[n].cx, C[n].h, porcento)) ?? -99)) <= 1.01)) throw new Erro(G === 'barras' ? 'Não achei as barras do gráfico nesse print, e é por elas que confiro os números. Use a tela do dia, com o gráfico inteiro aparecendo.' : 'Não consegui ler as horas embaixo do gráfico, e sem elas não dá para conferir os números. Tire o print com o gráfico inteiro, até a linha das horas.', 'sem prova: ' + G);
    return { sono: true, data: dia, deitou: null, acordou: null, total, profundo: F.profundo, rem: F.rem, essencial: F.essencial, acordado: F.acordado, inicio_grafico: ini, fim_grafico: fim };
  }

  // a cor de cada fase sai da bolinha ao lado do nome, na lista do próprio print; sem bolinha legível, vale a cor conhecida da tela clara ou escura
  function cores(im, pos) {
    const longe = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    return FASES.map(([n, , escura, clara]) => {
      const z = pos[n], V = [];
      for (let y = Math.max(0, Math.floor(meio(z.p) - z.h * .5)); y < Math.min(im.H, meio(z.p) + z.h * .5); y++) for (let x = Math.max(0, Math.floor(z.p.x0 - z.h * 2.4)); x < z.p.x0 - 1; x++) { const q = (y * im.W + x) * 4, c = [im.px[q], im.px[q + 1], im.px[q + 2]]; if (Math.max(...c) - Math.min(...c) > 70) V.push(c); }
      const c = V.length > z.h ? [0, 1, 2].map((i) => V.map((v) => v[i]).sort((a, b) => a - b)[V.length >> 1]) : null;
      return c && Math.min(longe(c, escura), longe(c, clara)) < 45 ? c : im.escuro ? escura : clara;
    });
  }

  // devolve os minutos de cada fase pelas barras, ou diz o que não achou: 'barras' ou 'horas'
  async function grafico(w, im, base, cor4) {
    const { W, H, px } = im, alto = base * .045, cor = new Uint8Array(W); let y0 = H, y1 = 0; const col = FASES.map(() => new Uint8Array(W));
    // barras: colunas com uma faixa alta da mesma cor (as bolinhas da lista são baixas demais)
    for (let x = 0; x < W; x++) for (let j = 0; j < 4; j++) {
      const [r, g, b] = cor4[j]; let n = 0;
      for (let y = 0; y <= H; y++) {
        const q = (y * W + x) * 4, bom = y < H && Math.abs(px[q] - r) < 34 && Math.abs(px[q + 1] - g) < 34 && Math.abs(px[q + 2] - b) < 34;
        if (bom) n++; else { if (n >= alto) { col[j][x] = 1; cor[x] = 1; y0 = Math.min(y0, y - n); y1 = Math.max(y1, y - 1); } n = 0; }
      }
    }
    const a = cor.indexOf(1), z = cor.lastIndexOf(1); if (a < 0 || z - a < base * .1) return 'barras';
    // horas do eixo, logo abaixo das barras
    const luz = (x, y) => { const q = (y * W + x) * 4; return px[q] * .3 + px[q + 1] * .59 + px[q + 2] * .11; };
    const pontos = (v) => v.filter((e, i) => !v.slice(0, i).some((z) => Math.abs(z.x - e.x) < 12)).length; // quantos lugares do eixo têm hora lida
    // Primeiro só a faixa das horas, colada na linha de baixo do gráfico: elas são quase da cor do fundo e, no mesmo recorte que
    // a lista de baixo (iPhone e iPad em pé), somem ao lado do texto preto. Sem achar a linha, vale o recorte largo.
    const H2 = Math.min(H, y1 + base * .16), hs = [], faixas = [], vao = Math.max(3, Math.round(base * .004));
    // as linhas verticais das horas: riscos finos e sem cor que descem pelo gráfico. Elas dão a posição exata de cada hora
    // e são apagadas do recorte, porque encostam no texto e viram um "1" ou ":" a mais na leitura.
    const grade = [], conta = new Uint16Array(W);
    for (let x = vao; x < W - vao; x++) for (let y = y0; y <= y1; y++) {
      const q = (y * W + x) * 4; if (Math.max(px[q], px[q + 1], px[q + 2]) - Math.min(px[q], px[q + 1], px[q + 2]) > 14) continue;
      const c = luz(x, y), e = c - luz(x - vao, y), d = c - luz(x + vao, y); if (e * d > 0 && Math.min(Math.abs(e), Math.abs(d)) > 6) conta[x]++;
    }
    for (let x = 0; x < W; x++) if (conta[x] > (y1 - y0) * .12) { let m = x, f = x; while (f + 1 < W && conta[f + 1] > (y1 - y0) * .12) { f++; if (conta[f] > conta[m]) m = f; } if (f - x < vao) grade.push({ x: (x + f) / 2, a: x, b: f }); x = f; }
    const copia = document.createElement('canvas'); copia.width = W; copia.height = Math.ceil(H2 - y1); const gc = copia.getContext('2d'); gc.drawImage(im.c, 0, -y1);
    const semGrade = { ...im, c: copia, H: copia.height }, apaga = (y) => grade.forEach((l) => { const q = (Math.min(H - 1, y) * W + Math.max(0, Math.round(l.a) - vao)) * 4; gc.fillStyle = `rgb(${px[q]},${px[q + 1]},${px[q + 2]})`; gc.fillRect(l.a - 1, y - y1, l.b - l.a + 3, base * .066); });
    for (let y = y1 + vao; y < H2 - vao; y++) {
      const risco = (x) => { const c = luz(x, y), p = c - luz(x, y - vao), q = c - luz(x, y + vao); return p * q > 0 && Math.min(Math.abs(p), Math.abs(q)) > 12; };
      let n = 0, t = 0; for (let x = a; x <= z; x += 3) { t++; if (risco(x)) n++; } if (n < t * .85) continue;
      apaga(y + vao); let e = a, d = z; for (let f = 0; e > 0 && f < 8; e--) f = risco(e) ? 0 : f + 1; for (let f = 0; d < W - 1 && f < 8; d++) f = risco(d) ? 0 : f + 1;
      for (const h of [.026, .036, .048, .064]) for (const k of [2.2, 3]) faixas.push([e - base * .006, y + vao, d + base * .03, y + base * h, k, 1]);
      y += vao * 3;
    }
    for (const k of [2.2, 3, 1.6]) faixas.push([0, y1 + 3, W, H2, k]);
    for (const [fx0, fy0, fx1, fy1, k, so] of faixas) {
      const t = so ? pedaco(semGrade, fx0, fy0 - y1, fx1, fy1 - y1, k * 1640 / base) : pedaco(im, fx0, fy0, fx1, fy1, k * 1640 / base); if (!t) continue; const desce = so ? y1 : 0;
      const l = (await texto(w, t, 11, '0123456789:APMapmh ')).map((p) => ({ ...p, x0: t.volta(p.x0), x1: t.volta(p.x1), y0: t.voltaY(p.y0) + desce, y1: t.voltaY(p.y1) + desce })).sort((p, q) => p.x0 - q.x0);
      for (let i = 0; i < l.length; i++) {
        const p = l[i], q = l[i + 1]; let m = p.t.match(/^([01]?\d|2[0-3])[:h]([0-5]\d)$/), h = null; if (m) h = +m[1] * 60 + +m[2];
        else { const s = p.t + (q && /^[ap]m$/i.test(q.t) && q.x0 - p.x1 < alt(p) * 1.5 ? q.t : ''); m = s.match(/^(1[0-2]|[1-9])([ap])m$/i); if (m) h = (+m[1] % 12 + (/p/i.test(m[2]) ? 12 : 0)) * 60; else if ((m = p.t.match(/^([01]?\d|2[0-3])h$/))) h = +m[1] * 60; }
        if (h != null && !hs.some((e) => e.h === h && Math.abs(e.x - p.x0) < 12)) hs.push({ x: p.x0, h, y: meio(p) });
      }
      if (pontos(hs) >= 3) break;
    }
    hs.sort((p, q) => p.x - q.x); const m0 = hs.filter((e) => Math.abs(e.y - hs[0].y) < base * .02); if (pontos(m0) < 2) return 'horas';
        // uma hora mal lida não vale: fica o maior grupo que cai na mesma régua
    let bons = [], empate = false; for (let i = 0; i < m0.length; i++) for (let j = i + 1; j < m0.length; j++) {
      if (m0[j].x - m0[i].x < 12) continue; const v = ((m0[j].h - m0[i].h) % 1440 + 1440) % 1440 / (m0[j].x - m0[i].x); if (!(v > 0)) continue;
      const g = m0.map((e) => ({ ...e, r: m0[i].h % 1440 + (e.x - m0[i].x) * v })).filter((e) => { const d = Math.abs(((e.h - e.r) % 1440 + 1440) % 1440); return Math.min(d, 1440 - d) < 6; }).map((e) => ({ x: e.x, y: e.y, h: Math.round(e.r / 30) * 30 }));
      const igual = g.length === bons.length && g.every((e, n) => e.x === bons[n].x && ((e.h - bons[n].h) % 1440) === 0);
      if (g.length > bons.length) { bons = g; empate = false; } else if (g.length === bons.length && !igual) empate = true; // duas réguas diferentes com o mesmo apoio: não dá para saber qual vale
    }
    if (empate || bons.length < 2 || (pontos(m0) > 2 && bons.length < 3)) return 'horas';
    // a linha vertical de cada hora fica logo antes do texto dela, sempre à mesma distância; um risco que foge dessa distância é
    // ligação entre duas fases, não linha de hora
    const pares = bons.flatMap((e) => grade.filter((l) => l.x > e.x - base * .02 && l.x < e.x + 2).map((l) => ({ x: l.x, h: e.h, d: e.x - l.x })));
    const juntos = (d) => bons.map((e) => pares.filter((q) => q.h === e.h && Math.abs(q.d - d) <= base * .002).sort((p, q) => Math.abs(p.d - d) - Math.abs(q.d - d))[0]).filter(Boolean);
    const L = pares.map((q) => juntos(q.d)).sort((p, q) => q.length - p.length)[0] || [];
    const exato = L.length > 1, U = exato ? L : bons; const p = U[0], q = U[U.length - 1], porPx = (q.h - p.h) / (q.x - p.x), hora = (x) => p.h + (x - p.x) * porPx;
    if (!(porPx > 0) || q.h - p.h > 1440 || U.some((e) => Math.abs(hora(e.x) - e.h) > 8)) return 'horas';
    const min = {}; FASES.forEach(([n], j) => { min[n] = 0; let r = 0; for (let x = 0; x <= W; x++) { if (x < W && col[j][x]) r++; else if (r) { min[n] += r * porPx; r = 0; } } });
    const fm = (v) => { v = ((Math.round(v) % 1440) + 1440) % 1440; return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
    return { min, ini: fm(hora(a - 1)), fim: fm(hora(z + 1)), linhas: U, exato };
  }

  self.LeitorSono = { ler, abrir, _: { duracao, data, porcento, grafico, carregar, letras } };
})();
