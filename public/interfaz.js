/* Interfaz del simulador de compresión, versión 2. Sin dependencias.
   Siete pasos en orden: producto → composición → datos medidos → utillaje → proceso → resultados → informe.
   Ningún campo tiene valor por defecto numérico: lo que no se introduce queda vacío y se explica por qué. */
(function () {
  'use strict';
  const N = window.Nucleo, B = window.Biblioteca;
  const CLAVE = 'simcomp-v2', CLAVE_ZOOM = 'simcomp-v2-zoom', CLAVE_PROPIOS = 'simcomp-v2-propios';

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
  const confirmar = (texto, accion) => e => { const b = e.currentTarget; if (b.dataset.ok === '1') { accion(); return; } b.dataset.ok = '1'; b.textContent = texto + ' Pulse otra vez para confirmar.'; };

  /* ---------- estado ---------- */
  const NUEVO = () => ({ version: 2, nombre: 'Producto sin nombre', tipo: null, modo: null, utillaje: {}, utillajeNucleo: {}, F: null, Fnucleo: null, bandaTotal: null, capas: [], prensa: {} });
  const capaVacia = n => ({ nombre: n, comps: [], masa: null, rhoTmedida: null, rhoB: null, rhoTap: null, heckelFuente: null, heckelLib: 0, heckelMed: { tipo: 'in-die' }, er: null, rd: {}, SF: null, ensayo: '', ensayoP: '' });
  let S, paso = 1, capaAct = 0;
  try { S = JSON.parse(localStorage.getItem(CLAVE)) || NUEVO(); } catch (e) { S = NUEVO(); }
  let propios = [];
  try { propios = JSON.parse(localStorage.getItem(CLAVE_PROPIOS)) || []; } catch (e) { propios = []; }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { /* almacenamiento lleno o bloqueado */ } };
  const guardarPropios = () => { try { localStorage.setItem(CLAVE_PROPIOS, JSON.stringify(propios)); } catch (e) { } };

  const NOMBRES_CAPAS = { mono: ['Comprimido'], bi: ['Capa 1 (inferior)', 'Capa 2 (superior)'], tri: ['Capa 1 (inferior)', 'Capa 2 (central)', 'Capa 3 (superior)'], tit: ['Núcleo', 'Cubierta'] };
  function ajustarCapas() {
    const nombres = NOMBRES_CAPAS[S.tipo] || [];
    while (S.capas.length < nombres.length) S.capas.push(capaVacia(nombres[S.capas.length]));
    S.capas.length = nombres.length;
    S.capas.forEach((c, i) => { c.nombre = nombres[i]; });
    if (capaAct >= S.capas.length) capaAct = 0;
  }

  /* ---------- materiales ---------- */
  const todos = () => B.MATERIALES.concat(propios);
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
  const ETQ = { usuario: 'Dato introducido', medido: 'Medido', literatura: 'Literatura', calculado: 'Calculado', vacio: 'Sin dato' };
  const badge = o => h('span', { class: 'og ' + o }, ETQ[o] || o);
  function filaR(nombre, r, unidad, dec = 2) {
    if (!r) return null;
    const vac = r.v == null;
    const val = vac ? h('span', { class: 'vacio-txt' }, r.motivo || 'Sin dato.') : (typeof r.v === 'string' ? r.v : nf(r.v, dec) + (unidad ? ' ' + unidad : ''));
    // Sin columna de ecuaciones: el método de cálculo no se muestra en la interfaz (decisión del usuario, 2026-12-19).
    return h('tr', null, h('td', null, nombre), h('td', { class: vac ? '' : 'v' }, val), h('td', null, badge(r.origen)));
  }
  /* Un motivo de vacío repetido se escribe una sola vez: las filas siguientes remiten a la primera. */
  const tablaR = filas => { let prev = null; for (const tr of filas.flat()) { if (!tr) continue; const sp = tr.querySelector('.vacio-txt'); if (!sp) { prev = null; continue; } const t = sp.textContent; if (t === prev) sp.textContent = 'Depende del dato que falta arriba.'; else prev = t; } return tablaR0(filas); };
  const tablaR0 = filas => h('table', null, h('thead', null, h('tr', null, h('th', null, 'Variable'), h('th', null, 'Valor'), h('th', null, 'Origen'))), h('tbody', null, filas));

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
    return null;
  }
  const rdDe = c => (c.rd && c.rd.s0 ? Object.assign({ origen: 'medido' }, c.rd) : null);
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
    return { F: pos(r.F) ? r.F : null, peso: media(0) || (pos(r.peso) ? r.peso : null), espesor: media(1) || (pos(r.espesor) ? r.espesor : null) };
  }
  function entrada() {
    return {
      tipo: S.tipo, modo: S.modo, utillaje: S.utillaje, utillajeNucleo: S.utillajeNucleo, F: S.F, Fnucleo: S.Fnucleo, bandaTotal: S.bandaTotal, hIn: S.hIn, real: realComp(),
      capas: S.capas.map(c => ({
        nombre: c.nombre, masa: c.masa, rhoTmedida: c.rhoTmedida, rhoB: c.rhoB, rhoTap: c.rhoTap, SF: c.SF, er: c.er,
        comps: c.comps.map(x => { const m = mat(x.id); return { nombre: m ? m.grado || m.nombre : x.id, w: x.w, rhoT: rhoTde(m) }; }),
        heckel: heckelDe(c), rd: rdDe(c), pred: predDe(c)
      }))
    };
  }

  /* ====================== PASOS ====================== */
  const PASOS = ['Producto', 'Composición', 'CQA Mezcla final', 'Tooling', 'Proceso y Equipo', 'Resultados', 'Riesgos de proceso', 'Informe y referencias'];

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
        op('posicion', 'Posición de los punzones definida', 'Entrada: separación entre las puntas de los punzones en la compresión principal. Resultado: fuerza, fracción sólida, espesor y resistencia previstos; con los datos reales, mandan los reales.', 'modo')),
      S.tipo === 'tit' ? h('div', { class: 'info' }, 'En el tablet in tablet no existe un modelo publicado validado del reparto de presión entre núcleo y cubierta. El simulador calcula el núcleo como un comprimido propio y, para la cubierta, solo el balance de volumen y de peso.') : null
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
    const inp = h('input', { type: 'search', class: 'selmat-in', placeholder: 'Añadir materia prima…', 'aria-label': 'Añadir materia prima', autocomplete: 'off',
      onfocus: () => { pinta(inp.value); abre(); }, oninput: e => { pinta(e.target.value); abre(); }, onblur: () => setTimeout(cierra, 120),
      onkeydown: e => { if (e.key === 'Escape') { cierra(); inp.blur(); } if (e.key === 'Enter') { const b = lista.querySelector('.selmat-op'); if (b) b.click(); } } });
    const nuevo = h('button', { type: 'button', class: 'peq selmat-nuevo', title: 'Registrar una materia prima que no está en la base de datos (excipiente o API) y añadirla a esta capa',
      onclick: () => { nuevoDesde = alElegir; vista = 'nuevo'; render(); } }, '+ Nueva materia prima');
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
  const NOMBRE_CMA = { ffc: 'Coeficiente de flujo ffc (–)', ssa: 'Superficie específica BET (m²/g)', lod: 'Pérdida por desecación (%)', kf: 'Agua Karl Fischer (%)', srs: 'Sensibilidad a la velocidad, SRS (%)', py: 'Presión de fluencia de Heckel, Py (MPa)', pyLento: 'Py a 1 mm/s (MPa)', pyRapido: 'Py a 90 mm/s (MPa)', d32: 'Diámetro de Sauter D[3,2] (µm)', E: 'Módulo de Young E (GPa)', K: 'Módulo de compresibilidad del sólido K (GPa)', phie: 'Ángulo efectivo de fricción interna φe (°)' };
  const DEF_CMA = {
    tamMedio: 'Tamaño medio de partícula declarado para el grado. Condiciona el flujo, el llenado de la matriz y la superficie disponible para el enlace entre partículas.',
    d10: 'Diámetro por debajo del cual se encuentra el 10 % del volumen de partículas (difracción láser, Ph. Eur. 2.9.31 / USP <429>). Indica la fracción fina.',
    d50: 'Mediana en volumen de la distribución de tamaño (difracción láser, Ph. Eur. 2.9.31 / USP <429>). Tamaño representativo del material.',
    d90: 'Diámetro por debajo del cual se encuentra el 90 % del volumen de partículas (Ph. Eur. 2.9.31 / USP <429>). Indica la fracción gruesa.',
    span: 'Anchura relativa de la distribución de tamaño. Distribuciones anchas empaquetan más denso pero favorecen la segregación.',
    d43: 'Diámetro medio ponderado en volumen, D[4,3] (De Brouckere). Sensible a la fracción gruesa (ISO 9276-2).',
    unif: 'Uniformidad de la distribución: desviación absoluta media ponderada en volumen respecto a la mediana, relativa a la mediana. Cuanto menor, más homogéneo el tamaño. Se calcula de la distribución completa.',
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
    ffc: 'Coeficiente de flujo de Jenike, medido en célula de cizalla: cociente entre la tensión de consolidación y la resistencia del polvo no confinado. Clasificación de Jenike: < 1 no fluye, 1–2 muy cohesivo, 2–4 cohesivo, 4–10 flujo fácil, > 10 flujo libre.',
    reposo: 'Ángulo del cono que forma el polvo vertido (Ph. Eur. 2.9.36 / USP <1174>). Cuanto mayor, peor flujo.',
    phie: 'Ángulo efectivo de fricción interna medido en célula de cizalla (Jenike). Describe la fricción entre partículas en flujo estacionario; se usa en el diseño de tolvas.',
    flujoOrif: 'Caudal de polvo a través de un orificio normalizado (Ph. Eur. 2.9.36 / USP <1174>). Relacionado con la uniformidad de llenado de la matriz.',
    tFlujo: 'Tiempo que tarda en fluir una cantidad definida de polvo por un embudo normalizado (Ph. Eur. 2.9.16).',
    py: 'Presión de fluencia media obtenida de la región lineal del gráfico de Heckel. Valores bajos indican deformación plástica fácil; valores altos, comportamiento más rígido o fragmentario. Solo es comparable con el intervalo de presión y la velocidad del ensayo.',
    pyLento: 'Presión de fluencia de Heckel medida a velocidad de punzón lenta (1 mm/s) en simulador de compactación.',
    pyRapido: 'Presión de fluencia de Heckel medida a velocidad de punzón rápida (90 mm/s) en simulador de compactación.',
    srs: 'Sensibilidad a la velocidad de deformación: aumento porcentual de Py al pasar de velocidad lenta a rápida (Roberts y Rowe, 1985). Alta en materiales plásticos y viscoelásticos; indica pérdida de resistencia del comprimido al aumentar la velocidad de la comprimidora.',
    plast130: 'Plasticidad según Stamm y Mathis: porcentaje de la energía de compresión que se emplea en deformación permanente frente a la que se recupera elásticamente, medida a 130 MPa (Dominik et al., 2021).',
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
      const ref = o ? (B.REF[o.ref] ? B.REF[o.ref].cita : o.ref) + '\n' + o.det + (o.nivel === 'material' ? '\nValor del material, no medido en este grado.' : '') : m && (m.fuentes || m.fuente);
      return typeof v === 'number' ? h('td', { class: 'v', title: ref ? 'Referencia: ' + ref : null }, nf(v, Math.abs(v) < 10 ? 3 : Math.abs(v) < 1000 ? 1 : 0)) : h('td', { class: 'nd' }, '—'); };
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
    const sinPSD = { v: null, motivo: 'La distribución de la mezcla es la suma de las distribuciones completas de sus componentes ponderadas por su fracción en volumen; con solo x10, x50 y x90 de cada materia prima no puede calcularse sin suponer una forma de distribución. Se mide.' };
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
      return { min: min > 0 ? min : null, max, motivo: 'Límite = Σ fracción en peso × límite de la monografía de cada materia prima (' + det.map(d => d.n + ': ' + (d.l.min ? nf(d.l.min, 1) + '–' : '≤ ') + nf(d.l.max, 1) + ' %, ' + d.l.f).join('; ') + '). Propiedad aditiva en peso: si cada materia prima cumple su monografía, la mezcla queda dentro de este intervalo. ' + B.REF.hpe2009.cita };
    };
    const limRhoB = () => {
      const pr = S.prensa || {}, g = N.geometria(S.tipo === 'tit' && capaAct === 0 ? S.utillajeNucleo : S.utillaje);
      if (!pos(pr.llenadoMax)) return { motivo: 'Falta la profundidad máxima de llenado de la comprimidora (paso 5).' };
      if (!g.ok) return { motivo: 'Falta el tooling (paso 4).' };
      if (!pos(c.masa)) return { motivo: 'Falta el peso nominal de la capa (paso 2).' };
      return { min: c.masa / (g.A * pr.llenadoMax + g.Vc), motivo: 'Densidad aparente mínima = peso nominal / (área de la punta × profundidad máxima de llenado + volumen de la copa inferior). Con una densidad menor el peso nominal no cabe en la matriz.' };
    };
    const LIM = { reposo: { max: 40, motivo: 'Extremo del carácter «Fair» (flujo sin ayuda) de la escala del ángulo de reposo. ' + B.REF.pheur2936.cita }, tFlujo: { motivo: 'La Ph. Eur. 2.9.16 describe el método sin criterio de aceptación.' }, lod: limAgua('lod'), kf: limAgua('kf'), rhoB: limRhoB(), rhoT: { motivo: SIN_LIM }, ssa: { motivo: SIN_LIM }, ssaLD: { motivo: SIN_LIM }, rhoTap: { motivo: 'Sin límite propio: interviene a través de la razón de Hausner y del índice de Carr.' } };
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
      ['Tiempo de flujo por embudo (s/100 g)', 's', 1, sinRegla, () => c.real.tFlujo, v => { c.real.tFlujo = v; }, 'tFlujo']
    ];
    // Sin predicción: se muestra qué materia prima carece del CMA (el motivo completo queda en la viñeta)
    const celdaPred = (r, dec) => r && r.v != null ? h('td', { class: 'v' }, nf(r.v, dec))
      : r && /^Falta el dato de: /.test(r.motivo || '') ? h('td', { class: 'nd falta', title: 'No disponible. Sin este CMA en la base de datos: ' + r.motivo.replace(/^Falta el dato de: /, '') }, 'n. d.')
      : h('td', { class: 'nd', title: r && r.motivo || null }, '—');
    const usado = (r, real, dec) => pos(real) || real === 0 ? h('td', { class: 'v' }, nf(real, dec), ' ', h('span', { class: 'og medido' }, 'Real'))
      : r && r.v != null ? h('td', { class: 'v' }, nf(r.v, dec), ' ', h('span', { class: 'og calculado' }, 'Predicho')) : h('td', { class: 'nd' }, '—');
    const derivada = (nombre, r, dec, k, lim, psdRow) => h('tr', null, h('td', { class: 'cma-n', title: k ? DEF_CMA[k] : null }, nombre), h('td', { class: 'nd', title: psdRow ? sinPSD.motivo : sinRegla.motivo }, '—'), r && r.v != null ? h('td', { class: 'c-real v-calc' }, typeof r.v === 'string' ? r.v : nf(r.v, dec)) : h('td', { class: 'c-real nd', title: psdRow ? (k === 'unif' ? 'Se calcula de la distribución granulométrica completa.' : 'Se calcula con x10, x50 y x90 reales: (x90 − x10)/x50.') : 'Se calcula con las densidades aparente y compactada reales.' }, '—'), h('td', { class: 'nd', title: psdRow ? 'Sin límite publicado: se compara el valor real con el de lotes de referencia.' : 'Sin límite inferior: cuanto menor, mejor flujo.' }, '—'), lim != null ? h('td', { class: 'v lim', title: 'Extremo del carácter «Fair» (flujo sin ayuda) de la escala de Carr. ' + B.REF.pheur2936.cita }, nf(lim, dec)) : h('td', { class: 'nd' }, '—'));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'CQA de la mezcla'),
      h('table', { class: 'tcqa' },
        h('colgroup', null, h('col', { class: 'k-mat' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' })),
        h('thead', null, h('tr', null, h('th', null, 'CQA'), h('th', { class: 'v', title: 'Calculado a partir de la composición y de los CMA de la base de datos' }, 'Predicho'),
          h('th', { class: 'c-real', title: 'Valor medido en la mezcla. Tiene prioridad sobre el predicho en todos los cálculos.' }, 'Real'),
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
    if (!S.tipo) return [h('h2', null, 'Composición'), h('div', { class: 'aviso' }, 'Falta el tipo de comprimido (paso 1).')];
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
      h('p', { class: 'sub' }, 'Defina la fórmula de cada capa en % p/p. Hasta que la composición sume 100 % no se calcula ninguna propiedad de la mezcla.'),
      pestanasCapas(),
      h('div', { class: 'tarjeta comp' }, h('div', { class: 'comp-bloque' },
        selectorMaterial(m => { c.comps.push({ id: m.id, w: null }); guardar(); render(); }),
        c.comps.length ? h('table', { class: 'tcomp' + (multi ? '' : ' mono') },
          h('colgroup', null, h('col', { class: 'k-mat' }), h('col', { class: 'k-num' }), h('col', { class: 'k-num' }), multi ? h('col', { class: 'k-num' }) : null, h('col', { class: 'k-acc' })),
          h('thead', null, h('tr', null, h('th', null, 'Materia prima'),
            h('th', { class: 'c-w', title: multi ? 'Fracción en peso dentro de la ' + nomParte : 'Fracción en peso' }, multi ? '% p/p ' + nomParte : '% p/p'),
            h('th', { class: 'c-mg', title: 'Peso de cada componente por unidad' }, 'mg/dosis'),
            multi ? h('th', { class: 'c-mg', title: 'Fracción en peso sobre el peso nominal total del comprimido (requiere el peso nominal de todas las partes)' }, '% p/p total') : null,
            h('th', null, ''))),
          h('tbody', null, filas),
          h('tfoot', null, h('tr', null, h('td', null, 'Total'), h('td', { class: 'c-w' }, h('span', { class: 'c-suma' + (okSuma ? ' ok' : ' pend'), title: okSuma ? null : 'La composición debe sumar 100 %' }, nf(suma, 2) + ' %')),
            // El total de mg/dosis es el peso nominal de la capa: se introduce aquí, en su columna.
            h('td', { class: 'c-mg' }, h('input', { class: 'num', inputmode: 'decimal', placeholder: 'Peso nominal', 'aria-label': S.tipo === 'mono' ? 'Peso nominal del comprimido (mg)' : 'Peso nominal de ' + c.nombre.toLowerCase() + ' (mg)', title: S.tipo === 'mono' ? 'Peso nominal del comprimido (mg)' : 'Peso nominal de ' + c.nombre.toLowerCase() + ' (mg)', value: c.masa == null ? '' : String(c.masa).replace('.', ','), onchange: e => { c.masa = lee(e.target.value); guardar(); render(); } })),
            multi ? h('td', { class: 'c-mg' }, masaTot && Number.isFinite(c.masa) ? nf(suma * c.masa / masaTot, 2) + ' %' : '—') : null,
            h('td', null))))
          : h('p', { class: 'vacio-txt', style: 'margin:1rem 0 0' }, 'Sin materias primas en esta capa.'),
        null)),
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
  function marcoVacio(titulo, ejeX, ejeY, motivo) {
    const W = Math.round(anchoGrafico() / zoom), H = 320;
    const svg = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ejeY} frente a ${ejeX}: sin datos"><line x1="64" y1="${H - 48}" x2="${W - 16}" y2="${H - 48}" stroke="#999"/><line x1="64" y1="16" x2="64" y2="${H - 48}" stroke="#999"/><text x="${(W + 64) / 2}" y="${H - 8}" text-anchor="middle" font-size="14" fill="#666">${ejeX}</text><text x="16" y="${(H - 32) / 2}" text-anchor="middle" font-size="14" fill="#666" transform="rotate(-90 16 ${(H - 32) / 2})">${ejeY}</text></svg>`;
    return h('figure', { class: 'fig vacia' }, titulo ? h('figcaption', null, titulo) : null, h('div', { html: svg }), h('p', { class: 'vacio-txt' }, motivo));
  }
  function grafico(series, ejeX, ejeY, extra = {}) {
    series = series.filter(se => se.pts && se.pts.some(p => Number.isFinite(p[0]) && Number.isFinite(p[1])));
    const W = Math.round(anchoGrafico() / zoom), H = 320, m = { l: 64, r: 16, t: 16, b: 48 };
    const todos = series.flatMap(se => se.pts).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (!todos.length) return extra.vacio ? marcoVacio(extra.titulo, ejeX, ejeY, extra.vacio) : null;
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
  function tablaDatos(txt, cols, alCambiar) {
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
    return h('div', { class: 'registro' },
      h('table', { class: 'treg' },
        h('thead', null, h('tr', null, h('th', { class: 'v' }, 'N.º'), cols.map(([n, u, ayuda]) => h('th', { class: 'v', title: ayuda || null }, n + (u ? ' (' + u + ')' : ''))), h('th'))),
        h('tbody', null, filas.map((f, i) => h('tr', null, h('td', { class: 'v' }, String(i + 1)),
          cols.map((col, j) => h('td', { class: 'c-real' }, h('input', { class: 'num', inputmode: 'decimal', 'aria-label': col[0] + ', fila ' + (i + 1), value: f[j] == null ? '' : String(f[j]).replace('.', ','),
            onpaste: pegar(i, j), onchange: e => { f[j] = lee(e.target.value); fijar(); } }))),
          h('td', null, i < filas.length - 1 ? h('button', { class: 'quitar', title: 'Quitar fila', 'aria-label': 'Quitar fila', onclick: () => { filas.splice(i, 1); fijar(); } }, '×') : null))))),
      filas.length > 2 ? h('div', { class: 'fila' }, h('button', { onclick: confirmar('Se borrarán todas las filas.', () => { filas.length = 0; fijar(); }) }, 'Vaciar')) : null);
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
        R0.avisos.length ? h('div', { class: 'aviso' }, R0.avisos.join(' ')) : null,
        tablaR([filaR('Fuerza máxima (punzón superior)', R0.Fmax, 'kN', 2), filaR('Presión máxima', R0.Pmax, 'MPa', 1),
          filaR('Separación mínima entre puntas', R0.hMin, 'mm', 3), filaR('Fracción sólida en matriz a la separación mínima', R0.Dmax || { v: null, motivo: R0.motivoD }, '', 4),
          filaR('Recuperación elástica en matriz', R0.erIn, '%', 2), filaR('Relación de transmisión de fuerza (inferior/superior)', R0.transmision, '', 3),
          filaR('Tiempo de contacto', R0.contacto, 'ms', 2), filaR('Tiempo de consolidación', R0.consolidacion, 'ms', 2),
          filaR('Tiempo de permanencia (dwell)', R0.dwell, 'ms', 2), filaR('Tiempo de descompresión', R0.descompresion, 'ms', 2)]),
        h('div', { class: 'graficos' },
          grafico([{ pts: P.map(p => [p.t, p.F]), tipo: 'linea', nombre: 'Superior' }].concat(P.some(p => p.Fi != null) ? [{ pts: P.filter(p => p.Fi != null).map(p => [p.t, p.Fi]), tipo: 'linea', nombre: 'Inferior' }] : []), 'Tiempo (ms)', 'Fuerza (kN)', { titulo: 'Fuerza de los punzones' }),
          grafico([{ pts: P.map(p => [p.t, p.h]), tipo: 'linea' }], 'Tiempo (ms)', 'Separación entre puntas (mm)', { titulo: 'Separación entre punzones' }),
          grafico([{ pts: sel.map(p => [p.h, p.F]), tipo: 'linea' }], 'Separación entre puntas (mm)', 'Fuerza (kN)', { titulo: 'Fuerza frente a desplazamiento' }),
          carga.length ? grafico([{ pts: carga.map(p => [p.P, Math.log(1 / (1 - p.D))]), nombre: 'Carga' }].concat(hk ? [{ pts: [[hk.Pmin, hk.Pmin / hk.Py + hk.A], [hk.Pmax, hk.Pmax / hk.Py + hk.A]], tipo: 'linea', nombre: 'Ajuste' }] : []), 'Presión (MPa)', 'ln[1/(1 − D)]', { titulo: 'Heckel en matriz' }) : null),
        carga.length ? h('div', { class: 'fila', style: 'margin-top:1rem' }, h('span', null, 'Intervalo lineal de Heckel:'),
          h('input', { class: 'num', placeholder: 'P mín', value: rg.Pmin == null ? '' : String(rg.Pmin).replace('.', ','), onchange: e => { rg.Pmin = lee(e.target.value); guardar(); render(); } }),
          h('input', { class: 'num', placeholder: 'P máx', value: rg.Pmax == null ? '' : String(rg.Pmax).replace('.', ','), onchange: e => { rg.Pmax = lee(e.target.value); guardar(); render(); } }), 'MPa') : null,
        hk ? h('div', { class: 'tarjeta' }, h('b', null, 'Heckel en matriz: '), `Py = ${nf(hk.Py, 1)} ± ${nf(hk.sePy, 1)} MPa; A = ${nf(hk.A, 4)}; R² = ${nf(hk.r2, 4)}; n = ${hk.n}; intervalo ${nf(hk.Pmin, 0)}–${nf(hk.Pmax, 0)} MPa${hk.intervaloDado ? '' : ' (todo el tramo de carga: fije el intervalo lineal)'}. `,
          h('button', { class: 'prim', onclick: () => { c.heckelFuente = 'medido'; c.heckelMed = { Py: hk.Py, A: hk.A, Pmin: hk.Pmin, Pmax: hk.Pmax, tipo: 'in-die', r2: hk.r2, n: hk.n }; guardar(); render(); } }, 'Usar este ajuste de Heckel')) : null,
        R0.erIn && R0.erIn.v != null ? h('div', { class: 'fila' }, h('button', { class: 'prim', onclick: () => { c.erIn = Number(R0.erIn.v.toFixed(3)); guardar(); render(); } }, 'Usar esta recuperación elástica en matriz')) : null,
        h('h3', null, 'Comprimido expulsado'),
        cmp('Espesor total tras la expulsión', 'tOut', 'mm'), cmp('Fuerza de rotura diametral', 'Frot', 'N'), cmp('Fuerza de eyección', 'Fej', 'N', 'Opcional. Fuerza máxima registrada durante la expulsión.'),
        pos(rg.tOut) && pos(rg.Frot) && pos(rg.m) && R0.Pmax.v ? h('div', { class: 'fila' }, h('button', { class: 'prim', onclick: () => {
          const fila = [Number(R0.Pmax.v.toFixed(2)), rg.m, rg.tOut, rg.Frot].concat(pos(rg.Fej) ? [rg.Fej] : []).map(x => String(x).replace('.', ',')).join('\t');
          c.ensayo = (c.ensayo ? String(c.ensayo).replace(/\s+$/, '') + '\n' : '') + fila; guardar(); render(); } }, 'Añadir al ensayo de comprimidos (USP <1062>)')) : null
      ];
    }
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Registro de la comprimidora instrumentada'),
      tablaRegistro(rg),
      cmp('Separación entre puntas con las lecturas a cero', 's0', 'mm', 'Calibración de la comprimidora: separación entre las puntas de los punzones cuando las dos lecturas de posición valen cero. Si el equipo ya exporta la separación real, 0.'),
      cmp('Rigidez axial del tooling', 'k', 'kN/mm', 'Opcional. Medida en la calibración con punzones en contacto; corrige la separación con h = separación + F/k. Sin ella no se corrige la deformación elástica del tooling.'),
      cmp('Umbral de contacto', 'umbral', 'kN', 'Fuerza por encima de la cual hay contacto con el polvo. Sin valor: 0 (la línea base debe estar a cero).'),
      cmp('Peso individual del comprimido', 'm', 'mg'),
      res);
  }
  /* Distribución granulométrica de la mezcla por difracción láser: se pega la tabla de clases del equipo (límite superior de
     la clase y % en volumen) y se calculan x10, x50, x90, D[4,3], D[3,2], span y uniformidad (Nucleo.psd). */
  function tarjetaPSD(c) {
    c.real = c.real || {};
    const d = N.psd(filasTexto(c.real.psd));
    const lg = x => Math.log10(x);
    const figs = d ? [
      grafico([{ pts: d.cum.map(([x, q]) => [lg(x), q]), tipo: 'linea', nombre: 'Acumulada' }], 'log₁₀ tamaño (µm)', '% en volumen acumulado', { titulo: 'Distribución acumulada', refX: [{ v: lg(d.d10), nombre: 'x10' }, { v: lg(d.d50), nombre: 'x50' }, { v: lg(d.d90), nombre: 'x90' }] }),
      grafico([{ pts: filasTexto(c.real.psd).filter(r => pos(r[0]) && r[1] != null).sort((a, b) => a[0] - b[0]).map(r => [lg(r[0]), r[1]]), tipo: 'linea', nombre: '% en volumen de la clase' }], 'log₁₀ tamaño (µm)', '% en volumen de la clase', { titulo: 'Distribución por clases' })
    ] : [marcoVacio('Distribución acumulada', 'log₁₀ tamaño (µm)', '% en volumen acumulado', 'Pegue la tabla de clases del equipo.'), marcoVacio('Distribución por clases', 'log₁₀ tamaño (µm)', '% en volumen de la clase', 'Pegue la tabla de clases del equipo.')];
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Distribución granulométrica de la mezcla'),
      tablaDatos(c.real.psd, [['Tamaño, límite superior de la clase', 'µm', 'Columna de tamaños del informe de difracción láser (Ph. Eur. 2.9.31), en orden creciente.'], ['Volumen de la clase', '%', 'Porcentaje en volumen de cada clase.']], t => { c.real.psd = t; }),
      d && Math.abs(d.sumaQ - 100) > 1 ? h('div', { class: 'aviso' }, `Las clases suman ${nf(d.sumaQ, 1)} %: se normalizan a 100 %.`) : null,
      h('div', { class: 'graficos' }, figs),
      campo('Diámetro del orificio del embudo', c.real.orificio, 'mm', v => { c.real.orificio = v; }, 'Orificio con el que se midió el tiempo de flujo (Ph. Eur. 2.9.16: 10, 15 o 25 mm).'));
  }
  function paso3() {
    if (!S.tipo) return [h('h2', null, 'CQA Mezcla final'), h('div', { class: 'aviso' }, 'Falta el tipo de comprimido (paso 1).')];
    return [h('h2', null, 'CQA Mezcla final'), pestanasCapas(), tarjetaCQAMezcla(S.capas[capaAct]), tarjetaPSD(S.capas[capaAct])];
  }
  /* Datos de compresión de la capa (Heckel, recuperación elástica, adherencia, ensayo de comprimidos): atributos de los comprimidos, paso 6. */
  function bloqueCompresion() {
    const c = S.capas[capaAct];
    const unico = c.comps.length === 1 && Math.abs((c.comps[0].w || 0) - 100) < 1e-6 ? mat(c.comps[0].id) : null;
    const libH = unico && unico.heckel && unico.heckel.length ? unico.heckel : null;
    const fl = N.flujo(c.rhoB, c.rhoTap);
    const g = N.geometria(S.utillaje);
    const rhoT = c.rhoTmedida || N.mezcla(entrada().capas[capaAct].comps).rhoT.v;

    // Ensayo de comprimidos (USP <1062>): P, m, t, F por fila
    let ensayo = null;
    const filasE = tablaNum(c.ensayo).filter(r => r.length >= 4);
    if (filasE.length) {
      if (!g.ok) ensayo = h('div', { class: 'aviso' }, 'Para analizar los comprimidos defina antes el tooling en el paso 4.');
      else if (!rhoT) ensayo = h('div', { class: 'aviso' }, 'Falta la densidad verdadera de la mezcla (calculada o medida).');
      else {
        const res = filasE.map(([P, m, t, F, Fej]) => {
          const W = t - 2 * g.c, V = g.A * W + 2 * g.Vc, D = m / rhoT / V;
          const st = N.tensionDesdeFuerza(F, g, t, W);
          const pej = N.presionEyeccion(Fej, g, W);
          return { P, m, t, F, D, eps: 1 - D, st: st.v, motivo: st.motivo, Fej, pej: pej.v };
        });
        const conEj = res.some(r => r.pej != null);
        const hk = N.ajusteHeckel(res.map(r => r.P), res.map(r => r.D), lee(c.ensayoPmin), lee(c.ensayoPmax));
        const rd = N.ajusteRD(res.filter(r => r.st).map(r => r.eps), res.filter(r => r.st).map(r => r.st));
        ensayo = [
          h('table', null, h('thead', null, h('tr', null, ['P (MPa)', 'm (mg)', 't (mm)', 'F (N)', 'D fuera de matriz', 'ε', 'σt (MPa)'].concat(conEj ? ['F eyección (N)', 'P eyección (MPa)'] : []).map(x => h('th', null, x)))),
            h('tbody', null, res.map(r => h('tr', null, h('td', { class: 'v' }, nf(r.P, 1)), h('td', { class: 'v' }, nf(r.m, 1)), h('td', { class: 'v' }, nf(r.t, 3)), h('td', { class: 'v' }, nf(r.F, 1)),
              h('td', { class: 'v' }, nf(r.D, 4)), h('td', { class: 'v' }, nf(r.eps, 4)), h('td', { class: r.st ? 'v' : '' }, r.st ? nf(r.st, 3) : h('span', { class: 'vacio-txt' }, r.motivo)),
              conEj ? h('td', { class: 'v' }, r.Fej != null ? nf(r.Fej, 1) : '—') : null, conEj ? h('td', { class: 'v' }, r.pej != null ? nf(r.pej, 2) : '—') : null)))),
          (() => { const cs = res.filter(r => r.st); const curvaRD = rd ? Array.from({ length: 41 }, (_, i) => { const e = rd.epsMin + (rd.epsMax - rd.epsMin) * i / 40; return [1 - e, rd.s0 * Math.exp(-rd.b * e)]; }) : null;
            const ref = [{ v: B.CRITERIOS.sigmaMin.v, nombre: '1,7 MPa' }];
            return [h('h3', null, 'Perfiles de compresión (USP <1062>)'),
              h('p', { class: 'sub' }, 'Tabletabilidad: resistencia a la tracción frente a presión. Compresibilidad: fracción sólida frente a presión. Compactabilidad: resistencia a la tracción frente a fracción sólida (Tye, Sun y Amidon, 2005; USP <1062>). La línea discontinua marca 1,7 MPa (Zakowiecki et al., 2025).'),
              h('div', { class: 'graficos' },
                grafico([{ pts: cs.map(r => [r.P, r.st]) }], 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad', refY: ref }),
                grafico([{ pts: res.map(r => [r.P, r.D]) }], 'Presión de compactación (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad' }),
                grafico([{ pts: cs.map(r => [r.D, r.st]), nombre: 'Medido' }].concat(curvaRD ? [{ pts: curvaRD, tipo: 'linea', nombre: 'Ryshkewitch–Duckworth' }] : []), 'Fracción sólida', 'σt (MPa)', { titulo: 'Compactabilidad', refY: ref }),
                grafico([{ pts: res.map(r => [r.P, Math.log(1 / (1 - r.D))]), nombre: 'Medido' }].concat(hk ? [{ pts: [[hk.Pmin, hk.Pmin / hk.Py + hk.A], [hk.Pmax, hk.Pmax / hk.Py + hk.A]], tipo: 'linea', nombre: 'Ajuste' }] : []), 'Presión de compactación (MPa)', 'ln[1/(1 − D)]', { titulo: 'Heckel fuera de matriz' }),
                conEj ? grafico([{ pts: res.filter(r => r.pej != null).map(r => [r.P, r.pej]) }], 'Presión de compactación (MPa)', 'P eyección (MPa)', { titulo: 'Fabricabilidad (eyección)', refY: [{ v: 3, nombre: '3 MPa' }] }) : null)];
          })(),
          h('div', { class: 'fila', style: 'margin-top:1rem' },
            h('span', null, 'Intervalo lineal de Heckel (opcional):'),
            h('input', { class: 'num', placeholder: 'P mín', value: c.ensayoPmin || '', onchange: e => { c.ensayoPmin = e.target.value; guardar(); render(); } }),
            h('input', { class: 'num', placeholder: 'P máx', value: c.ensayoPmax || '', onchange: e => { c.ensayoPmax = e.target.value; guardar(); render(); } }), 'MPa'),
          hk ? h('div', { class: 'tarjeta' }, h('b', null, 'Heckel fuera de matriz: '), `Py = ${nf(hk.Py, 1)} ± ${nf(hk.sePy, 1)} MPa; A = ${nf(hk.A, 4)}; R² = ${nf(hk.r2, 4)}; n = ${hk.n}; intervalo ${nf(hk.Pmin, 0)}–${nf(hk.Pmax, 0)} MPa. `,
            h('button', { class: 'prim', onclick: () => { c.heckelFuente = 'medido'; c.heckelMed = { Py: hk.Py, A: hk.A, Pmin: hk.Pmin, Pmax: hk.Pmax, tipo: 'out-of-die', r2: hk.r2, n: hk.n }; guardar(); render(); } }, 'Usar este ajuste de Heckel')) : h('p', { class: 'vacio-txt' }, 'Heckel: se necesitan al menos 3 comprimidos con D entre 0 y 1 en el intervalo.'),
          rd ? h('div', { class: 'tarjeta' }, h('b', null, 'Ryshkewitch–Duckworth: '), `σ0 = ${nf(rd.s0, 2)} MPa; b = ${nf(rd.b, 2)}; R² = ${nf(rd.r2, 4)}; n = ${rd.n}; ε ${nf(rd.epsMin, 3)}–${nf(rd.epsMax, 3)}. `,
            h('button', { class: 'prim', onclick: () => { c.rd = { s0: rd.s0, b: rd.b, epsMin: rd.epsMin, epsMax: rd.epsMax, r2: rd.r2, n: rd.n }; guardar(); render(); } }, 'Usar este ajuste de compactibilidad')) : h('p', { class: 'vacio-txt' }, 'Ryshkewitch–Duckworth: se necesitan al menos 3 comprimidos con resistencia calculable.')
        ];
      }
    }

    // Heckel en matriz por datos (P, D)
    let ajIn = null;
    const filasP = tablaNum(c.ensayoP).filter(r => r.length >= 2);
    if (filasP.length) {
      const hk = N.ajusteHeckel(filasP.map(r => r[0]), filasP.map(r => r[1]), lee(c.inPmin), lee(c.inPmax));
      ajIn = hk ? h('div', { class: 'tarjeta' }, `Py = ${nf(hk.Py, 1)} ± ${nf(hk.sePy, 1)} MPa; A = ${nf(hk.A, 4)}; R² = ${nf(hk.r2, 4)}; n = ${hk.n}; intervalo ${nf(hk.Pmin, 0)}–${nf(hk.Pmax, 0)} MPa. `,
        h('div', { class: 'graficos' },
          grafico([{ pts: filasP.map(r => [r[0], r[1]]) }], 'Presión (MPa)', 'Fracción sólida en matriz', { titulo: 'Compresibilidad en matriz' }),
          grafico([{ pts: filasP.map(r => [r[0], Math.log(1 / (1 - r[1]))]), nombre: 'Medido' }, { pts: [[hk.Pmin, hk.Pmin / hk.Py + hk.A], [hk.Pmax, hk.Pmax / hk.Py + hk.A]], tipo: 'linea', nombre: 'Ajuste' }], 'Presión (MPa)', 'ln[1/(1 − D)]', { titulo: 'Heckel en matriz' })),
        h('button', { class: 'prim', onclick: () => { c.heckelFuente = 'medido'; c.heckelMed = { Py: hk.Py, A: hk.A, Pmin: hk.Pmin, Pmax: hk.Pmax, tipo: 'in-die', r2: hk.r2, n: hk.n }; guardar(); render(); } }, 'Usar este ajuste de Heckel')) : h('p', { class: 'vacio-txt' }, 'Se necesitan al menos 3 puntos con D entre 0 y 1.');
    }

    const hm = c.heckelMed || {};
    return [
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Compresibilidad (Heckel)'),
        // Mismas tarjetas de opción que en el paso 1 (tamaño, relieve y esfera de selección idénticos)
        h('div', { class: 'opciones' },
          h('button', { class: 'opcion' + (c.heckelFuente === 'biblioteca' ? ' sel' : ''), disabled: !libH, title: libH ? 'Py y A publicados para este material (base de datos de CMA, con su referencia).' : (unico ? 'Sin Py y A completos publicados para este material.' : 'Solo disponible si la capa es un único material al 100 %.'), onclick: () => { c.heckelFuente = 'biblioteca'; guardar(); render(); } }, h('b', null, 'Datos publicados')),
          h('button', { class: 'opcion' + (c.heckelFuente === 'medido' ? ' sel' : ''), title: 'Py y A obtenidos del ensayo de la mezcla, con su intervalo de presión.', onclick: () => { c.heckelFuente = 'medido'; guardar(); render(); } }, h('b', null, 'Datos experimentales'))),
        c.heckelFuente === 'biblioteca' && libH ? [
          h('select', { onchange: e => { c.heckelLib = Number(e.target.value); guardar(); render(); } }, libH.map((e, i) => h('option', { value: i, selected: i === (c.heckelLib || 0) }, `Py = ${nf(e.Py, 1)} MPa, A = ${nf(e.A, 3)} — ${e.fuente}`))),
          h('p', { class: 'sub' }, libH[c.heckelLib || 0].cond, ' ', B.REF[libH[c.heckelLib || 0].ref] ? B.REF[libH[c.heckelLib || 0].ref].cita : (libH[c.heckelLib || 0].refTexto || '')),
          libH[c.heckelLib || 0].nota ? h('p', { class: 'aviso' }, 'Solo para caracterizar y comparar el material: ', libH[c.heckelLib || 0].nota, ' Sin el intervalo del ajuste no se predice la fracción sólida a otra presión.\nLa predicción requiere un Heckel medido con su intervalo.') : null] : null,
        c.heckelFuente === 'medido' ? [
          h('label', { class: 'campo' }, h('span', null, 'Tipo de análisis'), h('select', { onchange: e => { hm.tipo = e.target.value; c.heckelMed = hm; guardar(); render(); } },
            h('option', { value: 'in-die', selected: hm.tipo !== 'out-of-die' }, 'En matriz (bajo carga)'), h('option', { value: 'out-of-die', selected: hm.tipo === 'out-of-die' }, 'Fuera de matriz (comprimidos expulsados)')), h('span')),
          campo('Py', hm.Py, 'MPa', v => { hm.Py = v; c.heckelMed = hm; }), campo('A (ordenada)', hm.A, '—', v => { hm.A = v; c.heckelMed = hm; }),
          campo('Presión mínima del ajuste', hm.Pmin, 'MPa', v => { hm.Pmin = v; c.heckelMed = hm; }), campo('Presión máxima del ajuste', hm.Pmax, 'MPa', v => { hm.Pmax = v; c.heckelMed = hm; }, 'Fuera de este intervalo el simulador no calcula.'),
          h('details', null, h('summary', null, 'Cálculo de Py y A con datos en matriz (P y D)'),
            tablaDatos(c.ensayoP, [['Presión', 'MPa'], ['Fracción sólida en matriz', '']], t => { c.ensayoP = t; }),
            h('div', { class: 'fila' }, 'Intervalo lineal:', h('input', { class: 'num', placeholder: 'P mín', value: c.inPmin || '', onchange: e => { c.inPmin = e.target.value; guardar(); render(); } }), h('input', { class: 'num', placeholder: 'P máx', value: c.inPmax || '', onchange: e => { c.inPmax = e.target.value; guardar(); render(); } }), 'MPa'),
            ajIn)] : null,
        h('h3', null, 'Recuperación elástica en matriz'),
        campo('ER en matriz a la presión de trabajo', c.erIn, '%', v => { c.erIn = v; }, 'ER en matriz = (V a presión mínima tras la descompresión − V a separación mínima de punzones)/V a presión mínima × 100 (Schönfeld et al., 2022, ec. 5).\nSe mide con la comprimidora instrumentada o el simulador de compactación (desplazamiento de punzones).\nDa la expansión del comprimido en matriz y el tiempo de descompresión (paso 5).'),
        h('h3', null, 'Recuperación elástica tras la expulsión'),
        campo('ER medida a la presión de trabajo', c.er, '%', v => { c.er = v; }, 'ER = (h fuera − h dentro)/h dentro × 100. Necesaria solo con Heckel en matriz, para pasar al comprimido expulsado.'),
        h('h3', null, 'Propensión a la adherencia a los punzones'),
        campo('Ángulo de fricción con la pared (acero del punzón)', c.phiW, '°', v => { c.phiW = v; }, 'Ensayo de fricción con la pared sobre una probeta del metal del punzón (reómetro de polvos, celda de cizalla).'),
        campo('Ángulo cinemático de fricción interna', c.phiK, '°', v => { c.phiK = v; }, 'Ensayo de celda de cizalla de la mezcla.'),
        campo('Índice de adherencia (SI)', pos(c.phiW) && pos(c.phiK) ? Number((c.phiW / c.phiK).toFixed(3)) : null, '—', () => {}, 'SI = ángulo de fricción con la pared / ángulo cinemático de fricción interna (Parekh et al., 2026, ec. 5; Patel y Dave, 2021). Calculado: no se introduce.', { readonly: true, tabindex: '-1', class: 'num calc', placeholder: '—' })),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Ensayo de comprimidos (USP <1062>)'),
        h('p', { class: 'sub' }, 'Comprimidos fabricados con el tooling del paso 4 a varias presiones. La fuerza de eyección es opcional y activa el perfil y el riesgo de eyección.'),
        tablaDatos(c.ensayo, [['Presión de compactación', 'MPa'], ['Peso individual', 'mg'], ['Espesor total', 'mm'], ['Fuerza de rotura diametral', 'N'], ['Fuerza de eyección', 'N', 'Opcional. Registrada por la comprimidora o el simulador de compactación.']], t => { c.ensayo = t; }),
        ensayo,
        h('details', null, h('summary', null, 'Ajuste de Ryshkewitch–Duckworth existente'),
          h('p', { class: 'sub' }, 'σ0 y b proceden del ajuste de comprimidos medidos.\nSolo con un ajuste existente y su intervalo de porosidad.'),
          campo('σ0', c.rd && c.rd.s0, 'MPa', v => { c.rd = Object.assign({}, c.rd, { s0: v }); }),
          campo('b', c.rd && c.rd.b, '—', v => { c.rd = Object.assign({}, c.rd, { b: v }); }),
          campo('Porosidad mínima del ajuste', c.rd && c.rd.epsMin, '—', v => { c.rd = Object.assign({}, c.rd, { epsMin: v }); }),
          campo('Porosidad máxima del ajuste', c.rd && c.rd.epsMax, '—', v => { c.rd = Object.assign({}, c.rd, { epsMax: v }); }))),
      tarjetaSRS(c, unico)
    ];
  }

  /* Comprimidos previstos desde la base de datos: curva de compactación publicada de cada componente (Heckel de comprimidos
     expulsados; Choi et al., 2010) o ensayo propio del componente puro; mezcla por fracción de volumen de sólido (Reynolds et al., 2017);
     resistencia con Ryshkewitch–Duckworth del componente (Wu et al., 2005) y regla de Valekar y Buckner (2025) para binarias. */
  function tarjetaPrediccion(c) {
    if (!c.comps || !c.comps.length) return null;
    c.puros = c.puros || {};
    const g = N.geometria(S.utillaje), pred = predDe(c) || [];
    const fuenteCurva = p => p.gur ? 'Ensayo propio' : p.hk ? 'Datos publicados' : null;
    const tablaComp = h('table', { class: 'tcqa' },
      h('thead', null, h('tr', null, h('th', null, 'Componente'), h('th', { class: 'v' }, '% p/p'), h('th', { class: 'txt', title: 'Curva de porosidad del componente puro frente a la presión.' }, 'Compresibilidad'), h('th', { class: 'v', title: 'Presión de fluencia media de Heckel del componente puro.' }, 'Py (MPa)'), h('th', { class: 'v', title: 'Intervalo de presión de la curva: fuera de él no se calcula.' }, 'Intervalo (MPa)'), h('th', { class: 'txt', title: 'Resistencia a la tracción del componente puro frente a la porosidad (Ryshkewitch–Duckworth).' }, 'Resistencia'))),
      h('tbody', null, pred.map(p => {
        const cu = N.curvaComp(p), hk = p.hk, rd = p.rd;
        const refHk = hk ? (B.REF[hk.ref] || {}).cita + '\n' + hk.det : p.gur ? 'Ajuste de Gurnham de su ensayo del componente puro.' : null;
        return h('tr', null, h('td', { class: 'cma-n' }, p.nombre), h('td', { class: 'v' }, nf(p.w, 1)),
          h('td', { class: 'txt', title: refHk }, fuenteCurva(p) || h('span', { class: 'vacio-txt' }, 'Sin curva publicada')),
          h('td', { class: 'v', title: refHk }, hk ? nf(hk.Py, 1) : '—'),
          h('td', { class: 'v' }, cu ? nf(cu.Pmin, 0) + '–' + nf(cu.Pmax, 0) : '—'),
          h('td', { class: 'txt', title: rd ? (rd.ref && B.REF[rd.ref] ? B.REF[rd.ref].cita + '\n' + rd.det : 'Ajuste de su ensayo del componente puro.') : null }, rd ? (rd.origen === 'literatura' ? 'Datos publicados' : 'Ensayo propio') : h('span', { class: 'vacio-txt' }, 'Sin ajuste publicado')));
      })));
    let res = null;
    const iv = N.intervaloComun(pred);
    const motivoCurvas = pred.filter(p => !N.curvaComp(p) || !pos(p.rhoT)).map(p => p.nombre);
    if (motivoCurvas.length) res = h('p', { class: 'vacio-txt' }, 'La compresibilidad de la mezcla no se calcula: sin curva de compactación publicada ni ensayo propio de ' + motivoCurvas.join(', ') + '. Ninguna regla publicada permite omitir un componente.');
    else if (!iv) res = h('p', { class: 'vacio-txt' }, 'Los intervalos de presión de las curvas de los componentes no se solapan: no se calcula fuera de ellos.');
    else {
      const pts = [];
      for (let i = 0; i <= 40; i++) { const P = iv.a + (iv.b - iv.a) * i / 40, e = N.porosidadMezcla(P, pred); if (e.v != null) { const t = N.tsMezclaBinaria(e.v, pred); pts.push({ P, eps: e.v, s: t.v, sm: t.motivo }); } }
      const hkM = pts.length >= 3 ? N.ajusteHeckel(pts.map(q => q.P), pts.map(q => 1 - q.eps)) : null;
      const sP = pts.filter(q => q.s != null);
      const ref0 = N.porosidadMezcla(pts.length ? pts[0].P : iv.a, pred);
      res = [
        tablaR([
          filaR('Fracción sólida del comprimido a ' + nf(iv.a, 0) + ' MPa', pts.length ? { v: 1 - pts[0].eps, origen: 'calculado', eq: ref0.eq, ref: ref0.ref } : { v: null, origen: 'vacio', motivo: 'Sin puntos calculables.' }, '', 4),
          filaR('Fracción sólida del comprimido a ' + nf(iv.b, 0) + ' MPa', pts.length ? { v: 1 - pts[pts.length - 1].eps, origen: 'calculado', eq: ref0.eq, ref: ref0.ref } : { v: null, origen: 'vacio', motivo: 'Sin puntos calculables.' }, '', 4),
          filaR('Py de Heckel de la mezcla (de la curva prevista)', hkM ? { v: hkM.Py, origen: 'calculado', eq: `Ajuste de Heckel sobre la curva prevista, ${nf(hkM.Pmin, 0)}–${nf(hkM.Pmax, 0)} MPa; A = ${nf(hkM.A, 3)}; R² = ${nf(hkM.r2, 4)}`, ref: ['heckel1961'].concat(ref0.ref || []) } : { v: null, origen: 'vacio', motivo: 'Sin curva prevista.' }, 'MPa', 1)
        ]),
        h('div', { class: 'graficos' },
          grafico([{ pts: pts.map(q => [q.P, 1 - q.eps]), tipo: 'linea', nombre: 'Mezcla prevista' }].concat(pred.map(p => { const cu = N.curvaComp(p); return { pts: pts.map(q => [q.P, 1 - cu.eps(q.P)]), tipo: 'linea', nombre: p.nombre }; })), 'Presión de compactación (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad prevista' }),
          grafico([{ pts: sP.map(q => [q.P, q.s]), tipo: 'linea', nombre: 'Mezcla prevista' }], 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad prevista', refY: [{ v: B.CRITERIOS.sigmaMin.v, nombre: '1,7 MPa' }], vacio: (pts.find(q => q.sm) || {}).sm || 'Sin resistencia calculable.' }))];
    }
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0', title: 'Compresibilidad: curvas de los componentes puros combinadas por fracción de volumen de sólido (Reynolds et al., 2017). Resistencia: Ryshkewitch–Duckworth de cada componente y modelo de Valekar y Buckner (2025) para mezclas binarias. Solo dentro del intervalo común de las curvas.' }, 'Comprimidos previstos desde la composición'),
      tablaComp, res,
      h('details', null, h('summary', null, 'Ensayo propio de componentes puros'),
        !g.ok ? h('div', { class: 'aviso' }, 'Defina antes el tooling en el paso 4.') : null,
        c.comps.map(x => {
          const m = mat(x.id), rhoT = rhoTde(m), pu = c.puros[x.id] = c.puros[x.id] || {};
          const a = analizarPuro(pu.ensayo, rhoT, g);
          return [h('h4', null, (m ? m.grado || m.nombre : x.id) + ` (${nf(x.w, 1)} %)`),
            tablaDatos(pu.ensayo, [['Presión de compactación', 'MPa'], ['Peso individual', 'mg'], ['Espesor total', 'mm'], ['Fuerza de rotura diametral', 'N']], t => { pu.ensayo = t; }),
            a ? tablaR([
              filaR('Gurnham: K', a.gur ? { v: a.gur.K, origen: 'calculado', eq: 'ε = −(1/K)·ln(P/P0), ajuste a sus datos', ref: ['reynolds2017', 'corrigan2024'] } : { v: null, origen: 'vacio', motivo: 'Se necesitan 3 comprimidos con porosidad entre 0 y 1.' }, '', 2),
              a.gur ? filaR('Gurnham: P0', { v: a.gur.P0, origen: 'calculado', eq: `R² = ${nf(a.gur.r2, 4)}; ensayado ${nf(a.gur.Pmin, 0)}–${nf(a.gur.Pmax, 0)} MPa` }, 'MPa', 0) : null,
              filaR('Ryshkewitch–Duckworth: σ0', a.rd ? { v: a.rd.s0, origen: 'calculado', eq: `b = ${nf(a.rd.b, 2)}; R² = ${nf(a.rd.r2, 4)}; ε ${nf(a.rd.epsMin, 3)}–${nf(a.rd.epsMax, 3)}`, ref: ['ryshkewitch1953'] } : { v: null, origen: 'vacio', motivo: 'Se necesitan 3 comprimidos con resistencia calculable.' }, 'MPa', 2)]) : null];
        })));
  }

  /* Sensibilidad a la velocidad de deformación (Roberts y Rowe, 1985): SRS = (Py,rápida − Py,lenta)/Py,rápida × 100. */
  function tarjetaSRS(c, unico) {
    const sr = c.srs = c.srs || {};
    const lib = unico && unico.props && Number.isFinite(unico.props.pyLento) && Number.isFinite(unico.props.pyRapido) ? unico : null;
    const r = N.srs(sr.lenta, sr.rapida);
    const filas = [];
    if (lib) { const rl = N.srs(lib.props.pyLento, lib.props.pyRapido); filas.push({ nombre: lib.grado + ' (base de datos)', v: rl.v, txt: nf(rl.v, 1) + ' %' }); }
    if (r.v != null) filas.push({ nombre: 'Medido', v: r.v, txt: nf(r.v, 1) + ' %' });
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Sensibilidad a la velocidad de deformación (SRS)'),
      h('p', { class: 'sub' }, 'Py medido a dos velocidades de punzón (Roberts y Rowe, 1985). Indica cuánto empeora la compresión al acelerar la comprimidora.'),
      campo('Py a velocidad lenta', sr.lenta, 'MPa', v => { sr.lenta = v; }), campo('Velocidad lenta del punzón', sr.vLenta, 'mm/s', v => { sr.vLenta = v; }),
      campo('Py a velocidad rápida', sr.rapida, 'MPa', v => { sr.rapida = v; }), campo('Velocidad rápida del punzón', sr.vRapida, 'mm/s', v => { sr.vRapida = v; }),
      tablaR([filaR('SRS', r, '%', 1)]),
      lib ? h('p', { class: 'sub' }, `Base de datos de materias primas (${lib.grado}): Py lento ${nf(lib.props.pyLento, 1)} MPa, Py rápido ${nf(lib.props.pyRapido, 1)} MPa. Fuente: ${lib.fuentes}.`) : null,
      filas.length ? barras(filas) : null);
  }

  /* Dibujo del tooling a escala (mm): planta de la punta y secciones por el eje menor y por el eje mayor, con punzón superior,
     punzón inferior, matriz y comprimido. La disposición se adapta al ancho disponible (vistas en fila o apiladas) y se redibuja
     mientras se escriben las dimensiones. Sin geometría completa se dibujan los marcos de las vistas con lo que falta. */
  function dibujoUtillaje(g, banda, forma, falta) {
    const TW = Math.round(anchoGrafico(true) / zoom);
    const redonda = g && g.ok ? g.redonda : forma === 'round';
    const vistas = redonda ? ['planta', 'menor'] : ['planta', 'menor', 'mayor'];
    const fila = TW / vistas.length >= 300, cw = fila ? TW / vistas.length : TW, ch = 330;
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
      const [cx, cy] = fila ? [W / 2, ch / 2 + 6] : [W / 2, H / 2];
      s += T(cx, cy, 'Falta: ' + (falta || []).join(', '), { c: '#6b7178' });
      return h('div', { class: 'dibujo', html: s + '</svg>' });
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
      s += L_(cx - (g.L / 2 + 0.8) * esc, cy, cx + (g.L / 2 + 0.8) * esc, cy, { d: '8 3 2 3', c: '#6b7178' }) + L_(cx, cy - (g.W / 2 + 0.8) * esc, cx, cy + (g.W / 2 + 0.8) * esc, { d: '8 3 2 3', c: '#6b7178' });
      const yb = cy + g.W / 2 * esc + 22;
      s += L_(cx - g.L / 2 * esc, yb, cx + g.L / 2 * esc, yb, { m: 1 }) + T(cx, yb + 16, (redonda ? 'Ø ' : '') + f2(g.L) + ' mm');
      if (!redonda) { const xb = cx + g.L / 2 * esc + 22; s += L_(xb, cy - g.W / 2 * esc, xb, cy + g.W / 2 * esc, { m: 1 }) + `<text x="${xb + 14}" y="${cy}" font-size="12" fill="#3b4047" text-anchor="middle" transform="rotate(-90 ${xb + 14} ${cy})">${f2(g.W)} mm</text>`; }
    }
    // secciones: perfil de la copa z(s) desde el borde de la banda
    const bis = g.copa === 'bisel', zA = (e, semi, s) => N.perfilAngular(semi - Math.abs(s), e.w1, e.w2, g.ejes.h1, g.c);
    const cmp = g.compuesta, zCmp = y => { const r = Math.abs(y); return Math.max(0, r <= cmp.rt ? cmp.zc + Math.sqrt(Math.max(0, cmp.R1 * cmp.R1 - r * r)) : cmp.z2 + Math.sqrt(Math.max(0, cmp.R2 * cmp.R2 - (r - cmp.x2) ** 2))); };
    const zMenor = y => cmp ? zCmp(y) : bis ? zA(g.ejes.W, g.W / 2, y) : g.c > 0 ? Math.sqrt(Math.max(0, g.RW * g.RW - y * y)) - (g.RW - g.c) : 0;
    const zMayor = x => { if (!(g.c > 0)) return 0; if (bis) return zA(g.ejes.L, g.L / 2, x); if (g.forma === 'capsule') { const e = Math.max(0, Math.abs(x) - (g.L - g.W) / 2); return Math.sqrt(Math.max(0, g.RW * g.RW - e * e)) - (g.RW - g.c); } return Math.sqrt(Math.max(0, g.RL * g.RL - x * x)) - (g.RL - g.c); };
    const seccion = (k, semi, zf, radio) => {
      const [cx, cy] = pos0(k), n = 80, X = v => cx + v * esc, Y = v => cy - v * esc, top = Tt / 2 + pTip;
      let cara = []; for (let i = 0; i <= n; i++) { const t = -semi + 2 * semi * i / n; cara.push([t, bh / 2 + Math.max(0, zf(t))]); }
      const pts = a => a.map(([x, y]) => X(x).toFixed(1) + ',' + Y(y).toFixed(1)).join(' ');
      let t = '';
      // matriz (paredes) a ambos lados
      t += `<rect x="${X(-semi - dw).toFixed(1)}" y="${Y(top).toFixed(1)}" width="${(dw * esc).toFixed(1)}" height="${(2 * top * esc).toFixed(1)}" fill="url(#rayado)" stroke="#6b7178"/>`;
      t += `<rect x="${X(semi).toFixed(1)}" y="${Y(top).toFixed(1)}" width="${(dw * esc).toFixed(1)}" height="${(2 * top * esc).toFixed(1)}" fill="url(#rayado)" stroke="#6b7178"/>`;
      // punzón superior e inferior (la cara de la punta es la superficie de la copa)
      t += `<polygon points="${pts([[-semi, top], [semi, top]])} ${pts(cara.slice().reverse())}" fill="#c9cdd2" stroke="#3b4047" stroke-width="1.5"/>`;
      t += `<polygon points="${pts([[-semi, -top], [semi, -top]])} ${pts(cara.slice().reverse().map(([x, y]) => [x, -y]))}" fill="#c9cdd2" stroke="#3b4047" stroke-width="1.5"/>`;
      // comprimido
      t += `<polygon points="${pts(cara)} ${pts(cara.slice().reverse().map(([x, y]) => [x, -y]))}" fill="#fff" stroke="#15171a" stroke-width="2"/>`;
      t += L_(X(-semi - dw - 0.4), cy, X(semi + dw + 0.4), cy, { d: '8 3 2 3', c: '#9aa0a7' });
      if (2 * semi * esc >= 110) t += T(X(0), Y(top) + 14, 'Punzón superior', { fs: 10.5, c: '#3b4047' }) + T(X(0), Y(-top) - 6, 'Punzón inferior', { fs: 10.5, c: '#3b4047' });
      // cota de anchura, bajo el punzón inferior
      const yb = Y(-top) + 9; t += L_(X(-semi), yb, X(semi), yb, { m: 1 });
      t += T(X(0), yb + 15, `${f2(2 * semi)} mm`, { fs: 12 });
      // cotas verticales: espesor total y banda (derecha), profundidad de copa (izquierda)
      const xr = X(semi + dw) + 14;
      if (Tt > 0 && bh > 0) {
        t += L_(xr, Y(Tt / 2), xr, Y(-Tt / 2), { m: 1 }) + T(xr + 6, cy - 4, `${f3(Tt)}`, { a: 'start', fs: 11 }) + T(xr + 6, cy + 10, 'espesor', { a: 'start', fs: 10.5, c: '#6b7178' });
        const xr2 = xr + 52; t += L_(xr2, Y(bh / 2), xr2, Y(-bh / 2), { m: 1 }) + T(xr2 + 6, cy - 4, `${f3(bh)}`, { a: 'start', fs: 11 }) + T(xr2 + 6, cy + 10, 'banda', { a: 'start', fs: 10.5, c: '#6b7178' });
      }
      if (g.c > 0) {
        const xl = X(-semi - dw) - 12;
        t += L_(xl, Y(bh / 2), xl, Y(bh / 2 + g.c), {}) + L_(xl - 4, Y(bh / 2), X(-semi), Y(bh / 2), { c: '#9aa0a7', d: '2 2' }) + L_(xl - 4, Y(bh / 2 + g.c), X(0), Y(bh / 2 + g.c), { c: '#9aa0a7', d: '2 2' });
        t += T(xl - 4, Y(bh / 2 + g.c / 2) + 4, `c ${f3(g.c)}`, { a: 'end', fs: 11 });
        t += T(X(0), y0(k) + 38, cmp ? `R central ${f2(cmp.R1)} mm · R borde ${f2(cmp.R2)} mm` : bis ? (radio.a2 != null ? `Ángulos ${nf(radio.a1, 1)}° y ${nf(radio.a2, 1)}°` : `Ángulo ${nf(radio.a1, 1)}°`) : `R copa ${f2(radio)} mm`, { fs: 12, c: '#15171a' });
      } else t += T(X(0), y0(k) + 38, 'Cara plana', { fs: 12, c: '#15171a' });
      return t;
    };
    s += seccion('menor', g.W / 2, zMenor, bis ? g.ejes.W : g.RW);
    if (!redonda) s += seccion('mayor', g.L / 2, zMayor, bis ? g.ejes.L : g.forma === 'capsule' ? g.RW : g.RL);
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
  function editorUtillaje(u, titulo) {
    const g = N.geometria(u), banda = bandaDe(u);
    const dib = h('div', null, dibujoUtillaje(g, banda, u.forma, g.ok ? null : g.falta));
    const redibujar = () => { const g2 = N.geometria(u); dib.replaceChildren(dibujoUtillaje(g2, banda, u.forma, g2.ok ? null : g2.falta)); };
    const campoU = (etq, k, ayuda, ud) => campo(etq, u[k], ud || 'mm', v => { u[k] = v; }, ayuda, { oninput: e => { u[k] = lee(e.target.value); redibujar(); } });
    const sel = h('select', { onchange: e => { u.forma = e.target.value || undefined; guardar(); render(); } },
      h('option', { value: '' }, ''),
      [['round', 'Redondo'], ['capsule', 'Cápsula'], ['oblong', 'Oblongo'], ['modcap', 'Cápsula modificada'], ['ellipse', 'Elíptico']].map(([v, t]) => h('option', { value: v, selected: u.forma === v }, t)));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, titulo),
      h('label', { class: 'campo' }, h('span', null, 'Forma de la punta'), sel, h('span')),
      campoU(u.forma === 'round' ? 'Diámetro' : 'Anchura', 'D', u.forma === 'round' ? null : 'Eje menor del contorno.'),
      u.forma && u.forma !== 'round' ? campoU('Longitud', 'L', 'Eje mayor del contorno.') : null,
      h('label', { class: 'campo' }, h('span', null, 'Tipo de copa'), h('select', { onchange: e => { u.copa = e.target.value; guardar(); render(); } },
        [['concava', 'Cóncava de un radio'], ...(u.forma === 'round' || !u.forma ? [['compuesta', 'Cóncava de dos radios']] : []), ['bisel', 'Angular, uno o dos ángulos']].map(([v, t]) => h('option', { value: v, selected: (u.copa || 'concava') === v }, t))), h('span')),
      u.copa === 'bisel'
        ? (() => { const dos = u.forma && u.forma !== 'round' && u.forma !== 'capsule';
          return [campoU('Profundidad de copa', 'c', 'Profundidad total, del borde de la banda al centro de la cara.'),
            campoU(dos ? 'Ángulo exterior, eje menor' : 'Ángulo exterior', 'aW', 'Ángulo del tramo que parte del borde, medido desde el plano de la cara, según el plano del tooling.', '°'),
            dos ? campoU('Ángulo exterior, eje mayor', 'aL', 'Ángulo del tramo que parte del borde en los extremos, medido desde el plano de la cara.', '°') : null,
            campoU('Profundidad del cambio de ángulo', 'h1', 'Profundidad a la que termina el tramo exterior. Vacío si la copa tiene un solo ángulo.'),
            campoU(dos ? 'Ángulo interior, eje menor' : 'Ángulo interior', 'bW', 'Ángulo del segundo tramo, medido desde el plano de la cara. Vacío si la copa tiene un solo ángulo.', '°'),
            dos ? campoU('Ángulo interior, eje mayor', 'bL', 'Ángulo del segundo tramo en los extremos. Vacío si la copa tiene un solo ángulo.', '°') : null]; })()
        : u.copa === 'compuesta' ? [campoU('Profundidad de copa', 'c', 'Profundidad total, del borde de la banda al fondo de la copa.'), campoU('Radio central', 'R1', 'Radio del arco central de la copa, según el plano del tooling.'), campoU('Radio de borde', 'R2', 'Radio del arco que une el arco central con el borde de la punta, según el plano del tooling.')]
        : campoU('Profundidad de copa', 'c', '0 para caras planas.'),
      u.forma === 'modcap' || u.forma === 'oblong' ? [campoU('Radio lateral', 'rSide', 'Radio de los lados, centrado sobre el eje menor.'), campoU('Radio de extremo', 'rEnd', 'Radio de los extremos, centrado sobre el eje mayor.')] : null,
      g.ok ? (g.avisos || []).map(a => h('div', { class: 'aviso' }, a)) : null,
      dib,
      g.ok ? tablaR([
        filaR('Área de la cara', { v: g.A, origen: 'calculado', eq: 'geometría exacta del contorno' }, 'mm²'),
        filaR('Perímetro', { v: g.per, origen: 'calculado', eq: 'geometría exacta del contorno' }, 'mm'),
        filaR('Volumen de una copa', { v: g.Vc, origen: 'calculado', eq: g.copa === 'compuesta' ? 'copa de dos radios: volumen de revolución, integración numérica' : g.copa === 'bisel' ? 'copa angular: integración numérica del perfil' : g.forma === 'round' ? 'casquete esférico: π·c·(3a² + c²)/6' : g.forma === 'capsule' ? 'casquetes esféricos + segmento circular × tramo recto' : 'copa de doble radio: arco de círculo en cada dirección, integrado' }, 'mm³', 2),
        g.c > 0 && g.copa === 'bisel' ? filaR(g.redonda ? 'Anchura del tramo exterior' : 'Anchura del tramo exterior, eje menor', { v: g.ejes.W.w1, origen: 'calculado', eq: 'w1 = h1 / tan(α1)' }, 'mm', 3) : null,
        g.c > 0 && g.copa === 'bisel' && g.ejes.W.a2 != null ? filaR(g.redonda ? 'Anchura del tramo interior' : 'Anchura del tramo interior, eje menor', { v: g.ejes.W.w2, origen: 'calculado', eq: 'w2 = (c − h1) / tan(α2)' }, 'mm', 3) : null,
        g.c > 0 && g.copa === 'bisel' && !g.redonda ? filaR('Anchura del tramo exterior, eje mayor', { v: g.ejes.L.w1, origen: 'calculado', eq: 'w1 = h1 / tan(α1)' }, 'mm', 3) : null,
        g.c > 0 && g.copa === 'bisel' && !g.redonda && g.ejes.L.a2 != null ? filaR('Anchura del tramo interior, eje mayor', { v: g.ejes.L.w2, origen: 'calculado', eq: 'w2 = (c − h1) / tan(α2)' }, 'mm', 3) : null,
        g.copa === 'compuesta' ? filaR('Radio de transición entre arcos', { v: g.compuesta.rt, origen: 'calculado', eq: 'punto de tangencia entre el arco central y el de borde' }, 'mm', 3) : null,
        g.c > 0 && g.copa === 'concava' ? filaR(g.redonda ? 'Radio de la copa' : 'Radio de copa, eje menor', { v: g.RW, origen: 'calculado', eq: 'R = (b² + c²)/(2c), b = semieje menor' }, 'mm') : null,
        g.c > 0 && g.copa === 'concava' && !g.redonda ? filaR('Radio de copa, eje mayor', { v: g.RL, origen: 'calculado', eq: g.forma === 'capsule' ? 'cápsula: extremos esféricos del mismo radio y tramo central recto' : 'R = (a² + c²)/(2c), a = semieje mayor' }, 'mm') : null])
        : null);
  }
  function paso4() {
    if (!S.tipo) return [h('h2', null, 'Tooling'), h('div', { class: 'aviso' }, 'Falta el tipo de comprimido (paso 1).')];
    return [h('h2', null, 'Tooling'), h('p', { class: 'sub' }, 'Dimensiones nominales de la punta del punzón, tal como figuran en el plano del tooling.'),
      editorUtillaje(S.utillaje, S.tipo === 'tit' ? 'Tooling del comprimido final' : 'Punzón'),
      S.tipo === 'tit' ? editorUtillaje(S.utillajeNucleo, 'Tooling del núcleo') : null];
  }

  function paso5() {
    if (!S.tipo || !S.modo) return [h('h2', null, 'Proceso y Equipo'), h('div', { class: 'aviso' }, 'Complete antes el paso 1.')];
    const p = S.prensa = S.prensa || {};
    return [h('h2', null, 'Proceso y Equipo'),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Compresión'),
        S.modo === 'fuerza' ? [
          campo(S.tipo === 'tit' ? 'Fuerza de compresión final' : S.capas.length > 1 ? 'Fuerza de compresión final (todas las capas)' : 'Fuerza de compresión', S.F, 'kN', v => { S.F = v; }),
          S.tipo === 'tit' ? campo('Fuerza de compresión del núcleo', S.Fnucleo, 'kN', v => { S.Fnucleo = v; }) : null]
          : S.modo === 'posicion' ? (S.tipo === 'tit' ? h('div', { class: 'aviso' }, 'En Tablet in tablet la compresión final no tiene modelo publicado del reparto de presión entre núcleo y cubierta: use la fuerza de compresión definida para el núcleo.')
            : campo('Separación entre puntas en compresión principal', S.hIn, 'mm', v => { S.hIn = v; }, 'Distancia entre los bordes de las puntas de los punzones superior e inferior en el punto de máxima penetración, según el ajuste de espesor de la comprimidora. Es la altura de banda en matriz.'))
          : S.capas.map(c => campo('Fracción sólida objetivo — ' + c.nombre, c.SF, '—', v => { c.SF = v; }, 'Entre 0 y 1. Se interpreta en el mismo sentido que el Heckel elegido (en matriz o fuera de matriz).')),
        S.tipo === 'tit' ? campo('Altura de banda del comprimido final', S.bandaTotal, 'mm', v => { S.bandaTotal = v; }, 'Dato de diseño para el balance de volumen de la cubierta.') : null),
      tarjetaPrensa(p),
      S.capas.length > 1 ? pestanasCapas() : null,
      (() => { const c = S.capas[capaAct], g = N.geometria(S.tipo === 'tit' && capaAct === 0 ? S.utillajeNucleo : S.utillaje);
        let rhoT = c.rhoTmedida; try { rhoT = rhoT || N.mezcla(entrada().capas[capaAct].comps).rhoT.v; } catch (e) { /* composición incompleta */ }
        return tarjetaRegistro(c, g, rhoT); })()];
  }

  /* Prensa rotativa y tiempos de compresión: ecuaciones de Muñoz-Ruiz et al. (1992). Hd y Ht se calculan con la formulación. */
  const PRENSAS_PUB = {
    manesty: { nombre: 'Manesty Betapress', pcd: 228.6, rodSup: 177.8, rodInf: 177.8, estaciones: 16 },
    korsch: { nombre: 'Korsch Pharmapress', pcd: 100, rodSup: 120, rodInf: 140, estaciones: 6 }
  };
  function alturasPrensa(p) {
    // Devuelve {Hd, Ht, oHd, oHt} con su origen; solo calcula lo que la formulación permite.
    const out = { Hd: null, Ht: null, eqHd: '', eqHt: '' };
    let R0 = { capas: [] }; try { R0 = N.comprimido(entrada()); } catch (e) { /* sin datos suficientes */ }
    const cap = S.tipo === 'tit' ? R0.tit && R0.tit.nucleo : (S.tipo === 'mono' ? R0.capas[0] : null);
    const c0 = S.capas[0], g = N.geometria(S.tipo === 'tit' ? S.utillajeNucleo : S.utillaje);
    if (cap && c0 && g.ok) {
      if (pos(c0.masa) && pos(c0.rhoB)) { const v = (c0.masa / c0.rhoB - g.Vc) / g.A; if (v > 0) { out.Hd = v; out.eqHd = 'Hd = (m/ρ aparente − V copa)/A: polvo a densidad aparente medida, copa inferior llena'; } }
      if (cap.bandaIn && cap.bandaIn.v) { out.Ht = cap.bandaIn.v; out.eqHt = 'Ht = altura de banda en matriz a la presión de trabajo'; }
      else if (cap.bandaOut && cap.bandaOut.v) { out.Ht = cap.bandaOut.v; out.eqHt = 'Ht = altura de banda del comprimido expulsado, como en Muñoz-Ruiz et al. (1992); la recuperación elástica introduce error'; }
      if (!out.Hd) out.motivoHd = !pos(c0.rhoB) ? 'Falta la densidad aparente medida de la mezcla (paso 3).' : 'Falta el peso nominal de la capa (paso 2).';
      if (!out.Ht) out.motivoHt = (cap.bandaIn && cap.bandaIn.motivo) || 'Falta la altura del comprimido (paso 6).';
    } else if (S.tipo === 'bi' || S.tipo === 'tri') {
      out.motivoHd = out.motivoHt = 'En la compresión final de un multicapa la columna de polvo incluye capas ya precomprimidas: se aplican los ajustes de la comprimidora.';
    }
    if (pos(p.HdAjuste)) { out.Hd = p.HdAjuste; out.eqHd = 'ajuste de dosificación de la comprimidora'; }
    if (pos(p.HtAjuste)) { out.Ht = p.HtAjuste; out.eqHt = 'ajuste de espesor de la comprimidora'; }
    return out;
  }
  function tiemposDe(p) {
    const al = alturasPrensa(p);
    // Recuperación elástica en matriz medida de la mezcla que se comprime (monocapa o núcleo); su valor da la descompresión.
    const gT = N.geometria(S.tipo === 'tit' ? S.utillajeNucleo : S.utillaje), cT = S.tipo === 'mono' || S.tipo === 'tit' ? S.capas[0] : null;
    return { al, k: N.tiempos({ pcd: p.pcd, rpm: p.rpm, estaciones: p.estaciones, salidas: p.salidas, rodSup: p.rodSup, rodInf: p.rodInf, r2: p.r2, plano: p.plano, Hd: al.Hd, Ht: al.Ht, arcoAlim: p.arcoAlim, arcoEyec: p.arcoEyec, arcoPreMain: p.arcoPreMain,
      erIn: cT ? cT.erIn : null, areaPunta: gT.ok ? gT.A : null, vCopa: gT.ok ? gT.Vc : null }) };
  }
  function tarjetaPrensa(p) {
    const { al, k } = tiemposDe(p);
    const ref = B.REF.munozruiz1992.cita;
    const graf = k.perfil ? grafico([{ pts: k.perfil.map(q => [q.t, q.zU]), tipo: 'linea', nombre: 'Penetración restante del punzón superior' }, { pts: k.perfil.map(q => [q.t, q.zL]), tipo: 'linea', nombre: 'Penetración restante del punzón inferior' }, { pts: k.perfil.map(q => [q.t, q.sep]), tipo: 'linea', nombre: 'Separación entre puntas' }],
      'Tiempo respecto al eje del rodillo (ms)', 'mm', { titulo: 'Desplazamiento de los punzones bajo el rodillo principal (ec. 4)', refX: [{ v: -k.marcas.tc, nombre: 'contacto' }, { v: -k.marcas.tPl, nombre: 'inicio del plano' }, { v: k.marcas.tPl, nombre: 'fin del plano' }].concat(k.marcas.tD ? [{ v: k.marcas.tD, nombre: 'despegue' }] : []),
        pie: 'Rippie y Danielson (1981), según Muñoz-Ruiz et al. (1992). Supone rodillos y cabezas rígidos y polvo que se deforma de forma plástica.' }) : null;
    const pre = (clave) => { const m = PRENSAS_PUB[clave]; Object.assign(p, { pcd: m.pcd, rodSup: m.rodSup, rodInf: m.rodInf, estaciones: m.estaciones }); guardar(); render(); };
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Comprimidora rotativa y tiempos de compresión'),
      h('p', { class: 'sub' }, 'Ecuaciones de Muñoz-Ruiz et al. (1992). Solo se piden datos de la máquina y del punzón; las alturas de llenado y del comprimido salen de la formulación.'),
      h('div', { class: 'fila' }, 'Máquinas de la publicación:', Object.keys(PRENSAS_PUB).map(c => h('button', { onclick: () => pre(c) }, PRENSAS_PUB[c].nombre)),
        h('button', { onclick: () => { p.r2 = 7.9375; p.plano = 12.7; guardar(); render(); } }, 'Punzón US de la publicación (r2 = 7,9375 mm; plano 12,7 mm)')),
      h('h4', null, 'Torreta'),
      campo('Número de estaciones', p.estaciones, '', v => { p.estaciones = v; }), campo('Velocidad de la torreta (ω)', p.rpm, 'rpm', v => { p.rpm = v; }),
      campo('Diámetro entre centros de punzones opuestos (Dmt)', p.pcd, 'mm', v => { p.pcd = v; }),
      campo('Salidas por vuelta', p.salidas, '', v => { p.salidas = v; }, '1 en comprimidoras de una salida; 2 en las de doble salida.'),
      campo('Profundidad máxima de llenado de la matriz', p.llenadoMax, 'mm', v => { p.llenadoMax = v; }, 'Dato de la comprimidora y de su leva de dosificación. Fija la densidad aparente mínima de la mezcla con la que se alcanza el peso nominal.'),
      h('h4', null, 'Rodillos de compresión principal'),
      campo('Diámetro del rodillo superior', p.rodSup, 'mm', v => { p.rodSup = v; }), campo('Diámetro del rodillo inferior', p.rodInf, 'mm', v => { p.rodInf = v; }),
      h('h4', null, 'Cabeza del punzón'),
      campo('Longitud del plano de la cabeza (lhp = 2·x2)', p.plano, 'mm', v => { p.plano = v; }),
      campo('Radio de curvatura de la cabeza (r2)', p.r2, 'mm', v => { p.r2 = v; }),
      h('h4', null, 'Alturas en la compresión principal'),
      tablaR([filaR('Altura de llenado (Hd)', al.Hd ? { v: al.Hd, origen: al.eqHd.startsWith('ajuste') ? 'usuario' : 'calculado', eq: al.eqHd } : { v: null, origen: 'vacio', motivo: al.motivoHd || 'Faltan datos.' }, 'mm', 3),
        filaR('Altura del comprimido (Ht)', al.Ht ? { v: al.Ht, origen: al.eqHt.startsWith('ajuste') ? 'usuario' : 'calculado', eq: al.eqHt } : { v: null, origen: 'vacio', motivo: al.motivoHt || 'Faltan datos.' }, 'mm', 3)]),
      h('details', null, h('summary', null, 'Usar los ajustes de la comprimidora en lugar del cálculo'),
        campo('Profundidad de llenado ajustada', p.HdAjuste, 'mm', v => { p.HdAjuste = v; }), campo('Espesor ajustado en compresión principal', p.HtAjuste, 'mm', v => { p.HtAjuste = v; })),
      h('h4', null, 'Resultados'),
      tablaR([filaR('Velocidad lineal de los punzones', k.v, 'mm/s', 0), filaR('Producción', k.produccion, 'comprimidos/h', 0), filaR('Tiempo de una vuelta', k.vuelta, 'ms', 0),
        filaR('Tiempo de permanencia (dwell)', k.dwell, 'ms', 2),
        filaR('Tiempo de consolidación (ec. 9 / 19)', k.consolidacion, 'ms', 2),
        filaR('Del eje del rodillo al inicio del plano', k.tPlano, 'ms', 2),
        filaR('Del primer contacto a la fuerza máxima', k.aproximacion, 'ms', 2),
        filaR('Expansión axial en matriz (Δh)', k.expansion, 'mm', 4),
        filaR('Tiempo de descompresión (del fin del plano al despegue)', k.descompresion, 'ms', 2),
        filaR('Tiempo de contacto total (del primer contacto al despegue)', k.contacto, 'ms', 2),
        filaR(k.A.v === 1 ? 'Penetración de cada punzón (H)' : 'Penetración del punzón superior (H1)', k.H1, 'mm', 3), k.A.v !== 1 ? filaR('Penetración del punzón inferior (H2)', k.H2, 'mm', 3) : null]),
      h('p', { class: 'sub' }, 'La ec. 9 mide el tiempo desde que el punzón queda alineado con el eje del rodillo; incluye medio plano de la cabeza. La fila siguiente separa esa parte para dar el tiempo desde el primer contacto hasta la fuerza máxima. La descompresión aplica la misma ecuación a la retirada del punzón, igual a la expansión del comprimido en matriz que da la recuperación elástica en matriz medida (paso 6).'),
      graf,
      h('details', null, h('summary', null, 'Otros tiempos (del plano de la comprimidora)'),
        campo('Arco de la zona de llenado', p.arcoAlim, 'mm', v => { p.arcoAlim = v; }), campo('Arco de la leva de eyección', p.arcoEyec, 'mm', v => { p.arcoEyec = v; }),
        campo('Arco entre precompresión y compresión principal', p.arcoPreMain, 'mm', v => { p.arcoPreMain = v; }),
        tablaR([filaR('Tiempo de llenado', k.tLlenado, 'ms', 1), filaR('Tiempo de eyección', k.tEyeccion, 'ms', 1), filaR('Tiempo entre precompresión y compresión principal', k.tPreMain, 'ms', 1)])),
      h('p', { class: 'sub' }, 'Fuente: ' + ref));
  }

  function paso6() {
    if (!S.tipo || !S.modo) return [h('h2', null, 'Resultados'), h('div', { class: 'aviso' }, 'Complete antes los pasos 1 a 5.')];
    const R = N.comprimido(entrada());
    const out = [h('h2', null, 'Resultados'), h('p', { class: 'sub' }, 'Cada valor muestra su origen. Los vacíos indican qué dato falta.')];
    for (const s of R.supuestos) out.push(h('div', { class: 'info' }, 'Supuesto: ' + s));
    for (const a of R.avisos) out.push(h('div', { class: 'aviso' }, a));
    if (S.tipo === 'tit') {
      const t = R.tit || {};
      const n = t.nucleo || {};
      out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Núcleo'), tablaR([filaR('Presión', n.P, 'MPa', 1), filaR('Fracción sólida en matriz', n.SFin, '', 4), filaR('Fracción sólida fuera de matriz', n.SFout, '', 4), filaR('Altura de banda fuera de matriz', n.bandaOut, 'mm', 3), filaR('Espesor del núcleo', t.espesorNucleo, 'mm', 3), filaR('Volumen del núcleo', t.vNucleo, 'mm³', 1), filaR('Resistencia a la tracción', n.sigma, 'MPa', 2)])));
      S.capas.forEach(c => { const t = tarjetaPrediccion(c); if (t) { t.querySelector('h3').textContent += ' — ' + c.nombre; out.push(t); } });
      out.push(graficosUSP(R));
      out.push(cqaGraficos(R));
      out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Cubierta y comprimido final'), tablaR([filaR('Volumen total', t.vTotal, 'mm³', 1), filaR('Volumen de la cubierta', t.vCubierta, 'mm³', 1), filaR('Peso nominal de la cubierta para la fracción sólida objetivo', t.masaCubierta, 'mg', 1), filaR('Resistencia del comprimido', R.rotura)])));
      out.push(tarjetaUnidades(R));
      out.push(h('h2', null, 'Datos experimentales de compresión'), S.capas.length > 1 ? pestanasCapas() : null, ...bloqueCompresion());
      return out;
    }
    R.capas.forEach(c => {
      out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, S.tipo === 'mono' ? 'Mezcla y compactación' : c.nombre), tablaR([
        filaR('Densidad verdadera', c.rhoT, 'g/cm³', 3), filaR('Fuerza', c.F, 'kN', 2), filaR('Presión de compactación', c.P, 'MPa', 1),
        filaR('Fracción sólida en matriz', c.SFin, '', 4), filaR('Altura de banda en matriz', c.bandaIn, 'mm', 3),
        filaR('Fracción sólida fuera de matriz', c.SFout, '', 4), filaR('Altura de banda fuera de matriz', c.bandaOut, 'mm', 3),
        filaR('Resistencia a la tracción', c.sigma, 'MPa', 2),
        filaR('Índice de Carr', c.flujo.ci, '%', 1), c.flujo.clase ? filaR('Clase de flujo', c.flujo.clase) : null])));
    });
    S.capas.forEach((c, i) => { const t = tarjetaPrediccion(c); if (t) { if (S.capas.length > 1) t.querySelector('h3').textContent += ' — ' + c.nombre; out.push(t); } });
    out.push(graficosUSP(R));
    out.push(cqaGraficos(R));
    if (S.tipo === 'mono') out.push(tarjetaRealComp(R));
    const crit = B.CRITERIOS.sigmaMin;
    const sig = R.capas.length === 1 ? R.capas[0].sigma.v : null;
    out.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Comprimido'), tablaR([
      filaR('Peso nominal total', R.masa, 'mg', 1), filaR('Altura de banda total fuera de matriz', R.bandaOut, 'mm', 3), filaR('Espesor total', R.espesor, 'mm', 3),
      filaR('Fuerza de rotura diametral prevista', R.rotura, 'N', 0)]),
      sig != null ? h('div', { class: sig >= crit.v ? 'info' : 'aviso' }, `Resistencia a la tracción ${nf(sig, 2)} MPa frente al criterio de ${nf(crit.v, 1)} MPa: ${crit.texto} (${B.REF[crit.ref].cita})`) : null));
    out.push(tarjetaUnidades(R));
    out.push(h('h2', null, 'Datos experimentales de compresión'), S.capas.length > 1 ? pestanasCapas() : null, ...bloqueCompresion());
    return out;
  }

  /* Comprimido previsto y real (monocapa): la fuerza, el peso medio y el espesor reales mandan sobre los previstos en todos los
     cálculos (fracción sólida, resistencia, fuerza de rotura). El peso y el espesor reales salen de las unidades medidas si las hay. */
  function tarjetaRealComp(R) {
    const r = S.realComp = S.realComp || {}, rc = realComp();
    const e0 = entrada(); e0.real = {};
    let P0 = null; try { P0 = N.comprimido(e0); } catch (e) { /* sin datos */ }
    const c0 = P0 && P0.capas[0] || {}, c1 = R.capas[0] || {};
    const desdeU = (S.unidades && filasTexto(S.unidades.txt).length) ? 'Media de las unidades medidas (tarjeta CQA de los comprimidos fabricados).' : null;
    const fila = (n, pred, dec, real, k, auto) => h('tr', null, h('td', { class: 'cma-n' }, n),
      pred && pred.v != null ? h('td', { class: 'v', title: pred.eq || null }, nf(pred.v, dec)) : h('td', { class: 'nd', title: pred && pred.motivo || null }, '—'),
      k && !(auto && rc[k] != null && !pos(r[k])) ? h('td', { class: 'c-real' }, h('input', { class: 'num', inputmode: 'decimal', 'aria-label': n + ' real', value: r[k] == null ? '' : String(r[k]).replace('.', ','), onchange: e => { r[k] = lee(e.target.value); guardar(); render(); } }))
        : real != null ? h('td', { class: 'c-real v-calc', title: desdeU }, nf(real, dec)) : h('td', { class: 'c-real nd' }, '—'));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'CQA del comprimido: predicho y real'),
      h('table', { class: 'tcqa' },
        h('thead', null, h('tr', null, h('th', null, 'CQA'), h('th', { class: 'v' }, 'Predicho'), h('th', { class: 'c-real', title: 'Valor medido. Tiene prioridad sobre el predicho en todos los cálculos.' }, 'Real'))),
        h('tbody', null,
          fila('Fuerza de compresión (kN)', S.modo === 'posicion' ? (R.Fprev || c0.F) : c0.F, 2, rc.F, 'F'),
          fila('Presión de compactación (MPa)', c0.P, 1, c1.P && c1.F && c1.F.origen === 'medido' ? c1.P.v : null),
          fila('Peso medio (mg)', P0 && P0.masa, 1, rc.peso, 'peso', true),
          fila('Espesor (mm)', P0 && P0.espesor, 3, rc.espesor, 'espesor', true),
          fila('Fracción sólida', c0.SFout, 4, rc.espesor != null || rc.peso != null || rc.F != null ? c1.SFout && c1.SFout.v : null),
          fila('Resistencia a la tracción (MPa)', c0.sigma, 2, rc.espesor != null || rc.peso != null || rc.F != null ? c1.sigma && c1.sigma.v : null),
          fila('Fuerza de rotura diametral (N)', P0 && P0.rotura, 0, rc.espesor != null || rc.peso != null || rc.F != null ? R.rotura && R.rotura.v : null))));
  }
  /* CQA de los comprimidos fabricados: valores individuales medidos frente a los criterios de la Ph. Eur. y a lo previsto. */
  function tarjetaUnidades(R) {
    const U = S.unidades = S.unidades || {};
    const filas = filasTexto(U.txt).filter(r => r.some(v => v != null));
    const pesos = filas.map(r => r[0]).filter(pos), esp = filas.map(r => r[1]).filter(pos), fr = filas.map(r => r[2]).filter(pos);
    const media = a => a.reduce((x, y) => x + y, 0) / a.length;
    const nom = R && R.masa && R.masa.v, eP = R && R.espesor && R.espesor.v, fP = R && R.rotura && R.rotura.v;
    const figs = [];
    let veredicto = null;
    if (pesos.length) {
      const m = media(pesos), pct = m <= 80 ? 10 : m < 250 ? 7.5 : 5;
      const fuera = pesos.filter(w => Math.abs(w - m) > m * pct / 100).length, fuera2 = pesos.filter(w => Math.abs(w - m) > m * 2 * pct / 100).length;
      const cumple = pesos.length >= 20 && fuera <= 2 && fuera2 === 0;
      veredicto = pesos.length < 20 ? `Uniformidad de peso: ${pesos.length} unidades; el ensayo de la Ph. Eur. 2.9.5 exige 20.` : `Uniformidad de peso (Ph. Eur. 2.9.5, límite ±${nf(pct, 1)} %): ${fuera} unidades fuera del límite y ${fuera2} fuera del doble. ${cumple ? 'Cumple.' : 'No cumple.'}`;
      figs.push(grafico([{ pts: pesos.map((w, i) => [i + 1, w]), nombre: 'Peso individual' }], 'Unidad', 'Peso individual (mg)', { titulo: 'Peso individual', refY: [{ v: m, nombre: 'peso medio' }, { v: m * (1 + pct / 100), nombre: '+' + nf(pct, 1) + ' %' }, { v: m * (1 - pct / 100), nombre: '−' + nf(pct, 1) + ' %' }].concat(pos(nom) ? [{ v: nom, nombre: 'peso nominal' }] : []) }));
    }
    if (esp.length) figs.push(grafico([{ pts: esp.map((t, i) => [i + 1, t]), nombre: 'Espesor medido' }], 'Unidad', 'Espesor (mm)', { titulo: 'Espesor', refY: [{ v: media(esp), nombre: 'media' }].concat(pos(eP) ? [{ v: eP, nombre: 'previsto' }] : []) }));
    if (fr.length) figs.push(grafico([{ pts: fr.map((f, i) => [i + 1, f]), nombre: 'Fuerza de rotura medida' }], 'Unidad', 'Fuerza de rotura (N)', { titulo: 'Fuerza de rotura', refY: [{ v: media(fr), nombre: 'media' }].concat(pos(fP) ? [{ v: fP, nombre: 'prevista' }] : []) }));
    const crit = [];
    if (pos(U.friab) || U.friab === 0) crit.push({ nombre: 'Friabilidad (%)', v: U.friab, txt: nf(U.friab, 2) + ' %', color: U.friab <= 1 ? '#3b4047' : '#15171a', ref: { v: 1, nombre: 'Ph. Eur. 2.9.7: 1,0 %' }, max: Math.max(U.friab, 1) * 1.4 });
    if (pos(U.disg)) crit.push({ nombre: 'Disgregación, unidad más lenta (min)', v: U.disg, txt: nf(U.disg, 1) + ' min', color: '#3b4047', ref: { v: 15, nombre: 'Ph. Eur.: 15 min' }, max: Math.max(U.disg, 15) * 1.4 });
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'CQA de los comprimidos fabricados'),
      tablaDatos(U.txt, [['Peso individual', 'mg', 'Para la uniformidad de peso, 20 unidades (Ph. Eur. 2.9.5).'], ['Espesor', 'mm'], ['Fuerza de rotura diametral', 'N']], t => { U.txt = t; }),
      campo('Friabilidad', U.friab, '%', v => { U.friab = v; }, 'Pérdida de peso media en el ensayo de la Ph. Eur. 2.9.7.'),
      campo('Tiempo de disgregación de la unidad más lenta', U.disg, 'min', v => { U.disg = v; }, 'Ph. Eur. 2.9.1, seis unidades.'),
      figs.length ? h('div', { class: 'graficos' }, figs) : h('div', { class: 'graficos' }, [marcoVacio('Peso individual', 'Unidad', 'Peso individual (mg)', 'Introduzca las unidades medidas.'), marcoVacio('Espesor', 'Unidad', 'Espesor (mm)', 'Introduzca las unidades medidas.'), marcoVacio('Fuerza de rotura', 'Unidad', 'Fuerza de rotura (N)', 'Introduzca las unidades medidas.')]),
      veredicto ? h('div', { class: 'aviso veredicto' }, veredicto) : null,
      crit.map(c => barras([c], c.max, c.ref)));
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
  function cqaGraficos(R) {
    const E = entrada(), g = N.geometria(S.utillaje), crit = B.CRITERIOS.sigmaMin;
    const bloques = [];
    const capasR = S.tipo === 'tit' ? [R.tit && R.tit.nucleo].filter(Boolean) : R.capas;
    const nombres = S.tipo === 'tit' ? ['Núcleo'] : R.capas.map(c => c.nombre);
    const mezclas = S.tipo === 'tit' ? [R.tit && R.tit.mezclaNucleo, R.tit && R.tit.mezclaCubierta] : R.capas.map(c => c.mezcla);
    const nomMez = S.tipo === 'tit' ? ['Núcleo', 'Cubierta'] : nombres;
    // Mezcla final
    mezclas.forEach((mz, i) => {
      if (!mz || !mz.n) return;
      const fl = N.flujo(E.capas[i] && E.capas[i].rhoB, E.capas[i] && E.capas[i].rhoTap);
      bloques.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Mezcla final — ' + nomMez[i]),
        h('p', { class: 'sub' }, 'Composición en peso (dato) y en volumen (calculada).'),
        mz.fv ? barras(mz.fv.flatMap(f => [{ nombre: f.nombre + ' · peso', v: f.w, txt: nf(f.w, 1) + ' %' }, { nombre: f.nombre + ' · volumen', v: f.v, txt: nf(f.v, 1) + ' %', color: '#9aa0a8' }]), 100)
          : h('p', { class: 'vacio-txt' }, mz.rhoT.motivo || 'Sin composición.'),
        h('h4', null, 'Flujo (USP <1174>)'), escalaFlujo(fl.ci.v),
        fl.ci.v == null ? h('p', { class: 'vacio-txt' }, fl.ci.motivo) : h('p', { class: 'sub' }, `Índice de Carr ${nf(fl.ci.v, 1)} %; razón de Hausner ${nf(fl.hr.v, 3)}.`)));
    });
    // Comprimidos o núcleos
    capasR.forEach((c, i) => {
      if (!c) return;
      const ci = S.tipo === 'tit' ? E.capas[0] : E.capas[i];
      const gi = S.tipo === 'tit' ? N.geometria(S.utillajeNucleo) : g;
      const copas = S.tipo === 'tit' || R.capas.length === 1 ? 2 : (i === 0 || i === R.capas.length - 1 ? 1 : 0);
      const curv = curvasPrevistas(ci, gi, copas);
      const sfP = curv ? curv.filter(q => q.SFout != null || q.SFin != null) : [];
      const sP = curv ? curv.filter(q => q.s != null) : [];
      const Pop = c.P && c.P.v;
      const figs = [];
      if (sfP.length) figs.push(grafico([{ pts: sfP.filter(q => q.SFin != null).map(q => [q.P, q.SFin]), tipo: 'linea', nombre: 'En matriz' }, { pts: sfP.filter(q => q.SFout != null).map(q => [q.P, q.SFout]), tipo: 'linea', nombre: 'Fuera de matriz' }],
        'Presión (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad prevista', refX: Pop ? [{ v: Pop, nombre: 'trabajo' }] : [] }));
      if (sP.length) figs.push(grafico([{ pts: sP.map(q => [q.P, q.s]), tipo: 'linea', nombre: 'Prevista' }], 'Presión (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad prevista', refY: [{ v: crit.v, nombre: '1,7 MPa' }], refX: Pop ? [{ v: Pop, nombre: 'trabajo' }] : [] }));
      const filas = [];
      if (c.SFin && c.SFin.v != null) filas.push({ nombre: 'Fracción sólida en matriz', v: c.SFin.v, txt: nf(c.SFin.v, 3) });
      if (c.SFout && c.SFout.v != null) filas.push({ nombre: 'Fracción sólida fuera de matriz', v: c.SFout.v, txt: nf(c.SFout.v, 3), color: '#9aa0a8' });
      bloques.push(h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, (S.tipo === 'mono' ? 'Comprimido' : nombres[i]) + ': CQAs previstos'),
        filas.length ? barras(filas, 1) : null,
        c.sigma && c.sigma.v != null ? barras([{ nombre: 'Resistencia a la tracción', v: c.sigma.v, txt: nf(c.sigma.v, 2) + ' MPa', color: c.sigma.v >= crit.v ? '#3b4047' : '#15171a' }], Math.max(c.sigma.v, crit.v) * 1.3, { v: crit.v, nombre: '1,7 MPa' }) : null,
        figs.length ? h('div', { class: 'graficos' }, figs) : h('p', { class: 'vacio-txt' }, 'Las curvas previstas necesitan la curva de compactación publicada de cada componente, un ensayo propio de los componentes puros o un Heckel medido de la mezcla con su intervalo.'),
        figs.length ? h('p', { class: 'sub' }, 'Solo se dibujan los puntos dentro del intervalo de validez de los ajustes usados; fuera de él la curva se corta en lugar de extrapolar.') : null));
    });
    return bloques;
  }

  /* Perfiles de USP <1062> en Resultados: siempre visibles. Puntos medidos (ensayo del paso 6) y curva prevista cuando existe. */
  function ensayoDe(c, g, rhoT) {
    if (!g.ok || !pos(rhoT)) return [];
    return tablaNum(c.ensayo).filter(r => r.length >= 4).map(([P, m, t, F, Fej]) => {
      const W = t - 2 * g.c, D = m / rhoT / (g.A * W + 2 * g.Vc), st = N.tensionDesdeFuerza(F, g, t, W).v;
      return { P, D, st, pej: N.presionEyeccion(Fej, g, W).v };
    });
  }
  function graficosUSP(R) {
    const E = entrada(), crit = B.CRITERIOS.sigmaMin.v;
    const partes = S.tipo === 'tit' ? [{ nombre: 'Núcleo', c: S.capas[0], ci: E.capas[0], g: N.geometria(S.utillajeNucleo), copas: 2 }]
      : S.capas.map((c, i) => ({ nombre: S.tipo === 'mono' ? 'Comprimido' : c.nombre, c, ci: E.capas[i], g: N.geometria(S.utillaje), copas: S.capas.length === 1 ? 2 : (i === 0 || i === S.capas.length - 1 ? 1 : 0) }));
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Perfiles de compresión (USP <1062>)'),
      h('p', { class: 'sub' }, 'Tabletabilidad, compresibilidad, compactabilidad y fabricabilidad (eyección). Puntos: ensayo de comprimidos del paso 6. Líneas: previsión con los ajustes de la capa, solo dentro de su intervalo de validez.'),
      partes.map(x => {
        const rhoT = x.c.rhoTmedida || N.mezcla(x.ci.comps).rhoT.v;
        const res = ensayoDe(x.c, x.g, rhoT), curv = curvasPrevistas(x.ci, x.g, x.copas) || [];
        const sP = curv.filter(q => q.s != null), dP = curv.filter(q => (q.SFout ?? q.SFin) != null);
        const sinEns = !x.g.ok ? 'Falta el tooling (paso 4).' : !pos(rhoT) ? 'Falta la densidad verdadera de la mezcla.' : 'Sin ensayo de comprimidos de esta mezcla (paso 6) ni previsión desde la composición.';
        const motivo = res.length ? null : sinEns;
        const sinSigma = res.length && !res.some(r => r.st != null) ? (N.tensionDesdeFuerza(1, x.g, 3, 2).motivo || 'Sin resistencia a la tracción calculable para esta geometría.') : motivo;
        return [partes.length > 1 ? h('h4', null, x.nombre) : null, h('div', { class: 'graficos' },
          grafico([{ pts: res.filter(r => r.st != null).map(r => [r.P, r.st]), nombre: 'Medido' }, { pts: sP.map(q => [q.P, q.s]), tipo: 'linea', nombre: 'Previsto' }], 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad', refY: [{ v: crit, nombre: '1,7 MPa' }], vacio: sinSigma }),
          grafico([{ pts: res.map(r => [r.P, r.D]), nombre: 'Medido' }, { pts: dP.map(q => [q.P, q.SFout ?? q.SFin]), tipo: 'linea', nombre: 'Previsto' }], 'Presión de compactación (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad', vacio: motivo }),
          grafico([{ pts: res.filter(r => r.st != null).map(r => [r.D, r.st]), nombre: 'Medido' }, { pts: sP.filter(q => (q.SFout ?? q.SFin) != null).map(q => [q.SFout ?? q.SFin, q.s]), tipo: 'linea', nombre: 'Previsto' }], 'Fracción sólida', 'σt (MPa)', { titulo: 'Compactabilidad', refY: [{ v: crit, nombre: '1,7 MPa' }], vacio: sinSigma }),
          grafico([{ pts: res.filter(r => r.pej != null).map(r => [r.P, r.pej]), nombre: 'Medido' }], 'Presión de compactación (MPa)', 'Presión de eyección (MPa)', { titulo: 'Fabricabilidad (eyección)', refY: [{ v: 3, nombre: '3 MPa' }], vacio: 'Falta la fuerza de eyección en el ensayo de comprimidos (paso 6).' }))];
      }));
  }

  /* Riesgos de incidencias de proceso: solo criterios publicados; lo que no tiene criterio se dice. */
  function ejeccionDe(c, g, rhoT) {
    if (!g.ok) return [];
    return tablaNum(c.ensayo).filter(r => r.length >= 5).map(([P, m, t, F, Fej]) => ({ P, pej: N.presionEyeccion(Fej, g, t - 2 * g.c).v }));
  }
  function tarjetaRiesgos(R) {
    const g = N.geometria(S.utillaje), E = entrada();
    const capas = S.tipo === 'tit' ? [{ nombre: 'Núcleo', ci: S.capas[0], r: R.tit && R.tit.nucleo, g: N.geometria(S.utillajeNucleo) }, { nombre: 'Cubierta', ci: S.capas[1], r: null, g }]
      : S.capas.map((c, i) => ({ nombre: S.tipo === 'mono' ? 'Comprimido' : c.nombre, ci: c, r: R.capas[i], g }));
    const col = { ok: '#c3c7cd', riesgo: '#15171a', aviso: '#6b7179', 'sin criterio': '#eceef1', falta: '#eceef1' }, tinta = { ok: '#15171a', riesgo: '#fff', aviso: '#fff', 'sin criterio': '#3b4047', falta: '#3b4047' };
    const etq = { ok: 'Dentro del criterio', riesgo: 'Riesgo', aviso: 'Señal', 'sin criterio': 'Sin criterio publicado', falta: 'Falta dato' };
    return h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Riesgos de incidencias de proceso'),
      h('p', { class: 'sub' }, 'Solo se compara con un número cuando hay un criterio publicado. Si no lo hay, se indica y se dice qué medir; no se calcula ningún índice sin base verificada.'),
      capas.filter(x => x.ci).map(x => {
        const fl = N.flujo(x.ci.rhoB, x.ci.rhoTap), sr = x.ci.srs || {}, srs = N.srs(sr.lenta, sr.rapida);
        const L = N.riesgos({ sigma: x.r && x.r.sigma ? x.r.sigma.v : null, sigmaMotivo: x.r && x.r.sigma ? x.r.sigma.motivo : 'Sin resultado para esta parte.',
          eyeccion: ejeccionDe(x.ci, x.g), si: pos(x.ci.phiW) && pos(x.ci.phiK) ? x.ci.phiW / x.ci.phiK : null, friab: S.unidades && (pos(S.unidades.friab) || S.unidades.friab === 0) ? S.unidades.friab : null, erIn: pos(x.ci.erIn) ? x.ci.erIn : null, ci: fl.ci.v, clase: fl.clase && fl.clase.v, srs: srs.v, multicapa: S.tipo === 'bi' || S.tipo === 'tri' });
        const numericos = L.filter(it => it.num != null);
        const curv = x.ci && x.g.ok ? (curvasPrevistas(S.tipo === 'tit' ? E.capas[0] : E.capas[S.capas.indexOf(x.ci)], x.g, S.capas.length === 1 || S.tipo === 'tit' ? 2 : 1) || []) : [];
        const sP = curv.filter(q => q.s != null), ej = ejeccionDe(x.ci, x.g).filter(r => r.pej != null);
        const Pop = x.r && x.r.P ? x.r.P.v : null;
        const grafR = h('div', { class: 'graficos' },
          grafico([{ pts: sP.map(q => [q.P, q.s]), tipo: 'linea', nombre: 'σt prevista' }], 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Riesgo de resistencia insuficiente', refY: [{ v: 1.7, nombre: 'umbral 1,7 MPa' }], refX: Pop ? [{ v: Pop, nombre: 'trabajo' }] : [], vacio: 'La curva necesita la curva de compactación y el ajuste de resistencia publicados de cada componente, o ensayos propios.' }),
          grafico([{ pts: ej.map(r => [r.P, r.pej]), nombre: 'Pej medida' }], 'Presión de compactación (MPa)', 'Presión de eyección (MPa)', { titulo: 'Riesgo de eyección', refY: [{ v: 3, nombre: 'umbral 3 MPa' }], vacio: 'Falta la fuerza de eyección en el ensayo de comprimidos (paso 6).' }));
        return [capas.length > 1 ? h('h4', null, x.nombre) : null,
          numericos.length ? h('div', null, numericos.map(it => barras([{ nombre: it.incidencia, v: it.num, txt: nf(it.num, 2) + ' ' + it.unidad + ' (umbral ' + nf(it.lim, 1) + ')', color: it.estado === 'riesgo' ? '#15171a' : '#9aa0a8' }], Math.max(it.num, it.lim) * 1.4, { v: it.lim, nombre: 'umbral ' + nf(it.lim, 1) + ' ' + it.unidad }))) : null,
          grafR,
          h('table', { class: 'riesgos' }, h('thead', null, h('tr', null, ['Incidencia', 'Estado', 'Valor', 'Umbral de riesgo', 'Base', 'Referencia'].map(t => h('th', null, t)))),
            h('tbody', null, L.map(it => h('tr', null, h('td', null, it.incidencia),
              h('td', null, h('span', { class: 'estado', style: `background:${col[it.estado]};color:${tinta[it.estado]}` }, etq[it.estado])),
              h('td', { class: 'v' }, it.valor), h('td', null, it.umbral),
              h('td', null, it.texto), h('td', { class: 'sub' }, it.ref.map(k => B.REF[k] ? B.REF[k].cita.split('(')[0].trim().replace(/,$/, '') + (B.REF[k].cita.match(/\((\d{4})\)/) ? ' (' + B.REF[k].cita.match(/\((\d{4})\)/)[1] + ')' : '') : k).join('; '))))))];
      }));
  }

  function datosEnsayos() {
    return S.capas.map((c, i) => {
      const g = N.geometria(S.tipo === 'tit' && i === 0 ? S.utillajeNucleo : S.utillaje);
      return { nombre: c.nombre || 'Capa ' + (i + 1), filas: tablaNum(c.ensayo).filter(r => r.length >= 4), g, rhoT: c.rhoTmedida || N.mezcla(entrada().capas[i].comps).rhoT.v };
    });
  }
  function descargarExcel() {
    const E = entrada(), R = N.comprimido(E), p = S.prensa || {};
    const td = tiemposDe(p);
    const bytes = window.ExcelVivo.construir(E, R, N, B, { ensayos: datosEnsayos(), prensa: Object.assign({}, p, { Hd: td.al.Hd, Ht: td.al.Ht }), cin: td.k });
    const nombre = (S.nombre || 'proyecto') + '.xlsx';
    if (window.guardarArchivoEscritorioBinario) { window.guardarArchivoEscritorioBinario(nombre, bytes); return; }
    const a = h('a', { href: URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: nombre });
    document.body.append(a); a.click(); a.remove();
    const caja = h('div', { class: 'info' }, 'Libro Excel generado. Si la descarga no empieza (la versión web puede bloquearla): app de escritorio.', ' ', h('button', { onclick: () => caja.remove() }, 'Cerrar'));
    document.querySelector('.principal').prepend(caja);
  }

  function pasoRiesgos() {
    if (!S.tipo || !S.modo) return [h('h2', null, 'Riesgos de proceso'), h('div', { class: 'aviso' }, 'Complete antes los pasos 1 a 5.')];
    const R = N.comprimido(entrada());
    return [h('h2', null, 'Riesgos de proceso'), tarjetaRiesgos(R)];
  }
  function paso7() {
    const usadas = new Set(['heckel1961', 'ryshkewitch1953', 'duckworth1953', 'fell1970', 'pitt1988', 'razavi2014', 'vreeman2021', 'carr1965', 'hausner1967', 'usp1174', 'usp1062', 'zakowiecki2025', 'schonfeld2022', 'kawakita1971', 'roberts1985', 'tye2005']);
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
        window.guardarArchivoEscritorio || window.top === window ? h('button', { class: 'prim', onclick: () => window.print() }, 'Imprimir o guardar en PDF') : h('p', { class: 'sub' }, 'Impresión o PDF: app de escritorio o impresión del navegador.'),
        h('button', { class: 'prim', onclick: () => descargarExcel() }, 'Libro Excel con fórmulas vivas'),
        h('button', { onclick: () => descargar((S.nombre || 'proyecto') + '.simcomp.json', 'application/json', JSON.stringify({ proyecto: S, propios }, null, 2)) }, 'Guardar proyecto (JSON)'),
        h('label', { class: 'btn' }, 'Abrir proyecto…', h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { const d = JSON.parse(t); S = d.proyecto || d; if (d.propios) { propios = d.propios; guardarPropios(); } guardar(); paso = 1; render(); }); } })),
        h('button', { onclick: confirmar('El proyecto actual se perderá si no lo ha guardado.', () => { S = NUEVO(); guardar(); paso = 1; render(); }) }, 'Proyecto nuevo')),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Reglas de este simulador'),
        h('ul', null,
          h('li', null, 'Cada número procede de un dato medido, de un valor publicado con su referencia o de una ecuación publicada aplicada a ellos.'),
          h('li', null, 'No hay valores por defecto, constantes de ajuste ni extrapolaciones fuera del intervalo de los datos.'),
          h('li', null, 'Lo que no se puede calcular con los datos disponibles queda vacío, con el motivo.'))),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Referencias'),
        h('ol', null, [...usadas].map(k => B.REF[k]).filter(Boolean).sort((a, b) => a.cita.localeCompare(b.cita)).map(r => h('li', null, r.cita, r.doi ? [' ', h('a', { href: 'https://doi.org/' + r.doi, target: '_blank', rel: 'noopener' }, 'doi:' + r.doi)] : null))),
        h('p', { class: 'sub' }, `Base de datos de materias primas: ${B.MATERIALES.length} grados de la hoja «Base de datos de CMAs de excipientes para formas sólidas», revisión ${B.REVISION}. Cada fila conserva sus fuentes.`))];
  }

  /* ---------- Biblioteca ---------- */
  let vista = 'pasos', filtroBib = '', abierto = null;
  const COLS_BIB = ['rhoT', 'rhoB', 'rhoTap', 'd50', 'hr', 'ci', 'py'];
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
    const COLS_AN = [['Fuerza máxima', 'kN'], ['Espesor mínimo en matriz', 'mm'], ['Peso individual', 'mg'], ['Espesor fuera de matriz', 'mm'], ['Fuerza de rotura diametral', 'N'], ['Fuerza de eyección', 'N', 'Opcional.']], COLS_PERFIL = [['Tiempo', 'ms'], ['Fuerza', 'kN'], ['Separación entre punzones', 'mm', 'Opcional.']];
    const area = (txt, clave) => tablaDatos(txt, clave === 'perfil' ? COLS_PERFIL : COLS_AN, t => { A[clave] = t; });
    const ph = 'F (kN)   espesor mínimo en matriz (mm)   m (mg)   espesor fuera de matriz (mm)   F rotura (N)   [F eyección (N)] — una fila por comprimido; «-» si no se midió';
    const nombre = (r, i) => (r.v === 'lenta' ? 'L' : 'R') + (i + 1);
    const tabla = R.filas.length ? h('table', { class: 'analisis' }, h('thead', null, h('tr', null, ['', 'P (MPa)', 'D en matriz', 'D fuera', 'ε', 'ER (%)', 'σt (MPa)', 'Pej (MPa)'].map(t => h('th', null, t)))),
      h('tbody', null, R.filas.map((r, i) => h('tr', null, h('td', null, nombre(r, i)), [[r.P, 1], [r.SFin, 4], [r.SFout, 4], [r.eps, 4], [r.ER, 2], [r.sigma, 2], [r.Pej, 2]].map(([x, d]) => h('td', { class: x.v != null ? 'v' : 'vacio-txt', title: x.v != null ? x.eq : x.motivo }, x.v != null ? nf(x.v, d) : '—')))))) : null;
    const hk = (t, a) => a ? filaR('Heckel ' + t + ' (' + a.tipo + '): Py', { v: a.Py, origen: 'calculado', eq: `ln(1/(1−D)) = P/Py + A; A = ${nf(a.A, 3)}; R² = ${nf(a.r2, 4)}; n = ${a.n}; ${nf(a.Pmin, 0)}–${nf(a.Pmax, 0)} MPa`, ref: ['heckel1961'] }, 'MPa', 1)
      : filaR('Heckel ' + t + ': Py', { v: null, origen: 'vacio', motivo: 'Se necesitan 3 comprimidos con presión y fracción sólida.' });
    const ok = R.filas.filter(r => r.P.v != null);
    const graf = ok.length ? h('div', { class: 'graficos' },
      grafico(['lenta', 'rapida'].map(v => ({ nombre: v === 'lenta' ? 'Lenta' : 'Rápida', pts: ok.filter(r => r.v === v && r.sigma.v != null).map(r => [r.P.v, r.sigma.v]) })), 'Presión de compactación (MPa)', 'σt (MPa)', { titulo: 'Tabletabilidad', refY: [{ v: B.CRITERIOS.sigmaMin.v, nombre: '1,7 MPa' }], vacio: 'Sin resistencia a la tracción calculable.' }),
      grafico(['lenta', 'rapida'].map(v => ({ nombre: v === 'lenta' ? 'Lenta' : 'Rápida', pts: ok.filter(r => r.v === v && r.SFout.v != null).map(r => [r.P.v, r.SFout.v]) })), 'Presión de compactación (MPa)', 'Fracción sólida', { titulo: 'Compresibilidad', vacio: 'Sin fracción sólida calculable.' }),
      grafico(['lenta', 'rapida'].map(v => ({ nombre: v === 'lenta' ? 'Lenta' : 'Rápida', pts: ok.filter(r => r.v === v && r.SFin.v != null).map(r => [r.P.v, Math.log(1 / (1 - r.SFin.v))]) })), 'Presión de compactación (MPa)', 'ln(1/(1−D)) en matriz', { titulo: 'Heckel', vacio: 'Sin espesor en matriz.' }),
      grafico([{ nombre: 'Medido', pts: ok.filter(r => r.Pej.v != null).map(r => [r.P.v, r.Pej.v]) }], 'Presión de compactación (MPa)', 'Presión de eyección (MPa)', { titulo: 'Fabricabilidad (eyección)', refY: [{ v: 3, nombre: '3 MPa' }], vacio: 'Sin fuerza de eyección.' })) : null;
    const perf = pf ? (pf.motivo ? h('p', { class: 'vacio-txt' }, pf.motivo) : [
      tablaR([filaR('Fuerza máxima', pf.Fmax, 'kN', 2), filaR('Tiempo de contacto', pf.contacto, 'ms', 2), filaR('Tiempo de consolidación', pf.consolidacion, 'ms', 2), filaR('Tiempo de permanencia (dwell)', pf.dwell, 'ms', 2), filaR('Tiempo de descompresión', pf.descompresion, 'ms', 2), pf.sMin ? filaR('Espesor mínimo en matriz', pf.sMin, 'mm', 3) : null]),
      h('div', { class: 'graficos' },
        grafico([{ nombre: 'F', tipo: 'linea', pts: pf.d.map(f => [f[0], f[1]]) }], 't (ms)', 'F (kN)', { titulo: 'Fuerza frente al tiempo', refX: [{ v: pf.t0, nombre: 'inicio' }, { v: pf.tFmax, nombre: 'Fmax' }, { v: pf.t1, nombre: 'fin' }] }),
        pf.sMin ? grafico([{ nombre: 'Separación', tipo: 'linea', pts: pf.d.filter(f => f.length >= 3 && f[2] != null).map(f => [f[0], f[2]]) }], 't (ms)', 'Separación entre punzones (mm)', { titulo: 'Separación frente al tiempo', refX: pf.tDwell ? [{ v: pf.tDwell[0], nombre: '' }, { v: pf.tDwell[1], nombre: 'dwell' }] : [] }) : null)]) : null;
    return [h('h2', null, 'Análisis de datos de compresión'),
      h('p', { class: 'sub' }, 'Solo valores medidos en la comprimidora o el simulador de compactación.\nEl resto se calcula con el tooling y la densidad verdadera.'),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Referencias del cálculo'),
        tablaR([filaR('Tooling', g.ok ? { v: (g.forma || '') + ' · A = ' + nf(g.A, 2) + ' mm² · copa ' + nf(g.c, 3) + ' mm', origen: 'calculado', eq: 'Geometría del paso Tooling' } : { v: null, origen: 'vacio', motivo: 'Defina el tooling en el paso Tooling.' }),
          filaR('Densidad verdadera de la mezcla', rhoMz ? { v: rhoMz, origen: 'calculado', eq: '1/ρ = Σ wi/ρi (composición de la capa 1)' } : { v: null, origen: 'vacio', motivo: 'Sin composición completa: falta la densidad verdadera medida.' }, 'g/cm³', 4)]),
        campo('Densidad verdadera medida (opcional)', A.rhoT, 'g/cm³', v => { A.rhoT = v; }, 'Si se indica, sustituye a la calculada por la composición.')),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Comprimidos'),
        h('div', { class: 'etq' }, 'Velocidad lenta'), area(A.lenta, 'lenta', ph),
        h('div', { class: 'etq' }, 'Velocidad rápida'), area(A.rapida, 'rapida', ph),
        R.motivo ? h('p', { class: 'vacio-txt' }, R.motivo) : tabla,
        R.filas.length ? tablaR([hk('lenta', R.heckelLenta), hk('rápida', R.heckelRapida), filaR('Sensibilidad a la velocidad (SRS)', R.SRS, '%', 1),
          filaR('Ryshkewitch–Duckworth: σ0', R.rd ? { v: R.rd.s0, origen: 'calculado', eq: `σt = σ0·e^(−b·ε); b = ${nf(R.rd.b, 2)}; R² = ${nf(R.rd.r2, 4)}; ε ${nf(R.rd.epsMin, 3)}–${nf(R.rd.epsMax, 3)}`, ref: ['ryshkewitch1953'] } : { v: null, origen: 'vacio', motivo: 'Se necesitan 3 comprimidos con porosidad y resistencia.' }, 'MPa', 2)]) : null,
        (R.avisos || []).map(t => h('div', { class: 'aviso' }, t)), graf),
      h('div', { class: 'tarjeta' }, h('h3', { style: 'margin-top:0' }, 'Perfil de compresión registrado'),
        area(A.perfil, 'perfil', 't (ms)   F (kN)   [separación entre punzones (mm)] — una fila por registro'),
        campo('Umbral de fuerza para el contacto (opcional)', A.umbral, 'kN', v => { A.umbral = v; }, 'Sin valor: umbral F > 0.\nLa línea base del registro debe estar a cero.'),
        perf)];
  }

  function vistaBiblioteca() {
    const q = filtroBib.toLowerCase();
    const lista = todos().filter(m => !q || (m.nombre + ' ' + (m.funcion || '') + ' ' + (m.fabricante || '')).toLowerCase().includes(q));
    const fmt = v => (v == null ? '' : typeof v === 'number' ? nf(v, v < 10 ? 3 : 1) : String(v));
    const filas = [];
    for (const m of lista.slice(0, 400)) {
      filas.push(h('tr', { class: 'mat', onclick: () => { abierto = abierto === m.id ? null : m.id; render(); } },
        h('td', null, h('b', null, m.grado || m.nombre), h('div', { class: 'sub' }, [nombreOficial(m.excipiente) || m.clase || '', m.fabricante, m.funcion].filter(Boolean).join(' · '))),
        COLS_BIB.map(k => h('td', { class: 'v' }, fmt(m.props[k]))),
        h('td', null, m.propio ? badge('medido') : m.verificado ? h('span', { class: 'og calculado' }, 'verificado') : h('span', { class: 'og pendiente' }, 'por verificar'))));
      if (abierto === m.id) {
        const ver = m.verificado || {}, det = ver.detalle || {};
        const estado = k => (det[k] ? h('span', { class: 'og calculado', title: det[k].fuente }, 'verificado') : (ver.claves || []).includes(k) ? h('span', { class: 'og calculado' }, 'verificado') : (ver.noVerificadas || []).includes(k) ? h('span', { class: 'og pendiente' }, 'fabricante') : h('span', { class: 'og pendiente' }, 'por verificar'));
        const pr = Object.entries(m.props).map(([k, v]) => h('tr', null, h('th', null, (B.NOMBRES[k] || k)), h('td', null, fmt(v)), h('td', null, B.UNIDADES[k] || ''), h('td', null, m.propio ? '' : estado(k)), h('td', { class: 'sub' }, det[k] ? det[k].fuente : '')))
          .concat(Object.entries(m.propsExcluidas || {}).map(([k, x]) => h('tr', null, h('th', null, (B.NOMBRES[k] || k)), h('td', null, h('s', null, fmt(x.v))), h('td', null, B.UNIDADES[k] || ''), h('td', null, h('span', { class: 'og vacio' }, 'excluido')), h('td', { class: 'sub' }, x.motivo + ' No se usa en los cálculos.'))));
        filas.push(h('tr', { class: 'det' }, h('td', { colspan: 9 },
          h('table', null, h('tbody', null, pr)),
          m.heckel && m.heckel.length ? h('p', null, h('b', null, 'Heckel completo: '), m.heckel.map(e => `Py ${nf(e.Py, 1)} ± ${nf(e.sdPy, 1)} MPa` + (e.A != null ? `, A ${nf(e.A, 3)} ± ${nf(e.sdA, 3)}` : ', A no publicada') + (e.Pmax ? `, ${nf(e.Pmin, 0)}–${nf(e.Pmax, 0)} MPa` : '') + ` (${e.fuente})`).join('; '), '.') : null,
          h('p', null, h('b', null, 'Fuentes de la fila: '), m.fuentes || m.fuente || '—', m.tipoFuente ? ` (${m.tipoFuente})` : ''),
          m.verificado ? h('p', null, h('b', null, 'Verificado: '), `${m.verificado.claves.join(', ')} contra ${m.verificado.contra}, ${m.verificado.fecha}.`) : null,
          m.propio ? h('button', { onclick: confirmar('¿Eliminar este material propio?', () => { propios = propios.filter(x => x.id !== m.id); guardarPropios(); render(); }) }, 'Eliminar material propio') : null)));
      }
    }
    return [h('h2', null, 'Base de datos de materias primas'),
      h('p', { class: 'sub' }, `${B.MATERIALES.length} grados de excipientes de su hoja de CMAs (${B.ORIGEN}), más ${propios.length} materiales propios. Al pulsar una fila se muestran todas sus propiedades y fuentes.`),
      h('div', { class: 'bib-filtros' }, h('input', { placeholder: 'Buscar por grado, excipiente, función o fabricante…', value: filtroBib, oninput: e => { filtroBib = e.target.value; render(); setTimeout(() => { const i = $('.bib-filtros input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); } }),
        h('button', { class: 'prim', onclick: () => { vista = 'nuevo'; render(); } }, 'Añadir material propio (excipiente o API)')),
      lista.length > 400 ? h('p', { class: 'sub' }, `Se muestran 400 de ${lista.length}; afine la búsqueda.`) : null,
      h('div', { class: 'tarjeta', style: 'overflow-x:auto' }, h('table', { class: 'bib' }, h('thead', null, h('tr', null, ['Material', 'ρ real g/cm³', 'ρ aparente g/mL', 'ρ compactada g/mL', 'd50 µm', 'Hausner', 'Carr %', 'Py MPa', 'Estado'].map(x => h('th', null, x)))), h('tbody', null, filas)))];
  }
  function vistaNuevo() {
    const f = { clase: 'api' };
    const c = (etq, k, u) => h('label', { class: 'campo' }, h('span', null, etq), h('input', { class: k === 'nombre' || k === 'fuente' || k === 'lote' || k === 'autor' ? '' : 'num', onchange: e => { f[k] = e.target.value; } }), h('span', { class: 'u' }, u || ''));
    return [h('h2', null, 'Material propio'),
      h('p', { class: 'sub' }, 'Solo valores medidos o publicados.\nCon su fuente: cuaderno de laboratorio, informe o artículo.'),
      h('div', { class: 'tarjeta' },
        h('label', { class: 'campo' }, h('span', null, 'Clase'), h('select', { onchange: e => { f.clase = e.target.value; } }, h('option', { value: 'api' }, 'Principio activo'), h('option', { value: 'excipiente' }, 'Excipiente')), h('span')),
        c('Nombre', 'nombre'), c('Lote', 'lote'), c('Fuente del dato', 'fuente'), c('Autor de la medida', 'autor'),
        c('Densidad verdadera', 'rhoT', 'g/cm³'), c('Densidad aparente', 'rhoB', 'g/mL'), c('Densidad compactada', 'rhoTap', 'g/mL'), c('d50', 'd50', 'µm'),
        c('Py de Heckel', 'Py', 'MPa'), c('A de Heckel', 'A', '—'), c('Presión mínima del ajuste', 'Pmin', 'MPa'), c('Presión máxima del ajuste', 'Pmax', 'MPa'),
        h('label', { class: 'campo' }, h('span', null, 'Tipo de Heckel'), h('select', { onchange: e => { f.tipoH = e.target.value; } }, h('option', { value: 'in-die' }, 'En matriz'), h('option', { value: 'out-of-die' }, 'Fuera de matriz')), h('span')),
        h('div', { class: 'fila' },
          h('button', { class: 'prim', onclick: () => {
            if (!f.nombre || !f.fuente) { alert('El nombre y la fuente son obligatorios.'); return; }
            const props = {}; for (const k of ['rhoT', 'rhoB', 'rhoTap', 'd50']) { const v = lee(f[k]); if (v != null) props[k] = v; }
            const Py = lee(f.Py), A = lee(f.A);
            const heckel = Py && A != null ? [{ Py, A, Pmin: lee(f.Pmin), Pmax: lee(f.Pmax), tipo: f.tipoH || 'in-die', ref: null, fuente: f.fuente, cond: 'Dato propio' }] : [];
            if (Py) props.py = Py;
            propios.push({ id: 'propio-' + Date.now(), propio: true, clase: f.clase, nombre: f.nombre + (f.lote ? ' (lote ' + f.lote + ')' : ''), grado: f.nombre, excipiente: f.clase === 'api' ? 'Principio activo' : 'Excipiente', props, heckel, fuente: f.fuente + (f.autor ? ' — ' + f.autor : '') + ' — ' + new Date().toISOString().slice(0, 10) });
            guardarPropios();
            if (nuevoDesde) { const cb = nuevoDesde; nuevoDesde = null; vista = 'pasos'; cb(propios[propios.length - 1]); } else { vista = 'bib'; render(); }
          } }, 'Guardar material'),
          h('button', { onclick: () => { if (nuevoDesde) { nuevoDesde = null; vista = 'pasos'; } else vista = 'bib'; render(); } }, 'Cancelar')))];
  }

  /* ---------- armazón ---------- */
  function hecho(i) {
    if (i === 1) return !!(S.tipo && S.modo);
    if (i === 2) return S.capas.length && S.capas.every(c => c.comps.length && Math.abs(c.comps.reduce((s, x) => s + (x.w || 0), 0) - 100) < 0.01 && c.masa);
    if (i === 3) return S.capas.length && S.capas.every((c, j) => { let rt = c.rhoTmedida; try { rt = rt || N.mezcla(entrada().capas[j].comps).rhoT.v; } catch (e) { /* sin composición */ } return pos(c.rhoB) && pos(c.rhoTap) && pos(rt); });
    if (i === 4) return N.geometria(S.utillaje).ok && (S.tipo !== 'tit' || N.geometria(S.utillajeNucleo).ok);
    if (i === 5) { const p = S.prensa || {};
      const proc = S.modo === 'fuerza' ? pos(S.F) && (S.tipo !== 'tit' || pos(S.Fnucleo)) : S.modo === 'sf' ? S.capas.every(c => pos(c.SF)) : S.modo === 'posicion' ? pos(S.hIn) : false;
      return !!(proc && ['estaciones', 'rpm', 'pcd', 'rodSup', 'rodInf', 'plano', 'r2'].every(k => pos(p[k]))); }
    if (i >= 6) { try { const R = N.comprimido(entrada()); return S.tipo === 'tit' ? !!(R.tit && R.tit.nucleo && R.tit.nucleo.SFout && R.tit.nucleo.SFout.v) : !!(R.espesor && R.espesor.v && R.capas.every(c => c.sigma && c.sigma.v)); } catch (e) { return false; } }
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
      const el = e.target.closest && e.target.closest('[title], [data-tip]');
      if (!el) return;
      if (el.hasAttribute('title')) { el.dataset.tip = el.getAttribute('title'); el.removeAttribute('title'); }
      if (!el.dataset.tip) return;
      monta(); act = el; v.textContent = el.dataset.tip; v.classList.add('vis'); coloca(e);
    });
    document.addEventListener('mousemove', e => { if (act) coloca(e); });
    document.addEventListener('mouseout', e => { if (act && (!e.relatedTarget || !act.contains(e.relatedTarget))) { act = null; v.classList.remove('vis'); } });
    document.addEventListener('scroll', () => { act = null; v.classList.remove('vis'); }, true);
  })();
  function aViñetas(root) {
    if (!root) return;
    const añade = (el, txt) => { if (el && txt) el.title = el.title ? el.title + '\n' + txt : txt; };
    root.querySelectorAll('h4').forEach(el => { const txt = el.textContent.trim(); const sig = el.nextElementSibling; añade(sig || el.parentElement, txt); el.remove(); });
    root.querySelectorAll('p.sub, span.sub, span.ayuda, div.info').forEach(el => {
      const txt = el.textContent.trim();
      let dest = el.closest('label.campo, button, figure') || el.previousElementSibling || el.parentElement;
      if (dest === el) dest = el.parentElement;
      añade(dest, txt); el.remove();
    });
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
      h('div', { class: 'extra' }, h('button', { class: vista === 'analisis' ? 'prim' : '', title: 'Análisis de datos de compresión medidos', onclick: () => { vista = 'analisis'; render(); } }, 'Análisis de datos'),
        h('button', { class: vista === 'bib' || vista === 'nuevo' ? 'prim' : '', onclick: () => { vista = 'bib'; render(); } , title: 'Base de datos de materias primas' }, 'Base de datos')));
    let cont;
    if (vista === 'analisis') cont = vistaAnalisis();
    else if (vista === 'bib') cont = vistaBiblioteca();
    else if (vista === 'nuevo') cont = vistaNuevo();
    else {
      cont = [paso1, paso2, paso3, paso4, paso5, paso6, pasoRiesgos, paso7][paso - 1]();
      cont.push(h('div', { class: 'navpaso' },
        paso > 1 ? h('button', { onclick: () => { paso--; render(); window.scrollTo(0, 0); } }, '← ' + PASOS[paso - 2]) : h('span'),
        paso < PASOS.length ? h('button', { class: 'prim', onclick: () => { paso++; render(); window.scrollTo(0, 0); } }, PASOS[paso] + ' →') : h('span')));
    }
    app.append(cab, h('div', { class: 'cuerpo' }, pasos, h('main', { class: 'principal' }, cont)));
    app.querySelectorAll('.principal figure.fig').forEach(f => { if (!f.parentElement.classList.contains('graficos')) { const g = h('div', { class: 'graficos' }); f.replaceWith(g); g.append(f); } });
    aViñetas(app.querySelector('.principal'));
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
    importar: txt => { const d = JSON.parse(txt); S = d.proyecto || d; if (d.propios) { propios = d.propios; guardarPropios(); } guardar(); paso = 1; vista = 'pasos'; render(); },
    render: () => render(),
  };
  window.addEventListener('DOMContentLoaded', () => { if (S.tipo) ajustarCapas(); aplicarZoom(); render(); });
}());
