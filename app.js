{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const L = {}, LS = 'lectio:';           // L: la lectio abierta; al elegir otra se le cambia el contenido
let orig = {}, num = {}, lectDe = {};
const store = new Map();            // id del documento -> datos guardados
const abiertas = new Set(), desplegadas = new Set();
let sel = null, rango = null, listo = false, col = null, undo = [], redo = [], colAudio = null;

// ---------- guardado ----------
const cola = new Map(); let ocupado = false, reintento;
const estado = t => { $('#estado').textContent = t; };
const local = (id, d) => { try { d ? localStorage.setItem(LS + id, JSON.stringify(d)) : localStorage.removeItem(LS + id); return true; } catch { return false; } };
function guardar(id, d) {
  d ? store.set(id, d) : store.delete(id);
  if (!col) { estado(local(id, d) ? 'Guardado solo en este aparato' : 'No se puede guardar'); return; }
  local('pend:' + id, { d: d || null });
  cola.set(id, d); estado('Guardando…'); vaciar();
}
async function vaciar() {
  if (ocupado || !col) return; ocupado = true; clearTimeout(reintento);
  while (cola.size) {
    const [id, d] = cola.entries().next().value; cola.delete(id);
    try { d ? await col.doc(id).set(d) : await col.doc(id).delete(); if (!cola.has(id)) local('pend:' + id, null); }
    catch { if (!cola.has(id)) cola.set(id, d); estado('Sin guardar. Reintentando…'); ocupado = false; reintento = setTimeout(vaciar, 5000); return; }
  }
  ocupado = false; estado('Guardado');
}
function locales(pre) {
  const r = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(LS + pre)) r.push([k.slice((LS + pre).length), JSON.parse(localStorage.getItem(k))]); } } catch {} return r;
}
async function cargar() {
  const cap = n => window.claude?.use ? window.claude.use(n) : null;
  let db = null, id = null;
  try { db = await cap('db'); id = await (await cap('user'))?.id?.(); } catch {}
  if (db && id) {
    const c = db.collection('data/users/' + id);
    const lento = setTimeout(() => estado('Tus notas tardan en cargar…'), 10000);
    for (let i = 0; ; i++) {
      try { const s = await c.limit(1000).get(); if (s.metadata?.fromCache && i < 3) throw 0; s.docs.forEach(d => store.set(d.id, d.data())); break; }
      catch { estado('No pude cargar tus notas. Reintentando…'); await new Promise(r => setTimeout(r, Math.min(30000, 2000 * 2 ** i))); }
    }
    clearTimeout(lento); col = c; colAudio = db.collection('data/users/' + id + '/lists/audio');
    locales('pend:').forEach(([k, x]) => guardar(k, x.d));
    if (!cola.size && !ocupado) estado('Guardado');
  } else {
    locales('').forEach(([k, d]) => { if (!/^(pend|draft|pref)/.test(k)) store.set(k, d); });
    estado('Guardado solo en este aparato');
  }
  listo = true; T.cargar(); O.limpiar(); pintar(); pintarUni(); T.pintarTodo(); T.ajustar();
}

// ---------- texto con formato: lista de tramos {t,u,h,c,o} ----------
const ESTILO = ['u', 'h', 'c', 'z', 'o', 'b', 'i', 's', 'f', 'p'], COLORES = ['rojo', 'azul', 'verde', 'violeta', 'naranja', 'amarillo'], HEX = /^#[0-9a-f]{6}$/i;
const igual = (a, b) => ESTILO.every(k => (a[k] || '') === (b[k] || ''));
const unir = rs => rs.filter(r => r.t).reduce((a, r) => { const z = a.at(-1); z && !r.o && igual(z, r) ? z.t += r.t : a.push({ ...r }); return a; }, []);
const texto = rs => rs.map(r => r.t).join('');
const tramos = rs => rs.map(r => {
    const s = el('span', { textContent: r.t });
    if (r.u) s.dataset.u = 1; ['b', 'i', 's'].forEach(k => { if (r[k]) s.dataset[k] = 1; }); if (r.h) { s.dataset.h = r.h; if (HEX.test(r.h)) s.style.setProperty('--h', r.h); } if (COLORES.includes(r.c)) s.dataset.c = r.c; else if (HEX.test(r.c)) { s.dataset.c = r.c; s.style.color = r.c; }
    if (r.f) s.dataset.f = r.f; if (r.p > 5 && r.p < 100) { s.dataset.p = r.p; s.style.fontSize = r.p + 'px'; if (r.p > 20) s.style.lineHeight = 1.35; } if ([1, 3, 4].includes(r.z)) s.dataset.z = r.z;
    if (r.o) { s.dataset.o = r.o; s.title = 'Decía: ' + r.o; }
    return s;
  });
const ver = (host, rs) => host.replaceChildren(...tramos(rs));
// Jünemann con Straubinger debajo. Los cortes se siguen aunque ella cambie palabras: cada cambio recuerda en 'o' lo que decía.
function verPar(host, k, rs) {
  const pares = (STRAUBINGER[k] || []).map(x => x.split('|')), total = texto(rs).length, cortes = []; let ini = 0;
  if (!pares.length) return ver(host, rs);
  const inicios = pares.map(([j]) => { const i = ini; ini += j.length + 1; return i; });
  if (rs.reduce((n, r) => n + (r.o || r.t).length, 0) === orig[k].length) {
    inicios.forEach((b, i) => { let o = 0, n = 0; for (const r of rs) { const lo = (r.o || r.t).length; if (b < o + lo || (b === o && !lo)) { n += b === o ? 0 : r.o ? r.t.length : b - o; break; } o += lo; n += r.t.length; } cortes.push([n, pares[i][1]]); });
  } else cortes.push([0, pares.map(x => x[1]).join(' ')]);
  const juntos = cortes.reduce((a, [n, s]) => { const z = a.at(-1); z && (z[0] === n || n >= total) ? z[1] += ' ' + s : a.push([n, s]); return a; }, []);
  host.replaceChildren(...juntos.map(([n, s], i) => { const seg = cortar(rs, n, juntos[i + 1]?.[0] ?? total)[1], p = el('span', { className: 'par' + (/\s$/.test(texto(seg)) ? ' e' : '') }, ...tramos(seg)); p.dataset.st = s; return p; }));
}
function leer(host) {               // DOM -> tramos y posición de cada nodo
  const rs = [], pos = new Map(); let n = 0;
  const pon = (t, st) => { rs.push({ t, ...st }); n += t.length; };
  const anda = (nodo, st) => {
    pos.set(nodo, n);
    if (nodo.nodeType === 3) return pon(nodo.data, st);
    if (nodo.nodeName === 'BR') return pon('\n', st);
    if (nodo !== host && /^(DIV|P)$/.test(nodo.nodeName) && n && !texto(rs).endsWith('\n')) pon('\n', {});
    const d = nodo.dataset || {}, s = nodo === host ? {} : { ...st };
    if (d.u) s.u = 1; ['b', 'i', 's'].forEach(k => { if (d[k]) s[k] = 1; }); if (d.f) s.f = d.f; if (d.p) s.p = +d.p; if (d.h) s.h = d.h === '1' ? 1 : d.h; if (d.c) s.c = d.c; if (d.z) s.z = +d.z; if (d.o) s.o = d.o;
    nodo.childNodes.forEach(h => anda(h, s));
  };
  anda(host, {});
  const donde = (nodo, off) => nodo.nodeType === 3 ? pos.get(nodo) + off : off < nodo.childNodes.length ? pos.get(nodo.childNodes[off]) : pos.get(nodo) + (nodo === host ? n : nodo.textContent.length);
  return { rs: unir(rs), donde };
}
const cortar = (rs, a, b) => { // [antes, dentro, después]
  const o = [[], [], []]; let i = 0;
  for (const r of rs) { const f = i + r.t.length;
    [[i, Math.min(f, a)], [Math.max(i, a), Math.min(f, b)], [Math.max(i, b), f]].forEach(([x, y], k) => { if (y > x) o[k].push({ ...r, t: r.t.slice(x - i, y - i) }); });
    i = f; } return o;
};
const runs = k => (store.get(TXT(k))?.runs || [{ t: orig[k] }]).map(r => ({ ...r }));
const vivos = new Map();            // tarjetas y cuadros que se están viendo: id -> zona de texto
const libre = k => !!EDS[k] || vivos.has(k), libres = () => [...Object.keys(EDS), ...vivos.keys()].filter(k => host(k).isConnected);
const host = k => vivos.has(k) ? vivos.get(k) : EDS[k] ? $('#' + k) : $(`.v[data-k="${k}"] .t`);
// Zonas de escritura libre: 'pi' y 'pd', las hojas de los costados; 'pc', la de abajo de las lecturas.
const EDS = { pi: 'pag-', pd: 'pag-', pc: 'pag-' }, relojes = {};
// El texto cambiado de un versículo se guarda por lectio; el de San Juan conserva el id con que nació.
const TXT = k => 'txt-' + (L.id === LECTIOS[0].id ? '' : L.id + '_') + k;
// Deshacer y rehacer guardan cómo estaba cada parte: un versículo, una hoja o 'ink:bloque'.
const foto = k => k.startsWith('ink:') ? T.de(k.slice(4)) : k.startsWith('doc:') ? store.get(k.slice(4)) || null : libre(k) ? (host(k).isConnected ? sinCola(leer(host(k)).rs) : store.get(k)?.runs || []) : runs(k);
const sinCola = rs => { rs = rs.map(x => ({ ...x, t: x.t.replaceAll('\u200b', '') })).filter(x => x.t); while (rs.length && !(rs.at(-1).t = rs.at(-1).t.replace(/\n+$/, ''))) rs.pop(); return rs; };
const guardarEd = (k, rs = foto(k)) => { clearTimeout(relojes[k]); relojes[k] = 0;
  if (!EDS[k]) { const d = store.get(k); return d && guardar(k, { ...d, runs: rs, texto: texto(rs) }); }
  const d = store.get(EDS[k]), al = d?.al, b = host(k).closest('.pag'), an = d && conDibujo(b) ? d.an || 240 : T.renglon(b);
  guardar(EDS[k], texto(rs).trim() ? { runs: rs, lectio: L.id, ...(al ? { al } : {}), ...(an > 240 && !b.classList.contains('ancha') ? { an } : {}) } : null); };
