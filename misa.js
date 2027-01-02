// «Ver la Misa»: abre la Misa del Misal Romano de donde sale un eco, con sus antífonas, oraciones y prefacio, y la frase del eco señalada.
// Misal de 1962: el texto entero, en español y latín (base/misas.js, lo arma datos/misal/misas.py). Las lecturas no van: eso es el leccionario.
// Misal nuevo: tiene derechos reservados; van las frases de esa Misa que ya están en los ecos y el enlace a la página del Misal diario de Guadalajara donde está entera (lo pone datos/misal/misas_nuevas.py).
const Misa = (() => {
  const $ = (s, d = document) => d.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, hoja = $('#lamisa'); let antes = null;
  const suelta = d => { const i = d.indexOf(', '); return i < 0 ? d : d.slice(i + 2); }, mayus = t => t[0].toUpperCase() + t.slice(1);
  const ORACION = /^(gloria|credo|canon|evangelio|comunion|pref-)/, boton = e => !e[0] && !e[4] ? 'Ver más ›' : ORACION.test(e[5] || '') || (!e[0] && / \d+ $/.test(e[4])) ? 'Ver el texto ›' : 'Ver la Misa ›';
  const cerrar = () => { hoja.hidden = true; hoja.replaceChildren(); antes?.focus?.({ preventScroll: true }); };
  // Señala en un párrafo las frases del eco, sin fijarse en acentos, comas ni mayúsculas.
  const llano = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/æ/g, 'ae').replace(/œ/g, 'oe');
  const palabras = t => [...t.matchAll(/[\p{L}\p{M}]+/gu)].map(m => [llano(m[0]), m.index, m.index + m[0].length]);
  function senalar(ps, fs) {       // ps: los párrafos de una parte; la frase puede seguir de uno a otro. Devuelve los trozos marcados de cada párrafo.
    const w = ps.flatMap((p, k) => p === '{gloria}' ? [] : palabras(p).map(x => [...x, k])), marca = ps.map(() => []);
    fs.forEach(f => { const q = palabras(f).map(x => x[0]); if (q.length) for (let i = 0; i + q.length <= w.length; i++) if (q.every((x, j) => x === w[i + j][0])) for (let j = i; j < i + q.length; j++) { const m = marca[w[j][3]], u = m.at(-1); if (u && j > i && w[j - 1][3] === w[j][3]) u[1] = w[j][2]; else m.push([w[j][1], w[j][2]]); } });
    return marca;
  }
  const pintar = (t, marca) => { const o = []; let z = 0; marca.sort((a, b) => a[0] - b[0] || b[1] - a[1]).forEach(([a, b]) => { if (a < z) return; o.push(t.slice(z, a), el('em', { textContent: t.slice(a, b) })); z = b; }); o.push(t.slice(z)); return o.filter(Boolean); };
  // Dónde está el eco: en su parte; si no, en toda la Misa; si no, oración por oración.
  function buscar(partes, suya, i, t) {
    const fs = frases(t.replace(/\([^)]*\)/g, '')), hay = (xs, f) => xs.some(p => senalar(p[i], f).some(m => m.length)), sueltas = fs.flatMap(f => f.split(/[.:;!?]/)).filter(f => palabras(f).length > 2);
    for (const xs of [suya, partes]) for (const f of [fs, sueltas]) if (hay(xs, f)) return p => xs.includes(p) ? f : [];
    return () => [];
  }
  const frases = t => !t ? [] : t.includes('*') ? t.split('*').filter((_, i) => i % 2).flatMap(x => x.split('…')) : t.split('…');
  // la antífona se dice otra vez después del salmo: no hace falta escribirla dos veces
  const GLORIA = { es: 'Gloria al Padre. Se repite la antífona.', la: 'Glória Patri.' };
  const parrafos = (ps, fs, leng) => { const i = ps.indexOf('{gloria}'), corto = i > 0 && ps[i + 1] === ps[0] ? ps.filter((_, j) => j !== i + 1) : ps; const ms = senalar(corto, fs); return el('div', { lang: leng, className: leng }, ...corto.map((p, j) => p === '{gloria}' ? el('p', { className: 'gl', textContent: GLORIA[leng] }) : el('p', {}, ...pintar(p, ms[j])))); };
  function marco(titulo, sub) {
    antes = document.activeElement; const c = el('div', { className: 'cuerpo' });
    hoja.replaceChildren(el('article', {}, el('div', { className: 'cab' }, el('div', {}, el('h2', { textContent: titulo }), el('small', { textContent: sub })), el('button', { className: 'x', ariaLabel: 'Cerrar', textContent: '×', onclick: cerrar })), c)); hoja.hidden = false; hoja.scrollTop = 0; $('.x', hoja).focus({ preventScroll: true }); return c;
  }
  async function vieja(e) {
    const c = marco(mayus(suelta(e[2])), 'Misal antiguo, 1962'); c.append(el('p', { className: 'nota', textContent: 'Abriendo la Misa…' }));
    try { await Base.traer('base/misas.js'); } catch { c.replaceChildren(el('p', { className: 'nota', textContent: 'No pude cargar la Misa. Revisá la conexión y probá de nuevo.' })); return; }
    const m = BASE.misas[e[5]]; if (!m || hoja.hidden || !c.isConnected) return; const [titulo, cuando, partes] = m, una = ORACION.test(e[5]);
    $('h2', hoja).textContent = titulo; $('.cab small', hoja).textContent = 'Misal antiguo, 1962' + (cuando ? ' · ' + cuando : '');
    const donde = llano(e[2]), suya = partes.filter(p => donde.startsWith(llano(p[0]))), es = buscar(partes, suya, 1, e[3]), la = buscar(partes, suya, 2, e[4]);
    c.replaceChildren(...partes.map(p => el('section', {}, ...(una ? [] : [el('h3', { textContent: p[0] })]), el('div', { className: 'dos' }, p[1].length ? parrafos(p[1], es(p), 'es') : el('p', { className: 'nota', textContent: 'Solo en latín.' }), parrafos(p[2], la(p), 'la')))),
      el('p', { className: 'nota', textContent: una ? 'Texto de Divinum Officium.' : 'Las lecturas no se muestran. Texto de Divinum Officium.' }));
    $('.cuerpo em', hoja)?.closest('section').scrollIntoView({ block: 'center' });
  }
  function nueva(e) {
    const [, , donde, es, pag] = e, sit = suelta(donde), c = marco(mayus(/^\d/.test(sit) && donde.startsWith('Prefacio de ') ? donde.slice(12) : sit), 'Misal nuevo, Pablo VI'), otros = new Map([[donde + es, e]]);
    if (sit !== donde) Object.values(MISAL).flat().forEach(x => { if (!x[0] && suelta(x[2]) === sit) otros.set(x[2] + x[3], x); });
    c.append(...[...otros.values()].map(x => el('section', {}, el('h3', { textContent: sit === donde ? 'El eco' : x[2].slice(0, x[2].length - sit.length - 2) }), el('p', {}, ...x[3].split('*').map((t, i) => i % 2 && x === e ? el('em', { textContent: t }) : t)))),
      el('p', { className: 'nota', textContent: 'Este misal tiene derechos reservados: acá van solo las frases de los ecos.' + (pag ? ' La Misa entera está en el Misal diario de la Arquidiócesis de Guadalajara.' : ' No encontré una fuente autorizada para leerla entera en internet.') }));
    if (pag) { const [, mes, n, dia] = pag.match(/^(\S+) (\d+) ?(.*)$/); c.append(el('a', { className: 'fuera', href: `https://arquidiocesisgdl.org/misal${mes}.pdf#page=${n}`, target: '_blank', rel: 'noopener' }, (dia ? `Leer la Misa del ${dia}` : 'Leer el Ordinario de la Misa') + ' ›', el('small', { textContent: `Es un PDF. Andá a la página ${n}.` }))); }
  }
  hoja.addEventListener('pointerdown', e => { if (e.target === hoja) cerrar(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !hoja.hidden) cerrar(); });
  return { ver: e => e[0] ? vieja(e) : nueva(e), boton };
})();
