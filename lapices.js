// Opciones del bolígrafo, el resaltador, el borrador y la barra, como en Samsung Notes; y el cuadro para escribir en grande.
const P = (() => {
  const $ = s => document.querySelector(s);
  const RANGO = { pluma: [1, 10], marca: [6, 40], cinta: [12, 60], laser: [2, 14] }, RANGO_P = { pin: [2, 24], cal: [1, 16] };
  // Puntas: clave, nombre y con qué empieza cada una
  const PUNTAS = { pluma: [['', 'Pluma fuente', { c: 'negro', w: 2.5 }], ['cal', 'Pluma de caligrafía', { c: 'azul', w: 5 }], ['bol', 'Bolígrafo', { c: 'rojo', w: 2 }], ['lap', 'Lápiz', { c: '#4a5a8a', w: 2.5 }], ['pin', 'Pincel', { c: '#6b6a1f', w: 9 }]],
    marca: [['ch', 'Punta recta', { c: 'rosa', w: 18, a: .45 }], ['', 'Punta redonda', { c: 'amarillo', w: 16, a: .4 }]] };
  PUNTAS.marca[0][2].c = '#e87a90';
  const LINEAS = [['', 'Línea llena', '<path d="M5 6h50"/>'], ['f', 'Línea que se afina', '<path d="M5 3.500Q30 4 56 6 30 8 5 8.500a2.500 2.500 0 0 1 0-5z" style="fill:currentColor;stroke:none"/>'], ['r', 'Rayas', '<path d="M6 6h17M37 6h17"/>'], ['p', 'Puntos', '<path d="M5 6h51" stroke-dasharray=".01 7.200"/>']];
  const PALETAS = [['negro', 'rojo', 'naranja', 'amarillo', 'verde', 'azul', 'violeta'], ['#d41414', '#ff96fa', '#ffbe32', '#b9c8ff', '#964100', '#87dc5a', '#4a4a4a'], ['#d8504c', '#ffdc5a', '#a5b450', '#e87a90', '#ffb450', '#c8dc78', '#289b87'], ['#7a1f2b', '#a8641e', '#c9a227', '#3f5d3a', '#1f4e6b', '#4b3a73', '#8b7d6b']];
  // Para el resaltador: flúor, pasteles y vivos
  const MARCAS = [['#fff04d', '#ffb84d', '#ff8fa3', '#ff7ae0', '#b98cff', '#6fc3ff', '#7ce68a'], ['#fff3a6', '#ffd9b0', '#ffc4cf', '#f3c4ec', '#d3c6fb', '#bfe0fb', '#c4edc6'], ['#ffcf33', '#ff7a59', '#e85fa8', '#8f9bff', '#3fd0ea', '#5fe3d0', '#c6ea4f']];
  const paletas = marca => marca ? [PALETAS[0], ...MARCAS, ...PALETAS.slice(1)] : PALETAS;
  const G = '#9c9ca1', O = '#6e6e74';
  const DIB = {
    pluma: { '': '<path fill="G" d="M20 4c4 14 10 22 10 32 0 8-4 14-5 18H15c-1-4-5-10-5-18C10 26 16 18 20 4z"/><path stroke="O" stroke-width="1" d="M20 8v24"/><path fill="C" d="M18 30h4v12h-4zM13 57h14q4 8 4 33H9q0-25 4-33z"/>',
      cal: '<path fill="G" d="M16 10h8l7 28-5 18H14L9 38z"/><path stroke="O" stroke-width="1" d="M20 10v20"/><path fill="C" d="M18 28h4v12h-4zM11 58h18v13H11z"/><path fill="O" d="M11 72h18v18H11z"/>',
      bol: '<path fill="C" d="M18 12h4l1.500 8h-7zM10 52h20v14H10z"/><path fill="G" d="M16 21h8l6 30H10z"/><path fill="O" d="M10 67h20v23H10z"/>',
      lap: '<path fill="C" d="M20 10l5 16H15zM10 50h20v40H10z"/><path fill="#e8c79c" d="M15 26h10l5 24q-3-4-5 0-2.500-4-5 0-2.500-4-5 0-2-4-5 0z"/>',
      pin: '<path fill="C" d="M20 8c8 16 9 32 5 46H15c-4-14-3-30 5-46zM11 69h18v21H11z"/><path fill="G" d="M14 55h12l3 13H11z"/>' },
    marca: { ch: '<path fill="C" d="M14 18l12-8v16H14zM9 50h22v40H9z"/><path fill="G" d="M14 27h12l5 22H9z"/>', '': '<path fill="C" d="M16 27v-6a4 5 0 0 1 8 0v6zM9 50h22v18H9z"/><path fill="G" d="M14 28h12l5 21H9z"/><path fill="O" d="M9 69h22v21H9z"/>' }
  };
  const ICO = { favs: 'M4 20l2-6L15 5l4 4M4 20l5-1.500 2-2M17 12.500l1.300 2.600 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4z', fav: 'M12 3.500l2.600 5.300 5.900.9-4.300 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800L3.500 9.700l5.900-.9z', chico: 'M20 4l-6 6M14 5v5h5M4 20l6-6M5 14h5v5', grande: 'M14 10l6-6M15 4h5v5M10 14l-6 6M4 15v5h5', x: 'M6 6l12 12M18 6L6 18', gota: 'M4 20l1-4 8-8 3 3-8 8zM12 6l6 6M14.500 8.500l3-3a2 2 0 0 1 2.500 2.500l-3 3', baja: 'M6 9.500l6 6 6-6', sube: 'M6 14.500l6-6 6 6', der: 'M9.500 6l6 6-6 6', izq: 'M14.500 6l-6 6 6 6', ren: 'M20 5v7a3 3 0 0 1-3 3H5M9 11l-4 4 4 4' };
  const ico = (n, lleno) => `<svg viewBox="0 0 24 24" aria-hidden="true"${lleno ? ' class="lleno"' : ''}><path d="${ICO[n]}"/></svg>`;
  const boton = (op, n, t, k = '', on) => `<button data-op="${op}" data-k="${k}" aria-label="${t}" title="${t}"${on === undefined ? '' : ` aria-pressed="${on}"`}>${ico(n, on)}</button>`;
  let pag = null, lista = false, modo = 'lapiz', tocado = false, A;

  const cual = () => modo === 'estilo' ? (T.elegidosDe().some(s => 'pog'.includes(s.t)) ? 'pluma' : 'marca') : T.lapiz();
  const ahora = () => modo === 'estilo' ? T.elegidosDe().find(s => (s.t === 'h') === (cual() === 'marca')) || T.elegidosDe()[0] || {} : T.pref()[T.lapiz()];
  function poner(x) {
    if (modo === 'estilo') { T.estilar(x, cual() === 'marca' ? 'h' : 'pog', !tocado); tocado = true; }
    else T.cambiar({ [T.lapiz()]: { ...ahora(), ...x } });
  }
  const mini = (l, n, c) => `<svg viewBox="0 0 40 90" aria-hidden="true">${DIB[l][n].replaceAll('"C"', `"${B.valor(c)}"`).replaceAll('"G"', `"${G}"`).replaceAll('"O"', `"${O}"`)}</svg>`;
  const guardadas = () => T.pref().guardadas || {};
  const rango = (l, n) => (l === 'pluma' && RANGO_P[n]) || RANGO[l];
  function desliza(cosa, t, v, mn, mx, paso, c) {
    return `<div class="desl ${cosa}" data-que="${cosa}" style="--v:${(v - mn) / (mx - mn)};${c ? `--k:${B.valor(c)}` : ''}"><button data-op="pmas" data-k="-${cosa}" aria-label="Menos ${t.toLowerCase()}">−</button><span><input type="range" ${cosa === 'w' ? 'id="grosor"' : ''} data-que="${cosa}" aria-label="${t}" min="${mn}" max="${mx}" step="${paso}" value="${v}"><output>${String(v).replace('.', ',')}</output></span><button data-op="pmas" data-k="+${cosa}" aria-label="Más ${t.toLowerCase()}">+</button></div>`;
  }
  const grosor = () => { const l = cual(), a = ahora(), [mn, mx] = rango(l, a.n || ''); return desliza('w', 'Grosor', Math.round(Math.max(mn, Math.min(mx, a.w || mn)) * 2) / 2, mn, mx, .5); };
  function colores() {
    const p = T.pref(), c = ahora().c, rec = p.rec || [], hojas = [rec.length ? rec : PALETAS[0], ...paletas(cual() === 'marca')]; if (pag === null) pag = rec.includes(c) ? 0 : Math.max(0, hojas.findIndex((h, i) => i && h.includes(c)));
    const esta = hojas[pag].includes(c);
    return `<div class="g fcol">${hojas[pag].map(k => `<button data-op="pcol" data-k="${k}" class="dot" style="--k:${B.valor(k)}" aria-label="${B.nombre(k)}" aria-pressed="${k === c}"></button>`).join('')}<button class="gota" data-op="pgota" aria-label="Tomar un color de la hoja" title="Tomar un color de la hoja">${ico('gota')}</button><label class="dotc rueda" title="Elegir otro color"><input type="color" data-op-color="pcol" value="${/^#/.test(c) ? c : '#8b5e3c'}" aria-label="Elegir otro color" style="${esta ? '' : `--k:${B.valor(c)}`}"></label></div>
<div class="pags">${hojas.map((_, i) => `<button data-op="ppag" data-k="${i}" aria-label="${i ? 'Paleta ' + i : 'Colores recientes'}" title="${i ? 'Paleta ' + i : 'Colores recientes'}" aria-pressed="${i === pag}"><i class="${i ? '' : 'rel'}"></i></button>`).join('')}</div>`;
  }
  const igual = (f, l, a) => f.l === l && (f.n || '') === (a.n || '') && f.c === a.c && f.w === a.w && (f.a || 0) === (a.a || 0) && (f.y || '') === (a.y || '');
  function favoritos() {
    const fs = T.pref().favs || [];
    return fs.length ? '<div class="favs">' + fs.map((f, i) => `<span><button data-op="pfavusa" data-k="${i}" aria-label="Usar ${PUNTAS[f.l].find(x => x[0] === (f.n || ''))[1]}, ${B.nombre(f.c)}, grosor ${f.w}">${mini(f.l, f.n || '', f.c)}<small>${String(f.w).replace('.', ',')}</small></button><button data-op="pfavsaca" data-k="${i}" class="fuera" aria-label="Sacar de favoritos">×</button></span>`).join('') + '</div>' : '<p>Todavía no guardaste ninguno. Elegí una punta, un color y un grosor, y tocá la estrella.</p>';
  }
  function html() {
    const p = T.pref(), l = cual(), a = ahora(), n = a.n || '', est = modo === 'estilo', chico = p.chico && !est, ll = (k, t, on) => B.llave(`data-lap="${k}"`, t, on);
    if (!PUNTAS[l]) return '';
    const cab = `<div class="cabp">${est ? '<b>Cambiar estilo</b>' : boton('pfavs', 'favs', 'Mis favoritos', '', lista) + boton('pfav', 'fav', 'Guardar este en favoritos', '', (p.favs || []).some(f => igual(f, l, a)))}<i></i>${est ? '' : boton('pchico', p.chico ? 'grande' : 'chico', p.chico ? 'Ver todas las opciones' : 'Achicar el panel')}${boton('pcerrar', 'x', 'Cerrar')}</div>`;
    if (lista && !est) return cab + favoritos();
    const puntas = '<div class="puntas">' + PUNTAS[l].map(([k, t, d]) => `<button data-op="punta" data-k="${k}" aria-label="${t}" title="${t}" aria-pressed="${k === n}">${mini(l, k, k === n ? a.c : (guardadas()[l + ':' + k] || d).c)}</button>`).join('') + '</div>';
    const lin = l === 'pluma' && (n === 'bol' || n === 'lap') && a.t !== 'o' && (est || !p.estilo) ? '<div class="lineas">' + LINEAS.map(([k, t, d]) => `<button data-op="plinea" data-k="${k}" aria-label="${t}" title="${t}" aria-pressed="${k === (a.y || '')}"><svg viewBox="0 0 60 12" aria-hidden="true">${d}</svg></button>`).join('') + '</div>' : '';
    const trans = l === 'pluma' && n === 'lap' ? desliza('a', 'Intensidad', Math.round((a.a || .5) * 100), 10, 100, 1, a.c) : l === 'marca' ? desliza('a', 'Intensidad', Math.round((a.a || .4) * 100), 10, 100, 1, a.c) : '';
    const llaves = est ? (l === 'pluma' ? ll('contorno', 'Letra con contorno', a.t === 'o') : '')
      : ll('recta', 'Enderezar las líneas', a.recta) + (l === 'marca' ? ll('ajusta', 'Ajustar el grosor al texto', a.ajusta) : ll('o', 'Letra con contorno', p.estilo === 'o') + ll('g', 'Trazo de varios colores', p.estilo === 'g')) + B.llave('data-pref="dedo"', 'Escribir también con el dedo', p.dedo);
    return `<div class="lap">${cab}${chico ? '' : puntas}${grosor()}${trans}${chico ? '' : lin + llaves}${colores()}</div>`;
  }
  const re = () => { if (!B.pop.hidden) B.pop.innerHTML = html(); };
  function abrir(b) { modo = 'lapiz'; lista = false; pag = null; B.abrir(b, html()); }
  function estilo(b) { modo = 'estilo'; lista = false; tocado = false; pag = null; B.cerrar(); B.abrir(b, html()); }
  const reciente = c => T.cambiar({ rec: [c, ...(T.pref().rec || PALETAS[0]).filter(x => x !== c)].slice(0, 7) });
  const conservar = () => { const l = T.lapiz(), a = ahora(); T.cambiar({ guardadas: { ...guardadas(), [l + ':' + (a.n || '')]: { c: a.c, w: a.w, a: a.a, y: a.y } } }); };
  function usarColor(c) { poner({ c }); if (modo !== 'estilo') conservar(); }

  // Todos los colores de una vez, para el bolígrafo o el resaltador
  const todos = (op, on, marca = T.lapiz() === 'marca') => B.rejilla(op, on, [...new Set([...paletas(marca).flat(), ...(marca ? [] : B.LETRAS.map(x => x[0]))])].map(k => [k, B.LETRAS.find(x => x[0] === k)?.[1]]));
  const tamGoma = () => { const d = T.pref().goma; return `<div class="gomaver"><i style="--d:${d}px"></i></div>` + desliza('goma', 'Tamaño del borrador', d, 4, 120, 2); };

  function borrador() {
    const p = T.pref(), ra = (k, t) => `<label class="radio"><input type="radio" name="goma" data-goma="${k}" ${p.borra === k ? 'checked' : ''}><span>${t}</span></label>`;
    return `<div class="lap"><div class="cabp"><b>Borrador</b><i></i>${boton('pcerrar', 'x', 'Cerrar')}</div>${tamGoma()}${ra('trazo', 'Por trazo')}${ra('zona', 'Por área')}${B.llave('data-solo="h"', 'Borrar solo el resaltador', p.solo === 'h')}${B.llave('data-solo="t"', 'Borrar solo la cinta', p.solo === 't')}<hr>${B.fila('data-op="todo"', '', '<b>Borrar toda la escritura a mano</b>')}${B.llave('data-pref="dedo"', 'Borrar también con el dedo', p.dedo)}</div>`;
  }
  // Orden de la barra
  const orden = () => { const o = (T.pref().orden || []).filter(x => B.BARRA.some(b => b[0] === x)); return [...o, ...B.BARRA.map(b => b[0]).filter(x => !o.includes(x))]; };
  const configurar = () => `<p>Herramientas de la barra. Con las flechas las cambiás de lugar.</p>` + orden().map(k => { const [, n, t] = B.BARRA.find(b => b[0] === k); return `<div class="fil ordena">${n ? B.svg(n) : k === 'ci' ? '<i class="cinco"></i>' : '<i class="rayita"></i>'}<label><span>${t}</span><input type="checkbox" data-saca="${k}" ${T.pref().sacadas.includes(k) ? '' : 'checked'}></label>${boton('psube', 'sube', 'Subir ' + t, k)}${boton('pbaja', 'baja', 'Bajar ' + t, k)}</div>`; }).join('') + '<hr>' + B.fila('data-op="pnormal"', '', 'Volver al orden de Samsung Notes') + B.llave('data-pref="dedo"', 'Escribir también con el dedo', T.pref().dedo) + B.llave('data-pref="arriba"', 'Barra de texto arriba', T.pref().arriba);
  const reconf = k => { const y = B.pop.scrollTop; B.pop.innerHTML = configurar(); B.pop.scrollTop = y; if (k) B.pop.querySelector(k)?.focus({ preventScroll: true }); };

  function accion(op, k) {
    const p = T.pref(), l = cual(), a = ahora();
    if (op === 'pcerrar') B.cerrar();
    else if (op === 'pinta') { B.cerrar(); T.accion('ci', k); }
    else if (op === 'punta') {
      if (modo === 'estilo') poner({ n: k });
      else { conservar(); const d = guardadas()[l + ':' + k] || PUNTAS[l].find(x => x[0] === k)[2]; T.cambiar({ [l]: { ...a, a: undefined, y: undefined, ...d, n: k }, estilo: l === 'pluma' && p.estilo === 'o' ? '' : p.estilo }); }
      pag = null; re();
    }
    else if (op === 'pcol') { usarColor(k); reciente(k); if (!paletas(l === 'marca').some(x => x.includes(k))) pag = 0; re(); }
    else if (op === 'plinea') { poner({ y: k || undefined }); if (modo !== 'estilo') conservar(); re(); }
    else if (op === 'ppag') { pag = +k; re(); }
    else if (op === 'pgota') { const v = modo, b = B.abierto(); B.cerrar(); A.avisar('Tocá en la hoja el trazo o la letra que tiene el color que querés'); T.gotero(c => { if (!c) return A.avisar('Ahí no encontré ningún color'); modo = v; usarColor(c); reciente(c); pag = 0; if (b) B.abrir(b, html()); }); }
    else if (op === 'pmas') { const que = k.slice(1), i = B.pop.querySelector(`input[data-que=${que}]`); i.value = +i.value + (k[0] === '-' ? -1 : 1) * (que === 'w' ? .5 : que === 'goma' ? 4 : 5); mover(i); }
    else if (op === 'pfavs') { lista = !lista; re(); }
    else if (op === 'pfav') { const fs = p.favs || [], ya = fs.find(f => igual(f, l, a)); if (!ya && fs.length >= 12) return A.avisar('Ya tenés 12 favoritos: sacá alguno primero'), true; T.cambiar({ favs: ya ? fs.filter(f => f !== ya) : [...fs, { l, n: a.n || '', c: a.c, w: a.w, a: a.a, y: a.y }] }); re(); }
    else if (op === 'pfavusa') { const { l: q, ...f } = p.favs[k]; B.cerrar(); if (T.herr() !== q) T.herramienta(q); conservar(); T.cambiar({ [q]: { ...T.pref()[q], a: undefined, y: undefined, ...f }, estilo: '' }); }
    else if (op === 'pfavsaca') { T.cambiar({ favs: p.favs.filter((_, i) => i !== +k) }); re(); }
    else if (op === 'pchico') { T.cambiar({ chico: !p.chico }); re(); }
    else if (op === 'psube' || op === 'pbaja') { const o = orden(), i = o.indexOf(k), j = i + (op === 'psube' ? -1 : 1); if (j >= 0 && j < o.length) { [o[i], o[j]] = [o[j], o[i]]; T.cambiar({ orden: o }); reconf(`[data-op=${op}][data-k=${k}]`); } }
    else if (op === 'pnormal') { T.cambiar({ orden: [], sacadas: [] }); reconf(); }
    else if (op === 'zona') moverZona(k);
    else return false;
    return true;
  }
  function mover(i) {                      // grosor e intensidad
    const v = +i.value, d = i.closest('.desl'); d.style.setProperty('--v', (v - i.min) / (i.max - i.min)); d.querySelector('output').textContent = String(v).replace('.', ',');
    if (i.dataset.que === 'goma') { B.pop.querySelector('.gomaver i').style.setProperty('--d', v + 'px'); return T.cambiar({ goma: v }); }
    poner(i.dataset.que === 'a' ? { a: v / 100 } : { w: v }); if (modo !== 'estilo' && PUNTAS[T.lapiz()]) conservar();
  }
  function cambio(e) {
    const d = e.target.dataset, on = e.target.checked;
    if (d.goma) T.cambiar({ borra: d.goma });
    else if (d.solo) { T.cambiar({ solo: on ? d.solo : '' }); B.pop.querySelectorAll('[data-solo]').forEach(x => { x.checked = x.dataset.solo === T.pref().solo; }); }
    else if (d.lap === 'contorno') poner({ t: on ? 'o' : 'p' });
    else if (d.lap === 'o' || d.lap === 'g') { T.cambiar({ estilo: on ? d.lap : '' }); re(); }
    else if (d.lap) poner({ [d.lap]: on });
    else return false;
    return true;
  }

  // ----- campo de escritura fácil: se escribe grande abajo y queda chico en la hoja -----
  const NS = 'http://www.w3.org/2000/svg', ALTO = 44; let zona = null, g = null;
  const caja = () => $('#facil .lienzo'), hojaDe = k => document.querySelector(`.pag[data-ink="${CSS.escape(k)}"]`);
  function verZona(correr) {
    document.querySelectorAll('.marco').forEach(m => m.remove()); if (T.herr() !== 'facil' || !zona) return;
    const b = hojaDe(zona.k), sv = caja(), r = sv.getBoundingClientRect(); if (!b || !r.width) return;
    const an = T.anchoDe(b); zona.w = Math.min(an, ALTO * r.width / r.height); zona.x = Math.max(0, Math.min(an - zona.w, zona.x)); zona.y = Math.max(0, zona.y);
    sv.setAttribute('viewBox', `${zona.x} ${zona.y} ${zona.w} ${ALTO}`);
    const m = document.createElementNS(NS, 'rect'); m.setAttribute('class', 'marco'); [['x', zona.x], ['y', zona.y], ['width', zona.w], ['height', ALTO], ['rx', 4]].forEach(([a, v]) => m.setAttribute(a, v)); b.querySelector(':scope>.ink').append(m);
    sv.querySelector('.reng').setAttribute('d', `M${zona.x} ${zona.y + 31}h${zona.w}`);
    const ya = b.querySelector(':scope>.ink>g').cloneNode(true); ya.querySelectorAll('[data-i]').forEach(x => x.removeAttribute('data-i')); sv.querySelector('.ya').replaceChildren(...ya.childNodes);
    if (correr) m.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function ponerZona(b, x, y) { zona = { k: b.dataset.ink, x, y, w: Math.min(T.anchoDe(b), zona?.w || 240) }; if (y + ALTO + 100 > parseFloat(b.style.minHeight)) b.style.minHeight = y + ALTO + 500 + 'px'; verZona(true); }
  function moverZona(k) {
    if (!zona) return; const b = hojaDe(zona.k); if (!b) return;
    ponerZona(b, k === 'der' ? zona.x + zona.w / 2 : k === 'izq' ? zona.x - zona.w / 2 : k === 'ren' ? 0 : zona.x, k === 'ren' || k === 'baja' ? zona.y + 26 : k === 'sube' ? zona.y - 26 : zona.y);
  }
  function mostrar() {
    const si = T.herr() === 'facil'; if (!$('#facil') || $('#facil').hidden === !si) return;
    $('#facil').hidden = !si; if (!si) return verZona();
    const b = zona && hojaDe(zona.k)?.getBoundingClientRect().width ? hojaDe(zona.k) : ['pd', 'pi', 'pc'].map(x => $(`.pag[data-bloque=${x}]`)).find(x => x.getBoundingClientRect().width);
    if (!b) { zona = null; return A.avisar('Abrí una de tus hojas de los costados para escribir'); }
    if (zona && zona.k === b.dataset.ink) return verZona(true);
    const s = document.createRange(), r = b.getBoundingClientRect(); s.selectNodeContents(b.querySelector('.ed')); const f = s.getBoundingClientRect(), k = b.dataset.ink;
    ponerZona(b, 0, Math.max(f.height ? (f.bottom - r.top) / T.escala(b) : 0, O_.fondo(k) || 0, ...T.de(k).map(x => T.caja([x]).y2), 0) + 8);
  }
  let O_ = { fondo: () => 0 };
  function iniciar(a, objetos) {
    A = a; O_ = objetos; const f = $('#facil');
    f.innerHTML = `<div class="cabp"><b>Escribí acá en grande</b><i></i>${boton('zona', 'izq', 'Correr a la izquierda', 'izq')}${boton('zona', 'der', 'Correr a la derecha', 'der')}${boton('zona', 'sube', 'Renglón de arriba', 'sube')}${boton('zona', 'ren', 'Renglón siguiente', 'ren')}<button data-h="pluma" aria-label="Cerrar" title="Cerrar">${ico('x')}</button></div><svg class="lienzo"><path class="reng"/><g class="ya ink2"/><g class="va ink2"/></svg>`;
    const sv = caja(), pt = e => { const r = sv.getBoundingClientRect(); return [zona.x + (e.clientX - r.left) / r.width * zona.w, zona.y + (e.clientY - r.top) / r.height * ALTO, e.pointerType === 'pen' && e.pressure ? e.pressure : .5]; };
    sv.addEventListener('pointerdown', e => {
      if (!zona || g || !A.listo() || !hojaDe(zona.k)) return; e.preventDefault(); sv.setPointerCapture(e.pointerId);
      g = { id: e.pointerId, s: T.nuevoTrazo('pluma'), ps: [pt(e)], el: document.createElementNS(NS, 'path') }; sv.querySelector('.va').append(g.el); T.trazar(g.el, g.s, g.ps);
    });
    sv.addEventListener('pointermove', e => { if (!g || g.id !== e.pointerId) return; const xs = e.getCoalescedEvents?.() || []; (xs.length ? xs : [e]).forEach(x => { const p = pt(x), z = g.ps.at(-1); if (Math.hypot(p[0] - z[0], p[1] - z[1]) > .15) g.ps.push(p); }); T.trazar(g.el, g.s, T.pulir(g.ps, g.s)); });
    const fin = e => { if (!g || g.id !== e.pointerId) return; const { s, ps, el } = g, k = zona.k; g = null; el.remove(); A.recordar([['ink:' + k, T.de(k)]]); T.poner(k, [...T.de(k), { ...s, p: T.escribir(T.pulir(ps, s), s.e) }]); };
    sv.addEventListener('pointerup', fin); sv.addEventListener('pointercancel', fin); sv.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    $('main').addEventListener('click', e => { if (T.herr() !== 'facil') return; const b = e.target.closest('.pag'); if (!b) return; const r = b.getBoundingClientRect(), z = T.escala(b); ponerZona(b, (e.clientX - r.left) / z - zonaMitad(), (e.clientY - r.top) / z - ALTO / 2); });
    new ResizeObserver(() => verZona()).observe(sv);
  }
  const zonaMitad = () => (zona?.w || 240) / 2;
  return { RANGO, todos, tamGoma, abrir, estilo, borrador, configurar, orden, accion, mover, cambio, grosor, mostrar, iniciar, reciente, alPintar: k => { if (zona?.k === k) verZona(); }, vaciar: () => { zona = null; verZona(); } };
})();
