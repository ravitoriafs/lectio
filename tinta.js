// Escritura a mano. Cada trazo queda pegado a un bloque (un versículo, un título, una nota) y se guarda en sus coordenadas.
const T = (() => {
  const NS = 'http://www.w3.org/2000/svg', ANCHO = 420, ANCHO_NOTA = 300, ANCHO_PAG = 240, MAX = 60000;
  const FIJOS = ['negro', 'rojo', 'azul', 'verde', 'violeta', 'naranja', 'amarillo'];
  const tinta = new Map();                 // bloque -> trazos (las listas nunca se modifican, se reemplazan)
  let A, zoom = 1, herr = 'texto', gesto = null, elegidos = [], cosas = [], hizo = false;   // cosas: los textos, notas e imágenes que se eligieron con el lazo
  let pref = { pluma: { c: 'negro', w: 2.5 }, marca: { c: 'amarillo', w: 16 }, borra: 'trazo', goma: 18, dedo: false, tam: 1, tamD: 0, tema: '', estilo: '', cinta: { c: '#d8c39a', w: 26 }, auto: false, sacadas: [], orden: [], favs: [], solo: '', laser: { c: 'rojo', w: 5 }, arriba: false, forma: 0,
    pal: { pluma: ['negro', 'violeta', 'azul', 'rojo', '#c98a00'], marca: ['amarillo', 'verde', 'azul', 'violeta', 'rojo'] } };
  const anchoDe = b => b.classList.contains('ancha') ? ANCHO : +b.dataset.an || ANCHO_PAG;   // la hoja de abajo de las lecturas es más ancha
  const vistas = new Set(); let pendiente = null, frescos = [], relojAuto = 0;
  const lapiz = () => ['marca', 'cinta', 'laser'].includes(herr) ? herr : 'pluma', paleta = () => pref.pal[herr === 'marca' ? 'marca' : 'pluma'];
  const color = c => FIJOS.includes(c) ? `var(--${c === 'negro' ? 'ink' : c})` : /^#[0-9a-f]{6}$/i.test(c) ? c : 'var(--ink)';
  const leidos = new WeakMap();
  const puntos = s => { let p = leidos.get(s); if (!p) { const n = s.p.split(' ').map(Number), e = s.e || 10; p = []; for (let i = 0; i + 2 < n.length; i += 3) p.push([n[i] / e, n[i + 1] / e, n[i + 2] / e]); leidos.set(s, p); } return p; };
  const escribir = (ps, e = 10) => ps.map(p => `${Math.round(p[0] * e)} ${Math.round(p[1] * e)} ${Math.round(p[2] * e)}`).join(' ');   // e: con cuánta fineza se guarda; los trazos viejos no lo dicen y son de 10
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const de = k => tinta.get(k) || [];
  const ve = s => !s.sg || !A?.oculto?.(s.sg);        // una nota de la hoja izquierda se oculta mientras su lectura está oculta (ver sigue.js)
  const suelto = ({ sg, sy, ...s }) => s;             // al moverla a mano, se vuelve a ver junto a qué texto quedó

  // ----- dibujo -----
  const f = n => n.toFixed(1), f2 = n => n.toFixed(2);
  function linea(ps) {
    if (ps.length < 2) return `M${f(ps[0][0])} ${f(ps[0][1])}l.1 0`;
    let d = `M${f(ps[0][0])} ${f(ps[0][1])}`;
    for (let i = 1; i < ps.length - 1; i++) d += `Q${f(ps[i][0])} ${f(ps[i][1])} ${f((ps[i][0] + ps[i + 1][0]) / 2)} ${f((ps[i][1] + ps[i + 1][1]) / 2)}`;
    return d + `L${f(ps.at(-1)[0])} ${f(ps.at(-1)[1])}`;
  }
  function contorno(ps, w, punta) {            // grosor según la presión del lápiz y la punta
    const radio = i => {
      if (punta === 'cal') { const a = ps[Math.max(0, i - 2)], b = ps[Math.min(ps.length - 1, i + 2)]; return w * (.2 + .8 * Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 4))) / 2; }
      if (punta === 'pin') { let s = 0, m = 0; for (let j = Math.max(0, i - 3); j <= Math.min(ps.length - 1, i + 3); j++) { s += ps[j][2]; m++; } return w * (.1 + 1.2 * s / m) / 2 * Math.max(.15, Math.min(1, (i + 1) / 5, (ps.length - i) / 9)); }
      let s = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(ps.length - 1, i + 2); j++) { s += ps[j][2]; n++; } return w * (.35 + .65 * s / n * 1.5) / 2; };
    const disco = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
    if (ps.length < 3) return ps.map((p, i) => disco(p[0], p[1], Math.max(.6, radio(i)))).join('');
    const izq = [], der = [];
    ps.forEach((p, i) => { const a = ps[Math.max(0, i - 1)], b = ps[Math.min(ps.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, r = radio(i);
      izq.push([p[0] - dy / l * r, p[1] + dx / l * r]); der.unshift([p[0] + dy / l * r, p[1] - dx / l * r]); });
    return linea(izq) + linea(der).replace('M', 'L') + 'Z' + disco(ps[0][0], ps[0][1], radio(0)) + disco(ps.at(-1)[0], ps.at(-1)[1], radio(ps.length - 1));
  }
  // Los trazos nuevos (con e) se pulen al hacerse: sin temblor, con puntos parejos y el grosor siguiendo la presión.
  function pulir(ps, s) {
    if (ps.length < 3) return ps; let [x, y, q] = ps[0]; const lisos = [[x, y, q]];
    ps.slice(1).forEach(p => { x += (p[0] - x) * .6; y += (p[1] - y) * .6; q += (p[2] - q) * .35; lisos.push([x, y, q]); }); lisos.push([ps.at(-1)[0], ps.at(-1)[1], q]);
    const PASO = 1.1, o = [lisos[0]]; let falta = PASO;
    for (let i = 1; i < lisos.length; i++) { const a = lisos[i - 1], b = lisos[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = falta; for (; d <= l; d += PASO) { const t = d / l; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } falta = d - l; }
    const u = lisos.at(-1), z = o.at(-1); if (Math.hypot(u[0] - z[0], u[1] - z[1]) > .3) o.push(u);
    if (s.y === 'f' && o.length > 3) { const n = o.length, en = Math.min(n / 4, s.w * 1.2), sal = Math.min(n / 2, s.w * 7); return o.map((p, i) => [p[0], p[1], p[2] * Math.max(.05, Math.min(1, (i + 1) / en, (n - i) / sal))]); }
    if (s.n === 'pin' && o.length > 3) { const n = o.length, en = Math.min(n / 3, s.w * .7), sal = Math.min(n / 2.5, s.w * 1.6); return o.map((p, i) => [p[0], p[1], p[2] * Math.max(.06, Math.min(1, (i + 1) / en, (n - i) / sal))]); }
    return o;
  }
  function contornoFino(ps, w, punta) {
    const E = 4, radio = (p, i) => {
      if (punta === 'cal') { const a = ps[Math.max(0, i - 3)], b = ps[Math.min(ps.length - 1, i + 3)]; return .1 + .4 * Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 4)); }
      return punta === 'fi' ? .05 + .6 * p[2] ** .8 : punta === 'pin' ? .03 + .62 * p[2] : .09 + .62 * p[2] ** .85; };
    if (ps.length < 3) { const r = Math.max(.5, w * radio(ps[0], 0)), [x, y] = ps.at(-1); return `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0Z`; }
    const c = contornoLibre(ps.map((p, i) => [p[0] * E, p[1] * E, radio(p, i)]), { size: w * E, thinning: 1, smoothing: .35, streamline: 0, simulatePressure: false, last: true }); if (c.length < 3) return '';
    const n = v => (v / E).toFixed(2), m = (a, b) => `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}`; let d = 'M' + m(c.at(-1), c[0]);
    c.forEach((p, i) => { d += `Q${n(p[0])} ${n(p[1])} ${m(p, c[(i + 1) % c.length])}`; }); return d + 'Z';
  }
  const hechas = new WeakMap(), silueta = (s, ps) => { const mia = ps === leidos.get(s), ya = mia && hechas.get(s); if (ya) return ya; const d = (s.e ? contornoFino : contorno)(ps, s.w, s.y === 'f' ? 'fi' : s.n); if (mia) hechas.set(s, d); return d; };
  const rayas = (s, w) => s.y === 'r' ? [w * 2.6, w * 2.6] : s.y === 'p' ? [.01, w * 2.1] : [];      // tipo de línea: llena, fina, rayas o puntos
  function trazar(el, s, ps = puntos(s)) {
    if (s.t === 'h') { el.setAttribute('class', 'h'); el.setAttribute('d', linea(ps)); el.style.stroke = color(s.c); el.style.strokeWidth = s.w; if (s.a) el.style.opacity = s.a; if (s.n === 'ch') el.style.strokeLinecap = 'butt'; }
    else if (s.t === 't') { el.setAttribute('class', 'cin' + (vistas.has(s.i) ? ' ab' : '')); el.setAttribute('d', linea([ps[0], ps.at(-1)])); el.style.stroke = color(s.c); el.style.strokeWidth = s.w; }
    else if (s.t === 'o') { el.setAttribute('class', 'o'); el.setAttribute('d', linea(ps)); el.style.stroke = color(s.c); el.style.strokeWidth = s.w + 5; }
    else if ((s.n === 'bol' || s.n === 'lap') && s.t !== 'g') { const w = s.w * (s.n === 'lap' ? .9 : .75); el.setAttribute('class', s.n); if (s.n === 'lap' && s.a) el.style.opacity = s.a;
      if (s.y === 'f') { el.setAttribute('d', silueta(s, ps)); el.style.fill = color(s.c); } else { el.setAttribute('d', linea(ps)); el.style.stroke = color(s.c); el.style.strokeWidth = w; if (s.y) el.style.strokeDasharray = rayas(s, w).map(f2).join(' '); } }
    else { el.setAttribute('d', silueta(s, ps)); el.style.fill = s.t === 'g' ? 'url(#arcoiris)' : color(s.c); }
  }
  const capa = s => ({ h: 0, t: 2 })[s.t] ?? 1;                // resaltador abajo, cinta encima de todo
  const nodo = k => document.querySelector(`[data-ink="${CSS.escape(k)}"]`);
  function pintar(k, b = nodo(k)) {
    if (!b) return;
    let svg = b.querySelector(':scope>.ink');
    if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'ink'); svg.setAttribute('aria-hidden', 'true'); svg.append(document.createElementNS(NS, 'g')); b.append(svg); }
    if (b.classList.contains('pag')) { crecer(b, k); hoja(b, true); }
    svg.firstChild.replaceChildren(...de(k).filter(ve).sort((x, y) => capa(x) - capa(y)).flatMap(s => {
      const p = document.createElementNS(NS, 'path'), q = [p]; p.dataset.i = s.i; trazar(p, s);
      if (s.t === 'o') { const d = p.cloneNode(); d.setAttribute('class', 'oi'); d.style.stroke = ''; d.style.strokeWidth = s.w + 2.4; q.push(d); }
      if (s.n === 'lap' && (s.t === 'p' || !s.t) && !'rp'.includes(s.y || '-')) { const d = p.cloneNode(); d.setAttribute('class', 'lap grano'); if (s.y === 'f') { d.setAttribute('d', linea(puntos(s))); d.style.fill = ''; d.style.stroke = color(s.c); } if (s.a) d.style.opacity = Math.min(1, s.a * 1.1); d.style.strokeWidth = s.w * (s.y === 'f' ? .3 : .55); q.push(d); }
      if (elegidos.some(e => e.i === s.i)) q.forEach(x => x.classList.add('sl')); return q; }));
    A?.alPintar(k, b);
  }
  const junto = b => varias() && !!b.closest('#izq');           // la hoja izquierda va unida a las lecturas
  let alta = 0; const pantalla = () => alta = Math.max(alta, innerHeight);
  function crecer(b, k) { let y = 0; de(k).forEach(s => puntos(s).forEach(p => { if (p[1] > y) y = p[1]; })); y = Math.max(y, A?.fondo(k) || 0); const an = b.classList.contains('ancha') || junto(b); b.style.minHeight = Math.max(an ? 420 : Math.max(900, 2.5 * pantalla()), y + (an ? 260 : Math.max(500, 2 * pantalla()))) + 'px'; hueco(b); }   // siempre queda hoja libre abajo
  const glosa = (b, k) => { b.classList.toggle('glosa', !!k); if (k) { b.dataset.ink = k; pintar(k, b); medir(); } else b.removeAttribute('data-ink'); };   // lo dibujado sobre los pasajes y los Padres de un versículo
  const bloque = (b, k) => { b.dataset.ink = k; pintar(k, b); };
  const pintarTodo = () => { document.querySelectorAll('[data-ink]').forEach(b => pintar(b.dataset.ink, b)); marco(); };
  // ----- lo elegido con el lazo: un marco con un asa en la esquina para agrandarlo o achicarlo y otra arriba para girarlo; con dos dedos, las dos cosas -----
  const ASA = 26;
  function marco(oculto) {
    const sv = document.querySelector('#lazo'); if (!sv) return; let m = sv.querySelector('.marco'); const c = !oculto && cuantos() && cajaElegidos();
    if (!c) { m?.remove(); return; }
    if (!m) { m = document.createElementNS(NS, 'g'); m.setAttribute('class', 'marco'); m.innerHTML = '<rect class="caja"/><circle class="asa" r="9"/><line class="palo"/><g class="gira"><circle class="asa" r="14"/><path d="M5.500 -3.500A6.500 6.500 0 1 0 6.500 1.500M6 -7.500V-3H1.500"/></g>'; sv.append(m); }
    const [r, a, l, g] = m.children, q = asaGira(c); r.setAttribute('x', c.l); r.setAttribute('y', c.t); r.setAttribute('width', c.r - c.l); r.setAttribute('height', c.b - c.t); a.setAttribute('cx', c.r); a.setAttribute('cy', c.b);
    l.setAttribute('x1', q[0]); l.setAttribute('x2', q[0]); l.setAttribute('y1', q[2]); l.setAttribute('y2', q[1]); g.setAttribute('transform', `translate(${q[0]} ${q[1]})`); [l, g].forEach(x => { x.style.display = elegidos.length ? '' : 'none'; });   // solo la letra a mano se gira
  }
  // El asa de girar va arriba del marco; si ahí no se ve, abajo.
  const asaGira = c => { const r = A.$('main').getBoundingClientRect(), x = Math.max(r.left + 20, Math.min(r.right - 20, (c.l + c.r) / 2)); return c.t - 54 > r.top ? [x, c.t - 36, c.t] : [x, Math.min(r.bottom - 20, c.b + 36), c.b]; };
  const enGira = e => { const c = elegidos.length && cajaElegidos(); if (!c) return null; const q = asaGira(c); return Math.hypot(e.clientX - q[0], e.clientY - q[1]) < ASA ? c : null; };
  const recto = a => { const v = Math.round(a / 90) * 90; return Math.abs(a - v) < 4 ? v : a; };      // cerca de derecho, se endereza solo
  const enAsa = e => { const c = cuantos() && cajaElegidos(); return c && Math.hypot(e.clientX - c.r, e.clientY - c.b) < ASA ? c : null; };
  function verEscala(ax, ay, f, a = 0) {          // mientras se arrastra: solo se ve, todavía no se guarda
    document.querySelectorAll('.ink .sl').forEach(p => { const b = p.closest('[data-ink]'), s = escala(b), q = b.getBoundingClientRect(), x = (ax - q.left) / s, y = (ay - q.top) / s;
      p.setAttribute('transform', `translate(${x} ${y}) rotate(${a}) scale(${f}) translate(${-x} ${-y})`); });
    cosas.forEach(id => { const n = A.cosas.nodo(id); if (!n) return; if (!medidas.has(id)) medidas.set(id, n.getBoundingClientRect()); const r = medidas.get(id), z = escala(n.closest('[data-ink]')), [l, t] = esquina(r, ax, ay, f, a); n.style.transformOrigin = '0 0'; n.style.transform = `translate(${(l - r.left) / z}px,${(t - r.top) / z}px) scale(${f})`; });
  }
  // Los textos y las imágenes quedan siempre derechos: al girar, van con lo demás pero no se tuercen.
  const medidas = new Map(), esquina = (r, ax, ay, f, a) => { const w = r.width / 2, h = r.height / 2, x = r.left + w - ax, y = r.top + h - ay, g = a * Math.PI / 180, si = Math.sin(g) * f, co = Math.cos(g) * f; return [ax + x * co - y * si - w * f, ay + x * si + y * co - h * f]; };
  const quietas = () => { medidas.clear(); cosas.forEach(id => { const n = A.cosas.nodo(id); if (n) n.style.transform = ''; }); };
  function escalar(ax, ay, f, a = 0) {
    const cajas = new Map(medidas); quietas();
    if (!f || Math.abs(f - 1) < .01 && Math.abs(a % 360) < .5) { document.querySelectorAll('.ink .sl').forEach(p => p.removeAttribute('transform')); return marco(); }
    const si = Math.sin(a * Math.PI / 180) * f, co = Math.cos(a * Math.PI / 180) * f, ks = [...new Set(elegidos.map(e => e.k))]; A.recordar(antesDe(ks));
    cosas.forEach(id => { const r = cajas.get(id) || A.cosas.nodo(id)?.getBoundingClientRect(); if (r) A.cosas.agrandar(id, ...esquina(r, ax, ay, f, a), f); });
    mover((s, b) => { const z = escala(b), q = b.getBoundingClientRect(), x = (ax - q.left) / z, y = (ay - q.top) / z;
      return { ...suelto(s), w: s.w * f, p: escribir(puntos(s).map(p => [x + (p[0] - x) * co - (p[1] - y) * si, y + (p[0] - x) * si + (p[1] - y) * co, p[2]]), s.e) }; });
    marco();
  }
  const tope = f => Math.min(6, Math.max(.15, f));
  const escala = b => b.classList.contains('mano') ? b.getBoundingClientRect().width / ANCHO_NOTA : b.classList.contains('glosa') ? baseGlosa(b) * zVers(b.closest('section')) : b.classList.contains('pag') ? b.getBoundingClientRect().width / anchoDe(b) : zoom;
  function medir() {                       // las notas a mano se agrandan o achican enteras con la columna
    document.querySelectorAll('.glosa').forEach(b => b.querySelector(':scope>.ink>g')?.setAttribute('transform', `scale(${baseGlosa(b)})`));
    document.querySelectorAll('.mano').forEach(b => { const s = b.offsetWidth / ANCHO_NOTA; if (!s) return; b.style.height = b.dataset.alto * s + 'px'; b.style.backgroundSize = `100% ${34 * s}px`; b.style.backgroundPosition = `0 ${33 * s}px`; b.querySelector('.ink>g').setAttribute('transform', `scale(${s})`); });
  }
  const util = c => { const e = getComputedStyle(c); return c.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight); };
  const varias = () => A && A.$('main').clientWidth >= 700, PARTES = { izq: 1, centro: 1.7, der: 1.1 };
  // Cuánto se agranda una hoja de los costados con las letras al 100 %. Si la columna del medio se angosta, la hoja gana lugar en vez de agrandarse.
  function base(c) { return varias() ? Math.min(A.$('main').clientWidth * PARTES[c.id] / 3.8 - relleno(c), normal(c)) / ANCHO_PAG : util(c) / ANCHO_PAG; }
  // Columnas minimizadas: las que quedan se agrandan hasta una vez y media, y si sobra lugar la hoja gana papel a la derecha.
  let altoC = 0; const TIRA = 44, MAXIMO = 1.5, cerradas = () => varias() ? pref.cols || [] : [];
  const relleno = c => { const e = getComputedStyle(c); return parseFloat(e.paddingLeft) + parseFloat(e.paddingRight); };
  const pideDe = b => { const k = b.dataset.ink; return Math.max(ANCHO_PAG, A.texto(b) || 0, ...de(k).filter(s => !s.u).flatMap(s => puntos(s).map(p => Math.min(p[0] - 20, 700))), A.ancho(k)); };
  // La izquierda y las lecturas son una sola cosa: el mismo aumento y el mismo desplazamiento. Lo que ganan o pierden las dos se lo pasan a la derecha.
  // Más allá del 100 % crecen de verdad: si no entran, la página se desplaza también hacia los costados, y las tres columnas crecen parejas.
  const CHICO = .2, GRANDE = 4, entre = t => Math.min(GRANDE, Math.max(CHICO, t));
  // La derecha tiene su propio tamaño; la izquierda y las lecturas comparten el otro.
  const tamDe = id => id === 'der' ? pref.tamD || pref.tam : pref.tam;
  function par(cs, t = pref.tam, tD = 1) {
    const m = A.$('main').clientWidth, M = m - TIRA * cs.length, pc = relleno(A.$('#centro')), pi = relleno(A.$('#der')), d = cs.includes('der') ? 0 : PARTES.der;
    const n = Math.max(Math.floor((m / 3.8 - pi) / Math.min(1.5, (m * 1.7 / 3.8 - pc) / ANCHO)), Math.min(ANCHO, pideDe(A.$('#izq .pag'))));
    const P1 = pc + pi + Math.min(1, t) * (M * 2.7 / (2.7 + d) - pc - pi), z = Math.min(2, (P1 - pc - pi) / (ANCHO + n)) * Math.max(1, t), P = Math.round(Math.max(P1, z * (ANCHO + n) + pc + pi)), centro = Math.round(ANCHO * z + pc);
    return { n, z, centro, izq: P - centro, der: d ? Math.max(M - P, Math.round((M - P1) * Math.max(1, tD))) : 0, pi };
  }
  function normal(c) { const q = par([], 1); return q[c.id] - q.pi; }        // el ancho útil que tendría con las tres columnas abiertas y las letras al 100 %
  function util1(c) {                      // el que tiene con las columnas que hay abiertas y las letras al 100 %
    const cs = cerradas(), m = A.$('main').clientWidth, ab = Object.keys(PARTES).filter(x => !cs.includes(x));
    return (ab.includes('izq') && ab.includes('centro') ? par(cs, 1)[c.id] : (m - TIRA * cs.length) * PARTES[c.id] / ab.reduce((n, x) => n + PARTES[x], 0)) - relleno(c);
  }
  const aumento = () => par([]).z;
  const veces = c => cerradas().length && c.id === 'der' && util(c) > 0 || cerradas().includes('centro') && util(c) > 0 ? Math.min(MAXIMO, Math.max(1, util1(c) / normal(c))) : 1;
  const baseGlosa = b => { const s = b.closest('section'); return s.id === 'izq' && varias() ? (A.$('main').clientWidth / 3.8 - relleno(A.$('#der'))) / ANCHO_PAG : base(s); };   // la ventana de referencias no cambia de tamaño con las columnas
  // El aumento de las tarjetas de los costados y de la ventana de referencias: la ventana crece hasta donde entra en la pantalla.
  // Una hoja maximizada llena el ancho aunque lo escrito sea ancho, sin pasar de una vez y media la letra de siempre.
  const llena = (c, re) => { const n = normal(c) / re, k = veces(c); return k > 1 ? Math.max(n * k, Math.min(n * util1(c) / normal(c), base(c) * MAXIMO)) : n; };
  const zVers = s => { if (!varias() || s.id !== 'izq') return tamDe(s.id) * veces(s); const m = A.$('main').clientWidth, a = Math.max(300, m / 3.8 + 2) - 32; return Math.max(.5, Math.min(1.5, (m - 48) / a, pref.tam)); };
  const renglon = b => +b.dataset.re || anchoDe(b);   // hasta dónde llega el renglón: no cambia al maximizar
  function columnas(cs) { pref.cols = cs; guardarPref(); ajustar(); }
  // El navegador redondea el alto de cada renglón a puntos de la pantalla, y cada tamaño lo redondea distinto: en un texto largo la letra se
  // corría respecto de lo dibujado. Por eso la hoja se arma siempre a un mismo tamaño y se agranda o achica entera, como una foto.
  const FIJO = 1.36;                       // el que menos se aparta de las medidas justas en la tablet
  function aumentar(b, z) { b.dataset.z = z; b.style.zoom = FIJO; b.style.transformOrigin = '0 0'; b.style.transform = `scale(${z / FIJO})`; hueco(b); }
  function hueco(b) { const q = +b.dataset.z / FIJO - 1; if (q !== q) return; b.style.marginBottom = b.offsetHeight * q + 'px'; b.style.marginRight = b.offsetWidth * q + 'px'; }   // el lugar que ocupa ya agrandada
  const altoHojas = new ResizeObserver(xs => xs.forEach(x => hueco(x.target)));
  function hoja(b, quieta) {
    const c = b.parentNode, w = util(c), ancha = b.classList.contains('ancha'); if (w <= 0) return;
    if (ancha) { aumentar(b, varias() ? zoom : Math.min(1.5, w / ANCHO) * pref.tam); return; }
    const tt = tamDe(c.id);
    const t = A.texto(b), v = varias(), uno = pideDe(b), re = v && junto(b) ? Math.max(uno, par([]).n) : Math.round(Math.max(uno, v ? normal(c) / base(c) : ANCHO_PAG)),   // el renglón de siempre, con las tres columnas abiertas
      une = v && junto(b) && !cerradas().includes('centro') && re * zoom <= w + 8, z = une ? zoom : v ? llena(c, re) * tt : w / re * tt, an = Math.max(re, une ? Math.floor(w / zoom) : Math.round(w / z));
    const que = b.dataset.ink + ' ' + (t || 0); if (quieta && !une && b.dataset.que === que && uno > +b.dataset.re && uno <= +b.dataset.an) return;   // si escribe más a la derecha y hay papel, la hoja no cambia de tamaño bajo el lápiz
    b.dataset.que = que;
    b.dataset.an = an; b.dataset.re = re; b.style.width = an + 'px'; aumentar(b, une || !v ? z : w / an);   // unida: el mismo aumento que las lecturas, así cada nota sigue a la altura de su texto
    b.querySelector('.ed').style.width = t ? t + 'px' : an > re ? re + 'px' : '';   // con algo dibujado, los renglones no se mueven
  }
  function ajustar() {                     // la hoja siempre mide 420: así los renglones no cambian al girar la tablet
    const m = A.$('main'), v = varias(), tam = Math.min(1, pref.tam), pad = v ? A.$('#centro').clientWidth - util(A.$('#centro')) : 0, cs = cerradas(), ab = Object.keys(PARTES).filter(x => !cs.includes(x)), sola = v && ab.join() === 'centro';
    const M = m.clientWidth - TIRA * cs.length, suma = ab.reduce((n, x) => n + PARTES[x], 0); ['izq', 'centro', 'der'].forEach(x => document.body.classList.toggle('sin-' + x, cs.includes(x)));
    m.style.setProperty('--c', v && tam < 1 ? Math.round((M * 1.7 / suma - pad) * tam + pad) + 'px' : (1.7 * Math.max(1, pref.tam)).toFixed(2) + 'fr'); m.style.setProperty('--tam', tam);
    const dos = v && ab.includes('izq') && ab.includes('centro') ? par(cs, pref.tam, tamDe('der')) : null;
    const an = dos ? { izq: ab.includes('der') ? dos.izq + 'px' : 'minmax(0,1fr)', centro: dos.centro + 'px', der: 'minmax(0,1fr)' } : { izq: 'minmax(0,1fr)', centro: sola ? 'minmax(0,1fr)' : `minmax(0,${m.style.getPropertyValue('--c')})`, der: 'minmax(0,1.1fr)' };
    const mayor = Math.max(...ab.map(tamDe)) > 1;
    if (dos && mayor) Object.assign(an, { izq: Math.max(dos.izq, M - dos.centro - dos.der) + 'px', der: dos.der + 'px' });
    const zs = v && !dos && ab.includes('centro') && pref.tam > 1 ? Math.min(1.5, (M * PARTES.centro / suma - pad) / ANCHO) * pref.tam : 0;   // agrandada, con alguna columna minimizada
    if (v && !dos && mayor) {
      if (ab.includes('centro')) { const wc = Math.round(zs ? Math.max(ANCHO * zs + pad, M * PARTES.centro / suma) : (M * PARTES.centro / suma - pad) * tam + pad); an.centro = wc + 'px'; an.der = Math.max(M - wc, Math.round(M * PARTES.der / suma * tamDe('der'))) + 'px'; if (sola) an.centro = Math.max(M, wc) + 'px'; }
      else ab.forEach(x => { an[x] = Math.round(M * Math.max(1, tamDe(x)) * PARTES[x] / suma) + 'px'; });
    }
    document.body.classList.toggle('ampliada', mayor);
    document.body.style.setProperty('--cols', Object.keys(an).map(x => cs.includes(x) ? TIRA + 'px' : an[x]).join(' '));
    const c = document.querySelector('#centro'), e = getComputedStyle(c), w = c.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight);
    if (w > 0) { zoom = dos ? dos.z : zs ? zs : sola ? Math.min(w / ANCHO, 1.5 * pref.tam) : Math.min(1.5, w / ANCHO) * (v ? 1 : pref.tam); const ho = document.querySelector('#hoja'); aumentar(ho, zoom); ho.style.marginLeft = Math.max(0, (w - ANCHO * zoom) / 2) / FIJO + 'px'; m.style.setProperty('--z', zoom); }
    else if (v) zoom = aumento();
    document.querySelectorAll('.pag').forEach(b => hoja(b)); const pi = document.querySelector('#izq .pag'), si = pi.parentNode, solaI = v && w <= 0 && pi.offsetWidth;
    if (w > 0) altoC = c.offsetHeight / zoom; if (solaI) m.style.setProperty('--z', pi.dataset.z); si.style.minHeight = solaI ? Math.max(3 * m.clientHeight, altoC * pi.dataset.z) + 'px' : '';   // sin las lecturas, la izquierda sigue igual de larga
    document.querySelector('#cols').style.paddingRight = m.offsetWidth - m.clientWidth + 'px';
    dispatchEvent(new Event('lectio:tam'));
    document.querySelectorAll('.vers').forEach(x => { const s = x.closest('section'), z = zVers(s); x.style.zoom = z; x.style.width = z !== 1 && !(v && s.id === 'izq') ? (v ? normal(s) : util(s)) + 'px' : ''; }); medir();
  }

  // ----- guardado: hasta 60 KB por documento -----
  const relojes = new Map();
  function guardarYa(k) {
    clearTimeout(relojes.get(k)); relojes.delete(k);
    const partes = [[]]; let n = 0;
    de(k).forEach(s => { const l = s.p.length + 90; if (n + l > MAX && partes.at(-1).length) { partes.push([]); n = 0; } partes.at(-1).push(s); n += l; });
    for (let i = 0; ; i++) {
      const id = `ink-${k}-${i}`, viejo = A.store.get(id), s = partes[i];
      if (!s?.length) { if (!viejo) break; A.guardar(id, null); continue; }
      if (viejo && viejo.s.length === s.length && viejo.s.every((x, j) => x === s[j])) continue;
      A.guardar(id, { b: k, n: i, s });
    }
  }
  function poner(k, ss) { if (ss.length && !de(k).length) A.fijar(k); tinta.set(k, ss); pintar(k); clearTimeout(relojes.get(k)); relojes.set(k, setTimeout(() => guardarYa(k), 700)); }
  const vaciar = () => [...relojes.keys()].forEach(guardarYa);
  function cargar() { const xs = [...A.store].filter(([id]) => id.startsWith('ink-')).map(([, d]) => d).sort((a, b) => a.n - b.n); xs.forEach(d => tinta.set(d.b, [...de(d.b), ...d.s])); }

  // ----- gestos -----
  const local = (b, e) => { const r = b.getBoundingClientRect(), s = escala(b); return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; };
  const presion = e => e.pointerType === 'pen' && e.pressure ? e.pressure : .5;
  function bloqueDe(e) {
    const b = e.target.closest('[data-ink]'); if (b) return b;
    const lado = e.target.closest('#izq,#der'); if (lado) { const p = e.target.closest('.panel'); return p ? p.querySelector('.glosa') : lado.querySelector('.pag'); }
    if (!e.target.closest('#centro')) return null; return cercano(e.clientY);
  }
  function cercano(cy) {
    let mejor = null, d = 1e9; document.querySelectorAll('#centro [data-ink]:not(.mano)').forEach(x => { const r = x.getBoundingClientRect(), y = Math.max(r.top - cy, cy - r.bottom, 0); if (y <= d) { d = y; mejor = x; } });
    return mejor;
  }
  const guardaAntes = k => { if (!gesto.antes.has(k)) gesto.antes.set(k, de(k)); };
  function borrar(e) {
    const radio = pref.goma / 2;
    document.querySelectorAll('[data-ink]').forEach(b => {
      const k = b.dataset.ink, ss = de(k); if (pref.solo && !ss.some(s => s.t === pref.solo)) return; if (!ss.length || !b.getBoundingClientRect().width) return;
      const [x, y] = local(b, e), r = radio / escala(b); let cambio = false; const queda = [];
      ss.forEach(s => {
        if (!ve(s) || (pref.solo && s.t !== pref.solo)) return queda.push(s);
        const ps = puntos(s), R = r + s.w / 2, cerca = (a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y) < R; };
        if (!ps.some((p, i) => cerca(p, ps[i + 1] || p))) return queda.push(s);
        cambio = true; if (pref.borra !== 'zona' || s.t === 't') return;
        let tramo = []; const cierra = () => { if (tramo.length > 1) queda.push({ ...s, i: nuevoId(), p: escribir(tramo, s.e) }); tramo = []; };
        ps.forEach((p, i) => { const q = ps[i + 1] || p, m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3));
          for (let j = 0; j < (i === ps.length - 1 ? 1 : m); j++) { const z = [p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m, p[2]]; Math.hypot(z[0] - x, z[1] - y) < R ? cierra() : tramo.push(z); } });
        cierra();
      });
      if (cambio) { const u = pref.borra === 'zona' ? [] : ss.filter(s => s.u && !queda.includes(s)).map(s => s.u); guardaAntes(k); poner(k, queda); if (u.length) hermanos(u).forEach(([j, xs]) => { guardaAntes(j); poner(j, de(j).filter(s => !xs.includes(s))); }); }
    });
  }
  function borrarHasta(g, e) {             // sin saltos aunque el lápiz vaya rápido
    const [x, y] = g.p, dx = e.clientX - x, dy = e.clientY - y, n = Math.max(1, Math.min(16, Math.ceil(Math.hypot(dx, dy) / Math.max(3, pref.goma * .4)))); g.p = [e.clientX, e.clientY];
    for (let i = 1; i <= n; i++) borrar({ clientX: x + dx * i / n, clientY: y + dy * i / n });
  }
  // ----- grupos: lo agrupado se elige, se mueve y se agranda junto -----
  function conGrupos() {
    const gs = new Set(losGr().filter(Boolean)); if (!gs.size) return;
    A.cosas.delGrupo(gs).forEach(id => { if (!cosas.includes(id)) cosas.push(id); });
    [...tinta].forEach(([k, ss]) => ss.forEach(s => { if (s.gr && gs.has(s.gr) && ve(s) && !elegidos.some(x => x.i === s.i)) elegidos.push({ k, i: s.i }); }));
  }
  const losGr = () => [...elegidosDe().map(s => s.gr || ''), ...cosas.map(id => A.store.get(id)?.gr || '')], grupoDe = () => { const gs = new Set(losGr()); return gs.size === 1 && !gs.has('') ? [...gs][0] : null; };
  function agrupar(si) {
    if (!cuantos()) return A.avisar('Primero rodeá con el lazo lo que querés agrupar');
    if (si && cuantos() < 2) return A.avisar('Para agrupar, rodeá dos o más cosas');
    A.recordar(antesDe());
    const g = si ? 'g' + nuevoId() : null; mover(s => { const { gr, ...r } = s; return g ? { ...r, gr: g } : r; }); cosas.forEach(id => { const { gr, ...d } = A.store.get(id) || {}; if (d.t) A.guardar(id, g ? { ...d, gr: g } : d); });
    A.contexto(); A.avisar(si ? 'Agrupado: ahora se elige, se mueve y se agranda junto' : 'Desagrupado');
  }
  const hermanos = us => [...tinta].map(([k, ss]) => [k, ss.filter(s => s.u && us.includes(s.u))]).filter(x => x[1].length);   // las partes de un trazo que pasa de una columna a otra
  const cajaElegidos = () => { const rs = [...document.querySelectorAll('.ink .sl,.objs>.sl')].map(p => p.getBoundingClientRect()).filter(r => r.width || r.height); return rs.length ? { l: Math.min(...rs.map(r => r.left)) - 14, t: Math.min(...rs.map(r => r.top)) - 14, r: Math.max(...rs.map(r => r.right)) + 14, b: Math.max(...rs.map(r => r.bottom)) + 14 } : null; };
  const cuantos = () => elegidos.length + cosas.length, antesDe = (ks = [...new Set(elegidos.map(e => e.k))]) => [...ks.map(k => ['ink:' + k, de(k)]), ...cosas.map(id => ['doc:' + id, A.store.get(id)])];
  const verCosas = () => document.querySelectorAll('.objs>.obj').forEach(n => n.classList.toggle('sl', cosas.includes(n.dataset.id)));
  const soltar = () => { sinFantasma(); if (cuantos()) { elegidos = []; cosas = []; pintarTodo(); verCosas(); A.contexto(); } marco(); };
  // ----- llevar cosas de una columna a otra -----
  // Al pasar conservan sus medidas de hoja, así quedan como si se hubieran hecho ahí. Si no entran a lo ancho, se achican lo justo.
  const zonaDe = b => (b.closest('.panel') ? 'panel ' : '') + b.closest('main>section').id;
  const dondeEsta = () => { const s = new Set([...elegidos.map(e => nodo(e.k)), ...cosas.map(id => A.cosas.nodo(id))].filter(Boolean).map(b => b.closest('main>section').id)); return s.size === 1 ? [...s][0] : ''; };
  function papel(b) {                      // desde dónde y hasta dónde hay hoja, en medidas de ese bloque
    if (b.classList.contains('pag')) return [0, anchoDe(b)]; const q = b.getBoundingClientRect(), z = escala(b), h = b.closest('#hoja')?.getBoundingClientRect(); return h ? [(h.left - q.left) / z, (h.right - q.left) / z] : [0, q.width / z];
  }
  function destino(x, y, zona) {           // el bloque que hay debajo de ese punto
    const e = document.elementsFromPoint(x, y).find(n => n.closest('main') || n.closest('.ui')), s = e?.closest('main>section'); if (!s) return null;
    if (e.closest('.panel') && zona === 'panel ' + s.id) return s.querySelector('.glosa'); if (s.id !== 'centro') return s.querySelector('.pag');
    return e.closest('[data-ink]:not(.mano)') || cercano(y);
  }
  function tomar() {                       // lo elegido, con su lugar en la pantalla
    const c = cajaElegidos(); if (!c) return null; const bs = new Map(), medir1 = b => { if (!bs.has(b)) { const q = b.getBoundingClientRect(); bs.set(b, { l: q.left, t: q.top, z: escala(b) }); } return bs.get(b); };
    const ss = elegidos.map(e => ({ k: e.k, b: nodo(e.k), s: de(e.k).find(s => s.i === e.i) })).filter(x => x.b && x.s && x.b.getBoundingClientRect().width).map(x => ({ ...x, ...medir1(x.b) }));
    const os = cosas.map(id => ({ id, n: A.cosas.nodo(id) })).filter(x => x.n).map(({ id, n }) => ({ id, k: n.closest('[data-ink]').dataset.ink, r: n.getBoundingClientRect(), z: escala(n.closest('[data-ink]')) }));
    const zs = [...ss.map(x => x.z), ...os.map(x => x.z)]; return zs.length ? { c: { l: c.l + 14, t: c.t + 14, r: c.r - 14, b: c.b - 14 }, ss, os, z: zs[0] } : null;
  }
  function plan(m, b, x, y, x0, y0) {      // cómo queda en el bloque b si el punto x0,y0 va a parar a x,y
    const q = b.getBoundingClientRect(), z = escala(b), [a, h] = papel(b), w = (m.c.r - m.c.l) / m.z, f = Math.min(1, (h - a) / (w || 1)), X = Math.max(a, Math.min(h - w * f, (x - q.left) / z + (m.c.l - x0) / m.z * f)), Y = (y - q.top) / z + (m.c.t - y0) / m.z * f;
    return { b, f, X, Y: b.classList.contains('pag') ? Math.max(0, Y) : Y, l: q.left, t: q.top, z };
  }
  function dejar(m, p) {
    const K = p.b.dataset.ink, u = p.f / m.z, va = (x, y) => [p.X + (x - m.c.l) * u, p.Y + (y - m.c.t) * u], ids = new Set(m.ss.map(x => x.s.i)), ks = [...new Set([...m.ss.map(x => x.k), ...(m.ss.length ? [K] : [])])];
    elegidos = m.ss.map(x => ({ k: x.k, i: x.s.i })); cosas = m.os.map(x => x.id); A.recordar(antesDe(ks));
    const nuevos = m.ss.map(x => ({ ...suelto(x.s), w: Math.round(x.s.w * x.z * u * 100) / 100, p: escribir(puntos(x.s).map(q => [...va(x.l + q[0] * x.z, x.t + q[1] * x.z), q[2]]), x.s.e) }));
    elegidos = nuevos.map(s => ({ k: K, i: s.i })); ks.filter(k => k !== K).forEach(k => poner(k, de(k).filter(s => !ids.has(s.i)))); if (nuevos.length) poner(K, [...de(K).filter(s => !ids.has(s.i)), ...nuevos]);
    m.os.forEach(o => A.cosas.mudar(o.id, p.b, ...va(o.r.left, o.r.top), o.z * u, papel(p.b)[1])); verCosas();
  }
  // Mientras se lleva, lo elegido se dibuja encima de las tres columnas.
  let sombra = null; const sinFantasma = () => { sombra?.remove(); sombra = null; document.body.classList.remove('llevando'); };
  function fantasma() {
    sinFantasma(); const m = A.$('main').getBoundingClientRect(), d = sombra = document.createElement('div'), i = document.createElement('div'), sv = document.createElementNS(NS, 'svg'); d.id = 'fantasma'; d.style.clipPath = `inset(${m.top}px ${Math.max(0, innerWidth - m.right)}px ${Math.max(0, innerHeight - m.bottom)}px ${m.left}px)`;
    cosas.forEach(id => { const n = A.cosas.nodo(id); if (!n) return; const r = n.getBoundingClientRect(), c = n.cloneNode(true); c.classList.remove('sl', 'on'); const e = document.createElement('div'), h = n.closest('.pag') ? FIJO : 1; c.style.cssText = `left:0;top:0;width:${n.offsetWidth}px;zoom:${h}`; e.style.cssText = `position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(${r.left}px,${r.top}px) scale(${escala(n.closest('[data-ink]')) / h})`; e.append(c); i.append(e); });
    elegidos.map(e => e.k).filter((k, j, xs) => xs.indexOf(k) === j).forEach(k => { const b = nodo(k), q = b?.getBoundingClientRect(); if (!q?.width) return; const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'ink2'); g.setAttribute('transform', `translate(${q.left} ${q.top}) scale(${escala(b)})`); g.append(...[...b.querySelectorAll(':scope>.ink .sl')].map(p => { const c = p.cloneNode(); c.classList.remove('sl'); return c; })); sv.append(g); });
    i.append(sv); d.append(i); document.body.append(d); document.body.classList.add('llevando');
  }
  // zona: de dónde sale. Dentro de su propia columna cada cosa sigue unida a lo suyo; en otra, pasa a ser de esa hoja.
  function llevar(g, x, y, siempre) {
    if (!sombra) { g.m = tomar(); if (!g.m) return; g.zona ||= zonaDe(g.b); fantasma(); }
    const b = destino(x, y, g.zona), p = g.plan = g.m && b && (siempre || zonaDe(b) !== g.zona) ? plan(g.m, b, x, y, g.x, g.y) : null, { l, t } = g.m.c;
    sombra.firstChild.style.transform = p ? `translate(${p.l + p.X * p.z}px,${p.t + p.Y * p.z}px) scale(${p.f * p.z / g.m.z}) translate(${-l}px,${-t}px)` : `translate(${x - g.x}px,${y - g.y}px)`;
  }
  // Una sola cosa, desde su ✥
  function llevarCosa(id, b, x, y) {
    const g = { b, x, y }; return { mueve: (X, Y) => { if (!sombra) { elegidos = []; cosas = [id]; verCosas(); } llevar(g, X, Y, true); }, deja: () => { const { m, plan: p } = g; sinFantasma(); if (m && p) dejar(m, p); cosas = []; verCosas(); return !!(m && p); }, corta: () => { sinFantasma(); cosas = []; verCosas(); } };
  }
  function columna(c) { if (!A.$('#' + c).clientHeight || cerradas().includes(c)) { A.$(`#tabs [data-t=${c}]`).click(); ajustar(); } return c; }   // si estaba minimizada o en otra pestaña, se abre
  function pasarA(c) {
    const m = tomar(); if (!m) return; columna(c); const r = A.$('main').getBoundingClientRect(), y = Math.max(r.top + (varias() ? 10 : 110), Math.min(r.bottom - 60, m.c.t)), b = c === 'centro' ? cercano(y) : A.$(`#${c} .pag`), q = b.getBoundingClientRect(), z = escala(b);
    if (herr === 'lazo') { sinFantasma(); dejar(m, plan(m, b, q.left + (papel(b)[0] + 8) * z, y, m.c.l, m.c.t)); marco(); A.contexto(); A.avisar('Pasado. Sigue elegido: arrastralo adonde quieras.'); }
    else { dejar(m, plan(m, b, q.left + (papel(b)[0] + 8) * z, y, m.c.l, m.c.t)); const id = cosas[0]; cosas = []; verCosas(); A.cosas.senalar(id); A.avisar('Pasado. Con ✥ lo movés adonde quieras.'); }
  }
  const pasarCosa = (id, c) => { elegidos = []; cosas = [id]; verCosas(); pasarA(c); };
  function mover(fn) {                     // cambia los trazos elegidos con el lazo
    const ks = [...new Set(elegidos.map(e => e.k))];
    ks.forEach(k => { const b = nodo(k); if (b) poner(k, de(k).map(s => elegidos.some(e => e.i === s.i) ? fn(s, b) : s).filter(Boolean)); });
  }
  function abajo(e) {
    if (herr === 'texto' || herr === 'leer' || gesto || (e.pointerType === 'touch' && !pref.dedo) || (e.pointerType === 'mouse' && e.button)) return;
    if (e.target.closest('button,a,input,textarea,select,form,.man,.esq') || herr === 'facil') return;
    if (herr === 'laser') { const el = document.createElementNS(NS, 'path'); el.setAttribute('class', 'las'); el.style.stroke = color(pref.laser.c); el.style.strokeWidth = pref.laser.w; document.querySelector('#lazo').append(el); gesto = { id: e.pointerId, h: 'laser', ps: [[e.clientX, e.clientY]], el, antes: new Map() }; hizo = true; abrir(false); el.setAttribute('d', linea(gesto.ps)); try { e.target.closest('main').setPointerCapture(e.pointerId); } catch {} return; }
    const b = bloqueDe(e); if (!b) return;
    if (!A.listo()) return A.avisar('Esperá a que carguen tus notas');
    const boton = e.pointerType === 'pen' && e.buttons & 34, h = boton ? 'borra' : herr;   // botón del lápiz: borra
    abrir(false); clearTimeout(relojAuto); A.ultimo(b);
    if (h === 'espacio' && !b.classList.contains('pag')) return A.avisar('El espacio se agrega en tus hojas');
    gesto = { id: e.pointerId, h, b, k: b.dataset.ink, antes: new Map() }; hizo = true;
    try { e.target.closest('main').setPointerCapture(e.pointerId); } catch {}
    if (h === 'borra') { gesto.p = [e.clientX, e.clientY]; return borrar(e); }
    if (h === 'lazo') {
      const c = cajaElegidos(), gira = enGira(e), asa = enAsa(e);
      if (gira) { const ax = (gira.l + gira.r) / 2, ay = (gira.t + gira.b) / 2; Object.assign(gesto, { h: 'girar', ax, ay, a0: Math.atan2(e.clientY - ay, e.clientX - ax), a: 0 }); marco(true); return; }
      if (asa) { const ax = asa.l + 14, ay = asa.t + 14; Object.assign(gesto, { h: 'escala', ax, ay, d0: Math.hypot(e.clientX - ax, e.clientY - ay) || 1, f: 1 }); marco(true); return; }
      if (c && e.clientX > c.l && e.clientX < c.r && e.clientY > c.t && e.clientY < c.b) { gesto.h = 'mover'; gesto.x = e.clientX; gesto.y = e.clientY; const s = dondeEsta(); if (s && s !== b.closest('main>section').id) gesto.b = nodo(elegidos[0]?.k) || A.cosas.nodo(cosas[0]); }
      else { soltar(); gesto.ps = [[e.clientX, e.clientY]]; }
      return;
    }
    if (h === 'espacio') { gesto.y = e.clientY; gesto.y0 = local(b, e)[1]; return guia(e.clientY); }
    gesto.s = nuevoTrazo(h); if (h === 'marca' && pref.marca.ajusta) { gesto.fit = renglonEn(e, b); if (gesto.fit) gesto.s.w = gesto.fit.w; } gesto.ps = [[...local(b, e), presion(e)]];
    const c = b.getBoundingClientRect(); gesto.r = [c.left, c.top, escala(b)]; gesto.lienzo = 'pgh'.includes(gesto.s.t) && gesto.s.t !== 'g' && gesto.s.n !== 'lap'; if (gesto.lienzo) abrirLienzo(gesto);
    else { gesto.el = document.createElementNS(NS, 'path'); const g = document.querySelector('#vivo g'), m = A.$('main').getBoundingClientRect(); g.parentNode.style.clipPath = `inset(${m.top}px 0 ${Math.max(0, innerHeight - m.bottom)}px 0)`; g.setAttribute('transform', `translate(${c.left} ${c.top}) scale(${gesto.r[2]})`); g.append(gesto.el); }
    enVivo(gesto);
  }
  // ----- mientras se dibuja: un lienzo encima de las tres columnas, a la resolución de la pantalla -----
  const cv = document.querySelector('#lienzo'), cx = cv.getContext('2d');
  function abrirLienzo(g) {
    const m = A.$('main').getBoundingClientRect(), d = devicePixelRatio || 1, w = Math.round(m.width * d), h = Math.round(m.height * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cv.style.cssText = `left:${m.left}px;top:${m.top}px;width:${m.width}px;height:${m.height}px;color:${color(g.s.c)}`; g.tono = getComputedStyle(cv).color; g.m = [d * g.r[2], d * (g.r[0] - m.left), d * (g.r[1] - m.top)];
  }
  const limpiar = () => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); };
  function enVivo(g) {
    if (!g.lienzo) return trazar(g.el, g.s, finales(g));
    const s = g.s, ps = finales(g, g.pronto), [z, x, y] = g.m; limpiar(); cx.setTransform(z, 0, 0, z, x, y);
    cx.setLineDash(s.n === 'bol' ? rayas(s, s.w * .75) : []);
    if (s.t === 'h' || (s.n === 'bol' && s.y !== 'f')) { cx.globalAlpha = s.t === 'h' ? s.a || .4 : 1; cx.strokeStyle = g.tono; cx.lineWidth = s.t === 'h' ? s.w : s.w * .75; cx.lineCap = s.n === 'ch' ? 'butt' : 'round'; cx.lineJoin = 'round'; cx.stroke(new Path2D(linea(ps))); cx.globalAlpha = 1; }
    else { cx.fillStyle = g.tono; cx.fill(new Path2D(silueta(s, ps))); }
  }
  // Un trazo que pasa de una columna a otra se guarda por partes, una en cada columna, unidas por el mismo u.
  function repartir(g, ps) {
    const cols = ['#izq', '#centro', '#der'].map(i => A.$(i)).filter(c => c.clientWidth), [l, t, z] = g.r; if (cols.length < 2 || varias() && g.b.closest('#ventana')) return [[g.k, g.s, ps]];   // lo que se escribe en la ventana queda en la ventana
    const rs = cols.map(c => c.getBoundingClientRect()), col = p => { const x = l + p[0] * z; let n = rs.findIndex(r => x < r.right); return n < 0 ? cols.length - 1 : n; }, casa = cols.findIndex(c => c.contains(g.b)), ns = ps.map(col);
    if (casa < 0 || ns.every(n => n === casa)) return [[g.k, g.s, ps]];
    const u = nuevoId(), o = []; let i = 0;
    while (i < ps.length) {
      let j = i; while (j + 1 < ps.length && ns[j + 1] === ns[i]) j++;
      const tramo = ps.slice(Math.max(0, i - 4), j + 5), c = cols[ns[i]], y = t + ps[i][1] * z; let b = g.b;
      if (ns[i] !== casa) { const gl = c.id === 'izq' && varias() ? null : c.querySelector('.glosa'), q = gl?.getBoundingClientRect(); b = c.id === 'centro' ? cercano(y) : q && y >= q.top && y <= Math.min(q.bottom, gl.closest('.panel').getBoundingClientRect().bottom) ? gl : c.querySelector('.pag'); }
      const r = b.getBoundingClientRect(), e = escala(b), q = b === g.b ? tramo : tramo.map(p => [(l + p[0] * z - r.left) / e, (t + p[1] * z - r.top) / e, p[2]]); o.push([b.dataset.ink, { ...g.s, i: nuevoId(), u, w: Math.round(g.s.w * z / e * 100) / 100 }, q]); i = j + 1;
    }
    return o;
  }
  function partir(ps) { const o = []; for (let i = 0; i < ps.length; i += 2400) o.push(ps.slice(i, i + 2404)); return o.length > 1 && o.at(-1).length < 5 ? o.slice(0, -1) : o; }   // un dibujo larguísimo va en varios trazos
  function nuevoTrazo(h) {
    const p = pref[lapiz()], t = h === 'marca' ? 'h' : h === 'cinta' ? 't' : h === 'forma' ? 'p' : pref.estilo || 'p', s = { i: nuevoId(), t, c: p.c, w: p.w, e: 100 };
    if (p.n && t !== 'o' && t !== 't') s.n = p.n; if (p.a && (t === 'h' ? p.a !== .4 : t === 'p' && p.n === 'lap')) s.a = p.a; if (p.y && t === 'p' && (p.n === 'bol' || p.n === 'lap')) s.y = p.y; return s;
  }
  function renglonEn(e, b) {               // el renglón de texto que está bajo el lápiz
    const p = document.caretPositionFromPoint?.(e.clientX, e.clientY), q = p ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY), n = p?.offsetNode || q?.startContainer; if (n?.nodeType !== 3 || !n.length || !b.contains(n)) return null;
    const r = document.createRange(), o = Math.min(p ? p.offset : q.startOffset, n.length - 1); r.setStart(n, o); r.setEnd(n, o + 1); const c = r.getBoundingClientRect(); if (!c.height || e.clientY < c.top - 6 || e.clientY > c.bottom + 6 || e.clientX < c.left - 60 || e.clientX > c.right + 60) return null;
    const z = escala(b); return { w: Math.round(c.height * 8.2 / z) / 10, y: (c.top + c.height * .52 - b.getBoundingClientRect().top) / z };
  }
  function finales(g, mas) {               // el trazo como va a quedar: pulido, derecho, o acomodado al renglón
    const a = g.ps[0], z = [...g.ps.at(-1)], l = Math.hypot(z[0] - a[0], z[1] - a[1]); if (!g.s || l < 4 || !(g.fit || (pref[lapiz()].recta && (g.h === 'pluma' || g.h === 'marca')))) return g.s?.t === 't' ? g.ps : pulir(mas?.length ? [...g.ps, ...mas] : g.ps, g.s);
    if (g.fit) return seguir([[a[0], g.fit.y, .5], [z[0], g.fit.y, .5]]); if (Math.abs(a[1] - z[1]) < l * .06) z[1] = a[1]; else if (Math.abs(a[0] - z[0]) < l * .06) z[0] = a[0]; return seguir([a, z]);
  }
  const seguir = vs => { const o = []; vs.slice(1).forEach((b, i) => { const a = vs[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let j = 0; j < n; j++) o.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, .5]); }); o.push([...vs.at(-1).slice(0, 2), .5]); return o; };
  let gota = null;                         // cuentagotas: el próximo toque en la hoja dice el color
  const gotero = f => { gota = f; };
  function colorEn(e) {
    let c = null, d = 1e9; document.querySelectorAll('[data-ink]').forEach(b => { const r = b.getBoundingClientRect(); if (!r.width || e.clientX < r.left - 9 || e.clientX > r.right + 9 || e.clientY < r.top - 9 || e.clientY > r.bottom + 9) return; const [x, y] = local(b, e), z = escala(b); de(b.dataset.ink).filter(ve).forEach(s => { const ps = puntos(s); ps.forEach((p, i) => { const n = (lejos([p, ps[i + 1] || p], x, y) - s.w / 2) * z; if (n < 9 && n <= d) { d = n; c = s.c; } }); }); }); if (c) return c;
    const hex = v => { const m = v.match(/^rgba?\((\d+), (\d+), (\d+)(, 0)?\)$/); return m && !m[4] ? '#' + m.slice(1, 4).map(n => (+n).toString(16).padStart(2, '0')).join('') : null; };
    if (e.target.nodeName === 'IMG') try { const r = e.target.getBoundingClientRect(), cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d'); g.drawImage(e.target, (e.clientX - r.left) / r.width * e.target.naturalWidth, (e.clientY - r.top) / r.height * e.target.naturalHeight, 1, 1, 0, 0, 1, 1); const [a, b, f] = g.getImageData(0, 0, 1, 1).data; return hex(`rgb(${a}, ${b}, ${f})`); } catch { return null; }
    const p = document.caretPositionFromPoint?.(e.clientX, e.clientY), q = p ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY), n = p?.offsetNode || q?.startContainer; if (n?.nodeType !== 3 || !n.data.trim()) return null;
    const t = getComputedStyle(n.parentNode).color; return t === getComputedStyle(document.body).color ? 'negro' : hex(t);
  }
  const elegidosDe = () => elegidos.map(e => de(e.k).find(s => s.i === e.i)).filter(Boolean);
  function estilar(x, tipos, primera) {    // cambia color, grosor o punta de lo rodeado con el lazo
    if (!elegidos.length) return; if (primera) A.recordar([...new Set(elegidos.map(e => e.k))].map(k => ['ink:' + k, de(k)]));
    mover(s => { const y = { ...s }; Object.entries(x).forEach(([c, v]) => { if (c === 'c' || (tipos.includes(s.t) && (c !== 'a' || s.t === 'h' || s.n === 'lap'))) y[c] = v; }); if (x.n !== undefined && y.t === 'o') y.t = 'p'; if (x.n !== undefined && x.n !== s.n) { delete y.y; if (y.t !== 'h') delete y.a; } return y; });
  }
  const guia = y => { const g = A.$('#guia'); g.hidden = y == null; if (y != null) { const r = gesto.b.getBoundingClientRect(); g.style.cssText = `left:${r.left}px;width:${r.width}px;top:${y}px`; } };
  const enBloque = (g, x) => [(x.clientX - g.r[0]) / g.r[2], (x.clientY - g.r[1]) / g.r[2], presion(x)];
  function mueve(e) {
    if (!gesto || e.pointerId !== gesto.id) return;
    const g = gesto;
    if (g.h === 'borra') return borrarHasta(g, e);
    if (g.h === 'laser') { g.ps.push([e.clientX, e.clientY]); return g.el.setAttribute('d', linea(g.ps)); }
    if (g.h === 'espacio') { g.n = Math.round((e.clientY - g.y) / escala(g.b) / 26); return guia(e.clientY); }
    if (g.h === 'escala') { g.f = tope(Math.hypot(e.clientX - g.ax, e.clientY - g.ay) / g.d0); return verEscala(g.ax, g.ay, g.f); }
    if (g.h === 'girar') { g.a = recto((Math.atan2(e.clientY - g.ay, e.clientX - g.ax) - g.a0) * 180 / Math.PI); return verEscala(g.ax, g.ay, 1, g.a); }
    if (g.h === 'mover') { g.dx = e.clientX - g.x; g.dy = e.clientY - g.y; if (!sombra && Math.hypot(g.dx, g.dy) < 3) return; marco(true); return llevar(g, e.clientX, e.clientY); }
    const evs = e.getCoalescedEvents?.() || []; (evs.length ? evs : [e]).forEach(x => {
      const p = g.h === 'lazo' ? [x.clientX, x.clientY] : enBloque(g, x), z = g.ps.at(-1);
      if (Math.hypot(p[0] - z[0], p[1] - z[1]) > (g.h === 'lazo' ? .8 : .3)) g.ps.push(p);
    });
    if (g.lienzo) g.pronto = (e.getPredictedEvents?.() || []).slice(0, 2).map(x => enBloque(g, x));   // se adelanta apenas al lápiz; no se guarda
    g.cuadro ||= requestAnimationFrame(() => { g.cuadro = 0; if (gesto !== g) return; g.h === 'lazo' ? document.querySelector('#lazo path').setAttribute('d', linea(g.ps) + 'Z') : enVivo(g); });
  }
  function arriba(e) {
    if (!gesto || e.pointerId !== gesto.id) return;
    const g = gesto; gesto = null; cancelAnimationFrame(g.cuadro); if (g.lienzo) requestAnimationFrame(() => { if (!gesto) limpiar(); }); g.el?.remove(); setTimeout(() => { hizo = false; }, 60);
    if (g.h === 'laser') { document.querySelector('#lazo').append(g.el); g.el.classList.add('ido'); return setTimeout(() => g.el.remove(), 1700); }
    if (g.h === 'espacio') { guia(); if (g.n) A.espacio(g.b, g.k, g.y0, g.n, g.y); return; }
    if (g.h === 'lazo') {
      document.querySelector('#lazo path').removeAttribute('d'); if (g.ps.length < 4) { const id = A.cosas.en(...g.ps[0]); if (!id) return; cosas = [id]; conGrupos(); pintarTodo(); verCosas(); marco(); return A.contexto(); }   // un toque elige el texto o la imagen de ahí
      const dentro = (x, y) => { let d = false; for (let i = 0, j = g.ps.length - 1; i < g.ps.length; j = i++) { const [a, b] = g.ps[i], [c, h] = g.ps[j]; if ((b > y) !== (h > y) && x < (c - a) * (y - b) / (h - b) + a) d = !d; } return d; };
      document.querySelectorAll('[data-ink]').forEach(b => { const r = b.getBoundingClientRect(), s = escala(b), k = b.dataset.ink; if (r.width) de(k).filter(ve).forEach(t => { const ps = puntos(t); if (ps.filter(p => dentro(r.left + p[0] * s, r.top + p[1] * s)).length > ps.length / 2) elegidos.push({ k, i: t.i }); }); });
      const us = elegidos.map(x => de(x.k).find(s => s.i === x.i)?.u).filter(Boolean); hermanos(us).forEach(([k, xs]) => xs.forEach(s => { if (!elegidos.some(x => x.i === s.i)) elegidos.push({ k, i: s.i }); }));
      cosas = A.cosas.dentro(dentro); conGrupos(); elegidos = elegidos.filter(x => !cosas.includes(x.k));   // lo de adentro de un dibujo va con su dibujo
      pintarTodo(); verCosas(); marco(); if (!cuantos()) return A.avisar('No hay nada tuyo ahí adentro');
      A.contexto(); if (pendiente) { const f = pendiente; pendiente = null; f(); } return;
    }
    if (g.h === 'escala') return escalar(g.ax, g.ay, g.f);
    if (g.h === 'girar') return escalar(g.ax, g.ay, 1, g.a);
    if (g.h === 'mover') { const m = g.m, p = g.plan, fue = !!sombra; sinFantasma(); if (!fue) return marco(); if (p) { dejar(m, p); return marco(); }
      A.recordar(antesDe()); cosas.forEach(id => A.cosas.correr(id, g.dx, g.dy)); verCosas(); mover((s, b) => { const z = escala(b); return { ...suelto(s), p: escribir(puntos(s).map(p => [p[0] + g.dx / z, p[1] + g.dy / z, p[2]]), s.e) }; }); return marco(); }
    else if (g.s) {
      const largo = Math.hypot(g.ps[0][0] - g.ps.at(-1)[0], g.ps[0][1] - g.ps.at(-1)[1]);
      if (g.s.t === 't') {
        if (largo < 8) { const [x, y] = g.ps[0], c = de(g.k).findLast(s => s.t === 't' && lejos(puntos(s), x, y) < s.w / 2); if (c) destapar(c.i); return; }
        const a = g.ps[0], z = [...g.ps.at(-1)]; if (Math.abs(a[1] - z[1]) < 14) z[1] = a[1]; g.ps = [a, z];
      }
      g.ps = g.h === 'forma' ? enForma(g.ps) : finales(g);
      const partes = repartir(g, g.ps).flatMap(([k, s, ps]) => s.t === 't' ? [[k, s, ps]] : partir(ps).map((q, n, t) => [k, t.length > 1 ? { ...s, i: nuevoId(), u: s.u || g.s.i } : s, q]));
      partes.forEach(([k]) => { if (!g.antes.has(k)) g.antes.set(k, de(k)); }); if (pref.auto && 'pog'.includes(g.s.t) && g.h !== 'forma') { frescos.push({ k: g.k, i: g.s.i }); relojAuto = setTimeout(convertirFrescos, 1800); } partes.forEach(([k, s, ps]) => poner(k, [...de(k), { ...s, p: escribir(ps, s.e) }]));
    }
    if (g.antes.size) A.recordar([...g.antes].map(([k, v]) => ['ink:' + k, v]));
  }
  const lejos = (ps, x, y) => { const a = ps[0], c = ps.at(-1), dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y); };
  const destapar = i => { vistas.has(i) ? vistas.delete(i) : vistas.add(i); document.querySelectorAll(`.cin[data-i="${i}"]`).forEach(p => p.classList.toggle('ab', vistas.has(i))); };

  // ----- formas, enderezar, pasar a texto -----
  function enForma(ps) {                   // línea, triángulo, rectángulo, polígono o círculo, según lo dibujado
    const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), diag = Math.hypot(x1 - x0, y1 - y0);
    const largo = ps.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - ps[i - 1][0], p[1] - ps[i - 1][1]) : 0), 0), abre = Math.hypot(ps[0][0] - ps.at(-1)[0], ps[0][1] - ps.at(-1)[1]);
    if (diag < 8) return ps;
    if (abre > largo * .2) { if (abre / largo < .9) return ps; const a = ps[0], z = [...ps.at(-1)]; if (Math.abs(a[1] - z[1]) < abre * .08) z[1] = a[1]; if (Math.abs(a[0] - z[0]) < abre * .08) z[0] = a[0]; return seguir([a, z]); }
    const simple = (q, eps) => { if (q.length < 3) return q; let d = 0, m = 0; q.forEach((p, i) => { const e = lejos([q[0], q.at(-1)], p[0], p[1]); if (e > d) { d = e; m = i; } }); return d > eps ? [...simple(q.slice(0, m + 1), eps).slice(0, -1), ...simple(q.slice(m), eps)] : [q[0], q.at(-1)]; };
    let lejosI = 0, dm = 0; ps.forEach((p, i) => { const d = Math.hypot(p[0] - (x0 + x1) / 2, p[1] - (y0 + y1) / 2); if (d > dm) { dm = d; lejosI = i; } });   // se empieza por una esquina
    const giro = [...ps.slice(lejosI), ...ps.slice(0, lejosI)]; giro.push(giro[0]); const mitad = giro.reduce((m, p, i) => Math.hypot(p[0] - giro[0][0], p[1] - giro[0][1]) > Math.hypot(giro[m][0] - giro[0][0], giro[m][1] - giro[0][1]) ? i : m, 0);
    const v = [...simple(giro.slice(0, mitad + 1), diag * .09).slice(0, -1), ...simple(giro.slice(mitad), diag * .09)].slice(0, -1);
    const area = Math.abs(ps.reduce((n, p, i) => { const q = ps[(i + 1) % ps.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, lleno = area / ((x1 - x0) * (y1 - y0) || 1);
    if (v.length === 3) return seguir([...v, v[0]]);
    if (lleno > .86) return seguir([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
    if (lleno > .7 || v.length > 6) { const o = [], rx = (x1 - x0) / 2, ry = (y1 - y0) / 2; for (let i = 0; i <= 64; i++) o.push([x0 + rx + rx * Math.cos(i / 32 * Math.PI), y0 + ry + ry * Math.sin(i / 32 * Math.PI), .5]); return o; }
    return seguir([...v, v[0]]);
  }
  const grupos = xs => [...new Set(xs.map(e => e.k))].map(k => [k, de(k).filter(s => 'pog'.includes(s.t) && xs.some(e => e.i === s.i))]).filter(g => g[1].length);
  function enderezar() {
    let hubo = false; const antes = [];
    grupos(elegidos).forEach(([k, ss]) => {
      const pts = ss.flatMap(puntos), cx = pts.reduce((n, p) => n + p[0], 0) / pts.length, cy = pts.reduce((n, p) => n + p[1], 0) / pts.length; let mejor = 0, nota = 0;
      for (let g = -30; g <= 30; g++) { const a = g * Math.PI / 180, si = Math.sin(a), co = Math.cos(a), f = {}; pts.forEach(p => { const y = Math.round(((p[1] - cy) * co - (p[0] - cx) * si) / 4); f[y] = (f[y] || 0) + 1; }); const n = Object.values(f).reduce((t, v) => t + v * v, 0) * (1 - Math.abs(g) * .001); if (n > nota) { nota = n; mejor = g; } }
      if (!mejor) return; hubo = true; antes.push(['ink:' + k, de(k)]); const a = -mejor * Math.PI / 180, si = Math.sin(a), co = Math.cos(a);
      poner(k, de(k).map(s => ss.includes(s) ? { ...s, p: escribir(puntos(s).map(p => [cx + (p[0] - cx) * co - (p[1] - cy) * si, cy + (p[0] - cx) * si + (p[1] - cy) * co, p[2]]), s.e) } : s));
    });
    hubo ? A.recordar(antes) : A.avisar('Ya estaba derecho');
  }
  function convertirFrescos() { const xs = frescos; frescos = []; grupos(xs).forEach(([k, ss]) => A.aTexto(k, ss)); }
  function caja(ss) { const ps = ss.flatMap(s => puntos(s).map(p => [p[0], p[1], s.w])); return { x: Math.min(...ps.map(p => p[0] - p[2])), y: Math.min(...ps.map(p => p[1] - p[2])), x2: Math.max(...ps.map(p => p[0] + p[2])), y2: Math.max(...ps.map(p => p[1] + p[2])) }; }
  function foto(ss) {                      // los trazos como imagen, para que se puedan leer
    const c = caja(ss), w = c.x2 - c.x + 24, h = c.y2 - c.y + 24, z = Math.min(4, 1500 / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = w * z; cv.height = h * z;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.scale(z, z); g.translate(12 - c.x, 12 - c.y); g.fillStyle = '#000'; ss.forEach(s => g.fill(new Path2D(contorno(puntos(s), Math.max(2, s.w)))));
    return new Promise(ok => cv.toBlob(ok, 'image/png'));
  }
  const conLazo = (f, t) => { if (elegidos.length) return f(); herramienta('lazo'); pendiente = f; A.avisar(t); };
  const guardaAntes0 = g => g.antes.set(g.k, de(g.k));

  // ----- barra -----
  function abrir(si) { A.$('#panel').hidden = !si; A.$('#puntos').setAttribute('aria-expanded', si); }
  function aspecto() {
    A.$('#tam').textContent = Math.round(pref.tam * 100) + ' %' + (tamDe('der') === pref.tam ? '' : ' · notas ' + Math.round(tamDe('der') * 100) + ' %');
    document.documentElement.dataset.tema = pref.tema; A.$$('[data-tema]', A.$('#tema')).forEach(b => b.setAttribute('aria-pressed', b.dataset.tema === pref.tema)); ajustar();
  }
  const guardarPref = () => A.local('pref', pref);
  function herramienta(h) {
    herr = h; A.$('#goma').hidden = true; pendiente = null; document.body.dataset.h = h; soltar(); A.soltar(); A.pintarUni0(); mostrar();
  }
  function mostrar() {
    A.$$('[data-h]', A.$('.f2')).forEach(b => b.setAttribute('aria-pressed', b.dataset.h === herr));
    const p = pref[lapiz()], act = herr !== 'texto' && herr !== 'borra' && herr !== 'espacio' && herr !== 'lazo';
    A.$$('.f2 [data-op=ci]').forEach((b, i) => { const c = paleta()[i]; b.dataset.k = c; b.style.setProperty('--k', B.valor(c)); b.setAttribute('aria-label', B.nombre(c)); b.setAttribute('aria-pressed', act && p.c === c); });
    A.$('#raya').style.height = Math.max(2, Math.min(9, p.w / (herr === 'marca' || herr === 'cinta' ? 4 : 1))) + 'px';
    [['auto', pref.auto], ['fija', document.body.classList.contains('fija')], ['dedo', pref.dedo]].forEach(([o, on]) => A.$(`.f2 [data-op=${o}]`).setAttribute('aria-pressed', !!on));
    A.$$('.f2 [data-x]').forEach(b => { b.hidden = pref.sacadas.includes(b.dataset.x); b.style.order = P.orden().indexOf(b.dataset.x) + 1; }); ['pluma', 'marca'].forEach(h => A.$(`.f2 [data-h=${h}]`).style.setProperty('--tinta', B.valor(pref[h].c))); document.body.classList.toggle('arriba', !!pref.arriba); P.mostrar();
  }
  function pintarDe(c) {
    if (herr === 'lazo' && elegidos.length) { A.recordar([...new Set(elegidos.map(e => e.k))].map(k => ['ink:' + k, de(k)])); return mover(s => ({ ...s, c })); }
    const l = lapiz(); pref[l] = { ...pref[l], c }; guardarPref(); P.reciente(c); if (!['pluma', 'marca', 'cinta', 'forma', 'laser', 'facil'].includes(herr)) herramienta('pluma'); else mostrar();
  }
  function accion(op, k) {
    if (op === 'ci') pintarDe(k);
    else if (op === 'cont') conLazo(() => { if (elegidosDe().every(s => s.t === 't')) return A.avisar('Rodeá algo escrito a mano o resaltado'); const b = A.$('.f2 [data-op=cont]'); P.estilo(b.hidden ? A.$('.f2 [data-h=lazo]') : b); }, 'Rodeá lo que querés cambiar de estilo');
    else if (op === 'fija') { document.body.classList.toggle('fija'); mostrar(); A.avisar(document.body.classList.contains('fija') ? 'Hoja bloqueada: no se desplaza' : 'Hoja desbloqueada'); }
    else if (op === 'auto') { pref.auto = !pref.auto; guardarPref(); if (pref.auto && herr !== 'pluma') herramienta('pluma'); else mostrar(); A.avisar(pref.auto ? 'Lo que escribas a mano pasa a texto al hacer una pausa' : 'Tu letra queda como la escribís'); }
    else if (op === 'dedo') { pref.dedo = !pref.dedo; guardarPref(); if (pref.dedo && (herr === 'texto' || herr === 'leer')) herramienta('pluma'); else mostrar(); A.avisar(pref.dedo ? 'El dedo escribe y dibuja. Para mover la hoja, volvé al teclado o apagá el dedo.' : 'El dedo vuelve a mover la hoja'); }
    else if (op === 'agrupar') agrupar(true);
    else if (op === 'desagrupar') agrupar(false);
    else if (op === 'ender') conLazo(enderezar, 'Rodeá lo que querés enderezar');
    else if (op === 'atexto') conLazo(() => { const g = grupos(elegidos); soltar(); g.forEach(([k, ss]) => A.aTexto(k, ss)); }, 'Rodeá lo que querés pasar a texto');
    else if (op === 'quitarsel') { if (!cuantos()) A.avisar('Primero rodeá lo que escribiste'); else { A.recordar(antesDe()); const ids = cosas; cosas = []; mover(() => null); elegidos = []; ids.forEach(A.cosas.sacar); marco(); A.contexto(); } }
    else if (op === 'todo') { const ks = [...tinta.keys()].filter(x => x.startsWith(A.lectio + '_') && de(x).length); if (!ks.length) A.avisar('No hay nada escrito a mano'); else { A.recordar(ks.map(x => ['ink:' + x, de(x)])); ks.forEach(x => poner(x, [])); B.cerrar(); A.avisar('Borrado. Podés deshacerlo con la flecha.'); } }
    else return false;
    return true;
  }
  function iniciar(a) {
    A = { ...a, pintarUni0: () => a.editables(herr) };
    try { pref = { ...pref, ...JSON.parse(localStorage.getItem('lectio:pref') || '{}') }; } catch {}
    if (pref.borra === 'marca') { pref.borra = 'trazo'; pref.solo = 'h'; }   // así se guardaba antes
    a.$$('[data-bloque]').forEach(b => bloque(b, a.lectio + '_' + b.dataset.bloque));
    a.$('#puntos').onclick = () => abrir(a.$('#panel').hidden); a.$('#cerrar').onclick = () => abrir(false); 
    addEventListener('keydown', e => { if (e.key === 'Escape') abrir(false); });
    const sig = (t, d) => { const p = t + d * .01 < 1 ? .1 : t + d * .01 < 2 ? .2 : .5; return (d > 0 ? Math.floor(t / p + 1.001) : Math.ceil(t / p - 1.001)) * p; };
    const paso = d => { const r = m.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, D = sig(tamDe('der'), d); pref.tamD = tamDe('der'); poneTam(sig(pref.tam, d), y, x, 'centro'); poneTam(D, y, x, 'der'); cual = ''; cuanto(); guardarPref(); };   // A− y A+: las tres columnas
    a.$('#menos').onclick = () => paso(-1); a.$('#mas').onclick = () => paso(1);
    a.$('#tema').onclick = e => { const b = e.target.closest('button'); if (b) { pref.tema = b.dataset.tema; guardarPref(); aspecto(); } }; aspecto();
    // Con dos dedos cambia el tamaño de las lecturas, con un cartelito del porcentaje.
    const m = a.$('main'), op = { passive: false }, z = a.$('#zoom'); let pz = null, rz = 0, reloj = 0, cual = '';   // cual: la columna que se está agrandando
    const cuanto = () => { z.hidden = false; z.firstChild.textContent = (cual === 'der' && varias() ? 'Notas ' : '') + Math.round(tamDe(cual) * 100) + ' %'; clearTimeout(reloj); reloj = setTimeout(() => { z.hidden = true; }, 2200); };
    // Lo que está bajo los dedos queda bajo los dedos, también hacia los costados.
    const columnaEn = x => ['izq', 'centro', 'der'].find(i => { const r = a.$('#' + i).getBoundingClientRect(); return r.width && x >= r.left && x <= r.right; }) || 'centro';
    const poneTam = (v, y, x, col = columnaEn(x)) => {
      cual = col === 'der' ? 'der' : ''; const antes = tamDe(cual); v = entre(Math.round(v * 50) / 50); if (v === antes) return cuanto();
      const pon = () => { if (cual) pref.tamD = v; else { pref.tamD = tamDe('der'); pref.tam = v; } aspecto(); };
      const vis = [...document.querySelectorAll('#hoja,.pag:not(.ancha)')].filter(n => n.getBoundingClientRect().width), de = i => vis.find(n => n.closest('section').id === i), n = de(col) || (cual ? null : de('centro') || de('izq')); if (!n) { pon(); return cuanto(); }
      const h = cual ? n : de('centro') || n, c = varias() && !cual ? m : h.closest('section'), lado = varias() ? m : c, esc = () => escala(h.id === 'hoja' ? h.querySelector('[data-ink]') : h), u = h.getBoundingClientRect(), q = n.getBoundingClientRect(), fy = (y - u.top) / esc(), fx = (x - q.left) / escala(n.id === 'hoja' ? n.querySelector('[data-ink]') : n);
      pon();
      c.scrollTop += h.getBoundingClientRect().top + fy * esc() - y; lado.scrollLeft += n.getBoundingClientRect().left + fx * escala(n.id === 'hoja' ? n.querySelector('[data-ink]') : n) - x; cuanto(); };
    const sep = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const angulo = t => Math.atan2(t[1].clientY - t[0].clientY, t[1].clientX - t[0].clientX) * 180 / Math.PI;
    let pe = null;
    m.addEventListener('touchstart', e => { if (e.touches.length !== 2 || herr !== 'lazo' || !cuantos()) return;
      if (gesto) { document.querySelectorAll('.ink .sl').forEach(p => p.removeAttribute('transform')); quietas(); sinFantasma(); gesto = null; }   // el primer dedo había empezado a mover
      const c = cajaElegidos(); pe = { d: sep(e.touches), g: angulo(e.touches), a: 0, ax: (c.l + c.r) / 2, ay: (c.t + c.b) / 2, f: 1 }; marco(true); hizo = true; e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }, op);
    m.addEventListener('touchmove', e => { if (!pe || e.touches.length !== 2) return; e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); pe.f = tope(sep(e.touches) / pe.d); let a = angulo(e.touches) - pe.g; a = ((a + 540) % 360 + 360) % 360 - 180; if (Math.abs(a) > 10) pe.gira = true;   /* hasta 10 grados es el temblor de los dedos */ pe.a = pe.gira ? recto(a) : 0; verEscala(pe.ax, pe.ay, pe.f, pe.a); }, op);
    ['touchend', 'touchcancel'].forEach(t => m.addEventListener(t, e => { if (!pe || e.touches.length >= 2) return; const x = pe; pe = null; escalar(x.ax, x.ay, x.f, x.a); setTimeout(() => { hizo = false; }, 300); }));
    m.addEventListener('touchstart', e => { if (e.touches.length !== 2 || gesto || pe || document.body.classList.contains('fija')) return; const col = columnaEn((e.touches[0].clientX + e.touches[1].clientX) / 2); pz = { d: sep(e.touches), t: tamDe(col), col }; if (e.cancelable) e.preventDefault(); }, op);
    m.addEventListener('touchmove', e => { if (!pz || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); const k = sep(e.touches) / pz.d, y = (e.touches[0].clientY + e.touches[1].clientY) / 2, x = (e.touches[0].clientX + e.touches[1].clientX) / 2; if (Math.abs(k - 1) < .04 && !pz.ya) return; pz.ya = true; cancelAnimationFrame(rz); rz = requestAnimationFrame(() => pz && poneTam(pz.t * k, y, x, pz.col)); }, op);
    ['touchend', 'touchcancel'].forEach(t => m.addEventListener(t, e => { if (pz && e.touches.length < 2) { pz = null; guardarPref(); } }));
    z.lastChild.onclick = () => { const r = m.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; pref.tamD = tamDe('der'); if (cual) poneTam(1, y, x, 'der'); else poneTam(1, y, x, 'centro'); guardarPref(); };
    m.addEventListener('pointerdown', e => { if (!gota) return; const f = gota; gota = null; e.stopPropagation(); e.preventDefault(); hizo = true; setTimeout(() => { hizo = false; }, 500); f(colorEn(e)); }, true);
    const go = a.$('#goma'), verGoma = e => { const si = (herr === 'borra' || gesto?.h === 'borra') && !(e.pointerType === 'touch' && !gesto) && e.type !== 'pointerleave' && e.type !== 'pointercancel'; go.hidden = !si; if (si) go.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;width:${pref.goma}px;height:${pref.goma}px`; };   // el tamaño del borrador, debajo del lápiz
    m.addEventListener('pointerdown', abajo); m.addEventListener('pointermove', mueve); m.addEventListener('pointerup', arriba); m.addEventListener('pointercancel', arriba); ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave'].forEach(t => m.addEventListener(t, verGoma, { passive: true }));
    ['touchstart', 'touchmove'].forEach(t => m.addEventListener(t, e => { if (gesto && e.cancelable) e.preventDefault(); }, op));   // el lápiz escribe, el dedo desplaza
    m.addEventListener('click', e => { if (hizo) { e.stopPropagation(); e.preventDefault(); hizo = false; } }, true);
    m.addEventListener('click', e => { if (e.target.classList.contains('cin')) { e.stopPropagation(); destapar(e.target.dataset.i); } }, true);
    m.addEventListener('contextmenu', e => { if (herr !== 'texto' && herr !== 'leer') e.preventDefault(); });
    m.addEventListener('dragstart', e => { if (herr !== 'texto' && herr !== 'leer') e.preventDefault(); });
    addEventListener('pagehide', vaciar); document.addEventListener('visibilitychange', () => { if (document.hidden) vaciar(); });
    ['#der', '#ventana'].forEach(s => a.$(s)?.addEventListener('scroll', () => cuantos() && marco(), { passive: true })); m.addEventListener('scroll', () => cuantos() && marco(), { passive: true }); addEventListener('resize', () => marco());
    a.$$('#hoja,.pag').forEach(b => altoHojas.observe(b)); const ro = new ResizeObserver(ajustar); ['#centro', '#izq', '#der'].forEach(i => ro.observe(a.$(i))); ajustar(); mostrar();
  }
  // Lo que queda por debajo de una altura baja o sube junto.
  const correr = (k, y, dy) => poner(k, de(k).map(s => { const ps = puntos(s); return ve(s) && Math.min(...ps.map(p => p[1])) >= y - 3 ? { ...suelto(s), p: escribir(ps.map(p => [p[0], p[1] + dy, p[2]]), s.e) } : s; }));
  const quitar = (k, ss) => poner(k, de(k).filter(s => !ss.some(x => x.i === s.i)));
  return { columnas, ajustar, zVentana: () => zVers(A.$('#izq')), renglon, glosa, pulir, pref: () => pref, cambiar: x => { Object.assign(pref, x); guardarPref(); mostrar(); }, herr: () => herr, lapiz, paleta, elegidos: () => elegidos, escala, anchoDe, caja, foto, quitar, correr, vaciar, crecer, nuevoId,
    grupoDe, enGrupo: () => losGr().some(Boolean), cuantos, dondeEsta, pasarA, pasarCosa, columna, llevarCosa, papel, cercano,
    lectio: id => { A.lectio = id; A.$$('[data-bloque]').forEach(b => bloque(b, id + '_' + b.dataset.bloque)); P.vaciar(); }, nuevoTrazo, trazar, escribir, gotero, elegidosDe, estilar, iniciar, bloque, pintarTodo, medir, cargar, de, poner, soltar, accion, herramienta, puntos, ve, partes: u => hermanos([u]) };
})();
