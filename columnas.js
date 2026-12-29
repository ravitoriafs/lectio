// Maximizar y minimizar cada columna. Las otras dos se acomodan solas; lo escrito no se corre.
function Columnas({ $, T }) {
  const NOM = { izq: 'Pasajes', centro: 'Lecturas', der: 'Notas' }, IDS = Object.keys(NOM), fila = $('#cols'), lugar = new Map();
  const D = { max: 'M5 5h14v14H5z', rest: 'M8 8V4.500h11.500V16H16M4.500 8H16v11.500H4.500z', min: 'M5 18.500h14' }, svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${D[n]}"/></svg>`;
  let antes = [];
  const cerradas = () => T.pref().cols || [], abiertas = () => IDS.filter(c => !cerradas().includes(c)), grande = c => c === 'centro' ? !cerradas().includes(c) && cerradas().includes('der') : abiertas().join() === c, hojaDe = s => s.querySelector('#hoja, .pag');
  const boton = (h, c, ic, t) => { const b = document.createElement('button'); b.dataset.col = c; b.dataset.hace = h; b.innerHTML = ic; b.title = t; b.setAttribute('aria-label', t); return b; };
  IDS.forEach(c => { const b = boton('abre', c, `<span>${NOM[c]}</span>`, 'Abrir ' + NOM[c]); b.className = 'tira'; $('#' + c).before(b); });
  // Qué punto de la hoja está arriba de todo, en medidas de la hoja: así se vuelve al mismo lugar aunque cambie el tamaño.
  const m = $('main'), der = $('#der'), ancha = () => m.clientWidth >= 700, guia = () => abiertas().find(c => c === 'centro') || abiertas().find(c => c === 'izq');   // izquierda y centro se desplazan juntas
  m.addEventListener('scroll', () => { fila.scrollLeft = m.scrollLeft; }, { passive: true });   // agrandada, los botones de cada columna la acompañan hacia los costados
  const pagD = () => { const h = hojaDe(der); return [h, h.getBoundingClientRect().top - der.getBoundingClientRect().top, T.escala(h)]; };
  const puesto = {};                     // si ella no desplazó nada desde el último cambio, vale el lugar que ya se sabía
  const ver = () => {
    if (!ancha()) return; const g = guia(); if (g && !(lugar.has('main') && m.scrollTop === puesto.m)) lugar.set('main', m.scrollTop / T.escala(hojaDe($('#' + g))));
    if (der.clientHeight && !(lugar.has('der') && der.scrollTop === puesto.d)) { const [h, y, z] = pagD(); lugar.set('der', der.scrollTop < 2 ? 'inicio' : -y / z); }
  };
  const volver = () => {
    if (!ancha()) return; const g = guia(), u = lugar.get('main') || 0; if (g) { m.scrollTop = u * T.escala(hojaDe($('#' + g))); puesto.m = m.scrollTop; }
    if (der.clientHeight && lugar.has('der')) { const [h, y, z] = pagD(), d = lugar.get('der'); der.scrollTop += d === 'inicio' ? y - parseFloat(getComputedStyle(der).paddingTop) : y + d * z; puesto.d = der.scrollTop; }
  };
  function pintar() {
    const ab = abiertas(); fila.replaceChildren(...IDS.map(c => {
      const d = document.createElement('div'), n = NOM[c]; d.dataset.de = c; if (!ab.includes(c)) { d.append(boton('abre', c, svg('max'), 'Abrir ' + n)); return d; }
      d.append(boton('min', c, svg('min'), 'Minimizar ' + n), grande(c) ? boton('max', c, svg('rest'), 'Volver ' + n + ' a su tamaño') : boton('max', c, svg('max'), 'Maximizar ' + n)); return d;
    }));
  }
  function poner(cs) {
    const f = document.activeElement?.closest('main>section'); if (f && cs.includes(f.id)) document.activeElement.blur();
    if (T.herr() === 'facil') T.herramienta('texto'); T.soltar(); ver(); T.columnas(cs); volver(); pintar();
    requestAnimationFrame(() => requestAnimationFrame(volver));   // cuando ya se acomodaron los paneles
  }
  // La izquierda acompaña a las lecturas: si las lecturas se agrandan o se minimizan, ella también.
  const PAR = ['izq', 'centro'], con = (cs, ...x) => IDS.filter(c => cs.includes(c) || x.includes(c)), sin = (cs, ...x) => cs.filter(c => !x.includes(c));
  function hacer(h, c) {
    const cs = cerradas(), otras = c === 'centro' ? ['der'] : IDS.filter(x => x !== c), abre = c === 'centro' ? sin(cs, c) : cs, meta = con(abre, ...otras);
    if (h === 'max') { if (grande(c)) poner(antes.join() === cs.join() ? [] : antes); else { antes = cs; poner(meta); } }
    else if (h === 'min') { const x = con(cs, ...(c === 'centro' ? PAR : [c])); poner(x.length === 3 ? (c === 'centro' ? PAR : [c]) : x); }   // siempre queda algo abierto
    else if (cs.includes(c)) poner(PAR.includes(c) && PAR.every(x => cs.includes(x)) ? sin(cs, ...PAR) : sin(cs, c));
  }
  document.addEventListener('mousedown', e => { if (e.target.closest('[data-hace]')) e.preventDefault(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-hace]'); if (b) hacer(b.dataset.hace, b.dataset.col); });
  // ----- la ventana de las referencias -----
  const w = $('#ventana'), asa = w.querySelector('.vcab'); let tira = null;
  function colocar() {
    if (!ancha()) return w.removeAttribute('style'); const r = m.getBoundingClientRect(), a = Math.min(r.width - 16, (Math.max(300, r.width / 3.8 + 2) - 32) * T.zVentana() + 32), v = T.pref().vent || { x: 0, y: 0 };
    w.style.setProperty('--vancho', a + 'px'); const y = r.top + 8 + Math.min(v.y, Math.max(0, r.height - 200)); w.style.left = r.left + 8 + Math.min(v.x, r.width - a - 16) + 'px'; w.style.top = y + 'px'; w.style.maxHeight = Math.max(180, Math.min(r.height * .72, r.bottom - y - 8)) + 'px';
  }
  const tope = (x, t) => Math.round(Math.max(0, Math.min(x, t)));
  asa.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target.closest('button') || e.button) return; const q = w.getBoundingClientRect(); tira = { x: e.clientX - q.left, y: e.clientY - q.top }; asa.setPointerCapture(e.pointerId); });
  asa.addEventListener('pointermove', e => { if (!tira) return; e.stopPropagation(); const r = m.getBoundingClientRect(); T.pref().vent = { x: tope(e.clientX - tira.x - r.left - 8, r.width - w.offsetWidth - 16), y: tope(e.clientY - tira.y - r.top - 8, r.height - 200) }; colocar(); });
  ['pointerup', 'pointercancel'].forEach(t => asa.addEventListener(t, e => { if (!tira) return; e.stopPropagation(); tira = null; T.cambiar({}); }));
  asa.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  $('#vcierra').addEventListener('click', e => { e.stopPropagation(); w.classList.add('cerrada'); });
  new ResizeObserver(colocar).observe(m); addEventListener('resize', colocar); addEventListener('lectio:tam', colocar); colocar();
  pintar();
  return { abrir: c => hacer('abre', c), olvidar: () => lugar.clear() };
}
