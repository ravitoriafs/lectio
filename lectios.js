// El menú de las lectios (las suyas, las del calendario y las de los años A, B y C) y la hoja para crear una propia con las citas que quiera.
const Lectios = c => {
  const { $, el, store, guardar, avisar, fechaDe } = c, h = t => String(t).replace(/[&<>"]/g, x => `&#${x.charCodeAt(0)};`), hoy = Base.hoy, hechas = new Map();
  // ----- encontrar una lectio por su id, esté o no armada todavía -----
  const propia = (id, d) => { const ya = hechas.get(id); if (ya?.d === d) return ya; const e = { id, d, titulo: d.titulo || 'Mi lectio', dia: 'Mi lectio', sub: '', tiempo: '', cuando: d.cuando || '', citas: d.citas, heb: d.heb, propia: true }; hechas.set(id, e); return e; };
  const mias = () => [...store].filter(([id, d]) => id.startsWith('lectio-') && d.citas).map(([id, d]) => propia(id, d)).sort((a, b) => a.cuando < b.cuando ? 1 : a.cuando > b.cuando ? -1 : a.id < b.id ? 1 : -1);
  const delCiclo = e => e.mano ? LECTIOS.find(l => l.id === e.mano) : e;
  const buscar = id => LECTIOS.find(l => l.id === id) || Base.ciclo.find(e => e.id === id) || (store.get(id)?.citas ? propia(id, store.get(id)) : null);
  const todas = () => [...LECTIOS, ...Base.ciclo.filter(e => !e.mano), ...mias()];
  const escritas = () => { const s = new Set(); for (const [id, d] of store) { const t = [id, d.b, d.lectio].filter(Boolean).join(' '); for (const e of Base.ciclo) if (!s.has(e.id) && !e.mano && new RegExp(`(^|[ -])${e.id}(_| |-[idc]( |$)|$)`).test(t)) s.add(e.id); } return s; };
  const tiene = (e, k) => e.lecturas ? e.lecturas.some(x => x.v?.some(v => v[0] === k)) : Base.lista() && Base.claves(e).has(k);   // sin los nombres de los libros todavía no se sabe
  // Por fecha: cada celebración del calendario con su lectio
  const fechas = () => { const vis = new Set(), xs = []; Base.ciclo.forEach(e => e.fechas.forEach(f => { xs.push([f, e]); if (e.mano) vis.add(e.mano + f); })); LECTIOS.forEach(l => { if (!vis.has(l.id + l.cuando)) xs.push([l.cuando, l]); }); return xs.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); };
  const DOM = /Domingo|Solemnidad|Triduo/, proxima = () => { const H = hoy(), x = fechas().find(([f, e]) => f >= H && DOM.test(e.dia) || f >= H && new Date(f + 'T12:00').getDay() === 0); return x ? delCiclo(x[1]) : LECTIOS.at(-1); };

  // ----- el menú -----
  const corta = f => f.split('-').reverse().join('/'), fila = (e, f, mas) => { const l = delCiclo(e); return B.fila(`data-op="lectio" data-k="${l.id}"`, '', `<i>${f ? corta(f) : ''}</i><b>${h(l.titulo)}${l.sub ? ', ' + h(l.sub) : ''}</b><small>${mas}</small>`, l.id === c.L.id); };
  const citas = e => ['ev', 'l1'].map(p => e.citas?.[p] || delCiclo(e).lecturas?.find(x => x.id === p)?.cita || '').filter(Boolean).join(' · ').replace(/Juan|Marcos|Lucas/g, x => ({ Juan: 'Jn', Marcos: 'Mc', Lucas: 'Lc' })[x]);
  const parte = (t, xs) => xs.length ? `<p>${t}</p>` + xs.join('') : '', atras = (m, t) => B.fila(`data-m="${m}" data-volver`, '', '‹ ' + t), TIEMPOS = ['Adviento', 'Navidad', 'Cuaresma', 'Triduo Pascual', 'Pascua', 'Tiempo Ordinario'], FI = 'Solemnidades y fiestas';
  const ramo = (t, sub, m) => B.fila(`data-m="${m}"`, '', `<b>${t}</b><small>${sub}</small>`);
  function menu(m) {
    const H = hoy(), [, an, ti] = m.split(':'), del = (a, t) => Base.ciclo.filter(e => e.tiempo === t && (!e.anio || e.anio === a || a === 'F')), ahora = Base.anioDe(H);
    const lista = xs => xs.map(e => fila(e, e.fechas.find(f => f >= H) || '', h(citas(e)) + (an === 'F' && e.anio ? ` · Año ${e.anio}` : '')));
    let o;
    if (an && ti) { let xs = del(an, TIEMPOS[ti]); if (ti === '1') { const orden = ['navidad-vigilia', 'navidad-noche', 'navidad-aurora', 'navidad-dia', 'sagrada-familia', 'madre-de-dios', 'navidad-2', 'epifania', 'bautismo'], n = e => orden.indexOf(e.id.replace(/^[abc]-/, '')); xs = xs.sort((a, b) => n(a) - n(b)); } if (ti === '3') { const orden = ['jueves-santo', 'viernes-santo', 'vigilia-pascual', 'pascua-dia'], n = e => orden.indexOf(e.id.replace(/^[abc]-/, '')); xs = xs.sort((a, b) => n(a) - n(b)); }
      o = atras('lectios:' + an, 'Año ' + an) + parte(TIEMPOS[ti] + ', año ' + an, lista(xs)); }
    else if (an === 'F') { const dm = e => { const f = e.fechas[0] || '2000-08-06'; return f.slice(5); }; o = atras('lectios', 'Lectios') + parte(FI, lista(del('F', FI).sort((a, b) => dm(a) < dm(b) ? -1 : dm(a) > dm(b) ? 1 : 0))); }
    else if (an) o = atras('lectios', 'Lectios') + `<p>Año ${an}</p>` + TIEMPOS.map((t, i) => ramo(t, del(an, t).length + ' lectios', `lectios:${an}:${i}`)).join('') + ramo(FI, 'Iguales en los tres años', 'lectios:F');
    else {
      const fs = fechas().filter(([f, e]) => f >= H && (DOM.test(e.dia) || new Date(f + 'T12:00').getDay() === 0)), vistas = escritas(), EV = { A: 'Mateo', B: 'Marcos', C: 'Lucas' };
      const antes = [...LECTIOS.filter(l => l.cuando < H).map(l => [l.cuando, l]), ...Base.ciclo.filter(e => vistas.has(e.id)).map(e => [e.fechas.filter(f => f < H).at(-1) || '', e])].sort((a, b) => a[0] < b[0] ? 1 : -1);
      const info = ([f, e]) => fila(e, f, f === H ? 'Hoy' : h(e.tiempo === FI ? e.dia : 'Tiempo: ' + delCiclo(e).tiempo.replace(/^Tiempo /, '')));
      o = B.fila('data-op="crear"', 'mas', '<b>Crear mi lectio</b>') + parte('Mis lectios', mias().map(e => `<div class="suya">${fila(e, e.cuando, h(Object.values(e.citas).filter(Boolean).join(' · ')))}<button class="op" data-op="editarlectio" data-k="${e.id}" aria-label="Cambiar ${h(e.titulo)}">Cambiar</button></div>`))
        + parte('Próximas', fs.slice(0, 3).map(info)) + `<p>Por año y tiempo litúrgico</p>` + 'ABC'.split('').map(a => ramo('Año ' + a, `Evangelio de ${EV[a]}` + (a === ahora ? ' · este año' : ''), 'lectios:' + a)).join('') + ramo(FI, 'Con la fecha del calendario de Cervus', 'lectios:F') + parte('Lectios anteriores', antes.map(info));
    }
    return `<div class="indice">${o}</div>`;
  }

  // ----- crear o cambiar una lectio propia -----
  const hoja = $('#crear'), EJ = { sal: 'Sal 22, 1-6', ev: 'Jn 15, 1-8', l1: 'Is 55, 1-11', l2: '1 Cor 13, 1-13' }; let cual = null, heb = false, antes = null;
  async function formulario(id) {
    if (!c.listo()) return avisar('Esperá a que carguen tus notas'); B.cerrar(); cual = id || null; const d = id ? store.get(id) : { citas: {} }; heb = !!d.heb; antes = document.activeElement;
    const campo = (k, n, ph, v) => { const i = el('input', { className: 'in', id: 'cr-' + k, value: v || '', placeholder: ph, autocomplete: 'off', spellcheck: false }); i.setAttribute('autocapitalize', k === 'titulo' ? 'sentences' : 'words'); const r = el('small', { id: 'cr-' + k + '-r' }); i.setAttribute('aria-describedby', r.id); return el('div', { className: 'campo' }, el('label', { htmlFor: i.id, textContent: n }), i, r); };
    const cerrar_ = el('button', { type: 'button', className: 'x', textContent: '×', onclick: cerrar }); cerrar_.setAttribute('aria-label', 'Cerrar');
    hoja.replaceChildren(el('form', { onsubmit: guardarla, noValidate: true }, el('div', { className: 'cab' }, el('h2', { textContent: id ? 'Cambiar mi lectio' : 'Crear mi lectio' }), cerrar_), el('p', { textContent: 'Poné solo las citas, y los versículos vienen solos. Podés dejar vacía la que no uses.' }),
      campo('titulo', 'Nombre', 'Por ejemplo: Retiro de enero', d.titulo), ...Base.PARTES.map(([p, n]) => campo(p, n, EJ[p], d.citas[p])),
      el('p', { className: 'mal', id: 'cr-mal' }), el('div', { className: 'pie' }, ...(id ? [el('button', { type: 'button', className: 'link', textContent: 'Borrar esta lectio', onclick: borrar })] : []), el('button', { className: 'pill', textContent: id ? 'Guardar' : 'Crear' }))));
    hoja.hidden = false; $('#cr-' + (id ? 'sal' : 'titulo')).focus(); hoja.querySelectorAll('input').forEach(i => i.addEventListener('input', revisar));
    try { await Base.base(); revisar(); } catch { $('#cr-mal').textContent = 'No pude cargar la Biblia. Revisá la conexión y probá de nuevo.'; }
  }
  function revisar() {
    if (!Base.lista()) return; $('#cr-mal').textContent = '';
    Base.PARTES.forEach(([p]) => { const i = $('#cr-' + p), r = $('#cr-' + p + '-r'), x = Base.leer(i.value, heb || undefined); r.replaceChildren(); r.className = ''; if (!x) return;
      if (x.error) { r.textContent = x.error; if (!x.falta) r.className = 'mal'; return; }
      r.textContent = `${x.cita} · ${x.ver.length === 1 ? '1 versículo' : x.ver.length + ' versículos'}`;
      const n = +i.value.match(/\d+/)?.[0]; if (x.sal && n > 9 && n < 148 && !/\(/.test(i.value)) { const otro = Base.leer(i.value, !heb || undefined); r.append(' ', el('button', { type: 'button', className: 'link', textContent: otro?.cita ? `¿Querías el ${otro.cita.replace(/,.*/, '')}?` : 'Usar la otra numeración', onclick: () => { heb = !heb; revisar(); } })); } });
  }
  const cerrar = () => { hoja.hidden = true; hoja.replaceChildren(); antes?.focus?.({ preventScroll: true }); };
  async function guardarla(e) {
    e.preventDefault(); const mal = $('#cr-mal'), citas = {}; if (!Base.lista()) return; let malo = null, n = 0;
    Base.PARTES.forEach(([p, nom]) => { const t = $('#cr-' + p).value.trim(), x = Base.leer(t, heb || undefined); citas[p] = t; if (x?.ver) n++; else if (x) malo ||= [p, nom, x.error]; });
    if (malo) { mal.textContent = `${malo[1]}: ${malo[2]}.`; return $('#cr-' + malo[0]).focus(); } if (!n) { mal.textContent = 'Poné al menos una cita.'; return $('#cr-sal').focus(); }
    const H = hoy(), id = cual || 'lectio-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), d0 = store.get(id), titulo = $('#cr-titulo').value.trim() || 'Mi lectio del ' + new Date().toLocaleDateString('es', { day: 'numeric', month: 'long' });
    guardar(id, { titulo, citas, cuando: d0?.cuando || H, ...(heb ? { heb: 1 } : {}) }); cerrar(); await c.abrir(buscar(id), true);
  }
  function borrar() {
    const id = cual, d = store.get(id); cerrar(); guardar(id, null); if (c.L.id === id) c.abrir(proxima()); avisar('Lectio borrada', () => { guardar(id, d); c.abrir(buscar(id)); });
  }
  hoja.addEventListener('pointerdown', e => { if (e.target === hoja) cerrar(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !hoja.hidden) cerrar(); });
  return { buscar, todas, tiene, menu, formulario, proxima };
};
