// Maximizar y minimizar cada columna. Las otras dos se acomodan solas; lo escrito no se corre.
function Columnas({ $, T }) {
  const NOM = { izq: 'Pasajes', centro: 'Lecturas', der: 'Notas' }, IDS = Object.keys(NOM), fila = $('#cols'), lugar = new Map();
  const D = { max: 'M5 5h14v14H5z', rest: 'M8 8V4.500h11.500V16H16M4.500 8H16v11.500H4.500z', min: 'M5 18.500h14' }, svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${D[n]}"/></svg>`;
  let antes = [];
  const cerradas = () => T.pref().cols || [], abiertas = () => IDS.filter(c => !cerradas().includes(c)), hojaDe = s => s.querySelector('#hoja, .pag');
  const boton = (h, c, ic, t) => { const b = document.createElement('button'); b.dataset.col = c; b.dataset.hace = h; b.innerHTML = ic; b.title = t; b.setAttribute('aria-label', t); return b; };
  IDS.forEach(c => { const b = boton('abre', c, `<span>${NOM[c]}</span>`, 'Abrir ' + NOM[c]); b.className = 'tira'; $('#' + c).before(b); });
  // Qué punto de la hoja está arriba de todo, en medidas de la hoja: así se vuelve al mismo lugar aunque cambie el tamaño.
  const m = $('main'), der = $('#der'), ancha = () => m.clientWidth >= 700, guia = () => abiertas().find(c => c === 'centro') || abiertas().find(c => c === 'izq');   // izquierda y centro se desplazan juntas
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
      d.append(boton('min', c, svg('min'), 'Minimizar ' + n), ab.length === 1 ? boton('max', c, svg('rest'), 'Volver ' + n + ' a su tamaño') : boton('max', c, svg('max'), 'Maximizar ' + n)); return d;
    }));
  }
  function poner(cs) {
    const f = document.activeElement?.closest('main>section'); if (f && cs.includes(f.id)) document.activeElement.blur();
    if (T.herr() === 'facil') T.herramienta('texto'); T.soltar(); ver(); T.columnas(cs); volver(); pintar();
    requestAnimationFrame(() => requestAnimationFrame(volver));   // cuando ya se acomodaron los paneles
  }
  function hacer(h, c) {
    const cs = cerradas(), sola = abiertas().join() === c;
    if (h === 'max') { if (sola) poner(antes.includes(c) || antes.length > 1 ? [] : antes); else { antes = cs; poner(IDS.filter(x => x !== c)); } }
    else if (h === 'min') poner(sola ? [c] : [...cs, c]);   // si era la única abierta, vuelven las otras dos
    else if (cs.includes(c)) poner(cs.filter(x => x !== c));
  }
  document.addEventListener('mousedown', e => { if (e.target.closest('[data-hace]')) e.preventDefault(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-hace]'); if (b) hacer(b.dataset.hace, b.dataset.col); });
  pintar();
  return { abrir: c => hacer('abre', c), olvidar: () => lugar.clear() };
}
