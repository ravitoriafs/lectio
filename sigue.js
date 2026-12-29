// Lo escrito en la hoja izquierda acompaña a su texto.
// Cada trazo y cada cosa insertada en esa hoja recuerda junto a qué parte de las lecturas quedó: sg es ese bloque
// (un versículo, el título de una lectura, la hoja de abajo) y sy, a qué altura estaba el bloque, en medidas de la hoja.
// Si al abrir u ocultar una lectura el bloque se corre, la nota se corre con él. Si su lectura está oculta, la nota también,
// y vuelve al abrirla. Solo en la tablet, donde la izquierda y las lecturas se desplazan juntas.
function Sigue(c) {
  const { $, $$, L, T, O, store, guardar, abiertas } = c;
  const hoja = () => L.id + '_pi', pag = () => $('#izq .pag'), r1 = n => Math.round(n * 10) / 10;
  let pide = 0, midiendo = false;

  // Un versículo de una lectura oculta: lo que está pegado a él no se ve.
  const oculto = k => { if (!k || !k.startsWith(L.id + '_')) return false; const l = c.lectDe()[k.slice(L.id.length + 1)]; return !!l && !abiertas.has(l.id); };
  const puede = () => { const p = pag(), cs = T.pref().cols || []; return c.listo() && !!p?.offsetWidth && $('#centro').clientWidth > 0 && $('main').clientWidth >= 700 && !cs.includes('centro') && !cs.includes('izq'); };

  // Dónde está cada bloque de las lecturas, en medidas de la hoja izquierda. v: 2 versículo, 1 lectura, 0 otro.
  function bloques() {
    const p = pag(), r = p.getBoundingClientRect(), z = T.escala(p), pre = L.id + '_', o = [];
    $$('#centro [data-ink]').forEach(b => { const k = b.dataset.ink; if (!k.startsWith(pre) || b.closest('.obj')) return; const q = b.getBoundingClientRect(); if (!q.height) return;
      o.push({ k, y: (q.top - r.top) / z, h: q.height / z, z: T.escala(b) / z, v: b.classList.contains('v') ? 2 : b.classList.contains('lect') ? 1 : 0 }); });
    return o;
  }
  // El bloque que está a esa altura; en un hueco, el que termina justo arriba.
  function elegir(bs, y) {
    const dentro = bs.filter(b => y >= b.y && y < b.y + b.h).sort((a, b) => b.v - a.v || b.y - a.y)[0]; if (dentro) return dentro;
    return bs.filter(b => b.y <= y).sort((a, b) => b.y + b.h - (a.y + a.h) || b.v - a.v)[0] || [...bs].sort((a, b) => a.y - b.y)[0] || null;
  }
  // Un trazo que sigue en las lecturas (una flecha que llega a una palabra) queda pegado al mismo versículo que su otra parte.
  const pareja = (s, bs) => { if (!s.u) return null; for (const [k] of T.partes(s.u)) { if (k === hoja()) continue; const b = bs.find(x => x.k === k); if (b) return b; } return null; };
  const medio = s => { const q = T.caja([s]); return (q.y + q.y2) / 2; };
  const correrTrazo = (s, dy) => ({ ...s, p: T.escribir(T.puntos(s).map(p => [p[0], p[1] + dy, p[2]]), s.e) });
  const pegar = (s, bs, y = medio(s)) => { const b = pareja(s, bs) || elegir(bs, y); return b ? { ...s, sg: b.k, sy: r1(b.y) } : s; };

  function seguir() {
    if (midiendo || !puede()) return;
    if (!store.has('sigue-' + L.id)) return migrar();
    const k = hoja(), bs = bloques(), por = new Map(bs.map(b => [b.k, b])); if (!bs.length) return;
    const min = Math.max(.5, .5 / T.escala(pag()));             // muy achicada, menos de medio punto de la pantalla es redondeo
    let cambio = false;
    const ss = T.de(k).map(s => {
      if (!s.sg) { const x = pegar(s, bs); if (x !== s) cambio = true; return x; }
      const b = por.get(s.sg); if (!b) return s;               // su lectura está oculta: queda donde estaba, sin verse
      const d = b.y - s.sy; if (Math.abs(d) < min) return s; cambio = true; return { ...correrTrazo(s, d), sy: r1(b.y) };
    });
    if (cambio) T.poner(k, ss);
    let mueve = false;
    O.de(k).forEach(d => {
      const { id, ...x } = d;
      if (!d.sg) { const b = elegir(bs, (d.y + O.pie(d)) / 2); if (b) guardar(id, { ...x, sg: b.k, sy: r1(b.y) }); return; }
      const b = por.get(d.sg); if (!b) return; const dy = b.y - d.sy; if (Math.abs(dy) < min) return;
      guardar(id, { ...x, y: Math.max(0, Math.round(d.y + dy)), sy: r1(b.y) }); mueve = true;
    });
    if (mueve) O.pintar(k);
  }
  // Al abrir u ocultar una lectura, la hoja se vuelve a pintar para mostrar u ocultar lo que va con ella.
  let vistas = '';
  function revisar() {
    if (midiendo) return; const k = hoja(), f = k + ':' + [...T.de(k), ...O.de(k)].filter(x => x.sg && oculto(x.sg)).map(x => x.i || x.id).join();
    if (f !== vistas) { vistas = f; const p = pag(); if (p && p.dataset.ink === k) T.bloque(p, k); }
    seguir();
  }
  const pedir = () => { if (!pide) pide = requestAnimationFrame(() => { pide = 0; revisar(); }); };

  // ----- lo escrito antes de que existiera esto -----
  // No se sabe qué lecturas estaban abiertas cuando se escribió. Si alguna flecha pasa de la hoja a un versículo, eso lo dice:
  // se prueba cada combinación de lecturas abiertas y se queda la que hace llegar las flechas a su lugar. Si no hay flechas, la de ahora.
  function medir() {
    const lects = L.lecturas.filter(l => !l.nota && l.v?.length), antes = new Set(abiertas), foto = () => { c.pintarCentro(); return bloques(); };
    midiendo = true;
    try { abiertas.clear(); lects.forEach(l => abiertas.add(l.id)); const todo = foto(); abiertas.clear(); const nada = foto(); return { todo, nada, lects }; }
    finally { abiertas.clear(); antes.forEach(x => abiertas.add(x)); c.pintarCentro(); midiendo = false; }
  }
  function disposicion(M, S) {             // los bloques como estarían con las lecturas de S abiertas
    const caja = new Map(M.nada.map(b => [b.k, b])), toda = new Map(M.todo.map(b => [b.k, b]));
    const ex = M.lects.map(l => { const k = L.id + '_' + l.id; return { l, k, y0: caja.get(k)?.y ?? 0, d: (toda.get(k)?.h || 0) - (caja.get(k)?.h || 0) }; });
    const suma = y => ex.reduce((n, e) => n + (S.has(e.l.id) && e.y0 < y - .5 ? e.d : 0), 0);
    const o = M.nada.map(b => { const e = ex.find(x => x.k === b.k); return { ...b, y: b.y + suma(b.y), h: e && S.has(e.l.id) ? toda.get(b.k)?.h ?? b.h : b.h }; });
    ex.filter(e => S.has(e.l.id)).forEach(e => { const box = o.find(b => b.k === e.k), t = toda.get(e.k); if (!box || !t) return;
      M.todo.forEach(b => { if (b.v === 2 && c.lectDe()[b.k.slice(L.id.length + 1)] === e.l) o.push({ ...b, y: box.y + b.y - t.y }); }); });
    return o;
  }
  function elegirLecturas(M, ss) {
    const ids = M.lects.map(l => l.id), ahora = new Set(ids.filter(id => abiertas.has(id))), op = [];
    for (let m = 0; m < 1 << ids.length; m++) op.push(new Set(ids.filter((_, i) => m >> i & 1)));
    const pruebas = ss.filter(s => s.u).flatMap(s => { const ps = T.puntos(s); if (!ps.length) return []; const yo = ps.reduce((a, p) => p[0] > a[0] ? p : a);
      return T.partes(s.u).filter(([k]) => k !== hoja() && M.todo.some(b => b.k === k)).flatMap(([k, xs]) => xs.map(x => { const q = T.puntos(x); return q.length ? { k, y: yo[1], p: q.reduce((a, p) => p[0] < a[0] ? p : a) } : null; }).filter(Boolean)); });
    if (!pruebas.length) return ahora;
    const nota = S => { const bs = new Map(disposicion(M, S).map(b => [b.k, b])); return pruebas.reduce((n, t) => { const b = bs.get(t.k); return n + (b ? Math.min(60, Math.abs(b.y + t.p[1] * b.z - t.y)) : 60); }, 0); };
    let mejor = ahora, min = nota(ahora) - 3; op.forEach(S => { const n = nota(S); if (n < min) { min = n; mejor = S; } });
    return mejor;
  }
  function migrar() {
    const k = hoja(), viejos = T.de(k).filter(s => !s.sg), cosas = O.de(k).filter(d => !d.sg);
    if (viejos.length || cosas.length) {
      const M = medir(), S = elegirLecturas(M, viejos), bs = disposicion(M, S); if (!bs.length) return;
      if (viejos.length) T.poner(k, T.de(k).map(s => s.sg ? s : pegar(s, bs)));
      cosas.forEach(({ id, ...d }) => { const b = elegir(bs, (d.y + O.pie({ id, ...d })) / 2); if (b) guardar(id, { ...d, sg: b.k, sy: r1(b.y) }); });
      guardar('sigue-' + L.id, { v: 1, abiertas: [...S], en: Date.now() });
    } else guardar('sigue-' + L.id, { v: 1, en: Date.now() });
    pedir();
  }

  if (window.ResizeObserver) { const ro = new ResizeObserver(pedir); ['#lects', '#izq', '#centro'].forEach(x => ro.observe($(x))); }
  addEventListener('resize', pedir); document.fonts?.ready?.then(pedir);
  return { pedir, oculto, seguir };
}