// Ancho de los renglones en una hoja: libre si solo hay texto; fijo si hay algo dibujado o pegado, para que nada quede corrido.
const conDibujo = b => T.de(b.dataset.ink).length || O.de(b.dataset.ink).length, hojaDoc = b => EDS[b.querySelector('.ed').id];
const anchoTexto = b => { const d = store.get(hojaDoc(b)); return d && conDibujo(b) ? d.an || 240 : 0; };
function fijarAncho(k) { const b = $(`.pag[data-ink="${CSS.escape(k)}"]`); if (!b || b.classList.contains('ancha') || conDibujo(b)) return; const id = hojaDoc(b), d = store.get(id), an = T.renglon(b); if (d && (d.an || 240) !== an) guardar(id, { ...d, an }); }
const recordar = xs => { undo.push(xs); if (undo.length > 200) undo.shift(); redo = []; grises(); };
const grises = () => [['undo', undo], ['redo', redo]].forEach(([o, x]) => $(`.f2 [data-op=${o}]`).classList.toggle('gris', !x.length));
function volverA(de, a) {
  const u = de.pop(); if (!u) return avisar(de === undo ? 'No hay nada para deshacer' : 'No hay nada para rehacer');
  vaciarEds(); soltar(); T.soltar(); a.push(u.map(([k]) => [k, foto(k)]));
  u.forEach(([k, v]) => k.startsWith('ink:') ? T.poner(k.slice(4), v) : k.startsWith('doc:') ? guardar(k.slice(4), v) : ponRuns(k, v));
  if (u.some(([k]) => k.startsWith('doc:'))) { O.rehacer(); pintarUni(); pintarLados(); T.pintarTodo(); }
  grises();
}
function ponRuns(k, rs) {
  rs = unir(rs);
  if (libre(k)) { guardarEd(k, rs); ver(host(k), rs); }
  else { guardar(TXT(k), rs.length === 1 && igual(rs[0], {}) && rs[0].t === orig[k] ? null : { runs: rs }); pintarCentro(); }
}

// ---------- selección ----------
document.addEventListener('selectionchange', () => {
  const s = getSelection(); if (!s.rangeCount) return;
  if (s.isCollapsed) { if (libres().some(k => host(k).contains(s.anchorNode))) { rango = null; mostrarQue(); } return; }
  const r = s.getRangeAt(0), partes = [];
  for (const h of [...$$('.v .t'), ...libres().map(host)]) {
    if (!r.intersectsNode(h)) continue;
    const { rs, donde } = leer(h), fin = texto(rs).length;
    const a = h.contains(r.startContainer) ? donde(r.startContainer, r.startOffset) : 0, b = h.contains(r.endContainer) ? donde(r.endContainer, r.endOffset) : fin;
    if (b > a) partes.push({ k: h.dataset.ed || h.closest('.v').dataset.k, a, b, t: texto(rs).slice(a, b) });
  }
  if (partes.length) { rango = partes; mostrarQue(); buscarPalabra(); }
});
// Botones que solo tienen sentido con algo elegido
function mostrarQue() {
  const enLazo = T.cuantos(), trazos = T.elegidos().length, h = document.body.dataset.h, lect = rango?.some(p => orig[p.k]), xs = enLazo ? [...(T.grupoDe() ? [['desagrupar', 'Desagrupar']] : enLazo > 1 ? [['agrupar', 'Agrupar'], ...(T.enGrupo() ? [['desagrupar', 'Desagrupar']] : [])] : T.enGrupo() ? [['desagrupar', 'Desagrupar']] : []), ['pasar', 'Pasar a otra columna'], ...(trazos ? [['atexto', 'Pasar a texto'], ['ender', 'Enderezar']] : []), ['quitarsel', 'Borrar lo elegido']]
    : h !== 'texto' ? [] : lect ? [['cambiar', 'Cambiar palabra'], ['pasar', 'Copiar a mis hojas'], ...($('#izq').clientHeight || rueda($('#izq')) !== $('#izq') ? [] : [['griego', 'Griego y latín']]), ['no', 'Quitar formato']] : rango ? [['pasar', 'Pasar a otra columna'], ['no', 'Quitar formato']] : [];
  const c = $('#ctx'); c.hidden = !xs.length || !$('#cambio').hidden; c.replaceChildren(...xs.map(([o, t]) => { const b = el('button', { textContent: t }); b.dataset.op = o; return b; }));
  document.documentElement.style.setProperty('--pie', (h === 'texto' && !document.body.classList.contains('arriba') ? $('#abajo').offsetHeight : 0) + 10 + 'px');
  if (h === 'texto') estadoTexto();
}
// La barra de abajo muestra el formato del lugar donde está el cursor
const zonaCursor = () => { const s = getSelection(); if (!s.rangeCount || !s.anchorNode) return null; const k = libres().find(x => host(x).contains(s.anchorNode)); return k ? { k, h: host(k), s } : null; };
function estiloAhora() {
  let k, n; if (rango) { k = rango[0].k; n = rango[0].a + 1; } else { const z = zonaCursor(); if (!z) return null; k = z.k; n = leer(z.h).donde(z.s.anchorNode, z.s.anchorOffset); }
  const rs = libre(k) ? leer(host(k)).rs : runs(k); let i = 0; const r = rs.find(x => (i += x.t.length) >= n) || rs.at(-1) || {};
  return { ...r, k, base: orig[k] ? 20 : 17 };
}
function estadoTexto() {
  const r = estiloAhora() || { base: 17 };
  ['b', 'i', 'u', 's'].forEach(o => $(`#abajo [data-op=${o}]`).setAttribute('aria-pressed', !!r[o]));
  $('#ntam').textContent = r.p || Math.round(r.base * ({ 1: .82, 3: 1.25, 4: 1.55 }[r.z] || 1));
  $('#rcolor').style.stroke = r.c ? B.valor(r.c) : ''; $('#rfondo').style.stroke = r.h ? (r.h === 1 ? 'var(--marca)' : { verde: '#7ccf8c', celeste: '#83bff5', rosa: '#f59ab4', gris: '#a8a198' }[r.h] || r.h) : '';
}
// Lo elegido en una lectura se busca en griego. Si ella cambió palabras, 'o' dice qué había en ese lugar.
let relojPal;
function buscarPalabra(de = rango) {
  clearTimeout(relojPal); const p = de?.length === 1 && orig[de[0].k] ? de[0] : null; if (!p || document.body.dataset.h === 'cambiar') return;
  relojPal = setTimeout(() => {
    const rs = runs(p.k), al = (n, fin) => { let i = 0, o = 0; for (const r of rs) { const lo = (r.o || r.t).length; if (fin ? n <= i + r.t.length : n < i + r.t.length) return o + (r.o ? (fin ? lo : 0) : n - i); i += r.t.length; o += lo; } return o; };
    const a = al(p.a), b = al(p.b, true), t = orig[p.k], x = a + t.slice(a, b).search(/[\p{L}\p{N}]/u); if (x < a) return; let f = b; while (f > x && !/[\p{L}\p{N}]/u.test(t[f - 1])) f--; G.elegir(p.k, x, f);
  }, 250);
}
let antesDeTocar = ''; addEventListener('pointerdown', () => { antesDeTocar = getSelection().toString(); }, true);
const pintada = t => { if (window.CSS?.highlights) { CSS.highlights.delete('elegida'); if (t) CSS.highlights.set('elegida', new Highlight(t)); } };
function palabra(h, x, y) {
  const p = document.caretPositionFromPoint?.(x, y), q = p ? null : document.caretRangeFromPoint?.(x, y);
  const nodo = p?.offsetNode || q?.startContainer, off = p ? p.offset : q?.startOffset;
  if (!nodo || !h.contains(nodo)) return false;
  const { rs, donde } = leer(h), t = texto(rs); let a = donde(nodo, off), b = a;
  const L_ = /[\p{L}\p{N}]/u; while (a > 0 && L_.test(t[a - 1])) a--; while (b < t.length && L_.test(t[b])) b++;
  if (b <= a) return false; const k = h.closest('.v')?.dataset.k;
  if (/texto|leer/.test(document.body.dataset.h)) { marcar(h, a, b); rango = [{ k, a, b, t: t.slice(a, b) }]; mostrarQue(); }     // se busca acá mismo: en la tablet el aviso de selección puede no llegar
  else pintada(tramo(h, a, b));                  // con el lápiz en la mano, el dedo igual elige palabras
  buscarPalabra([{ k, a, b }]); return true;
}
function marcar(h, a, b) { const s = getSelection(); s.removeAllRanges(); s.addRange(tramo(h, a, b)); }
function tramo(h, a, b) {
  const r = document.createRange(); let i = 0, ini = false;
  const w = document.createTreeWalker(h, 4);
  while (w.nextNode()) { const n = w.currentNode, f = i + n.length;
    if (!ini && a < f) { r.setStart(n, a - i); ini = true; } if (ini && b <= f) { r.setEnd(n, b - i); break; } i = f; }
  return r;
}
function soltar() { rango = null; getSelection().removeAllRanges(); $('#cambio').hidden = true; mostrarQue(); }

