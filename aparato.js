// Versión para compartir: todo lo que cada persona escribe queda en su propio aparato (IndexedDB).
// La app pide su base con window.claude.use(...); acá se la damos local, así el resto del código es el mismo.
(() => {
  const abierta = new Promise((ok, no) => {
    const r = indexedDB.open('lectio', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('notas'); r.result.createObjectStore('audio'); r.result.createObjectStore('fotos'); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error);
  });
  abierta.catch(() => {});
  // Un pedido a la base; con 'readwrite' espera a que quede escrito de verdad.
  const pedir = async (caja, modo, f) => { const d = await abierta; return new Promise((ok, no) => { const t = d.transaction(caja, modo), r = f(t.objectStore(caja)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
  const todo = async caja => { const [k, v] = await Promise.all([pedir(caja, 'readonly', s => s.getAllKeys()), pedir(caja, 'readonly', s => s.getAll())]); return k.map((x, i) => [x, v[i]]); };
  const coleccion = caja => ({
    doc: id => ({
      get: async () => { const x = await pedir(caja, 'readonly', s => s.get(id)); return { exists: x !== undefined, id, data: () => x }; },
      set: async x => { await pedir(caja, 'readwrite', s => s.put(JSON.parse(JSON.stringify(x)), id)); cuidar(); },
      delete: () => pedir(caja, 'readwrite', s => s.delete(id)) }),
    limit() { return this; },
    get: async () => ({ docs: (await todo(caja)).map(([id, x]) => ({ id, data: () => x })) }) });
  // Se le pide al navegador que no borre lo escrito cuando falte lugar.
  let cuidado = false; const cuidar = () => { if (!cuidado) { cuidado = true; navigator.storage?.persist?.().catch(() => {}); } };
  const nuevo = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const fotos = { upload: async b => { const datos = await b.arrayBuffer(), id = nuevo(); await pedir('fotos', 'readwrite', s => s.put({ tipo: b.type, datos }, id)); cuidar(); return { id }; }, delete: id => pedir('fotos', 'readwrite', s => s.delete(id)) };
  window.claude = { use: async n => {
    if (n === 'db') { await abierta; return { collection: c => coleccion(c.endsWith('/lists/audio') ? 'audio' : 'notas') }; }
    return n === 'user' ? { id: async () => 'yo' } : n === 'assets' ? fotos : null;
  } };
  // Las fotos se piden como /_blob/<id>: esa dirección no existe acá, y al fallar se pone la guardada.
  const puestas = new Map();
  addEventListener('error', async e => {
    const i = e.target, id = i?.tagName === 'IMG' && i.getAttribute('src')?.match(/^\/_blob\/([\w-]+)$/)?.[1]; if (!id) return;
    if (!puestas.has(id)) { const f = await pedir('fotos', 'readonly', s => s.get(id)).catch(() => null); if (!f) return; if (!puestas.has(id)) puestas.set(id, URL.createObjectURL(new Blob([f.datos], { type: f.tipo }))); }
    if (i.getAttribute('src') === '/_blob/' + id) i.src = puestas.get(id);
  }, true);

  // ---------- copia de lo escrito: un archivo para guardar o pasar a otro aparato ----------
  const b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const NOMBRE = /^[\w.-]{1,200}$/, FOTO = /^image\/(jpeg|png|webp|gif)$/, esObj = x => x && typeof x === 'object' && !Array.isArray(x);
  async function copia() {
    await new Promise(r => setTimeout(r, 900));      // deja terminar de guardar lo último
    const [n, a, f] = await Promise.all(['notas', 'audio', 'fotos'].map(todo));
    return { lectio: 1, fecha: new Date().toISOString(), notas: Object.fromEntries(n), audio: Object.fromEntries(a), fotos: Object.fromEntries(f.map(([k, x]) => [k, { tipo: x.tipo, d: b64(x.datos) }])) };
  }
  function leer(t) {
    const x = JSON.parse(t); if (x?.lectio !== 1 || !esObj(x.notas)) throw Error('no es una copia');
    const buenos = (o, f) => Object.entries(esObj(o) ? o : {}).filter(([k, v]) => NOMBRE.test(k) && f(v));
    return { fecha: x.fecha, notas: buenos(x.notas, esObj), audio: buenos(x.audio, v => typeof v?.d === 'string'), fotos: buenos(x.fotos, v => FOTO.test(v?.tipo) && typeof v.d === 'string') };
  }
  async function traer(x) {
    const d = await abierta, fs = x.fotos.map(([k, v]) => [k, { tipo: v.tipo, datos: Uint8Array.from(atob(v.d), c => c.charCodeAt(0)).buffer }]);
    await new Promise((ok, no) => { const t = d.transaction(['notas', 'audio', 'fotos'], 'readwrite'); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error);   // o entra todo, o nada
      x.notas.forEach(([k, v]) => t.objectStore('notas').put(v, k)); x.audio.forEach(([k, v]) => t.objectStore('audio').put(v, k)); fs.forEach(([k, v]) => t.objectStore('fotos').put(v, k)); });
    cuidar();
  }
  async function pisadas(x) { const m = new Map(await todo('notas')); return x.notas.filter(([k, v]) => m.has(k) && JSON.stringify(m.get(k)) !== JSON.stringify(v)).length; }

  // ---------- opciones propias de esta versión ----------
  const $ = s => document.querySelector(s), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  addEventListener('DOMContentLoaded', () => {
    const franja = el('div', { id: 'franja', hidden: true, role: 'status' }), dice = el('p', { className: 'lead', role: 'status' });
    let turno = 0;
    const mostrar = (t, b, f, seg) => { const yo = ++turno, x = el('button', { className: 'x', textContent: '×', onclick: () => { franja.hidden = true; } }); x.setAttribute('aria-label', 'Cerrar'); franja.replaceChildren(el('span', { textContent: t }), ...(b ? [el('button', { className: 'pill', textContent: b, onclick: f })] : []), x); franja.hidden = false; if (seg) setTimeout(() => { if (yo === turno) franja.hidden = true; }, seg * 1000); };
    document.body.append(franja);
    const boton = (t, f) => el('button', { className: 'opc', textContent: t, onclick: f });
    const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let invita = null; const COMO = ios ? 'Tocá el botón Compartir del navegador y elegí «Agregar a inicio».' : 'En el menú ⋮ de Chrome, elegí «Instalar app» o «Agregar a pantalla principal».';
    const instalar = async () => { franja.hidden = true; if (!invita) { dice.textContent = COMO; return; } const i = invita; invita = null; i.prompt(); if ((await i.userChoice).outcome === 'accepted') bi.hidden = true; };
    const bi = boton('Instalar en este aparato', instalar); bi.hidden = !!instalada;
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); invita = e; if (!localStorage.getItem('lectio:pref-invitada')) { try { localStorage.setItem('lectio:pref-invitada', '1'); } catch {} mostrar('Instalá RUMINATIO para abrirla como una app.', 'Instalar', instalar); } });
    const compartir = async () => { const url = new URL('./', location.href).href; try { if (navigator.share) return await navigator.share({ title: 'LECTIO', url }); await navigator.clipboard.writeText(url); dice.textContent = 'Enlace copiado.'; } catch (e) { if (e.name !== 'AbortError') dice.textContent = url; } };
    const guardar = async () => {
      document.activeElement?.blur(); dice.textContent = 'Preparando la copia…';
      try { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(await copia())], { type: 'application/json' })), download: `lectio-copia-${new Date().toLocaleDateString('sv')}.json` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); dice.textContent = 'La copia quedó en las descargas de este aparato.'; }
      catch { dice.textContent = 'No se pudo hacer la copia.'; }
    };
    const elegir = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
      const [f] = elegir.files; elegir.value = ''; if (!f) return; let x; try { x = leer(await f.text()); } catch { dice.textContent = 'Ese archivo no es una copia de RUMINATIO.'; return; }
      const seguir = async () => { try { await traer(x); location.reload(); } catch { dice.textContent = 'No se pudo traer la copia. Lo que tenías sigue igual.'; } };
      const n = await pisadas(x); if (!n) return seguir();
      dice.replaceChildren(`En ${n === 1 ? 'un lugar' : n + ' lugares'} ya escribiste algo distinto en este aparato, y la copia lo reemplaza. `, el('button', { className: 'link', textContent: 'Traer igual', onclick: seguir }), ' ', el('button', { className: 'link', textContent: 'Dejar como está', onclick: () => { dice.textContent = ''; } }));
    } });
    $('#panel').append(el('h3', { textContent: 'Tus notas' }), el('p', { className: 'lead', textContent: 'Se guardan solo en este aparato. Si borrás los datos del navegador, se pierden: guardá una copia cada tanto.' }), boton('Guardar una copia', guardar), boton('Traer una copia', () => elegir.click()), elegir,
      el('h3', { textContent: 'La app' }), bi, boton('Compartir el enlace', compartir), el('a', { className: 'opc', href: 'creditos.html', textContent: 'Textos y licencias' }), dice);

    // ---------- sin conexión y actualizaciones ----------
    const sw = navigator.serviceWorker; if (!sw) return;
    const habia = !!sw.controller; let reg;
    sw.addEventListener('controllerchange', () => { if (habia) mostrar('Hay una versión nueva de RUMINATIO.', 'Actualizar', () => location.reload()); });
    sw.addEventListener('message', e => { if (e.data === 'lista' && !habia) mostrar('Lista: ya podés usarla sin conexión.', invita && !instalada ? 'Instalar' : '', instalar, 12); });
    sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(() => {});
    let vista = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - vista > 18e5) { vista = Date.now(); reg?.update().catch(() => {}); } });
    addEventListener('online', () => reg?.update().catch(() => {}));
  });
})();
