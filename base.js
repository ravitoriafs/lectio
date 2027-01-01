// Toda la Biblia lista para cualquier lectura: a partir de las citas arma la lectio con Jünemann y Straubinger, el griego y el latín de cada palabra,
// los pasajes relacionados, los Padres y los ecos del Misal. Los datos están en base/ y los arma datos/base/base.py.
// Lo hecho a mano en las lectios de datos.js siempre tiene prioridad.
const BASE = { g: {}, l: {}, p: {} };
const Base = (() => {
  // código, clave de sus versículos, nombre, abreviatura y otras maneras de escribirlo
  const LB = `GEN gn Génesis|Gn gen gén;EXO ex Éxodo|Éx exo;LEV lv Levítico|Lv lev;NUM nm Números|Nm num núm;DEU dt Deuteronomio|Dt deut;JOS jos Josué|Jos;JDG jue Jueces|Jue jc;RUT rt Rut|Rut rt;1SA 1sam 1 Samuel|1 Sam 1sm 1s;2SA 2sam 2 Samuel|2 Sam 2sm 2s;1KI 1re 1 Reyes|1 Re 1rey 1r;2KI 2re 2 Reyes|2 Re 2rey 2r;1CH 1cr 1 Crónicas|1 Cro 1cr 1cron 1par 1paralipomenos;2CH 2cr 2 Crónicas|2 Cro 2cr 2cron 2par 2paralipomenos;EZR esd Esdras|Esd;NEH neh Nehemías|Neh ne;TOB tob Tobías|Tob tb tobit;JDT jdt Judit|Jdt;EST est Ester|Est;JOB job Job|Job jb;PSA sal Salmo|Sal salmos ps s;PRO prov Proverbios|Prov pr pro;ECC ecl Eclesiastés|Ecl qo qohelet coh cohelet;SNG cant Cantar de los Cantares|Cant ct cantar cantares;WIS sab Sabiduría|Sab sb;SIR eclo Eclesiástico|Eclo si sir siracida sirácida sirac;ISA is Isaías|Is isa;JER jer Jeremías|Jer jr;LAM lam Lamentaciones|Lam lm;BAR bar Baruc|Bar ba;EZK ez Ezequiel|Ez eze;DAN dan Daniel|Dn dan;HOS os Oseas|Os;JOL jl Joel|Jl joe;AMO am Amós|Am;OBA abd Abdías|Abd ab;JON jon Jonás|Jon;MIC miq Miqueas|Miq mi;NAM nah Nahúm|Nah na;HAB hab Habacuc|Hab ha;ZEP sof Sofonías|Sof so;HAG ag Ageo|Ag;ZEC zac Zacarías|Zac za;MAL mal Malaquías|Mal ml;1MA 1mac 1 Macabeos|1 Mac 1mc;2MA 2mac 2 Macabeos|2 Mac 2mc;MAT mt Mateo|Mt mat;MRK mc Marcos|Mc mar mr;LUK lc Lucas|Lc luc;JHN jn Juan|Jn jua;ACT hch Hechos|Hch hech he act hechosdelosapostoles;ROM rom Romanos|Rom rm ro;1CO 1cor 1 Corintios|1 Cor 1co;2CO 2cor 2 Corintios|2 Cor 2co;GAL gal Gálatas|Gál ga;EPH ef Efesios|Ef efe;PHP flp Filipenses|Flp fil fp;COL col Colosenses|Col;1TH 1tes 1 Tesalonicenses|1 Tes 1ts 1te;2TH 2tes 2 Tesalonicenses|2 Tes 2ts 2te;1TI 1tim 1 Timoteo|1 Tim 1tm 1ti;2TI 2tim 2 Timoteo|2 Tim 2tm 2ti;TIT tit Tito|Tit tt;PHM flm Filemón|Flm filem;HEB heb Hebreos|Heb hb;JAS sant Santiago|Sant st sgo stg;1PE 1pe 1 Pedro|1 Pe 1p 1pd 1ped;2PE 2pe 2 Pedro|2 Pe 2p 2pd 2ped;1JN 1jn 1 Juan|1 Jn;2JN 2jn 2 Juan|2 Jn;3JN 3jn 3 Juan|3 Jn;JUD jds Judas|Jds jud;REV ap Apocalipsis|Ap apoc`
    .split(';').map((t, i) => { const [a, b] = t.split('|'), [, cod, pre, nom] = a.match(/^(\S+) (\S+) (.+)$/), [, abr, otros] = b.match(/^((?:\d )?\S+) ?(.*)$/); return { i, cod, pre, nom, abr, otros: otros.split(' ') }; });
  const llano = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const NOMBRES = new Map(); LB.forEach(l => [l.nom, l.abr, l.pre, ...l.otros].forEach(n => n && !NOMBRES.has(llano(n)) && NOMBRES.set(llano(n), l)));
  // capítulos y versículos de cada libro, en la numeración de hoy; en los salmos, la hebrea (se completa al cargar base/nombres.js)
  let CAPS = null;
  const cargas = {}, traer = f => cargas[f] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => { delete cargas[f]; s.remove(); no(Error(f)); }; document.head.append(s); });

  // ----- salmos: el número del leccionario (Vulgata) y el hebreo -----
  function aHebreo(p, v) {
    if (p < 9 || p > 147) return [p, v]; if (p === 9) return v <= 21 ? [9, v] : [10, v - 21]; if (p <= 112) return [p + 1, v];
    if (p === 113) return v <= 8 ? [114, v] : [115, v - 8]; if (p === 114) return [116, v]; if (p === 115) return [116, v >= 10 ? v : v + 9]; if (p <= 145) return [p + 1, v];
    return p === 146 ? [147, v] : [147, v >= 12 ? v : v + 11];
  }
  const aVulgata = (p, v = 1) => p < 10 || p > 147 ? p : p === 10 ? 9 : p < 114 ? p - 1 : p < 116 ? 113 : p === 116 ? (v < 10 ? 114 : 115) : p < 147 ? p - 1 : v < 12 ? 146 : 147;
  const numSalmo = (h, v) => { const u = aVulgata(h, v); return u === h ? '' + h : `${u} (${h})`; };
  const TODO = { 113: [[114, 0], [115, 0]], 114: [[116, 1, 9]], 115: [[116, 10, 19]], 146: [[147, 1, 11]], 147: [[147, 12, 20]], 9: [[9, 0], [10, 0]] };

  // ----- leer una cita -----
  // «Jn 1, 1-18», «Is 8, 23 – 9, 3», «Sal 96 (97), 1-2. 5-6», «Lc 1, 46-55; 2, 1-3», «Mt 5:3-12», «Sal 22». heb: el salmo escrito lleva el número hebreo.
  function leer(t, heb) {
    const mal = error => ({ error }); t = (t || '').trim(); if (!t) return null;
    let s = t.replace(/[–—−]/g, '-').replace(/(\d)\s*:\s*(\d)/g, '$1, $2').replace(/\s+/g, ' ').replace(/[.,; ]+$/, '');
    const m = s.match(/^((?:[1-3]|I{1,3})?\s*[ªº°]?\s*\p{L}[\p{L}. ]*?)\.?\s*(\d.*)?$/u); if (!m) return mal('Empezá por el libro, por ejemplo «Jn 1, 1-18»');
    const nom = llano(m[1].trim().replace(/^(I{1,3})(?=[ .])/, x => x.length)).replace(/^([1-3])?(?:carta|libro|evangelio|cartade|librode|librodel|librodelos|evangeliode|evangeliosegun|primera|segunda)(?=[a-z]{2})/, '$1').replace(/^san(?=mateo|marcos|lucas|juan)/, '');
    const L = NOMBRES.get(nom); if (!L) return mal(`No conozco el libro «${m[1].trim()}»`);
    let r = m[2]; const uno = CAPS && CAPS[L.cod].length === 1; if (!r) { if (uno) r = '1'; else return { L, falta: true, error: `Falta el capítulo de ${L.nom}` }; }
    if (uno && !/^1\s*,/.test(r) && r !== '1') r = '1, ' + r;
    const sal = L.cod === 'PSA'; let h1 = heb, abAB = ''; if (sal) r = r.replace(/^(\d+)\s*([AB])?\s*(?:\((\d+)\s*([AB])?\))?/i, (_, a, x, b) => { abAB = (x || '').toUpperCase(); if (b && +b !== +a) { h1 = true; return Math.max(a, b); } return a; });
    const vs = [], cap = (c, a, z) => { const n = CAPS?.[L.cod][c - 1]; if (!n) throw `${sal ? 'El salmo' : L.nom + ' no tiene capítulo'} ${c}${sal ? ' no existe' : ''}`; if (a === 0) { a = 1; z = n; } if (a > z) throw `Revisá el orden: ${a}-${z}`; if (z > n) throw `${sal ? 'El salmo ' + numSalmo(c, 1) : L.nom + ' ' + c} llega hasta el versículo ${n}`; for (let v = a; v <= z; v++) vs.push([c, v]); };
    const pon = (c, a, z) => { if (!sal || h1) return cap(c, a, z); if (c === 113 && abAB === 'B') return cap(115, a, z); if (!a) { const x = TODO[c]; return x ? x.forEach(y => cap(y[0], y[1], y[2])) : cap(aHebreo(c, 1)[0], 0); }
      const p = aHebreo(c, a), q = aHebreo(c, z); if (p[0] === q[0]) cap(p[0], p[1], q[1]); else { cap(p[0], p[1], CAPS[L.cod][p[0] - 1]); cap(q[0], 1, q[1]); } };
    try {
      if (sal && h1 === undefined && abAB === 'A') abAB = '';
      for (const g of r.split(';')) {
        let x = g.replace(/(\d)\s*[a-h]+(?![a-z])/gi, '$1').replace(/[.,]\s*[a-h]{1,3}(?=\s*(?:[.,]|$))/g, '').replace(/\by\b|\+/g, '.').trim(), c; if (!x) continue;
        const todo = x.match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (todo && !(uno && 0)) { for (let k = +todo[1]; k <= +(todo[2] || todo[1]); k++) pon(k, 0); continue; }
        // salto de capítulo: «8, 23-9, 3»
        x = x.replace(/\s*-\s*/g, y => y === '-' ? '-' : '~').replace(/(\d+)([-~])(\d+)\s*,\s*(?=\d)/g, (y, a, gu, b, o) => { const c0 = +x.slice(0, o).match(/^(\d+)\s*,/)?.[1]; return c0 && (+b === c0 + 1 || (gu === '~' && +b > c0) || +b < +a) && +b > c0 ? `${a}>${b},` : y; }).replace(/~/g, '-');
        const k = x.match(/^(\d+)\s*,\s*(.+)$/); if (!k) throw `No entiendo «${g.trim()}»`; c = +k[1];
        for (const p of k[2].replace(/>(\d+),/g, '>$1_').split(/[.,]/)) {
          const q = p.trim().match(/^(\d+)(?:>(\d+)_\s*(\d+)|\s*-\s*(\d+))?$/); if (!p.trim()) continue; if (!q) throw `No entiendo «${p.trim().replace('_', ', ')}»`;
          if (q[2]) { const z = sal ? 0 : CAPS[L.cod][c - 1]; cap(c, +q[1], z); for (let n = c + 1; n < +q[2]; n++) cap(n, 0); cap(+q[2], 1, +q[3]); c = +q[2]; }
          else pon(c, +q[1], +(q[4] || q[1]));
        }
      }
    } catch (e) { if (typeof e !== 'string') throw e; return { L, error: e }; }
    if (!vs.length) return mal('Falta el capítulo'); if (vs.length > 200) return { L, error: `Son ${vs.length} versículos: es mucho para una sola lectura` };
    const vis = new Set(), ver = vs.filter(([c, v]) => !vis.has(c + '.' + v) && vis.add(c + '.' + v));
    // cómo se escribe: siempre igual, con las letras que puso ella
    let resto = r.replace(/\s*-\s*/g, '-').replace(/\s*,\s*/g, ', ').replace(/\s*\.\s*/g, '. ').replace(/\s*;\s*/g, '; ').replace(/(\d[a-h]*)-(\d+, )/g, '$1 – $2'), n = '';
    if (sal) { const [h, v] = ver[0], propio = +r.match(/^\d+/)[0]; n = h1 ? numSalmo(h, v) : propio === h ? '' + h : `${propio} (${h})`; resto = n + resto.replace(/^\d+/, ''); }
    else if (uno) resto = resto.replace(/^1, /, '');
    return { L, ver, sal, cita: L.nom + ' ' + resto, corta: L.abr + ' ' + resto, abr: L.abr + (sal ? ' ' + n : uno ? '' : ' ' + ver[0][0]) };
  }

  // ----- textos y datos de cada versículo -----
  const de = {};                         // clave del versículo -> [libro, capítulo y versículo en la numeración de Straubinger]
  const sitio = (L, c, v) => (BASE[L.cod].n[c + '.' + v] || c + '.' + v).split('.').map(Number);
  // Claves que en las lectios hechas a mano llevan solo una parte del versículo, o que en Jünemann tienen otro número.
  const PARTE = new Set(['sal29.9', 'sal40.4', '1cor6.13', '1cor6.15', 'sal85.9']);
  const clave = (L, c, v) => { const k = L.pre + c + '.' + v; if (L.cod === 'SIR' && c === 24) return v >= 8 && v <= 12 ? `eclo24.${v + 4}` : v > 12 && v < 17 ? k + 'e' : k; return PARTE.has(k) ? k + 'e' : k; };
  let mano = null; const aMano = () => mano ||= new Map(LECTIOS.flatMap(l => l.lecturas.flatMap(x => (x.v || []).map(v => [v[0], v[2]]))));
  const ALF = (() => { let s = ''; for (let i = 33; i < 127; i++) if (!'0123456789,"\\`$'.includes(String.fromCharCode(i))) s += String.fromCharCode(i); for (let i = 192; i < 500; i++) s += String.fromCharCode(i); for (let i = 0x4e00; i < 0x5600; i++) s += String.fromCharCode(i); return new Map([...s].map((x, i) => [x, i])); })();
  const libro = L => Promise.all([traer(`base/${L.cod}.js`), traer(`libros/${L.cod}.js`)]);
  const junemann = (L, c, v) => BASE[L.cod].j[c - 1]?.[v - 1] || '', platense = (L, c, v) => BIBLIA[L.i].es[c]?.[v] || '';
  function pares(L, c, v) {              // las dos traducciones, frase por frase
    const j = junemann(L, c, v).split(' '), s = platense(L, c, v).split(' ').filter(Boolean), f = [...(BASE[L.cod].f[c - 1][v - 1] || '')], r = []; let a = 0, b = 0;
    for (let i = 0; i + 1 < f.length; i += 2) { const x = ALF.get(f[i]) + 1, y = ALF.get(f[i + 1]) + 1; if (x > a && y > b && x < j.length && y < s.length) { r.push(j.slice(a, x).join(' ') + '|' + s.slice(b, y).join(' ')); a = x; b = y; } }
    r.push(j.slice(a).join(' ') + '|' + s.slice(b).join(' ')); return r;
  }
  const url = (L, c, v) => encodeURIComponent((L.cod === 'PSA' ? 'Salmos' : L.nom) + ' ' + c + ',' + v).replace(/%20/g, '+');
  const titulo = (L, c, v, h) => `${L.nom} ${L.cod === 'PSA' ? numSalmo(c, v) : CAPS[L.cod].length === 1 ? '' : c}${CAPS[L.cod].length === 1 ? '' : ', '}${v}${h ? '-' + h : ''}`;
  const huella = t => { let h = 5381; for (const x of t) h = (h * 33 ^ x.charCodeAt(0)) >>> 0; return h.toString(36); };
  async function texto([i, c, v, h]) {   // el pasaje relacionado, cuando ella lo abre
    const L = LB[i]; await libro(L); const o = []; for (let n = v; n <= (h || v); n++) { const [a, b] = sitio(L, c, n); o.push(junemann(L, a, b) || platense(L, a, b)); } return [...new Set(o)].join(' ');
  }
  function relacionados(L, c, v, k) {
    const a = sitio(L, c, v), vis = new Set(), o = [];
    LECTIOS.forEach(l => l.refs.forEach((d, i) => { if (d[0] === k && !vis.has(d[1])) { vis.add(d[1]); o.push(Object.assign([...d], { id: `r-${l.id}-${i}` })); } }));
    (BASE[L.cod].r[a[0] - 1][a[1] - 1] || '').split(' ').filter(Boolean).slice(0, 9).forEach(r => { const p = r.split('.').map(Number), B = LB[p[0]], t = titulo(B, p[1], p[2], p[3]); if (vis.has(t)) return; vis.add(t); o.push(Object.assign([k, t, '', url(B, p[1], p[2])], { id: `r-${k}-${r}`, pide: p })); });
    return o;
  }
  const CATENA = { MAT: 'mt', MRK: 'mc', LUK: 'lc', JHN: 'jn' };
  function padres(L, c, v, k) {
    const [a, b] = sitio(L, c, v), vis = new Set(), o = [];
    LECTIOS.forEach(l => l.padres.forEach((d, i) => { if (d[0] === k && !vis.has(d[1] + d[3][0].slice(0, 30))) { vis.add(d[1] + d[3][0].slice(0, 30)); o.push(Object.assign([...d], { id: `p-${l.id}-${i}` })); } }));
    (BASE.p[L.cod]?.[a + '.' + b] || []).slice(0, o.length ? 3 : 5).forEach(([autor, obra, t, n]) => { if (o.some(d => d[3].join(' ').includes(t.slice(0, 40)))) return;
      o.push(Object.assign([k, autor, obra, [t], n ? `https://www.augustinus.it/spagnolo/esposizioni_salmi/esposizione_salmo_${n}_testo.htm` : `https://ldhoras.com/es/catena/${CATENA[L.cod]}/${a}.html`], { id: `p-${k}-${huella(autor + t)}` })); });
    return o;
  }

  // ----- armar la lectio -----
  const PARTES = [['sal', 'Salmo'], ['ev', 'Evangelio'], ['l1', 'Primera lectura'], ['l2', 'Segunda lectura']];
  const claves = e => e.claves ||= new Set(PARTES.flatMap(([p]) => { const x = leer(e.citas[p], e.heb); return x?.ver ? x.ver.map(([c, v]) => clave(x.L, c, v)) : []; }));
  const base = () => Promise.all([traer('base/nombres.js'), traer('base/misal-viejo.js').catch(() => {}), traer('base/misal-nuevo.js').catch(() => {})]).then(() => { CAPS = BASE.caps; });
  async function armar(e) {
    await base(); const xs = PARTES.map(([p, n]) => [p, n, leer(e.citas[p], e.heb)]).filter(x => x[2]?.ver), Ls = [...new Set(xs.map(x => x[2].L))];
    await Promise.all(Ls.flatMap(L => [libro(L), ...(CATENA[L.cod] || L.cod === 'PSA' ? [traer(`base/pad/${L.cod}.js`).catch(() => {})] : [])]));
    const usadas = new Set(), refs = [], pads = [], H = aMano();
    const lecturas = xs.map(([id, nombre, x]) => {
      const v = [], ya = new Map();
      x.ver.forEach(([c, n]) => {
        let s = sitio(x.L, c, n); if (x.sal && n === 1 && !junemann(x.L, ...s) && (c === 66 || c === 100 || x.ver.some(y => y[0] === c && y[1] === 2))) s = [s[0], 2];   // el 1 es solo el título del salmo: va con el 2
        const q = s.join('.'); if (ya.has(q)) { const z = ya.get(q); z[1] = z[1].split('-')[0] + '-' + n; return; }   // dos números para un mismo versículo
        const k0 = clave(x.L, c, n); let k = k0; while (usadas.has(k)) k += 'r'; usadas.add(k); de[k] = [x.L, ...s];
        if (!STRAUBINGER[k]) STRAUBINGER[k] = STRAUBINGER[k0] && H.has(k0) ? STRAUBINGER[k0] : junemann(x.L, ...s) ? pares(x.L, ...s) : [platense(x.L, ...s) + '|Texto de Straubinger: Jünemann no trae este versículo aparte.'];
        const t = H.get(k0) || junemann(x.L, ...s) || platense(x.L, ...s); if (!t) return; const z = [k, x.ver[0][0] !== c && (!v.length || de[v.at(-1)[0]][1] !== s[0]) && v.length ? c + ', ' + n : '' + n, t]; ya.set(q, z); v.push(z);
        if (!MISAL[k]) { const m = MISAL[k0] || [...(BASE.mv?.[x.L.cod + q] || []), ...(BASE.mn?.[x.L.cod + q] || [])]; if (m.length) MISAL[k] = m; }
        refs.push(...relacionados(x.L, c, n, k0).map(d => k === k0 ? d : Object.assign([k, ...d.slice(1)], { id: d.id, pide: d.pide }))); pads.push(...padres(x.L, c, n, k0).map(d => k === k0 ? d : Object.assign([k, ...d.slice(1)], { id: d.id })));
      });
      return { id, nombre: id === 'sal' && !x.sal ? 'Cántico' : nombre, abr: x.abr, cita: x.cita, ...(id === 'sal' && e.resp ? { resp: e.resp } : {}), abierta: id === 'sal' || id === 'ev', v };
    });
    if (!lecturas.some(l => l.abierta)) lecturas.forEach(l => { l.abierta = true; });
    return { ...e, lecturas, refs, padres: pads, auto: true };
  }

  // ----- la palabra en griego y en latín, al tocarla -----
  const norma = w => { let d = w.replace(/[^\p{L}\p{M}’']/gu, '').normalize('NFD').replace(/\u0300/g, '\u0301').replace(/'/g, '’').toLowerCase(); const i = d.indexOf('\u0301'); if (i >= 0) d = d.slice(0, i + 1) + d.slice(i + 1).replace(/\u0301/g, ''); return d.normalize('NFC').replace(/ς/g, 'σ'); };
  const pasajes = t => { let n = 0; return typeof t === 'string' ? t.split(' ').filter(Boolean).map(x => n += parseInt(x, 36)) : []; };
  function fuente(L, c, v, cual) {       // las palabras del griego o del latín de ese versículo, en orden
    const e = BASE[L.cod][cual === 'gr' ? 'G' : 'L'][c + '.' + v], de = BIBLIA[L.i][cual], re = cual === 'gr' ? /\p{L}+[᾽’ʼ']?/gu : /\p{L}+/gu;
    const t = e === undefined ? de[c]?.[v] || '' : e[0] === '=' ? e.slice(1) : e.split(' ').filter(Boolean).map(x => { const [a, b] = x.split('.'); return de[a]?.[b] || ''; }).join(' ');
    return t.match(re) || [];
  }
  const armadas = new Set();
  async function palabras(k, a, b) {     // completa PALABRAS y LEXICO con lo del versículo k, entre las letras a y b
    if (!de[k]) return; const [L, c, v] = de[k], D = BASE[L.cod];
    if (!PALABRAS.al[k]) {
      const k0 = k.replace(/r+$/, ''); if (k !== k0 && PALABRAS.al[k0]) PALABRAS.al[k] = PALABRAS.al[k0];
      else {
        const js = junemann(L, c, v).split(' '), gr = fuente(L, c, v, 'gr'), la = fuente(L, c, v, 'la'), ids = (D.g[c - 1][v - 1] || '').split(' '), mo = D.m?.[c - 1]?.[v - 1]?.split(' '); let i = 0; const M = [];
        PALABRAS.al[k] = (D.u[c - 1][v - 1] ?? '').split(' ').slice(0, junemann(L, c, v) ? undefined : 0).map(u => {
          const [, n, g, l] = u.match(/^(\d*)([^,]*),?(.*)$/su), es = js.slice(i, i += +(n || 1)).join(' '), G = [...g].map(x => ALF.get(x)).filter(x => gr[x]), A = [...l].map(x => ALF.get(x)).filter(x => la[x]);
          const ps = G.filter(x => ids[x] && ids[x] !== '-').map(x => [norma(gr[x]), BASE.nombres[ids[x]], ids[x]]), sin = ps.filter(p => p[1] !== 'ὁ'), fin = (sin.length ? sin : ps).filter((p, j, t) => t.findIndex(q => q[0] === p[0]) === j);
          M.push(mo ? G.filter(x => mo[x] && mo[x] !== '-' && (gr.length === 1 || BASE.nombres[ids[x]] !== 'ὁ' || G.length === 1)).map(x => BASE.morfo[parseInt(mo[x], 36)]) : []);
          return Object.assign([es, G.map(x => gr[x]).join(' '), A.map(x => la[x]).join(' '), fin.map(p => p.slice(0, 2)), G.length ? '' : 'Acá Jünemann agrega una palabra, o no pude unirla con una del griego.'], { ids: fin });
        });
        (BASE.morf ||= {})[k] = M; armadas.add(k);
      }
    }
    let n = 0; const us = PALABRAS.al[k].filter(u => { const d = n < b && n + u[0].length > a; n += u[0].length + 1; return d; }), g = us.flatMap(u => u.ids || []), l = [...new Set(us.flatMap(u => u[2].split(' ')).map(w => w.toLowerCase().replace(/[^\p{L}]/gu, '')).filter(w => w && !LEXICO.l[w]))], parte = w => [...w].reduce((s, x) => s + x.charCodeAt(0), 0) % 64;
    if (!armadas.has(k)) return;
    await Promise.all([...new Set([...g.map(p => `g${parseInt(p[2], 36) % 64}`), ...l.map(w => `l${parte(w)}`)])].map(x => traer(`base/lex/${x}.js`)));
    g.forEach(([f, lema, id]) => {
      const x = BASE.g[parseInt(id, 36) % 64][id]; if (!x) { PALABRAS.lemas[lema] ||= [0, {}]; return; } const [num, clase, es, etim, king, nt, at] = x;
      PALABRAS.lemas[lema] ||= [num, Object.fromEntries(Object.entries(nt).map(([q, r]) => [q, pasajes(r)]))];
      LEXICO.g[lema] ||= [num, clase, es.split('; ')[0], es, etim || 'sin datos', king];
      if (!PALABRAS.at[f] && at[f]) { const r = pasajes(at[f]); PALABRAS.at[f] = [typeof at[f] === 'number' ? at[f] : r.length, r]; }
      (BASE.at ||= {})[lema] ||= at;
    });
    l.forEach(w => { const x = BASE.l[parte(w)]?.[w]; if (x) LEXICO.l[w] = [LEXICO.ll.push([x[0], x[1], x[2]]) - 1, x[3], pasajes(x[4])]; });
  }
  // Las otras formas de la misma palabra en el Antiguo Testamento griego
  const otrasAT = (lema, f) => { const at = BASE.at?.[lema]; if (!at) return null; const xs = Object.entries(at).filter(([q]) => q !== f); return { n: xs.reduce((s, [, r]) => s + (typeof r === 'number' ? r : r.split(' ').length), 0), refs: xs.flatMap(([q, r]) => pasajes(r).map(x => [x, q])).sort((a, b) => a[0] - b[0]) }; };

  // ----- domingos y fiestas de los tres años -----
  const fecha = f => f.slice(0, 4) + '-' + f.slice(4, 6) + '-' + f.slice(6), hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const ciclo = CICLO.map(([id, titulo, tiempo, anio, dia, sal, ev, l1, l2, resp, nota, mano, fs]) => ({ id, titulo, tiempo, anio, dia, sub: '', citas: { sal, ev, l1, l2 }, resp, aviso: nota, mano, fechas: fs ? fs.split(' ').map(fecha) : [], get cuando() { const h = hoy(); return this.fechas.find(f => f >= h) || this.fechas.at(-1) || ''; } }));
  const anioDe = f => { const d = new Date(+f.slice(0, 4), 11, 25), dom = d.getDay() || 7, adv = new Date(d - (dom + 21) * 864e5); return 'CAB'[(+f.slice(0, 4) + (new Date(f + 'T12:00') >= adv ? 1 : 0)) % 3]; };
  return { LB, leer, armar, claves, base, traer, palabras, texto, otrasAT, ciclo, anioDe, hoy, PARTES, auto: k => armadas.has(k), lista: () => !!CAPS };
})();
