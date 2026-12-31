// Lo que se inserta en las hojas: cuadros de texto, notas adhesivas, tablas, imágenes, dibujos y grabaciones.
// Cada uno es un documento obj-… con el bloque al que está pegado y su lugar en las coordenadas de ese bloque.
const Objetos = c => {
  const { $, el, store, guardar, recordar, avisar, L, T } = c, nodos = new Map(), id_ = () => 'obj-' + T.nuevoId(), clave = b => b.dataset.ink;
  let ult = null, graba = null; const sucios = new Map();
  const usa = async n => { try { return await window.claude?.use?.(n) || null; } catch { return null; } };
  const de = k => [...store].filter(([id, d]) => id.startsWith('obj-') && d.b === k).map(([id, d]) => ({ id, ...d }));
  const alto = d => { const n = nodos.get(d.id); return n?.isConnected && n.offsetHeight || d.h || 60; }, pie = d => d.y + alto(d);
  const fondo = k => Math.max(0, ...de(k).map(pie));
  const ultimo = b => { const p = b.closest('.pag') || b.closest('#izq,#der')?.querySelector('.pag'); if (p) ult = p; };
  document.addEventListener('focusin', e => { const p = e.target.closest('.pag'); if (p) ult = p; });
  const poner = (id, x) => guardar(id, { ...store.get(id), ...x });

  // ----- dibujo de cada cosa -----
  function contenido(d, n) {
    if (d.t === 'caja' || d.t === 'nota') { const t = el('div', { className: 'txt' }); t.dataset.edita = 1; t.setAttribute('role', 'textbox'); t.setAttribute('aria-label', d.t === 'nota' ? 'Nota adhesiva' : 'Cuadro de texto'); c.ver(t, d.runs || []); t.style.textAlign = d.al || ''; t.contentEditable = c.listo() && T.herr() === 'texto'; c.zona(t, d.id); if (d.l) t.addEventListener('blur', () => setTimeout(() => soltarLibre(d.id), 90)); return [t]; }
    if (d.t === 'img' && /^[\w-]+$/.test(d.a)) { const i = el('img', { src: '/_blob/' + d.a, alt: d.n || 'Imagen', draggable: false }); if (d.r) i.style.aspectRatio = d.r; i.onload = () => { const b = n.closest('.pag'); if (b) T.crecer(b, d.b); }; return [i]; }
    if (d.t === 'dibujo') { const m = el('div', { className: 'mano' }); m.dataset.alto = 220; T.bloque(m, d.id); return [m]; }
    if (d.t === 'audio') return [sonido(d)];
    if (d.t === 'tabla') {
      const t = el('table'); celdas(d).forEach((f, i) => t.append(el('tr', {}, ...f.map((x, j) => {
        const q = el('td', { textContent: x }); q.dataset.edita = 1; q.contentEditable = c.listo() && T.herr() === 'texto'; let antes;
        const baja = () => { clearTimeout(sucios.get(d.id)?.r); sucios.delete(d.id); const y = store.get(d.id); if (!y) return; const g = celdas(y); if (!g[i] || g[i][j] === undefined) return; const v = q.innerText.replace(/\n$/, ''); if (g[i][j] === v) return; if (antes) { recordar([['doc:' + d.id, antes]]); antes = null; } g[i][j] = v; poner(d.id, { f: JSON.stringify(g) }); };
        q.onfocus = () => { antes = store.get(d.id); }; q.onblur = baja; q.oninput = () => { clearTimeout(sucios.get(d.id)?.r); sucios.set(d.id, { baja, r: setTimeout(baja, 700) }); };
        q.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }); return q; }))));
      return [t];
    }
    return [];
  }
  const celdas = d => { try { const f = JSON.parse(d.f); return Array.isArray(f) ? f.map(r => r.map(String)) : [['']]; } catch { return [['']]; } };
  function nodo(d) {
    let n = nodos.get(d.id); if (n) return n;
    n = el('div', { className: 'obj ' + (['caja', 'nota', 'img', 'dibujo', 'audio', 'tabla'].includes(d.t) ? d.t : '') + (d.l ? ' libre' : '') }); n.dataset.id = d.id; nodos.set(d.id, n);
    const bot = (t, a, f) => { const b = el('button', { textContent: t, onclick: f }); b.setAttribute('aria-label', a); b.title = a; return b; };
    const asa = el('span', { className: 'asa', textContent: '✥', title: 'Mover' }), man = el('div', { className: 'man' }, asa);
    if (d.t === 'img') man.append(bot('⤢', 'Ver grande', () => ver(d)));
    if (d.t === 'tabla') man.append(...[['+ fila', g => g.push(g[0].map(() => ''))], ['− fila', g => g.length > 1 && g.pop()], ['+ col.', g => g.forEach(r => r.push(''))], ['− col.', g => g[0].length > 1 && g.forEach(r => r.pop())]].map(([t, f]) => bot(t, t, () => { sucios.get(d.id)?.baja(); const x = store.get(d.id), g = celdas(x); recordar([['doc:' + d.id, x]]); f(g); poner(d.id, { f: JSON.stringify(g) }); otra(d.id); })));
    man.append(bot('⇄', 'Pasar a otra columna', e => c.ofrecer(e.currentTarget, n.closest('main>section').id, col => { if (c.relojes[d.id]) c.guardarEd(d.id); T.pasarCosa(d.id, col); })));
    man.append(bot('×', 'Borrar', () => borrar(d.id)));
    const esq = el('div', { className: 'esq' }); n.append(...contenido(d, n), man, esq);
    n.addEventListener('click', e => { e.stopPropagation(); if (!T.herr().match(/texto|leer/)) return; if (T.herr() === 'texto') marcar(n); else if (d.t === 'img') ver(d); });
    if (d.t === 'img') n.addEventListener('dblclick', () => ver(d));
    arrastra(asa, n, false); arrastra(esq, n, true); return n;
  }
  const marcar = n => { document.querySelectorAll('.obj.on').forEach(x => x.classList.toggle('on', x === n)); n?.classList.add('on'); };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.obj,.ui')) marcar(null); });
  function otra(id) { const n = nodos.get(id), b = n?.closest('[data-ink]'); nodos.delete(id); n?.remove(); const d = store.get(id); if (d) { pintar(d.b); marcar(nodos.get(id)); } else if (b) pintar(clave(b), b); }
  function pintar(k, b = document.querySelector(`[data-ink="${CSS.escape(k)}"]`)) {
    icono(); if (/_pi$/.test(k)) c.cambio?.(); if (!b || b.classList.contains('mano')) return; const ds = de(k).filter(d => !d.sg || !c.oculto?.(d.sg)); let caja = b.querySelector(':scope>.objs'); if (!ds.length) { caja?.remove(); return; }
    if (!caja) { caja = el('div', { className: 'objs' }); b.append(caja); }
    const quedan = ds.map(d => { const n = nodo(d); n.style.cssText = `left:${+d.x}px;top:${+d.y}px;${d.l === 1 ? `width:max-content;max-width:${+d.m}px` : `width:${+d.w}px`}`; n.classList.toggle('bajo', d.y < 40); return n; });
    [...caja.children].forEach(n => { if (!quedan.includes(n)) n.remove(); }); quedan.forEach(n => { if (n.parentNode !== caja) caja.append(n); });
    if (b.classList.contains('pag')) T.crecer(b, k); if (ds.some(d => d.t === 'dibujo')) T.medir();
  }
  function arrastra(asa, n, tam) {
    let g = null;
    asa.addEventListener('pointerdown', e => { if (!c.listo()) return; e.preventDefault(); e.stopPropagation(); const d = store.get(n.dataset.id), b = n.closest('[data-ink]'); g = { x: e.clientX, y: e.clientY, d, b, z: T.escala(b), va: tam ? null : T.llevarCosa(d.id || n.dataset.id, b, e.clientX, e.clientY) }; asa.setPointerCapture(e.pointerId); });
    asa.addEventListener('pointermove', e => { if (!g) return; const dx = (e.clientX - g.x) / g.z, dy = (e.clientY - g.y) / g.z; g.fue = true; if (tam) { n.style.maxWidth = 'none'; n.style.width = Math.max(50, g.d.w + dx) + 'px'; if (g.d.t === 'dibujo') T.medir(); } else { if (!g.lleva && c.relojes[n.dataset.id]) c.guardarEd(n.dataset.id); g.lleva = true; g.va.mueve(e.clientX, e.clientY); } });
    const fin = e => {
      const q = g; g = null; if (!q?.fue) return; if (!tam) { q.va.deja(); return marcar(nodos.get(n.dataset.id)); } if (c.relojes[n.dataset.id]) c.guardarEd(n.dataset.id);
      recordar([['doc:' + n.dataset.id, store.get(n.dataset.id)]]); const r = n.getBoundingClientRect(), b = q.b;
      const br = b.getBoundingClientRect(), z = T.escala(b), y = Math.max(0, (r.top - br.top) / z), w = r.width / z;
      poner(n.dataset.id, { b: clave(b), sg: '', x: Math.max(0, Math.min((r.left - br.left) / z, br.width / z - 40)), y, w: Math.min(w, br.width / z), ...(q.d.l ? { l: 2 } : {}) }); pintar(clave(b), b);
    };
    asa.addEventListener('pointerup', fin); asa.addEventListener('pointercancel', fin);
  }
  // ----- lo que se elige, se mueve y se agranda con el lazo -----
  const nodo_ = id => { const n = nodos.get(id); return n?.isConnected && n.getBoundingClientRect().width ? n : null; }, visibles = () => [...nodos].filter(([id]) => nodo_(id));
  const dentro = f => visibles().filter(([, n]) => { const r = n.getBoundingClientRect(); let v = 0; for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) if (f(r.left + r.width * i / 4, r.top + r.height * j / 4)) v++; return v > 4; }).map(([id]) => id);
  const en = (x, y) => visibles().findLast(([, n]) => { const r = n.getBoundingClientRect(), s = n.closest('main>section').getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && x >= s.left && x <= s.right; })?.[0];
  const delGrupo = gs => visibles().map(([id]) => id).filter(id => gs.has(store.get(id)?.gr));
  function mudar(id, b, x, y, e, borde) {  // a otro bloque, con lugar y ancho en las medidas de ese bloque
    const d = store.get(id), n = nodos.get(id), antes = n?.closest('[data-ink]'), k = clave(b); if (!d) return; if (k !== d.b) c.fijar(k); const w = Math.max(24, d.w * e);
    poner(id, { b: k, sg: '', x: Math.max(0, x), y: Math.max(0, y), w, ...(d.l === 1 ? { m: Math.max(40, w, Math.min((d.m || w) * e, borde - x)) } : {}) }); pintar(k, b); if (antes && antes !== b) pintar(clave(antes), antes); if (d.t === 'dibujo') T.medir();
  }
  function correr(id, dx, dy) { const d = store.get(id), b = nodos.get(id)?.closest('[data-ink]'); if (!d || !b) return; const z = T.escala(b); poner(id, { sg: '', x: Math.max(0, d.x + dx / z), y: Math.max(0, d.y + dy / z) }); pintar(clave(b), b); }
  function agrandar(id, l, t, f) {         // una imagen crece entera; un texto, con su letra
    const d = store.get(id), n = nodos.get(id), b = n?.closest('[data-ink]'); if (!d || !b) return; const z = T.escala(b), q = b.getBoundingClientRect(), x = { sg: '', x: Math.max(0, (l - q.left) / z), y: Math.max(0, (t - q.top) / z), w: Math.max(24, d.w * f), ...(d.m ? { m: Math.max(24, d.m * f) } : {}) };
    if (d.runs && f !== 1) x.runs = d.runs.map(r => { const { z: g, ...s } = r; return { ...s, p: Math.round(Math.max(6, Math.min(96, (r.p || 17 * ({ 1: .82, 3: 1.25, 4: 1.55 }[g] || 1)) * f)) * 10) / 10 }; });
    poner(id, x); if (x.runs) c.ver($('.txt', n), x.runs); pintar(clave(b), b); if (d.t === 'dibujo') T.medir();
  }
  function ponerTexto(runs, col, alto) {   // un texto que llega de otra columna, a la misma altura
    const m = $('main').getBoundingClientRect(), y = Math.max(m.top + 12, Math.min(m.bottom - 80, alto ?? m.top + 120)), b = col === 'centro' ? T.cercano(y) : $(`#${col} .pag`), z = T.escala(b), q = b.getBoundingClientRect(), [a, h] = T.papel(b), k = clave(b), id = id_(), w = Math.min(h - a - 16, 40 + 9 * Math.max(...runs.map(r => r.t).join('').split('\n').map(t => t.length)));
    c.fijar(k); guardar(id, { t: 'caja', l: 2, b: k, x: Math.max(0, a + 8), y: Math.max(0, (y - q.top) / z), w, runs, texto: runs.map(r => r.t).join(''), lectio: L.id }); pintar(k, b); senalar(id); return id;
  }
  const senalar = id => { if (T.herr() !== 'texto') return; marcar(nodos.get(id)); nodos.get(id)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const basura = f => { let x = []; try { x = JSON.parse(localStorage.getItem('lectio:pref-borrados') || '[]'); } catch {} f && localStorage.setItem('lectio:pref-borrados', JSON.stringify(f(x))); return x; };
  function borrar(id) { if (c.relojes[id]) c.guardarEd(id); const d = store.get(id); if (!d) return; recordar([['doc:' + id, d]]); sacar(id); avisar('Borrado. Podés deshacerlo con la flecha.'); }
  function sacar(id) {
    const d = store.get(id); if (!d) return; if (graba?.id === id) parar(); guardar(id, null); const b = nodos.get(id)?.closest('[data-ink]'); nodos.get(id)?.remove(); nodos.delete(id); if (b) pintar(clave(b), b);
    if (d.a || d.t === 'audio') try { basura(x => [...x, { id, a: d.a || '', n: d.n || 0, t: d.t }]); } catch {}
  }
  // Las fotos y los sonidos borrados se eliminan de verdad recién al volver a abrir la página, por si deshace.
  async function limpiar() {
    const xs = basura(); if (!xs.length || !c.col()) return; basura(() => []); const as = await usa('assets');
    for (const x of xs) { if (store.has(x.id)) continue; try { if (x.t === 'audio') for (let i = 0; i < x.n; i++) await c.col().doc(x.id + '-' + i).delete(); else if (x.a && ![...store.values()].some(d => d.a === x.a)) await as?.delete(x.a); } catch {} }
  }
  function ver(d) { const g = $('#grande'); $('img', g).src = '/_blob/' + d.a; g.hidden = false; }
  $('#grande').onclick = () => { $('#grande').hidden = true; };

  // ----- lugar libre en la hoja que está usando -----
  function lugar(h, w = 220) {
    const b = ult?.isConnected ? ult : $('.pag[data-bloque=pd]'), s = b.closest('section'); if (!s.clientHeight) $(`#tabs [data-t=${s.id}]`).click();
    const z = T.escala(b), r = b.getBoundingClientRect(), k = clave(b), ini = Math.max(8, (Math.max($('main').getBoundingClientRect().top, s.getBoundingClientRect().top) + (s.id === 'izq' && innerWidth >= 700 ? 0 : s.querySelector('.panel')?.offsetHeight || 0) - r.top) / z + 44);
    const oc = [...de(k).map(d => [d.y, pie(d)]), ...T.de(k).map(t => { const q = T.caja([t]); return [q.y, q.y2]; })], ran = document.createRange(), w_ = document.createTreeWalker($('.ed', b), 4);
    while (w_.nextNode()) { const m = w_.currentNode; for (const x of m.data.matchAll(/[^\n]+/g)) { ran.setStart(m, x.index); ran.setEnd(m, x.index + x[0].length); const q = ran.getBoundingClientRect(); oc.push([(q.top - r.top) / z, (q.bottom - r.top) / z]); } }
    let y = ini; oc.sort((p, q) => p[0] - q[0]).forEach(([p, q]) => { if (p < y + h + 12 && q > y - 6) y = q + 12; });
    c.fijar(k); return { b: k, x: Math.max(0, (T.renglon(b) - w) / 2), y: Math.round(y), w, lectio: L.id };
  }
  // ----- texto suelto: nace donde ella toca y se borra solo si queda vacío -----
  const nuevas = new Set(); let pinta = {};
  const nueva = id => nuevas.delete(id);
  const estiloDe = id => { const { t, o, u, s, h, ...st } = c.foto(id).at(-1) || {}; if (t) pinta = st; };
  function libre(b, x, y) {
    const ya = document.activeElement?.closest('.obj.libre'); if (ya) estiloDe(ya.dataset.id);   // sigue con la misma letra, tamaño y color
    const k = clave(b), an = T.anchoDe(b), p = pinta.p || 17, r = p > 20 ? p * 1.35 : 26; c.fijar(k);
    const id = id_(), X = Math.round(Math.max(0, Math.min(x - 7, an - 70))); nuevas.add(id);
    store.set(id, { t: 'caja', l: 1, b: k, x: X, y: Math.max(0, Math.round(y - 4 - r / 2)), w: 30, m: Math.round((X < T.renglon(b) - 70 ? T.renglon(b) : an) - X), runs: [], texto: '', lectio: L.id }); pintar(k, b);
    const t = $('.txt', nodos.get(id)); marcar(null); if (Object.keys(pinta).length) c.ver(t, [{ ...pinta, t: '\u200b' }]); t.focus({ preventScroll: true }); getSelection().selectAllChildren(t); getSelection().collapseToEnd();
  }
  function soltarLibre(id) {
    const n = nodos.get(id), d = store.get(id), f = document.activeElement; if (!n || !d || n.contains(f) || f?.closest('.ui')) return;
    if (c.relojes[id]) c.guardarEd(id); const rs = c.foto(id), b = n.closest('[data-ink]');
    if (!rs.some(r => r.t.trim())) { if (nuevas.delete(id)) store.delete(id); else { recordar([['doc:' + id, d]]); guardar(id, null); } n.remove(); nodos.delete(id); if (b) pintar(clave(b), b); return; }
    estiloDe(id); if (!b || d.l !== 1) return;
    const w = Math.ceil(n.getBoundingClientRect().width / T.escala(b)); if (w && Math.abs(w - d.w) > 1) guardar(id, { ...store.get(id), w });
  }
  function crear(x, sinHistoria) {
    const id = id_(); if (!sinHistoria) recordar([['doc:' + id, null]]); guardar(id, x); pintar(x.b); const n = nodos.get(id); marcar(n); n?.scrollIntoView({ block: 'nearest' }); return id;
  }
  const escribirEn = id => { if (T.herr() !== 'texto') T.herramienta('texto'); marcar(nodos.get(id)); $('[contenteditable]', nodos.get(id))?.focus({ preventScroll: true }); };
  const elegir = (accept, extra = {}) => new Promise(ok => { const i = el('input', { type: 'file', accept, ...extra }); if (extra.capture) i.setAttribute('capture', extra.capture); i.style.display = 'none'; document.body.append(i); i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; i.click(); });

  // ----- imágenes, documentos escaneados y PDF -----
  const aJpg = cv => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(Error('vacía')), 'image/jpeg', .86));
  function limpiarHoja(cv) {               // quita sombras y deja el papel blanco
    const g = cv.getContext('2d', { willReadFrequently: true }), W = cv.width, H = cv.height, s = document.createElement('canvas'); s.width = Math.max(1, W >> 5); s.height = Math.max(1, H >> 5); const sg = s.getContext('2d', { willReadFrequently: true });
    sg.drawImage(cv, 0, 0, s.width, s.height); const f = sg.getImageData(0, 0, s.width, s.height), F = new Float32Array(s.width * s.height);
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { let m = 1; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const i = (Math.min(s.height - 1, Math.max(0, y + v)) * s.width + Math.min(s.width - 1, Math.max(0, x + u))) * 4; m = Math.max(m, (f.data[i] + f.data[i + 1] + f.data[i + 2]) / 3); } F[y * s.width + x] = m; }
    const d = g.getImageData(0, 0, W, H), D = d.data;
    for (let y = 0; y < H; y++) { const fy = Math.min(s.height - 1, y / H * s.height), y0 = fy | 0, y1 = Math.min(s.height - 1, y0 + 1), v = fy - y0; for (let x = 0; x < W; x++) { const fx = Math.min(s.width - 1, x / W * s.width), x0 = fx | 0, x1 = Math.min(s.width - 1, x0 + 1), u = fx - x0, i = (y * W + x) * 4, p = (F[y0 * s.width + x0] * (1 - u) + F[y0 * s.width + x1] * u) * (1 - v) + (F[y1 * s.width + x0] * (1 - u) + F[y1 * s.width + x1] * u) * v; for (let q = 0; q < 3; q++) D[i + q] = Math.max(0, Math.min(255, (D[i + q] / p - .45) / .47 * 255)); } }
    g.putImageData(d, 0, 0);
  }
  async function lienzo(file) { const m = await createImageBitmap(file, { imageOrientation: 'from-image' }), z = Math.min(1, 1600 / Math.max(m.width, m.height)), cv = el('canvas', { width: Math.round(m.width * z), height: Math.round(m.height * z) }), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(m, 0, 0, cv.width, cv.height); return cv; }
  async function subir(cv, as, n) { const r = await as.upload(await aJpg(cv)); const w = 220; return crear({ t: 'img', a: r.id, n, r: +(cv.width / cv.height).toFixed(4), h: Math.round(w * cv.height / cv.width), ...lugar(w * cv.height / cv.width, w) }); }
  async function imagenes(tipo) {
    const fs = await elegir('image/*', tipo === 'imagen' ? { multiple: true } : { capture: 'environment' }); if (!fs.length) return;
    avisar('Guardando la imagen…'); const as = await usa('assets'); if (!as) return avisar('En esta vista no se pueden guardar imágenes');
    for (const f of fs) { let cv; try { cv = await lienzo(f); } catch { avisar('No pude abrir esa imagen'); continue; } if (tipo === 'escan') limpiarHoja(cv); try { await subir(cv, as, f.name); avisar('Imagen agregada'); } catch { avisar('No se pudo guardar la imagen. Probá de nuevo.'); } }
  }
  async function pdf() {
    const [f] = await elegir('application/pdf'); if (!f) return; avisar('Abriendo el PDF…'); const as = await usa('assets'); if (!as) return avisar('En esta vista no se pueden guardar archivos');
    let doc; try { globalThis.pdfjsWorker ||= await import('./pdf.worker.js'); const P = await import('./pdf.js'); doc = await P.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise; } catch (e) { return avisar(e?.name === 'PasswordException' ? 'Ese PDF tiene contraseña' : 'No pude abrir ese PDF'); }
    const n = Math.min(20, doc.numPages);
    try { for (let i = 1; i <= n; i++) { avisar(`Página ${i} de ${n}…`); const p = await doc.getPage(i), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 1400 / Math.max(v0.width, v0.height) }), cv = el('canvas', { width: Math.round(v.width), height: Math.round(v.height) }); await p.render({ canvas: cv, canvasContext: cv.getContext('2d'), viewport: v, background: '#fff' }).promise; await subir(cv, as, `${f.name}, página ${i}`); } avisar(doc.numPages > n ? 'Agregué las primeras 20 páginas' : 'PDF agregado'); }
    catch { avisar('No se pudo agregar el PDF completo'); }
  }

  // ----- sonido: se guarda aparte, en trozos -----
  const reloj = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, TROZO = 140000;
  const b64 = async bl => { const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const alPedazo = async (id, i, bl) => { for (let v = 0; ; v++) try { return await c.col().doc(id + '-' + i).set({ d: await b64(bl) }); } catch (e) { if (v > 3) throw e; await new Promise(r => setTimeout(r, 1500 * (v + 1))); } };
  function sonido(d) {
    const q = el('div'), b = el('button', { className: 'toca' }), nom = () => { const x = store.get(d.id) || d; return (graba?.id === d.id ? '● Grabando…' : '▶ ' + (x.nom || 'Grabación') + (x.s ? ' · ' + reloj(x.s) : '')); }; b.textContent = nom(); b.dataset.nom = 1; q.nom = () => { b.textContent = nom(); };
    b.onclick = () => { if (graba?.id !== d.id) escuchar(d.id); };
    q.append(b); return q;
  }
  // ----- la franja para escuchar -----
  const voz = $('#voz'), son = new Audio(), VELS = [1, 1.25, 1.5, 2, .75]; let puesto = null, vel = 1, pide = 0, largo = 0, midiendo = false; son.preload = 'auto';
  const deAca = () => [...store].filter(([id, d]) => id.startsWith('obj-') && d.t === 'audio' && d.lectio === L.id && id !== graba?.id).map(([id, d]) => ({ id, ...d })).reverse();
  const franja = si => { voz.hidden = !si; document.body.classList.toggle('voz', si); if (!si) son.pause(); };
  function avance() {
    const t = graba ? (Date.now() - graba.t0) / 1000 : midiendo ? 0 : son.currentTime || 0; $('#vva').textContent = reloj(t); $('#vdura').textContent = graba ? 'Grabando' : reloj(largo); const l = $('#vlinea'); l.max = largo || 1; l.value = graba ? 0 : t; l.style.setProperty('--v', graba || !largo ? 0 : Math.min(1, t / largo)); l.disabled = !!graba || !puesto;
    const an = !son.paused && !graba && !midiendo, b = $('#vtoca'); if (b.dataset.an !== String(an)) { b.dataset.an = an; b.innerHTML = B.svg(an ? 'pausa' : 'toca'); b.setAttribute('aria-label', an ? 'Pausa' : 'Reproducir'); b.title = an ? 'Pausa' : 'Reproducir'; }
    voz.classList.toggle('graba', !!graba); const g = $('#vgraba'); g.setAttribute('aria-label', graba ? 'Detener la grabación' : 'Grabar'); g.title = g.getAttribute('aria-label');
  }
  function vaciarSon() { pide++; son.pause(); if (son.src) URL.revokeObjectURL(son.src); son.removeAttribute('src'); son.load(); puesto = null; largo = 0; midiendo = false; avance(); }
  async function cargar(id) {
    if (puesto === id) return true; vaciarSon(); const yo = pide, x = store.get(id); if (!x) return false; $('#vdura').textContent = '…';
    try { const ps = []; for (let i = 0; i < x.n; i++) { const s = await c.col().doc(id + '-' + i).get(); ps.push(Uint8Array.from(atob(s.data().d), h => h.charCodeAt(0))); } if (yo !== pide) return false;
      son.src = URL.createObjectURL(new Blob(ps, { type: /^(audio|video)\/[\w.+-]+$/.test(x.m) ? x.m : 'audio/webm' })); await new Promise((ok, no) => { son.onloadedmetadata = ok; son.onerror = no; }); if (yo !== pide) return false;
      if (!Number.isFinite(son.duration)) { midiendo = true; await new Promise(ok => { const f = () => { clearTimeout(r); son.onseeked = null; ok(); }, r = setTimeout(f, 2500); son.onseeked = f; son.currentTime = 1e7; }); const fin = son.currentTime; if (yo !== pide) return false; largo = Number.isFinite(son.duration) ? son.duration : fin < 1e6 ? fin : 0; son.currentTime = 0; midiendo = false; } else largo = son.duration;   // lo grabado acá no trae su duración: se busca el final
      largo ||= x.s; son.playbackRate = vel; puesto = id; avance(); return true;
    } catch { if (yo === pide) { vaciarSon(); avisar('No pude cargar ese sonido'); } return false; }
  }
  async function escuchar(id) { if (graba) return avisar('Primero detené la grabación'); franja(true); if (await cargar(id)) { son.currentTime = 0; son.play().catch(() => {}); } }
  async function abrirVoz() { const si = voz.hidden; franja(si); if (si && !graba) { const x = deAca()[0]; if (x && !deAca().some(y => y.id === puesto)) await cargar(x.id); } avance(); }
  ['timeupdate', 'play', 'pause', 'ended', 'seeked'].forEach(t => son.addEventListener(t, avance));
  $('#vlinea').oninput = e => { if (puesto) son.currentTime = +e.target.value; };
  const refrescar = id => nodos.get(id)?.firstChild.nom?.();
  async function grabar() {
    if (graba) return parar(); son.pause(); if (!c.col()) return avisar('En esta vista no se pueden guardar grabaciones');
    c.volcar(); let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return avisar(e.name === 'NotFoundError' ? 'No encuentro un micrófono' : 'No tengo permiso para usar el micrófono. Si recién lo diste, tocá Grabar otra vez.'); }
    const m = ['audio/webm;codecs=opus', 'audio/mp4'].find(x => window.MediaRecorder?.isTypeSupported(x)); if (!m) { st.getTracks().forEach(t => t.stop()); return avisar('Este navegador no puede grabar'); }
    const r = new MediaRecorder(st, { mimeType: m, audioBitsPerSecond: 24000 }), hora = new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
    const g = graba = { r, st, t0: Date.now(), ps: [], n: 0, cola: Promise.resolve(), mal: false }; g.id = 'obj-' + T.nuevoId(); guardar(g.id, { t: 'audio', n: 0, s: 0, h: 60, m: m.split(';')[0], nom: 'Grabación ' + hora, ...lugar(60) }); recordar([['doc:' + g.id, null]]); pintar(store.get(g.id).b);
    const baja = () => { if (!g.ps.length) return; const bl = new Blob(g.ps), i = g.n++; g.ps = []; const s = Math.round((Date.now() - g.t0) / 1000); g.cola = g.cola.then(() => alPedazo(g.id, i, bl)).then(() => { if (store.has(g.id)) poner(g.id, { n: i + 1, s }); }).catch(() => { g.mal = true; }); };
    r.ondataavailable = e => { if (e.data.size) g.ps.push(e.data); if (g.ps.reduce((x, p) => x + p.size, 0) > TROZO) baja(); };
    r.onstop = async () => { baja(); clearInterval(g.i); st.getTracks().forEach(t => t.stop()); graba = null; $('#graba').hidden = true; icono(); avance(); await g.cola; refrescar(g.id); if (store.has(g.id) && !voz.hidden) cargar(g.id); avisar(g.mal ? 'Una parte de la grabación no se pudo guardar' : 'Grabación guardada'); };
    franja(true); vaciarSon(); r.start(1000); const v = () => { avance(); $('#graba span').textContent = 'Detener ' + reloj((Date.now() - g.t0) / 1000); if (Date.now() - g.t0 > 36e5) parar(); }; v(); g.i = setInterval(v, 1000); $('#graba').hidden = false; refrescar(g.id);
  }
  const icono = () => { const hay = deAca().length > 0; $('.der [data-op=voz]').hidden = $('#fvoz').hidden = !hay; if (puesto && !deAca().some(x => x.id === puesto)) vaciarSon(); if (!hay && !graba) franja(false); };   // como en Samsung Notes: arriba solo si hay algo grabado
  const parar = () => { if (graba?.r.state === 'recording') graba.r.stop(); };
  $('#graba').onclick = parar;
  async function archivoAudio() {
    const [f] = await elegir('audio/*'); if (!f) return; if (!c.col()) return avisar('En esta vista no se pueden guardar sonidos'); if (f.size > 8e6) return avisar('Ese archivo es muy grande: hasta 8 MB');
    avisar('Guardando el sonido…'); const id = id_(), n = Math.ceil(f.size / TROZO); try { for (let i = 0; i < n; i++) await alPedazo(id, i, f.slice(i * TROZO, (i + 1) * TROZO)); } catch { return avisar('No se pudo guardar el sonido'); }
    recordar([['doc:' + id, null]]); guardar(id, { t: 'audio', n, s: 0, h: 60, m: f.type, nom: f.name.slice(0, 60), ...lugar(60) }); pintar(store.get(id).b); marcar(nodos.get(id)); avisar('Sonido agregado');
  }
  const cuando = id => { const t = parseInt(id.slice(4, 12), 36), f = new Date(t); return t > 1.7e12 && t < 4e12 ? f.toLocaleDateString('es', { day: 'numeric', month: 'numeric' }) + ', ' + f.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) : ''; };
  const audios = () => { const p = el('p'); return '<div class="grabs"><b>Grabaciones</b>' + deAca().map(d => { p.textContent = d.nom || 'Sonido'; return `<div class="fil${d.id === puesto ? ' on' : ''}"><button data-op="vpone" data-k="${d.id}"><span>${p.innerHTML}</span><small>${[d.s ? reloj(d.s) : '', cuando(d.id)].filter(Boolean).join(' · ')}</small></button><button data-op="iraudio" data-k="${d.id}" aria-label="Ver en la hoja" title="Ver en la hoja">${B.svg('paginas')}</button><button data-op="vborra" data-k="${d.id}" class="x" aria-label="Borrar" title="Borrar">×</button></div>`; }).join('') + '</div>'; };

  // ----- escritura a mano → texto -----
  async function aTexto(k, ss) {
    const s = await usa('sample'); if (!s) return avisar('En esta vista no se puede pasar la letra a texto');
    if ((await s.limits?.())?.images === false) return avisar('En esta vista no se puede leer tu letra');
    avisar('Leyendo tu letra…'); let t;
    try { t = (await s('La imagen muestra una anotación manuscrita, casi siempre en español, a veces con citas bíblicas como «Jn 20, 5». Transcribila tal cual, con sus renglones, sin corregir ni agregar nada. Respondé solamente con la transcripción. Si no hay letras legibles, respondé solamente: ILEGIBLE', { images: [await T.foto(ss)], cache: false })).text.trim(); }
    catch (e) { return avisar(e?.code === 'rate_limited' ? 'Llegaste al límite por ahora. Probá más tarde.' : 'No se pudo pasar a texto. Tu letra quedó como estaba.'); }
    if (!t || /^ILEGIBLE\.?$/.test(t)) return avisar('No pude leer esa letra. Quedó como estaba.');
    const hay = T.de(k).filter(x => ss.some(y => y.i === x.i)); if (!hay.length) return; const b = document.querySelector(`[data-ink="${CSS.escape(k)}"]`), q = T.caja(hay), ancho = b?.classList.contains('pag') ? T.anchoDe(b) : b?.classList.contains('mano') ? 0 : 400;
    if (!ancho) return avisar('Dentro de un dibujo la letra no se pasa a texto');
    const w = Math.min(ancho, Math.max(130, q.x2 - q.x + 24)), id = id_(); recordar([['ink:' + k, T.de(k)], ['doc:' + id, null]]); T.quitar(k, hay);
    guardar(id, { t: 'caja', b: k, x: Math.max(0, Math.min(q.x, ancho - w)), y: Math.max(0, q.y), w, runs: [{ t }], texto: t, lectio: L.id }); pintar(k); avisar('Listo. Si algo no quedó bien, corregilo o deshacelo con la flecha.');
  }

  function accion(op, k) {
    if (op === 'grabar') { B.cerrar(); grabar(); }
    else if (op === 'voz') { B.cerrar(); abrirVoz(); }
    else if (op === 'vpone') { B.cerrar(); escuchar(k); }
    else if (op === 'vborra') { B.cerrar(); borrar(k); }
    else if (op === 'vtoca') { if (graba) return true; if (!puesto) { const x = deAca()[0]; if (x) escuchar(x.id); } else if (son.paused) { if (largo && son.currentTime > largo - .15) son.currentTime = 0; son.play().catch(() => {}); } else son.pause(); }
    else if (op === 'vatras' || op === 'vadel') { if (puesto) son.currentTime = Math.max(0, Math.min(largo || 0, son.currentTime + (op === 'vadel' ? 10 : -10))); }
    else if (op === 'vvel') { vel = VELS[(VELS.indexOf(vel) + 1) % VELS.length]; son.playbackRate = vel; $('#vvel').textContent = String(vel).replace('.', ',').replace(/^(\d)$/, '$1,0') + 'x'; }
    else if (op === 'iraudio') { B.cerrar(); const n = nodos.get(k), s = n?.closest('section'); if (s && !s.clientHeight) $(`#tabs [data-t=${s.id}]`).click(); n?.scrollIntoView({ block: s?.id === 'der' ? 'nearest' : 'center' }); marcar(n); }
    else if (op === 'pintacinta') { T.cambiar({ cinta: { ...T.pref().cinta, c: k } }); B.cerrar(); }
    else if (op === 'caja') escribirEn(crear({ t: 'caja', runs: [], texto: '', ...lugar(40) }));
    else if (op === 'pon') {
      B.cerrar(); if (T.herr() === 'leer') return true;
      if (k === 'nota') escribirEn(crear({ t: 'nota', runs: [], texto: '', ...lugar(96, 160) }));
      else if (k === 'tabla') escribirEn(crear({ t: 'tabla', f: '[["",""],["",""],["",""]]', ...lugar(96) }));
      else if (k === 'dibujo') { crear({ t: 'dibujo', h: 165, ...lugar(165) }); T.herramienta('pluma'); }
      else if (k === 'voz') grabar(); else if (k === 'audio') archivoAudio(); else if (k === 'pdf') pdf(); else imagenes(k);
    } else return false;
    return true;
  }
  const rehacer = () => { nodos.forEach(n => n.remove()); nodos.clear(); [...c.vivos.keys()].forEach(k => k.startsWith('obj-') && c.vivos.delete(k)); };
  addEventListener('pagehide', () => [...sucios.values()].forEach(x => x.baja()));
  return { nodo: nodo_, dentro, en, delGrupo, mudar, correr, agrandar, ponerTexto, senalar, sacar, libre, nueva, grabando: () => !!graba, de, pie, fondo, ultimo, pintar, rehacer, limpiar, accion, audios, icono, aTexto };
};