// ---------- pintar ----------
// ----- varios versículos para copiar: con Ctrl (o Cmd) y un clic, o manteniendo apretado el número en la tablet -----
const varios = new Set(); let largo = false;
function elegirVarios(k) {
  if (!varios.size && sel && sel !== k && lectDe[sel]) varios.add(sel);
  varios.has(k) ? varios.delete(k) : varios.add(k);
  $$('#lects .v').forEach(v => v.classList.toggle('varios', varios.has(v.dataset.k))); barraVarios();
}
function mantener(v, k) {
  const i = v.firstChild; let r = 0, x0, y0; const corta = () => clearTimeout(r);
  i.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; corta(); r = setTimeout(() => { largo = true; navigator.vibrate?.(15); elegirVarios(k); }, 450); });
  i.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) corta(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => i.addEventListener(t, () => { corta(); if (largo) setTimeout(() => { largo = false; }, 400); }));
  i.addEventListener('contextmenu', e => e.preventDefault());
}
const rangos = ns => { const r = []; ns.forEach(n => { const x = +n, u = r.at(-1); if (u && !isNaN(x) && x === u[1] + 1) u[1] = x; else r.push([x, x, n]); }); return r.map(([a, b, n]) => isNaN(a) ? n : a === b ? '' + a : a + '-' + b).join('. '); };
function textoVarios() {   // en el orden de las lecturas, cada lectura con su cita y sus versículos numerados
  return L.lecturas.filter(l => l.v && abiertas.has(l.id)).map(l => [l, l.v.filter(([k]) => varios.has(k))]).filter(x => x[1].length)
    .map(([l, vs]) => l.abr + ', ' + rangos(vs.map(v => v[1])) + '\n' + vs.map(([k, n]) => n + ' ' + texto(runs(k)).replace(/\u200b/g, '').trim()).join('\n')).join('\n\n');
}
async function copiarVarios() {
  const t = textoVarios(), n = varios.size; if (!t) return;
  let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch {
    const a = el('textarea', { value: t }); a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch {} a.remove(); }
  if (!ok) return avisar('No pude copiar. Probá de nuevo.');
  dejarVarios(); avisar(n === 1 ? 'Copiado un versículo' : `Copiados ${n} versículos`);
}
function dejarVarios() { varios.clear(); $$('#lects .v.varios').forEach(v => v.classList.remove('varios')); barraVarios(); }
function barraVarios() {
  let b = $('#varios'); const n = [...varios].filter(k => lectDe[k] && abiertas.has(lectDe[k].id)).length;
  if (!b) { b = el('div', { id: 'varios', hidden: true, role: 'status' }, el('span'), el('button', { className: 'pill', textContent: 'Copiar', onclick: copiarVarios }), el('button', { className: 'x', textContent: '×', onclick: dejarVarios })); b.lastChild.setAttribute('aria-label', 'Dejar de elegir'); document.body.append(b); }
  b.hidden = !n; b.firstChild.textContent = n === 1 ? '1 versículo' : n + ' versículos';
}
addEventListener('keydown', e => {
  if (!varios.size) return; if (e.key === 'Escape') return dejarVarios();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && getSelection().isCollapsed && !document.activeElement?.isContentEditable) { e.preventDefault(); copiarVarios(); }
});
function pintarCentro() {
  $('#lects').replaceChildren(...L.lecturas.map(l => {
    const caja = el('div', { className: 'lect' }); if (!l.nota) T.bloque(caja, L.id + '_' + l.id);
    if (l.nota) { caja.append(el('h2', { textContent: l.nombre }), el('p', { className: 'lead', textContent: l.nota })); return caja; }
    const ab = abiertas.has(l.id);
    const b = el('button', {}, el('h2', { textContent: l.nombre }), el('span', { textContent: ab ? 'Ocultar' : 'Ver el texto' }));
    b.setAttribute('aria-expanded', ab); b.onclick = () => { ab ? abiertas.delete(l.id) : abiertas.add(l.id); if (ab && sel && lectDe[sel] === l) { sel = null; soltar(); } if (ab) l.v.forEach(([x]) => varios.delete(x)); pintar(); barraVarios(); };
    caja.append(b, el('p', { className: 'cita', textContent: l.cita })); if (l.id === 'l1' && L.aviso) caja.append(el('p', { className: 'lead', textContent: L.aviso }));
    if (ab) {
      if (l.resp) caja.append(el('p', { className: 'resp', textContent: l.resp }));
      l.v.forEach(([k, n]) => {
        const t = el('span', { className: 't' }); verPar(t, k, runs(k));
        const v = el('div', { className: 'v' + (k === sel ? ' on' : '') + (varios.has(k) ? ' varios' : '') }, el('i', { textContent: n }), t); v.dataset.k = k;
        v.tabIndex = 0; v.setAttribute('role', 'button'); mantener(v, k);
        v.onclick = e => { if (e.target.closest('.volver')) return; if (largo) { largo = false; return; }
          if (e.ctrlKey || e.metaKey || varios.size) { e.preventDefault(); getSelection().removeAllRanges(); return elegirVarios(k); }   // con Ctrl, o ya eligiendo varios: suma o saca este
          const sl = getSelection(); if (!sl.isCollapsed && t.contains(sl.anchorNode) && sl.toString() !== antesDeTocar) return;   // recién eligió arrastrando o manteniendo apretado
          if (e.target.nodeName === 'I') { sel = sel === k ? null : k; soltar(); pintar(); subirPaneles(); }
          else if (sel === k) { if (!palabra(t, e.clientX, e.clientY)) { sel = null; soltar(); pintar(); } }
          else { sel = k; soltar(); pintar(); subirPaneles(); } };
        v.onkeydown = e => { if (e.key === 'Enter' && e.target === v) { sel = sel === k ? null : k; soltar(); pintar(); host(k)?.closest('.v').focus(); } };
        if (k === sel && store.has(TXT(k))) v.append(el('button', { className: 'volver', textContent: 'Volver al texto original', onclick: () => { recordar([[k, runs(k)]]); ponRuns(k, [{ t: orig[k] }]); } }));
        T.bloque(v, L.id + '_' + k); caja.append(v);
      });
    }
    return caja;
  }));
}
const esperan = new Map(), bajar = id => { clearTimeout(esperan.get(id)); esperan.delete(id); if (store.has(id)) guardar(id, store.get(id)); };
function mia(d) {
  const campo = (c, cls, ph) => { const e = el('div', { className: cls }); e.contentEditable = listo && document.body.dataset.h !== 'leer'; e.dataset.ph = ph; e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', ph);
    if (c === 'texto') { ver(e, d.runs || (d.texto ? [{ t: d.texto }] : [])); e.style.textAlign = d.al || ''; zona(e, d.id); return e; }
    e.textContent = d[c] || '';
    e.addEventListener('input', () => { store.set(d.id, { ...store.get(d.id), [c]: texto(leer(e).rs).replace(/\n+$/, '') }); if (!e.textContent) e.replaceChildren(); clearTimeout(esperan.get(d.id)); esperan.set(d.id, setTimeout(() => bajar(d.id), 700)); });
    e.addEventListener('blur', () => { if (esperan.has(d.id)) bajar(d.id); });
    e.addEventListener('paste', ev => { ev.preventDefault(); document.execCommand('insertText', false, ev.clipboardData.getData('text/plain')); }); return e; };
  const x = el('button', { className: 'x', textContent: '×' }); x.setAttribute('aria-label', 'Borrar');
  x.onclick = () => { if (relojes[d.id]) guardarEd(d.id); const v = store.get(d.id); clearTimeout(esperan.get(d.id)); esperan.delete(d.id); guardar(d.id, null); pintarLados(); avisar('Borrado', () => { guardar(d.id, v); pintarLados(); }); };
  const pasa = el('button', { className: 'pasa', textContent: '⇄', title: 'Pasar a la otra columna' }); pasa.setAttribute('aria-label', 'Pasar a la otra columna');
  pasa.onclick = () => { bajar(d.id); if (relojes[d.id]) guardarEd(d.id); const v = store.get(d.id); if (!v) return; const l = v.lado === 'i' ? 'd' : 'i'; recordar([['doc:' + d.id, v]]); guardar(d.id, { ...v, lado: l }); pintarLados(); avisar(l === 'd' ? 'Pasado a la columna derecha' : ancha.matches ? 'Pasado a la ventana de las referencias' : 'Pasado a Pasajes'); };
  const c = d.titulo !== undefined ? el('div', { className: 'card mia' }, el('div', {}, campo('titulo', 'tit', 'Cita'), pasa, x), campo('texto', 'cue', 'Texto')) : el('div', { className: 'card mia' }, el('div', {}, campo('texto', 'cue solo', 'Nota'), pasa, x));
  c.dataset.id = d.id; return c;
}
function pintarMas() {
  $$('.mas').forEach(m => {
    m.replaceChildren(); if (!sel) return;
    const l = m.dataset.lado, nueva = t => () => { if (!listo) return avisar('Esperá a que carguen tus notas');
      const id = 'card-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      guardar(id, { lado: l, ...(t ? { titulo: '' } : {}), texto: '', v: sel, lectio: L.id, fecha: deQue(), en: Date.now() }); pintarLados();
      if (document.body.dataset.h !== 'texto') T.herramienta('texto'); const c = $(`[data-id="${id}"]`); enPanel(c); $('[contenteditable]', c).focus({ preventScroll: true }); };
    const cruz = el('button', { className: 'cruz', textContent: '+' }); cruz.setAttribute('aria-label', 'Agregar un versículo o una nota');
    cruz.onclick = () => m.replaceChildren(el('button', { textContent: 'Versículo', onclick: nueva(true) }), el('button', { textContent: 'Nota', onclick: nueva(false) }));
    m.append(cruz);
  });
}
function tarjeta({ id, titulo, sub, ps, url, propia, mano, ir, fija }) {   // fija: siempre abierta
  const ab = fija || desplegadas.has(id), t = el(fija ? 'div' : 'button', { className: 'ab', textContent: titulo }, sub ? el('small', { textContent: sub }) : '');
  if (!fija) t.setAttribute('aria-expanded', ab), t.onclick = () => { ab ? desplegadas.delete(id) : desplegadas.add(id); pintarLados(); };
  const x = el('button', { className: 'x', textContent: '×' }); x.setAttribute('aria-label', 'Borrar ' + titulo);
  x.onclick = () => { if (!listo) return; const d = store.get(id), tinta = T.de(id); if (mano) T.poner(id, []); propia ? guardar(id, null) : guardar('hide-' + id, { oculto: true }); pintarLados(); avisar('Borrado', () => { if (mano) T.poner(id, tinta); propia ? guardar(id, d) : guardar('hide-' + id, null); pintarLados(); }); };
  const c = el('div', { className: 'card' }, el('div', {}, t, ir ? '' : x));
  if (ab && mano) {
    const m = el('div', { className: 'mano' }); m.dataset.alto = mano; T.bloque(m, id);
    c.append(m, el('button', { className: 'link', style: 'padding:0 16px', textContent: 'Más espacio', onclick: () => { guardar(id, { ...store.get(id), mano: mano + 170 }); pintarLados(); } }));
  } else if (ab) { const d = el('div', { className: 'c' }, ...ps.map(p => typeof p === 'function' ? p() : p.nodeType ? p : el('p', { textContent: p }))); if (url) d.append(el('a', { href: url, target: '_blank', rel: 'noopener', textContent: 'Abrir la fuente ›' })); if (ir) d.append(el('button', { className: 'link', textContent: 'Abrir esa lectio ›', onclick: () => abrir(ir) })); c.append(d); }
  return c;
}
const corto = k => lectDe[k].abr + ', ' + num[k];
const propias = lado => [...store].filter(([id, d]) => id.startsWith('card-') && d.lado === lado).map(([id, d]) => ({ id, ...d })).sort((a, b) => a.en - b.en);
function grupo(cont, tit, xs) { if (xs.length) cont.append(...(tit ? [el('h3', { textContent: tit })] : []), ...xs.map(tarjeta)); }
// Si la lectura ya salió en otra lectio, lo que ella dejó en esa hoja vuelve acá: primero el nombre, y al tocarlo se abre.
function hojasDeAntes(quien) {
  return LM.todas().filter(l => l.id !== L.id && LM.tiene(l, sel)).flatMap(l => {
    const b = l.id + (quien === 'i' ? '_pi' : '_pd'), sueltos = O.de(b).filter(d => d.t === 'caja' || d.t === 'nota'), t = [texto(store.get('pag-' + l.id + '-' + quien)?.runs || []), ...sueltos.sort((x, y) => x.y - y.y).map(d => texto(d.runs || []))].map(x => x.trim()).filter(Boolean).join('\n'), mas = T.de(b).length || O.de(b).length > sueltos.length || (quien === 'i' && T.de(l.id + '_' + sel).length);
    return t || mas ? [{ id: 'hoja-' + b, titulo: 'Tu hoja de ' + l.titulo, sub: fechaDe(l), ps: [...(t ? [t] : []), ...(mas ? ['También hay cosas a mano o insertadas. Se ven al abrir esa lectio.'] : [])], ir: l }] : []; });
}
// Las citas y los comentarios aparecen solo con un versículo marcado.
function lado(cont, pre, datos, hacer, quien) {
  [...vivos].forEach(([k, h]) => { if (cont.contains(h) && relojes[k]) guardarEd(k); }); cont.replaceChildren();
  const ficha = d => ({ id: d.id, titulo: d.titulo, sub: d.lectio === L.id ? '' : d.fecha, ps: [d.texto || 'Sin texto.'], propia: true, mano: d.mano }), mias = propias(quien);
  if (!sel) return grupo(cont, '', mias.filter(d => d.lectio === L.id && !d.v).map(ficha));
  const cerrar = el('button', { className: 'link', textContent: 'Ocultar', onclick: () => { sel = null; soltar(); pintar(); } });
  cont.append(el('div', { className: 'cab' }, el('h3', { textContent: corto(sel) }), cerrar));
  grupo(cont, 'De una lectio anterior', [...mias.filter(d => d.lectio !== L.id && d.v === sel).map(ficha), ...hojasDeAntes(quien)]);
  const todos = datos.map((d, i) => [d, d.id || pre + '-' + L.id + '-' + i]).filter(([d]) => d[0] === sel), ocultos = todos.filter(([, id]) => store.has('hide-' + id));
  grupo(cont, '', [...todos.filter(x => !ocultos.includes(x)).map(([d, id]) => hacer(d, id))]);
  const de = mias.filter(d => d.lectio === L.id && d.v === sel); grupo(cont, '', de.filter(d => d.mano).map(ficha)); cont.append(...de.filter(d => !d.mano).map(mia));
  if (ocultos.length) cont.append(el('button', { className: 'link', textContent: 'Recuperar lo que borraste', onclick: () => { ocultos.forEach(([, id]) => guardar('hide-' + id, null)); pintarLados(); } }));
}
// En pantalla ancha los comentarios de los Padres van al pie de la ventana de las referencias: solo el título, y al tocarlo se abre ahí mismo.
// Así la columna derecha queda para sus notas. En el teléfono siguen en la pestaña Notas.
const ancha = matchMedia('(min-width:700px)'), comoPadre = (d, id) => ({ id, titulo: d[1], sub: d[2], ps: d[3], url: d[4] });
function padres(cont) {
  cont.replaceChildren(); if (!sel || !ancha.matches) return;
  const todos = L.padres.map((d, i) => [d, d.id || 'p-' + L.id + '-' + i]).filter(([d]) => d[0] === sel), ocultos = todos.filter(([, id]) => store.has('hide-' + id)); if (!todos.length) return;
  cont.append(el('h3', { textContent: 'Padres de la Iglesia' }), ...todos.filter(x => !ocultos.includes(x)).map(([d, id]) => tarjeta(comoPadre(d, id))));
  if (ocultos.length) cont.append(el('button', { className: 'link', textContent: 'Recuperar lo que borraste', onclick: () => { ocultos.forEach(([, id]) => guardar('hide-' + id, null)); pintarLados(); } }));
}
// Lo que el Misal Romano (prefacios, oraciones, antífonas) toma del versículo marcado (misal.js). Primero y grande el texto, con las palabras del eco resaltadas; la referencia va chica abajo.
// Lo del misal nuevo que repite lo del antiguo viene marcado con un 2 y no se muestra: manda el antiguo.
const MISALES = [[1, 'Misal antiguo', '1962'], [0, 'Misal nuevo', 'Pablo VI']];
function misal(cont) {
  cont.replaceChildren(); if (!sel) return;
  const dicho = MISAL[sel] || [], todo = dicho.filter(e => e[1] !== 2), eco = t => t.split('*').map((x, i) => i % 2 ? el('em', { textContent: x }) : x);
  const texto = e => { const [, cita, donde, es, la] = e; return el('div', { className: 'misa' }, el('p', {}, ...eco(es)), e[0] && la ? el('p', { className: 'lat', lang: 'la' }, ...eco(la)) : '', el('button', { className: 'dela', onclick: () => Misa.ver(e) }, el('small', { textContent: (cita ? 'Cita · ' : 'Eco · ') + donde }), el('span', { textContent: Misa.boton(e) }))); };
  const fichas = MISALES.map(([m, t, sub]) => [todo.filter(e => e[0] === m), 'misal-' + m + '-' + sel, t, sub]).filter(x => x[0].length), ocultos = fichas.filter(x => store.has('hide-' + x[1]));
  cont.append(el('h3', { textContent: 'Eco en el Misal Romano' }), ...fichas.filter(x => !ocultos.includes(x)).map(([es, id, titulo, sub]) => tarjeta({ id, titulo, sub, ps: es.map(texto), fija: true })));
  if (fichas.length < 2) cont.append(el('p', { className: 'sinmisa', textContent: todo.length < dicho.length ? 'El misal nuevo repite lo mismo.' : `No encontré un eco claro en ${fichas.length ? 'el ' + (fichas[0][2] === 'Misal nuevo' ? 'misal antiguo' : 'misal nuevo') : 'ninguno de los dos misales'}.` }));
  if (ocultos.length) cont.append(el('button', { className: 'link', textContent: 'Recuperar lo que borraste', onclick: () => { ocultos.forEach(([, id]) => guardar('hide-' + id, null)); pintarLados(); } }));
}
// El texto de un pasaje relacionado se busca recién cuando ella lo abre.
function traerRef(d) { const p = el('p', { textContent: 'Buscando el pasaje…' }); Base.texto(d.pide).then(t => { d[2] = t; p.textContent = t; }, () => { p.textContent = 'No pude cargar este pasaje. Revisá la conexión y probá de nuevo.'; }); return p; }
function pintarLados() {
  if (G.k() && sel && G.k() !== sel) G.cerrar(); else G.cerrarNota();
  lado($('#refs'), 'r', L.refs, (d, id) => ({ id, titulo: d[1], ps: [d.pide && !d[2] ? () => traerRef(d) : d[2]], url: J + d[3] }), 'i');
  lado($('#notas'), 'p', ancha.matches ? [] : L.padres, comoPadre, 'd'); misal($('#misal')); padres($('#padres'));
  if (ancha.matches && $('#notas').children.length === 1 && $('#notas > .cab')) $('#notas').replaceChildren();   // sin nada suyo de ese versículo, la columna derecha no muestra el recuadro con la cita
  const sola = !$('#notas').children.length; T.glosa($('#refs'), sel && `${L.id}_ri.${sel}`); T.glosa($('#notas'), sel && `${L.id}_rd.${sel}`); $('#notas').classList.toggle('sola', sola);
  if (!G.k()) pintada();
  T.medir(); pintarMas(); [...vivos].forEach(([k, h]) => { if (k.startsWith('card-') && !h.isConnected && !relojes[k]) vivos.delete(k); });
}
function pintar() { pintarCentro(); pintarLados(); mostrarQue(); S?.pedir(); }
function pintarUni() { Object.keys(EDS).forEach(k => { const d = store.get(EDS[k]); ver(host(k), d?.runs || []); host(k).style.textAlign = d?.al || ''; }); editables(document.body.dataset.h); }
function editables(h) {
  Object.keys(EDS).forEach(k => { host(k).blur(); host(k).contentEditable = listo && h === 'texto'; });
  $$('.card.mia [data-ph]').forEach(e => { e.contentEditable = listo && h !== 'leer'; }); $$('.obj [data-edita]').forEach(e => { e.contentEditable = listo && h === 'texto'; });
}

