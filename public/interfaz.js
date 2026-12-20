/* Interfaz del simulador de compresión, versión 2. Sin dependencias.
   Siete pasos en orden: producto → composición → datos medidos → utillaje → proceso → resultados → informe.
   Ningún campo tiene valor por defecto numérico: lo que no se introduce queda vacío y se explica por qué. */
(function () {
  'use strict';
  const N = window.Nucleo, B = window.Biblioteca, EQ = window.Equipos;
  const CLAVE = 'simcomp-v2', CLAVE_ZOOM = 'simcomp-v2-zoom', CLAVE_PROPIOS = 'simcomp-v2-propios', CLAVE_BD = 'simcomp-v2-bd';

  /* ---------- utilidades ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, props, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'html') e.innerHTML = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of hijos.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  }
  const nf = (x, d = 2) => (x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const lee = s => { if (s == null) return null; const t = String(s).trim().replace(/\s/g, '').replace(',', '.'); if (t === '') return null; const v = Number(t); return Number.isFinite(v) ? v : null; };
  const esc = s => String(s == null ? '' : s);
  const pos = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
  /* Confirmación en dos clics (los diálogos del navegador no funcionan dentro de un artefacto). */
  const confirmar = (texto, accion) => e => { const b = e.currentTarget; if (b.dataset.ok === '1') { accion(); return; } b.dataset.ok = '1'; b.textContent = texto + ' Segunda pulsación para confirmar.'; };

  /* ---------- estado ---------- */
  const NUEVO = () => ({ version: 3, nombre: 'Producto sin nombre', tipo: null, modo: null, utillaje: {}, utillajeNucleo: {}, F: null, Fnucleo: null, bandaTotal: null, capas: [], prensa: {} });
  const capaVacia = n => ({ nombre: n, comps: [], masa: null, rhoTmedida: null, rhoB: null, rhoTap: null, heckelFuente: null, heckelLib: 0, heckelMed: { tipo: 'in-die' }, er: null, rd: {}, SF: null, ensayo: '', ensayoP: '' });
  let S, paso = 1, capaAct = 0;
  try { S = JSON.parse(localStorage.getItem(CLAVE)) || NUEVO(); } catch (e) { S = NUEVO(); }
  let propios = [];
  try { propios = JSON.parse(localStorage.getItem(CLAVE_PROPIOS)) || []; } catch (e) { propios = []; }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { /* almacenamiento lleno o bloqueado */ } };
  /* Bases de datos de equipo: los registros de fábrica (equipos.js) más las modificaciones y altas del usuario, que se hacen
     solo en «Bases de datos». bd = {maq: {mod, propias}, pun: {mod, propias}}. */
  let bd = { maq: {}, pun: {} };
  try { bd = Object.assign(bd, JSON.parse(localStorage.getItem(CLAVE_BD)) || {}); } catch (e) { /* sin datos guardados */ }
  const guardarBD = () => { cacheMat = null; try { localStorage.setItem(CLAVE_BD, JSON.stringify(bd)); } catch (e) { /* almacenamiento bloqueado */ } };
  const comprimidoras = () => EQ.combinar(EQ.COMPRIMIDORAS, bd.maq);
  const punzones = () => EQ.combinar(EQ.PUNZONES, bd.pun);
  const maquinaDe = p => (p && p.maquina ? comprimidoras().find(x => x.id === p.maquina) || null : null);
  const punzonDe = u => (u && u.tipoPunzon ? punzones().find(x => x.id === u.tipoPunzon) || null : null);
  /* Cita breve de una referencia: «Apellido (año)», «A y B (año)» o «A et al. (año)»; las farmacopeas, por su capítulo. */
  const citaBreve = k => {
    const c = B.REF[k] && B.REF[k].cita; if (!c) return null;
    if (/^European Pharmacopoeia/.test(c)) { const n = c.match(/\b(\d\.\d+\.\d+)\b/); return n ? 'Ph. Eur. ' + n[1] : 'Ph. Eur., monografía de comprimidos'; }
    if (/^United States Pharmacopeia/.test(c)) { const n = c.match(/<\d+>/); return 'USP ' + (n ? n[0] : ''); }
    const m = c.match(/^(.*?)\s\((\d{4}[a-z]?)\)/); if (!m) return c;
    const ap = m[1].replace(/\s*\(eds?\.\)/, '').split(/,\s+|\s+y\s+/).filter(x => x && !/^([A-ZÀ-Ý]\.[\s-]?)+$/.test(x.trim()));
    return (ap.length > 2 ? ap[0] + ' et al.' : ap.join(' y ')) + ' (' + m[2] + ')';
  };
  /* Viñetas de referencia: cortas, una idea por línea, sin fórmulas, sin DOI ni direcciones (la cita completa está en Informe y referencias). */
  const detBreve = (ref, det) => {
    const cita = B.REF[ref] ? citaBreve(ref) : (ref || null); let d = String(det || '').trim();
    if (cita && d.startsWith(cita)) d = d.slice(cita.length).replace(/^[,:;.\s]+/, '');
    d = d.split(/;\s+/).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1)).map(x => (/[.»]$/.test(x) ? x : x + '.')).join('\n');
    return [cita, d].filter(Boolean).join('\n');
  };
  const fuentesBreves = t => String(t || '').split(/;\s*/).map(x => x.replace(/\s*\((?:doi:|https?:\/\/)?[^\s()]*[./][^\s()]*\)/g, '').trim()).filter(Boolean).join('\n');
  const lugarRef = (ref, det) => { const c = B.REF[ref] ? citaBreve(ref) : null, l = (String(det || '').match(/\b(?:tabla|fig\.|sección)\s+[IVXLC\d]+/i) || [])[0]; return c ? c + (l ? ', ' + l : '') + '.' : null; };
  /* Símbolo con subíndice: la primera letra es la magnitud y lo que sigue la califica (h de altura, t de total). */
  const sim = (a, b) => h('span', { class: 'sim' }, a, h('sub', null, b));
  const guardarPropios = () => { cacheMat = null; try { localStorage.setItem(CLAVE_PROPIOS, JSON.stringify(propios)); } catch (e) { } };

  const NOMBRES_CAPAS = { mono: ['Comprimido'], bi: ['Capa inferior', 'Capa superior'], tri: ['Capa inferior', 'Capa central', 'Capa superior'], tit: ['Núcleo', 'Cubierta'] };
  function ajustarCapas() {
    const nombres = NOMBRES_CAPAS[S.tipo] || [];
    while (S.capas.length < nombres.length) S.capas.push(capaVacia(nombres[S.capas.length]));
    S.capas.length = nombres.length;
    S.capas.forEach((c, i) => { c.nombre = nombres[i]; });
    if (capaAct >= S.capas.length) capaAct = 0;
  }

  /* ---------- materiales ---------- */
  /* Materias primas: la base de datos con las modificaciones guardadas en «Bases de datos», más los materiales nuevos. */
  let cacheMat = null;
  const todos = () => cacheMat || (cacheMat = B.MATERIALES.map(m => { const x = bd.mat && bd.mat.mod && bd.mat.mod[m.id]; return x ? Object.assign({}, m, { props: Object.assign({}, m.props, x), modificada: true }) : m; }).concat(propios));
  const mat = id => todos().find(m => m.id === id);
  const rhoTde = m => (m && typeof m.props.rhoT === 'number' ? m.props.rhoT : null);

  /* ---------- zoom ---------- */
  let zoom = Number(localStorage.getItem(CLAVE_ZOOM)) || 1;
  function aplicarZoom() {
    zoom = Math.min(2, Math.max(0.8, Math.round(zoom * 10) / 10));
    document.documentElement.style.setProperty('--z', zoom);
    localStorage.setItem(CLAVE_ZOOM, zoom);
    const z = $('#zoomv'); if (z) z.textContent = Math.round(zoom * 100) + ' %';
  }
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key === '+' || e.key === '=') { zoom += 0.1; aplicarZoom(); e.preventDefault(); }
    else if (e.key === '-') { zoom -= 0.1; aplicarZoom(); e.preventDefault(); }
    else if (e.key === '0') { zoom = 1; aplicarZoom(); e.preventDefault(); }
  });

  /* ---------- presentación de un resultado con su origen ---------- */
  const ETQ = { usuario: 'Dato introducido', medido: 'Dato experimental', literatura: 'Dato publicado', calculado: 'Calculado', vacio: 'Sin dato' };
  const badge = o => h('span', { class: 'og ' + o }, ETQ[o] || o);
  function filaR(nombre, r, unidad, dec = 2) {
    if (!r) return null;
    const vac = r.v == null;
    // Sin columna de ecuaciones ni de origen. El motivo de un valor vacío y el origen de uno calculado van en la viñeta.
    return h('tr', null, h('td', null, nombre),
      vac ? h('td', { class: 'nd', title: r.motivo || 'Sin dato.' }, '—') : h('td', { class: 'v', title: ETQ[r.origen] || null }, typeof r.v === 'string' ? r.v : nf(r.v, dec) + (unidad ? ' ' + unidad : '')));
  }
  /* Tabla de resultados de dos columnas. Con cabecera propia es una sola tabla; sin ella, a partir de cuatro filas se reparte
     en dos mitades que ocupan el ancho de la tarjeta. */
  function tablaR(filas, cab) {
    const fs = (filas || []).flat(3).filter(Boolean);
    if (cab) return h('table', { class: 'tres' }, h('thead', null, h('tr', null, h('th', null, cab[0]), h('th', { class: 'v' }, cab[1]))), h('tbody', null, fs));
    if (fs.length < 4) return h('table', { class: 'tres' }, h('tbody', null, fs));
    const mitad = Math.ceil(fs.length / 2);
    return h('div', { class: 'bloques' }, h('table', { class: 'tres' }, h('tbody', null, fs.slice(0, mitad))), h('table', { class: 'tres' }, h('tbody', null, fs.slice(mitad))));
  }

  function campo(etq, valor, unidad, alCambiar, ayuda, attrs) {
    const inp = h('input', Object.assign({ class: 'num', inputmode: 'decimal', value: valor == null ? '' : String(typeof valor === 'number' ? Number(valor.toPrecision(6)) : valor).replace('.', ','), onchange: e => { alCambiar(lee(e.target.value)); guardar(); render(); } }, attrs || {}));
    return h('label', { class: 'campo' }, h('span', null, etq), inp, h('span', { class: 'u' }, unidad || ''), ayuda ? h('span', { class: 'ayuda' }, ayuda) : null);
  }

  /* ---------- construcción de la entrada del motor ---------- */
  function heckelDe(c) {
    if (c.heckelFuente === 'biblioteca') {
      const unico = c.comps.length === 1 && Math.abs(c.comps[0].w - 100) < 1e-6 ? mat(c.comps[0].id) : null;
      const e = unico && unico.heckel && unico.heckel[c.heckelLib || 0];
      return e ? Object.assign({ origen: 'literatura', ref: [e.ref] }, e) : null;
    }
    if (c.heckelFuente === 'medido') {
      const m = c.heckelMed || {};
      return Object.assign({ origen: 'medido' }, m);
    }
    return heckelEnsayo(c);
  }
  /* Heckel fuera de matriz del ensayo de comprimidos de la capa (tres o más comprimidos), en el intervalo lineal indicado.
     Es un dato real: sin otra fuente elegida, manda sobre la previsión desde la composición. */
  function heckelEnsayo(c) {
    const i = S.capas.indexOf(c), g = N.geometria(S.tipo === 'tit' && i === 0 ? S.utillajeNucleo : S.utillaje);
    if (!g.ok || !c.comps) return null;
    let rhoT = c.rhoTmedida;
    if (!pos(rhoT)) { try { rhoT = N.mezcla(c.comps.map(x => { const m = mat(x.id); return { nombre: x.id, w: x.w, rhoT: rhoTde(m) }; })).rhoT.v; } catch (e) { rhoT = null; } }
    const res = ensayoDe(c, g, rhoT).filter(r => r.D > 0 && r.D < 1);
    if (res.length < 3) return null;
    const a = N.ajusteHeckel(res.map(r => r.P), res.map(r => r.D), numDe(c.ensayoPmin), numDe(c.ensayoPmax));
    return a ? { origen: 'medido', Py: a.Py, A: a.A, Pmin: a.Pmin, Pmax: a.Pmax, tipo: 'out-of-die', r2: a.r2, n: a.n, sePy: a.sePy, auto: true } : null;
  }
  const numDe = v => (typeof v === 'number' ? v : lee(v));
  /* Límites de control en proceso (IPC) del comprimido, en % del objetivo: peso medio ±2,5 % y ±5 %, espesor ±4 %,
     fuerza de rotura −18 % y +20 %. Criterio de la hoja de parámetros y cálculos de referencia aportada el 2026-12-20. */
  const IPC = { peso: [2.5, 5], espesor: 4, durezaMin: 18, durezaMax: 20 };
  /* Ryshkewitch–Duckworth de la mezcla: manda el ajuste del ensayo de comprimidos (tres o más con resistencia calculable),
     válido en su intervalo de porosidad; sin ensayo, el ajuste existente que se haya introducido. */
  function rdEnsayo(c) {
    const i = S.capas.indexOf(c), g = N.geometria(S.tipo === 'tit' && i === 0 ? S.utillajeNucleo : S.utillaje);
    if (!g.ok || !c.comps) return null;
    let rhoT = c.rhoTmedida;
    if (!pos(rhoT)) { try { rhoT = N.mezcla(c.comps.map(x => { const m = mat(x.id); return { nombre: x.id, w: x.w, rhoT: rhoTde(m) }; })).rhoT.v; } catch (e) { rhoT = null; } }
    const res = ensayoDe(c, g, rhoT).filter(r => r.st != null && r.D > 0 && r.D < 1);
    if (res.length < 3) return null;
    const a = N.ajusteRD(res.map(r => 1 - r.D), res.map(r => r.st));
    return a ? Object.assign({ origen: 'medido' }, a) : null;
  }
  const rdDe = c => rdEnsayo(c) || (c.rd && c.rd.s0 ? Object.assign({ origen: 'medido' }, c.rd) : null);
  /* Ensayo de un componente puro: filas P, m, t, F → D, ε, σt; ajustes de Gurnham y de Ryshkewitch–Duckworth. */
  function analizarPuro(txt, rhoT, g) {
    if (!g || !g.ok || !pos(rhoT)) return null;
    const res = tablaNum(txt).filter(r => r.length >= 4).map(([P, m, t, F]) => {
      const W = t - 2 * g.c, D = m / rhoT / (g.A * W + 2 * g.Vc), st = N.tensionDesdeFuerza(F, g, t, W);
      return { P, D, eps: 1 - D, st: st.v };
    });
    if (!res.length) return null;
    const gur = N.ajusteGurnham(res.map(r => r.P), res.map(r => r.eps));
    const ok = res.filter(r => r.st);
    const rd = N.ajusteRD(ok.map(r => r.eps), ok.map(r => r.st));
    return { res, gur, rd };
  }
  function predDe(c) {
    if (!c.comps || !c.comps.length) return null;
    const g = N.geometria(S.utillaje);
    const out = c.comps.map(x => {
      const m = mat(x.id), rhoT = rhoTde(m), a = analizarPuro(((c.puros || {})[x.id] || {}).ensayo, rhoT, g);
      const cp = (m && m.compactacion) || {};
      return { nombre: m ? m.grado || m.nombre : x.id, w: x.w, rhoT, gur: a && a.gur, hk: !(a && a.gur) && cp.heckel ? cp.heckel : null,
        rd: (a && a.rd) || (cp.rd ? Object.assign({ origen: 'literatura' }, cp.rd) : null), d50: m && m.props && typeof m.props.d50 === 'number' ? m.props.d50 : null,
        dcpa: !!(m && /fosfato dicálcico anhidro/i.test(m.excipiente || '') && !/coprocesado/i.test(m.excipiente || '')) };
    });
    return out;
  }
  /* Datos reales del comprimido (monocapa): la media de las unidades medidas manda sobre el valor escrito a mano, y ambos sobre el previsto. */
  function realComp() {
    if (S.tipo !== 'mono') return {};
    const U = S.unidades || {}, filas = filasTexto(U.txt);
    const media = j => { const a = filas.map(r => r[j]).filter(pos); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
    const r = S.realComp || {};
    return { F: pos(r.F) && S.modo !== 'fuerza' ? r.F : null, peso: media(0) || (pos(r.peso) ? r.peso : null), espesor: media(1) || (pos(r.espesor) ? r.espesor : null) };
  }
  function entrada() {
    return {
      tipo: S.tipo, modo: S.modo, utillaje: S.utillaje, utillajeNucleo: S.utillajeNucleo, F: S.F, Fnucleo: S.Fnucleo, bandaTotal: S.bandaTotal, hIn: S.modo === 'posicion' ? hInDe() : null, real: realComp(),
      capas: S.capas.map(c => ({
        nombre: c.nombre, masa: c.masa, rhoTmedida: c.rhoTmedida, rhoB: c.rhoB, rhoTap: c.rhoTap, SF: c.SF, er: c.er,
        comps: c.comps.map(x => { const m = mat(x.id); return { nombre: m ? m.grado || m.nombre : x.id, w: x.w, rhoT: rhoTde(m) }; }),
        heckel: heckelDe(c), rd: rdDe(c), pred: predDe(c)
      }))
    };
  }

  /* ====================== PASOS ====================== */
  const PASOS = ['Producto', 'Composición', 'CQA Mezcla final', 'Tooling', 'Proceso y Equipo', 'Datos experimentales', 'Resultados', 'Análisis de riesgos', 'Informe y referencias'];

  function paso1() {
    const op = (val, tit, txt, prop) => h('button', { class: 'opcion' + (S[prop] === val ? ' sel' : ''), onclick: () => { S[prop] = val; if (prop === 'tipo') ajustarCapas(); guardar(); render(); } }, h('b', null, tit), h('span', { class: 'sub' }, txt));
    return [
      h('h2', null, 'Producto'),
      h('p', { class: 'sub' }, 'Tipo de comprimido y planteamiento del cálculo.'),
      h('h3', null, 'Tipo de comprimido'),
      h('div', { class: 'opciones' },
        op('mono', 'Monocapa', 'Una sola mezcla.', 'tipo'), op('bi', 'Bicapa', 'Dos mezclas superpuestas.', 'tipo'),
        op('tri', 'Tricapa', 'Tres mezclas superpuestas.', 'tipo'), op('tit', 'Tablet in tablet', 'Núcleo y cubierta.', 'tipo')),
      h('h3', null, 'Planteamiento del cálculo'),
      h('div', { class: 'opciones' },
        op('fuerza', 'Fuerza de compresión definida', 'Entrada: fuerza de compresión. Resultado: fracción sólida, espesor y resistencia a la tracción.', 'modo'),
        op('sf', 'Fracción sólida objetivo', 'Entrada: fracción sólida objetivo. Resultado: presión y fuerza de compresión necesarias.', 'modo'),
        op('posicion', 'Posición de los punzones definida', 'Se indican las posiciones de los punzones.\nSe predicen la fuerza, la fracción sólida,\nel espesor y la resistencia.', 'modo')),
      S.tipo === 'tit' ? h('div', { class: 'info' }, 'El núcleo se calcula como un comprimido independiente.\nDe la cubierta, solo el balance de volumen y de peso:\nno hay modelo publicado del reparto de presión.') : null
    ];
  }

  let nuevoDesde = null; // callback al guardar un material propio abierto desde la composición
  /* Denominación del excipiente según la nomenclatura de las farmacopeas: nombre completo, sin siglas mezcladas
     y sin aclaraciones entre paréntesis (2026-12-19). La hoja de CMA original no se modifica: solo cambia lo que se muestra. */
  const NOMBRE_OFICIAL = {
    'MCC silicificada (coprocesada con SiO2 coloidal)': 'Celulosa microcristalina silicificada',
    'Acetato succinato de hipromelosa (HPMCAS)': 'Acetato succinato de hipromelosa',
    'Fosfato dicálcico anhidro (CaHPO4)': 'Hidrogenofosfato de calcio anhidro',
    'Fosfato dicálcico dihidrato (CaHPO4·2H2O)': 'Hidrogenofosfato de calcio dihidrato',
    'Hipromelosa tipo 2208 (serie K)': 'Hipromelosa 2208',
    'Lactosa monohidrato modificada (tipo según fuente)': 'Lactosa monohidrato',
    'Copolímero de injerto PVA-PEG': 'Copolímero de injerto de macrogol y alcohol polivinílico',
    'Copolímero de injerto PVCap–PVAc–PEG': 'Copolímero de injerto de polivinilcaprolactama, poliacetato de vinilo y macrogol',
    'Sílice coloidal anhidra hidrófila': 'Sílice coloidal anhidra',
    'Sílice coloidal anhidra hidrófila (densificada)': 'Sílice coloidal anhidra',
    'Sílice coloidal granulada (mesoporosa)': 'Sílice coloidal anhidra',
    'Lactosa atomizada (spray-dried)': 'Lactosa monohidrato',
    'Lactosa anhidra granulada': 'Lactosa anhidra',
    'Almidón de maíz parcialmente pregelatinizado': 'Almidón pregelatinizado',
    'Almidón de maíz parcialmente pregelatinizado, baja humedad': 'Almidón pregelatinizado',
    'Almidón parcialmente pregelatinizado': 'Almidón pregelatinizado',
    'β-ciclodextrina para compresión directa': 'Betadex',
    'Sulfato cálcico dihidrato': 'Sulfato de calcio dihidrato',
    'Dibehenato de glicerilo': 'Dibehenato de glicerol',
    'Glicolato sódico de almidón': 'Carboximetilalmidón sódico',
    'Glicolato sódico de almidón (baja viscosidad)': 'Carboximetilalmidón sódico',
    'Glicolato sódico de almidón tipo B': 'Carboximetilalmidón sódico tipo B',
    '80 % poli(acetato de vinilo) + 19 % povidona + 0,8 % SLS + 0,2 % sílice': 'Coprocesado: 80 % poliacetato de vinilo + 19 % povidona + 0,8 % laurilsulfato sódico + 0,2 % sílice coloidal anhidra'
  };
  const SIGLAS = [[/\bMCC\b/g, 'celulosa microcristalina'], [/SiO2 coloidal/g, 'sílice coloidal anhidra'], [/HPMC K4M/g, 'hipromelosa 2208'], [/\bSLS\b/g, 'laurilsulfato sódico'], [/copolímero PVA-PEG/g, 'copolímero de injerto de macrogol y alcohol polivinílico'], [/poli\(acetato de vinilo\)/g, 'poliacetato de vinilo'], [/fosfato dicálcico anhidro/g, 'hidrogenofosfato de calcio anhidro'],
    // Ph. Eur.: el estado o el proceso de fabricación (atomizado, molido, tamizado, granulado…) no forma parte del nombre oficial
    [/^α-Lactosa monohidrato.*$/, 'Lactosa monohidrato'], [/^Lactosa monohidrato (atomizada|aglomerada|granulada|molida|tamizada)$/, 'Lactosa monohidrato'],
    [/^Manitol .*$/, 'Manitol'], [/^Sorbitol .*$/, 'Sorbitol'], [/^Maltitol .*$/, 'Maltitol']];
  const nombreOficial = t => { if (!t) return ''; if (NOMBRE_OFICIAL[t]) return NOMBRE_OFICIAL[t]; let r = t; for (const [re, x] of SIGLAS) r = r.replace(re, x); return r.replace(/\s*\([^)]*\)/g, '').trim(); };
  function selectorMaterial(alElegir) {
    /* Desplegable con búsqueda (no usa <datalist>, que algunos navegadores integrados no muestran). */
    const lista = h('div', { class: 'selmat-lista', role: 'listbox', hidden: true });
    const abre = () => { lista.hidden = false; }, cierra = () => { lista.hidden = true; };
    const pinta = q => {
      q = (q || '').trim().toLowerCase();
      const ls = todos().filter(m => !q || (m.nombre + ' ' + (m.funcion || '') + ' ' + (m.fabricante || '')).toLowerCase().includes(q));
      lista.innerHTML = '';
      ls.slice(0, 400).forEach(m => lista.append(h('button', { type: 'button', class: 'selmat-op', role: 'option', title: m.funcion || null, onmousedown: e => e.preventDefault(), onclick: () => { cierra(); alElegir(m); } }, m.nombre)));
      if (!ls.length) lista.append(h('div', { class: 'selmat-nada' }, 'Ninguna materia prima coincide.'));
    };
    const inp = h('input', { type: 'search', class: 'selmat-in', placeholder: 'Buscador', 'aria-label': 'Añadir materia prima', autocomplete: 'off',
      onfocus: () => { pinta(inp.value); abre(); }, oninput: e => { pinta(e.target.value); abre(); }, onblur: () => setTimeout(cierra, 120),
      onkeydown: e => { if (e.key === 'Escape') { cierra(); inp.blur(); } if (e.key === 'Enter') { const b = lista.querySelector('.selmat-op'); if (b) b.click(); } } });
    const nuevo = h('button', { type: 'button', class: 'peq selmat-nuevo', title: 'Registra una materia prima que no está en la base de datos\ny la añade a esta capa.',
      onclick: () => { nuevoDesde = alElegir; vista = 'nuevo'; render(); } }, 'Nuevo material');
    return h('div', { class: 'selmat' }, h('div', { class: 'selmat-caja' }, inp, lista), nuevo);
  }

  function pestanasCapas() {
    if (S.capas.length < 2) return null;
    return h('div', { class: 'pestanas' }, S.capas.map((c, i) => h('button', { class: i === capaAct ? 'act' : '', onclick: () => { capaAct = i; render(); } }, c.nombre)));
  }

  /* Propiedades de la mezcla: exactas por composición; CMAs de cada componente con su fuente; uso habitual. */
  const CMAS_TABLA = ['rhoT', 'rhoB', 'rhoTap', 'ci', 'hr', 'd50', 'lod', 'ssa', 'py', 'srs', 'ffc', 'reposo'];
  /* Todos los CMA numéricos de la base, por grupos; filas = atributos, columnas = materias primas. */

  /* Significado de cada CMA (viñeta emergente). Definiciones de las farmacopeas y de los artículos de origen de la hoja de CMA. */
  const NOMBRE_CMA = { rhoT: 'Densidad verdadera (g/cm³)', rhoB: 'Densidad aparente (g/mL)', rhoTap: 'Densidad compactada (g/mL)', hr: 'Razón de Hausner (–)', mw: 'Peso molecular nominal (g/mol)', ffc: 'Coeficiente de flujo ffc (–)', ssa: 'Superficie específica BET (m²/g)', lod: 'Pérdida por desecación (%)', kf: 'Agua Karl Fischer (%)', srs: 'Sensibilidad a la velocidad, SRS (%)', py: 'Presión de fluencia de Heckel, Py (MPa)', ssaLD: 'Superficie específica por difracción láser (m²/g)', pyLento: 'Presión de fluencia Py a 1 mm/s (MPa)', pyRapido: 'Presión de fluencia Py a 90 mm/s (MPa)', d32: 'Diámetro de Sauter D[3,2] (µm)', E: 'Módulo de Young E (GPa)', K: 'Módulo de compresibilidad del sólido K (GPa)', phie: 'Ángulo efectivo de fricción interna φe (°)' };
  const DEF_CMA = {
    tamMedio: 'Tamaño medio de partícula declarado para el grado. Condiciona el flujo, el llenado de la matriz y la superficie disponible para el enlace entre partículas.',
    d10: 'Diámetro por debajo del cual se encuentra el 10 % del volumen de partículas (difracción láser, Ph. Eur. 2.9.31 / USP <429>). Indica la fracción fina.',
    d50: 'Mediana en volumen de la distribución de tamaño (difracción láser, Ph. Eur. 2.9.31 / USP <429>). Tamaño representativo del material.',
    d90: 'Diámetro por debajo del cual se encuentra el 90 % del volumen de partículas (Ph. Eur. 2.9.31 / USP <429>). Indica la fracción gruesa.',
    span: 'Anchura relativa de la distribución de tamaño. Distribuciones anchas empaquetan más denso pero favorecen la segregación.',
    d43: 'Diámetro medio ponderado en volumen, D[4,3] (De Brouckere). Sensible a la fracción gruesa (ISO 9276-2).',
    unif: 'Desviación absoluta media respecto a la mediana,\nponderada en volumen y relativa a la mediana.\nMenor valor: tamaño más homogéneo.',
    d32: 'Diámetro medio superficie-volumen (Sauter). Es el tamaño que gobierna la superficie específica geométrica del polvo.',
    finos50: 'Porcentaje de partículas menores de 50 µm. Los finos empeoran el flujo y aumentan la adherencia a punzones y la segregación.',
    ssa: 'Superficie específica por adsorción de gas, método BET (Ph. Eur. 2.9.26 / USP <846>). Incluye la porosidad interna. Superficie disponible para el enlace y para el recubrimiento por el lubricante.',
    ssaLD: 'Superficie específica calculada desde la distribución de difracción láser suponiendo partículas esféricas. No incluye la porosidad interna: suele ser menor que la BET.',
    lod: 'Pérdida de peso al secar en condiciones definidas: agua y otros volátiles (Ph. Eur. 2.2.32 / USP <731>). La humedad actúa como plastificante y modifica flujo, compactabilidad y estabilidad.',
    kf: 'Contenido de agua por valoración de Karl Fischer (Ph. Eur. 2.5.12 / USP <921>). Mide solo agua, a diferencia de la LOD.',
    higro: 'Ganancia de peso por absorción de agua en atmósfera húmeda definida (clasificación de la Ph. Eur. 5.11: 24 h a 25 °C y 80 % HR). Indica sensibilidad a la humedad ambiental durante el proceso.',
    rhoT: 'Densidad del sólido sin poros, por picnometría de gas (Ph. Eur. 2.2.42 / USP <699>). Necesaria para calcular fracción sólida y porosidad del comprimido.',
    rhoB: 'Peso por unidad de volumen del polvo vertido sin asentar (Ph. Eur. 2.9.34 / USP <616>). Determina el volumen de llenado de la matriz.',
    rhoTap: 'Peso por unidad de volumen del polvo tras un número normalizado de golpes (Ph. Eur. 2.9.34 / USP <616>). Con la aparente da Hausner y Carr.',
    porLecho: 'Fracción del volumen del lecho de polvo ocupada por aire. Relacionada con el aire que debe expulsarse durante la compresión.',
    hr: 'Cociente entre densidad compactada y aparente (Ph. Eur. 2.9.36 / USP <1174>). Cuanto mayor, peor flujo; la escala de clasificación está en USP <1174>.',
    ci: 'Índice de compresibilidad de Carr a partir de las densidades aparente y compactada (Ph. Eur. 2.9.36 / USP <1174>). Cuanto mayor, peor flujo.',
    ffc: 'Coeficiente de flujo de Jenike (célula de cizalla).\nTensión de consolidación dividida por\nla resistencia del polvo no confinado.\n< 1 no fluye; 1–2 muy cohesivo; 2–4 cohesivo;\n4–10 flujo fácil; > 10 flujo libre.',
    reposo: 'Ángulo del cono que forma el polvo vertido (Ph. Eur. 2.9.36 / USP <1174>). Cuanto mayor, peor flujo.',
    phie: 'Ángulo efectivo de fricción interna medido en célula de cizalla (Jenike). Describe la fricción entre partículas en flujo estacionario; se usa en el diseño de tolvas.',
    flujoOrif: 'Caudal de polvo a través de un orificio normalizado (Ph. Eur. 2.9.36 / USP <1174>). Relacionado con la uniformidad de llenado de la matriz.',
    tFlujo: 'Tiempo que tarda en fluir una cantidad definida de polvo por un embudo normalizado (Ph. Eur. 2.9.16).',
    py: 'Presión de fluencia media de Heckel.\nBaja: deformación plástica fácil.\nAlta: material rígido o fragmentario.\nSolo se compara a igual intervalo\nde presión y velocidad de ensayo.',
    pyLento: 'Presión de fluencia de Heckel medida a velocidad de punzón lenta (1 mm/s) en simulador de compactación.',
    pyRapido: 'Presión de fluencia de Heckel medida a velocidad de punzón rápida (90 mm/s) en simulador de compactación.',
    srs: 'Sensibilidad a la velocidad de deformación.\nAumento de Py de velocidad lenta a rápida\n(Roberts y Rowe, 1985).\nAlta en materiales plásticos y viscoelásticos.',
    plast130: 'Plasticidad de Stamm y Mathis a 130 MPa.\nParte de la energía de compresión que queda\ncomo deformación permanente (Dominik et al., 2021).',
    E: 'Módulo de Young del sólido: rigidez elástica. Interviene en la recuperación elástica tras la compresión.',
    K: 'Módulo de compresibilidad del propio sólido: resistencia del material sin poros a reducir su volumen. Relevante cuando la compresión se acerca a porosidad cero (Wünsch et al., 2019).',
    visc: 'Viscosidad nominal de una disolución acuosa del polímero en las condiciones que declara el grado. Ordena los grados por peso molecular y condiciona la liberación en matrices hidrófilas.',
    visc3: 'Viscosidad de una dispersión al 3 %.',
    valorK: 'Valor K de Fikentscher (povidona y copovidona): índice del peso molecular a partir de la viscosidad de la disolución. Condiciona su eficacia como aglutinante.',
    mw: 'Peso molecular nominal del polímero.',
    metoxilo: 'Porcentaje de sustitución metoxilo de la hipromelosa. Con el hidroxipropoxilo define el tipo de sustitución (p. ej., 2208 o 2910) y la velocidad de hidratación.',
    hidroxipropoxilo: 'Porcentaje de sustitución hidroxipropoxilo de la hipromelosa. Con el metoxilo define el tipo de sustitución y la velocidad de hidratación.'
  };
  const GRUPOS_CMA = [
    ['Distribución de tamaño de partícula', ['tamMedio', 'd10', 'd50', 'd90', 'span', 'd32', 'finos50']],
    ['Superficie específica', ['ssa', 'ssaLD']],
    ['Humedad', ['lod', 'kf', 'higro']],
    ['Densidades y lecho', ['rhoT', 'rhoB', 'rhoTap', 'porLecho']],
    ['Flujo', ['hr', 'ci', 'ffc', 'reposo', 'phie', 'flujoOrif', 'tFlujo']],
    ['Compactación', ['py', 'pyLento', 'pyRapido', 'srs', 'plast130']],
    ['Propiedades mecánicas', ['E', 'K']],
    ['Polímero', ['visc', 'visc3', 'valorK', 'mw', 'metoxilo', 'hidroxipropoxilo']]];
  function tarjetaCMA(c) {
    if (!c.comps.length) return null;
    const ms = c.comps.map(x => ({ x, m: mat(x.id) }));
    const celda = (m, k) => { const v = m && m.props ? m.props[k] : null; const o = m && m.origenProp && m.origenProp[k];
      const ref = o ? detBreve(o.ref, o.det) + (o.nivel === 'material' ? '\nValor del material, no determinado en este grado.' : '') : m && fuentesBreves(m.fuentes || m.fuente);
      return typeof v === 'number' ? h('td', { class: 'v', title: ref ? 'Referencia:\n' + ref : null }, nf(v, Math.abs(v) < 10 ? 3 : Math.abs(v) < 1000 ? 1 : 0)) : h('td', { class: 'nd' }, '—'); };
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Atributos críticos de las materias primas (CMA)'),
      h('div', { class: 'tcma-wrap' }, h('table', { class: 'tcma' },
        h('thead', null, h('tr', null, h('th', null, 'Atributo'), ms.map(({ x, m }) => h('th', { class: 'v' }, m ? m.grado || m.nombre : x.id)))),
        GRUPOS_CMA.map(([g, ks]) => h('tbody', null, h('tr', { class: 'grupo' }, h('td', null, g), h('td', { colspan: ms.length })),
          ks.map(k => h('tr', null, h('td', { class: 'cma-n', title: DEF_CMA[k] || null }, NOMBRE_CMA[k] || B.NOMBRES[k] || k), ms.map(({ m }) => celda(m, k))))))))); 
  }
  /* CQA de la mezcla: valor predicho desde la composición (solo reglas exactas de balance de materia), valor real medido
     y valor usado. El valor real tiene prioridad en todos los cálculos (decisión del usuario, 2026-12-19). */
  /* Gráfico de CQA de la mezcla: por atributo, valores de los componentes (base de datos), predicho y real en la misma escala. */
  function graficoCQAMezcla(filas) {
    /* Conformidad de la mezcla con sus límites calculados (monografías, equipo, Ph. Eur. 2.9.36): banda entre límites, valor predicho
       (anillo) y valor real (punto). Solo se dibujan los CQA con algún límite y algún valor: sin límites no hay gráfico. */
    const lim = x => x != null && Number.isFinite(x);
    const fs = filas.filter(f => f.pred != null || f.real != null);
    if (!fs.length) return null;
    const W = Math.round(anchoGrafico(true) / zoom), mx = 20, fila = 54, top = 24, L = mx + Math.min(250, Math.round(W * 0.4)), Rr = W - mx - 130, H = top + fs.length * fila + 8;
    const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let s = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="CQA de la mezcla frente a su especificación">`;
    fs.forEach((f, i) => {
      const vals = [f.pred, f.real, f.min, f.max].filter(lim);
      let a = Math.min(...vals), b = Math.max(...vals); const m = (b - a) * 0.25 || Math.abs(b) * 0.1 || 1; a = Math.max(0, a - m); b = b + m;
      const sx = v => L + (v - a) / (b - a) * (Rr - L), y = top + i * fila + fila / 2;
      const v = f.real != null ? f.real : f.pred, ok = (!lim(f.min) || v >= f.min) && (!lim(f.max) || v <= f.max);
      s += `<text x="${mx}" y="${y + 4}" font-size="13" fill="#15171a">${esc(f.nombre)}</text>`;
      s += `<line x1="${L}" y1="${y}" x2="${Rr}" y2="${y}" stroke="#d5d8dc"/>`;
      const conLim = lim(f.min) || lim(f.max), x0 = sx(lim(f.min) ? f.min : a), x1 = sx(lim(f.max) ? f.max : b);
      if (conLim) s += `<rect x="${x0}" y="${y - 9}" width="${Math.max(1, x1 - x0)}" height="18" fill="#dfe2e6"/>`;
      if (lim(f.min)) s += `<line x1="${x0}" y1="${y - 13}" x2="${x0}" y2="${y + 13}" stroke="#15171a" stroke-dasharray="3 2"/><text x="${x0}" y="${y + 25}" font-size="10.5" fill="#3b4047" text-anchor="middle">${nf(f.min, f.dec)}</text>`;
      if (lim(f.max)) s += `<line x1="${x1}" y1="${y - 13}" x2="${x1}" y2="${y + 13}" stroke="#15171a" stroke-dasharray="3 2"/><text x="${x1}" y="${y + 25}" font-size="10.5" fill="#3b4047" text-anchor="middle">${nf(f.max, f.dec)}</text>`;
      if (f.pred != null) s += `<circle cx="${sx(f.pred)}" cy="${y}" r="6.5" fill="#fff" stroke="#3b4047" stroke-width="2"><title>Predicho: ${nf(f.pred, f.dec)}</title></circle>`;
      if (f.real != null) s += `<circle cx="${sx(f.real)}" cy="${y}" r="6.5" fill="#c8ff00" stroke="#15171a" stroke-width="1.5"><title>Real: ${nf(f.real, f.dec)}</title></circle>`;
      if (f.real != null) s += `<text x="${sx(f.real)}" y="${y - 12}" font-size="11" text-anchor="middle" fill="#15171a">${nf(f.real, f.dec)}</text>`;
      if (f.pred != null && (f.real == null || Math.abs(sx(f.pred) - sx(f.real)) > 44)) s += `<text x="${sx(f.pred)}" y="${y - 12}" font-size="11" text-anchor="middle" fill="#6b7178">${nf(f.pred, f.dec)}</text>`;
      s += `<text x="${W - mx}" y="${y + 4}" font-size="13" text-anchor="end" fill="#15171a" font-weight="600">${!conLim ? 'Sin límite' : ok ? 'Conforme' : 'No conforme'}</text>`;
    });
    s += '</svg>';
    const mk = svg => h('span', { class: 'ley-m', html: `<svg width="26" height="18" viewBox="0 0 26 18" aria-hidden="true">${svg}</svg>` });
    const ley = [[mk('<rect x="1" y="3" width="24" height="12" fill="#dfe2e6"/>'), 'Rango de aceptación'],
      [mk('<circle cx="13" cy="9" r="6.5" fill="#fff" stroke="#3b4047" stroke-width="2"/>'), 'Predicho'],
      [mk('<circle cx="13" cy="9" r="6.5" fill="#c8ff00" stroke="#15171a" stroke-width="1.5"/>'), 'Real']].map(([m, n]) => h('span', { class: 'ley' }, m, n));
    return h('figure', { class: 'fig ancha' }, h('div', { html: s }), h('div', { class: 'leyenda' }, ley));
  }
  function tarjetaCQAMezcla(c) {
    c.real = c.real || {};
    const suma = c.comps.reduce((s, x) => s + (x.w || 0), 0);
    const completa = c.comps.length && Math.abs(suma - 100) <= 0.01;
    const comps = c.comps.map(x => { const m = mat(x.id); return { nombre: m ? m.grado || m.nombre : x.id, w: x.w, props: Object.assign({}, m && m.props, { rhoT: rhoTde(m) }) }; });
    const pm = completa ? (N.propsMezcla(comps) || []) : [];
    const pred = k => { const f = pm.find(x => x.clave === k); return f ? f.r : { v: null, motivo: completa ? 'Sin dato.' : 'La composición debe sumar 100 %.' }; };
    const sinRegla = { v: null, motivo: 'Propiedad no aditiva: no existe una regla publicada para predecirla desde la composición. Se mide.' };
    const fl = N.flujo(c.rhoB, c.rhoTap);
    const dist = N.psd(filasTexto(c.real.psd));
    const sinPSD = { v: null, motivo: 'Se mide en la mezcla.\nCon x10, x50 y x90 de cada materia prima no se calcula\nsin suponer la forma de la distribución.' };
    const rx = k => dist ? dist[k] : c.real[k];
    const span = pos(rx('d10')) && pos(rx('d50')) && pos(rx('d90')) ? (rx('d90') - rx('d10')) / rx('d50') : null;
    // Límites calculados, nunca introducidos: agua por suma ponderada de los límites de monografía (propiedad aditiva en masa),
    // densidad aparente mínima por capacidad de llenado de la matriz, flujo por la escala de la Ph. Eur. 2.9.36.
    const SIN_LIM = 'Sin límite de aceptación: atributo propio de la composición, se compara el valor real con el predicho.';
    const limAgua = k => {
      if (!completa) return { motivo: 'La composición debe sumar 100 %.' };
      const det = c.comps.map(x => { const m = mat(x.id); const L = B.limitesAgua(m); return { n: m ? nombreOficial(m.excipiente) : x.id, w: x.w, l: L && L[k] }; });
      const falta = det.filter(d => !d.l).map(d => d.n);
      if (falta.length) return { motivo: 'Sin límite de ' + (k === 'lod' ? 'pérdida por desecación' : 'agua (Karl Fischer)') + ' en la monografía de: ' + [...new Set(falta)].join(', ') + '.' };
      const max = det.reduce((t, d) => t + d.w * d.l.max / 100, 0), min = det.reduce((t, d) => t + d.w * (d.l.min || 0) / 100, 0);
      return { min: min > 0 ? min : null, max, motivo: 'Media ponderada en peso de los límites\nde monografía de cada materia prima.\n' + det.map(d => d.n + ': ' + (d.l.min ? nf(d.l.min, 1) + '–' : '≤ ') + nf(d.l.max, 1) + ' % (' + d.l.f + ')').join('\n') + '\nHandbook of Pharmaceutical Excipients, 6.ª ed. (2009).' };
    };
    const limRhoB = () => {
      const pr = S.prensa || {}, g = N.geometria(S.tipo === 'tit' && capaAct === 0 ? S.utillajeNucleo : S.utillaje), maq = maquinaDe(pr);
      if (!pos(pr.leva)) return { motivo: 'Falta la leva de llenado (Proceso y Equipo).' };
      if (!g.ok) return { motivo: 'Falta el tooling (Tooling).' };
      if (!pos(c.masa)) return { motivo: 'Falta el peso nominal de la capa (Composición).' };
      const tope = pr.leva - (maq && pos(maq.sobreMin) ? maq.sobreMin : 0);
      return { min: c.masa / (g.A * tope + g.Vc), motivo: 'Densidad mínima con la que el peso nominal cabe bajo la leva de llenado, descontado el sobrellenado mínimo.\nPor debajo, la mezcla debe densificarse en el repartidor.' };
    };
    const LIM = { reposo: { max: 40, motivo: 'Límite del flujo aceptable sin ayuda.\nPh. Eur. 2.9.36, tabla 2.9.36.-1.' }, tFlujo: { motivo: 'La Ph. Eur. 2.9.16 describe el método sin criterio de aceptación.' }, lod: limAgua('lod'), kf: limAgua('kf'), rhoB: limRhoB(), rhoT: { motivo: SIN_LIM }, ssa: { motivo: SIN_LIM }, ssaLD: { motivo: SIN_LIM }, rhoTap: { motivo: 'Sin límite propio: interviene a través de la razón de Hausner y del índice de Carr.' } };
    const espec = k => LIM[k] || {};
    const celdaLim = (k, lado, dec) => { const L = espec(k), v = L[lado]; return v != null ? h('td', { class: 'v lim', title: L.motivo }, nf(v, dec)) : h('td', { class: 'nd', title: L.motivo || null }, '—'); };
    // [nombre, unidad, decimales, predicho, get real, set real]
    const filas = [
      ['Densidad verdadera (g/cm³)', 'g/cm³', 3, pred('rhoT'), () => c.rhoTmedida, v => { c.rhoTmedida = v; }, 'rhoT'],
      ['Pérdida por desecación (%)', '%', 2, pred('lod'), () => c.real.lod, v => { c.real.lod = v; }, 'lod'],
      ['Agua por Karl Fischer (%)', '%', 2, pred('kf'), () => c.real.kf, v => { c.real.kf = v; }, 'kf'],
      ['Superficie específica BET (m²/g)', 'm²/g', 3, pred('ssa'), () => c.real.ssa, v => { c.real.ssa = v; }, 'ssa'],
      ['Superficie específica por difracción láser (m²/g)', 'm²/g', 3, pred('ssaLD'), () => c.real.ssaLD, v => { c.real.ssaLD = v; }, 'ssaLD'],
      ['Densidad aparente (g/mL)', 'g/mL', 3, sinRegla, () => c.rhoB, v => { c.rhoB = v; }, 'rhoB'],
      ['Densidad compactada (g/mL)', 'g/mL', 3, sinRegla, () => c.rhoTap, v => { c.rhoTap = v; }, 'rhoTap'],
      ...[['d10', 'x10 (µm)'], ['d50', 'x50 (µm)'], ['d90', 'x90 (µm)'], ['d43', 'D[4,3] (µm)'], ['d32', 'D[3,2] (µm)']].map(([k, n]) =>
        [n, 'µm', 1, sinPSD, () => dist ? dist[k] : c.real[k], v => { if (!dist) c.real[k] = v; }, k, !!dist]),
      ['Ángulo de reposo (°)', '°', 1, sinRegla, () => c.real.reposo, v => { c.real.reposo = v; }, 'reposo'],
      ['Tiempo de flujo por embudo (s/100 g)', 's', 1, sinRegla, () => c.real.tFlujo, v => { c.real.tFlujo = v; }, 'tFlujo'],
      ['Orificio del embudo (mm)', 'mm', 0, { v: null, motivo: 'Condición del ensayo del tiempo de flujo.' }, () => c.real.orificio, v => { c.real.orificio = v; }, 'orificio']
    ];
    // Sin predicción: se muestra qué materia prima carece del CMA (el motivo completo queda en la viñeta)
    const celdaPred = (r, dec) => r && r.v != null ? h('td', { class: 'v' }, nf(r.v, dec))
      : r && /^Falta el dato de: /.test(r.motivo || '') ? h('td', { class: 'nd falta', title: 'No disponible. Sin este CMA en la base de datos: ' + r.motivo.replace(/^Falta el dato de: /, '') }, 'n. d.')
      : h('td', { class: 'nd', title: r && r.motivo || null }, '—');
    const usado = (r, real, dec) => pos(real) || real === 0 ? h('td', { class: 'v' }, nf(real, dec), ' ', h('span', { class: 'og medido' }, 'Real'))
      : r && r.v != null ? h('td', { class: 'v' }, nf(r.v, dec), ' ', h('span', { class: 'og calculado' }, 'Predicho')) : h('td', { class: 'nd' }, '—');
    const derivada = (nombre, r, dec, k, lim, psdRow) => h('tr', null, h('td', { class: 'cma-n', title: k ? DEF_CMA[k] : null }, nombre), h('td', { class: 'nd', title: psdRow ? sinPSD.motivo : sinRegla.motivo }, '—'), r && r.v != null ? h('td', { class: 'c-real v-calc' }, typeof r.v === 'string' ? r.v : nf(r.v, dec)) : h('td', { class: 'c-real nd', title: psdRow ? (k === 'unif' ? 'Se calcula de la distribución granulométrica completa.' : 'Se calcula con x10, x50 y x90 reales: (x90 − x10)/x50.') : 'Se calcula con las densidades aparente y compactada reales.' }, '—'), h('td', { class: 'nd', title: psdRow ? 'Sin límite publicado: se compara el valor real con el de lotes de referencia.' : 'Sin límite inferior: cuanto menor, mejor flujo.' }, '—'), lim != null ? h('td', { class: 'v lim', title: 'Límite del flujo aceptable sin ayuda.\nPh. Eur. 2.9.36, escala de fluidez.' }, nf(lim, dec)) : h('td', { class: 'nd' }, '—'));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'CQA de la mezcla'),
      h('table', { class: 'tcqa' },
        h('colgroup', null, h('col', { class: 'k-mat' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' })),
        h('thead', null, h('tr', null, h('th', null, 'CQA'), h('th', { class: 'v', title: 'Calculado a partir de la composición y de los CMA de la base de datos' }, 'Predicho'),
          h('th', { class: 'c-real', title: 'Valor real de la mezcla.\nTiene prioridad sobre el predicho en todos los cálculos.' }, 'Real'),
          h('th', { class: 'v', title: 'Calculado a partir de la composición, de las monografías de sus materias primas y del equipo. Cada valor explica su cálculo.' }, 'Límite inferior'),
          h('th', { class: 'v', title: 'Calculado a partir de la composición, de las monografías de sus materias primas y de la Ph. Eur. 2.9.36.' }, 'Límite superior'))),
        h('tbody', null, filas.map(([n, u, dec, r, get, set, k, ro]) => h('tr', null, h('td', { class: 'cma-n', title: DEF_CMA[k] || null }, n), celdaPred(r, dec),
          ro ? h('td', { class: 'c-real v-calc', title: 'Calculado de la distribución granulométrica introducida.' }, nf(get(), dec)) : h('td', { class: 'c-real' }, h('input', { class: 'num', inputmode: 'decimal', 'aria-label': n + ' real', value: get() == null ? '' : String(get()).replace('.', ','), onchange: e => { set(lee(e.target.value)); guardar(); render(); } })),
          celdaLim(k, 'min', dec), celdaLim(k, 'max', dec)
          )),
          derivada('Span (–)', span != null ? { v: span } : null, 3, 'span', null, true), derivada('Uniformidad (–)', dist ? { v: dist.unif } : null, 3, 'unif', null, true),
          derivada('Razón de Hausner (–)', fl.hr, 3, 'hr', 1.25), derivada('Índice de Carr (%)', fl.ci, 1, 'ci', 20), fl.clase ? derivada('Clase de flujo', fl.clase, 0) : null)),
      graficoCQAMezcla(filas.map(([n, u, dec, r, get, set, k]) => { const rv = get(); return { nombre: n, dec, pred: r && r.v != null ? r.v : null, real: pos(rv) || rv === 0 ? rv : null, min: espec(k).min, max: espec(k).max }; })
        .concat([['Span (–)', span != null ? { v: span } : null, 3, null], ['Uniformidad (–)', dist ? { v: dist.unif } : null, 3, null], ['Razón de Hausner (–)', fl.hr, 3, 1.25], ['Índice de Carr (%)', fl.ci, 1, 20]].map(([n, r, dec, mx]) => ({ nombre: n, dec, pred: null, real: r && typeof r.v === 'number' ? r.v : null, min: null, max: mx })))),
      h('h4', null, 'Flujo (USP <1174>)'), escalaFlujo(fl.ci.v));
  }
  function paso2() {
    if (!S.tipo) return [h('h2', null, 'Composición'), h('div', { class: 'aviso' }, 'Falta el tipo de comprimido (Producto).')];
    const c = S.capas[capaAct];
    const mz = N.mezcla(entrada().capas[capaAct].comps);
    const suma = c.comps.reduce((s, x) => s + (x.w || 0), 0);
    // mg por dosis = % m/m × masa de la capa / 100; % sobre el comprimido = mg / masa total × 100 (todas las capas con masa definida)
    const multi = S.tipo !== 'mono';
    const masaTot = S.capas.every(k => Number.isFinite(k.masa) && k.masa > 0) ? S.capas.reduce((t, k) => t + k.masa, 0) : null;
    const mgDe = x => Number.isFinite(x.w) && Number.isFinite(c.masa) && c.masa > 0 ? x.w * c.masa / 100 : null;
    const pctTot = x => mgDe(x) != null && masaTot ? mgDe(x) / masaTot * 100 : null;
    const nomParte = S.tipo === 'tit' ? 'parte' : 'capa';
    const filas = c.comps.map((x, i) => {
      const m = mat(x.id), rt = rhoTde(m);
      return h('tr', null,
        h('td', { class: 'c-mat' }, m ? [h('b', null, m.grado || m.nombre), h('span', { class: 'c-tipo' }, nombreOficial(m.excipiente))] : x.id),
        h('td', { class: 'c-w' }, h('span', { class: 'c-in' }, h('input', { class: 'num', 'aria-label': 'Fracción en peso', value: x.w == null ? '' : String(x.w).replace('.', ','), onchange: e => { x.w = lee(e.target.value); guardar(); render(); } }))),
        h('td', { class: 'c-mg' }, mgDe(x) == null ? '—' : nf(mgDe(x), 2)),
        multi ? h('td', { class: 'c-mg' }, pctTot(x) == null ? '—' : nf(pctTot(x), 2) + ' %') : null,
        h('td', { class: 'c-acc' }, h('button', { class: 'quitar', title: 'Quitar de la capa', 'aria-label': 'Quitar', onclick: () => { c.comps.splice(i, 1); guardar(); render(); } }, '×')));
    });
    const okSuma = Math.abs(suma - 100) <= 0.01;
    return [
      h('h2', null, 'Composición'),
      h('p', { class: 'sub' }, 'Fórmula de cada capa en % p/p.\nSin una composición que sume 100 %\nno se calcula ninguna propiedad de la mezcla.'),
      pestanasCapas(),
      h('div', { class: 'tarjeta comp' }, h('div', { class: 'comp-bloque' },
        selectorMaterial(m => { c.comps.push({ id: m.id, w: null }); guardar(); render(); }),
        c.comps.length ? h('table', { class: 'tcomp' + (multi ? '' : ' mono') },
          h('colgroup', null, h('col', { class: 'k-mat' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' }), multi ? h('col', { class: 'k-num' }) : null, h('col', { class: 'k-acc' })),
          h('thead', null, h('tr', null, h('th', null, 'Materia prima'),
            h('th', { class: 'c-w', title: multi ? 'Fracción en peso dentro de la ' + nomParte : 'Fracción en peso' }, multi ? '% p/p ' + nomParte : '% p/p'),
            h('th', { class: 'c-mg', title: 'Peso de cada componente por unidad' }, 'mg/dosis'),
            multi ? h('th', { class: 'c-mg', title: 'Fracción en peso sobre el peso nominal total.\nNecesita el peso nominal de todas las partes.' }, '% p/p total') : null,
            h('th', null, ''))),
          h('tbody', null, filas),
          h('tfoot', null, h('tr', null, h('td', null, 'Total'), h('td', { class: 'c-w' }, h('span', { class: 'c-suma' + (okSuma ? ' ok' : ' pend'), title: okSuma ? null : 'La composición debe sumar 100 %' }, nf(suma, 2) + ' %')),
            // El total de mg/dosis es el peso nominal de la capa: se introduce aquí, en su columna.
            h('td', { class: 'c-mg' }, h('input', { class: 'num', inputmode: 'decimal', placeholder: 'Peso nominal', 'aria-label': S.tipo === 'mono' ? 'Peso nominal del comprimido (mg)' : 'Peso nominal de ' + c.nombre.toLowerCase() + ' (mg)', title: S.tipo === 'mono' ? 'Peso nominal del comprimido (mg)' : 'Peso nominal de ' + c.nombre.toLowerCase() + ' (mg)', value: c.masa == null ? '' : String(c.masa).replace('.', ','), onchange: e => { c.masa = lee(e.target.value); guardar(); render(); } })),
            multi ? h('td', { class: 'c-mg' }, masaTot && Number.isFinite(c.masa) ? nf(suma * c.masa / masaTot, 2) + ' %' : '—') : null,
            h('td', null))))
          : h('p', { class: 'vacio-txt', style: 'margin:1rem 0 0' }, 'Sin materias primas en esta capa.'),
        null)),
      (() => { let mz = null; try { mz = okSuma ? N.mezcla(entrada().capas[capaAct].comps) : null; } catch (e) { mz = null; }
        return mz && mz.fv && mz.fv.length > 1 ? h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'En peso: dato.\nEn volumen: calculada con la densidad\nverdadera de cada materia prima.' }, 'Composición en peso y en volumen'),
          barras(mz.fv.flatMap(f => [{ nombre: f.nombre + ' · peso', v: f.w, txt: nf(f.w, 1) + ' %' }, { nombre: f.nombre + ' · volumen', v: f.v, txt: nf(f.v, 1) + ' %', color: '#9aa0a8' }]), 100)) : null; })(),
      tarjetaCMA(c)
    ];
  }

  function graficoXY(pts, linea, ejeX, ejeY) {
    const W = 520, H = 300, m = { l: 60, r: 15, t: 15, b: 45 };
    if (!pts.length) return null;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const sx = x => m.l + (x - x0) / ((x1 - x0) || 1) * (W - m.l - m.r), sy = y => H - m.b - (y - y0) / ((y1 - y0) || 1) * (H - m.t - m.b);
    let s = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ejeY} frente a ${ejeX}"><line x1="${m.l}" y1="${H - m.b}" x2="${W - m.r}" y2="${H - m.b}" stroke="#888"/><line x1="${m.l}" y1="${m.t}" x2="${m.l}" y2="${H - m.b}" stroke="#888"/>`;
    for (const p of pts) s += `<circle cx="${sx(p[0])}" cy="${sy(p[1])}" r="4.5" fill="#3b4047"/>`;
    if (linea) s += `<line x1="${sx(linea[0][0])}" y1="${sy(linea[0][1])}" x2="${sx(linea[1][0])}" y2="${sy(linea[1][1])}" stroke="#15171a" stroke-width="2"/>`;
    s += `<text x="${(W + m.l) / 2}" y="${H - 8}" text-anchor="middle" font-size="14">${ejeX}</text><text x="16" y="${(H) / 2}" text-anchor="middle" font-size="14" transform="rotate(-90 16 ${H / 2})">${ejeY}</text>`;
    s += `<text x="${m.l}" y="${H - m.b + 16}" font-size="12">${nf(x0, 2)}</text><text x="${W - m.r}" y="${H - m.b + 16}" font-size="12" text-anchor="end">${nf(x1, 2)}</text>`;
    s += `<text x="${m.l - 6}" y="${H - m.b}" font-size="12" text-anchor="end">${nf(y0, 2)}</text><text x="${m.l - 6}" y="${m.t + 10}" font-size="12" text-anchor="end">${nf(y1, 2)}</text></svg>`;
    return h('div', { html: s });
  }
  /* Gráfico de varias series con ejes graduados. series: [{pts:[[x,y]], tipo:'puntos'|'linea', color, nombre}];
     extra: {refY:[{v, nombre}], refX:[{v, nombre}], x0, x1, y0, y1}. Sin bibliotecas externas. */
  const COL = ['#3b4047', '#9aa0a8', '#15171a', '#c3c7cd', '#6b7179'];
  function ticks(a, b, n = 5) {
    const span = b - a || 1, paso0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(paso0)));
    const paso = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => span / k <= n) || mag * 10;
    const out = []; for (let v = Math.ceil(a / paso) * paso; v <= b + 1e-9; v += paso) out.push(+v.toFixed(10));
    return out;
  }
  // Gráfico sin datos: marco con ejes y el motivo, para que se vea qué falta (nunca puntos inventados).
  /* Ancho de los gráficos según la ventana (px): la rejilla .graficos tiene columnas de 30 rem como mínimo; el gráfico se dibuja
     con el ancho real de su columna para que el texto conserve su tamaño. Se recalcula al cambiar el tamaño de la ventana. */
  function anchoGrafico(unico) {
    const rem = 16 * zoom, vw = document.documentElement.clientWidth;
    const estrecho = window.matchMedia('(max-width: 62rem)').matches;
    const avail = vw - (estrecho ? 0 : 17 * rem) - (estrecho ? 2 : 4.5) * rem - (estrecho ? 2 : 3) * rem - 4;
    if (unico) return Math.max(300, avail);
    const col = 30 * rem, gap = rem, cols = Math.max(1, Math.floor((avail + gap) / (col + gap)));
    return Math.max(300, (avail - gap * (cols - 1)) / cols);
  }
  /* Ancho de dibujo de un gráfico en una fila de hasta n columnas con un mínimo de minRem por columna. */
  function anchoGraficoN(n, minRem) {
    const avail = anchoGrafico(true), rem = 16 * zoom, gap = rem;
    const cols = Math.max(1, Math.min(n, Math.floor((avail + gap) / (minRem * rem + gap))));
    return Math.max(280, (avail - gap * (cols - 1)) / cols);
  }
  function marcoVacio(titulo, ejeX, ejeY, motivo, ancho) {
    const W = Math.round((ancho || anchoGrafico()) / zoom), H = 320;
    const svg = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ejeY} frente a ${ejeX}: sin datos"><line x1="64" y1="${H - 48}" x2="${W - 16}" y2="${H - 48}" stroke="#999"/><line x1="64" y1="16" x2="64" y2="${H - 48}" stroke="#999"/><text x="${(W + 64) / 2}" y="${H - 8}" text-anchor="middle" font-size="14" fill="#666">${ejeX}</text><text x="16" y="${(H - 32) / 2}" text-anchor="middle" font-size="14" fill="#666" transform="rotate(-90 16 ${(H - 32) / 2})">${ejeY}</text></svg>`;
    return h('figure', { class: 'fig vacia', title: motivo || null }, titulo ? h('figcaption', null, titulo) : null, h('div', { html: svg }));
  }
  function grafico(series, ejeX, ejeY, extra = {}) {
    series = series.filter(se => se.pts && se.pts.some(p => Number.isFinite(p[0]) && Number.isFinite(p[1])));
    const W = Math.round((extra.ancho || anchoGrafico()) / zoom), H = 320, m = { l: 64, r: 16, t: 16, b: 48 };
    const todos = series.flatMap(se => se.pts).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (!todos.length) return extra.vacio ? marcoVacio(extra.titulo, ejeX, ejeY, extra.vacio, extra.ancho) : null;
    const xs = todos.map(p => p[0]).concat((extra.refX || []).map(r => r.v)), ys = todos.map(p => p[1]).concat((extra.refY || []).map(r => r.v));
    let x0 = extra.x0 ?? Math.min(...xs), x1 = extra.x1 ?? Math.max(...xs), y0 = extra.y0 ?? Math.min(...ys), y1 = extra.y1 ?? Math.max(...ys);
    const px = (x1 - x0) * 0.04 || 1, py = (y1 - y0) * 0.06 || 1;
    if (extra.x0 == null) x0 -= px; if (extra.x1 == null) x1 += px; if (extra.y0 == null) y0 -= py; if (extra.y1 == null) y1 += py;
    const sx = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), sy = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
    const f = v => Number.isInteger(v) ? nf(v, 0) : Math.abs(v) >= 100 ? nf(v, 0) : Math.abs(v) >= 10 ? nf(v, 1) : nf(v, 2);
    let s = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ejeY} frente a ${ejeX}">`;
    for (const t of ticks(x0, x1)) s += `<line x1="${sx(t)}" y1="${m.t}" x2="${sx(t)}" y2="${H - m.b}" stroke="#e3e6ea"/><text x="${sx(t)}" y="${H - m.b + 17}" font-size="12" text-anchor="middle">${f(t)}</text>`;
    for (const t of ticks(y0, y1)) s += `<line x1="${m.l}" y1="${sy(t)}" x2="${W - m.r}" y2="${sy(t)}" stroke="#e3e6ea"/><text x="${m.l - 6}" y="${sy(t) + 4}" font-size="12" text-anchor="end">${f(t)}</text>`;
    s += `<line x1="${m.l}" y1="${H - m.b}" x2="${W - m.r}" y2="${H - m.b}" stroke="#666"/><line x1="${m.l}" y1="${m.t}" x2="${m.l}" y2="${H - m.b}" stroke="#666"/>`;
    (extra.refY || []).forEach((r, i) => { s += `<line x1="${m.l}" y1="${sy(r.v)}" x2="${W - m.r}" y2="${sy(r.v)}" stroke="#15171a" stroke-dasharray="6 4" stroke-width="1.5"/><text x="${i % 2 ? m.l + 6 : W - m.r - 4}" y="${sy(r.v) - 5}" font-size="12" text-anchor="${i % 2 ? 'start' : 'end'}" fill="#15171a">${r.nombre}</text>`; });
    (extra.refX || []).forEach((r, i) => { s += `<line x1="${sx(r.v)}" y1="${m.t}" x2="${sx(r.v)}" y2="${H - m.b}" stroke="#888" stroke-dasharray="3 3"/><text x="${sx(r.v) > W - 90 ? sx(r.v) - 3 : sx(r.v) + 3}" y="${m.t + 12 + (i % 2) * 14}" font-size="11" fill="#444" text-anchor="${sx(r.v) > W - 90 ? 'end' : 'start'}">${r.nombre}</text>`; });
    series.forEach((se, i) => {
      const c = se.color || COL[i % COL.length];
      const pts = se.pts.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (se.tipo === 'linea') s += `<polyline fill="none" stroke="${c}" stroke-width="2.2" points="${pts.map(p => sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ')}"/>`;
      else for (const p of pts) s += `<circle cx="${sx(p[0])}" cy="${sy(p[1])}" r="4.5" fill="${c}"/>`;
    });
    s += `<text x="${(W + m.l) / 2}" y="${H - 8}" text-anchor="middle" font-size="14">${ejeX}</text><text x="16" y="${(H - m.b + m.t) / 2}" text-anchor="middle" font-size="14" transform="rotate(-90 16 ${(H - m.b + m.t) / 2})">${ejeY}</text></svg>`;
    const ley = series.filter(se => se.nombre).map((se, i) => h('span', { class: 'ley' }, h('i', { style: `background:${se.color || COL[series.indexOf(se) % COL.length]}` }), se.nombre));
    return h('figure', { class: 'fig' }, extra.titulo ? h('figcaption', null, extra.titulo) : null, h('div', { html: s }), ley.length ? h('div', { class: 'leyenda' }, ley) : null, extra.pie ? h('p', { class: 'sub' }, extra.pie) : null);
  }
  /* Barras horizontales (HTML). filas: [{nombre, v, txt}] */
  function barras(filas, max, ref) {
    const M = max || Math.max(...filas.map(f => f.v || 0), ref ? ref.v : 0) || 1;
    return h('div', { class: 'barras' }, filas.map(f => h('div', { class: 'barra' }, h('span', { class: 'bn' }, f.nombre),
      h('span', { class: 'bt' }, h('span', { class: 'bf', style: `width:${Math.max(0, Math.min(100, (f.v || 0) / M * 100))}%;background:${f.color || '#3b4047'}` }),
        ref ? h('span', { class: 'br', style: `left:${ref.v / M * 100}%`, title: ref.nombre }) : null),
      h('span', { class: 'bv' }, f.txt))));
  }
  const tablaNum = txt => String(txt || '').split(/\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/[\t;]+|\s{1,}/).map(lee)).filter(r => r.every(v => v != null));


  /* Tabla de datos con un campo por valor (sustituye a las áreas de texto). Se guarda como texto tabulado, «-» = sin dato;
     pegar varias filas copiadas de una hoja de cálculo las reparte en sus campos. Siempre queda una fila vacía para seguir escribiendo. */
  const filasTexto = txt => String(txt || '').split(/\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/[\t;]+|\s+/).map(x => /^[-—–]$/.test(x) ? null : lee(x)));
  function tablaDatos(txt, cols, alCambiar, calc, pie) {
    const filas = filasTexto(txt);
    filas.push([]);
    const ser = () => filas.filter(r => r.some(v => v != null)).map(r => { const a = cols.map((_, j) => r[j] == null ? '-' : String(r[j])); while (a.length && a[a.length - 1] === '-') a.pop(); return a.join('\t'); }).join('\n');
    const fijar = () => { alCambiar(ser()); guardar(); render(); };
    const pegar = (i0, j0) => e => {
      const t = (e.clipboardData || window.clipboardData).getData('text');
      if (!/[\t\n;]/.test(t)) return;
      e.preventDefault();
      t.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/[\t;]+|\s+/).map(lee)).forEach((r, k) => { const f = filas[i0 + k] = filas[i0 + k] || []; r.forEach((v, j) => { if (j0 + j < cols.length) f[j0 + j] = v; }); });
      fijar();
    };
    return [h('div', { class: 'registro' },
      h('table', { class: 'treg' + (calc ? ' calc' : '') },
        h('thead', null, h('tr', null, h('th', { class: 'v' }, 'N.º'), cols.map(([n, u, ayuda]) => h('th', { class: 'v', title: ayuda || null }, n + (u ? ' (' + u + ')' : ''))), calc ? calc.cab.map(([n, ayuda]) => h('th', { class: 'v', title: ayuda || null }, n)) : null, h('th'))),
        h('tbody', null, filas.map((f, i) => h('tr', null, h('td', { class: 'v' }, String(i + 1)),
          cols.map((col, j) => h('td', { class: 'c-real' }, h('input', { class: 'num', inputmode: 'decimal', 'aria-label': col[0] + ', fila ' + (i + 1), value: f[j] == null ? '' : String(f[j]).replace('.', ','),
            onpaste: pegar(i, j), onchange: e => { f[j] = lee(e.target.value); fijar(); } }))),
          calc ? calc.celdas(f).map(x => (x == null ? h('td') : x.v != null ? h('td', { class: 'v v-calc' }, nf(x.v, x.dec)) : h('td', { class: 'nd', title: x.motivo || null }, '—'))) : null,
          h('td', null, i < filas.length - 1 ? h('button', { class: 'quitar', title: 'Quitar fila', 'aria-label': 'Quitar fila', onclick: () => { filas.splice(i, 1); fijar(); } }, '×') : null)))),
        pie ? h('tfoot', null, pie.map(([n, vals, ay]) => h('tr', null, h('td', { class: 'etq', title: ay || null }, n), vals.map(v => (v != null ? h('td', { class: 'v v-calc' }, v) : h('td', { class: 'nd', title: 'Sin unidades suficientes.' }, '—'))), h('td')))) : null)),
      filas.length > 2 ? h('div', { class: 'fila' }, h('button', { onclick: confirmar('Se borrarán todas las filas.', () => { filas.length = 0; fijar(); }) }, 'Vaciar')) : null];
  }
  /* Registro de la comprimidora instrumentada o del simulador de compactación: posiciones de punzones y fuerzas de un ciclo.
     Da Heckel en matriz del tramo de carga, ER en matriz (Schönfeld et al., 2022, ec. 5), tiempos y CQA del comprimido;
     los resultados pasan a la capa con los botones (Heckel, ER) o al ensayo de comprimidos (USP <1062>). */
  /* Tabla del registro: un campo por valor. Pegar varias filas copiadas de la exportación de la comprimidora las reparte en sus campos. */
  function tablaRegistro(rg) {
    const COLS = [['Tiempo', 'ms'], ['Posición del punzón superior', 'mm'], ['Posición del punzón inferior', 'mm'], ['Fuerza del punzón superior', 'kN'], ['Fuerza del punzón inferior', 'kN']];
    const pegar = (i0, j0) => e => {
      const txt = (e.clipboardData || window.clipboardData).getData('text');
      if (!/[\t\n;]/.test(txt)) return;
      e.preventDefault();
      const nuevas = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/[\t;]+|\s+/).map(lee));
      nuevas.forEach((r, k) => { const f = rg.filas[i0 + k] = rg.filas[i0 + k] || [null, null, null, null, null]; r.forEach((v, j) => { if (j0 + j < 5) f[j0 + j] = v; }); });
      guardar(); render();
    };
    const celda = (f, i, j) => h('td', { class: 'c-real' }, h('input', { class: 'num', inputmode: 'decimal', 'aria-label': COLS[j][0] + ', punto ' + (i + 1),
      value: f[j] == null ? '' : String(f[j]).replace('.', ','), onpaste: pegar(i, j), onchange: e => { f[j] = lee(e.target.value); guardar(); render(); } }));
    if (!rg.filas.length) rg.filas.push([null, null, null, null, null]);
    return h('div', { class: 'registro' },
      h('table', { class: 'treg' },
        h('thead', null, h('tr', null, h('th', { class: 'v' }, 'N.º'), COLS.map(([n, u], j) => h('th', { class: 'v', title: j === 4 ? 'Opcional.' : (j === 1 || j === 2 ? 'Posición de la punta en el eje vertical, positiva hacia arriba.' : null) }, n + ' (' + u + ')')), h('th'))),
        h('tbody', null, rg.filas.map((f, i) => h('tr', null, h('td', { class: 'v' }, String(i + 1)), [0, 1, 2, 3, 4].map(j => celda(f, i, j)),
          h('td', null, h('button', { class: 'quitar', title: 'Quitar punto', 'aria-label': 'Quitar punto', onclick: () => { rg.filas.splice(i, 1); guardar(); render(); } }, '×')))))),
      h('div', { class: 'fila' }, h('button', { onclick: () => { rg.filas.push([null, null, null, null, null]); guardar(); render(); } }, 'Añadir punto'),
        rg.filas.length > 1 ? h('button', { onclick: confirmar('Se borrarán todos los puntos del registro.', () => { rg.filas = []; guardar(); render(); }) }, 'Vaciar registro') : null));
  }
  function tarjetaRegistro(c, g, rhoT) {
    const rg = c.reg = c.reg || {};
    if (!rg.filas) rg.filas = tablaNum(rg.txt).filter(r => r.length >= 4).map(r => [0, 1, 2, 3, 4].map(i => r[i] == null ? null : r[i]));
    delete rg.txt;
    const filas = rg.filas.filter(r => [0, 1, 2, 3].every(i => Number.isFinite(r[i]))).map(r => Number.isFinite(r[4]) ? r.slice(0, 5) : r.slice(0, 4));
    const R0 = filas.length ? N.registroCompresion({ g, filas, s0: rg.s0, k: rg.k, umbral: rg.umbral, m: rg.m, rhoT, Pmin: rg.Pmin, Pmax: rg.Pmax }) : null;
    const cmp = (etq, k, u, ayuda) => campo(etq, rg[k], u, v => { rg[k] = v; }, ayuda);
    let res = null;
    if (R0 && R0.motivo) res = h('div', { class: 'aviso' }, R0.motivo);
    else if (R0) {
      const P = R0.pts, carga = R0.carga || [], hk = R0.heckel;
      const sel = P.slice(R0.iC, R0.jC + 1);
      res = [
        R0.avisos.map(a => h('div', { class: 'aviso' }, a)),
        tablaR([filaR('Fuerza máxima del punzón superior', R0.Fmax, 'kN', 2), filaR('Presión máxima', R0.Pmax, 'MPa', 1),
          filaR('Distancia mínima entre puntas', R0.hMin, 'mm', 3), filaR('Fracción sólida en matriz a la distancia mínima', R0.Dmax || { v: null, motivo: R0.motivoD }, '', 4),
          filaR('Recuperación elástica en matriz', R0.erIn, '%', 2), filaR('Transmisión de fuerza del punzón superior al inferior', R0.transmision, '', 3),
          filaR(['Tiempo de consolidación ', sim('t', 's')], R0.consolidacion, 'ms', 2), filaR(['Tiempo de permanencia ', sim('t', 'd')], R0.dwell, 'ms', 2),
          filaR(['Tiempo de descompresión ', sim('t', 'r')], R0.descompresion, 'ms', 2), filaR(['Tiempo de contacto ', sim('t', 'c')], R0.contacto, 'ms', 2)]),
        h('div', { class: 'graficos' },
          grafico([{ pts: P.map(p => [p.t, p.F]), tipo: 'linea', nombre: 'Punzón superior' }].concat(P.some(p => p.Fi != null) ? [{ pts: P.filter(p => p.Fi != null).map(p => [p.t, p.Fi]), tipo: 'linea', nombre: 'Punzón inferior' }] : []), 'Tiempo (ms)', 'Fuerza (kN)', { titulo: 'Fuerza de los punzones' }),
          grafico([{ pts: P.map(p => [p.t, p.h]), tipo: 'linea' }], 'Tiempo (ms)', 'Distancia entre puntas (mm)', { titulo: 'Distancia entre puntas' }),
          grafico([{ pts: sel.map(p => [p.h, p.F]), tipo: 'linea' }], 'Distancia entre puntas (mm)', 'Fuerza (kN)', { titulo: 'Fuerza frente a distancia entre puntas' }),
          carga.length ? grafico([{ pts: carga.map(p => [p.P, Math.log(1 / (1 - p.D))]), nombre: 'Carga' }].concat(hk ? [{ pts: [[hk.Pmin, hk.Pmin / hk.Py + hk.A], [hk.Pmax, hk.Pmax / hk.Py + hk.A]], tipo: 'linea', nombre: 'Ajuste' }] : []), 'Presión de compactación (MPa)', 'ln[1/(1 − D)]', { titulo: 'Heckel en matriz' }) : null),
        carga.length ? par(cmp('Presión mínima del intervalo lineal', 'Pmin', 'MPa', 'Intervalo lineal de Heckel.\nOpcional: sin valor se ajusta todo el tramo de carga.'), cmp('Presión máxima del intervalo lineal', 'Pmax', 'MPa', 'Intervalo lineal de Heckel.\nOpcional: sin valor se ajusta todo el tramo de carga.')) : null,
        h('div', { class: 'bloques res' },
          h('div', null, bloqueHeckel('Heckel en matriz', hk, 'Necesita el peso individual del comprimido\ny la densidad verdadera de la mezcla.'), botonUsar(c, hk, 'in-die')),
          h('div', null, bloque('Comprimido tras la eyección',
            cmp('Espesor tras la eyección', 'tOut', 'mm'), cmp('Fuerza de rotura diametral', 'Frot', 'N'), cmp('Fuerza de eyección', 'Fej', 'N', 'Opcional.\nFuerza máxima registrada en la eyección.')),
            h('div', { class: 'fila acciones' },
              R0.erIn && R0.erIn.v != null && !(pos(c.erIn) && Math.abs(c.erIn - R0.erIn.v) < 0.0006) ? h('button', { class: 'prim', title: 'Pasa la recuperación elástica en matriz\ndel registro a los cálculos.', onclick: () => { c.erIn = Number(R0.erIn.v.toFixed(3)); guardar(); render(); } }, 'Usar la recuperación elástica') : null,
              pos(rg.tOut) && pos(rg.Frot) && pos(rg.m) && R0.Pmax.v ? h('button', { class: 'prim', title: 'Añade este comprimido como una fila\ndel ensayo de comprimidos.', onclick: () => {
                const fila = [Number(R0.Pmax.v.toFixed(2)), rg.m, rg.tOut, rg.Frot].concat(pos(rg.Fej) ? [rg.Fej] : []).map(x => String(x).replace('.', ',')).join('\t');
                c.ensayo = (c.ensayo ? String(c.ensayo).replace(/\s+$/, '') + '\n' : '') + fila; guardar(); render(); } }, 'Añadir al ensayo de comprimidos') : null)))
      ];
    }
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Registro de la comprimidora instrumentada'),
      tablaRegistro(rg),
      cmp('Distancia entre puntas a lectura cero', 's0', 'mm', 'Distancia entre las puntas cuando las dos\nlecturas de posición valen cero.\n0 si el equipo ya exporta la distancia real.'),
      cmp('Rigidez axial del tooling', 'k', 'kN/mm', 'Opcional.\nSe mide con los punzones en contacto.\nCorrige la deformación elástica del tooling.'),
      cmp('Umbral de contacto', 'umbral', 'kN', 'Fuerza a partir de la cual hay contacto con la mezcla.\nSin valor: 0, con la línea base a cero.'),
      cmp('Peso individual del comprimido', 'm', 'mg'),
      res);
  }
  /* Distribución granulométrica de la mezcla por difracción láser: se pega la tabla de clases del equipo (límite superior de
     la clase y % en volumen) y se calculan x10, x50, x90, D[4,3], D[3,2], span y uniformidad (Nucleo.psd). */
  function tarjetaPSD(c) {
    c.real = c.real || {};
    const d = N.psd(filasTexto(c.real.psd));
    const lg = x => Math.log10(x);
    // la tabla ocupa su ancho natural y los dos gráficos, el resto de la tarjeta; por debajo de 60 rem se apilan
    const av = anchoGrafico(true), rem = 16 * zoom, lado = av > 60 * rem, der = lado ? av - 23.5 * rem : av;
    const cols = der >= 39 * rem ? 2 : 1, W = Math.max(280, (der - rem * (cols - 1)) / cols);
    const SIN = 'Falta la tabla de clases\ndel equipo de difracción láser.';
    const figs = d ? [
      grafico([{ pts: d.cum.map(([x, q]) => [lg(x), q]), tipo: 'linea', nombre: 'Acumulada' }], 'log₁₀ tamaño (µm)', '% en volumen acumulado', { ancho: W, titulo: 'Distribución acumulada', refX: [{ v: lg(d.d10), nombre: 'x10' }, { v: lg(d.d50), nombre: 'x50' }, { v: lg(d.d90), nombre: 'x90' }] }),
      grafico([{ pts: filasTexto(c.real.psd).filter(r => pos(r[0]) && r[1] != null).sort((a, b) => a[0] - b[0]).map(r => [lg(r[0]), r[1]]), tipo: 'linea', nombre: '% en volumen de la clase' }], 'log₁₀ tamaño (µm)', '% en volumen de la clase', { ancho: W, titulo: 'Distribución por clases' })
    ] : [marcoVacio('Distribución acumulada', 'log₁₀ tamaño (µm)', '% en volumen acumulado', SIN, W), marcoVacio('Distribución por clases', 'log₁₀ tamaño (µm)', '% en volumen de la clase', SIN, W)];
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Distribución granulométrica de la mezcla'),
      h('div', { class: 'dos auto' },
        h('div', null, tablaDatos(c.real.psd, [['Tamaño de clase', 'µm', 'Límite superior de cada clase\ndel informe de difracción láser,\nen orden creciente.\nPh. Eur. 2.9.31.'], ['Volumen', '%', 'Porcentaje en volumen de cada clase.']], t => { c.real.psd = t; }),
          d && Math.abs(d.sumaQ - 100) > 1 ? h('div', { class: 'aviso' }, `Las clases suman ${nf(d.sumaQ, 1)} %: se normalizan a 100 %.`) : null),
        h('div', { class: 'graficos tres' }, figs)));
  }
  function paso3() {
    if (!S.tipo) return [h('h2', null, 'CQA Mezcla final'), h('div', { class: 'aviso' }, 'Falta el tipo de comprimido (Producto).')];
    return [h('h2', null, 'CQA Mezcla final'), pestanasCapas(), tarjetaCQAMezcla(S.capas[capaAct]), tarjetaPSD(S.capas[capaAct])];
  }
  /* Paso «Datos experimentales»: caracterización de la compactación de la mezcla de cada capa. Primero lo que se mide (ensayo
     de comprimidos y registro de la comprimidora instrumentada); después lo que se deduce (compresibilidad y recuperación
     elástica), la previsión desde la composición cuando no hay ensayo y, al final, velocidad de deformación y adherencia. */
  const par = (a, b) => h('div', { class: 'bloques' }, h('div', { class: 'campos' }, a), h('div', { class: 'campos' }, b));
  const SIN_AJ = 'Necesita tres comprimidos o más.';
  const bloqueHeckel = (titulo, hk, sin) => bloque(titulo,
    datoR(['Presión de fluencia ', sim('P', 'y')], hk ? { v: nf(hk.Py, 1) + (hk.sePy != null ? ' ± ' + nf(hk.sePy, 1) : '') + ' MPa', origen: 'calculado' } : VAC(sin), '', 1, 'Inversa de la pendiente de Heckel.'),
    datoR('Ordenada en el origen A', hk ? CAL(hk.A) : VAC(sin), '', 4),
    datoR('Coeficiente de determinación R²', hk ? CAL(hk.r2) : VAC(sin), '', 4),
    datoR('Puntos del ajuste', hk ? { v: String(hk.n), origen: 'calculado' } : VAC(sin), '', 0),
    datoR('Intervalo de presión', hk ? { v: nf(hk.Pmin, 0) + '–' + nf(hk.Pmax, 0) + ' MPa', origen: 'calculado' } : VAC(sin), '', 0));
  const usarHeckel = (c, hk, tipo) => () => { c.heckelFuente = 'medido'; c.heckelMed = { Py: hk.Py, A: hk.A, Pmin: hk.Pmin, Pmax: hk.Pmax, tipo, r2: hk.r2, n: hk.n }; guardar(); render(); };
  const enUso = (c, hk, tipo) => { const u = heckelDe(c); return !!(u && u.tipo === tipo && Math.abs(u.Py - hk.Py) < 1e-6 && Math.abs(u.A - hk.A) < 1e-6); };
  const botonUsar = (c, hk, tipo) => (hk && !enUso(c, hk, tipo) ? h('div', { class: 'fila acciones' }, h('button', { class: 'prim', title: 'Pasa este ajuste a la compresibilidad\ncon la que se calcula.', onclick: usarHeckel(c, hk, tipo) }, 'Usar este ajuste')) : null);
  function tarjetaEnsayo(c, g, rhoT) {
    const SIN_G = !g.ok ? 'Falta el tooling (Tooling).' : !pos(rhoT) ? 'Falta la densidad verdadera de la mezcla\n(CQA Mezcla final).' : null;
    const calc = { cab: [['Fracción sólida'], ['Porosidad'], ['Resis\u00ADtencia a la tracción (MPa)'], ['Presión de eyec\u00ADción (MPa)', 'Fuerza de eyección dividida por\nla superficie lateral del comprimido.']],
      celdas: f => {
        const m = f[1], t = f[2], F = f[3], Fej = f[4];
        if (!pos(m) || !pos(t)) return [null, null, null, null];
        if (SIN_G) return [VAC(SIN_G), VAC(SIN_G), VAC(SIN_G), VAC(SIN_G)];
        const W = t - 2 * g.c, D = m / rhoT / (g.A * W + 2 * g.Vc);
        if (!(W > 0 && D > 0 && D < 1)) { const imp = VAC('Fracción sólida de 1 o más: valor imposible.\nCausas posibles: peso, espesor, tooling\no densidad verdadera.'); return [imp, imp, imp, imp]; }
        const st = pos(F) ? N.tensionDesdeFuerza(F, g, t, W) : VAC('Falta la fuerza de rotura diametral.');
        const pej = pos(Fej) ? N.presionEyeccion(Fej, g, W) : null;
        return [{ v: D, dec: 4 }, { v: 1 - D, dec: 4 }, { v: st.v, dec: 2, motivo: st.motivo }, pej ? { v: pej.v, dec: 2, motivo: pej.motivo } : null];
      } };
    const ok = SIN_G ? [] : ensayoDe(c, g, rhoT).filter(r => r.D > 0 && r.D < 1);
    const hk = ok.length >= 3 ? N.ajusteHeckel(ok.map(r => r.P), ok.map(r => r.D), numDe(c.ensayoPmin), numDe(c.ensayoPmax)) : null;
    const rd = rdEnsayo(c), cs = ok.filter(r => r.st != null), sin = SIN_G || SIN_AJ;
    const curvaRD = rd ? Array.from({ length: 41 }, (_, k) => { const e = rd.epsMin + (rd.epsMax - rd.epsMin) * k / 40; return [e, rd.s0 * Math.exp(-rd.b * e)]; }) : null;
    const OPC = 'Intervalo lineal de Heckel.\nOpcional: sin valor se ajusta todo el ensayo.';
    const rdM = c.rd || {}, fijaRD = k => v => { c.rd = Object.assign({}, c.rd, { [k]: v }); };
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Comprimidos fabricados con el tooling definido\na varias presiones de compactación.' }, 'Ensayo de comprimidos (USP <1062>)'),
      tablaDatos(c.ensayo, [['Presión de compactación', 'MPa'], ['Peso individual', 'mg'], ['Espesor', 'mm'], ['Fuerza de rotura diametral', 'N'], ['Fuerza de eyección', 'N', 'Opcional.\nRegistrada por la comprimidora\no el simulador de compactación.']], t => { c.ensayo = t; }, calc),
      par(campo('Presión mínima del intervalo lineal', numDe(c.ensayoPmin), 'MPa', v => { c.ensayoPmin = v; }, OPC),
        campo('Presión máxima del intervalo lineal', numDe(c.ensayoPmax), 'MPa', v => { c.ensayoPmax = v; }, OPC)),
      h('div', { class: 'graficos' },
        ok.length ? grafico([{ pts: ok.map(r => [r.P, Math.log(1 / (1 - r.D))]), nombre: 'Experimental' }].concat(hk ? [{ pts: [[hk.Pmin, hk.Pmin / hk.Py + hk.A], [hk.Pmax, hk.Pmax / hk.Py + hk.A]], tipo: 'linea', nombre: 'Ajuste' }] : []), 'Presión de compactación (MPa)', 'ln[1/(1 − D)]', { titulo: 'Heckel fuera de matriz' })
          : marcoVacio('Heckel fuera de matriz', 'Presión de compactación (MPa)', 'ln[1/(1 − D)]', sin),
        cs.length ? grafico([{ pts: cs.map(r => [1 - r.D, r.st]), nombre: 'Experimental' }].concat(curvaRD ? [{ pts: curvaRD, tipo: 'linea', nombre: 'Ajuste' }] : []), 'Porosidad', 'σt (MPa)', { titulo: 'Ryshkewitch–Duckworth' })
          : marcoVacio('Ryshkewitch–Duckworth', 'Porosidad', 'σt (MPa)', sin)),
      h('div', { class: 'bloques res' },
        h('div', null, bloqueHeckel('Heckel fuera de matriz', hk, sin), botonUsar(c, hk, 'out-of-die')),
        bloque('Ryshkewitch–Duckworth',
          datoR(['Resistencia a porosidad cero ', sim('σ', '0')], rd ? CAL(rd.s0) : VAC(sin), 'MPa', 2, 'Se aplica a la previsión de la resistencia\ndentro de su intervalo de porosidad.'),
          datoR('Constante b', rd ? CAL(rd.b) : VAC(sin), '', 2),
          datoR('Coeficiente de determinación R²', rd ? CAL(rd.r2) : VAC(sin), '', 4),
          datoR('Puntos del ajuste', rd ? { v: String(rd.n), origen: 'calculado' } : VAC(sin), '', 0),
          datoR('Intervalo de porosidad', rd ? { v: nf(rd.epsMin, 3) + '–' + nf(rd.epsMax, 3), origen: 'calculado' } : VAC(sin), '', 0))),
      h('details', null, h('summary', { title: 'Solo sin ensayo de comprimidos:\nparámetros de un ajuste ya hecho,\ncon su intervalo de porosidad.' }, 'Ajuste de Ryshkewitch–Duckworth existente'),
        par([campo(['Resistencia a porosidad cero ', sim('σ', '0')], rdM.s0, 'MPa', fijaRD('s0')), campo('Constante b', rdM.b, '', fijaRD('b'))],
          [campo('Porosidad mínima del ajuste', rdM.epsMin, '', fijaRD('epsMin')), campo('Porosidad máxima del ajuste', rdM.epsMax, '', fijaRD('epsMax'))])));
  }
  function tarjetaCompresibilidad(c, unico) {
    const libH = unico && unico.heckel && unico.heckel.length ? unico.heckel : null;
    const auto = !c.heckelFuente ? heckelEnsayo(c) : null;
    const fuente = c.heckelFuente || (auto ? 'medido' : null);
    const hm = c.heckelFuente === 'medido' ? (c.heckelMed || {}) : auto || {};
    const fija = k => v => { const b = c.heckelFuente === 'medido' ? Object.assign({}, c.heckelMed) : auto ? { Py: auto.Py, A: auto.A, Pmin: auto.Pmin, Pmax: auto.Pmax, tipo: auto.tipo } : {}; b[k] = v; c.heckelMed = b; c.heckelFuente = 'medido'; };
    // Ajuste con datos en matriz (presión y fracción sólida bajo carga)
    const filasP = tablaNum(c.ensayoP).filter(r => r.length >= 2);
    const hkIn = filasP.length >= 3 ? N.ajusteHeckel(filasP.map(r => r[0]), filasP.map(r => r[1]), numDe(c.inPmin), numDe(c.inPmax)) : null;
    const e = libH ? libH[c.heckelLib || 0] : null;
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Ajuste de Heckel con el que se calcula\nla fracción sólida a la presión de trabajo.' }, 'Compresibilidad'),
      h('div', { class: 'opciones' },
        h('button', { class: 'opcion' + (fuente === 'medido' ? ' sel' : ''), title: 'Ajuste del ensayo de comprimidos,\ndel registro de la comprimidora\no valores introducidos.', onclick: () => { if (c.heckelFuente !== 'medido') { if (auto) c.heckelFuente = null; else c.heckelFuente = 'medido'; } guardar(); render(); } }, h('b', null, 'Datos experimentales')),
        h('button', { class: 'opcion' + (fuente === 'biblioteca' ? ' sel' : ''), disabled: !libH, title: libH ? 'Ajuste publicado para esta materia prima.' : unico ? 'Sin ajuste completo publicado\npara esta materia prima.' : 'Solo con una única materia prima al 100 %.', onclick: () => { c.heckelFuente = 'biblioteca'; guardar(); render(); } }, h('b', null, 'Datos publicados'))),
      fuente === 'biblioteca' && e ? [
        h('div', { class: 'campos' }, h('label', { class: 'campo' }, h('span', { title: (e.cond || '') + '\n' + (B.REF[e.ref] ? citaBreve(e.ref) : e.refTexto || '') }, 'Ajuste publicado'),
          h('select', { onchange: ev => { c.heckelLib = Number(ev.target.value); guardar(); render(); } }, libH.map((x, i) => h('option', { value: i, selected: i === (c.heckelLib || 0) }, `Py ${nf(x.Py, 1)} MPa; A ${nf(x.A, 3)}; ${x.fuente}`))), h('span'))),
        e.nota ? h('div', { class: 'aviso', title: e.nota }, 'Ajuste publicado sin intervalo de presión: caracteriza la materia prima, no predice la fracción sólida.') : null] : null,
      fuente === 'medido' ? [
        par([h('label', { class: 'campo' }, h('span', { title: 'En matriz: bajo carga.\nFuera de matriz: comprimidos expulsados.' }, 'Tipo de análisis'), h('select', { onchange: ev => { fija('tipo')(ev.target.value); guardar(); render(); } },
            h('option', { value: 'in-die', selected: hm.tipo !== 'out-of-die' }, 'En matriz'), h('option', { value: 'out-of-die', selected: hm.tipo === 'out-of-die' }, 'Fuera de matriz')), h('span')),
          campo(['Presión de fluencia ', sim('P', 'y')], hm.auto ? Math.round(hm.Py * 10) / 10 : hm.Py, 'MPa', fija('Py')), campo('Ordenada en el origen A', hm.auto ? Math.round(hm.A * 1e4) / 1e4 : hm.A, '', fija('A'))],
          [campo('Presión mínima del ajuste', hm.Pmin, 'MPa', fija('Pmin')), campo('Presión máxima del ajuste', hm.Pmax, 'MPa', fija('Pmax'), 'Fuera de este intervalo no se calcula.')]),
        h('details', null, h('summary', null, 'Ajuste con datos de presión y fracción sólida en matriz'),
          tablaDatos(c.ensayoP, [['Presión de compactación', 'MPa'], ['Fracción sólida en matriz', '']], t => { c.ensayoP = t; }),
          par(campo('Presión mínima del intervalo lineal', numDe(c.inPmin), 'MPa', v => { c.inPmin = v; }, 'Intervalo lineal de Heckel.\nOpcional: sin valor se ajustan todos los puntos.'), campo('Presión máxima del intervalo lineal', numDe(c.inPmax), 'MPa', v => { c.inPmax = v; }, 'Intervalo lineal de Heckel.\nOpcional: sin valor se ajustan todos los puntos.')),
          h('div', { class: 'graficos' },
            filasP.length ? grafico([{ pts: filasP.map(r => [r[0], r[1]]) }], 'Presión de compactación (MPa)', 'Fracción sólida en matriz', { titulo: 'Compresibilidad en matriz' }) : marcoVacio('Compresibilidad en matriz', 'Presión de compactación (MPa)', 'Fracción sólida en matriz', 'Necesita tres puntos o más.'),
            filasP.length ? grafico([{ pts: filasP.filter(r => r[1] > 0 && r[1] < 1).map(r => [r[0], Math.log(1 / (1 - r[1]))]), nombre: 'Experimental' }].concat(hkIn ? [{ pts: [[hkIn.Pmin, hkIn.Pmin / hkIn.Py + hkIn.A], [hkIn.Pmax, hkIn.Pmax / hkIn.Py + hkIn.A]], tipo: 'linea', nombre: 'Ajuste' }] : []), 'Presión de compactación (MPa)', 'ln[1/(1 − D)]', { titulo: 'Heckel en matriz' }) : marcoVacio('Heckel en matriz', 'Presión de compactación (MPa)', 'ln[1/(1 − D)]', 'Necesita tres puntos o más.')),
          h('div', { class: 'bloques res' }, h('div', null, bloqueHeckel('Heckel en matriz', hkIn, 'Necesita tres puntos o más.'), botonUsar(c, hkIn, 'in-die')), h('div')))] : null);
  }
  function tarjetaER(c) {
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Recuperación elástica'),
      par(campo('Recuperación elástica en matriz', c.erIn, '%', v => { c.erIn = v; }, 'A la presión de trabajo, dentro de la matriz.\nSe mide con la comprimidora instrumentada.\nDa la expansión en matriz\ny el tiempo de descompresión.'),
        campo('Recuperación elástica tras la eyección', c.er, '%', v => { c.er = v; }, 'A la presión de trabajo: aumento de altura\ndel comprimido expulsado respecto\na la altura bajo carga.\nNecesaria con Heckel en matriz.')));
  }
  function tarjetaAdherencia(c) {
    const si = pos(c.phiW) && pos(c.phiK) ? c.phiW / c.phiK : null;
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Adherencia a los punzones'),
      par([campo('Ángulo de fricción con la pared', c.phiW, '°', v => { c.phiW = v; }, 'Ensayo de fricción con la pared\nsobre una probeta del acero del punzón.'),
        campo('Ángulo cinemático de fricción interna', c.phiK, '°', v => { c.phiK = v; }, 'Ensayo de celda de cizalla de la mezcla.')],
        datoR('Índice de adherencia', si != null ? CAL(si) : VAC('Necesita los dos ángulos.'), '', 3, 'Ángulo de fricción con la pared dividido por\nel ángulo cinemático de fricción interna.\nParekh et al. (2026).')));
  }
  function pasoDatos() {
    if (!S.tipo) return [h('h2', null, 'Datos experimentales'), h('div', { class: 'aviso' }, 'Falta el tipo de comprimido (Producto).')];
    const c = S.capas[capaAct], g = N.geometria(S.tipo === 'tit' && capaAct === 0 ? S.utillajeNucleo : S.utillaje);
    const unico = c.comps.length === 1 && Math.abs((c.comps[0].w || 0) - 100) < 1e-6 ? mat(c.comps[0].id) : null;
    let rhoT = c.rhoTmedida; try { rhoT = rhoT || N.mezcla(entrada().capas[capaAct].comps).rhoT.v; } catch (e) { /* composición incompleta */ }
    return [h('h2', null, 'Datos experimentales'), pestanasCapas(),
      tarjetaEnsayo(c, g, rhoT), tarjetaRegistro(c, g, rhoT), tarjetaCompresibilidad(c, unico), tarjetaER(c), tarjetaPrediccion(c), tarjetaSRS(c, unico), tarjetaAdherencia(c)];
  }

  /* Comprimidos previstos desde la base de datos: curva de compactación publicada de cada componente (Heckel de comprimidos
     expulsados; Choi et al., 2010) o ensayo propio del componente puro; mezcla por fracción de volumen de sólido (Reynolds et al., 2017);
     resistencia con Ryshkewitch–Duckworth del componente (Wu et al., 2005) y regla de Valekar y Buckner (2025) para binarias. */
  function tarjetaPrediccion(c) {
    if (!c.comps || !c.comps.length) return null;
    c.puros = c.puros || {};
    const g = N.geometria(S.utillaje), pred = predDe(c) || [];
    const fuenteCurva = p => p.gur ? 'Datos experimentales' : p.hk ? 'Datos publicados' : null;
    const tablaComp = h('table', { class: 'tcqa tpred' },
      h('thead', null, h('tr', null, h('th', null, 'Componente'), h('th', { class: 'v' }, '% p/p'), h('th', { class: 'txt', title: 'Curva de porosidad del componente puro frente a la presión.' }, 'Compresibilidad'), h('th', { class: 'v', title: 'Presión de fluencia media de Heckel del componente puro.' }, 'Presión de fluencia Py (MPa)'), h('th', { class: 'v', title: 'Intervalo de presión de la curva: fuera de él no se calcula.' }, 'Intervalo de presión (MPa)'), h('th', { class: 'txt', title: 'Resistencia a la tracción del componente puro frente a la porosidad (Ryshkewitch–Duckworth).' }, 'Resistencia'))),
      h('tbody', null, pred.map(p => {
        const cu = N.curvaComp(p), hk = p.hk, rd = p.rd;
        const refHk = hk ? [lugarRef(hk.ref, hk.det), 'Heckel ' + (hk.medio || 'fuera de matriz') + '.', pos(hk.Pmin) && pos(hk.Pmax) ? `Ajuste de ${nf(hk.Pmin, 0)} a ${nf(hk.Pmax, 0)} MPa.` : null].filter(Boolean).join('\n') : p.gur ? 'Ajuste de Gurnham del ensayo del componente puro.' : null;
        const refRd = rd ? (rd.ref && B.REF[rd.ref] ? [lugarRef(rd.ref, rd.det), rd.epsMin != null && rd.epsMax != null ? `Porosidad de ${nf(rd.epsMin, 2)} a ${nf(rd.epsMax, 2)}.` : null, /sin lubricante/i.test(rd.det || '') ? 'Comprimidos sin lubricante.' : null].filter(Boolean).join('\n') : 'Ajuste de los datos experimentales del componente puro.') : null;
        return h('tr', null, h('td', { class: 'cma-n' }, p.nombre), h('td', { class: 'v' }, nf(p.w, 1)),
          h('td', { class: 'txt', title: refHk }, fuenteCurva(p) || h('span', { class: 'vacio-txt' }, 'Sin curva publicada')),
          h('td', { class: 'v', title: refHk }, hk ? nf(hk.Py, 1) : '—'),
          h('td', { class: 'v' }, cu ? nf(cu.Pmin, 0) + '–' + nf(cu.Pmax, 0) : '—'),
          h('td', { class: 'txt', title: refRd }, rd ? (rd.origen === 'literatura' ? 'Datos publicados' : 'Datos experimentales') : h('span', { class: 'vacio-txt' }, 'Sin ajuste publicado')));
      })));
    let res = null;
    const iv = N.intervaloComun(pred);
    const motivoCurvas = pred.filter(p => !N.curvaComp(p) || !pos(p.rhoT)).map(p => p.nombre);
    const sinCurva = motivoCurvas.length ? 'Sin curva de compactación publicada\nni datos experimentales de:\n' + motivoCurvas.join('\n') : !iv ? 'Los intervalos de presión de las curvas\nde los componentes no se solapan.' : null;
    if (sinCurva) res = h('div', { class: 'graficos' }, marcoVacio('Compresibilidad prevista', 'Presión de compactación (MPa)', 'Fracción sólida', sinCurva), marcoVacio('Tabletabilidad prevista', 'Presión de compactación (MPa)', 'σt (MPa)', sinCurva));
    else {
      const pts = [];
      for (let i = 0; i <= 40; i++) { const P = iv.a + (iv.b - iv.a) * i / 40, e = N.porosidadMezcla(P, pred); if (e.v != null) { const t = N.tsMezclaBinaria(e.v, pred); pts.push({ P, eps: e.v, s: t.v, sm: t.motivo }); } }
      const hkM = pts.length >= 3 ? N.ajusteHeckel(pts.map(q => q.P), pts.map(q => 1 - q.eps)) : null;
      const sP = pts.filter(q => q.s != null);
      const ref0 = N.porosidadMezcla(pts.length ? pts[0].P : iv.a, pred);
      res = [
        h('div', { class: 'bloques res' },
          h('div', { class: 'campos' },
            datoR('Fracción sólida del comprimido a ' + nf(iv.a, 0) + ' MPa', pts.length ? CAL(1 - pts[0].eps) : VAC('Sin puntos calculables.'), '', 4),
            datoR('Fracción sólida del comprimido a ' + nf(iv.b, 0) + ' MPa', pts.length ? CAL(1 - pts[pts.length - 1].eps) : VAC('Sin puntos calculables.'), '', 4)),
          h('div', { class: 'campos' },
            datoR(['Presión de fluencia ', sim('P', 'y'), ' de la curva prevista'], hkM ? { v: hkM.Py, origen: 'calculado', nota: `Ajuste de Heckel de la curva prevista,\n${nf(hkM.Pmin, 0)}–${nf(hkM.Pmax, 0)} MPa.` } : VAC('Sin curva prevista.'), 'MPa', 1))),
        h('div', { class: 'graficos' },
          grafico([{ pts: pts.map(q => [q.P, 1 - q.eps]), tipo: 'linea', nombre: 'Mezcla prevista' }].concat(pred.map(p => { const cu = N.curvaComp(p); return { pts: pts.map(q => [q.P, 1 - cu.eps(q.P)]), tipo: 'linea', nombre: p.nombre }; })), 'Presión de compactación (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad prevista' }),
          grafico([{ pts: sP.map(q => [q.P, q.s]), tipo: 'linea', nombre: 'Mezcla prevista' }], 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad prevista', refY: [{ v: B.CRITERIOS.sigmaMin.v, nombre: '1,7 MPa' }], vacio: (pts.find(q => q.sm) || {}).sm || 'Sin resistencia calculable.' }))];
    }
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Compresibilidad: curvas de los componentes puros\ncombinadas por fracción de volumen (Reynolds et al., 2017).\nResistencia: Valekar y Buckner (2025), mezclas binarias.\nSolo en el intervalo común de las curvas.' }, 'Previsión desde la composición'),
      tablaComp, res,
      h('details', null, h('summary', null, 'Datos experimentales de componentes puros'),
        !g.ok ? h('div', { class: 'aviso' }, 'Falta el tooling (Tooling).') : null,
        c.comps.map(x => {
          const m = mat(x.id), rhoT = rhoTde(m), pu = c.puros[x.id] = c.puros[x.id] || {};
          const a = analizarPuro(pu.ensayo, rhoT, g);
          return [h('h4', null, (m ? m.grado || m.nombre : x.id) + `, ${nf(x.w, 1)} %`),
            tablaDatos(pu.ensayo, [['Presión de compactación', 'MPa'], ['Peso individual', 'mg'], ['Espesor', 'mm'], ['Fuerza de rotura diametral', 'N']], t => { pu.ensayo = t; }),
            a ? tablaR([
              filaR('Constante K de Gurnham', a.gur ? { v: a.gur.K, origen: 'calculado', eq: 'ε = −(1/K)·ln(P/P0), ajuste a los datos experimentales', ref: ['reynolds2017', 'corrigan2024'] } : { v: null, origen: 'vacio', motivo: 'Se necesitan 3 comprimidos con porosidad entre 0 y 1.' }, '', 2),
              a.gur ? filaR(['Presión ', sim('P', '0'), ' de Gurnham'], { v: a.gur.P0, origen: 'calculado', eq: `R² = ${nf(a.gur.r2, 4)}; ensayado ${nf(a.gur.Pmin, 0)}–${nf(a.gur.Pmax, 0)} MPa` }, 'MPa', 0) : null,
              filaR('Resistencia a porosidad cero σ0', a.rd ? { v: a.rd.s0, origen: 'calculado', eq: `b = ${nf(a.rd.b, 2)}; R² = ${nf(a.rd.r2, 4)}; ε ${nf(a.rd.epsMin, 3)}–${nf(a.rd.epsMax, 3)}`, ref: ['ryshkewitch1953'] } : { v: null, origen: 'vacio', motivo: 'Se necesitan 3 comprimidos con resistencia calculable.' }, 'MPa', 2)]) : null];
        })));
  }

  /* Sensibilidad a la velocidad de deformación (Roberts y Rowe, 1985): SRS = (Py,rápida − Py,lenta)/Py,rápida × 100. */
  function tarjetaSRS(c, unico) {
    const sr = c.srs = c.srs || {};
    const lib = unico && unico.props && Number.isFinite(unico.props.pyLento) && Number.isFinite(unico.props.pyRapido) ? unico : null;
    const r = N.srs(sr.lenta, sr.rapida), rl = lib ? N.srs(lib.props.pyLento, lib.props.pyRapido) : null;
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Presión de fluencia medida a dos velocidades de punzón.\nRoberts y Rowe (1985).' }, 'Sensibilidad a la velocidad de deformación'),
      par([campo(['Presión de fluencia ', sim('P', 'y'), ' a velocidad lenta'], sr.lenta, 'MPa', v => { sr.lenta = v; }), campo('Velocidad lenta del punzón', sr.vLenta, 'mm/s', v => { sr.vLenta = v; })],
        [campo(['Presión de fluencia ', sim('P', 'y'), ' a velocidad rápida'], sr.rapida, 'MPa', v => { sr.rapida = v; }), campo('Velocidad rápida del punzón', sr.vRapida, 'mm/s', v => { sr.vRapida = v; })]),
      par(datoR('Sensibilidad a la velocidad de deformación', r, '%', 1, 'Aumento relativo de la presión de fluencia\nde la velocidad lenta a la rápida.'),
        rl ? datoR('Valor publicado de la materia prima', rl, '%', 1, `Presión de fluencia lenta ${nf(lib.props.pyLento, 1)} MPa\ny rápida ${nf(lib.props.pyRapido, 1)} MPa.\n${fuentesBreves(lib.fuentes)}`) : null));
  }

  /* Dibujo del tooling a escala (mm): planta de la punta y secciones por el eje menor y por el eje mayor, con punzón superior,
     punzón inferior, matriz y comprimido. La disposición se adapta al ancho disponible (vistas en fila o apiladas) y se redibuja
     mientras se escriben las dimensiones. Sin geometría completa se dibujan los marcos de las vistas con lo que falta. */
  function dibujoUtillaje(g, banda, forma, falta, ancho) {
    const TW = Math.round((ancho || anchoGrafico(true)) / zoom);
    const redonda = g && g.ok ? g.redonda : forma === 'round';
    const vistas = redonda ? ['planta', 'menor'] : ['planta', 'menor', 'mayor'];
    const fila = TW / vistas.length >= 460, cw = fila ? TW / vistas.length : TW, ch = 330;
    const W = TW, H = fila ? ch : ch * vistas.length;
    const tit = { planta: 'Planta de la punta', menor: redonda ? 'Sección por el diámetro' : 'Sección por el eje menor', mayor: 'Sección por el eje mayor' };
    const y0 = k => fila ? 0 : vistas.indexOf(k) * ch;
    const pos0 = k => { const i = vistas.indexOf(k), x = fila ? i * cw + cw / 2 : cw / 2; return k === 'planta' ? [x, y0(k) + 28 + (ch - 70) / 2] : [x, y0(k) + 52 + (ch - 88) / 2]; };
    const T = (x, y, t, o) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${(o && o.fs) || 12}" text-anchor="${(o && o.a) || 'middle'}" fill="${(o && o.c) || '#3b4047'}"${o && o.w ? ' font-weight="600"' : ''}>${t}</text>`;
    const L_ = (x1, y1, x2, y2, o) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${(o && o.c) || '#3b4047'}" stroke-width="${(o && o.w) || 1}"${o && o.d ? ` stroke-dasharray="${o.d}"` : ''}${o && o.m ? ' marker-start="url(#fl)" marker-end="url(#fl)"' : ''}/>`;
    let s = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dibujo del tooling"><defs><marker id="fl" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#3b4047"/></marker><pattern id="rayado" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#9aa0a7" stroke-width="1"/></pattern></defs>`;
    vistas.forEach(k => { const [cx] = pos0(k); s += T(cx, y0(k) + 18, tit[k], { fs: 13, c: '#15171a', w: 1 }); });
    if (!g || !g.ok) {
      vistas.forEach(k => { const [cx] = pos0(k); s += `<rect x="${(cx - cw / 2 + 12).toFixed(1)}" y="${(y0(k) + 30).toFixed(1)}" width="${(cw - 24).toFixed(1)}" height="${ch - 48}" fill="none" stroke="#d5d8dc"/>`; });
      return h('div', { class: 'dibujo', title: 'Falta:\n' + (falta || []).join('\n'), html: s + '</svg>' });
    }
    const bh = pos(banda) ? banda : 0, Tt = bh + 2 * g.c, pTip = Math.max(1.2, 0.3 * g.W), dw = Math.max(0.6, 0.1 * g.W);
    // escala común a todas las vistas, para que las proporciones se comparen directamente
    const anchoMax = redonda ? g.W : g.L;
    const esc = Math.min((cw - 240) / (anchoMax + 2 * dw), (ch - 88) / (Tt + 2 * pTip), (ch - 80) / g.W, (cw - 120) / g.L);
    const f2 = x => nf(x, 2), f3 = x => nf(x, 3);
    // planta
    { const [cx, cy] = pos0('planta');
      const pl = g.contorno.map(([x, y]) => (cx + x * esc).toFixed(1) + ',' + (cy - y * esc).toFixed(1)).join(' ');
      s += `<polygon points="${pl}" fill="#e4e7ea" stroke="#3b4047" stroke-width="2"/>`;
      if (g.land > 0) s += `<polygon points="${g.contornoInt.map(([x, y]) => (cx + x * esc).toFixed(1) + ',' + (cy - y * esc).toFixed(1)).join(' ')}" fill="none" stroke="#6b7178" stroke-width="1"/>`;
      s += L_(cx - (g.L / 2 + 0.8) * esc, cy, cx + (g.L / 2 + 0.8) * esc, cy, { d: '8 3 2 3', c: '#6b7178' }) + L_(cx, cy - (g.W / 2 + 0.8) * esc, cx, cy + (g.W / 2 + 0.8) * esc, { d: '8 3 2 3', c: '#6b7178' });
      const yb = cy + g.W / 2 * esc + 22;
      s += L_(cx - g.L / 2 * esc, yb, cx + g.L / 2 * esc, yb, { m: 1 }) + T(cx, yb + 16, (redonda ? 'Ø ' : '') + f2(g.L) + ' mm');
      if (!redonda) { const xb = cx + g.L / 2 * esc + 22; s += L_(xb, cy - g.W / 2 * esc, xb, cy + g.W / 2 * esc, { m: 1 }) + `<text x="${xb + 14}" y="${cy}" font-size="12" fill="#3b4047" text-anchor="middle" transform="rotate(-90 ${xb + 14} ${cy})">${f2(g.W)} mm</text>`; }
    }
    // secciones: perfil de la copa z(s) desde el borde de la banda (motor: g.zSec)
    const zMenor = y => g.zSec('menor', y), zMayor = x => g.zSec('mayor', x);
    const etiquetaCopa = eje => {
      const cp = g.compuesta, bz = g.bisel, rb = g.borde, rad = eje === 'menor' ? g.RW : g.RL;
      if (!(g.c > 0)) return 'Cara plana';
      if (g.copa === 'compuesta') return `R central ${f2(eje === 'menor' ? cp.R1W : cp.R1L)} mm · R borde ${f2(eje === 'menor' ? cp.R2W : cp.R2L)} mm`;
      if (g.copa === 'concava_bisel') return `Bisel ${nf(bz.ang, 1)}° · R copa ${f2(rad)} mm`;
      if (g.copa === 'plana_bisel') return `Bisel ${nf(bz.ang, 1)}°`;
      if (g.copa === 'plana_redondeada') return `R borde ${f2(rb.Rb)} mm`;
      return `R copa ${f2(rad)} mm`;
    };
    const seccion = (k, semi, zf) => {
      const [cx, cy] = pos0(k), n = 160, X = v => cx + v * esc, Y = v => cy - v * esc, top = Tt / 2 + pTip;
      let cara = []; for (let i = 0; i <= n; i++) { const t = -semi + 2 * semi * i / n; cara.push([t, bh / 2 + Math.max(0, zf(t))]); }
      const pts = a => a.map(([x, y]) => X(x).toFixed(1) + ',' + Y(y).toFixed(1)).join(' ');
      let t = '';
      t += `<rect x="${X(-semi - dw).toFixed(1)}" y="${Y(top).toFixed(1)}" width="${(dw * esc).toFixed(1)}" height="${(2 * top * esc).toFixed(1)}" fill="url(#rayado)" stroke="#6b7178"/>`;
      t += `<rect x="${X(semi).toFixed(1)}" y="${Y(top).toFixed(1)}" width="${(dw * esc).toFixed(1)}" height="${(2 * top * esc).toFixed(1)}" fill="url(#rayado)" stroke="#6b7178"/>`;
      t += `<polygon points="${pts([[-semi, top], [semi, top]])} ${pts(cara.slice().reverse())}" fill="#c9cdd2" stroke="#3b4047" stroke-width="1.5"/>`;
      t += `<polygon points="${pts([[-semi, -top], [semi, -top]])} ${pts(cara.slice().reverse().map(([x, y]) => [x, -y]))}" fill="#c9cdd2" stroke="#3b4047" stroke-width="1.5"/>`;
      t += `<polygon points="${pts(cara)} ${pts(cara.slice().reverse().map(([x, y]) => [x, -y]))}" fill="#fff" stroke="#15171a" stroke-width="2"/>`;
      t += L_(X(-semi - dw - 0.4), cy, X(semi + dw + 0.4), cy, { d: '8 3 2 3', c: '#9aa0a7' });
      if (2 * semi * esc >= 110) t += T(X(0), Y(top) + 14, 'Punzón superior', { fs: 10.5, c: '#3b4047' }) + T(X(0), Y(-top) - 6, 'Punzón inferior', { fs: 10.5, c: '#3b4047' });
      const yb = Y(-top) + 9; t += L_(X(-semi), yb, X(semi), yb, { m: 1 });
      t += T(X(0), yb + 15, `${f2(2 * semi)} mm`, { fs: 12 });
      const xr = X(semi + dw) + 14;
      if (Tt > 0 && bh > 0) {
        t += L_(xr, Y(Tt / 2), xr, Y(-Tt / 2), { m: 1 }) + T(xr + 6, cy - 4, `${f3(Tt)}`, { a: 'start', fs: 11 }) + T(xr + 6, cy + 10, 'espesor', { a: 'start', fs: 10.5, c: '#6b7178' });
        const xr2 = xr + 52; t += L_(xr2, Y(bh / 2), xr2, Y(-bh / 2), { m: 1 }) + T(xr2 + 6, cy - 4, `${f3(bh)}`, { a: 'start', fs: 11 }) + T(xr2 + 6, cy + 10, 'banda', { a: 'start', fs: 10.5, c: '#6b7178' });
      }
      if (g.c > 0) {
        const xl = X(-semi - dw) - 12;
        t += L_(xl, Y(bh / 2), xl, Y(bh / 2 + g.c), {}) + L_(xl - 4, Y(bh / 2), X(-semi), Y(bh / 2), { c: '#9aa0a7', d: '2 2' }) + L_(xl - 4, Y(bh / 2 + g.c), X(0), Y(bh / 2 + g.c), { c: '#9aa0a7', d: '2 2' });
        t += T(xl - 4, Y(bh / 2 + g.c / 2) + 4, `c ${f3(g.c)}`, { a: 'end', fs: 11 });
      }
      t += T(X(0), y0(k) + 38, etiquetaCopa(k), { fs: 12, c: '#15171a' });
      return t;
    };
    s += seccion('menor', g.W / 2, zMenor);
    if (!redonda) s += seccion('mayor', g.L / 2, zMayor);
    return h('div', { class: 'dibujo', html: s + '</svg>' });
  }

  function bandaDe(u) {
    try {
      const R = N.comprimido(entrada());
      if (u === S.utillajeNucleo) return R.tit && R.tit.nucleo && R.tit.nucleo.bandaOut ? R.tit.nucleo.bandaOut.v : null;
      if (S.tipo === 'tit') return pos(S.bandaTotal) ? S.bandaTotal : null;
      return R.bandaOut ? R.bandaOut.v : null;
    } catch (e) { return null; }
  }
  /* ---------- Tooling ---------- */
  const fmtN = v => (typeof v === 'number' ? v.toLocaleString('es-ES', { maximumFractionDigits: 3 }) : v);
  const SIN_BD = 'Sin dato en la base de datos.\nSe añade en Bases de datos.';
  const claseTooling = m => { if (!m || !m.tool) return null; const pz = punzones().find(x => x.id === m.tool); return pz ? pz.clase : String(m.tool).toUpperCase(); };
  const levasDe = m => (!m || m.levas == null ? [] : (Array.isArray(m.levas) ? m.levas : String(m.levas).split(/[;\s]+/).map(lee)).filter(pos));
  /* Cabeza del punzón para los tiempos de compresión: la del tipo de punzón elegido en Tooling. */
  function cabezaPunzon() { const t = punzonDe(S.utillaje); return { plano: t && pos(t.plano) ? t.plano : null, r2: t && pos(t.r2) ? t.r2 : null, tipo: t }; }
  function tarjetaTipoPunzon(u) {
    const t = punzonDe(u), maq = maquinaDe(S.prensa), cm = claseTooling(maq);
    const sel = h('select', { onchange: e => { u.tipoPunzon = e.target.value || undefined; guardar(); render(); } }, h('option', { value: '' }, ''),
      punzones().map(x => h('option', { value: x.id, selected: u.tipoPunzon === x.id }, x.nombre)));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Tipo de punzón'),
      h('div', { class: 'campos libre' }, h('label', { class: 'campo' }, h('span', { title: 'Las medidas normalizadas se cargan de la base de datos.\nSe modifican en Bases de datos.' }, 'Norma y tipo'), sel, h('span'))),
      t && cm && t.clase && cm !== String(t.clase).toUpperCase() ? h('div', { class: 'aviso' }, `La comprimidora elegida admite tooling ${cm} y este punzón es ${t.clase}.`) : null,
      t ? h('div', { class: 'bloques' },
        bloque('Cabeza',
          dato('Diámetro del plano', t.plano, 'mm', 'Parte plana de la cabeza que contacta con el rodillo.\nFija el tiempo de permanencia.'),
          dato('Radio de la parte abovedada', t.r2, 'mm', 'Radio de curvatura de la cabeza\nentre el plano y su parte más ancha.'),
          dato('Unión entre el plano y la parte más ancha', t.union, 'mm'),
          dato('Recorrido en contacto con el rodillo', t.recorrido, 'mm', 'Recorrido vertical del punzón\nmientras la cabeza toca el rodillo.')),
        bloque('Cuerpo y matriz', dato('Diámetro del cuerpo', t.cuerpo, 'mm'), dato('Diámetro exterior de la matriz', t.matriz, 'mm'))) : null);
  }
  function editorUtillaje(u, titulo) {
    if (u.copa === 'bisel') u.copa = 'plana_bisel';
    const g = N.geometria(u), banda = bandaDe(u);
    // Con anchura suficiente, los campos y las medidas van a la izquierda y el dibujo a la derecha.
    const rem = 16 * zoom, total = anchoGrafico(true), dos = total >= 66 * rem, wDib = dos ? total - 32.5 * rem : total;
    const dib = h('div', null, dibujoUtillaje(g, banda, u.forma, g.ok ? null : g.falta, wDib));
    const redibujar = () => { const g2 = N.geometria(u); dib.replaceChildren(dibujoUtillaje(g2, banda, u.forma, g2.ok ? null : g2.falta, wDib)); };
    const campoU = (etq, k, ayuda, ud) => campo(etq, u[k], ud || 'mm', v => { u[k] = v; }, ayuda, { oninput: e => { u[k] = lee(e.target.value); redibujar(); } });
    const copa = u.copa || 'concava', alargada = u.forma && u.forma !== 'round' && u.forma !== 'capsule';
    const tsm = u.forma === 'round' && copa === 'concava' && pos(u.D) ? EQ.filaTSM(u.D) : null;
    const camposCopa = [];
    if (copa === 'concava') {
      camposCopa.push(campoU('Profundidad de copa', 'c', '0 para cara plana.'));
      if (tsm) camposCopa.push(h('label', { class: 'campo' }, h('span', { title: 'Profundidades de copa normalizadas TSM para este diámetro.\nAl elegir una se rellena la profundidad de copa.' }, 'Copa normalizada TSM'),
        h('select', { onchange: e => { if (e.target.value !== '') { u.c = tsm[Number(e.target.value) + 1]; guardar(); render(); } } }, h('option', { value: '' }, ''),
          EQ.TSM_COPA.tipos.map((t, j) => h('option', { value: j, selected: pos(u.c) && Math.abs(u.c - tsm[j + 1]) < 1e-6 }, t + ', ' + nf(tsm[j + 1], 3) + ' mm'))), h('span')));
    } else if (copa === 'compuesta') {
      camposCopa.push(campoU('Profundidad de copa', 'c', 'De la tierra al fondo de la copa.'),
        campoU(alargada ? 'Radio central, eje menor' : 'Radio central', 'R1W', 'Radio del arco central de la copa.'),
        campoU(alargada ? 'Radio de borde, eje menor' : 'Radio de borde', 'R2W', 'Radio del arco que une el arco central con la tierra.'));
      if (alargada) camposCopa.push(campoU('Radio central, eje mayor', 'R1L', 'Radio del arco central en el eje mayor.'), campoU('Radio de borde, eje mayor', 'R2L', 'Radio del arco de borde en el eje mayor.'));
    } else if (copa === 'concava_bisel') {
      camposCopa.push(campoU('Profundidad de copa', 'c', 'Profundidad total, de la tierra al centro de la cara.'),
        campoU('Profundidad del bisel', 'cb', 'Altura vertical del bisel.'), campoU('Ángulo del bisel', 'ang', 'Medido desde el plano de la tierra.', '°'));
    } else if (copa === 'plana_redondeada') {
      camposCopa.push(campoU('Profundidad del borde', 'c', 'Altura del arco del borde, de la tierra a la cara plana.'), campoU('Radio del borde', 'Rb', 'Radio del arco que une la tierra con la cara plana.'));
    } else {
      camposCopa.push(campoU('Profundidad del bisel', 'c', 'Altura vertical del bisel, de la tierra a la cara plana.'), campoU('Ángulo del bisel', 'ang', 'Medido desde el plano de la tierra.', '°'));
    }
    const V = v => ({ v, origen: 'calculado' });
    const espesor = pos(banda) && g.ok ? banda + 2 * g.c : null;
    const conRadio = g.ok && g.c > 0 && (g.copa === 'concava' || g.copa === 'concava_bisel');
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, titulo), h('div', { class: dos ? 'dos' : null }, h('div', null,
      h('label', { class: 'campo' }, h('span', null, 'Forma'), h('select', { onchange: e => { u.forma = e.target.value || undefined; guardar(); render(); } }, h('option', { value: '' }, ''),
        [['round', 'Redondo'], ['capsule', 'Cápsula'], ['oblong', 'Oblongo'], ['modcap', 'Cápsula modificada'], ['ellipse', 'Elíptico']].map(([v, t]) => h('option', { value: v, selected: u.forma === v }, t))), h('span')),
      u.forma && u.forma !== 'round' ? campoU('Diámetro mayor', 'L', 'Eje mayor del contorno.') : null,
      campoU(u.forma === 'round' ? 'Diámetro' : 'Diámetro menor', 'D', u.forma === 'round' ? null : 'Eje menor del contorno.'),
      u.forma === 'oblong' ? campoU('Radio de extremo', 'rEnd', 'Radio de los extremos.\nEl radio lateral se calcula.') : null,
      u.forma === 'modcap' ? campoU('Radio lateral', 'rSide', 'Radio de los lados.\nEl radio de extremo se calcula.') : null,
      campoU('Tierra', 'land', 'Anchura plana entre el borde de la punta y el inicio de la copa.\n0 si no tiene.'),
      h('label', { class: 'campo' }, h('span', null, 'Tipo de copa'), h('select', { onchange: e => { u.copa = e.target.value; guardar(); render(); } },
        [['concava', 'Cóncava'], ['compuesta', 'Cóncava compuesta'], ['concava_bisel', 'Cóncava con borde biselado'], ['plana_redondeada', 'Plana con borde redondeado'], ['plana_bisel', 'Plana con borde biselado']]
          .map(([v, t]) => h('option', { value: v, selected: copa === v }, t))), h('span')),
      camposCopa,
      g.ok ? (g.avisos || []).map(a => h('div', { class: 'aviso' }, a)) : null,
      g.ok ? tablaR([
        g.Rs && u.forma === 'oblong' ? filaR('Radio lateral', V(g.Rs), 'mm', 3) : null,
        g.Re && u.forma === 'modcap' ? filaR('Radio de extremo', V(g.Re), 'mm', 3) : null,
        conRadio ? filaR(alargada ? 'Radio de copa, eje menor' : 'Radio de copa', V(g.RW), 'mm', 3) : null,
        conRadio && alargada ? filaR('Radio de copa, eje mayor', V(g.RL), 'mm', 3) : null,
        g.bisel ? filaR('Anchura del bisel', V(g.bisel.w), 'mm', 3) : null,
        g.borde ? filaR('Anchura del borde redondeado', V(g.borde.w), 'mm', 3) : null,
        filaR('Área de la matriz', V(g.A), 'mm²', 3),
        filaR('Perímetro', V(g.per), 'mm', 3),
        filaR('Volumen de una copa', V(g.Vc), 'mm³', 3),
        filaR('Superficie de una cara', V(g.SAcara), 'mm²', 3),
        filaR('Altura de banda', pos(banda) ? V(banda) : { v: null, motivo: 'Se calcula con la formulación y el proceso.' }, 'mm', 3),
        filaR('Espesor del comprimido', espesor ? V(espesor) : { v: null, motivo: 'Necesita la altura de banda.' }, 'mm', 3),
        filaR('Volumen del comprimido', espesor ? V(g.A * banda + 2 * g.Vc) : { v: null, motivo: 'Necesita la altura de banda.' }, 'mm³', 2),
        filaR('Superficie del comprimido', espesor ? V(2 * g.SAcara + g.per * banda) : { v: null, motivo: 'Necesita la altura de banda.' }, 'mm²', 2)], ['Medida calculada', 'Valor'])
        : null), dib));
  }
  function paso4() {
    if (!S.tipo) return [h('h2', null, 'Tooling'), h('div', { class: 'aviso' }, 'Falta el tipo de comprimido (Producto).')];
    return [h('h2', null, 'Tooling'),
      tarjetaTipoPunzon(S.utillaje),
      editorUtillaje(S.utillaje, S.tipo === 'tit' ? 'Punta del comprimido final' : 'Punta del punzón'),
      S.tipo === 'tit' ? editorUtillaje(S.utillajeNucleo, 'Punta del núcleo') : null];
  }

  /* ---------- Proceso y equipo ---------- */
  /* Las dos tarjetas se ordenan por las etapas del ciclo: torreta, llenado, precompresión, compresión principal y eyección.
     Cada etapa es un bloque con sus campos alineados; los bloques de «Equipo» y de «Proceso» ocupan las mismas columnas. */
  const bloque = (titulo, ...hijos) => h('section', { class: 'bloque' }, h('div', { class: 'etq' }, titulo), h('div', { class: 'campos' }, hijos));
  const dato = (n, v, ud, ay) => h('div', { class: 'dato' }, h('span', { title: ay || null }, n),
    v == null || v === '' ? h('span', { class: 'nd', title: SIN_BD }, '—') : h('span', { class: 'v' }, fmtN(v) + (ud ? ' ' + ud : '')));
  const noNeg = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  /* Posiciones de los punzones bajo un rodillo, referidas a la mesa de matrices: penetración de la punta superior y
     profundidad de la punta inferior. Su diferencia es la distancia entre puntas. */
  const distPos = (pen, prof) => (noNeg(pen) && pos(prof) && prof > pen ? prof - pen : null);
  const hInDe = () => { const p = S.prensa || {}; return distPos(p.penSup, p.profInf); };

  function tarjetaEquipo(p) {
    const maq = maquinaDe(p), lista = comprimidoras(), fabs = [...new Set(lista.map(x => x.fab))];
    const sel = h('select', { onchange: e => {
      p.maquina = e.target.value || undefined; const m = maquinaDe(p);
      if (m) { const pz = punzones().find(x => x.id === m.tool); if (pz && !S.utillaje.tipoPunzon) S.utillaje.tipoPunzon = pz.id; const lv = levasDe(m); if (lv.length && !lv.includes(p.leva)) p.leva = null; }
      guardar(); render(); } },
      h('option', { value: '' }, ''), fabs.map(f => h('optgroup', { label: f }, lista.filter(x => x.fab === f).map(x => h('option', { value: x.id, selected: p.maquina === x.id }, x.fab + ' ' + x.mod)))));
    const rango = (a, b) => (a == null || b == null ? null : fmtN(a) + ' a ' + fmtN(b));
    const pz = maq && punzones().find(x => x.id === maq.tool), lv = levasDe(maq);
    const DESF = 'Distancia sobre el círculo de paso entre el eje\ndel rodillo superior y el del inferior.\nPositiva si el inferior va después.';
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Equipo'),
      h('div', { class: 'campos libre' }, h('label', { class: 'campo' }, h('span', { title: 'Las dimensiones se cargan de la base de datos.\nSe modifican en Bases de datos.' }, 'Comprimidora'), sel, h('span'))),
      maq ? h('div', { class: 'bloques' },
        bloque('Torreta',
          dato('Estaciones', maq.n), dato('Salidas', maq.sal, '', 'Comprimidos por estación y vuelta.'),
          dato('Tooling', pz ? pz.nombre : maq.tool),
          dato(['Diámetro del plato ', sim('D', 'mt')], maq.pcd, 'mm', 'Diámetro entre centros de punzones opuestos.'),
          dato('Velocidad', rango(maq.rpmMin, maq.rpmMax), 'rpm'),
          dato('Producción', pos(maq.n) && pos(maq.sal) && maq.rpmMin != null && pos(maq.rpmMax) ? rango(maq.n * maq.sal * maq.rpmMin * 60, maq.n * maq.sal * maq.rpmMax * 60) : null, 'comprimidos/h')),
        bloque('Llenado',
          dato('Boca del repartidor', maq.boca, 'mm', 'Longitud de la abertura de llenado\nsobre el círculo de paso.'),
          dato('Levas de llenado', lv.length ? lv.map(fmtN).join(', ') : null, 'mm', 'Profundidades de las levas de llenado disponibles.'),
          dato('Sobrellenado', rango(maq.sobreMin, maq.sobreMax), 'mm', 'Intervalo de sobrellenado que admite la comprimidora.')),
        bloque('Precompresión',
          dato('Diámetro del rodillo superior', maq.rodPreSup, 'mm'), dato('Diámetro del rodillo inferior', maq.rodPreInf, 'mm'),
          dato('Desfase entre rodillos', maq.desfasePre, 'mm', DESF)),
        bloque('Compresión principal',
          dato('Diámetro del rodillo superior', maq.rodSup, 'mm'), dato('Diámetro del rodillo inferior', maq.rodInf, 'mm'),
          dato('Desfase entre rodillos', maq.desfase, 'mm', DESF),
          dato('Distancia entre centros de rodillos', maq.distPreMain, 'mm', 'Distancia entre los centros del rodillo\nde precompresión y del rodillo principal\ndel mismo lado.')),
        bloque('Eyección',
          dato('Inclinación de la leva de eyección', maq.eyec, '°'))) : null);
  }
  function tarjetaProceso(p) {
    const maq = maquinaDe(p), lv = levasDe(maq), t = punzonDe(S.utillaje), cm = claseTooling(maq), mono = S.tipo === 'mono';
    const avisos = [];
    if (maq && pos(p.rpm) && maq.rpmMin != null && pos(maq.rpmMax) && (p.rpm < maq.rpmMin || p.rpm > maq.rpmMax)) avisos.push(`Velocidad fuera del intervalo de la comprimidora: ${fmtN(maq.rpmMin)} a ${fmtN(maq.rpmMax)} rpm.`);
    if (t && cm && t.clase && cm !== String(t.clase).toUpperCase()) avisos.push(`La comprimidora admite tooling ${cm} y el punzón elegido es ${t.clase}.`);
    if (noNeg(p.penSup) && pos(p.profInf) && p.profInf <= p.penSup) avisos.push('En la compresión principal, la profundidad del punzón inferior debe ser mayor que la penetración del superior.');
    if (noNeg(p.penSupPre) && pos(p.profInfPre) && p.profInfPre <= p.penSupPre) avisos.push('En la precompresión, la profundidad del punzón inferior debe ser mayor que la penetración del superior.');
    const AY_LEVA = 'Profundidad a la que la leva de llenado\nbaja el punzón inferior bajo el repartidor.';
    const leva = lv.length
      ? h('label', { class: 'campo' }, h('span', { title: AY_LEVA }, 'Leva de llenado ', sim('h', 'f')),
        h('select', { onchange: e => { p.leva = lee(e.target.value); guardar(); render(); } }, h('option', { value: '' }, ''), lv.map(x => h('option', { value: x, selected: p.leva === x }, fmtN(x)))), h('span', { class: 'u' }, 'mm'))
      : campo(['Leva de llenado ', sim('h', 'f')], p.leva, 'mm', v => { p.leva = v; }, AY_LEVA);
    const AY_PEN = 'Profundidad de la punta del punzón superior\nbajo la mesa de matrices, en el eje del rodillo.';
    const AY_PROF = 'Profundidad de la punta del punzón inferior\nbajo la mesa de matrices, en el eje del rodillo.';
    const rc = S.realComp = S.realComp || {};
    const principal = [campo('Penetración del punzón superior', p.penSup, 'mm', v => { p.penSup = v; }, AY_PEN)];
    if (S.modo === 'fuerza') {
      if (S.tipo === 'tit') principal.push(campo('Fuerza de compresión del núcleo', S.Fnucleo, 'kN', v => { S.Fnucleo = v; }));
      principal.push(campo(S.tipo === 'tit' || S.capas.length > 1 ? 'Fuerza de compresión final' : 'Fuerza de compresión principal', S.F, 'kN', v => { S.F = v; }, S.capas.length > 1 && S.tipo !== 'tit' ? 'Se aplica a todas las capas.' : null));
    } else if (S.modo === 'posicion') {
      principal.push(campo('Profundidad del punzón inferior', p.profInf, 'mm', v => { p.profInf = v; }, AY_PROF));
      if (mono) principal.push(campo('Fuerza de compresión principal real', rc.F, 'kN', v => { rc.F = v; }, 'Lectura de la comprimidora.\nSi se indica, sustituye a la fuerza predicha.'));
    } else {
      S.capas.forEach(c => principal.push(campo('Fracción sólida objetivo' + (S.capas.length > 1 ? ', ' + c.nombre : ''), c.SF, '', v => { c.SF = v; }, 'Entre 0 y 1.')));
      if (mono) principal.push(campo('Fuerza de compresión principal real', rc.F, 'kN', v => { rc.F = v; }, 'Lectura de la comprimidora.\nSi se indica, sustituye a la fuerza predicha.'));
    }
    if (S.tipo === 'tit') principal.push(campo('Altura de banda del comprimido final', S.bandaTotal, 'mm', v => { S.bandaTotal = v; }, 'Dato de diseño para el balance\nde volumen de la cubierta.'));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Proceso'),
      h('div', { class: 'bloques' },
        bloque('Torreta', campo('Velocidad de la torreta', p.rpm, 'rpm', v => { p.rpm = v; }, maq && maq.rpmMin != null && pos(maq.rpmMax) ? `Intervalo de la comprimidora:\n${fmtN(maq.rpmMin)} a ${fmtN(maq.rpmMax)} rpm.` : null)),
        bloque('Llenado', leva,
          campo(['Profundidad de llenado ', sim('h', 'd')], p.HdAjuste, 'mm', v => { p.HdAjuste = v; }, 'Profundidad del punzón inferior al enrasar la matriz.\nSi se deja vacío se predice con el peso nominal\ny la densidad aparente de la mezcla.')),
        mono ? bloque('Precompresión',
          campo('Penetración del punzón superior', p.penSupPre, 'mm', v => { p.penSupPre = v; }, AY_PEN),
          S.modo === 'fuerza' ? null : campo('Profundidad del punzón inferior', p.profInfPre, 'mm', v => { p.profInfPre = v; }, AY_PROF),
          S.modo === 'fuerza' ? campo('Fuerza de precompresión', p.Fpre, 'kN', v => { p.Fpre = v; }, 'Con ella se calcula la profundidad\ndel punzón inferior.')
            : campo('Fuerza de precompresión real', p.Fpre, 'kN', v => { p.Fpre = v; }, 'Lectura de la comprimidora.\nSi se indica, sustituye a la fuerza predicha.')) : null,
        bloque(S.tipo === 'tit' ? 'Compresión' : 'Compresión principal', principal),
        bloque('Eyección', campo('Fuerza de eyección real', p.Fej, 'N', v => { p.Fej = v; }, 'Lectura de la comprimidora.\nSi se deja vacía se predice con el ensayo de comprimidos.'))),
      S.modo === 'posicion' && S.tipo === 'tit' ? h('div', { class: 'aviso' }, 'En Tablet in tablet la compresión se define por la fuerza.') : null,
      avisos.map(a => h('div', { class: 'aviso' }, a)));
  }
  function paso5() {
    if (!S.tipo || !S.modo) return [h('h2', null, 'Proceso y Equipo'), h('div', { class: 'aviso' }, 'Faltan el tipo de comprimido y el planteamiento del cálculo (Producto).')];
    const p = S.prensa = S.prensa || {};
    return [h('h2', null, 'Proceso y Equipo'),
      tarjetaEquipo(p),
      tarjetaProceso(p)];
  }

  /* ---------- El ciclo de la comprimidora: llenado, precompresión, compresión principal y eyección ---------- */
  const VAC = motivo => ({ v: null, motivo });
  const USU = v => ({ v, origen: 'usuario' }), CAL = v => ({ v, origen: 'calculado' });
  /* Profundidad de llenado hd (Schomberg, Kwade y Finke, 2020): la real, leída en la comprimidora, manda. La predicha sale del
     peso nominal y de la densidad aparente de la mezcla con la copa inferior llena, y nunca supera la leva de llenado menos
     el sobrellenado mínimo, porque una comprimidora rotativa dosifica por sobrellenado. */
  function llenadoDe(p) {
    const out = { Hd: null, HdPred: null, HdReal: pos(p.HdAjuste) ? p.HdAjuste : null };
    const c0 = S.capas[0], g = N.geometria(S.tipo === 'tit' ? S.utillajeNucleo : S.utillaje);
    out.g = g; out.c0 = c0;
    if (S.tipo === 'bi' || S.tipo === 'tri') out.motivoHd = 'En un multicapa la columna de polvo incluye\ncapas ya precomprimidas: no se calcula.';
    else if (!g.ok) out.motivoHd = 'Falta el tooling (Tooling).';
    else if (c0) {
      if (pos(c0.masa) && pos(c0.rhoB)) { const v = (c0.masa / c0.rhoB - g.Vc) / g.A; if (v > 0) out.HdPred = v; }
      const maq = maquinaDe(p), tope = pos(p.leva) ? p.leva - (maq && pos(maq.sobreMin) ? maq.sobreMin : 0) : null;
      out.tope = tope; out.rhoMin = tope != null && pos(c0.masa) ? c0.masa / (g.A * tope + g.Vc) : null;
      if (tope != null && out.HdPred != null && out.HdPred > tope) { out.HdPred = tope; out.topeLeva = true; }
      if (!out.HdPred) out.motivoHd = !pos(c0.masa) ? 'Falta el peso nominal (Composición).' : 'Falta la densidad aparente de la mezcla (CQA Mezcla final).';
    } else out.motivoHd = 'Falta la composición (Composición).';
    out.Hd = out.HdReal || out.HdPred;
    return out;
  }
  /* Posiciones de los punzones, fuerza, presión y fracción sólida en matriz bajo los rodillos de precompresión y principales.
     La fuerza que no se introduce se predice con la curva de compactación a partir de la distancia entre puntas, y al revés. */
  function etapasDe(p, R) {
    const g = N.geometria(S.tipo === 'tit' ? S.utillajeNucleo : S.utillaje), mono = S.tipo === 'mono';
    const cap = S.tipo === 'tit' ? R.tit && R.tit.nucleo : (mono ? R.capas[0] : null);
    const SIN = 'Solo se calcula en monocapa\ny en el núcleo de un Tablet in tablet.';
    const peso = mono ? (realComp().peso || (S.capas[0] && S.capas[0].masa)) : S.capas[0] && S.capas[0].masa, rhoT = cap && cap.rhoT && cap.rhoT.v;
    const sfIn = d => (d != null && g.ok && pos(peso) && pos(rhoT) ? (peso / rhoT / (g.A * d + 2 * g.Vc) < 1 ? CAL(peso / rhoT / (g.A * d + 2 * g.Vc)) : VAC('El peso no cabe a esa distancia entre puntas:\nla fracción sólida superaría 1.')) : VAC(d == null ? 'Falta la distancia entre puntas.' : 'Faltan el tooling, el peso nominal\no la densidad verdadera.'));
    // Compresión principal
    const mn = { pen: noNeg(p.penSup) ? USU(p.penSup) : VAC('Falta la penetración del punzón superior\nen la compresión principal (Proceso y Equipo).') };
    let dM = null;
    if (S.modo === 'posicion') {
      dM = hInDe();
      mn.dist = dM != null ? CAL(dM) : VAC('Faltan las posiciones de los punzones\nen la compresión principal (Proceso y Equipo).');
      mn.prof = pos(p.profInf) ? USU(p.profInf) : VAC('Falta la profundidad del punzón inferior\nen la compresión principal (Proceso y Equipo).');
    } else if (cap) {
      if (cap.bandaIn && cap.bandaIn.v) { dM = cap.bandaIn.v; mn.dist = cap.bandaIn; }
      else if (cap.bandaOut && cap.bandaOut.v) { dM = cap.bandaOut.v; mn.dist = { v: dM, origen: 'calculado', nota: 'Sin curva de compactación en matriz:\nse toma la altura de banda del comprimido expulsado.\nLa distancia real es menor (recuperación elástica).' }; }
      else mn.dist = VAC((cap.bandaIn && cap.bandaIn.motivo) || 'Falta la altura de banda en matriz.');
      mn.prof = dM != null && noNeg(p.penSup) ? CAL(p.penSup + dM) : VAC(dM == null ? mn.dist.motivo : mn.pen.motivo);
    } else mn.dist = mn.prof = VAC(SIN);
    mn.d = dM;
    mn.F = cap && cap.F ? cap.F : VAC(SIN); mn.P = cap && cap.P ? cap.P : VAC(SIN);
    mn.SF = cap ? (cap.SFin && cap.SFin.v != null ? cap.SFin : sfIn(mn.dist.nota ? null : dM)) : VAC(SIN);
    // Precompresión (monocapa)
    let pre = null;
    if (mono && (noNeg(p.penSupPre) || (S.modo !== 'fuerza' && pos(p.profInfPre)) || pos(p.Fpre))) {
      pre = { pen: noNeg(p.penSupPre) ? USU(p.penSupPre) : VAC('Falta la penetración del punzón superior\nen la precompresión (Proceso y Equipo).') };
      const porFuerza = S.modo === 'fuerza';
      let d = porFuerza ? null : distPos(p.penSupPre, p.profInfPre);
      const con = cambio => { const e = entrada(); e.real = {}; Object.assign(e, cambio); try { return N.comprimido(e); } catch (err) { return null; } };
      if (d != null) pre.dist = CAL(d);
      else if (pos(p.Fpre)) {
        const r = con({ modo: 'fuerza', F: p.Fpre }), c = r && r.capas[0];
        if (c && c.bandaIn && c.bandaIn.v) { d = c.bandaIn.v; pre.dist = c.bandaIn; }
        else pre.dist = VAC((c && c.bandaIn && c.bandaIn.motivo) || 'Sin curva de compactación en matriz.');
      } else pre.dist = VAC(porFuerza ? 'Falta la fuerza de precompresión (Proceso y Equipo).' : 'Falta la profundidad del punzón inferior\nen la precompresión (Proceso y Equipo).');
      pre.prof = !porFuerza && pos(p.profInfPre) ? USU(p.profInfPre) : d != null && noNeg(p.penSupPre) ? CAL(p.penSupPre + d) : VAC(d == null ? pre.dist.motivo : pre.pen.motivo);
      if (pos(p.Fpre)) pre.F = USU(p.Fpre);
      else if (d != null) { const r = con({ modo: 'posicion', hIn: d }); pre.F = r && r.Fprev ? r.Fprev : VAC('Sin curva de compactación aplicable.'); }
      else pre.F = VAC(pre.dist.motivo);
      pre.P = pre.F.v != null && g.ok ? CAL(pre.F.v * 1000 / g.A) : VAC(pre.F.motivo || 'Falta el tooling (Tooling).');
      pre.SF = sfIn(d); pre.d = d;
    }
    return { pre, mn, g, cap };
  }
  function cicloDe(p, R) {
    const al = llenadoDe(p), et = etapasDe(p, R), maq = maquinaDe(p) || {}, cab = cabezaPunzon();
    // Recuperación elástica en matriz medida de la mezcla que se comprime (monocapa o núcleo): da el despegue de los punzones.
    const cT = S.tipo === 'mono' || S.tipo === 'tit' ? S.capas[0] : null, g = et.g;
    const k = N.tiempos({ pcd: maq.pcd, rpm: p.rpm, estaciones: maq.n, salidas: maq.sal, rodSup: maq.rodSup, rodInf: maq.rodInf, desfase: maq.desfase,
      rodPreSup: maq.rodPreSup, rodPreInf: maq.rodPreInf, desfasePre: maq.desfasePre, HtPre: et.pre ? et.pre.d : null, r2: cab.r2, plano: cab.plano, Hd: al.Hd, Ht: et.mn.d,
      arcoAlim: maq.boca, distPreMain: maq.distPreMain, angEyec: maq.eyec, profInf: et.mn.prof && et.mn.prof.v,
      erIn: cT ? cT.erIn : null, areaPunta: g && g.ok ? g.A : null, vCopa: g && g.ok ? g.Vc : null });
    return { al, et, maq, k };
  }
  /* Fuerza de eyección: la medida manda. Sin ella se interpola la presión de eyección del ensayo de comprimidos a la presión
     de trabajo, sin extrapolar (USP <1062>: fuerza de eyección a una presión de compactación dada). */
  function eyeccionDe(p, R, et) {
    const g = et.g, cap = et.cap, c = S.capas[0];
    const W = cap && ((cap.bandaOut && cap.bandaOut.v) || (cap.bandaIn && cap.bandaIn.v)) || null;
    if (pos(p.Fej)) return { F: { v: p.Fej, origen: 'medido' }, P: N.presionEyeccion(p.Fej, g, W) };
    const SIN = 'Sin fuerza de eyección real (Proceso y Equipo)\nni en el ensayo de comprimidos\nde los datos experimentales.';
    if (!cap || !g.ok) return { F: VAC(SIN), P: VAC(SIN) };
    const pts = ejeccionDe(c, g).filter(r => r.pej != null && pos(r.P)).sort((a, b) => a.P - b.P), P = cap.P && cap.P.v;
    if (pts.length < 2) return { F: VAC(SIN), P: VAC(SIN) };
    if (!pos(P) || !pos(W)) return { F: VAC('Faltan la presión de compactación\no la altura de banda.'), P: VAC('Faltan la presión de compactación\no la altura de banda.') };
    if (P < pts[0].P || P > pts[pts.length - 1].P) { const m = `La presión de trabajo queda fuera del ensayo\nde comprimidos (${nf(pts[0].P, 0)} a ${nf(pts[pts.length - 1].P, 0)} MPa):\nno se extrapola.`; return { F: VAC(m), P: VAC(m) }; }
    let i = 1; while (i < pts.length - 1 && pts[i].P < P) i++;
    const a = pts[i - 1], b = pts[i], pej = b.P === a.P ? a.pej : a.pej + (b.pej - a.pej) * (P - a.P) / (b.P - a.P);
    return { F: { v: pej * g.per * W, origen: 'calculado' }, P: { v: pej, origen: 'calculado' } };
  }

  /* ---------- Resultados: parámetros críticos del proceso (CPP) en el orden del ciclo y, después, el comprimido ---------- */
  const datoR = (n, r, ud, dec, ay) => h('div', { class: 'dato' }, h('span', { title: ay || null }, n),
    r && r.v != null ? h('span', { class: 'v', title: r.nota || ETQ[r.origen] || null }, (typeof r.v === 'string' ? r.v : nf(r.v, dec)) + (ud ? ' ' + ud : ''))
      : h('span', { class: 'nd', title: (r && r.motivo) || 'Sin dato.' }, '—'));
  /* Intervalo de la fuerza de compresión principal (monocapa): fuerzas con las que la fuerza de rotura prevista llega a su
     mínimo y a su máximo de control en proceso. Se buscan solo donde las curvas de compactación son válidas. */
  function ventanaFuerza(R) {
    const SIN = m => ({ min: VAC(m), max: VAC(m) });
    if (S.tipo !== 'mono') return SIN('Solo se calcula en monocapa.');
    const c = R.capas[0], F0 = c && c.F && c.F.v;
    if (!pos(F0)) return SIN((c && c.F && c.F.motivo) || 'Falta la fuerza de compresión principal.');
    const e = entrada(); e.real = { peso: e.real.peso }; e.modo = 'fuerza'; e.hIn = null;
    const rot = F => { try { const r = N.comprimido(Object.assign({}, e, { F })); return r.rotura && r.rotura.v; } catch (err) { return null; } };
    const rot0 = rot(F0);
    if (!pos(rot0)) return SIN((R.rotura && R.rotura.motivo) || 'Falta la fuerza de rotura prevista.');
    const busca = (obj, k) => {
      let a = F0, ra = rot0;
      for (let i = 1; i <= 60; i++) {
        const b = F0 * Math.pow(k, i / 60), rb = rot(b);
        if (rb == null) return VAC('Queda fuera del intervalo válido\nde las curvas de compactación.');
        if ((ra - obj) * (rb - obj) <= 0) {
          let lo = a, rlo = ra, hi = b;
          for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2, rm = rot(m); if (rm == null) break; if ((rlo - obj) * (rm - obj) <= 0) hi = m; else { lo = m; rlo = rm; } }
          return CAL((lo + hi) / 2);
        }
        a = b; ra = rb;
      }
      return VAC('No se alcanza entre la cuarta parte\ny el cuádruple de la fuerza objetivo.');
    };
    return { min: busca(rot0 * (1 - IPC.durezaMin / 100), 0.25), max: busca(rot0 * (1 + IPC.durezaMax / 100), 4) };
  }
  function tarjetaCPP(cl, R, p) {
    const { al, et, maq, k } = cl, pre = et.pre, mn = et.mn, kp = k.pre, km = k.main, g = et.g, mono = S.tipo === 'mono';
    const hf = pos(p.leva) ? p.leva : null, hd = al.Hd, sobre = hf != null && hd != null ? hf - hd : null, c0 = al.c0, gl = al.g;
    // Rendimiento de llenado (Schomberg et al., 2020, ec. 5): peso nominal frente al que cabría a la densidad compactada.
    const phi = hd != null && gl && gl.ok && c0 && pos(c0.masa) && pos(c0.rhoTap) ? c0.masa / ((gl.A * hd + gl.Vc) * c0.rhoTap) : null;
    const avisos = [];
    if (sobre != null && sobre < 0) avisos.push('La profundidad de llenado supera la de la leva de llenado.');
    else if (sobre != null && al.HdReal && pos(maq.sobreMax) && maq.sobreMin != null && (sobre < maq.sobreMin || sobre > maq.sobreMax)) avisos.push(`Sobrellenado fuera del intervalo de la comprimidora: ${fmtN(maq.sobreMin)} a ${fmtN(maq.sobreMax)} mm.`);
    if (phi != null && phi > 1) avisos.push('El peso nominal no cabe bajo esta leva de llenado.');
    else if (al.topeLeva && !al.HdReal) avisos.push('A la densidad aparente, el peso nominal no cabe bajo esta leva de llenado.');
    const FT = 'Falta el tooling (Tooling).', dim = v => (g.ok ? USU(v) : VAC(FT));
    const vf = mono ? ventanaFuerza(R) : null, ey = eyeccionDe(p, R, et);
    const SIN_PRE = 'Sin precompresión.';
    const cel = (r, dec, ud) => (r && r.v != null ? h('td', { class: 'v', title: r.nota || ETQ[r.origen] || null }, nf(r.v, dec) + (ud ? ' ' + ud : '')) : h('td', { class: 'nd', title: (r && r.motivo) || 'Sin dato.' }, '—'));
    const fila = (n, a, b, dec, ud, ay) => h('tr', null, h('td', { title: ay || null }, n), pre ? cel(a, dec, ud) : null, cel(b, dec, ud));
    const lechoMain = pre ? (pre.d != null ? { v: pre.d, origen: 'calculado', nota: k.notaPre } : VAC(pre.dist.motivo)) : (hd != null ? CAL(hd) : VAC(al.motivoHd));
    const SOLO_MAIN = VAC('El intervalo de fuerza se calcula\nsolo en la compresión principal.');
    const P = pre || {}, K = kp || {};
    const serie = e => [{ pts: e.perfil.map(q => [q.t, q.sep]), tipo: 'linea', nombre: 'Distancia entre puntas' }, { pts: e.perfil.map(q => [q.t, q.zU]), tipo: 'linea', nombre: 'Recorrido restante del punzón superior' }, { pts: e.perfil.map(q => [q.t, q.zL]), tipo: 'linea', nombre: 'Recorrido restante del punzón inferior' }];
    const marcas = e => [{ v: e.marcas.tc, nombre: 'contacto' }, { v: e.marcas.tA, nombre: 'inicio de permanencia' }, { v: e.marcas.tB, nombre: 'fin de permanencia' }].concat(e.marcas.tD != null ? [{ v: e.marcas.tD, nombre: 'despegue' }] : []);
    const EJE_T = 'Tiempo respecto al eje del rodillo superior (ms)';
    const figura = (e, titulo, ancho) => (e && e.perfil ? grafico(serie(e), EJE_T, 'mm', { titulo, refX: marcas(e), ancho })
      : marcoVacio(titulo, EJE_T, 'mm', (e && (e.aviso || (e.falta && 'Falta:\n' + e.falta.join('\n')))) || 'Faltan datos de la comprimidora\no del proceso (Proceso y Equipo).', ancho));
    const figs = pre ? [figura(kp, 'Punzones bajo los rodillos de precompresión'), figura(km, 'Punzones bajo los rodillos principales')]
      : [figura(km, 'Punzones bajo los rodillos principales', anchoGrafico(true))];
    const AY_THK = 'Profundidad del punzón inferior menos penetración del superior.\nEs el ajuste de espesor de la comprimidora.';
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Parámetros críticos del proceso (CPP)'),
      h('div', { class: 'bloques res' },
        h('div', null,
          bloque(S.tipo === 'tit' ? 'Formato del núcleo' : 'Formato',
            datoR('Diámetro mayor', dim(g.L), 'mm', 2), datoR('Diámetro menor', dim(g.W), 'mm', 2), datoR('Profundidad de copa', dim(g.c), 'mm', 3)),
          bloque('Torreta',
            datoR('Velocidad de la torreta', pos(p.rpm) ? USU(p.rpm) : VAC('Falta la velocidad de la torreta (Proceso y Equipo).'), 'rpm', 0),
            datoR('Velocidad lineal de los punzones', k.v, 'mm/s', 0), datoR('Producción', k.produccion, 'comprimidos/h', 0),
            datoR('Tiempo por vuelta', k.vuelta, 'ms', 0, 'Duración de un ciclo completo de cada punzón.'),
            datoR(['Tiempo por comprimido ', sim('t', 't')], k.tComprimido, 'ms', 1, 'Tiempo entre dos comprimidos consecutivos.'))),
        bloque('Llenado',
          datoR(['Leva de llenado ', sim('h', 'f')], hf != null ? USU(hf) : VAC('Falta la leva de llenado (Proceso y Equipo).'), 'mm', 2, 'Profundidad de la cámara de dosificación.'),
          datoR(['Profundidad de llenado ', sim('h', 'd')], hd != null ? { v: hd, origen: al.HdReal ? 'usuario' : 'calculado' } : VAC(al.motivoHd), 'mm', 3),
          datoR('Profundidad de llenado con la densidad mínima', al.tope != null ? { v: al.tope, origen: 'calculado', nota: 'Peor caso: leva de llenado menos el sobrellenado mínimo.' + (al.rhoMin ? '\nCorresponde a una densidad aparente de ' + nf(al.rhoMin, 3) + ' g/mL.' : '') } : VAC(hf != null ? (al.motivoHd || 'Falta el sobrellenado mínimo de la comprimidora.\nSe añade en Bases de datos.') : 'Falta la leva de llenado (Proceso y Equipo).'), 'mm', 3),
          datoR('Sobrellenado Δh', sobre != null ? CAL(sobre) : VAC('Necesita la leva de llenado\ny la profundidad de llenado.'), 'mm', 3, 'Mezcla que el punzón inferior devuelve\nal subir de la leva a la profundidad de llenado.'),
          datoR(['Relación de sobrellenado ', sim('r', 'o')], sobre != null && sobre >= 0 ? CAL(sobre / hf) : VAC('Necesita el sobrellenado.'), '', 3, 'Sobrellenado dividido por la leva de llenado.'),
          datoR('Rendimiento de llenado φ', phi != null ? CAL(phi) : VAC('Necesita la profundidad de llenado\ny la densidad compactada de la mezcla (CQA Mezcla final).'), '', 3, 'Peso nominal frente al que cabría\na la densidad compactada.'),
          datoR(['Tiempo de llenado ', sim('t', 'f')], k.tLlenado, 'ms', 1, 'Tiempo de la matriz bajo la boca del repartidor.'))),
      h('table', { class: 'tres etapas' },
        h('thead', null, h('tr', null, h('th', null, 'Compresión'), pre ? h('th', { class: 'v' }, 'Precompresión') : null, h('th', { class: 'v' }, 'Compresión principal'))),
        h('tbody', null,
          fila('Penetración del punzón superior', P.pen, mn.pen, 3, 'mm', 'Profundidad de la punta superior bajo la mesa de matrices.'),
          fila('Profundidad del punzón inferior', P.prof, mn.prof, 3, 'mm', 'Profundidad de la punta inferior bajo la mesa de matrices.'),
          fila('Distancia entre puntas', P.dist, mn.dist, 3, 'mm', AY_THK),
          fila('Altura del lecho a la entrada', hd != null ? CAL(hd) : VAC(al.motivoHd), lechoMain, 3, 'mm', 'Altura de la columna de mezcla\ncuando la punta superior la toca.'),
          mono ? fila('Fuerza mínima', SOLO_MAIN, vf.min, 2, 'kN', `Fuerza con la que la fuerza de rotura prevista\nbaja a su mínimo (−${IPC.durezaMin} %).`) : null,
          fila(mono ? 'Fuerza objetivo' : 'Fuerza', P.F, mn.F, 2, 'kN'),
          mono ? fila('Fuerza máxima', SOLO_MAIN, vf.max, 2, 'kN', `Fuerza con la que la fuerza de rotura prevista\nsube a su máximo (+${IPC.durezaMax} %).`) : null,
          fila('Presión de compactación', P.P, mn.P, 1, 'MPa'),
          fila('Fracción sólida en matriz', P.SF, mn.SF, 4, ''),
          fila('Recorrido del punzón superior desde el contacto', K.H1, km.H1, 3, 'mm', 'Descenso de la punta superior desde que toca\nla mezcla hasta la distancia mínima entre puntas.'),
          fila('Recorrido del punzón inferior desde el contacto', K.H2, km.H2, 3, 'mm', 'Ascenso de la punta inferior desde el contacto\nhasta la distancia mínima entre puntas.'),
          fila('Velocidad media de acercamiento de las puntas', K.vVert, km.vVert, 1, 'mm/s', 'Reducción de la distancia entre puntas\ndividida por el tiempo de consolidación.'),
          fila('Velocidad máxima de acercamiento de las puntas', K.vMax, km.vMax, 1, 'mm/s', 'Valor más alto durante la consolidación.'),
          fila(['Tiempo de consolidación ', sim('t', 's')], K.aproximacion, km.aproximacion, 2, 'ms', 'Del primer contacto con la mezcla\nal inicio de la permanencia.'),
          fila(['Tiempo de permanencia ', sim('t', 'd')], K.dwell, km.dwell, 2, 'ms', 'Tiempo con los planos de las dos cabezas\nbajo sus rodillos: distancia entre puntas constante.'),
          fila(['Tiempo de descompresión ', sim('t', 'r')], K.descompresion, km.descompresion, 2, 'ms', 'Del fin de la permanencia al despegue de los punzones.'),
          fila(['Tiempo de contacto ', sim('t', 'c')], K.contacto, km.contacto, 2, 'ms', 'Suma de consolidación, permanencia y descompresión.'),
          pre ? h('tr', null, h('td', { title: 'Del eje del rodillo de precompresión\nal eje del rodillo principal.' }, 'Tiempo hasta la compresión principal'), (() => { const c = cel(k.tPreMain, 1, 'ms'); c.colSpan = 2; return c; })()) : null)),
      h('div', { class: 'bloques res' },
        bloque('Eyección',
          datoR('Profundidad del punzón inferior al iniciar la eyección', et.mn.prof, 'mm', 3),
          datoR('Expansión axial en matriz Δh', k.expansion, 'mm', 4, 'Aumento de altura del comprimido\ndentro de la matriz tras la descompresión.'),
          datoR('Velocidad vertical de eyección', k.vEyeccion, 'mm/s', 1)),
        Object.assign(bloque('\u00a0',
          datoR(['Tiempo de eyección ', sim('t', 'e')], k.tEyeccion, 'ms', 1, 'Del inicio de la subida del punzón inferior\nhasta enrasar la mesa de matrices.'),
          datoR('Fuerza de eyección', ey.F, 'N', 0), datoR('Presión de eyección', ey.P, 'MPa', 2, 'Fuerza de eyección dividida por\nla superficie lateral del comprimido.')), { className: 'bloque cont' })),
      avisos.concat([kp && kp.aviso, km.aviso].filter(Boolean)).map(a => h('div', { class: 'aviso' }, a)),
      h('div', { class: 'graficos' + (figs.length === 1 ? ' uno' : '') }, figs));
  }
  function paso6() {
    if (!S.tipo || !S.modo) return [h('h2', null, 'Resultados'), h('div', { class: 'aviso' }, 'Faltan el tipo de comprimido y el planteamiento del cálculo (Producto).')];
    const p = S.prensa = S.prensa || {}, R = N.comprimido(entrada()), cl = cicloDe(p, R);
    const out = [h('h2', { title: R.supuestos.length ? R.supuestos.join('\n') : null }, 'Resultados')];
    for (const a of R.avisos) out.push(h('div', { class: 'aviso' }, a));
    out.push(tarjetaCPP(cl, R, p));
    if (S.tipo === 'tit') {
      const t = R.tit || {}, n = t.nucleo || {};
      out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Núcleo'), tablaR([filaR('Fracción sólida fuera de matriz', n.SFout, '', 4), filaR('Altura de banda', n.bandaOut, 'mm', 3), filaR('Espesor', t.espesorNucleo, 'mm', 3), filaR('Volumen', t.vNucleo, 'mm³', 1), filaR('Resistencia a la tracción', n.sigma, 'MPa', 2)])));
      out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Cubierta y comprimido final'), tablaR([filaR('Volumen total', t.vTotal, 'mm³', 1), filaR('Volumen de la cubierta', t.vCubierta, 'mm³', 1), filaR('Peso nominal de la cubierta para la fracción sólida objetivo', t.masaCubierta, 'mg', 1), filaR('Fuerza de rotura diametral', R.rotura, 'N', 0)])));
    } else if (S.tipo === 'mono') out.push(tarjetaAtributos(R));
    else {
      R.capas.forEach(c => out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, c.nombre), tablaR([
        filaR('Peso nominal', { v: c.masa, origen: 'usuario' }, 'mg', 1), filaR('Fuerza', c.F, 'kN', 2), filaR('Presión de compactación', c.P, 'MPa', 1),
        filaR('Fracción sólida en matriz', c.SFin, '', 4), filaR('Altura de banda en matriz', c.bandaIn, 'mm', 3),
        filaR('Fracción sólida fuera de matriz', c.SFout, '', 4), filaR('Altura de banda fuera de matriz', c.bandaOut, 'mm', 3),
        filaR('Resistencia a la tracción', c.sigma, 'MPa', 2)]))));
      out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Comprimido'), tablaR([
        filaR('Peso nominal total', R.masa, 'mg', 1), filaR('Altura de banda total', R.bandaOut, 'mm', 3), filaR('Espesor total', R.espesor, 'mm', 3),
        filaR('Fuerza de rotura diametral', R.rotura, 'N', 0)])));
    }
    out.push(graficosUSP(R));
    out.push(tarjetaUnidades(R));
    return out;
  }

  /* Atributos del comprimido (IPC y CQA), monocapa: objetivo previsto con el proceso definido, límites de control en proceso
     y valor real. El peso medio y el espesor reales (media de las unidades medidas o valor escrito) mandan sobre los previstos
     en todos los cálculos. La fuerza de compresión medida se introduce en el proceso (Proceso y Equipo). */
  function tarjetaAtributos(R) {
    const r = S.realComp = S.realComp || {}, rc = realComp(), g = N.geometria(S.utillaje);
    const e0 = entrada(); e0.real = {};
    let P0 = null; try { P0 = N.comprimido(e0); } catch (e) { /* sin datos */ }
    const c0 = (P0 && P0.capas[0]) || {}, c1 = R.capas[0] || {};
    const filasU = filasTexto((S.unidades || {}).txt), mediaU = j => { const a = filasU.map(x => x[j]).filter(pos); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
    const DESDE_U = 'Media de las unidades medidas.';
    const val = x => (x && x.v != null ? x.v : null), mot = x => (x && x.motivo) || null;
    const hayReal = rc.espesor != null || rc.peso != null || rc.F != null;
    // Objetivo: lo previsto con el proceso definido, sin datos reales.
    const m = val(P0 && P0.masa), t = val(P0 && P0.espesor), W = val(P0 && P0.bandaOut), sf = val(c0.SFout), st = val(c0.sigma), fr = val(P0 && P0.rotura);
    const vol = g.ok && W != null ? g.A * W + 2 * g.Vc : null, sa = g.ok && W != null ? 2 * g.SAcara + g.per * W : null;
    // Real: lo medido y lo que se deduce de ello.
    const tR = rc.espesor, WR = hayReal ? val(R.bandaOut) : null, sfR = hayReal ? val(c1.SFout) : null, frR = mediaU(2);
    const volR = g.ok && WR != null ? g.A * WR + 2 * g.Vc : null, saR = g.ok && WR != null ? 2 * g.SAcara + g.per * WR : null;
    const tSt = tR != null ? tR : t, WSt = tR != null && g.ok ? tR - 2 * g.c : W;
    const stR = frR != null && g.ok && tSt != null && WSt > 0 ? N.tensionDesdeFuerza(frR, g, tSt, WSt).v : null;
    const pct = (v, p) => (v != null ? v * (1 + p / 100) : null), div = (a, b) => (a != null && b ? a / b : null);
    const num = (v, dec, motivo) => (v != null ? h('td', { class: 'v' }, nf(v, dec)) : h('td', { class: 'nd', title: motivo || null }, '—'));
    const real = (v, dec, tip) => (v != null ? h('td', { class: 'c-real v-calc', title: tip || null }, nf(v, dec)) : h('td', { class: 'c-real nd' }, '—'));
    const campoReal = (k, n, dec) => (rc[k] != null && !pos(r[k]) ? real(rc[k], dec, DESDE_U)
      : h('td', { class: 'c-real' }, h('input', { class: 'num', inputmode: 'decimal', 'aria-label': n + ' real', value: r[k] == null ? '' : String(r[k]).replace('.', ','), onchange: e => { r[k] = lee(e.target.value); guardar(); render(); } })));
    const fila = (n, lim, obj, dec, celReal, ay, motivo) => h('tr', null, h('td', { class: 'cma-n', title: ay || null }, n),
      lim ? num(lim[0], dec, motivo) : h('td'), num(obj, dec, motivo), lim ? num(lim[1], dec, motivo) : h('td'), celReal);
    const pP = IPC.peso, pE = IPC.espesor, AY_IPC = 'Límites de control en proceso\nrespecto al objetivo.';
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Atributos del comprimido (IPC y CQA)'),
      h('table', { class: 'tres ancha' },
        h('thead', null, h('tr', null, h('th', null, 'Atributo'), h('th', { class: 'v', title: AY_IPC }, 'Mínimo'), h('th', { class: 'v', title: 'Valor previsto con el proceso definido.' }, 'Objetivo'), h('th', { class: 'v', title: AY_IPC }, 'Máximo'),
          h('th', { class: 'v c-real', title: 'Valor real.\nTiene prioridad sobre el previsto en todos los cálculos.' }, 'Real'))),
        h('tbody', null,
          fila(`Peso medio ± ${fmtN(pP[1])} % (mg)`, [pct(m, -pP[1]), pct(m, pP[1])], m, 1, campoReal('peso', 'Peso medio', 1), null, mot(P0 && P0.masa)),
          fila(`Peso medio ± ${fmtN(pP[0])} % (mg)`, [pct(m, -pP[0]), pct(m, pP[0])], m, 1, h('td'), null, mot(P0 && P0.masa)),
          fila('Espesor (mm)', [pct(t, -pE), pct(t, pE)], t, 3, campoReal('espesor', 'Espesor', 3), `Límites: ± ${nf(pE, 0)} % del objetivo.`, mot(P0 && P0.espesor)),
          fila('Altura de banda (mm)', null, W, 3, real(WR, 3), 'Espesor menos las dos copas.', mot(P0 && P0.bandaOut)),
          fila('Fuerza de rotura diametral (N)', [pct(fr, -IPC.durezaMin), pct(fr, IPC.durezaMax)], fr, 0, real(frR, 0, DESDE_U), `Límites: −${IPC.durezaMin} % y +${IPC.durezaMax} % del objetivo.`, mot(P0 && P0.rotura)),
          fila('Resistencia a la tracción (MPa)', null, st, 2, real(stR, 2, 'De la fuerza de rotura y el espesor medidos.'), null, mot(c0.sigma)),
          fila('Fracción sólida', null, sf, 4, real(sfR, 4), null, mot(c0.SFout)),
          fila('Porosidad (%)', null, sf != null ? 100 * (1 - sf) : null, 1, real(sfR != null ? 100 * (1 - sfR) : null, 1), null, mot(c0.SFout)),
          fila('Relación diámetro menor/espesor', g.ok ? [div(g.W, pct(t, pE)), div(g.W, pct(t, -pE))] : [null, null], g.ok ? div(g.W, t) : null, 3, real(g.ok ? div(g.W, tR) : null, 3), 'Mínimo con el espesor máximo;\nmáximo con el espesor mínimo.', mot(P0 && P0.espesor)),
          fila('Volumen (mm³)', null, vol, 1, real(volR, 1), null, mot(P0 && P0.bandaOut)),
          fila('Superficie (mm²)', null, sa, 1, real(saR, 1), null, mot(P0 && P0.bandaOut)),
          fila('Relación volumen/superficie (mm)', null, div(vol, sa), 3, real(div(volR, saR), 3), null, mot(P0 && P0.bandaOut)),
          fila('Relación superficie/volumen (mm⁻¹)', null, div(sa, vol), 3, real(div(saR, volR), 3), null, mot(P0 && P0.bandaOut)))));
  }
  /* CQA de los comprimidos fabricados: valores individuales medidos frente a los criterios de la Ph. Eur. y a lo previsto. */
  function tarjetaUnidades(R) {
    const U = S.unidades = S.unidades || {};
    const filas = filasTexto(U.txt).filter(r => r.some(v => v != null));
    const pesos = filas.map(r => r[0]).filter(pos), esp = filas.map(r => r[1]).filter(pos), fr = filas.map(r => r[2]).filter(pos);
    const media = a => a.reduce((x, y) => x + y, 0) / a.length;
    const nom = R && R.masa && R.masa.v, eP = R && R.espesor && R.espesor.v, fP = R && R.rotura && R.rotura.v;
    const figs = [], W3g = anchoGraficoN(3, 19);
    let veredicto = null;
    if (pesos.length) {
      const m = media(pesos), pct = m <= 80 ? 10 : m < 250 ? 7.5 : 5;
      const fuera = pesos.filter(w => Math.abs(w - m) > m * pct / 100).length, fuera2 = pesos.filter(w => Math.abs(w - m) > m * 2 * pct / 100).length;
      const cumple = pesos.length >= 20 && fuera <= 2 && fuera2 === 0;
      veredicto = pesos.length < 20 ? `Uniformidad de peso: ${pesos.length} unidades de las 20 de la Ph. Eur. 2.9.5.` : `Uniformidad de peso, Ph. Eur. 2.9.5, límite ± ${fmtN(pct)} %: ${fuera} unidades fuera del límite y ${fuera2} fuera del doble. ${cumple ? 'Cumple.' : 'No cumple.'}`;
      figs.push(grafico([{ pts: pesos.map((w, i) => [i + 1, w]), nombre: 'Peso individual' }], 'Unidad', 'Peso individual (mg)', { ancho: W3g, titulo: 'Peso individual', refY: [{ v: m, nombre: 'peso medio' }, { v: m * (1 + pct / 100), nombre: '+' + fmtN(pct) + ' %' }, { v: m * (1 - pct / 100), nombre: '−' + fmtN(pct) + ' %' }].concat(pos(nom) ? [{ v: nom, nombre: 'peso nominal' }] : []) }));
    }
    if (esp.length) figs.push(grafico([{ pts: esp.map((t, i) => [i + 1, t]), nombre: 'Espesor' }], 'Unidad', 'Espesor (mm)', { ancho: W3g, titulo: 'Espesor', refY: [{ v: media(esp), nombre: 'media' }].concat(pos(eP) ? [{ v: eP, nombre: 'previsto' }] : []) }));
    if (fr.length) figs.push(grafico([{ pts: fr.map((f, i) => [i + 1, f]), nombre: 'Fuerza de rotura' }], 'Unidad', 'Fuerza de rotura (N)', { ancho: W3g, titulo: 'Fuerza de rotura diametral', refY: [{ v: media(fr), nombre: 'media' }].concat(pos(fP) ? [{ v: fP, nombre: 'prevista' }] : []) }));
    const sd = a => (a.length > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - media(a)) ** 2, 0) / (a.length - 1)) : null);
    const series = [[pesos, 1], [esp, 3], [fr, 0]], f = (v, d) => (v != null && Number.isFinite(v) ? nf(v, d) : null);
    const pie = [['Media', series.map(([a, d]) => f(a.length ? media(a) : null, d))],
      ['Desviación estándar', series.map(([a, d]) => f(sd(a), d + 1))],
      ['RSD (%)', series.map(([a]) => f(sd(a) != null ? sd(a) / media(a) * 100 : null, 2)), 'Desviación estándar relativa.'],
      ['Mínimo', series.map(([a, d]) => f(a.length ? Math.min(...a) : null, d))],
      ['Máximo', series.map(([a, d]) => f(a.length ? Math.max(...a) : null, d))]];
    const vac = (t, y) => marcoVacio(t, 'Unidad', y, 'Sin unidades medidas.', W3g);
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Comprimidos fabricados'),
      h('div', { class: 'dos auto' },
        h('div', null, tablaDatos(U.txt, [['Peso individual', 'mg', 'Para la uniformidad de peso, 20 unidades.\nPh. Eur. 2.9.5.'], ['Espesor', 'mm'], ['Fuerza de rotura diametral', 'N']], t => { U.txt = t; }, null, pie)),
        h('div', null,
          h('div', { class: 'campos' },
            campo('Friabilidad', U.friab, '%', v => { U.friab = v; }, 'Pérdida de peso en el ensayo\nde la Ph. Eur. 2.9.7.\nCriterio: 1,0 % como máximo.'),
            campo('Tiempo de disgregación', U.disg, 'min', v => { U.disg = v; }, 'Unidad más lenta de las seis.\nPh. Eur. 2.9.1.\nCriterio: 15 min como máximo.')),
          veredicto ? h('div', { class: 'aviso veredicto' }, veredicto) : null)),
      h('div', { class: 'graficos tres' }, pesos.length ? figs[0] : vac('Peso individual', 'Peso individual (mg)'), esp.length ? figs[pesos.length ? 1 : 0] : vac('Espesor', 'Espesor (mm)'), fr.length ? figs[figs.length - 1] : vac('Fuerza de rotura diametral', 'Fuerza de rotura (N)')));
  }
  /* CQAs en gráficos: mezcla final (composición en masa y volumen, flujo en la escala de USP <1174>) y comprimidos o núcleos
     (fracción sólida, resistencia frente al criterio, curvas previstas dentro del intervalo válido de los ajustes). */
  function escalaFlujo(ci) {
    const clases = ['Excelente', 'Buena', 'Aceptable', 'Pasable', 'Pobre', 'Muy pobre', 'Muy, muy pobre'], lim = ['≤10', '11–15', '16–20', '21–25', '26–31', '32–37', '≥38'];
    const k = ci == null ? -1 : [10, 15, 20, 25, 31, 37, Infinity].findIndex(x => Math.round(ci) <= x);
    return h('div', { class: 'escala' }, clases.map((c, i) => h('span', { class: i === k ? 'act' : '' }, c, h('br'), lim[i] + ' %')));
  }
  function curvasPrevistas(ci, g, copas) {
    // Recorre las presiones del intervalo del Heckel y conserva solo los puntos donde todos los ajustes son válidos.
    if (!ci || !g.ok) return null;
    let P0, P1;
    if (ci.heckel && ci.heckel.Pmax > 0) { P0 = ci.heckel.Pmin > 0 ? ci.heckel.Pmin : ci.heckel.Pmax / 20; P1 = ci.heckel.Pmax; }
    else if (ci.pred && N.intervaloComun(ci.pred)) { const iv = N.intervaloComun(ci.pred); P0 = iv.a; P1 = iv.b; }
    else return null;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const P = P0 + (P1 - P0) * i / 40;
      const r = N.capa({ g, masa: ci.masa, rhoT: ci.rhoTmedida || N.mezcla(ci.comps).rhoT.v, modo: 'fuerza', F: P * g.A / 1000, heckel: ci.heckel, er: ci.er, rd: ci.rd, pred: ci.pred, copas });
      pts.push({ P, SFin: r.SFin.v, SFout: r.SFout.v, s: r.sigma.v });
    }
    return pts;
  }
  /* Perfiles de USP <1062> en Resultados: siempre visibles. Puntos medidos (ensayo de Datos experimentales) y curva prevista cuando existe. */
  function ensayoDe(c, g, rhoT) {
    if (!g.ok || !pos(rhoT)) return [];
    return tablaNum(c.ensayo).filter(r => r.length >= 4).map(([P, m, t, F, Fej]) => {
      const W = t - 2 * g.c, D = m / rhoT / (g.A * W + 2 * g.Vc), st = N.tensionDesdeFuerza(F, g, t, W).v;
      return { P, D, st, pej: N.presionEyeccion(Fej, g, W).v, W };
    }).filter(r => r.W > 0 && r.D > 0 && r.D < 1);   // una fracción sólida de 1 o más es imposible: la fila no entra en ajustes ni gráficos
  }
  function graficosUSP(R) {
    const E = entrada(), crit = B.CRITERIOS.sigmaMin.v;
    const partes = S.tipo === 'tit' ? [{ nombre: 'Núcleo', c: S.capas[0], ci: E.capas[0], g: N.geometria(S.utillajeNucleo), copas: 2, r: R.tit && R.tit.nucleo }]
      : S.capas.map((c, i) => ({ nombre: S.tipo === 'mono' ? 'Comprimido' : c.nombre, c, ci: E.capas[i], g: N.geometria(S.utillaje), copas: S.capas.length === 1 ? 2 : (i === 0 || i === S.capas.length - 1 ? 1 : 0), r: R.capas[i] }));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Perfiles de compresión (USP <1062>)'),
      h('p', { class: 'sub' }, 'Puntos: ensayo de comprimidos.\nLíneas: previsión, solo dentro del intervalo\nde validez de los ajustes.'),
      partes.map(x => {
        const Pop = x.r && x.r.P && x.r.P.v, trabajo = pos(Pop) ? [{ v: Pop, nombre: 'trabajo' }] : [];
        const rhoT = x.c.rhoTmedida || N.mezcla(x.ci.comps).rhoT.v;
        const res = ensayoDe(x.c, x.g, rhoT), curv = curvasPrevistas(x.ci, x.g, x.copas) || [];
        const sP = curv.filter(q => q.s != null), dP = curv.filter(q => (q.SFout ?? q.SFin) != null);
        const sinEns = !x.g.ok ? 'Falta el tooling (Tooling).' : !pos(rhoT) ? 'Falta la densidad verdadera de la mezcla.' : 'Sin ensayo de comprimidos de esta mezcla (Datos experimentales) ni previsión desde la composición.';
        const motivo = res.length ? null : sinEns;
        const sinSigma = res.length && !res.some(r => r.st != null) ? (N.tensionDesdeFuerza(1, x.g, 3, 2).motivo || 'Sin resistencia a la tracción calculable para esta geometría.') : motivo;
        return [partes.length > 1 ? h('h4', null, x.nombre) : null, h('div', { class: 'graficos' },
          grafico([{ pts: res.filter(r => r.st != null).map(r => [r.P, r.st]), nombre: 'Experimental' }, { pts: sP.map(q => [q.P, q.s]), tipo: 'linea', nombre: 'Previsto' }], 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad', refY: [{ v: crit, nombre: '1,7 MPa' }], refX: trabajo, vacio: sinSigma }),
          grafico([{ pts: res.map(r => [r.P, r.D]), nombre: 'Experimental fuera de matriz' }, { pts: dP.filter(q => q.SFout != null).map(q => [q.P, q.SFout]), tipo: 'linea', nombre: 'Previsto fuera de matriz' }, { pts: dP.filter(q => q.SFin != null).map(q => [q.P, q.SFin]), tipo: 'linea', nombre: 'Previsto en matriz' }], 'Presión de compactación (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad', refX: trabajo, vacio: motivo }),
          grafico([{ pts: res.filter(r => r.st != null).map(r => [r.D, r.st]), nombre: 'Experimental' }, { pts: sP.filter(q => (q.SFout ?? q.SFin) != null).map(q => [q.SFout ?? q.SFin, q.s]), tipo: 'linea', nombre: 'Previsto' }], 'Fracción sólida', 'σt (MPa)', { titulo: 'Compactabilidad', refY: [{ v: crit, nombre: '1,7 MPa' }], vacio: sinSigma }),
          grafico([{ pts: res.filter(r => r.pej != null).map(r => [r.P, r.pej]), nombre: 'Experimental' }], 'Presión de compactación (MPa)', 'Presión de eyección (MPa)', { titulo: 'Fabricabilidad: presión de eyección', refY: [{ v: 3, nombre: '3 MPa' }], refX: trabajo, vacio: 'Falta la fuerza de eyección\nen el ensayo de comprimidos.' }))];
      }));
  }

  /* Riesgos de incidencias de proceso: solo criterios publicados; lo que no tiene criterio se dice. */
  function ejeccionDe(c, g, rhoT) {
    if (!g.ok) return [];
    return tablaNum(c.ensayo).filter(r => r.length >= 5).map(([P, m, t, F, Fej]) => ({ P, pej: N.presionEyeccion(Fej, g, t - 2 * g.c).v }));
  }
  /* Resistencia a la tracción medida en los comprimidos fabricados (monocapa): fuerza de rotura media de las unidades con el
     espesor real o, sin él, el previsto. Tiene prioridad sobre la prevista. */
  function sigmaMedida(R) {
    if (S.tipo !== 'mono') return null;
    const g = N.geometria(S.utillaje), a = filasTexto((S.unidades || {}).txt).map(x => x[2]).filter(pos);
    if (!g.ok || !a.length) return null;
    const rc = realComp(), t = rc.espesor != null ? rc.espesor : (R.espesor && R.espesor.v), W = rc.espesor != null ? rc.espesor - 2 * g.c : (R.bandaOut && R.bandaOut.v);
    if (!pos(t) || !(W > 0)) return null;
    const r = N.tensionDesdeFuerza(a.reduce((x, y) => x + y, 0) / a.length, g, t, W);
    return r && r.v != null ? r.v : null;
  }
  function tarjetaRiesgos(R) {
    const g = N.geometria(S.utillaje), E = entrada(), p = S.prensa || {}, cl = cicloDe(p, R);
    const capas = S.tipo === 'tit' ? [{ nombre: 'Núcleo', ci: S.capas[0], r: R.tit && R.tit.nucleo, g: N.geometria(S.utillajeNucleo) }, { nombre: 'Cubierta', ci: S.capas[1], r: null, g }]
      : S.capas.map((c, i) => ({ nombre: S.tipo === 'mono' ? 'Comprimido' : c.nombre, ci: c, r: R.capas[i], g }));
    const col = { ok: '#dfe2e6', riesgo: '#3b4047', aviso: '#6b7179', 'sin criterio': '#f1f3f5', falta: '#f1f3f5' }, tinta = { ok: '#15171a', riesgo: '#fff', aviso: '#fff', 'sin criterio': '#3b4047', falta: '#6b7179' };
    const etq = { ok: 'Conforme', riesgo: 'Riesgo', aviso: 'Señal', 'sin criterio': 'Sin criterio publicado', falta: 'Sin dato' };
    const cita = citaBreve;
    const ey = S.tipo === 'mono' ? eyeccionDe(p, R, cl.et) : null;
    return capas.filter(x => x.ci).map((x, i) => {
      const fl = N.flujo(x.ci.rhoB, x.ci.rhoTap), sr = x.ci.srs || {}, srs = N.srs(sr.lenta, sr.rapida), primera = i === 0;
      const sM = sigmaMedida(R);
      const L = N.riesgos({ sigma: sM != null ? sM : x.r && x.r.sigma ? x.r.sigma.v : null, sigmaMedida: sM != null, sigmaMotivo: x.r && x.r.sigma ? x.r.sigma.motivo : 'Sin resultado para esta parte.',
        eyeccion: ejeccionDe(x.ci, x.g), pejTrabajo: ey && ey.P && ey.P.v != null ? ey.P.v : null, si: pos(x.ci.phiW) && pos(x.ci.phiK) ? x.ci.phiW / x.ci.phiK : null,
        friab: S.unidades && (pos(S.unidades.friab) || S.unidades.friab === 0) ? S.unidades.friab : null, disg: S.unidades && pos(S.unidades.disg) ? S.unidades.disg : null, erIn: pos(x.ci.erIn) ? x.ci.erIn : null, ci: fl.ci.v, srs: srs.v, multicapa: S.tipo === 'bi' || S.tipo === 'tri',
        llenado: primera ? { hd: cl.al.Hd, tope: cl.al.tope, motivo: cl.al.motivoHd } : null })
        .filter(it => primera || it.incidencia !== 'Llenado insuficiente de la matriz');
      const curv = x.g.ok ? (curvasPrevistas(S.tipo === 'tit' ? E.capas[0] : E.capas[S.capas.indexOf(x.ci)], x.g, S.capas.length === 1 || S.tipo === 'tit' ? 2 : 1) || []) : [];
      const sP = curv.filter(q => q.s != null), ej = ejeccionDe(x.ci, x.g).filter(r => r.pej != null);
      const Pop = x.r && x.r.P ? x.r.P.v : null, trabajo = pos(Pop) ? [{ v: Pop, nombre: 'trabajo' }] : [];
      return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Solo se evalúa con un número\ncuando existe un criterio publicado.' }, 'Evaluación del riesgo' + (capas.length > 1 ? ', ' + x.nombre.toLowerCase() : '')),
        h('table', { class: 'tres triesgo' }, h('thead', null, h('tr', null, h('th', null, 'Modo de fallo'), h('th', null, 'Indicador'), h('th', { class: 'v' }, 'Valor'), h('th', { class: 'v' }, 'Criterio'), h('th', { class: 'e' }, 'Evaluación'))),
          h('tbody', null, L.map(it => h('tr', null, h('td', { title: it.detalle + (it.ref.length ? '\n' + it.ref.map(cita).filter(Boolean).join('; ') + '.' : '') }, it.incidencia), h('td', null, it.indicador),
            h('td', { class: it.valor === '—' ? 'nd' : 'v', title: it.valor === '—' ? it.detalle : null }, it.valor), h('td', { class: 'v crit' }, it.criterio),
            h('td', { class: 'e' }, h('span', { class: 'estado', style: `background:${col[it.estado]};color:${tinta[it.estado]}` }, etq[it.estado])))))),
        h('div', { class: 'graficos' },
          grafico([{ pts: sP.map(q => [q.P, q.s]), tipo: 'linea', nombre: 'Prevista' }], 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Resistencia a la tracción', refY: [{ v: 1.7, nombre: '1,7 MPa' }], refX: trabajo, vacio: 'Necesita la compresibilidad y el ajuste\nde resistencia (Datos experimentales).' }),
          grafico([{ pts: ej.map(r => [r.P, r.pej]), nombre: 'Experimental' }], 'Presión de compactación (MPa)', 'Presión de eyección (MPa)', { titulo: 'Presión de eyección', refY: [{ v: 3, nombre: '3 MPa' }], refX: trabajo, vacio: 'Falta la fuerza de eyección en el ensayo\nde comprimidos (Datos experimentales).' })));
    });
  }

  function datosEnsayos() {
    return S.capas.map((c, i) => {
      const g = N.geometria(S.tipo === 'tit' && i === 0 ? S.utillajeNucleo : S.utillaje);
      return { nombre: c.nombre || 'Capa ' + (i + 1), filas: tablaNum(c.ensayo).filter(r => r.length >= 4), g, rhoT: c.rhoTmedida || N.mezcla(entrada().capas[i].comps).rhoT.v };
    });
  }
  /* Libro Excel: mismas entradas y resultados que la pantalla de resultados. El objetivo se calcula sin datos reales;
     el ciclo, con ellos (el valor real tiene prioridad). */
  function libroExcel() {
    const E = entrada(), R = N.comprimido(E), p = S.prensa || {}, cl = cicloDe(p, R);
    let R0 = R; try { R0 = N.comprimido(Object.assign({}, E, { real: {} })); } catch (e) { /* sin datos */ }
    const U = S.unidades || {}, rc = S.realComp || {}, cT = S.tipo === 'mono' || S.tipo === 'tit' ? S.capas[0] : null;
    return window.ExcelVivo.construir(E, R, N, B, {
      nombre: S.nombre || '', objetivo: R0, real: realComp(), ipc: IPC, ensayos: datosEnsayos(),
      unidades: { filas: filasTexto(U.txt).filter(r => r.some(v => v != null)), friab: U.friab, disg: U.disg, peso: rc.peso, espesor: rc.espesor },
      ciclo: { maq: cl.maq, cab: cabezaPunzon(), p, al: cl.al, et: cl.et, k: cl.k, vf: S.tipo === 'mono' ? ventanaFuerza(R) : null, ey: eyeccionDe(p, R, cl.et), erIn: cT ? cT.erIn : null }
    });
  }
  function descargarExcel() {
    const bytes = libroExcel(), nombre = (S.nombre || 'proyecto') + '.xlsx';
    if (window.guardarArchivoEscritorioBinario) { window.guardarArchivoEscritorioBinario(nombre, bytes); return; }
    const a = h('a', { href: URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: nombre });
    document.body.append(a); a.click(); a.remove();
    const caja = h('div', { class: 'info' }, 'Libro Excel generado. La versión web puede bloquear la descarga; la aplicación de escritorio la guarda siempre.', ' ', h('button', { onclick: () => caja.remove() }, 'Cerrar'));
    document.querySelector('.principal').prepend(caja);
  }

  function pasoRiesgos() {
    if (!S.tipo || !S.modo) return [h('h2', null, 'Análisis de riesgos'), h('div', { class: 'aviso' }, 'Faltan el tipo de comprimido y el planteamiento del cálculo (Producto).')];
    const R = N.comprimido(entrada());
    return [h('h2', null, 'Análisis de riesgos'), ...tarjetaRiesgos(R)];
  }
  function paso7() {
    const descargar = (nombre, tipo, txt) => {
      if (window.guardarArchivoEscritorio) { window.guardarArchivoEscritorio(nombre, txt); return; }
      try { const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: tipo })), download: nombre }); document.body.append(a); a.click(); a.remove(); } catch (e) { }
      /* En la versión web la descarga puede estar bloqueada: se muestra el contenido para copiarlo. */
      const ta = h('textarea', { readonly: true }, txt);
      const caja = h('div', { class: 'aviso' }, h('p', null, `Si la descarga no empezó, copie este texto y guárdelo como «${nombre}».`), ta,
        h('div', { class: 'fila' }, h('button', { class: 'prim', onclick: () => { navigator.clipboard.writeText(txt).catch(() => { ta.select(); }); } }, 'Copiar'), h('button', { onclick: () => caja.remove() }, 'Cerrar')));
      document.querySelector('.principal').prepend(caja); window.scrollTo(0, 0);
    };
    return [h('h2', null, 'Informe y referencias'),
      h('div', { class: 'tarjeta fila' },
        h('button', { class: 'prim', onclick: () => window.print() }, 'Imprimir o guardar en PDF'),
        h('button', { class: 'prim', title: 'Libro con los datos, los resultados\ny sus fórmulas vivas.', onclick: () => descargarExcel() }, 'Libro Excel'),
        h('button', { title: 'Archivo JSON con todos los datos del proyecto.', onclick: () => descargar((S.nombre || 'proyecto') + '.simcomp.json', 'application/json', JSON.stringify({ proyecto: S, propios }, null, 2)) }, 'Guardar proyecto'),
        h('label', { class: 'btn' }, 'Abrir proyecto…', h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { const d = JSON.parse(t); S = d.proyecto || d; if (d.propios) { propios = d.propios; guardarPropios(); } migrar(); guardar(); paso = 1; render(); }); } })),
        h('button', { onclick: confirmar('El proyecto actual se perderá si no lo ha guardado.', () => { S = NUEVO(); guardar(); paso = 1; render(); }) }, 'Proyecto nuevo')),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: `Fuentes de las ecuaciones, criterios y datos de la aplicación.\nBase de datos de materias primas: ${B.MATERIALES.length} grados, revisión ${B.REVISION}.` }, 'Referencias'),
        h('ol', { class: 'refs' }, Object.values(B.REF).filter(r => r && r.cita).sort((a, b) => a.cita.localeCompare(b.cita, 'es')).map(r => h('li', null, r.cita, r.doi ? [' ', h('a', { href: 'https://doi.org/' + r.doi, target: '_blank', rel: 'noopener' }, 'doi:' + r.doi)] : null))))];
  }

  /* ---------- Biblioteca ---------- */
  let vista = 'pasos', filtroBib = '', abierto = null;
  const COLS_BIB = ['rhoT', 'rhoB', 'rhoTap', 'd50', 'hr', 'py'];
  /* ---------- Análisis de datos de compresión: entrada libre de mediciones, todo lo demás se calcula ---------- */
  const tablaLibre = txt => String(txt || '').split(/\n/).map(l => l.trim()).filter(Boolean)
    .map(l => l.split(/[\t;]+|\s{1,}/).map(x => /^[-—–]$/.test(x) ? null : lee(x))).filter(r => r.length && r[0] != null);
  function vistaAnalisis() {
    const A = S.analisis = S.analisis || {};
    const g = N.geometria(S.utillaje || {});
    const c0 = S.capas && S.capas[0];
    let rhoMz = null; try { rhoMz = c0 ? (pos(c0.rhoTmedida) ? c0.rhoTmedida : N.mezcla(entrada().capas[0].comps).rhoT.v) : null; } catch (e) { rhoMz = null; }
    const rhoT = pos(A.rhoT) ? A.rhoT : rhoMz;
    const filas = [];
    [['lenta', A.lenta], ['rapida', A.rapida]].forEach(([v, txt]) => tablaLibre(txt).forEach(([F, tIn, m, tOut, Frot, Fej]) => filas.push({ v, F, tIn, m, tOut, Frot, Fej })));
    const R = N.analisisCompresion({ g, rhoT, filas });
    const pf = A.perfil ? N.perfilCompresion(tablaLibre(A.perfil), A.umbral) : null;
    const COLS_AN = [['Fuerza máxima', 'kN'], ['Espesor mínimo en matriz', 'mm', 'Distancia mínima entre puntas bajo carga.\nOpcional.'], ['Peso individual', 'mg'], ['Espesor fuera de matriz', 'mm', 'Espesor del comprimido tras la eyección.'], ['Fuerza de rotura diametral', 'N'], ['Fuerza de eyección', 'N', 'Opcional.']], COLS_PERFIL = [['Tiempo', 'ms'], ['Fuerza', 'kN'], ['Distancia entre puntas', 'mm', 'Opcional.\nNecesaria para el tiempo de permanencia.']];
    const area = (txt, clave) => tablaDatos(txt, clave === 'perfil' ? COLS_PERFIL : COLS_AN, t => { A[clave] = t; });
    const FORMA = { round: 'Redondo', capsule: 'Cápsula', oblong: 'Oblongo', modcap: 'Cápsula modificada', ellipse: 'Elíptico' };
    // Fila de resultado con viñeta propia (condiciones del ajuste), sin ecuaciones a la vista.
    const filaV = (nombre, v, dec, unidad, tip, motivo) => h('tr', null, h('td', null, nombre),
      v != null ? h('td', { class: 'v', title: tip || null }, nf(v, dec) + (unidad ? ' ' + unidad : '')) : h('td', { class: 'nd', title: motivo || 'Sin dato.' }, '—'));
    const n = { lenta: 0, rapida: 0 };
    const nombre = r => (r.v === 'lenta' ? 'Lenta ' : 'Rápida ') + (++n[r.v]);
    const CAB = [['Compri\u00ADmido'], ['Presión de compac\u00ADtación (MPa)'], ['Fracción sólida en matriz'], ['Fracción sólida fuera de matriz'], ['Poro\u00ADsidad'], ['Recupe\u00ADración elástica (%)', 'Aumento relativo del espesor\nentre la matriz y el comprimido expulsado.'], ['Resis\u00ADtencia a la tracción (MPa)'], ['Presión de eyec\u00ADción (MPa)', 'Fuerza de eyección dividida entre\nla superficie de la banda en contacto con la matriz.']];
    const tabla = R.filas.length ? h('table', { class: 'tan' }, h('thead', null, h('tr', null, CAB.map(([t, tip], k) => h('th', { class: k ? 'v' : '', title: tip || null }, t)))),
      h('tbody', null, R.filas.map(r => h('tr', null, h('td', null, nombre(r)), [[r.P, 1], [r.SFin, 4], [r.SFout, 4], [r.eps, 4], [r.ER, 2], [r.sigma, 2], [r.Pej, 2]].map(([x, d]) => (x.v != null ? h('td', { class: 'v' }, nf(x.v, d)) : h('td', { class: 'nd', title: x.motivo || 'Sin dato.' }, '—'))))))) : null;
    const hk = (t, a) => filaV('Presión de fluencia de Heckel a velocidad ' + t, a ? a.Py : null, 1, 'MPa',
      a ? `Ajuste ${a.tipo}.\nIntervalo ${nf(a.Pmin, 0)}–${nf(a.Pmax, 0)} MPa; ${a.n} comprimidos.\nR² ${nf(a.r2, 4)}; ordenada en el origen ${nf(a.A, 3)}.` : null, 'Necesita 3 comprimidos con presión y fracción sólida.');
    const ok = R.filas.filter(r => r.P.v != null);
    const serie = f => ['lenta', 'rapida'].map(v => ({ nombre: v === 'lenta' ? 'Velocidad lenta' : 'Velocidad rápida', pts: ok.filter(r => r.v === v).map(f).filter(Boolean) }));
    const graf = ok.length ? h('div', { class: 'graficos' },
      grafico(serie(r => r.sigma.v != null ? [r.P.v, r.sigma.v] : null), 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad', refY: [{ v: B.CRITERIOS.sigmaMin.v, nombre: '1,7 MPa' }], vacio: 'Falta la fuerza de rotura.' }),
      grafico(serie(r => r.SFout.v != null ? [r.P.v, r.SFout.v] : null), 'Presión de compactación (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad', vacio: 'Faltan el peso individual\no el espesor fuera de matriz.' }),
      grafico(serie(r => r.SFout.v != null && r.sigma.v != null ? [r.SFout.v, r.sigma.v] : null), 'Fracción sólida', 'σt (MPa)', { titulo: 'Compactabilidad', refY: [{ v: B.CRITERIOS.sigmaMin.v, nombre: '1,7 MPa' }], vacio: 'Falta la fuerza de rotura.' }),
      grafico(serie(r => r.SFin.v != null && r.SFin.v < 1 ? [r.P.v, Math.log(1 / (1 - r.SFin.v))] : null), 'Presión de compactación (MPa)', 'ln[1/(1 − D)]', { titulo: 'Heckel en matriz', vacio: 'Falta el espesor mínimo en matriz.' }),
      grafico(serie(r => r.Pej.v != null ? [r.P.v, r.Pej.v] : null), 'Presión de compactación (MPa)', 'Presión de eyección (MPa)', { titulo: 'Fabricabilidad: presión de eyección', refY: [{ v: 3, nombre: '3 MPa' }], vacio: 'Falta la fuerza de eyección.' })) : null;
    const perfT = pf && !pf.motivo ? tablaR([filaR('Fuerza máxima', pf.Fmax, 'kN', 2), filaR('Tiempo de contacto', pf.contacto, 'ms', 2), filaR(['Tiempo de consolidación ', sim('t', 's')], pf.consolidacion, 'ms', 2), filaR(['Tiempo de permanencia ', sim('t', 'd')], pf.dwell, 'ms', 2), filaR(['Tiempo de descompresión ', sim('t', 'r')], pf.descompresion, 'ms', 2), pf.sMin ? filaR('Espesor mínimo en matriz', pf.sMin, 'mm', 3) : null], ['Resultado', 'Valor']) : null;
    const perf = pf ? (pf.motivo ? h('div', { class: 'aviso' }, pf.motivo) : [
      h('div', { class: 'graficos' },
        grafico([{ nombre: 'Fuerza', tipo: 'linea', pts: pf.d.map(f => [f[0], f[1]]) }], 'Tiempo (ms)', 'Fuerza (kN)', { titulo: 'Fuerza frente al tiempo', refX: [{ v: pf.t0, nombre: 'inicio' }, { v: pf.tFmax, nombre: 'fuerza máxima' }, { v: pf.t1, nombre: 'fin' }] }),
        pf.sMin ? grafico([{ nombre: 'Distancia entre puntas', tipo: 'linea', pts: pf.d.filter(f => f.length >= 3 && f[2] != null).map(f => [f[0], f[2]]) }], 'Tiempo (ms)', 'Distancia entre puntas (mm)', { titulo: 'Distancia entre puntas frente al tiempo', refX: pf.tDwell ? [{ v: pf.tDwell[0], nombre: '' }, { v: pf.tDwell[1], nombre: 'permanencia' }] : [] }) : null)]) : null;
    const sinGeo = 'Falta el tooling (Tooling).';
    return [h('h2', { title: 'Datos de compresión experimentales\nde comprimidora o simulador de compactación.\nEl resto se calcula con el tooling y la densidad verdadera.' }, 'Análisis de datos'),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Datos de partida'),
        tablaR([h('tr', null, h('td', null, 'Forma del tooling'), g.ok ? h('td', { class: 'v' }, FORMA[g.forma] || '—') : h('td', { class: 'nd', title: sinGeo }, '—')),
          filaV('Área de la sección', g.ok ? g.A : null, 2, 'mm²', null, sinGeo), filaV('Profundidad de copa', g.ok ? g.c : null, 3, 'mm', null, sinGeo),
          filaV('Densidad verdadera de la mezcla', pos(rhoMz) ? rhoMz : null, 4, 'g/cm³', pos(c0 && c0.rhoTmedida) ? 'Valor real de CQA Mezcla final.' : 'Calculada con la composición.', 'Falta la composición completa.')]),
        campo('Densidad verdadera experimental', A.rhoT, 'g/cm³', v => { A.rhoT = v; }, 'Opcional.\nSustituye a la densidad verdadera de la mezcla.')),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Un comprimido por fila.\nAdmite el pegado de varias filas desde una hoja de cálculo.' }, 'Comprimidos'),
        h('div', { class: 'etq' }, 'Velocidad lenta'), area(A.lenta, 'lenta'),
        h('div', { class: 'etq' }, 'Velocidad rápida'), area(A.rapida, 'rapida'),
        R.motivo && filas.length ? h('div', { class: 'aviso' }, R.motivo) : null),
      R.filas.length ? h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Resultados'),
        h('div', { class: 'tan-cont' }, tabla),
        tablaR([hk('lenta', R.heckelLenta), hk('rápida', R.heckelRapida),
          filaV('Sensibilidad a la velocidad', R.SRS && R.SRS.v != null ? R.SRS.v : null, 1, '%', 'Aumento relativo de la presión de fluencia\nde la velocidad lenta a la rápida.', (R.SRS && R.SRS.motivo) || 'Necesita 3 comprimidos a cada velocidad.'),
          filaV(['Resistencia a la tracción a porosidad cero ', sim('σ', '0')], R.rd ? R.rd.s0 : null, 2, 'MPa', R.rd ? `Ajuste de Ryshkewitch–Duckworth.\nPorosidad ${nf(R.rd.epsMin, 3)}–${nf(R.rd.epsMax, 3)}.\nR² ${nf(R.rd.r2, 4)}; constante de enlace ${nf(R.rd.b, 2)}.` : null, 'Necesita 3 comprimidos con porosidad\ny resistencia a la tracción.')]),
        graf) : null,
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Registro de fuerza frente al tiempo de un ciclo.\nCon la distancia entre puntas se obtiene\nel tiempo de permanencia.' }, 'Perfil de compresión registrado'),
        h('div', { class: 'dos auto perfil' },
          h('div', null, area(A.perfil, 'perfil')),
          h('div', null, campo('Umbral de fuerza de contacto', A.umbral, 'kN', v => { A.umbral = v; }, 'Opcional.\nSin valor, el contacto empieza con fuerza mayor que cero:\nla línea base del registro debe estar a cero.'), perfT)),
        perf)];
  }

  /* ---------- Bases de datos: materias primas, comprimidoras y punzones ----------
     Reúne todas las listas desplegables de la aplicación. Los valores se modifican aquí y solo aquí; cada cambio queda en un
     borrador hasta pulsar «Guardar» y se conserva como modificación sobre el registro original, que se puede restaurar. */
  let pestBD = 'mat', selBD = {}, borr = null;
  const nombreUd = k => { const n = NOMBRE_CMA[k] || B.NOMBRES[k] || k, m = n.match(/^(.*?)\s*\(([^()]*)\)\s*$/); return m ? [m[1].replace(/,\s*$/, ''), /^[–—-]$/.test(m[2]) ? '' : m[2]] : [n, B.UNIDADES[k] || '']; };
  function formularioBD(clave, grupos, alGuardar, extras) {
    if (!borr || borr.clave !== clave) borr = { clave, v: {} };
    const sin = !Object.keys(borr.v).length;
    const bGuardar = h('button', { class: 'prim', disabled: sin, onclick: () => { const v = borr.v; borr = null; alGuardar(v); render(); } }, 'Guardar');
    const bDescartar = h('button', { disabled: sin, onclick: () => { borr = null; render(); } }, 'Descartar cambios');
    const toca = (k, v) => { borr.v[k] = v; bGuardar.disabled = bDescartar.disabled = false; };
    const control = f => {
      const v = f.k in borr.v ? borr.v[f.k] : f.v;
      if (f.tipo === 'sel') return h('label', { class: 'campo' }, h('span', { title: f.ay || null }, f.etq),
        h('select', { onchange: e => toca(f.k, e.target.value || null) }, h('option', { value: '' }, ''), f.op.map(([x, t]) => h('option', { value: x, selected: v === x }, t))), h('span', { class: 'u' }, ''));
      const txt = f.tipo === 'txt';
      return h('label', { class: 'campo' }, h('span', { title: f.ay || null }, f.etq),
        h('input', { class: txt ? 'txt' : 'num', inputmode: txt ? null : 'decimal', value: v == null ? '' : txt ? String(v) : String(typeof v === 'number' ? Number(v.toPrecision(8)) : v).replace('.', ','),
          oninput: e => toca(f.k, txt ? (e.target.value.trim() || null) : lee(e.target.value)) }),
        h('span', { class: 'u' }, f.ud || ''));
    };
    return [h('div', { class: 'bloques' }, grupos.map(([t, fs]) => bloque(t, fs.map(control)))),
      h('div', { class: 'fila acciones' }, bGuardar, bDescartar, extras || null)];
  }
  function fichaMaterial(m) {
    const base = B.MATERIALES.find(x => x.id === m.id);
    const grupos = GRUPOS_CMA.map(([t, ks]) => [t, ks.map(k => { const [n, ud] = nombreUd(k); return { k, etq: n, ud, ay: DEF_CMA[k] || null, tipo: 'num', v: typeof m.props[k] === 'number' ? m.props[k] : null }; })]);
    const guardarM = v => {
      if (m.propio) { const r = propios.find(x => x.id === m.id); Object.entries(v).forEach(([k, x]) => { if (x == null) delete r.props[k]; else r.props[k] = x; }); guardarPropios(); return; }
      bd.mat = bd.mat || {}; bd.mat.mod = bd.mat.mod || {};
      const md = Object.assign({}, bd.mat.mod[m.id]);
      Object.entries(v).forEach(([k, x]) => { const o = typeof base.props[k] === 'number' ? base.props[k] : null; if (o === x) delete md[k]; else md[k] = x; });
      if (Object.keys(md).length) bd.mat.mod[m.id] = md; else delete bd.mat.mod[m.id];
      guardarBD();
    };
    const extras = m.propio ? h('button', { onclick: confirmar('¿Eliminar este material?', () => { propios = propios.filter(x => x.id !== m.id); guardarPropios(); abierto = null; borr = null; render(); }) }, 'Eliminar material')
      : m.modificada ? h('button', { onclick: () => { delete bd.mat.mod[m.id]; guardarBD(); borr = null; render(); } }, 'Restaurar valores originales') : null;
    return formularioBD('mat:' + m.id, grupos, guardarM, extras);
  }
  function pestMateriales() {
    const q = filtroBib.toLowerCase();
    const lista = todos().filter(m => !q || (m.nombre + ' ' + (m.funcion || '') + ' ' + (m.excipiente || '')).toLowerCase().includes(q));
    const fmt = v => nf(v, v < 10 ? 3 : 1);
    const filas = [];
    for (const m of lista.slice(0, 400)) {
      filas.push(h('tr', { class: 'mat' + (abierto === m.id ? ' sel' : ''), onclick: () => { abierto = abierto === m.id ? null : m.id; borr = null; render(); } },
        h('td', { class: 'nom', title: m.funcion || null }, m.grado || m.nombre), h('td', { class: 'exc' }, h('span', { class: 'exc-t' }, nombreOficial(m.excipiente) || (m.clase === 'api' ? 'Principio activo' : ''))),
        COLS_BIB.map(k => (typeof m.props[k] === 'number' ? h('td', { class: 'v' }, fmt(m.props[k])) : h('td', { class: 'nd' }, '—')))));
      if (abierto === m.id) filas.push(h('tr', { class: 'det' }, h('td', { colspan: 2 + COLS_BIB.length }, fichaMaterial(m))));
    }
    return [h('div', { class: 'fila bib-filtros' },
      h('input', { type: 'search', class: 'txt', placeholder: 'Buscador', 'aria-label': 'Buscador', value: filtroBib, oninput: e => { filtroBib = e.target.value; render(); setTimeout(() => { const i = $('.bib-filtros input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); } }),
      h('button', { onclick: () => { vista = 'nuevo'; render(); } }, 'Nuevo material')),
      h('div', { class: 'tarjeta' }, h('div', { class: 'tcma-wrap' }, h('table', { class: 'bib' },
        h('thead', null, h('tr', null, h('th', null, 'Grado'), h('th', null, 'Excipiente'),
          [['Densidad verdadera', 'g/cm³'], ['Densidad aparente', 'g/mL'], ['Densidad compactada', 'g/mL'], ['Mediana de\u00A0tamaño', 'µm'], ['Razón\u00A0de Hausner', ''], ['Presión\u00A0de fluencia', 'MPa']].map(([n, u]) => h('th', { class: 'v' }, n, u ? [h('br'), u] : null)))),
        h('tbody', null, filas))))];
  }
  function pestEquipo(tipo) {
    const esM = tipo === 'maq', lista = esM ? comprimidoras() : punzones(), campos = esM ? EQ.CAMPOS_M : EQ.CAMPOS_P, texto = esM ? EQ.TEXTO_M : EQ.TEXTO_P, base = esM ? EQ.COMPRIMIDORAS : EQ.PUNZONES;
    const alm = bd[tipo] = bd[tipo] || {}; alm.mod = alm.mod || {}; alm.propias = alm.propias || [];
    const nombre = x => (esM ? x.fab + ' ' + x.mod : x.nombre);
    const id = lista.some(x => x.id === selBD[tipo]) ? selBD[tipo] : (lista[0] && lista[0].id), reg = lista.find(x => x.id === id);
    const opc = x => h('option', { value: x.id, selected: x.id === id }, nombre(x));
    const sel = h('select', { onchange: e => { selBD[tipo] = e.target.value; borr = null; render(); } },
      esM ? [...new Set(lista.map(x => x.fab))].map(f => h('optgroup', { label: f }, lista.filter(x => x.fab === f).map(opc))) : lista.map(opc));
    const nueva = h('button', { onclick: () => {
      const r = Object.assign(Object.fromEntries(campos.map(c => [c[0], null])), { id: 'nuevo-' + Date.now() }, esM ? { fab: 'Sin fabricante', mod: 'Nueva comprimidora', rodSup: null, rodInf: null } : { nombre: 'Nuevo punzón' });
      alm.propias.push(r); guardarBD(); selBD[tipo] = r.id; borr = null; render(); } }, esM ? 'Nueva comprimidora' : 'Nuevo punzón');
    const ops = { tool: punzones().map(x => [x.id, x.nombre]).concat([['B', 'Clase B'], ['D', 'Clase D']]), clase: [['B', 'B'], ['D', 'D']] };
    const grupos = [...new Set(campos.map(c => c[4]))].map(gn => [gn, campos.filter(c => c[4] === gn).map(([k, etq, ud, ay]) => ({ k, etq, ud, ay, op: ops[k],
      tipo: ops[k] ? 'sel' : texto.has(k) ? 'txt' : 'num', v: k === 'levas' ? (levasDe(reg).map(fmtN).join('; ') || null) : reg[k] }))]);
    const guardarR = v => {
      if ('levas' in v) v.levas = v.levas ? String(v.levas).split(';').map(lee).filter(pos) : null;
      if (reg.propia) { Object.assign(alm.propias.find(x => x.id === id), v); guardarBD(); return; }
      const o = base.find(x => x.id === id), md = Object.assign({}, alm.mod[id]);
      Object.entries(v).forEach(([k, x]) => { if (JSON.stringify(o[k] == null ? null : o[k]) === JSON.stringify(x)) delete md[k]; else md[k] = x; });
      if (Object.keys(md).length) alm.mod[id] = md; else delete alm.mod[id];
      guardarBD();
    };
    const extras = !reg ? null : reg.propia ? h('button', { onclick: confirmar(esM ? '¿Eliminar esta comprimidora?' : '¿Eliminar este punzón?', () => { alm.propias = alm.propias.filter(x => x.id !== id); guardarBD(); selBD[tipo] = null; borr = null; render(); }) }, 'Eliminar')
      : reg.modificada ? h('button', { onclick: () => { delete alm.mod[id]; guardarBD(); borr = null; render(); } }, 'Restaurar valores originales') : null;
    return [h('div', { class: 'tarjeta' },
      h('div', { class: 'fila' }, h('div', { class: 'campos libre' }, h('label', { class: 'campo' }, h('span', null, esM ? 'Comprimidora' : 'Punzón'), sel, h('span'))), nueva),
      reg ? formularioBD(tipo + ':' + id, grupos, guardarR, extras) : null)];
  }
  function vistaBiblioteca() {
    const tabs = [['mat', 'Materias primas'], ['maq', 'Comprimidoras'], ['pun', 'Punzones']];
    return [h('h2', null, 'Bases de datos'),
      h('div', { class: 'pestanas' }, tabs.map(([k, t]) => h('button', { class: pestBD === k ? 'act' : '', onclick: () => { pestBD = k; borr = null; render(); } }, t)))]
      .concat(pestBD === 'mat' ? pestMateriales() : pestEquipo(pestBD));
  }
  function vistaNuevo() {
    const f = { clase: 'api' };
    const aviso = h('div', { class: 'aviso', hidden: true });
    const c = (etq, k, u, tip) => h('label', { class: 'campo', title: tip || null }, h('span', null, etq), h('input', { class: k === 'nombre' || k === 'fuente' || k === 'lote' || k === 'autor' ? 'txt' : 'num', inputmode: k === 'nombre' || k === 'fuente' || k === 'lote' || k === 'autor' ? null : 'decimal', onchange: e => { f[k] = e.target.value; } }), h('span', { class: 'u' }, u || ''));
    const sel = (etq, k, ops, tip) => h('label', { class: 'campo', title: tip || null }, h('span', null, etq), h('select', { onchange: e => { f[k] = e.target.value; } }, ops.map(([v, t]) => h('option', { value: v }, t))), h('span', { class: 'u' }));
    return [h('h2', { title: 'Materia prima con CMA experimentales o publicados.\nCada valor queda ligado a su fuente.' }, 'Nuevo material'),
      h('div', { class: 'tarjeta' },
        h('h3', { style: 'margin-top:0' }, 'Identificación'),
        h('div', { class: 'bloques' },
          h('div', { class: 'campos ident' }, sel('Clase', 'clase', [['api', 'Principio activo'], ['excipiente', 'Excipiente']]),
            c('Nombre', 'nombre', '', 'Denominación oficial de la materia prima.'), c('Lote', 'lote')),
          h('div', { class: 'campos ident' }, c('Fuente de los datos', 'fuente', '', 'Cuaderno de laboratorio, informe o artículo\ndel que proceden los valores.'), c('Autor de la medida', 'autor')))),
      h('div', { class: 'tarjeta' },
        h('h3', { style: 'margin-top:0' }, 'CMA'),
        c('Densidad verdadera', 'rhoT', 'g/cm³', DEF_CMA.rhoT), c('Densidad aparente', 'rhoB', 'g/mL', DEF_CMA.rhoB), c('Densidad compactada', 'rhoTap', 'g/mL', DEF_CMA.rhoTap),
        c('Mediana del tamaño de partícula', 'd50', 'µm', DEF_CMA.d50)),
      h('div', { class: 'tarjeta' },
        h('h3', { style: 'margin-top:0', title: 'Ajuste de Heckel de la materia prima pura.\nOpcional.' }, 'Compresibilidad'),
        sel('Medida de la fracción sólida', 'tipoH', [['in-die', 'En matriz'], ['out-of-die', 'Fuera de matriz']], 'En matriz: con la distancia entre puntas bajo carga.\nFuera de matriz: con el espesor tras la eyección.'),
        c('Presión de fluencia de Heckel', 'Py', 'MPa', 'Inverso de la pendiente del tramo lineal\nde ln(1/(1 − fracción sólida)) frente a la presión.'),
        c('Ordenada en el origen de Heckel', 'A', '', 'Ordenada del tramo lineal del ajuste.'),
        c('Presión mínima del ajuste', 'Pmin', 'MPa', 'Límite inferior del intervalo ajustado.\nFuera del intervalo no se predice la fracción sólida.'),
        c('Presión máxima del ajuste', 'Pmax', 'MPa', 'Límite superior del intervalo ajustado.')),
      aviso,
      h('div', { class: 'fila' },
        h('button', { class: 'prim', onclick: () => {
          if (!f.nombre || !f.fuente) { aviso.textContent = 'Faltan el nombre o la fuente de los datos.'; aviso.hidden = false; return; }
          const props = {}; for (const k of ['rhoT', 'rhoB', 'rhoTap', 'd50']) { const v = lee(f[k]); if (v != null) props[k] = v; }
          const Py = lee(f.Py), A = lee(f.A);
          const heckel = Py && A != null ? [{ Py, A, Pmin: lee(f.Pmin), Pmax: lee(f.Pmax), tipo: f.tipoH || 'in-die', ref: null, fuente: f.fuente, cond: 'Datos experimentales' }] : [];
          if (Py) props.py = Py;
          propios.push({ id: 'propio-' + Date.now(), propio: true, clase: f.clase, nombre: f.nombre + (f.lote ? ', lote ' + f.lote : ''), grado: f.nombre, excipiente: f.clase === 'api' ? 'Principio activo' : 'Excipiente', props, heckel, fuente: f.fuente + (f.autor ? ' — ' + f.autor : '') + ' — ' + new Date().toISOString().slice(0, 10) });
          guardarPropios();
          if (nuevoDesde) { const cb = nuevoDesde; nuevoDesde = null; vista = 'pasos'; cb(propios[propios.length - 1]); } else { vista = 'bib'; pestBD = 'mat'; render(); }
        } }, 'Guardar'),
        h('button', { onclick: () => { if (nuevoDesde) { nuevoDesde = null; vista = 'pasos'; } else { vista = 'bib'; pestBD = 'mat'; } render(); } }, 'Cancelar'))];
  }

  /* ---------- armazón ---------- */
  function hecho(i) {
    if (i === 1) return !!(S.tipo && S.modo);
    if (i === 2) return S.capas.length && S.capas.every(c => c.comps.length && Math.abs(c.comps.reduce((s, x) => s + (x.w || 0), 0) - 100) < 0.01 && c.masa);
    if (i === 3) return S.capas.length && S.capas.every((c, j) => { let rt = c.rhoTmedida; try { rt = rt || N.mezcla(entrada().capas[j].comps).rhoT.v; } catch (e) { /* sin composición */ } return pos(c.rhoB) && pos(c.rhoTap) && pos(rt); });
    if (i === 4) return N.geometria(S.utillaje).ok && (S.tipo !== 'tit' || N.geometria(S.utillajeNucleo).ok);
    if (i === 5) { const p = S.prensa || {};
      const proc = S.modo === 'fuerza' ? pos(S.F) && (S.tipo !== 'tit' || pos(S.Fnucleo)) : S.modo === 'sf' ? S.capas.every(c => pos(c.SF)) : S.modo === 'posicion' ? hInDe() != null : false;
      return !!(proc && maquinaDe(p) && pos(p.rpm) && pos(p.leva) && cabezaPunzon().plano); }
    if (i === 6) return S.capas.length > 0 && S.capas.every(c => { const hk = heckelDe(c); if (hk && pos(hk.Py) && Number.isFinite(hk.A)) return true; const pr = predDe(c); return !!(pr && pr.every(x => N.curvaComp(x) && pos(x.rhoT)) && N.intervaloComun(pr)); });
    if (i >= 7) { try { const R = N.comprimido(entrada()); return S.tipo === 'tit' ? !!(R.tit && R.tit.nucleo && R.tit.nucleo.SFout && R.tit.nucleo.SFout.v) : !!(R.espesor && R.espesor.v && R.capas.every(c => c.sigma && c.sigma.v)); } catch (e) { return false; } }
    return false;
  }
  /* Sin descripciones ni subtítulos a la vista: su texto pasa a viñeta emergente (title) del elemento al que acompaña. */
  /* Viñeta emergente propia: estrecha (máx. 20 rem) y en varias líneas. La viñeta nativa del navegador no permite fijar el ancho. */
  (function vinetas() {
    const v = document.createElement('div'); v.className = 'vineta'; v.setAttribute('role', 'tooltip');
    const monta = () => { if (!v.isConnected && document.body) document.body.appendChild(v); };
    if (document.body) monta(); else document.addEventListener('DOMContentLoaded', monta);
    let act = null;
    const coloca = e => { const m = 14, r = v.getBoundingClientRect(); let x = e.clientX + m, y = e.clientY + m;
      if (x + r.width > innerWidth - 8) x = e.clientX - r.width - m; if (y + r.height > innerHeight - 8) y = e.clientY - r.height - m;
      v.style.left = Math.max(8, x) + 'px'; v.style.top = Math.max(8, y) + 'px'; };
    document.addEventListener('mouseover', e => {
      // Texto recortado por falta de ancho: el texto completo sale en la viñeta.
      const rec = e.target.closest && e.target.closest('.exc-t');
      if (rec) { if (rec.scrollWidth > rec.clientWidth + 1 || rec.scrollHeight > rec.clientHeight + 1) rec.dataset.tip = rec.textContent; else delete rec.dataset.tip; }
      const el = e.target.closest && e.target.closest('[title], [data-tip]');
      if (!el) return;
      if (el.hasAttribute('title')) { el.dataset.tip = el.getAttribute('title'); el.removeAttribute('title'); }
      if (!el.dataset.tip) return;
      monta(); act = el; v.textContent = el.dataset.tip.replace(/(?<=[\p{Ll}\d)»%°²³][\p{Ll}\d)»%°²³]?[.;])[ \t]+(?=[\p{Lu}¿¡<>])/gu, '\n').replace(/(?<![\p{L}\d])(\p{Lu})\.\n/gu, '$1. '); v.classList.add('vis'); coloca(e);
    });
    document.addEventListener('mousemove', e => { if (act) coloca(e); });
    document.addEventListener('mouseout', e => { if (act && (!e.relatedTarget || !act.contains(e.relatedTarget))) { act = null; v.classList.remove('vis'); } });
    document.addEventListener('scroll', () => { act = null; v.classList.remove('vis'); }, true);
  })();
  function aViñetas(root) {
    if (!root) return;
    const añade = (el, txt) => { if (el && txt) el.title = el.title ? el.title + '\n' + txt : txt; };
    root.querySelectorAll('h4').forEach(el => { const txt = el.textContent.trim(); const sig = el.nextElementSibling; añade(sig || el.parentElement, txt); el.remove(); });
    root.querySelectorAll('p.sub, span.sub, span.ayuda, div.info, td.sub').forEach(el => {
      const txt = el.textContent.trim();
      let dest = el.closest('label.campo, button, figure') || el.previousElementSibling || el.parentElement;
      if (dest === el) dest = el.parentElement;
      if (el.closest('label.campo')) dest = el.closest('label.campo').firstElementChild || dest;
      añade(dest, txt); el.remove();
    });
    // El motivo de un valor o de un gráfico vacío nunca queda a la vista: raya con el motivo en la viñeta.
    root.querySelectorAll('.vacio-txt').forEach(el => {
      const txt = el.textContent.trim();
      const fig = el.closest('figure');
      if (fig) { añade(fig, txt); el.remove(); return; }
      if (el.tagName === 'TD') { if (txt && txt !== '—') { el.title = el.title || txt; el.textContent = '—'; } el.classList.add('nd'); return; }
      const raya = h(el.tagName === 'P' ? 'p' : 'span', { class: 'nd raya', title: txt }, '—'); el.replaceWith(raya);
    });
    // Un aviso largo se queda en su primera frase; el texto completo va en la viñeta.
    root.querySelectorAll('.aviso').forEach(el => {
      if (el.querySelector('button, textarea, input')) return;
      const txt = el.textContent.trim(); if (txt.length <= 110) return;
      const m = txt.match(/^.{20,110}?[.:](?=\s)/); el.title = txt; el.textContent = m ? m[0].replace(/:$/, '.') : txt.slice(0, 100) + '…';
    });
  }
  /* Campos consecutivos en una misma rejilla: etiquetas, campos y unidades alineados en columnas. */
  function agruparCampos(root) {
    root.querySelectorAll('label.campo').forEach(l => {
      if (l.parentElement.classList.contains('campos') || l.closest('.comp-masa')) return;
      const prev = l.previousElementSibling;
      if (prev && prev.classList.contains('campos') && prev.classList.contains('libre')) prev.append(l);
      else { const g = h('div', { class: 'campos libre' }); l.replaceWith(g); g.append(l); }
    });
    // Un grupo largo se reparte en dos columnas del ancho de la tarjeta, como los bloques de «Proceso».
    root.querySelectorAll('.campos.libre').forEach(g => {
      const ls = [...g.children].filter(x => x.matches('label.campo'));
      if (ls.length < 4 || ls.length !== g.children.length || g.closest('.dos, .bloque, .fila, .bloques, table')) return;
      if (ls.some(l => l.querySelector('input.txt'))) return;
      const mitad = Math.ceil(ls.length / 2), a = h('div', { class: 'campos' }, ls.slice(0, mitad)), b = h('div', { class: 'campos' }, ls.slice(mitad));
      g.replaceWith(h('div', { class: 'bloques' }, a, b));
    });
  }
  /* Símbolos: la primera letra es la magnitud y lo que sigue la califica, en subíndice (x10 → x₁₀, Py → P_y, σt → σ_t). */
  const RE_SIMB = /(?<![\p{L}\d])([xd])(10|50|90)(?![\p{L}\d])|(?<![\p{L}\d])(P)(y|ej|max|máx|mín)(?![\p{L}\d])|(?<![\p{L}\d])(F)(max|máx|ej)(?![\p{L}\d])|(σ)(t|0)(?![\p{L}\d])|(ρ)(t|T|B|tap|par)(?![\p{L}\d])|(?<![\p{L}\d])(ff)(c)(?![\p{L}\d])|(φ)(e)(?![\p{L}\d])|(?<![\p{L}\d])(D)\[(4,3|3,2)\]|(?<![\p{L}\d])(h)(Min)(?![\p{L}\d])/gu;
  function subindices(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodos = [];
    while (w.nextNode()) { const n = w.currentNode, pa = n.parentElement; if (!pa || pa.closest('sub, option, textarea, script, style, .vineta')) continue; RE_SIMB.lastIndex = 0; if (RE_SIMB.test(n.nodeValue)) nodos.push(n); }
    for (const n of nodos) {
      const svg = !!n.parentElement.closest('svg'), txt = n.nodeValue, frag = document.createDocumentFragment();
      let i = 0; RE_SIMB.lastIndex = 0;
      for (let m; (m = RE_SIMB.exec(txt));) {
        const g = m.slice(1).filter(x => x != null);
        frag.append(txt.slice(i, m.index));
        if (svg) { const ts = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); ts.setAttribute('baseline-shift', 'sub'); ts.setAttribute('font-size', '0.75em'); ts.textContent = g[1]; frag.append(g[0], ts); }
        else frag.append(sim(g[0], g[1]));
        i = m.index + m[0].length;
      }
      frag.append(txt.slice(i)); n.replaceWith(frag);
    }
  }
  /* Proyectos guardados con versiones anteriores: los datos de comprimidora y de punzón pasan a las bases de datos. */
  function migrar() {
    if (!S || S.version >= 3) return;
    const p = S.prensa = S.prensa || {}, u = S.utillaje = S.utillaje || {};
    if (!pos(p.leva) && pos(p.llenadoMax)) p.leva = p.llenadoMax;
    if (!p.maquina && pos(p.pcd)) {
      let m = comprimidoras().find(x => x.pcd === p.pcd && x.n === p.estaciones);
      if (!m) { bd.maq.propias = bd.maq.propias || []; m = { id: 'nuevo-' + Date.now(), fab: 'Sin fabricante', mod: 'Comprimidora de ' + (S.nombre || 'proyecto'), n: p.estaciones || null, sal: p.salidas || null, tool: null, pcd: p.pcd,
        rodSup: p.rodSup || null, rodInf: p.rodInf || null, rodPreSup: null, rodPreInf: null, desfase: null, desfasePre: null, distPreMain: null, rpmMin: null, rpmMax: null, boca: p.arcoAlim || null, eyec: null, levas: null, sobreMin: null, sobreMax: null, fuente: 'Datos del proyecto' };
        bd.maq.propias.push(m); guardarBD(); }
      p.maquina = m.id;
    }
    if (!u.tipoPunzon && pos(p.plano) && pos(p.r2)) {
      let t = punzones().find(x => Math.abs(x.plano - p.plano) < 0.02 && Math.abs(x.r2 - p.r2) < 0.02);
      if (!t) { bd.pun.propias = bd.pun.propias || []; t = { id: 'nuevo-' + (Date.now() + 1), nombre: 'Punzón de ' + (S.nombre || 'proyecto'), clase: null, plano: p.plano, r2: p.r2, union: null, recorrido: null, cuerpo: null, matriz: null, fuente: 'Datos del proyecto' };
        bd.pun.propias.push(t); guardarBD(); }
      u.tipoPunzon = t.id;
    }
    if (pos(S.hIn) && !pos(p.profInf) && noNeg(p.penSup)) p.profInf = p.penSup + S.hIn;
    ['pcd', 'estaciones', 'salidas', 'rodSup', 'rodInf', 'plano', 'r2', 'llenadoMax', 'arcoAlim', 'arcoEyec', 'arcoPreMain', 'HtAjuste', 'HtPre'].forEach(k => delete p[k]);
    delete S.hIn;
    [S.utillaje, S.utillajeNucleo].forEach(x => { if (x && x.forma && x.land == null) x.land = 0; if (x && x.copa === 'bisel') x.copa = 'plana_bisel'; });
    S.version = 3; guardar();
  }
  function render() {
    const app = $('#app');
    app.innerHTML = '';
    const cab = h('header', { class: 'cab' },
      h('div', { class: 'marca' }, h('h1', null, 'Simulador de compresión')),
      h('div', { class: 'proy' }, h('input', { value: S.nombre, title: 'Nombre del producto', 'aria-label': 'Nombre del producto', onchange: e => { S.nombre = e.target.value; guardar(); } }),
      h('div', { class: 'zoom', title: 'Tamaño del texto' }, h('button', { class: 'peq', 'aria-label': 'Reducir', onclick: () => { zoom -= 0.1; aplicarZoom(); } }, '−'), h('span', { id: 'zoomv' }, Math.round(zoom * 100) + ' %'), h('button', { class: 'peq', 'aria-label': 'Ampliar', onclick: () => { zoom += 0.1; aplicarZoom(); } }, '+')),
      (window.extrasCabecera || []).map(f => f())));
    const pasos = h('nav', { class: 'pasos' }, h('ol', null, PASOS.map((t, i) => h('li', null, h('button', { 'aria-label': t, class: (vista === 'pasos' && paso === i + 1 ? 'act' : '') + (hecho(i + 1) ? ' hecho' : ''), onclick: () => { vista = 'pasos'; paso = i + 1; render(); } }, h('span', { class: 'n' }, i + 1), h('span', { class: 't' }, t))))),
      h('div', { class: 'extra' }, h('button', { class: vista === 'analisis' ? 'prim' : '', title: 'Datos de compresión experimentales:\ncomprimidos a dos velocidades y perfil registrado.', onclick: () => { vista = 'analisis'; render(); } }, 'Análisis de datos'),
        h('button', { class: vista === 'bib' || vista === 'nuevo' ? 'prim' : '', onclick: () => { vista = 'bib'; render(); }, title: 'Materias primas, comprimidoras y punzones' }, 'Bases de datos')));
    let cont;
    if (vista === 'analisis') cont = vistaAnalisis();
    else if (vista === 'bib') cont = vistaBiblioteca();
    else if (vista === 'nuevo') cont = vistaNuevo();
    else {
      cont = [paso1, paso2, paso3, paso4, paso5, pasoDatos, paso6, pasoRiesgos, paso7][paso - 1]();
      cont.push(h('div', { class: 'navpaso' },
        paso > 1 ? h('button', { onclick: () => { paso--; render(); window.scrollTo(0, 0); } }, '← ' + PASOS[paso - 2]) : h('span'),
        paso < PASOS.length ? h('button', { class: 'prim', onclick: () => { paso++; render(); window.scrollTo(0, 0); } }, PASOS[paso] + ' →') : h('span')));
    }
    app.append(cab, h('div', { class: 'cuerpo' }, pasos, h('main', { class: 'principal' }, cont)));
    app.querySelectorAll('.principal figure.fig').forEach(f => { if (!f.parentElement.classList.contains('graficos')) { const g = h('div', { class: 'graficos' }); f.replaceWith(g); g.append(f); } });
    const ppal = app.querySelector('.principal');
    aViñetas(ppal); agruparCampos(ppal); subindices(ppal);
    const fijar = () => { document.documentElement.style.setProperty('--cabH', cab.offsetHeight + 'px'); const t = app.querySelector('.principal > h2'); document.documentElement.style.setProperty('--h2H', (t ? t.offsetHeight : 0) + 'px'); };
    fijar(); requestAnimationFrame(fijar);
  }
  let tRedim = null, anchoPrevio = document.documentElement.clientWidth;
  window.addEventListener('resize', () => { clearTimeout(tRedim); tRedim = setTimeout(() => {
    const w = document.documentElement.clientWidth; if (w === anchoPrevio) return; anchoPrevio = w;
    const a = document.activeElement; if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
    const y = window.scrollY; render(); window.scrollTo(0, y); }, 150); });
  /* Puente para la app de escritorio (src/main.ts): guardar y abrir proyectos en la base local. */
  window.SimcompV2 = {
    exportar: () => JSON.stringify({ formato: 'simcomp-v2', proyecto: S, propios }),
    nombre: () => S.nombre,
    importar: txt => { const d = JSON.parse(txt); S = d.proyecto || d; if (d.propios) { propios = d.propios; guardarPropios(); } migrar(); guardar(); paso = 1; vista = 'pasos'; render(); },
    render: () => render(),
  };
  window.addEventListener('DOMContentLoaded', () => { migrar(); if (S.tipo) ajustarCapas(); aplicarZoom(); render(); });
}());
