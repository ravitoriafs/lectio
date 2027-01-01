// La palabra elegida en griego y latín, con los pasajes donde aparece. Los datos vienen de palabras.js y libros/, armados de antemano.
const BIBLIA = {};
const Griego = c => {
  const { $, el, avisar, enPanel } = c, traer = Base.traer, caja = $('#palabra'); let ahora = null, mas = {}, pedido = 0;
  // ----- pronunciación: reglas fijas sobre las letras griegas -----
  const LET = { α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'ē', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'ph', χ: 'ch', ψ: 'ps', ω: 'ō' };
  const DEC = { ...LET, ζ: 'ds', η: 'e', υ: 'ü', φ: 'f', χ: 'j', ξ: 'ks', ω: 'o' }, VOC = 'αεηιουω';
  const letras = w => { const r = []; for (const x of w.normalize('NFD').toLowerCase()) { if (/\p{M}/u.test(x)) { if (r.length) r.at(-1).m += x; } else r.push({ l: x, m: '' }); } return r; };
  const ESP = '\u0314', TIL = /[\u0301\u0300\u0342]/, DIE = '\u0308';
  function decir(w, esp) {                 // esp: como lo leería alguien en español; si no, transliteración
    const T = esp ? DEC : LET, ls = letras(w); let o = '', h = ls.slice(0, 2).some((x, i) => x.m.includes(ESP) && VOC.includes(x.l) && (i === 0 || VOC.includes(ls[0].l)));
    ls.forEach((x, i) => {
      const p = ls[i - 1], n = ls[i + 1]; let s = T[x.l] ?? x.l;
      if (x.l === 'γ' && n && 'γκξχ'.includes(n.l)) s = 'n';
      if (x.l === 'ρ' && x.m.includes(ESP)) s = esp ? 'r' : 'rh';
      const dip = x.l === 'υ' && p && 'αεοη'.includes(p.l) && !x.m.includes(DIE) && !TIL.test(p.m); if (dip || (x.l === 'υ' && n?.l === 'ι' && !n.m.includes(DIE))) s = 'u';
      const segunda = esp && p && !x.m.includes(DIE) && !TIL.test(p.m) && ((x.l === 'ι' && 'αεου'.includes(p.l)) || (dip && p.l !== 'ο')), v = segunda && TIL.test(x.m);
      if (esp && x.l === 'ο' && n?.l === 'υ' && !n.m.includes(DIE)) s = '';
      if (esp && x.l === 'γ' && n && 'ειηυ'.includes(n.l)) s = 'gu';
      if (v) o = o.slice(0, -1) + ({ a: 'á', e: 'é', o: 'ó', u: 'ú' })[o.at(-1)];      // en los diptongos el acento suena en la primera vocal
      else if (esp && TIL.test(x.m) && VOC.includes(x.l)) s = ({ a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', ü: 'ǘ' })[s] || s;
      o += s; });
    o = o.normalize('NFC'); return h ? (esp ? 'j' : 'h') + o : o;
  }
  const latin = w => w.toLowerCase().replace(/æ|œ/g, 'e').replace(/j/g, 'y').replace(/ph/g, 'f').replace(/th/g, 't').replace(/ch/g, 'k').replace(/h/g, '').replace(/qu/g, 'ku').replace(/gn/g, 'ñ').replace(/xs/g, 'x').replace(/xc(?=[ei])/g, 'kS').replace(/sc(?=[ei])/g, 'S').replace(/cc(?=[ei])/g, 'tC').replace(/c(?=[ei])/g, 'C').replace(/c/g, 'k').replace(/([^stx])ti(?=[aeiou])/g, '$1tsi').replace(/gg(?=[ei])/g, 'dy').replace(/g(?=[ei])/g, 'dy').replace(/x/g, 'ks').replace(/C/g, 'ch').replace(/S/g, 'sh');
  const fin = f => f.replace(/σ(?=$|\s)/g, 'ς'), norma = w => { let d = w.replace(/[^\p{L}\p{M}’']/gu, '').normalize('NFD').replace(/\u0300/g, '\u0301').replace(/'/g, '’').toLowerCase(); const i = d.indexOf('\u0301'); if (i >= 0) d = d.slice(0, i + 1) + d.slice(i + 1).replace(/\u0301/g, ''); return d.normalize('NFC').replace(/ς/g, 'σ'); };
  const pelada = w => w.normalize('NFD').replace(/[^\p{L}]/gu, '').toLowerCase().replace(/ς/g, 'σ');
  const cita = r => { const b = Math.floor(r / 1e6), k = Math.floor(r / 1000) % 1000; return `${LIBROS[b][2]} ${k}, ${r % 1000}`; };
  const cuantos = n => n.toLocaleString('es') + (n === 1 ? ' vez' : ' veces');

  // ----- la palabra -----
  async function elegir(k, a, b) {
    const lento = setTimeout(() => { caja.replaceChildren(el('p', { className: 'lead', textContent: 'Buscando la palabra…' })); c.arriba(); }, 300), yo = ++pedido;
    try { await Promise.all([traer('palabras.js'), traer('lexico.js'), traer('matices.js').catch(() => {})]); await Base.palabras(k, a, b); } catch { clearTimeout(lento); pintar(); return avisar('No pude cargar el griego. Revisá la conexión y probá de nuevo.'); }
    clearTimeout(lento); if (yo !== pedido) return; const us = PALABRAS.al[k]; if (!us) return pintar(); let i = 0; const dentro = [];
    us.forEach((u, n) => { if (i < b && i + u[0].length > a) dentro.push(n); i += u[0].length + 1; });
    const id = k + ':' + dentro; if (!dentro.length) return pintar(); if (ahora?.id === id) return caja.querySelector('.pal') ? c.arriba() : pintar(); ahora = { id, k, us: dentro, abierta: dentro.length === 1 ? dentro[0] : -1 }; mas = {}; pintar(); c.arriba();
  }
  function cerrar() { ahora = null; pintar(); }
  function pintar() {
    caja.replaceChildren(); c.cambio(); if (!ahora) return;
    const x = el('button', { className: 'x', textContent: '×', onclick: cerrar }); x.setAttribute('aria-label', 'Cerrar la palabra');
    caja.append(el('div', { className: 'cab' }, el('h3', { textContent: ahora.us.length > 1 ? 'Palabras elegidas' : 'En el original' }), x));
    ahora.us.forEach(n => caja.append(una(PALABRAS.al[ahora.k][n], n)));
    // Primero siempre el griego y el latín; el lugar o el personaje va debajo, con un botón arriba para llegar.
    const fichas = [...new Set(ahora.us.map(n => quien(PALABRAS.al[ahora.k][n][0])).filter(Boolean))].map(f => [f, ficha(f)]); caja.append(...fichas.map(x => x[1]));
    if (fichas.length) caja.firstChild.after(el('div', { className: 'citas ira' }, ...fichas.map(([f, d]) => el('button', { textContent: `${f.q}: ${f.n} ↓`, onclick: () => enPanel(d, 'smooth') }))));
  }
  const oir = w => { const v = window.speechSynthesis?.getVoices().find(v => /^el/i.test(v.lang)); if (!v) return null; const b = el('button', { className: 'oir', textContent: 'Oír en griego moderno', onclick: () => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w); u.voice = v; u.lang = v.lang; u.rate = .75; speechSynthesis.speak(u); } }); return b; };
  function una([es, gr, la, ps, nota], n) {
    const d = el('div', { className: 'pal' }), solo = es.replace(/[«»()[\].,;:—]/g, '').trim(), ab = ahora.abierta === n;
    if (ahora.us.length > 1) { const t = el('button', { className: 'ab', onclick: () => { ahora.abierta = ab ? -1 : n; pintar(); } }, solo + ' ', el('span', { className: 'gr', textContent: gr.replace(/[.,;·—]/g, '') })); t.setAttribute('aria-expanded', ab); d.append(t); if (!ab) return d; }
    else d.append(el('p', { className: 'es', textContent: solo }));
    if (gr) { const g = gr.replace(/[.,;·—]/g, ''); d.append(el('p', { className: 'gr grande', textContent: g, lang: 'grc' }), el('p', { className: 'pron' }, el('i', { textContent: g.split(' ').map(w => decir(w)).join(' ') }), ' · se lee «' + g.split(' ').map(w => decir(w, true)).join(' ') + '»')); const o = oir(g); if (o) d.append(o); }
    d.append(la ? el('p', { className: 'la' }, el('small', { textContent: 'Latín ' }), el('b', { textContent: la.toLowerCase() === la ? la : la[0].toLowerCase() + la.slice(1), lang: 'la' }), ' · se lee «' + latin(la) + '»') : el('p', { className: 'la', textContent: 'El latín no tiene una palabra aparte acá.' }));
    const an = MM()?.morf[ahora.k]?.[n] || BASE.morf?.[ahora.k]?.[n]; if (an?.some(Boolean)) d.append(el('p', { className: 'gram' }, el('small', { textContent: 'Gramática ' }), an.filter(Boolean).join(' · ')));
    if (nota) d.append(el('p', { className: 'nota', textContent: nota }));
    ps.forEach(([f, L]) => {
      const [num, formas] = PALABRAS.lemas[L], nt = [...new Set(formas[f] || [])], [nat, at] = PALABRAS.at[f] || [0, []], otras = Object.entries(formas).filter(([q]) => q !== f).flatMap(([q, rs]) => rs.map(r => [r, q])).sort((x, y) => x[0] - y[0]);
      if (ps.length > 1) d.append(el('p', { className: 'gr', textContent: fin(f) }));
      const cabeza = L.replace(/ \(.*/, ''); if (norma(cabeza) !== f) d.append(el('p', { className: 'viene' }, 'Es una forma de ', el('span', { className: 'gr', textContent: cabeza }), ' (' + decir(cabeza) + ')'));
      const lx = LEXICO.g[L]; if (lx) d.append(resumen(L, cabeza, lx)); else if (num) d.append(hub(num));
      const vt = lista(f + 'at', 'En el Antiguo Testamento griego', nat, at.map(r => [r, f]), nat > at.length ? 'Son demasiadas para listarlas.' : ''), nv = lista(f + 'nt', 'En el Nuevo Testamento', (formas[f] || []).length, nt.map(r => [r, f]));
      d.append(el('h4', { textContent: 'Esta misma forma' }), ...(/^(sal|eclo|is|dt|1sam|job)/.test(ahora.k) ? [vt, nv] : [nv, vt]), el('h4', { textContent: 'La misma palabra en otras formas' }), lista(f + 'ot', 'En el Nuevo Testamento', otras.length, otras)); const oa = Base.otrasAT(L, f); if (oa) d.append(lista(f + 'atot', 'En el Antiguo Testamento griego', oa.n, oa.refs));
    });
    if (la) d.append(...la.split(' ').map(enLatin).filter(Boolean));
    const m = matiz(ahora.k, n); if (m) d.append(m);
    if (Base.auto(ahora.k)) d.append(el('small', { className: 'solo', textContent: 'Unida con el griego y el latín de forma automática: acierta casi siempre, pero no la revisó nadie palabra por palabra.' }));
    return d;
  }
  // ----- matices: la misma palabra en otros versículos del Prólogo de Juan, con su griego, su gramática y su latín -----
  const MM = () => typeof MATICES === 'undefined' ? null : MATICES;
  const COMUNES = new Set(['καί', 'δέ', 'ἐν', 'εἰς', 'ἐκ', 'αὐτός', 'οὗτος', 'ὅς', 'ὁ', 'οὐ', 'οὐδέ', 'ἀλλά', 'ἵνα', 'ὅτι', 'ἐγώ', 'διά', 'περί', 'παρά', 'ἐκεῖνος', 'πᾶς', 'ὅσος', 'εἷς']);
  const soloEs = es => es.replace(/[«»()[\].,;:—¿?¡!]/g, '').trim().toLowerCase().replace(/^(el|la|los|las|lo|de|a|al|del) /, '');
  function matiz(k, n) {
    const M = MM(); if (!M?.morf[k]) return null;
    const u = PALABRAS.al[k][n], ls = u[3].map(x => x[1]), es = soloEs(u[0]), JN = LIBROS.findIndex(x => x[0] === 'JHN'), v = +k.split('.')[1];
    const notas = M.notas.filter(x => x.l.some(l => ls.includes(l)) && (!x.v || x.v.includes(k))).filter((x, i, a) => a.findIndex(y => y.t === x.t) === i);
    const otros = [];
    if (!ls.every(l => COMUNES.has(l))) Object.keys(M.morf).forEach(j => PALABRAS.al[j].forEach((w, m) => {
      if (j === k && m === n) return; const wl = w[3].map(x => x[1]), mismaG = wl.some(l => ls.includes(l) && !COMUNES.has(l)), mismaE = soloEs(w[0]) === es && es.length > 2;
      if (!mismaG && !mismaE) return;
      const forma = w[3].map(x => x[0]).join(' ') === u[3].map(x => x[0]).join(' ');
      otros.push({ j, m, w, que: !mismaG ? 'otra palabra griega' : forma ? 'la misma forma' : 'otra forma', an: (M.morf[j][m] || []).filter(Boolean).join(' · ') });
    }));
    if (!notas.length && !otros.length) return null;
    const d = el('div', { className: 'lex matiz' }, el('h4', { textContent: 'En el Prólogo de Juan' }));
    notas.forEach(x => d.append(el('p', { className: 'glosa', textContent: x.t }), ...x.d.map(t => el('p', { textContent: t }))));
    if (otros.length) {
      d.append(el('h4', { textContent: `«${u[0].replace(/[«»().,;:—]/g, '').trim()}» y su griego en los otros versículos` }));
      const g = el('div', { className: 'otros' }); otros.slice(0, 14).forEach(({ j, m, w, que, an }) => {
        const vv = +j.split('.')[1], r = JN * 1e6 + 1000 + vv, f = w[3][0][0], b = el('button', { className: 'ref', textContent: `Jn 1, ${vv}`, onclick: () => pasaje(r, f, b) });
        g.append(el('p', {}, b, ' «' + w[0].replace(/[«»().,;:—]/g, '').trim() + '» ', el('span', { className: 'gr', lang: 'grc', textContent: w[1].replace(/[.,;·—]/g, '') }), ' (' + w[3].map(x => x[1]).join(', ') + ') ', el('small', { textContent: que + (an ? ' · ' + an : '') + (w[2] ? ' · Vulgata: ' + w[2] : '') })));
      }); d.append(g);
    }
    d.append(el('a', { href: `https://biblehub.com/interlinear/john/1-${v}.htm`, target: '_blank', rel: 'noopener', textContent: 'Ver este versículo palabra por palabra en Bible Hub ›' }), el('br'),
      el('small', { textContent: 'Gramática: MorphGNT (CC BY-SA). Notas hechas por Claude a partir del griego y de la Vulgata: conviene cotejarlas.' }));
    return d;
  }
  // ----- resumen léxico, con los mismos campos que el «Lexical Summary» de Bible Hub, y la etimología -----
  const hub = n => el('a', { href: `https://biblehub.com/greek/${n}.htm`, target: '_blank', rel: 'noopener', textContent: 'Ver en Bible Hub ›' });
  const mayus = s => s[0].toUpperCase() + s.slice(1);
  function resumen(L, w, [num, clase, glosa, acep, origen, king]) {
    const f = (k, ...v) => el('p', {}, el('b', { textContent: k + ': ' }), ...v), as = acep.split('; '), vistas = {};
    for (const us of Object.values(PALABRAS.al)) for (const [es, , , ps] of us) if (ps.length === 1 && ps[0][1] === L) { const x = es.replace(/[«»()[\].,;:—¿?¡!]/g, '').trim().toLowerCase(); if (x) vistas[x] = (vistas[x] || 0) + 1; }
    const jun = Object.entries(vistas).sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x[0]).join(', ');
    return el('div', { className: 'lex' }, el('h4', { textContent: 'Resumen léxico' }), el('p', { className: 'glosa' }, el('span', { className: 'gr', lang: 'grc', textContent: w }), ': ' + glosa),
      f('Categoría', clase), f('Transliteración', el('i', { textContent: decir(w) })), f('Se lee', '«' + decir(w, true) + '»'), f('Etimología', origen),
      ...(as.length > 1 ? [el('ol', {}, ...as.map(a => el('li', { textContent: a })))] : [f('Significado', acep)]),
      ...(jun ? [f('Jünemann, en estas lecturas', jun)] : []), ...(king ? [f('En inglés (King James)', el('span', { lang: 'en', textContent: king }))] : []),
      el('small', { textContent: num ? `Strong ${num}. Resumen en español hecho por Claude a partir del diccionario de Strong.` : 'Esta palabra no está en el diccionario de Strong. Resumen hecho por Claude.' }), ...(num ? [el('br'), hub(num)] : []));
  }
  function enLatin(w) {
    const k = w.toLowerCase().replace(/[^\p{L}]/gu, ''), x = LEXICO.l[k]; if (!x) return null; const [lema, glosa, etim] = LEXICO.ll[x[0]];
    return el('div', { className: 'lex' }, el('h4', {}, 'En latín: ', el('span', { lang: 'la', textContent: k })), el('p', { className: 'glosa' }, el('span', { lang: 'la', textContent: lema }), glosa ? ': ' + glosa : ''),
      el('p', {}, el('b', { textContent: 'Etimología: ' }), etim || 'palabra latina primitiva'), lista(k + 'la', 'Esta misma forma en la Vulgata', x[1], x[2].map(r => [r, 'la:' + k]), x[1] && !x[2].length ? 'Son demasiadas para listarlas.' : ''));
  }
  function lista(id, tit, total, xs, aviso) {
    const d = el('div', { className: 'lis' }), chica = total <= 12, est = mas[id] ?? (chica ? 12 : 0);
    if (!total) { d.append(el('p', { textContent: tit + ': no aparece.' })); return d; }
    const t = el('button', { className: 'tit', textContent: `${tit}: ${cuantos(total)}`, onclick: () => { mas[id] = est ? 0 : 24; pintar(); } }); t.setAttribute('aria-expanded', !!est); if (!xs.length) t.disabled = true; d.append(t);
    if (aviso && !xs.length) { d.append(el('p', { textContent: aviso })); return d; }
    if (est) { const g = el('div', { className: 'citas' }); xs.slice(0, est).forEach(([r, f]) => { const b = el('button', { textContent: cita(r), onclick: () => pasaje(r, f, b) }); if (id.endsWith('ot')) b.append(el('span', { className: 'gr', textContent: fin(f) })); g.append(b); }); d.append(g); if (xs.length > est) d.append(el('button', { className: 'link', textContent: `Ver más (${xs.length - est})`, onclick: () => { mas[id] = est + 60; pintar(); } })); }
    return d;
  }

  // ----- lugares y personas: la información en la columna, la foto en la notita -----
  const quien = es => { const w = es.match(/\p{L}+/gu) || []; return ATLAS.fichas.find(f => (!f.en || f.en.test(ahora.k)) && w.some(x => x.match(f.r)?.[0] === x)); };
  function mapa(ls) {
    const N = 'http://www.w3.org/2000/svg', s = (t, a, ...h) => { const e = document.createElementNS(N, t); for (const k in a) e.setAttribute(k, a[k]); e.append(...h); return e; }, ps = ls.map(l => ATLAS.puntos[l]);
    const m = ATLAS.mapas[ps.every(([, x, y]) => x > 33.6 && x < 36.7 && y > 30.9 && y < 33.55) ? 'tierra' : 'oriente'], g = s('svg', { viewBox: `0 0 ${m.w} ${m.h}`, class: 'mapa', role: 'img', 'aria-label': 'Mapa: ' + ps.map(p => p[0]).join(', ') });
    const P = (x, y) => [(x - m.b[0]) * m.c * m.s, (m.b[3] - y) * m.s], rot = (t, x, y) => { const [a, b] = P(x, y); return s('text', { x: a, y: b, class: 'agua', 'text-anchor': 'middle' }, t); };
    g.append(s('path', { d: m.t, class: 'tie' }), s('path', { d: m.a, class: 'lago' }), s('path', { d: m.r, class: 'rio' }), ...(m === ATLAS.mapas.tierra ? [rot('Mar Mediterráneo', 34.13, 32.45), rot('Mar de Galilea', 36.12, 32.78), rot('Jordán', 35.83, 32.2), rot('Mar Muerto', 35.98, 31.42)] : [rot('Mar Mediterráneo', 30, 33.6)]));
    ps.forEach(([t, x, y], i) => { const [a, b] = P(x, y), izq = a > m.w * .62 || m === ATLAS.mapas.tierra && a > 150 && x < 35.5; g.append(s('circle', { cx: a, cy: b, r: 5.5, class: i ? 'pto' : 'pto uno' }), s('text', { x: a + (izq ? -10 : 10), y: b + (t === 'Belén' ? 17 : t === 'Jerusalén' ? -1 : 5), 'text-anchor': izq ? 'end' : 'start', class: 'lug' }, t)); });
    return g;
  }
  const ref = p => { const [b, r] = p.split(':'), [k, v] = r.split('.'); return LIBROS.findIndex(x => x[0] === b) * 1e6 + k * 1000 + +v; };
  function ficha(f) {
    const d = el('div', { className: 'pal fic' }, el('small', { textContent: f.q }), el('h3', { textContent: f.n }), ...f.d.map(t => el('p', { textContent: t })), ...(f.fam ? [el('p', { className: 'viene', textContent: f.fam })] : []));
    const fs = f.f.filter(x => ATLAS.fotos[x]); if (fs.length) d.append(el('div', { className: 'citas fotos' }, ...fs.map(x => { const [pie] = ATLAS.fotos[x], b = el('button', { onclick: () => foto(x, b) }, el('img', { src: `atlas/${x}.jpg`, alt: '', loading: 'lazy' }), el('span', { textContent: pie })); return b; })));
    d.append(mapa(f.l), el('h4', { textContent: 'Dónde leerlo' }), el('div', { className: 'citas' }, ...f.p.map(p => { const r = ref(p), b = el('button', { textContent: cita(r), onclick: () => pasaje(r, '', b) }); return b; })),
      el('a', { href: 'https://www.anselm-project.com/atlas/', target: '_blank', rel: 'noopener', textContent: 'Abrir el atlas de Anselm ›' }), el('small', { className: 'cred', textContent: 'Resumen hecho por Claude a partir de estos pasajes. Ubicaciones: OpenBible.info (CC BY 4.0). Mapa: Natural Earth.' }));
    return d;
  }
  function foto(n, b) {
    if (b.classList.contains('on')) return cerrarNota(); cerrarNota(); b.classList.add('on'); const [pie, autor, lic, url] = ATLAS.fotos[n], i = el('img', { src: `atlas/${n}.jpg`, alt: pie, onload: () => ubicar(b) });
    nota.replaceChildren(cabeza(pie), i, el('small', {}, `Foto reducida: ${autor}, ${lic}. `, el('a', { href: url, target: '_blank', rel: 'noopener', textContent: 'Wikimedia Commons' }))); ubicar(b);
  }

  // ----- la notita con el pasaje -----
  const nota = $('#pasaje'); let pide = 0;
  const cerrarNota = () => { nota.hidden = true; pide++; document.querySelectorAll('.citas .on,.hero .on,.matiz .on').forEach(b => b.classList.remove('on')); };
  async function pasaje(r, f, b) {
    if (b.classList.contains('on')) return cerrarNota(); cerrarNota(); b.classList.add('on'); const yo = ++pide, i = Math.floor(r / 1e6), k = Math.floor(r / 1000) % 1000, v = r % 1000, [cod, nom] = LIBROS[i];
    try { await traer(`libros/${cod}.js`); } catch { b.classList.remove('on'); return avisar('No pude cargar ese pasaje. Probá de nuevo.'); } if (yo !== pide) return;
    const vul = f.startsWith('la:') && f.slice(3), B = BIBLIA[i], dudoso = B.mal.includes(k * 1000 + v), es = dudoso ? '' : B.es[k]?.[v], la = dudoso && !vul ? '' : B.la[k]?.[v], gr = (!dudoso || !vul) && B.gr[k]?.[v] || '';
    const g = el('p', { className: 'gr', lang: 'grc' }); gr.split(' ').forEach((w, n) => { if (n) g.append(' '); g.append(norma(w) === f || (w.length > 1 && w === w.toUpperCase() && pelada(w) === pelada(f)) ? el('mark', { textContent: w }) : w); });
    const lat = el('p', { className: 'lat', lang: 'la' }); if (la) lat.append(...la.split(/(\p{L}+)/u).map(w => vul && w.toLowerCase() === vul ? el('mark', { textContent: w }) : w));
    nota.replaceChildren(cabeza(`${nom} ${k}, ${v}`),
      es ? el('p', { className: 'texto', textContent: es }) : el('p', { className: 'aviso', textContent: 'En este lugar el griego y el español numeran distinto los versículos. Para no mostrarte otro texto, queda solo el ' + (vul ? 'latín.' : 'griego.') }), g, ...(la ? [lat] : []),
      el('small', { textContent: `Español: Straubinger. Griego: ${i < 46 ? 'Septuaginta (Swete)' : 'SBLGNT'}. Latín: Vulgata Clementina.` }),
      ...(es ? [el('button', { className: 'link', textContent: 'Guardar en mis referencias', onclick: () => { if (c.guardarCita(cita(r), es, ahora?.k)) cerrarNota(); } })] : []));
    ubicar(b);
  }
  function cabeza(t) { const x = el('button', { className: 'x', textContent: '×', onclick: cerrarNota }); x.setAttribute('aria-label', 'Cerrar'); return el('div', { className: 'cab' }, el('h3', { textContent: t }), x); }
  // La biografía del santo y el icono se abren en la misma notita.
  function notita(b, t, ...xs) { const ya = b.classList.contains('on') && !nota.hidden; cerrarNota(); if (ya) return b.classList.remove('on'); b.classList.add('on'); nota.replaceChildren(cabeza(t), ...xs); nota.scrollTop = 0; ubicar(b); nota.querySelector('img')?.addEventListener('load', () => ubicar(b)); }
  function ubicar(b) {
    if (!b.isConnected) return; nota.hidden = false; const q = b.getBoundingClientRect(), v = b.closest('#izq .panel'), s = (v || $('#izq')).getBoundingClientRect(), n = nota.getBoundingClientRect(), ancho = innerWidth >= 700;
    nota.style.left = (ancho ? Math.min(b.closest('.hero') ? $('#der').getBoundingClientRect().left + 8 : s.right + 8 + n.width > innerWidth && s.left > n.width + 16 ? s.left - n.width - 8 : s.right + 8, innerWidth - n.width - 8) : (innerWidth - n.width) / 2) + 'px'; nota.style.top = Math.max(60, Math.min(q.top - 20, innerHeight - n.height - 12)) + 'px';
  }
  addEventListener('keydown', e => { if (e.key === 'Escape') cerrarNota(); });
  addEventListener('pointerdown', e => { if (!nota.hidden && !e.target.closest('#pasaje,.citas,.matiz .ref,#bio,#icono,#tit')) cerrarNota(); }, true);
  setTimeout(() => ['palabras.js', 'lexico.js'].forEach(f => traer(f).catch(() => {})), 2500);   // se trae de antemano, así la primera palabra abre enseguida
  return { notita, elegir, cerrar: () => { cerrarNota(); if (ahora) cerrar(); }, cerrarNota, decir, latin, k: () => ahora?.k };
};