// ---------- acciones ----------
let relojAviso;
function avisar(t, deshacer) {
  const a = $('#aviso'); a.hidden = false; $('span', a).textContent = t; const b = $('button', a); b.hidden = !deshacer;
  b.onclick = () => { a.hidden = true; deshacer(); }; clearTimeout(relojAviso); relojAviso = setTimeout(() => { a.hidden = true; }, 6000);
}
const remarcar = ps => { const p = ps[0]; const h = host(p.k); if (h && ps.length === 1) marcar(h, p.a, p.b); };
function aplicar(f) {
  const ps = rango; recordar(ps.map(p => [p.k, foto(p.k)])); ps.forEach(p => { const rs = foto(p.k), [a, m, z] = cortar(rs, p.a, p.b); ponRuns(p.k, [...a, ...f(m), ...z]); }); remarcar(ps);
}
// Sin nada elegido, el formato vale para lo que se escriba a continuación. Un carácter invisible sostiene el cursor.
function alCursor(f) {
  const s = getSelection(), h = s.rangeCount && s.anchorNode && libres().map(host).find(x => x.contains(s.anchorNode)); if (!h || !s.isCollapsed) return false;
  const { rs, donde } = leer(h), n = donde(s.anchorNode, s.anchorOffset), [a, , z] = cortar(rs, n, n), { t, o, ...st } = a.at(-1) || z[0] || {};
  ver(h, [...a, { ...f(st), t: '\u200b' }, ...z]); const nodo = h.childNodes[a.length].firstChild; h.focus(); s.collapse(nodo, 1); return true;
}
// ----- listas, casillas y sangría: van como marcas al comienzo del renglón -----
const MARCA = /^(\u2003*)(☐ |☑ |• |\d+\. )?/, SANG = '\u2003';
function ponCursor(h, n) { let i = 0; const w = document.createTreeWalker(h, 4); while (w.nextNode()) { const t = w.currentNode; if (n <= i + t.length) return getSelection().collapse(t, n - i); i += t.length; } getSelection().selectAllChildren(h); getSelection().collapseToEnd(); }
const cambiarTrozo = (rs, a, b, t) => { const [x, , z] = cortar(rs, a, b), { o, t: _, ...st } = z[0] || x.at(-1) || {}; return unir([...x, ...(t ? [{ ...st, t }] : []), ...z]); };
function renglones(f) {
  let k, a, b; if (rango) { const p = rango.find(p => libre(p.k)); if (p) ({ k, a, b } = p); }
  if (!k) { const z = zonaCursor(); if (z) { k = z.k; a = b = leer(z.h).donde(z.s.anchorNode, z.s.anchorOffset); } }
  if (!k) return avisar('Tocá primero dónde escribís: una hoja o una nota');
  const h = host(k); let rs = leer(h).rs; const t = texto(rs), ls = []; recordar([[k, foto(k)]]);
  for (let i = 0; ;) { const j = t.indexOf('\n', i), fin = j < 0 ? t.length : j; if (fin >= a && i <= b) ls.push([i, t.slice(i, fin)]); if (j < 0 || i > b) break; i = j + 1; }
  const con = ls.map(([i, l]) => [i, l.match(MARCA)]), nuevas = f(con.map(([, m]) => [m[1], m[2] || ''])); let cur = b;
  con.map(([i, m], n) => [i, m[0], nuevas[n].join('')]).reverse().forEach(([i, v, n]) => { rs = cambiarTrozo(rs, i, i + v.length, n); if (cur >= i) cur = Math.max(i + n.length, cur + n.length - v.length); });
  ponRuns(k, rs); h.focus({ preventScroll: true }); ponCursor(h, cur); rango = null; mostrarQue();
}
const LISTA = { casilla: () => '☐ ', vin: () => '• ', num: i => i + 1 + '. ' }, ES = { casilla: /[☐☑]/, vin: /•/, num: /\d/ };
function intro(e, h, k) {              // Enter sigue la lista; Enter en un renglón vacío la termina
  if (!/^insert(Paragraph|LineBreak)$/.test(e.inputType) || !getSelection().isCollapsed) return;
  const s = getSelection(), { rs, donde } = leer(h), t = texto(rs), n = donde(s.anchorNode, s.anchorOffset), i = t.lastIndexOf('\n', n - 1) + 1, m = t.slice(i, n).match(MARCA); if (!m[0]) return;
  e.preventDefault(); recordar([[k, foto(k)]]); const vacia = !t.slice(i + m[0].length).split('\n')[0].trim();
  const sig = m[1] + (/\d/.test(m[2]) ? parseInt(m[2]) + 1 + '. ' : m[2] ? m[2].replace('☑', '☐') : ''), q = vacia ? cambiarTrozo(rs, i, i + m[0].length, '') : cambiarTrozo(rs, n, n, '\n' + sig);
  ponRuns(k, q); ponCursor(h, vacia ? i : n + 1 + sig.length);
}
function tocarCasilla(e, h, k) {
  if (!listo) return false; const p = document.caretPositionFromPoint?.(e.clientX, e.clientY), q = p ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY), nodo = p?.offsetNode || q?.startContainer; if (!nodo || !h.contains(nodo)) return false;
  const { rs, donde } = leer(h), t = texto(rs), n = donde(nodo, p ? p.offset : q.startOffset), i = [n, n - 1].find(x => /[☐☑]/.test(t[x] || '')); if (i === undefined) return false;
  const c = document.createRange(), w = document.createTreeWalker(h, 4); let u = 0; while (w.nextNode()) { if (i < u + w.currentNode.length) { c.setStart(w.currentNode, i - u); c.setEnd(w.currentNode, i - u + 1); break; } u += w.currentNode.length; }
  const r = c.getBoundingClientRect(); if (e.clientX < r.left - 6 || e.clientX > r.right + 6 || e.clientY < r.top - 4 || e.clientY > r.bottom + 4) return false;
  recordar([[k, foto(k)]]); ponRuns(k, cambiarTrozo(rs, i, i + 1, t[i] === '☐' ? '☑' : '☐')); return true;
}
function alinear(al) {
  const k = rango?.find(p => libre(p.k))?.k || zonaCursor()?.k; if (!k) return avisar('Tocá primero dónde escribís: una hoja o una nota');
  if (relojes[k]) guardarEd(k); const id = EDS[k] || k, d = store.get(id); if (!d) return avisar('Escribí algo primero');
  recordar([['doc:' + id, d]]); const { al: _, ...x } = d; guardar(id, al ? { ...x, al } : x); host(k).style.textAlign = al;
}
// Agrega o quita renglones a partir de una altura: baja texto, tinta y objetos juntos
function espacio(b, k, y, n, cy) {
  const z = b.dataset.bloque, h = host(z), rs = leer(h).rs, t = texto(rs), c = document.createRange(); c.selectNodeContents(h); let o = -1;
  if (sinCola(rs).length && cy < c.getBoundingClientRect().bottom) { const x = h.getBoundingClientRect().left + 1, p = document.caretPositionFromPoint?.(x, cy), q = p ? null : document.caretRangeFromPoint?.(x, cy), nodo = p?.offsetNode || q?.startContainer; if (nodo && h.contains(nodo)) o = leer(h).donde(nodo, p ? p.offset : q.startOffset); }
  if (n < 0) {
    const arriba = [...T.de(k).map(s => T.caja([s])).filter(q => q.y + 6 < y).map(q => q.y2), ...O.de(k).filter(d => d.y < y - 3).map(d => O.pie(d))]; n = -Math.min(-n, Math.floor((y - Math.max(0, ...arriba.filter(v => v <= y))) / 26));
    if (o >= 0) { let v = 0; while (t[o - 1 - v] === '\n') v++; if (v < o) v--; n = -Math.min(-n, Math.max(0, v)); }
    if (!n) return avisar('Ahí no hay renglones vacíos para quitar');
  }
  const objs = O.de(k).filter(d => d.y >= y - 3 && !S.oculto(d.sg)); recordar([[z, foto(z)], ['ink:' + k, T.de(k)], ...objs.map(d => ['doc:' + d.id, store.get(d.id)])]);
  if (o >= 0) ponRuns(z, n > 0 ? cambiarTrozo(rs, o, o, '\n'.repeat(n)) : cambiarTrozo(rs, o + n, o, ''));
  objs.forEach(d => guardar(d.id, { ...store.get(d.id), y: d.y + n * 26, sg: '' })); T.correr(k, y, n * 26); O.pintar(k, b);
}

// ----- pantalla completa: solo las columnas y las herramientas de edición -----
function solo(si) {
  B.cerrar(); $('#panel').hidden = true; if (si && document.body.dataset.h === 'leer') { T.herramienta('texto'); $('.der [data-op=leer]').setAttribute('aria-pressed', false); }
  document.body.classList.toggle('solo', si);
  if (si) {                                // que se vayan también la hora y la batería; si el lugar donde está abierta no lo permite, se lo decimos
    try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); } catch {}
    setTimeout(() => { if (document.body.classList.contains('solo') && !document.fullscreenElement) avisar('Desde acá no se pueden sacar la hora y la batería. Abrí la lectio en Chrome y tocá otra vez este botón.'); }, 1200);
  } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) solo(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && B.pop.hidden && document.body.classList.contains('solo')) solo(false); });
// ----- pasar algo a otra columna, sin arrastrar -----
let quePasa = null;
const COLUMNAS = [['izq', 'Izquierda'], ['centro', 'Lecturas'], ['der', 'Derecha']];
function ofrecerColumnas(b, esta, hacer) {
  const texto_ = !hacer && !T.cuantos(); quePasa = hacer || (texto_ ? pasarTexto : T.pasarA); esta ??= texto_ ? '' : T.dondeEsta();
  if (texto_ && rango?.every(p => libre(p.k))) esta = host(rango[0].k).closest('main>section').id;
  B.abrir(b, '<p>¿A qué columna?</p>' + COLUMNAS.filter(c => c[0] !== esta).map(([k, t]) => B.fila(`data-op="pasara" data-k="${k}"`, '', t)).join(''));
}
// Lo elegido en una hoja suya se muda; lo elegido en las lecturas se copia. Llega con sus colores, como un texto suelto que se puede mover.
function pasarTexto(col) {
  const ps = rango; if (!ps?.length) return avisar('Primero elegí una palabra o una frase');
  const una = ps.length === 1 && /^obj-/.test(ps[0].k) && ps[0].k; if (una && ps[0].t === texto(foto(una))) { if (relojes[una]) guardarEd(una); soltar(); return T.pasarCosa(una, col); }
  const q = getSelection().rangeCount && getSelection().getRangeAt(0).getBoundingClientRect(), alto = q?.height ? q.top : null, antes = [], rs = [];
  ps.forEach((p, i) => { if (i) rs.push({ t: '\n' }); rs.push(...cortar(foto(p.k), p.a, p.b)[1].map(({ o, ...r }) => r)); });
  const mias = ps.filter(p => libre(p.k)); mias.forEach(p => antes.push([p.k, foto(p.k)]));
  mias.forEach(p => { const [a, , z] = cortar(foto(p.k), p.a, p.b); ponRuns(p.k, [...a, ...z]); });
  soltar(); const id = O.ponerTexto(unir(rs), T.columna(col), alto); recordar([...antes, ['doc:' + id, null]]);
  avisar(mias.length ? 'Pasado. Con ✥ lo movés adonde quieras.' : 'Copiado a tu hoja. Con ✥ lo movés adonde quieras.');
}
// ----- qué hace cada botón -----
const cambios = { c: v => ({ c: v }), h: v => ({ h: v === '1' ? 1 : v }), f: v => ({ f: v }), p: v => ({ p: +v, z: 0 }) };
function ejecutar(op, k, b) {
  if (op === 'leer') { const ya = document.body.dataset.h === 'leer'; T.herramienta(ya ? 'texto' : 'leer'); $('.der [data-op=leer]').setAttribute('aria-pressed', !ya); B.cerrar(); return avisar(ya ? 'Modo edición' : 'Modo lectura: tocá el libro para volver a escribir'); }
  if (op === 'entera') return solo(!document.body.classList.contains('solo'));
  if (op === 'ir' && k === 'hablan') { B.cerrar(); $('#tabs [data-t=centro]').click(); return $('#hablan').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  if (op === 'ir') { B.cerrar(); abiertas.add(k); pintarCentro(); $('#tabs [data-t=centro]').click(); return $(`[data-ink="${L.id}_${k}"]`).scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  if (!listo) return avisar('Esperá a que carguen tus notas');
  if (op === 'lectio') return abrir(LM.buscar(k));
  if (op === 'crear') return LM.formulario(); if (op === 'editarlectio') return LM.formulario(k);
  if (op === 'undo') return volverA(undo, redo);
  if (op === 'redo') return volverA(redo, undo);
  if (op === 'ci' && document.body.dataset.h === 'texto' && rango) op = 'c';
  else if (op === 'ci' && b.getAttribute('aria-pressed') === 'true') return B.abrir(b, '<p>Cambiar este color</p>' + P.todos('pal', k).replaceAll('data-op="pal"', `data-op="pal" data-n="${b.dataset.n}"`).replace('data-op-color="pal"', `data-op-color="pal" data-n="${b.dataset.n}"`));
  if (op === 'pal') { const q = T.pref(), cual = T.herr() === 'marca' ? 'marca' : 'pluma', pal = [...q.pal[cual]]; pal[b.dataset.n] = k; T.cambiar({ pal: { ...q.pal, [cual]: pal }, [T.lapiz()]: { ...q[T.lapiz()], c: k } }); return B.cerrar(); }
  if (op === 'pasar') return ofrecerColumnas(b);
  if (op === 'pasara') { const f = quePasa; B.cerrar(); return f?.(k); }
  if (P.accion(op, k)) return;
  if (O.accion(op, k)) return;
  if (T.accion(op, k)) return;
  if (LISTA[op]) return renglones(xs => { const todos = xs.every(x => ES[op].test(x[1])); return xs.map(([s], i) => [s, todos ? '' : LISTA[op](i)]); });
  if (op === 'mete') return renglones(xs => xs.map(([s, m]) => [s + SANG, m]));
  if (op === 'saca') return renglones(xs => xs.map(([s, m]) => [s.slice(1), m]));
  if (op === 'al') { alinear(k); return B.cerrar(); }
  if (cambios[op]) B.cerrar();
  const uno = cambios[op] ? r => ({ ...r, ...cambios[op](k) }) : 'bius'.includes(op) ? r => ({ ...r, [op]: r[op] ? 0 : 1 }) : null;
  if (!rango && uno && alCursor(uno)) return estadoTexto();
  if (!rango) return avisar('Primero elegí una palabra o una frase');
  if (cambios[op]) aplicar(m => m.map(uno));
  else if (uno) aplicar(m => { const on = !m.every(r => r[op]); return m.map(r => ({ ...r, [op]: on ? 1 : 0 })); });
  if (op === 'no') aplicar(m => m.map(({ t, o }) => o ? { t, o } : { t }));
  if (op === 'griego') { $('#tabs [data-t=izq]').click(); return $('#izq').scrollTo(0, 0); }
  if (op === 'cambiar') { if (rango.length > 1) return avisar('Elegí palabras de un solo versículo'); $('#cambio').hidden = false; $('#ctx').hidden = true; $('#nueva').value = rango[0].t; $('#nueva').focus(); $('#nueva').select(); }
}
// ----- ventanitas -----
function ventana(m, b, dentro) {
  const e = estiloAhora() || {}, p = T.pref(), w = p[T.lapiz()], dedo = B.llave('data-pref="dedo"', 'Escribir también con el dedo', p.dedo);
  if (m === 'pluma' || m === 'marca') return P.abrir(b);
  if (m.startsWith('lectios')) { if (dentro && B.pop.querySelector('.indice')) { B.pop.innerHTML = LM.menu(m); return B.pop.scrollTo(0, 0); } return B.abrir(b, LM.menu(m)); }
  const grosor = P.grosor();
  const V = {
    mas: () => B.MENU.map(x => x ? B.fila(`data-op="pon" data-k="${x[0]}"`, x[1], x[2]) : '<hr>').join(''),
    ir: () => L.lecturas.filter(l => !l.nota).map(l => B.fila(`data-op="ir" data-k="${l.id}"`, 'libro', l.nombre)).join('') + B.fila('data-op="ir" data-k="hablan"', 'pluma', '¿De qué me hablan estas lecturas?') + '<hr>' + B.fila('data-m="lectios"', 'paginas', 'Todas las lectios'),
    audios: () => O.audios(), grosor: () => T.herr() === 'borra' ? P.tamGoma() : grosor,
    conf: () => P.configurar(),
    color: () => B.letras(e.c), fondo: () => B.fondos(e.h),
    colores: () => T.herr() === 'texto' ? '<p>Fondo del texto</p>' + B.fondos(e.h) + '<p>Color de la letra</p>' + B.letras(e.c) : P.todos('pinta', w.c),
    fuente: () => B.FUENTES.map(([k, t]) => B.fila(`data-op="f" data-k="${k}"`, '', k ? `<span data-f="${k}">${t}</span>` : t, (e.f || '') === k)).join(''), tam: () => B.TAMS.map(n => B.fila(`data-op="p" data-k="${n}"`, '', n, +$('#ntam').textContent === n)).join(''),
    al: () => [['', 'al', 'Izquierda'], ['center', 'alc', 'Centro'], ['right', 'ald', 'Derecha']].map(([k, i, t]) => B.fila(`data-op="al" data-k="${k}"`, i, t)).join('') + '<p>Vale para toda la hoja o la nota.</p>',
    laser: () => '<p>Señalá lo que quieras: el trazo se borra solo y no queda guardado.</p>' + B.muestras('ci', w.c) + grosor + dedo, facil: () => '<p>Escribí grande en el cuadro de abajo y queda chico en tu hoja. Tocá la hoja para elegir dónde.</p>', forma: () => '<p>Dibujá una línea, un círculo, un triángulo o un rectángulo y se acomoda solo.</p>' + grosor + dedo, lazo: () => dedo, cinta: () => '<p>Tapá un texto con la cinta. Con un toque se ve lo de abajo; con otro se vuelve a tapar.</p>' + B.muestras('pintacinta', w.c) + grosor + dedo, espacio: () => '<p>En una hoja del costado, arrastrá hacia abajo para abrir lugar o hacia arriba para sacar renglones vacíos.</p>' + dedo,
    borra: () => P.borrador()
  }[m];
  if (V) B.abrir(b, V());
}
['pointerdown', 'mousedown'].forEach(t => document.addEventListener(t, e => { if (e.target.closest('.ui button, .der button')) e.preventDefault(); }));
document.addEventListener('click', e => {
  const b = e.target.closest(':is(.ui, .der) :is([data-op], [data-h], [data-m]), #titulo'); if (!b || b.nodeName === 'SPAN') return;
  if (b.dataset.m) return ventana(b.dataset.m, b.closest('#pop') ? $('#titulo') : b, !!b.closest('#pop'));
  if (b.dataset.h) { if (T.herr() === b.dataset.h) return ventana(b.dataset.h, b); B.cerrar(); return T.herramienta(b.dataset.h); }
  ejecutar(b.dataset.op, b.dataset.k, b);
});
B.pop.addEventListener('input', e => { if (e.target.dataset.que) P.mover(e.target); });
B.pop.addEventListener('change', e => { const d = e.target.dataset;
  if (d.opColor) return ejecutar(d.opColor, e.target.value, e.target);
  if (P.cambio(e)) return;
  if (d.pref) T.cambiar({ [d.pref]: e.target.checked }); if (d.saca) T.cambiar({ sacadas: e.target.checked ? T.pref().sacadas.filter(x => x !== d.saca) : [...T.pref().sacadas, d.saca] }); if (d.pref) mostrarQue(); });
$('#cambio').onsubmit = e => { e.preventDefault(); const n = $('#nueva').value.trim(); if (!n || !rango) return;
  aplicar(m => [{ ...m[0], t: n, o: m.map(r => r.o || r.t).join('') }]); soltar(); };
// Todo lugar donde ella escribe pasa por acá
function zona(h, k) {
  let antes = null; h.dataset.ed = k; if (!EDS[k]) vivos.set(k, h);
  h.addEventListener('focus', () => { antes = foto(k); });
  h.addEventListener('beforeinput', e => { if (e.inputType.startsWith('format')) e.preventDefault(); intro(e, h, k); });
  h.addEventListener('keydown', e => { const o = { b: 'b', i: 'i', u: 'u' }[e.key.toLowerCase()]; if ((e.ctrlKey || e.metaKey) && o) { e.preventDefault(); ejecutar(o); } });
  h.addEventListener('input', () => { if (antes) { recordar([O.nueva(k) ? ['doc:' + k, null] : [k, antes]]); antes = null; } if (!h.textContent) h.replaceChildren(); clearTimeout(relojes[k]); relojes[k] = setTimeout(() => { guardarEd(k); antes = foto(k); }, 700); });
  h.addEventListener('blur', () => { if (relojes[k]) guardarEd(k); });
  h.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  h.addEventListener('click', e => { tocarCasilla(e, h, k); });
}
Object.keys(EDS).forEach(k => zona(host(k), k));
// En las hojas se escribe donde se toca. Sobre lo ya escrito, el cursor va ahí; en un lugar vacío nace un texto suelto.
const HOJAS = ['#izq', '#centro', '#der'].map(i => $(i));
function vacio(e) {                    // la hoja y el punto, si ahí no hay nada
  if (!listo || document.body.dataset.h !== 'texto' || e.button || e.target.closest('button,a,.obj,.panel,.mas,.v,.lect')) return null;
  const s = e.target.closest('main>section'), b = e.target.closest('.pag') || (s?.id !== 'centro' && s?.querySelector('.pag')); if (!b) return null;
  const t = document.createTreeWalker(b.querySelector('.ed'), 4), r = document.createRange();
  while (t.nextNode()) { r.selectNodeContents(t.currentNode); for (const q of r.getClientRects()) if (q.width > 1 && e.clientY > q.top - 3 && e.clientY < q.bottom + 3 && e.clientX > q.left - 14 && e.clientX < q.right + 26) return null; }
  const q = b.getBoundingClientRect(), z = T.escala(b); return { b, x: (e.clientX - q.left) / z, y: (e.clientY - q.top) / z };
}
HOJAS.forEach(s => {
  s.addEventListener('mousedown', e => { if (vacio(e)) e.preventDefault(); });
  s.addEventListener('click', e => { const v = getSelection().isCollapsed && vacio(e); if (v) O.libre(v.b, v.x, v.y); });
});
// Lo escrito no se mueve de su lugar: ni cuando aparecen los pasajes, ni cuando se abre o se cierra el teclado.
// En la tablet la izquierda y el medio se desplazan juntas (las mueve main); en el teléfono, cada columna por su cuenta.
const rueda = s => s.id !== 'der' && matchMedia('(min-width:700px)').matches ? $('main') : s;
const altoPanel = s => rueda(s) === s && s.querySelector('.panel')?.offsetHeight || 0, enPanel = (n, behavior) => { const p = n.closest('.panel'); p.classList.remove('cerrada'); p.scrollTo({ top: p.scrollTop + n.getBoundingClientRect().top - p.getBoundingClientRect().top - 10, behavior }); };
const subirPaneles = () => $$('.panel').forEach(p => { p.scrollTop = 0; p.classList.remove('cerrada'); });
let ancla = null, altoVentana = innerHeight;
function volverAlLugar() {
  if (!ancla || ancla.st === null) return; const { s: col, n } = ancla, s = rueda(col), va = ancla.st + altoPanel(col);
  const falta = n.isConnected && n.closest('.obj') ? n.getBoundingClientRect().bottom + s.scrollTop - va - s.getBoundingClientRect().bottom + 24 : 0;   // si escribió largo, que se siga viendo el final
  s.scrollTop = falta > 0 ? Math.min(Math.max(s.scrollTop, va), va + falta) : va;
  ancla.st = s.scrollTop - altoPanel(col);
}
document.addEventListener('focusin', e => { const s = e.target.closest?.('.pag')?.closest('main>section'); if (!s) return; if (ancla?.s === s) ancla.n = e.target; else ancla = { s, n: e.target, st: rueda(s).scrollTop - altoPanel(s) }; });
document.addEventListener('focusout', () => setTimeout(() => { if (ancla && !document.activeElement?.closest('.pag,.ui')) { volverAlLugar(); ancla = null; } }, 60));
HOJAS.forEach(s => ['touchmove', 'wheel'].forEach(t => s.addEventListener(t, () => { if (ancla && rueda(ancla.s) === rueda(s)) ancla.st = null; }, { passive: true })));
addEventListener('resize', () => { const crece = innerHeight > altoVentana; altoVentana = innerHeight; if (crece) requestAnimationFrame(() => requestAnimationFrame(volverAlLugar)); });
const altos = new Map(), mira = new ResizeObserver(() => HOJAS.forEach(s => {
  $('main').style.setProperty('--vista', $('main').clientHeight + 'px');
  const p = s.querySelector('.panel'), v = rueda(s).clientHeight; if (!p || !s.clientHeight) return; s.style.setProperty('--alto', v + 'px'); s.style.setProperty('--parte', v < 380 ? .4 : .72);
  if (rueda(s) !== s) { altos.delete(s); s.style.scrollPaddingTop = ''; return; }          // acá los pasajes flotan sin ocupar lugar
  const h = p.offsetHeight, d = h - (altos.get(s) || 0); if (d) { altos.set(s, h); s.scrollTop += d; s.style.scrollPaddingTop = h + 'px'; }
}));
mira.observe($('main')); HOJAS.forEach(s => { mira.observe(s); const p = s.querySelector('.panel'); if (p) mira.observe(p); });
let C = null;   // las columnas, ver columnas.js
const vaciarEds = () => { [...esperan.keys()].forEach(bajar); Object.keys(relojes).forEach(k => { if (relojes[k]) guardarEd(k); }); };
addEventListener('pagehide', vaciarEds); document.addEventListener('visibilitychange', () => { if (document.hidden) vaciarEds(); });
$('#tabs').onclick = e => { const t = e.target.dataset.t; if (!t) return; C?.abrir(t); document.body.dataset.tab = t; $$('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); };

// ---------- elegir la lectio ----------
const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const fechaDe = l => l.cuando ? l.cuando.split('-').reverse().join('/') : l.anio ? 'Año ' + l.anio : '', ULTIMA = 'lectio:pref-abierta', deQue = () => [L.titulo, L.cuando.slice(0, 4) || (L.anio && 'año ' + L.anio)].filter(Boolean).join(', ');
function cargarLectio(l) {
  Object.keys(L).forEach(k => delete L[k]); Object.assign(L, { bio: null, icono: null }, l); orig = {}; num = {}; lectDe = {};
  L.lecturas.forEach(x => (x.v || []).forEach(([k, n, t]) => { orig[k] = t; num[k] = n; lectDe[k] = x; }));
  abiertas.clear(); L.lecturas.forEach(x => x.abierta && abiertas.add(x.id)); desplegadas.clear();
  EDS.pi = 'pag-' + L.id + '-i'; EDS.pd = 'pag-' + L.id + '-d'; EDS.pc = 'pag-' + L.id + '-c'; sel = rango = null; undo = []; redo = []; varios.clear(); if ($('#varios')) $('#varios').hidden = true;
  $('#titulo span').textContent = 'THELOS · ' + L.titulo; $('#dia').textContent = L.dia; $('#tit').textContent = L.titulo; $('#sub').textContent = L.sub; $('#sub').hidden = !L.sub;
  $('#bio').hidden = !L.bio; $('#bio').textContent = (L.bio?.rotulo || 'Síntesis biográfica') + ' ›'; $('#tit').classList.toggle('bio', !!L.bio); const ic = $('#icono'); ic.hidden = !L.icono; if (L.icono) { const i = $('img', ic); i.src = L.icono[0]; i.alt = L.icono[1]; i.style.objectPosition = L.icono[4]; }
  const f = L.cuando && new Date(L.cuando + 'T12:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', ...(L.propia || L.cuando.slice(0, 4) !== hoy().slice(0, 4) && L.auto ? { year: 'numeric' } : {}) });
  $('#cuando').textContent = [L.tiempo === 'Solemnidades y fiestas' ? '' : L.tiempo, L.auto && L.anio ? 'Año ' + L.anio : '', f ? f[0].toUpperCase() + f.slice(1).replace(',', '') : ''].filter(Boolean).join(' · ');
}
// Las del calendario y las suyas se arman recién al abrirlas: la cita trae sus versículos, las dos traducciones y todo lo demás.
let pideLectio = 0;
async function abrir(l, otraVez) {
  B.cerrar(); if (!l || l.id === L.id && !otraVez) return; if (O.grabando()) return avisar('Primero detené la grabación');
  const yo = ++pideLectio;
  if (!l.lecturas) {
    const lento = setTimeout(() => estado('Armando la lectio…'), 250);
    try { l = await Base.armar(l); } catch (e) { console.error(e); if (yo === pideLectio) avisar('No pude traer las lecturas. Revisá la conexión y probá de nuevo.'); return; } finally { clearTimeout(lento); if ($('#estado').textContent === 'Armando la lectio…') estado(col ? 'Guardado' : 'Guardado solo en este aparato'); }
    if (yo !== pideLectio) return; if (!l.lecturas.length) return avisar('Esa lectio no tiene ninguna cita');
  }
  document.activeElement?.blur(); vaciarEds(); T.soltar(); T.vaciar(); soltar(); G.cerrar();   // todo lo pendiente se guarda antes de cambiar
  cargarLectio(l); try { localStorage.setItem(ULTIMA, l.id); } catch {}
  C.olvidar(); T.lectio(L.id); grises(); pintar(); pintarUni(); ['main', '#izq', '#centro', '#der'].forEach(s => $(s).scrollTo(0, 0));
}

function guardarCita(titulo, t, v) {
  if (!listo) return avisar('Esperá a que carguen tus notas');
  const id = 'card-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d = { lado: 'i', titulo, texto: t, v: v || sel, lectio: L.id, fecha: deQue(), en: Date.now() };
  recordar([['doc:' + id, null]]); guardar(id, d); pintarLados(); avisar('Guardado en tus referencias'); return true;
}
let ultima; try { ultima = localStorage.getItem(ULTIMA); } catch {}
const LM = Lectios({ $, el, store, guardar, avisar, fechaDe, L, abrir, listo: () => listo });
// La última que abrió, o la que sigue. Si hay que armarla, mientras tanto se ve la más cercana de las hechas a mano.
const primera = ultima?.startsWith('lectio-') ? null : LM.buscar(ultima) || LM.proxima();
cargarLectio(primera?.lecturas ? primera : LECTIOS.find(l => l.cuando >= hoy()) || LECTIOS.at(-1));
const G = Griego({ $, el, avisar, guardarCita, arriba: subirPaneles, enPanel, cambio: () => { if (!$('#palabra').firstChild) pintada(); $('#refs').classList.toggle('sigue', !!$('#palabra').firstChild); } });
let S = null;    // lo de la hoja izquierda acompaña a su texto, ver sigue.js
const O = Objetos({ cambio: () => S?.pedir(), oculto: k => !!S?.oculto(k), $, $$, el, store, guardar, recordar, avisar, zona, ver, L, T, vivos, foto, volcar: () => { vaciarEds(); T.vaciar(); }, ofrecer: ofrecerColumnas, listo: () => listo, col: () => colAudio, relojes, guardarEd, fijar: k => fijarAncho(k) });
S = Sigue({ $, $$, L, T, O, store, guardar, abiertas, lectDe: () => lectDe, listo: () => listo, pintarCentro });
const abrirBio = () => { if (L.bio && ['texto', 'leer'].includes(T.herr())) G.notita($('#bio'), L.bio.titulo, ...L.bio.d.map(t => el('p', { className: 'bio', textContent: t })), el('small', {}, 'Resumen hecho por Claude a partir de la Escritura y de: ', el('a', { href: L.bio.fuente[1], target: '_blank', rel: 'noopener', textContent: L.bio.fuente[0] }))); };
$('#bio').onclick = $('#tit').onclick = abrirBio;
$('#icono').onclick = () => { const [f, t, d, u] = L.icono; G.notita($('#icono'), t, el('img', { src: f, alt: t }), el('small', {}, d + ' ', el('a', { href: u, target: '_blank', rel: 'noopener', textContent: 'Wikimedia Commons' }))); };
P.iniciar({ avisar, recordar, listo: () => listo }, O);
T.iniciar({ oculto: k => !!S?.oculto(k), alPintar: (k, b) => { O.pintar(k, b); P.alPintar(k); if (/_pi$/.test(k)) S?.pedir(); }, cosas: O, fondo: O.fondo, texto: anchoTexto, fijar: fijarAncho, ancho: k => Math.max(0, ...O.de(k).map(d => d.x + d.w)), ultimo: O.ultimo, aTexto: O.aTexto, espacio, editables, contexto: mostrarQue, $, $$, store, guardar, local, recordar, avisar, soltar, listo: () => listo, lectio: L.id });
C = Columnas({ $, T });
ancha.addEventListener?.('change', () => pintarLados());
pintar(); pintarUni(); if (primera && !primera.lecturas) abrir(primera);
cargar().then(() => { if (!primera && !pideLectio) abrir(LM.buscar(ultima) || LM.proxima()); });
setTimeout(() => Base.base().then(() => { if (sel) pintarLados(); }, () => {}), 1200);   // con la Biblia a mano aparecen también las hojas de las lectios que no están abiertas
}
