/* Interfaz, núcleo: estado, formulario de datos de entrada, dibujos del tooling, gráficos, cuadros de cálculo
   y pantalla de simulación. Las vistas «Escalado y transferencia» e «Informe» están en ui2.js. */
(function () {
  'use strict';
  const E = window.SimEngine, { compute, clamp, AUTO, LIM } = E;
  const { LIB, TOOLS, DEFAULTS, comp, toolDims } = window.SimData;
  const KEY = 'simcomp-v1';
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const nf = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const dc = s => String(s).replace(/(?<![.\d])(\d+)\.(\d+)(?!\.?\d)/g, '$1,$2');   // coma decimal; respeta numeraciones como 2.9.7
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ms = x => nf(x * 1000, 2);
  const TABS = ['simulacion', 'mezcla', 'escalado', 'informe'];
  const SCOL = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
  const CHK = ['ft', 'ht', 'rec', 'vel', 'traj', 'tab', 'cmp', 'cpt', 'c3d', 'hk', 'kw', 'sh', 'rad', 'sec'];

  let S = load(), R = null, tab = 'simulacion', mounted = '', lockSig = '';
  function fixState(d) {
    if (!(d.t.type in TOOLS)) d.t.type = 'Personalizado';
    if (!(d.sc.type in TOOLS)) d.sc.type = 'Personalizado';
    for (const o of [d.t, d.sc]) { const td = TOOLS[o.type]; if (td) td.std.forEach(k => { o[k] = td[k]; }); }
    d.layers.forEach(l => { l.ov = l.ov || {}; l.xp = l.xp || [];
      l.comps.forEach(c => { if (typeof c.fix !== 'boolean') c.fix = LIB[c.name] ? !!LIB[c.name].fix : /^API\b/i.test(c.name);
        // estados guardados antes de la versión con DA y pendiente de Poisson por componente: se completan con la biblioteca
        const lb = LIB[c.name];
        if (c.DA === undefined) c.DA = lb && lb.DA > 0 ? lb.DA : null;
        if (c.cNu === undefined) c.cNu = lb && lb.cNu != null && c.nu === lb.nu ? lb.cNu : null; }); });
    const ch = Array.isArray(d.ui.ch) ? d.ui.ch.filter(k => CHK.includes(k)) : [];
    d.ui.ch = [ch[0] || 'ft', ch[1] || 'tab'];
    if (!['dwell', 'cons', 'comp', 'contact', 'out', 'rpm'].includes(d.sc.vMode)) d.sc.vMode = 'dwell';
    if (!['auto', 'sf', 'force', 'st'].includes(d.sc.fMode)) d.sc.fMode = 'auto';
    for (const o of [d.m, d.sc]) for (const k of ['offPre', 'offMain']) if (!Number.isFinite(o[k])) o[k] = 0;
    if (!(d.sc.tolSt > 0)) d.sc.tolSt = 5;
    d.ui.risk = null; d.ui.comp = null; d.ui.hide = d.ui.hide === true; d.v = 4;
    return d;
  }
  function load() {
    const d = DEFAULTS();
    try {
      const j = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (j && j.layers && j.layers.length === 3) {
        for (const k of ['m', 't', 'c', 'a', 'ui', 'x', 'ctl', 'sc']) Object.assign(d[k], j[k] || {});
        d.mode = ['mono', 'bi', 'tri', 'tit'].includes(j.mode) ? j.mode : d.mode;
        d.layers = j.layers.map((l, i) => Object.assign(d.layers[i], l));
        if ((j.v || 1) < 2) {                                   // estado guardado con el primer formulario
          if (!(j.m && j.m.N > 0) && d.m.pitch > 0) d.m.N = Math.max(1, Math.round(2 * Math.PI * d.m.R / d.m.pitch));
          Object.assign(d.t, toolDims(d.t.type));
          d.layers.forEach((l, i) => { if (l.rhoTrue === [1.47, 1.53, 1.37][i]) l.rhoTrue = null; });
        }
        if ((j.v || 1) < 3) {                                   // un dato de entrada por compresión; constantes con valor de partida
          if (j.control === 'position') d.ctl = { pre: 'pos', main: 'pos' };
          for (const k in d.a) if (d.a[k] === AUTO[k]) d.a[k] = null;
          if (d.m.ff === AUTO.ff) d.m.ff = null;
          if (d.m.mu === AUTO.mu) d.m.mu = null;
          if (d.c.lambda === AUTO.lambda) d.c.lambda = null;
        }
      }
    } catch (e) { /* sin almacenamiento */ }
    return fixState(d);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ } }
  const nLayers = () => ({ mono: 1, bi: 2, tri: 3, tit: 1 }[S.mode]);
  const layerName = i => (S.mode === 'tit' ? 'Cubierta (comprimido exterior)' : S.mode === 'mono' ? 'Mezcla' : `Capa ${i + 1}${i === 0 ? ' (inferior)' : ''}`);
  const MODES = { mono: 'monocapa', bi: 'bicapa', tri: 'tricapa', tit: 'tablet-in-tablet' };

  /* ================= Formulario ================= */
  // Campo: [ruta, etiqueta, unidad, paso, opciones]. Rutas: m, t, c, a, x, sc; L = capa activa; L0..L2 = capa concreta.
  // Opciones: show, opts (lista), calc (valor calculado, bloqueado), std (cota de norma, bloqueada), lock (bloqueado bajo condición),
  // link ([etapa, tipo]: bloqueado si el dato de entrada de la etapa es el otro), def (constante con valor de partida),
  // opt (dato opcional: vacío = sin dato), k (letra del esquema), tag (texto bajo la etiqueta), h (ayuda).
  const SHAPES = [['round', 'Redondo'], ['oblong', 'Oblongo'], ['ellipse', 'Elíptico'], ['capsule', 'Tipo cápsula'], ['modcap', 'Tipo cápsula modificado']];
  const HOPEN = new Set();
  const isStd = (k, o = S.t) => { const t = TOOLS[o.type]; return !!(t && t.std.includes(k)); };
  const planTag = (k, o = S.t) => (TOOLS[o.type] && !isStd(k, o) ? 'según plano' : '');
  const ctlOf = st => (S.ctl && S.ctl[st] === 'pos' ? 'pos' : 'force');
  const QD = (q, d, u) => `<b>Qué es.</b> ${q}<br><b>Cómo se determina.</b> ${d}${u ? `<br><b>Para qué se usa.</b> ${u}` : ''}`;
  const MED = 'Plano de la punta. Medida directa: galgas de radios o proyector de perfiles.';
  const DEF = k => ` Valor de partida: ${nf(AUTO[k], 2)}. Es un supuesto del modelo, no una medida; al vaciar el campo se restablece.`;
  const H = {
    toolType: QD('Familia normalizada de punzones y matrices que admite la torreta de la comprimidora. EU: tooling europeo, con cotas en ISO 18084:2011. TSM: tooling estadounidense (Tableting Specification Manual). B y D indican el tamaño: cuerpo del punzón de 19 mm (3/4 in) nominales en B y de 25,4 mm (1 in) nominales en D.',
      'Consta en la documentación de la comprimidora y en el plano o el certificado del tooling. Comprobación directa: diámetro del cuerpo del punzón, medido con pie de rey. Si el tooling no es normalizado, elija «Personalizado» e introduzca las cotas de la cabeza.',
      'Carga las cotas normalizadas de la cabeza del punzón (A, B y C del esquema).'),
    headD: QD('Diámetro máximo de la cabeza del punzón, el extremo sobre el que actúa el rodillo de compresión (cota A del esquema).',
      'En un tooling normalizado lo fija la norma: se carga al elegir el tipo y el campo queda bloqueado. En otro caso: plano del punzón, o medida con pie de rey sobre la cabeza.',
      'Limita el arco en el que el rodillo está en contacto con la cabeza. Interviene en los tiempos de consolidación y de descompresión.'),
    flatD: QD('Diámetro de la zona plana del extremo de la cabeza (head flat; cota B del esquema). Mientras el plano pasa bajo el eje del rodillo, el punzón no se desplaza.',
      'En un tooling normalizado lo fija la norma y el campo queda bloqueado. En otro caso: plano del punzón. Medida directa: proyector de perfiles o microscopio de medición; con pie de rey la lectura es aproximada.',
      'Fija el tiempo de permanencia (dwell time) = 2 × R del plato × arcsen(B ÷ 2R) ÷ velocidad tangencial.'),
    headR: QD('Radio de la superficie curva de la cabeza, tangente al plano, sobre la que rueda el rodillo antes y después del plano (cota C del esquema).',
      'Plano del punzón. Medida directa: galgas de radios o proyector de perfiles. La indicación «según plano» señala que el valor cargado es de partida y no está verificado con la norma: si no dispone del dato, manténgalo.',
      'Con A y B define el desplazamiento del punzón bajo el rodillo. Afecta a los tiempos de consolidación y de descompresión, no al de permanencia.'),
    shape: QD('Forma del contorno de la cara de la punta, que es la del comprimido visto en planta.',
      'Plano de la punta, o inspección directa del punzón o del comprimido. El dibujo del comprimido, al final de este grupo, muestra el resultado.',
      'Con las dimensiones de la punta determina el área y el perímetro de la cara, y la ecuación de la resistencia a la ruptura.'),
    tipL: QD('Longitud máxima del contorno de la cara de la punta. Es la longitud nominal del comprimido.',
      'Plano de la punta, o medida con pie de rey o micrómetro sobre la punta del punzón.', 'Con el eje menor y el formato fija el área de la cara.'),
    tipD: QD('Diámetro de la cara de la punta (cota D del esquema). Es el diámetro nominal del comprimido.',
      'Plano de la punta, o medida con pie de rey o micrómetro sobre la punta del punzón.', 'Fija el área de la cara: presión de compactación = fuerza ÷ área.'),
    tipW: QD('Anchura máxima del contorno de la cara de la punta, perpendicular al eje mayor (cota D del esquema). Es la anchura nominal del comprimido.',
      'Plano de la punta, o medida con pie de rey o micrómetro sobre la punta del punzón.', 'Con el eje mayor y el formato fija el área de la cara: presión de compactación = fuerza ÷ área.'),
    cup: QD('Profundidad de la concavidad de la cara de la punta: distancia, sobre el eje del punzón, entre el borde de la punta y el punto más profundo de la cara (cota E del esquema). 0 = cara plana. El simulador aplica la misma copa al punzón superior y al inferior.',
      'Plano de la punta. Medida directa: comparador de profundidad apoyado en el borde de la punta. A partir de un comprimido biconvexo: (altura total − altura de banda) ÷ 2, valor aproximado.',
      'Volumen y altura del comprimido, ecuación de la resistencia a la ruptura de comprimidos convexos y análisis de riesgo de decapado.'),
    area: QD('Área de la proyección de la cara de la punta sobre el plano perpendicular al eje del punzón.',
      'No se introduce: la calcula el simulador con el formato y las dimensiones de la punta.', 'Presión de compactación = fuerza ÷ área.'),
    per: QD('Longitud del contorno de la cara de la punta.',
      'No se introduce: la calcula el simulador con el formato y las dimensiones de la punta.', 'Superficie de contacto del comprimido con la pared de la matriz = perímetro × altura de banda. Interviene en la fuerza de eyección.'),
    Rc: QD('Radio del arco de círculo con el que el simulador describe la copa sobre el eje menor de la punta.',
      'No se introduce: R = (W²/4 + c²) ÷ (2 × c), con W el eje menor (o el diámetro) y c la profundidad de la copa. Si el plano de la punta indica otro radio, la copa real no es un arco único (copa compuesta) y este valor es su equivalente.',
      'Dibujo del comprimido en alzado y en perfil.'),
    theta: QD('Ángulo entre la cara de la copa y el plano del borde de la punta, medido en el borde. Indica lo abrupta que es la unión entre la corona y la banda del comprimido.',
      'No se introduce: θ = 2 × arctan(2 × c ÷ W) para la copa de arco único.', 'Dibujo del comprimido. Una copa más profunda da un ángulo mayor y una distribución de tensiones menos uniforme.'),
    rSide: QD('Radio del arco de cada lado largo del contorno, centrado sobre el eje menor.', MED, 'Con el radio de extremo define el contorno, su área y su perímetro.'),
    rc: QD('Radio de los cuatro vértices del contorno. Si es igual a la mitad del eje menor, el contorno coincide con el tipo cápsula.', MED, 'Define el contorno, su área y su perímetro.'),
    modcap: QD('Radio del arco de cada extremo del contorno, centrado sobre el eje mayor.', MED, 'Con el radio lateral define el contorno, su área y su perímetro.'),
    camLaw: 'Ley con la que cada leva lleva el punzón de una cota a otra. La real es la del plano de leva del fabricante: elija la que corresponda. Sin ese dato se usa la cicloidal, ley estándar de movimiento entre dos detenciones sin saltos de aceleración (Norton, 2009). Solo afecta a la trayectoria fuera de los rodillos y a la velocidad del punzón inferior en la eyección.',
    arcs: 'Longitudes de arco medidas a centros de matriz, del plano de la comprimidora. Fijan en qué instante de la revolución ocurre cada movimiento de los punzones. Los valores iniciales son los de un ejemplo, no los de su máquina.',
    N: 'Dato de placa de la comprimidora. Con el radio del plato fija el paso entre matrices (2π·R / N) y la producción (N × rpm × 60).',
    fillCam: 'Profundidad a la que la leva de llenado baja el punzón inferior bajo el alimentador. Debe ser igual o mayor que la profundidad de llenado; el exceso de mezcla se devuelve al alimentador en la dosificación.',
    feeder: 'Tramo en el que la matriz queda abierta bajo el alimentador, medido como longitud de arco sobre la circunferencia de centros de matrices. Tiempo de llenado = longitud de arco / velocidad tangencial.',
    ej: 'Proyección de la rampa de eyección sobre el plato de la comprimidora, medida como longitud de arco sobre la circunferencia de centros de matrices. No es la longitud inclinada de la rampa. Tiempo de eyección = longitud de arco / velocidad tangencial.',
    off: 'Longitud de arco, a centros de matriz, entre el plano vertical del eje del rodillo superior y el del rodillo inferior de la misma estación. 0: los dos ejes están en el mismo plano vertical. Positivo: el rodillo inferior está más adelante en el sentido de giro, de modo que el punzón superior llega antes a su punto más bajo; negativo: al revés. Es un dato del plano de la comprimidora. Con desfase, la permanencia común de los dos punzones se acorta en esa longitud de arco, la consolidación termina con un solo punzón en movimiento y el recorrido bajo carga y el trabajo se reparten de forma desigual entre los dos punzones.',
    arc: 'Longitud de arco, sobre la circunferencia de centros de matrices, entre el eje del rodillo de precompresión y el eje del rodillo de compresión principal. Tiempo entre ambas compresiones = longitud de arco / velocidad tangencial.',
    fill: 'Posición del punzón inferior bajo la superficie del plato de la comprimidora al salir de la dosificación. Junto con la densidad aparente de la mezcla fija el peso.',
    off: 'Distancia entre el centro del núcleo ya posicionado y el eje de la matriz.',
    link: 'La fuerza y la profundidad del punzón inferior están ligadas. En «Dato de entrada» se elige cuál de las dos se introduce; la otra la calcula el simulador y su campo queda bloqueado. No se introduce ningún thickness. Cálculo: se busca la separación entre punzones a la que la presión de la mezcla, para el peso dosificado y su ley de compresibilidad, equilibra la fuerza. Profundidad del punzón inferior = penetración del punzón superior + thickness en matriz.',
    rho: 'Calculada: media armónica, ponderada en peso, de las densidades reales de los componentes. Experimental: valor medido por picnometría; si se introduce, sustituye a la calculada en todos los cálculos.',
    PyS: 'Presión de fluencia de Heckel a 0,033 mm/s de velocidad de punzón (Roberts y Rowe, 1985). Calculada: media armónica de los componentes ponderada por su fracción en volumen. Experimental: P<sub>y</sub> en matriz de la mezcla a baja velocidad (simulador de compactación o prensa instrumentada).',
    PyF: 'Presión de fluencia de Heckel a 300 mm/s (Roberts y Rowe, 1985). Calculada con la misma regla de mezcla. Si solo se introduce uno de los dos P<sub>y</sub> experimentales, el otro se escala para conservar el SRS calculado.',
    s0: 'Resistencia a la tracción extrapolada a porosidad cero: σ<sub>t</sub> = σ<sub>0</sub> × e^(−b × porosidad) (Ryshkewitch, 1953; Duckworth, 1953). Calculada: media geométrica de los componentes ponderada por su fracción en volumen. Experimental: ordenada en el origen de la regresión de ln σ<sub>t</sub> frente a la porosidad con comprimidos de la mezcla.',
    b: 'Pendiente de ln σ<sub>t</sub> frente a la porosidad (Ryshkewitch, 1953; Duckworth, 1953). Calculada: media de los componentes ponderada por su fracción en volumen. Experimental: pendiente de esa regresión con comprimidos de la mezcla.',
    E0: 'Módulo de Young extrapolado a porosidad cero. Calculado: media de las cotas de Voigt y de Reuss de los componentes, ponderadas por su fracción en volumen. Experimental: extrapolación de módulos medidos en compactos de distinta porosidad.',
    nu0: 'Coeficiente de Poisson extrapolado a porosidad cero. Calculado: media de los componentes ponderada por su fracción en volumen. Interviene en la presión radial. La pendiente con la porosidad es la del componente si la tiene (MCC: ajuste a Mitra et al., 2016) y la común en el resto.',
    DA: 'Fracción sólida en la ordenada en el origen de la recta de Heckel en matriz, D<sub>A</sub> = 1 − e<sup>−A</sup> (Heckel, 1961). Recoge la densificación por reordenamiento y fragmentación a baja presión y fija el término B de la ley de compresibilidad. Calculada: media de los componentes ponderada por su fracción en volumen; los componentes sin D<sub>A</sub> aportan la densidad relativa compactada de la mezcla (convención del simulador). Biblioteca: MCC 0,43 y lactosa atomizada 0,60 (Schönfeld et al., 2022). Experimental: ordenada de Heckel en matriz de la mezcla, o la ajustada con el perfil de compactación.',
    invb: 'Parámetro 1/b de la ecuación de Kawakita (Kawakita y Lüdde, 1971), en MPa. Klevan (2011) lo interpreta como la presión necesaria para iniciar la deformación del lecho. Si se introduce, sustituye a la presión característica de reordenamiento común en esta mezcla. Sin dato se usa la común.',
    flow: 'Peso de mezcla por unidad de tiempo que atraviesa el embudo (Ph. Eur. 2.9.16). Introduzca 0 si la mezcla no fluye.',
    ff: 'Cociente entre el peso de mezcla que entra realmente en la matriz y el que entraría solo por gravedad (ecuación de Beverloo) durante el paso bajo el alimentador. Recoge la succión del punzón inferior y la acción de las paletas; 1 = solo gravedad. Jackson et al. (2007) indican que, al extrapolar ensayos de llenado por gravedad a una comprimidora rotativa, la eficiencia de llenado se subestimó en un factor aproximado de 2. Determinación: suba la velocidad hasta que el peso del comprimido empiece a bajar; a esa velocidad, factor = peso requerido / (caudal por la matriz × tiempo de llenado).' + DEF('ff'),
    mu: 'Relación entre la tensión de cizalla y la presión radial en la pared de la matriz. Interviene en la fuerza de eyección y en la fuerza transmitida al punzón inferior. Determinación: con matriz instrumentada (Cunningham et al., 2004) o, sin ella, con la fuerza de eyección experimental de la tabla «Comprimidos/núcleos»: el simulador calibra μ con ella y este campo queda bloqueado.' + DEF('mu'),
    lambda: 'Reparto de la carga entre la columna del núcleo y la cubierta lateral: 0 = sin flujo lateral de la mezcla (la carga se concentra sobre el núcleo); 1 = presión uniforme. Se determina con medidas de densidad de la cubierta.' + DEF('lambda'),
    Pr: 'Presión a la que se agota el reordenamiento de las partículas al inicio de la compresión. Interviene en la curva de compresibilidad a baja presión. Se aplica a las mezclas sin 1/b de Kawakita experimental.' + DEF('Pr'),
    bE: 'Rapidez con la que el módulo de Young disminuye al aumentar la porosidad (exponente de Spriggs). Interviene en la recuperación elástica. Se determina midiendo el módulo de comprimidos de distinta porosidad.' + DEF('bE'),
    cNu: 'Disminución del coeficiente de Poisson al aumentar la porosidad, ν = ν0·(1 − c·ε). Interviene en la presión radial. Se aplica a los componentes sin pendiente propia.' + DEF('cNu'),
    phiK: 'Fracción de la presión que se relaja durante la permanencia por cada unidad de SRS. Se determina con la caída de fuerza durante la permanencia en una prensa instrumentada.' + DEF('phiK'),
    tauR: 'Tiempo característico de la relajación de la presión durante la permanencia.' + DEF('tauR'),
    kv: 'Parte de la recuperación elástica que aparece de forma diferida tras el despegue del punzón superior, proporcional al SRS.' + DEF('kv'),
    tauRec: 'Tiempo característico de la recuperación elástica diferida.' + DEF('tauRec'),
    xp: 'Una fila por nivel de fuerza: fuerza de compresión, peso, altura y resistencia a la ruptura de comprimidos de esta mezcla sola, fabricados con el tooling y la comprimidora de los datos de entrada. El diámetro (o la anchura) medido y la velocidad son opcionales: vacíos, se toman la sección nominal de la matriz y la velocidad actual. Con tres o más niveles de fuerza, σ<sub>0</sub>, b y la presión de fluencia del modelo se sustituyen por los ajustados. La sensibilidad a la velocidad solo se mide con perfiles a dos velocidades (Roberts y Rowe, 1985).'
  };
  const ref = p => { const [a, k] = p.split('.'), m = /^L(\d)?$/.exec(a); return [m ? S.layers[m[1] != null ? +m[1] : S.ui.layer] : S[a], k]; };
  const getP = p => { const [o, k] = ref(p); return o[k]; };
  const setP = (p, v) => { const [o, k] = ref(p); o[k] = v; };

  const ib = (p, id) => `<button type="button" class="ib" data-h="${p}" aria-expanded="${HOPEN.has(p)}" aria-controls="h-${id}" aria-label="Qué es y cómo se determina">i</button>`;
  const hint = (p, id, h) => `<p class="hint" id="h-${id}" ${HOPEN.has(p) ? '' : 'hidden'}>${h}</p>`;
  function fld([p, lab, u, step, o = {}]) {
    if (o.show && !o.show()) return '';
    const id = 'f-' + p.replace('.', '-'), v = getP(p);
    const dk = o.k ? `<span class="dk" aria-hidden="true">${o.k}</span>` : '';
    const hb = o.h ? ib(p, id) : '', hp = o.h ? hint(p, id, o.h) : '';
    if (o.opts) return `<div class="fld sel"><div class="lb"><label for="${id}">${dk}${lab}</label>${hb}</div><select id="${id}" data-p="${p}">${o.opts.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>${hp}`;
    const std = !!(o.std && o.std()), locked = !!o.calc || std || !!(o.lock && o.lock()) || (!!o.link && ctlOf(o.link[0]) !== o.link[1]);
    const lb = `<div class="lb"><label for="${id}">${dk}${lab}</label>${hb}<span class="tag">${std ? 'estándar' : o.tag ? o.tag() : ''}</span></div>`;
    if (locked) return `<div class="fld">${lb}<output class="lk" id="${id}" data-cv="${p}"></output><span class="u">${u}</span></div>${hp}`;
    const val = o.def ? (v ?? AUTO[o.def]) : o.opt ? (Number.isFinite(v) ? v : '') : (v ?? '');
    return `<div class="fld">${lb}<input id="${id}" data-p="${p}" type="number" step="${step}" value="${val}"${o.def ? ` data-def="${o.def}" min="0"` : ''}${o.opt ? ` data-opt="${o.opt}" min="0"` : ''}><span class="u">${u}</span></div>${hp}`;
  }
  const lockRow = (lab, cv, u, tip) => `<div class="fld"><div class="lb"><span class="lt"${tip ? ` data-tip="${tip}" tabindex="0"` : ''}>${lab}</span></div><output class="lk" data-cv="${cv}"></output><span class="u">${u}</span></div>`;
  const ltabs = () => (nLayers() > 1 ? `<div class="ltabs">${Array.from({ length: nLayers() }, (_, i) => `<button type="button" data-layer="${i}" aria-pressed="${i === S.ui.layer}">${layerName(i)}</button>`).join('')}</div>` : '');

  function gMaq() {
    return [
      ['m.R', 'Radio del plato de la comprimidora (a centros de matriz)', 'mm', 1], ['m.N', 'Número de estaciones', '–', 1, { h: H.N }],
      ['m.pitch', 'Longitud de arco entre centros de matrices adyacentes (paso)', 'mm', 0.01, { calc: 1 }],
      ['m.rpm', 'Velocidad angular del plato de la comprimidora', 'rpm', 1],
      ['m.vTan', 'Velocidad tangencial (a centros de matriz)', 'm/s', 0.001, { calc: 1 }],
      ['m.output', 'Producción (estaciones × rpm × 60)', '/h', 1, { calc: 1 }],
      ['m.DrPreU', 'Ø rodillo superior de precompresión', 'mm', 1], ['m.DrPreL', 'Ø rodillo inferior de precompresión', 'mm', 1],
      ['m.DrMainU', 'Ø rodillo superior de compresión principal', 'mm', 1], ['m.DrMainL', 'Ø rodillo inferior de compresión principal', 'mm', 1],
      ['m.offPre', 'Desfase entre los ejes de los rodillos superior e inferior de precompresión', 'mm', 0.5, { h: H.off }],
      ['m.offMain', 'Desfase entre los ejes de los rodillos superior e inferior de compresión principal', 'mm', 0.5, { h: H.off }],
      ['m.Hup', 'Elevación máxima de la cara de la punta del punzón superior sobre el plato', 'mm', 0.5],
      ['m.fillCam', 'Profundidad de la leva de llenado (sobrellenado)', 'mm', 0.5, { h: H.fillCam }],
      ['m.feederLen', 'Longitud de arco de la abertura del alimentador', 'mm', 1, { h: H.feeder }],
      ['m.ff', 'Factor de llenado respecto al flujo por gravedad', '–', 0.1, { def: 'ff', h: H.ff }],
      ['m.ejCamLen', 'Longitud de arco de la leva de eyección', 'mm', 1, { h: H.ej }],
      ['m.arcPreMain', 'Longitud de arco entre los ejes de los rodillos de precompresión y de compresión principal', 'mm', 1, { h: H.arc }],
      ['m.arcFillCam', 'Longitud de arco de la leva de llenado (bajada del punzón inferior)', 'mm', 1, { h: H.arcs }],
      ['m.arcDose', 'Longitud de arco de la leva de dosificación (subida a la profundidad de llenado)', 'mm', 1],
      ['m.arcFeedRoll', 'Longitud de arco entre el final del alimentador y el eje del rodillo siguiente', 'mm', 1],
      ['m.arcRollNext', 'Longitud de arco entre el eje de un rodillo y el inicio de la estación siguiente', 'mm', 1],
      ['m.arcUpDown', 'Longitud de arco de la leva de bajada del punzón superior', 'mm', 1],
      ['m.arcUpUp', 'Longitud de arco de la leva de subida del punzón superior', 'mm', 1],
      ['m.camLaw', 'Ley de movimiento de las levas', '', null, { opts: Object.keys(E.CAMLAWS).map(k => [k, E.CAMLAWS[k].n]), h: H.camLaw }]].map(fld).join('');
  }
  function gTool() {
    const rd = S.t.shape === 'round';
    return '<figure class="fig pf"><svg id="punchFig" role="img" aria-label="Sección del punzón con las cotas A, B, C, D y E"></svg><figcaption>Sección del punzón superior. Las letras identifican los campos. Cabeza y punta, a escala con las cotas introducidas; el cuerpo, no.</figcaption></figure>'
      + [['t.type', 'Tipo de tooling', '', null, { opts: Object.keys(TOOLS).map(k => [k, k]), h: H.toolType }],
        ['t.headD', 'Ø exterior de la cabeza', 'mm', 0.01, { k: 'A', std: () => isStd('headD'), tag: () => planTag('headD'), h: H.headD }],
        ['t.flatD', 'Ø del plano de la cabeza', 'mm', 0.01, { k: 'B', std: () => isStd('flatD'), tag: () => planTag('flatD'), h: H.flatD }],
        ['t.headR', 'Radio de la cabeza', 'mm', 0.005, { k: 'C', std: () => isStd('headR'), tag: () => planTag('headR'), h: H.headR }],
        ['t.shape', 'Formato de la punta', '', null, { opts: SHAPES, h: H.shape }],
        ['t.Dmaj', 'Eje mayor de la punta', 'mm', 0.1, { show: () => !rd, h: H.tipL }],
        ['t.Dmin', rd ? 'Ø de la punta' : 'Eje menor de la punta', 'mm', 0.1, { k: 'D', h: rd ? H.tipD : H.tipW }],
        ['t.rc', 'Radio de esquina', 'mm', 0.1, { show: () => S.t.shape === 'oblong', h: H.rc }],
        ['t.rEnd', 'Radio de extremo', 'mm', 0.1, { show: () => S.t.shape === 'modcap', h: H.modcap }],
        ['t.rSide', 'Radio lateral', 'mm', 0.5, { show: () => S.t.shape === 'modcap', h: H.rSide }],
        ['t.cup', 'Profundidad de la copa', 'mm', 0.05, { k: 'E', h: H.cup }],
        ['t.area', 'Área de la cara de la punta', 'mm²', 0.01, { calc: 1, h: H.area }],
        ['t.per', 'Perímetro de la cara de la punta', 'mm', 0.01, { calc: 1, h: H.per }],
        ['t.Rc', 'Radio de la copa', 'mm', 0.01, { calc: 1, h: H.Rc }],
        ['t.theta', 'Ángulo de la copa en el borde', '°', 0.1, { calc: 1, h: H.theta }]].map(fld).join('')
      + '<figure class="fig"><svg id="tabFig" role="img" aria-label="Comprimido previsto: planta, alzado y perfil con sus cotas"></svg><figcaption id="tabCap"></figcaption></figure>';
  }
  function gCpp() {
    const n = nLayers(); let h = '<h4 class="sub">Llenado</h4>';
    const F = [];
    if (S.mode === 'tit') F.push(['L0.fillDepth', 'Profundidad de llenado del primer lecho de la cubierta', 'mm', 0.1, { h: H.fill }],
      ['L0.tampF', 'Fuerza de apisonado (tamping) del primer lecho', 'kN', 0.1],
      ['c.offset', 'Excentricidad radial del núcleo posicionado', 'mm', 0.05, { h: H.off }],
      ['c.fill2', 'Profundidad de llenado tras posicionar el núcleo', 'mm', 0.1]);
    else for (let i = 0; i < n; i++) {
      const s = n > 1 ? `, capa ${i + 1}` : '';
      F.push([`L${i}.fillDepth`, `Profundidad de llenado${s}`, 'mm', 0.1, i === 0 ? { h: H.fill } : {}]);
      if (i < n - 1) F.push([`L${i}.tampF`, `Fuerza de apisonado (tamping)${s}`, 'kN', 0.1]);
    }
    h += F.map(fld).join('');
    const stage = (st, name, fk, pk, dk, fs) => `<h4 class="sub">${name}</h4>
      <div class="fld segrow"><div class="lb"><span class="lt">Dato de entrada</span>${ib('ctl.' + st, 'ctl-' + st)}</div><div class="seg" data-ctl="${st}" role="group" aria-label="Dato de entrada de ${name.toLowerCase()}"><button type="button" data-v="force" aria-pressed="${ctlOf(st) === 'force'}">Fuerza</button><button type="button" data-v="pos" aria-pressed="${ctlOf(st) === 'pos'}">Profundidad</button></div></div>${hint('ctl.' + st, 'ctl-' + st, H.link)}`
      + [[fk, 'Fuerza', 'kN', fs, { link: [st, 'force'] }], [pk, 'Penetración del punzón superior', 'mm', 0.05], [dk, 'Profundidad del punzón inferior', 'mm', 0.05, { link: [st, 'pos'] }]].map(fld).join('');
    return h + stage('pre', 'Precompresión', 'm.preF', 'm.prePenU', 'm.preDepthL', 0.1) + stage('main', 'Compresión principal', 'm.mainF', 'm.mainPenU', 'm.mainDepthL', 0.5);
  }
  const CPROPS = [['rho', 'ρ real (g/cm³)', 0.01], ['PyS', 'P<sub>y</sub> lento (MPa)', 1], ['PyF', 'P<sub>y</sub> rápido (MPa)', 1], ['s0', 'σ<sub>0</sub> (MPa)', 0.5], ['b', 'b de Ryshkewitch', 0.5], ['E0', 'E<sub>0</sub> (GPa)', 0.5], ['nu', 'ν', 0.01], ['cNu', 'Pendiente de ν con la porosidad (vacío: común)', 0.05], ['DA', 'D<sub>A</sub>, ordenada de Heckel (vacío: sin dato)', 0.01], ['Tm', 'T de fusión (°C)', 1]];
  const OVS = [['PyS', 'P<sub>y</sub> a 0,033 mm/s (lento)', 'MPa', 1, 0], ['PyF', 'P<sub>y</sub> a 300 mm/s (rápido)', 'MPa', 1, 0],
    ['s0', 'σ<sub>0</sub>, resistencia a la tracción a porosidad cero', 'MPa', 0.5, 1], ['b', 'b de Ryshkewitch', '–', 0.5, 1],
    ['E0', 'E<sub>0</sub>, módulo de Young a porosidad cero', 'GPa', 0.5, 1], ['nu0', 'ν<sub>0</sub>, coeficiente de Poisson a porosidad cero', '–', 0.01, 2],
    ['DA', 'D<sub>A</sub>, ordenada de Heckel en matriz (fracción sólida)', '–', 0.01, 3], ['invb', '1/b de Kawakita: presión de reordenamiento', 'MPa', 0.5, 1]];
  function gForm() {
    const i = S.ui.layer, ly = S.layers[i];
    let h = ltabs() + '<h4 class="sub">Composición</h4><div class="cmp"><div class="cr hd" aria-hidden="true"><span>Componente</span><span>% p/p</span><span></span><span></span></div>';
    ly.comps.forEach((c, k) => {
      const open = S.ui.comp === `${i},${k}`;
      h += `<div class="cr"><input aria-label="Nombre del componente ${k + 1}" data-c="${i},${k},name" value="${esc(c.name)}"><input aria-label="Porcentaje en peso de ${esc(c.name)}" type="number" step="0.5" min="0" data-c="${i},${k},w" value="${c.w}">
        <button type="button" class="icb" data-cx="${i},${k}" aria-expanded="${open}" aria-label="Propiedades de ${esc(c.name)}" title="Propiedades del componente">${open ? '▴' : '▾'}</button><button type="button" class="icb" data-del="${i},${k}" aria-label="Quitar ${esc(c.name)}" title="Quitar">×</button></div>`;
      if (open) h += `<div class="cp">${CPROPS.map(([key, lab, st]) => `<label>${lab}<input type="number" step="${st}" data-c="${i},${k},${key}" value="${c[key] ?? ''}"></label>`).join('')}<label class="ck"><input type="checkbox" data-c="${i},${k},lub" ${c.lub ? 'checked' : ''}>Lubricante</label><label class="ck" title="Principio activo o excipiente funcional: las propuestas de formulación de la pestaña «Mezcla» no cambian su porcentaje"><input type="checkbox" data-c="${i},${k},fix" ${c.fix ? 'checked' : ''}>Fracción fija</label></div>`;
    });
    h += `<div class="cr tot"><span class="lt">Suma</span><output data-cv="b.sum"></output><span></span><span></span></div></div>
      <div class="row"><select id="addLib" aria-label="Componente de la biblioteca">${Object.keys(LIB).map(k => `<option>${esc(k)}</option>`).join('')}</select><button type="button" class="btn ghost small" data-add="${i}">Añadir</button></div>
      <h4 class="sub">Propiedades de la mezcla</h4>
      <div class="fld pair hd" aria-hidden="true"><span></span><span>Calculada</span><span>Experimental</span><span></span></div>
      <div class="fld pair"><div class="lb"><label for="f-L-rhoTrue">Densidad real</label>${ib('L.rhoTrue', 'f-L-rhoTrue')}<span class="tag"></span></div><output class="lk" data-cv="b.rhoMix"></output><input id="f-L-rhoTrue" data-p="L.rhoTrue" data-opt="1" type="number" step="0.01" min="0" value="${ly.rhoTrue > 0 ? ly.rhoTrue : ''}"><span class="u">g/cm³</span></div>${hint('L.rhoTrue', 'f-L-rhoTrue', H.rho)}`;
    for (const [k, lab, u, st] of OVS) {
      const id = 'ov-' + k, v = ly.ov && ly.ov[k];
      h += `<div class="fld pair"><div class="lb"><label for="${id}">${lab}</label>${ib('ov.' + k, id)}<span class="tag" id="tg-${id}"></span></div><output class="lk" data-cv="a.${k}"></output><input id="${id}" data-ov="${k}" type="number" step="${st}" min="0" value="${v > 0 ? v : ''}"><span class="u">${u}</span></div>${hint('ov.' + k, id, H[k])}`;
    }
    h += lockRow('SRS, sensibilidad a la velocidad de deformación', 'b.SRS', '%', 'k:srs') + lockRow('Lubricante', 'b.lub', '%')
      + '<p class="note"><i class="key"></i>Valor experimental en uso: sustituye al calculado.</p>'
      + '<h4 class="sub">Comportamiento en compresión (común a todas las capas)</h4>'
      + [['a.Pr', 'Presión característica de reordenamiento', 'MPa', 0.5, { def: 'Pr', h: H.Pr }],
        ['a.bE', 'Sensibilidad del módulo elástico a la porosidad', '–', 0.1, { def: 'bE', h: H.bE }],
        ['a.cNu', 'Sensibilidad del coeficiente de Poisson a la porosidad', '–', 0.05, { def: 'cNu', h: H.cNu }],
        ['a.phiK', 'Fracción de tensión relajable por unidad de SRS', '–', 0.05, { def: 'phiK', h: H.phiK }],
        ['a.tauR', 'Constante de tiempo de relajación en la permanencia', 'ms', 0.5, { def: 'tauR', h: H.tauR }],
        ['a.kv', 'Ganancia de recuperación diferida por SRS', '–', 0.1, { def: 'kv', h: H.kv }],
        ['a.tauRec', 'Constante de tiempo de recuperación diferida', 'ms', 5, { def: 'tauRec', h: H.tauRec }],
        ['m.mu', 'Coeficiente de fricción comprimido–pared de la matriz (μ)', '–', 0.01, { def: 'mu', lock: () => S.x.Fej > 0, tag: () => (S.x.Fej > 0 ? 'calibrado con la fuerza de eyección experimental' : ''), h: H.mu }],
        ['c.lambda', 'Redistribución lateral de la mezcla (0 a 1)', '–', 0.05, { def: 'lambda', show: () => S.mode === 'tit', h: H.lambda }]].map(fld).join('');
    return h;
  }
  function gCqa() {
    let h = `<h4 class="sub">${S.mode === 'tit' ? 'Mezcla de la cubierta' : 'Mezcla'}</h4>${ltabs()}`
      + [['L.rhoB', 'Densidad aparente', 'g/cm³', 0.01], ['L.rhoTap', 'Densidad compactada', 'g/cm³', 0.01],
        ['L.d10', 'd10', 'µm', 1], ['L.d50', 'd50', 'µm', 1], ['L.d90', 'd90', 'µm', 1],
        ['L.flowGlass', 'Velocidad de flujo, embudo de vidrio (farmacopea)', 'g/s', 0.1, { h: H.flow }],
        ['L.flow25', 'Velocidad de flujo, embudo de acero, boquilla de 25 mm', 'g/s', 0.5],
        ['L.flow15', 'Velocidad de flujo, embudo de acero, boquilla de 15 mm', 'g/s', 0.5],
        ['L.flow10', 'Velocidad de flujo, embudo de acero, boquilla de 10 mm', 'g/s', 0.1],
        ['L.moist', 'Contenido de humedad', '%', 0.1]].map(fld).join('')
      + lockRow('Índice de Carr', 'q.carr', '%') + lockRow('Fluidez según el índice de Carr', 'q.cls', '') + lockRow('Índice de Hausner', 'q.hausner', '–') + lockRow('Span, (d90 − d10) ÷ d50', 'q.span', '–')
      + lockRow('Diámetro de Sauter estimado (d32)', 'q.d32', 'µm') + lockRow('Constante C de Beverloo', 'q.C', '–') + lockRow('Orificio mínimo de flujo', 'q.Dmin', 'mm')
      + lockRow('Caudal por gravedad a través de la matriz', 'q.Wdie', 'g/s') + lockRow('Consumo de mezcla de la comprimidora', 'q.need', 'g/s')
      + lockRow('Índice de llenado', 'q.FI', '–', 'x:fi:' + S.ui.layer) + lockRow(S.mode === 'tit' ? 'Peso de la cubierta' : nLayers() > 1 ? 'Peso de la capa' : 'Peso dosificado', 'q.mass', 'mg');
    if (S.mode === 'tit') h += '<h4 class="sub">Núcleo prefabricado (comprimido interior)</h4>'
      + [['c.D', 'Ø del núcleo', 'mm', 0.1], ['c.h', 'Altura del núcleo', 'mm', 0.05], ['c.mass', 'Peso del núcleo', 'mg', 1], ['c.rhoTrue', 'Densidad real del núcleo', 'g/cm³', 0.01],
        ['c.E', 'Módulo de Young del núcleo', 'GPa', 0.5], ['c.nu', 'Coeficiente de Poisson del núcleo', '–', 0.01], ['c.Pc0', 'Presión de compactación del núcleo', 'MPa', 5]].map(fld).join('');
    return h;
  }
  function gXp() {
    const i = S.ui.layer, ly = S.layers[i], xr = ly.xp && ly.xp.length ? ly.xp : [{}], rd = S.t.shape === 'round';
    const inp = (k, f, st, lab) => `<td><input type="number" min="0" step="${st}" aria-label="${lab}, fila ${k + 1}" data-xp="${i},${k},${f}" value="${Number.isFinite(xr[k][f]) ? xr[k][f] : ''}"></td>`;
    return `${ltabs()}<div class="row"><span class="lt">Perfil de compactación de ${nLayers() > 1 || S.mode === 'tit' ? esc(layerName(i).toLowerCase()) : 'la mezcla'}</span>${ib('xp', 'xp')}</div>${hint('xp', 'xp', H.xp)}
      <table class="xpt"><thead><tr><th>Fuerza (kN)</th><th>Peso (mg)</th><th>Altura (mm)</th><th>${rd ? 'Ø' : 'Anchura'} (mm)</th><th>Ruptura (N)</th><th>rpm</th><th class="c"></th></tr></thead><tbody>
      ${xr.map((r, k) => `<tr>${inp(k, 'F', 0.5, 'Fuerza de compresión')}${inp(k, 'm', 1, 'Peso')}${inp(k, 'h', 0.01, 'Altura')}${inp(k, 'd', 0.01, rd ? 'Diámetro' : 'Anchura')}${inp(k, 'Fb', 1, 'Resistencia a la ruptura')}${inp(k, 'rpm', 1, 'Velocidad')}<td class="c"><button type="button" class="icb" data-xpdel="${i},${k}" aria-label="Quitar la fila ${k + 1}" title="Quitar">×</button></td></tr><tr class="r2"><td colspan="7" id="xp-r-${k}"></td></tr>`).join('')}
      </tbody></table><div class="row"><button type="button" class="btn ghost small" data-xpadd="${i}">Añadir fila</button></div><div id="xpfit"></div>`;
  }
  function renderInputs() {
    if (S.ui.layer >= nLayers()) S.ui.layer = 0;
    const box = $('#inputs'), was = {}, sy = box.scrollTop; $$('details', box).forEach(d => { was[d.dataset.g] = d.open; });
    const G = [['maq', 'Comprimidora rotativa', gMaq, 1], ['tool', 'Tooling', gTool, 1], ['cpp', 'Parámetros críticos del proceso (CPPs)', gCpp, 1],
      ['form', 'Formulación y atributos críticos de material (CMAs)', gForm, 1], ['cqa', 'Atributos críticos de calidad (CQAs)', gCqa, 1], ['xp', 'Datos experimentales de compactación', gXp, 0]];
    box.innerHTML = G.map(([id, t, f, op]) => `<details ${(id in was ? was[id] : op) ? 'open' : ''} data-g="${id}"><summary>${t}</summary><div class="grp">${f()}</div></details>`).join('');
    box.scrollTop = sy;
    $$('#segMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.mode));
    if (R) syncForm();
  }

  /* Valores calculados o bloqueados que se muestran en el formulario: clave → texto */
  const cupGeo = g => { const c = Math.max(0, g.cup), b = g.W / 2; return { Rc: c > 0.005 ? (b * b + c * c) / (2 * c) : Infinity, th: 2 * Math.atan(c / b) * 180 / Math.PI }; };
  const LI = () => Math.min(S.ui.layer, R.nL - 1);
  const CV = {
    'm.pitch': () => nf(R.calc.pitch, 3), 'm.vTan': () => nf(R.calc.vTan, 3), 'm.output': () => nf(R.output, 0),
    't.area': () => nf(R.g.A, 2), 't.per': () => nf(R.g.per, 2),
    't.Rc': () => { const q = cupGeo(R.g); return Number.isFinite(q.Rc) ? nf(q.Rc, 2) : 'plana'; }, 't.theta': () => nf(cupGeo(R.g).th, 1),
    't.headD': () => nf(S.t.headD, 2), 't.flatD': () => nf(S.t.flatD, 3), 't.headR': () => nf(S.t.headR, 3),
    'sc.headD': () => nf(S.sc.headD, 2), 'sc.flatD': () => nf(S.sc.flatD, 3), 'sc.headR': () => nf(S.sc.headR, 3),
    'm.preF': () => nf(R.calc.preF, 2), 'm.mainF': () => nf(R.calc.mainF, 2), 'm.preDepthL': () => nf(R.calc.preDepthL, 3), 'm.mainDepthL': () => nf(R.calc.mainDepthL, 3),
    'm.mu': () => nf(R.mu, 3),
    'b.sum': () => nf(R.L[LI()].bl.sumW, 1) + ' %', 'b.rhoMix': () => nf(R.L[LI()].bl.rhoMix, 3), 'b.SRS': () => nf(R.L[LI()].bl.SRS, 1), 'b.lub': () => nf(R.L[LI()].bl.lub, 2),
    'a.PyS': () => nf(R.L[LI()].bl.auto.PyS, 0), 'a.PyF': () => nf(R.L[LI()].bl.auto.PyF, 0), 'a.s0': () => nf(R.L[LI()].bl.auto.s0, 1), 'a.b': () => nf(R.L[LI()].bl.auto.b, 1),
    'a.E0': () => nf(R.L[LI()].bl.auto.E0, 1), 'a.nu0': () => nf(R.L[LI()].bl.auto.nu0, 2),
    'a.DA': () => nf(R.L[LI()].bl.auto.DA, 3), 'a.invb': () => nf(R.adv.Pr, 1) + ' (común)',
    'q.carr': () => nf(R.L[LI()].fl.carr, 1), 'q.cls': () => R.L[LI()].fl.cls.toLowerCase(), 'q.hausner': () => nf(R.L[LI()].fl.hausner, 2), 'q.span': () => nf(R.L[LI()].fl.span, 2), 'q.d32': () => nf(R.L[LI()].fl.d32, 0),
    'q.C': () => nf(R.L[LI()].fl.C, 2), 'q.Dmin': () => nf(R.L[LI()].fl.Dmin, 1), 'q.Wdie': () => nf(R.L[LI()].Wdie, 1),
    'q.need': () => { const l = R.L[LI()]; return nf((R.core ? R.massOuter : l.mass * 1000) / 1000 * R.N * S.m.rpm / 60, 1); },
    'q.FI': () => nf(R.L[LI()].FI, 2), 'q.mass': () => { const l = R.L[LI()]; return nf(R.core ? R.massOuter : l.mass * 1000, 1); }
  };
  const fillCV = root => $$('[data-cv]', root).forEach(o => { const f = CV[o.dataset.cv]; if (f) o.textContent = f(); });
  function syncForm() {
    fillCV(document);
    const li = LI(), b = R.L[li].bl, ly = S.layers[li], ov = ly.ov || {};
    const rt = $('#f-L-rhoTrue'); if (rt) rt.classList.toggle('used', ly.rhoTrue > 0);
    for (const [k, , u, , dec] of OVS) {
      const inp = $('#ov-' + k), tg = $('#tg-ov-' + k); if (!inp) continue;
      const ex = ov[k] > 0, un = u === '–' ? '' : ' ' + u;
      const xk = !ex && b.xf && (k === 's0' || k === 'b' || k === 'DA' ? b.xf[k] > 0 : (k === 'PyS' || k === 'PyF') && b.xf.PyS > 0 && !(ov.PyS > 0 || ov.PyF > 0));
      inp.classList.toggle('used', ex);
      tg.textContent = xk ? `En uso: ${nf(b[k], dec)}${un}, de la regresión de los datos de compactación` : !ex && b.scaled[k] ? `En uso: ${nf(b[k], dec)}${un}, escalado con el otro Py para conservar el SRS calculado` : '';
    }
    const pf = $('#punchFig'); if (pf) { const q = punchFig(); pf.setAttribute('viewBox', q.vb); pf.innerHTML = q.inner; }
    const tf = $('#tabFig');
    if (tf) { const q = tabletFig(R.g, R.bandOut, { w: 372 }), cg = cupGeo(R.g); tf.setAttribute('viewBox', `0 0 ${q.w} ${q.h}`); tf.innerHTML = q.inner;
      $('#tabCap').textContent = `Comprimido previsto, a escala: planta${R.g.round ? ' y alzado' : ', alzado y perfil'}. Banda resaltada: altura de banda prevista fuera de la matriz, ${nf(R.bandOut, 2)} mm. `
        + (R.g.cup > 0.005 ? `Copa: arco de círculo de radio ${nf(cg.Rc, 2)} mm y ángulo en el borde ${nf(cg.th, 1)}°.` : 'Caras planas.'); }
    syncXp();
  }
  function syncXp() {
    const li = LI(), fit = R.xfit && R.xfit[li], ly = S.layers[li], xr = ly.xp && ly.xp.length ? ly.xp : [{}];
    xr.forEach((r, k) => {
      const td = $('#xp-r-' + k); if (!td) return; const q = fit && fit.rows[k];
      td.className = q && !q.ok ? 'bad' : '';
      td.textContent = q && q.ok ? `Presión ${nf(q.P, 0)} MPa · fracción sólida ${nf(q.SF, 3)}${q.st ? ` · σt ${nf(q.st, 2)} MPa` : ''}` : q && q.why && (r.F > 0 || r.m > 0 || r.h > 0) ? dc(q.why) : '';
    });
    const el = $('#xpfit'); if (!el) return;
    let h = '';
    if (fit && fit.reg.n) {
      h += '<dl class="kv">';
      for (const g of fit.reg.groups) h += `<dt class="h">Heckel fuera de matriz · ${nf(g.rpm, 0)} rpm</dt>` + (g.heckel
        ? `<dt>P<sub>y</sub> = 1/k (IC 95 %: ${nf(g.heckel.lo, 0)} a ${Number.isFinite(g.heckel.hi) ? nf(g.heckel.hi, 0) : '∞'})</dt><dd>${nf(g.heckel.Py, 0)} MPa</dd><dt>R² · n</dt><dd>${nf(g.heckel.r2, 4)} · ${g.n}</dd>`
        : `<dd class="w">${g.n} fila(s) válida(s): se necesitan tres niveles de fuerza.</dd>`);
      const rd = fit.reg.rd;
      h += '<dt class="h">Ryshkewitch–Duckworth</dt>' + (rd
        ? `<dt>σ<sub>0</sub> (IC 95 %: ${nf(rd.s0Lo, 1)} a ${nf(rd.s0Hi, 1)})</dt><dd>${nf(rd.s0, 1)} MPa</dd><dt>b (IC 95 %: ${nf(rd.bLo, 2)} a ${nf(rd.bHi, 2)})</dt><dd>${nf(rd.b, 2)}</dd><dt>R² · n</dt><dd>${nf(rd.r2, 4)} · ${rd.n}</dd>`
        : '<dd class="w">Se necesitan tres filas con resistencia a la ruptura.</dd>');
      if (fit.DA) h += `<dt class="h">Ordenada de Heckel del modelo</dt><dt>D<sub>A</sub> ajustada con P<sub>y</sub>${fit.DA.n > 1 ? ` (media de ${fit.DA.n} velocidades)` : ''}</dt><dd>${nf(fit.DA.v, 3)}</dd>`;
      for (const q of fit.py) h += `<dt class="h">Presión de fluencia del modelo · ${nf(q.rpm, 0)} rpm</dt><dt>P<sub>y</sub> en matriz a ${nf(q.vp, 0)} mm/s de velocidad media de punzón</dt><dd>${nf(q.Py, 0)} MPa</dd><dt>R² · n</dt><dd>${nf(q.r2, 4)} · ${q.n}</dd>`;
      h += '<dt class="h">Sensibilidad a la velocidad (SRS)</dt>' + (fit.srs
        ? `<dt>Aumento de P<sub>y</sub> entre ${nf(fit.srs.vp0, 0)} y ${nf(fit.srs.vp1, 0)} mm/s</dt><dd>${nf(fit.srs.meas, 1)} %</dd><dt>SRS extrapolado a 0,033 y 300 mm/s</dt><dd>${nf(fit.srs.ref, 1)} %</dd>`
        : fit.srsLocal ? `<dt>Variación de P<sub>y</sub> entre ${nf(fit.srsLocal.vp0, 0)} y ${nf(fit.srsLocal.vp1, 0)} mm/s</dt><dd>${nf(fit.srsLocal.meas, 1)} %</dd><dd class="w">No extrapolable a 0,033 y 300 mm/s. SRS en uso: ${nf(R.L[li].bl.SRS, 1)} %.</dd>`
        : `<dd class="w">Sin medir: hacen falta perfiles a dos velocidades (Roberts y Rowe, 1985). SRS en uso: ${nf(R.L[li].bl.SRS, 1)} %.</dd>`);
      h += '</dl>';
    }
    if (fit && fit.notes.length) h += `<ul class="note">${fit.notes.map(n => `<li>${esc(dc(n))}</li>`).join('')}</ul>`;
    el.innerHTML = h;
  }

  /* ================= Dibujos del tooling ================= */
  function punchFig(T = S.t, Wtip = R.g.W) {
    const A = Math.max(1, +T.headD || 1), B = clamp(+T.flatD || 0, 0, A), C = Math.max(0.1, +T.headR || 0.1), Wt = Math.max(0.5, Wtip);
    const cx = 150, sc = 150 / Math.max(A, Wt), yF = 48, f1 = v => v.toFixed(1);
    const dx = Math.min((A - B) / 2, C), drop = C - Math.sqrt(Math.max(0, C * C - dx * dx));
    const xb = B / 2 * sc, xa = A / 2 * sc, xr = (B / 2 + dx) * sc, y1 = yF + drop * sc, y2 = y1 + 8, y3 = y2 + 10, bw = Math.max(0.76 * A, Wt) * sc / 2;
    const yB = y3 + 38, xt = Wt / 2 * sc, yS = yB + (xt < bw - 0.5 ? 8 : 0), yT = yS + 30, cu = Math.min(Math.max(0, +T.cup || 0) * sc, xt), rc = cu > 0.05 ? (xt * xt + cu * cu) / (2 * cu) : 0;
    const d = `M${f1(cx - xb)} ${yF}H${f1(cx + xb)}A${f1(C * sc)} ${f1(C * sc)} 0 0 1 ${f1(cx + xr)} ${f1(y1)}H${f1(cx + xa)}V${f1(y2)}L${f1(cx + bw)} ${f1(y3)}V${f1(yB)}L${f1(cx + xt)} ${f1(yS)}V${f1(yT)}`
      + (rc ? `A${f1(rc)} ${f1(rc)} 0 0 0 ${f1(cx - xt)} ${f1(yT)}` : `H${f1(cx - xt)}`)
      + `V${f1(yS)}L${f1(cx - bw)} ${f1(yB)}V${f1(y3)}L${f1(cx - xa)} ${f1(y2)}V${f1(y1)}H${f1(cx - xr)}A${f1(C * sc)} ${f1(C * sc)} 0 0 1 ${f1(cx - xb)} ${yF}Z`;
    const ph = Math.asin(dx / C) / 2, px = cx + (B / 2 + C * Math.sin(ph)) * sc, py = yF + C * (1 - Math.cos(ph)) * sc;
    const ln = (x1, ya, x2, yb, dash) => `<line x1="${f1(x1)}" y1="${f1(ya)}" x2="${f1(x2)}" y2="${f1(yb)}" stroke="var(--ink2)" stroke-width="1"${dash ? ' stroke-dasharray="2 2"' : ''}/>`;
    const bd = (x, y, k) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="8.5" fill="var(--hl)"/><text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" dominant-baseline="central" font-size="10.5" font-weight="700" fill="var(--hl-ink)">${k}</text>`;
    const tx = (x, y, s2) => `<text x="${x}" y="${f1(y)}" font-size="10.5" fill="var(--ink2)">${s2}</text>`;
    const xe = cx + Math.max(xt, bw) + 22, hh = yT + 34;
    return { vb: `0 0 300 ${f1(hh)}`, w: 300, h: hh, inner: `<path d="${d}" fill="var(--steel)" stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"/>`
      + ln(cx - xa, y1, cx - xa, 13, true) + ln(cx + xa, y1, cx + xa, 13, true) + ln(cx - xa, 16, cx + xa, 16) + bd(cx, 16, 'A')
      + ln(cx - xb, yF, cx - xb, 31, true) + ln(cx + xb, yF, cx + xb, 31, true) + ln(cx - xb, 34, cx + xb, 34) + bd(cx, 34, 'B')
      + ln(px, py, px, 34) + `<circle cx="${f1(px)}" cy="${f1(py)}" r="2" fill="var(--ink2)"/>` + bd(px, 34, 'C')
      + ln(cx - xt, yT, cx - xt, yT + 21, true) + ln(cx + xt, yT, cx + xt, yT + 21, true) + ln(cx - xt, yT + 18, cx + xt, yT + 18) + bd(cx, yT + 18, 'D')
      + ln(cx + xt, yT, xe, yT, true) + ln(cx, yT - cu, xe, yT - cu, true) + ln(xe - 5, yT - cu, xe - 5, yT) + bd(xe + 8, yT - cu / 2, 'E')
      + tx(6, yF + 10, 'Cabeza') + tx(6, (y3 + yB) / 2 + 4, 'Cuerpo') + tx(6, yT - 8, 'Punta') };
  }
  /* Comprimido en planta, alzado (vista sobre el eje menor) y perfil (vista sobre el eje mayor).
     Copa: arco de círculo sobre el eje menor; su profundidad a una distancia d del borde es
     √[R² − (W/2 − d)²] − (R − c). En el alzado de formas alargadas la corona es plana a más de W/2 del borde. */
  function tabletFig(g, band, o = {}) {
    const c = Math.max(0, g.cup), b = g.W / 2, { Rc, th } = cupGeo(g), two = !g.round, f1 = v => (Math.round(v * 10) / 10).toString();
    const dep = d => (c <= 0.005 ? 0 : d >= b ? c : Math.sqrt(Math.max(0, Rc * Rc - (b - d) * (b - d))) - (Rc - c));
    const bd = Math.max(0.05, band), thick = bd + 2 * c, Wv = o.w || 372, mL = 44, mR = two ? 14 : 124;
    const sc = Math.min((Wv - mL - mR) / g.L, two ? (Wv - mL - 132) / g.W : 99, o.max || 20);
    const pw = g.L * sc, ph = g.W * sc, eh = thick * sc;
    const x0 = two ? mL + Math.max(0, (Wv - mL - mR - pw) / 2) : mL + Math.max(0, (Wv - mL - mR - pw) / 2);
    const yP = 28, yE = yP + ph + 48, yS = yE + eh + 46, Hh = (two ? yS + eh : yE + eh) + 26;
    const ink2 = 'var(--ink2)', FS = 10.5;
    const ln = (x1, y1, x2, y2, o2 = {}) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${o2.c || ink2}" stroke-width="${o2.w || 1}"${o2.d ? ` stroke-dasharray="${o2.d}"` : ''}/>`;
    const tx = (x, y, t, o2 = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${o2.a || 'middle'}" font-size="${o2.fs || FS}"${o2.b ? ' font-weight="700"' : ''} fill="${o2.c || 'var(--ink)'}"${o2.r ? ` transform="rotate(-90 ${f1(x)} ${f1(y)})"` : ''}>${t}</text>`;
    const hdim = (xa, xb, y, t) => ln(xa, y, xb, y) + ln(xa, y - 3, xa, y + 3) + ln(xb, y - 3, xb, y + 3) + tx((xa + xb) / 2, y - 4, t);
    const vdim = (x, ya, yb, t, side) => ln(x, ya, x, yb) + ln(x - 3, ya, x + 3, ya) + ln(x - 3, yb, x + 3, yb) + (side === 'l' ? tx(x - 5, (ya + yb) / 2, t, { r: 1 }) : tx(x + 6, (ya + yb) / 2 + 3.5, t, { a: 'start' }));
    // planta
    const cxp = x0 + pw / 2, cyp = yP + ph / 2, q = g.q, rq = q.slice().reverse();
    const full = [...q.map(([x, y]) => [x, -y]), ...rq.map(([x, y]) => [-x, -y]), ...q.map(([x, y]) => [-x, y]), ...rq.map(([x, y]) => [x, y])];
    let s = `<path d="M${full.map(([x, y]) => `${f1(cxp + x * sc)} ${f1(cyp + y * sc)}`).join('L')}Z" fill="var(--surface2)" stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"/>`
      + ln(cxp - pw / 2 - 6, cyp, cxp + pw / 2 + 6, cyp, { c: 'var(--axis)', d: '6 2 1 2' }) + ln(cxp, cyp - ph / 2 - 6, cxp, cyp + ph / 2 + 6, { c: 'var(--axis)', d: '6 2 1 2' })
      + hdim(x0, x0 + pw, yP - 10, g.round ? `Ø ${nf(g.W, 2)}` : `Longitud ${nf(g.L, 2)}`) + (two ? vdim(x0 - 12, yP, yP + ph, `Anchura ${nf(g.W, 2)}`, 'l') : '')
      + tx(cxp, yP + ph + 16, 'Planta', { b: 1, c: ink2 });
    // alzado (vista sobre el eje menor) y perfil (vista sobre el eje mayor)
    const view = (yT, w, depAt, name) => {
      const n = 48, top = [], bot = [], yb0 = yT + c * sc, yb1 = yb0 + bd * sc;
      for (let i = 0; i <= n; i++) { const u = -w / 2 + w * i / n, d = depAt(u) * sc; top.push([x0 + (w / 2 + u) * sc, yb0 - d]); bot.push([x0 + (w / 2 + u) * sc, yb1 + d]); }
      const P = top.concat(bot.reverse());
      return `<rect x="${f1(x0)}" y="${f1(yb0)}" width="${f1(w * sc)}" height="${f1(bd * sc)}" fill="var(--hl)" opacity=".8"/>`
        + `<path d="M${P.map(p => `${f1(p[0])} ${f1(p[1])}`).join('L')}Z" fill="none" stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="round"/>`
        + ln(x0, yb0, x0 + w * sc, yb0, { c: 'var(--ink)', w: 0.8 }) + ln(x0, yb1, x0 + w * sc, yb1, { c: 'var(--ink)', w: 0.8 })
        + tx(x0 + w * sc / 2, yT + eh + 16, name, { b: 1, c: ink2 });
    };
    s += view(yE, g.L, u => dep(Math.min(b, g.L / 2 - Math.abs(u))), 'Alzado') + vdim(x0 - 12, yE, yE + eh, `Altura ${nf(thick, 2)}`, 'l');
    if (two) s += view(yS, g.W, u => dep(b - Math.abs(u)), 'Perfil');
    // cotas de la banda, de la copa y del ángulo en el borde, sobre la última vista
    const yT = two ? yS : yE, xr = x0 + (two ? g.W : g.L) * sc, yb0 = yT + c * sc, yb1 = yb0 + bd * sc, we = (two ? g.W : g.L) * sc;
    s += vdim(xr + 10, yb0, yb1, `Banda ${nf(bd, 2)}`, 'r');
    if (c > 0.005) {
      s += ln(xr - we / 2, yT, xr + 30, yT, { d: '2 2' }) + ln(xr + 26, yT, xr + 26, yb0) + ln(xr + 23, yT, xr + 29, yT) + ln(xr + 23, yb0, xr + 29, yb0) + tx(xr + 33, yT + 3.5, `Copa ${nf(c, 2)}`, { a: 'start' });
      const t = th * Math.PI / 180, len = Math.min(40, we * 0.45), ra = Math.min(26, len * 0.7);
      s += ln(xr, yb0, xr - len * Math.cos(t), yb0 - len * Math.sin(t), { c: 'var(--s2)', w: 1.5 })
        + `<path d="M${f1(xr - ra)} ${f1(yb0)}A${f1(ra)} ${f1(ra)} 0 0 1 ${f1(xr - ra * Math.cos(t))} ${f1(yb0 - ra * Math.sin(t))}" fill="none" stroke="var(--s2)" stroke-width="1.2"/>`
        + tx(xr + 16, yb1 + c * sc + 4, `Ángulo θ ${nf(th, 1)}°`, { a: 'start', c: 'var(--s2)', b: 1 }) + tx(xr + 16, yb1 + c * sc + 17, `Radio ${nf(Rc, 2)}`, { a: 'start', c: 'var(--s2)', b: 1 });
    }
    return { w: Wv, h: Hh, inner: s };
  }

  /* ================= Gráficos ================= */
  const CH = {}; let chN = 0;
  function ticks(a, b, n = 5) {
    const span = (b - a) || 1, s0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(s0))), e = s0 / mag;
    const step = (e < 1.5 ? 1 : e < 3.5 ? 2 : e < 7.5 ? 5 : 10) * mag, t = [];
    for (let x = Math.ceil(a / step - 1e-9) * step; x <= b + step * 1e-6; x += step) t.push(+x.toPrecision(10));
    return { t, d: Math.max(0, -Math.floor(Math.log10(step) + 1e-9)) };
  }
  // o.inleg: la leyenda se dibuja dentro del SVG (exportación a imagen)
  function chartParts(o) {
    const id = 'c' + (chN++), W = o.w || 560, H = o.h || 300, hasSc = !!(o.scatter && o.scatter.length);
    const items = o.series.length > 1 || hasSc ? o.series.map(s => ({ n: s.name, c: s.c, dash: s.dash })).concat(hasSc ? [{ n: 'Datos experimentales', pt: true }] : []) : [];
    let lg = '', lgH = 0;
    if (o.inleg && items.length) {
      let x = 58, y = 13;
      for (const it of items) { const w = 26 + it.n.length * 6.1 + 14; if (x + w > W - 8 && x > 58) { x = 58; y += 15; }
        lg += (it.pt ? `<circle cx="${x + 9}" cy="${y - 3.5}" r="4" fill="none" stroke="var(--ink)" stroke-width="1.8"/>` : `<line x1="${x}" x2="${x + 18}" y1="${y - 3.5}" y2="${y - 3.5}" stroke="${it.c}" stroke-width="2"${it.dash ? ' stroke-dasharray="5 4"' : ''}/>`) + `<text x="${x + 24}" y="${y}">${esc(it.n)}</text>`; x += w; }
      lgH = y + 8;
    }
    const m = { l: 58, r: 16, t: (o.bands ? 26 : 12) + lgH, b: 44 };
    const xs = [], ys = [];
    o.series.forEach(s => s.pts.forEach(p => { if (Number.isFinite(p[0]) && Number.isFinite(p[1])) { xs.push(p[0]); ys.push(p[1]); } }));
    if (!xs.length) { xs.push(0, 1); ys.push(0, 1); }
    let x0 = o.x0 ?? Math.min(...xs), x1 = o.x1 ?? Math.max(...xs), y0 = o.y0 ?? Math.min(0, ...ys), y1 = o.y1 ?? Math.max(...ys);
    if (x1 <= x0) x1 = x0 + 1; if (y1 <= y0) y1 = y0 + 1;
    if (o.y1 == null) y1 += (y1 - y0) * 0.07; if (o.y0 == null && y0 < 0) y0 -= (y1 - y0) * 0.05;
    const X = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), Y = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
    const tx = ticks(x0, x1, W < 420 ? 4 : 6), ty = ticks(y0, y1, 5);
    let g = lg;
    for (const b of (o.bands || [])) {
      const a = Math.max(x0, b.x0), c = Math.min(x1, b.x1); if (c <= a) continue;
      const wpx = X(c) - X(a), lab = b.label && b.label.length * 6.2 <= wpx + 14 ? b.label : (b.short && b.short.length * 6.2 <= wpx + 14 ? b.short : '');
      g += `<rect x="${X(a)}" y="${m.t}" width="${wpx}" height="${H - m.t - m.b}" fill="var(--band)" opacity="${b.o || 1}"/>` + (lab ? `<text x="${(X(a) + X(c)) / 2}" y="${m.t - 8}" text-anchor="middle">${lab}</text>` : '');
    }
    for (const t of ty.t) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--grid)"/><text class="num" x="${m.l - 7}" y="${Y(t) + 3.5}" text-anchor="end">${nf(t, ty.d)}</text>`;
    for (const t of tx.t) g += `<line x1="${X(t)}" x2="${X(t)}" y1="${H - m.b}" y2="${H - m.b + 4}" stroke="var(--axis)"/><text class="num" x="${X(t)}" y="${H - m.b + 16}" text-anchor="middle">${nf(t, tx.d)}</text>`;
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(Math.max(y0, 0))}" y2="${Y(Math.max(y0, 0))}" stroke="var(--axis)"/>`;
    for (const k of (o.marks || [])) if (k.x >= x0 && k.x <= x1) { const r = X(k.x) + 8 + k.label.length * 6.6 > W - 1;
      g += `<line x1="${X(k.x)}" x2="${X(k.x)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink2)" stroke-dasharray="3 3"/><text class="lab" x="${X(k.x) + (r ? -4 : 4)}" y="${m.t + 11 + (k.dy || 0)}" text-anchor="${r ? 'end' : 'start'}" paint-order="stroke" stroke="var(--surface)" stroke-width="3" stroke-linejoin="round">${k.label}</text>`; }
    const dotBoxes = (o.dots || []).filter(q => Number.isFinite(q.y) && q.label).map(q => { const w = q.label.length * 6.6, x = X(q.x) + (q.left ? -8 - w : 8), y = Y(q.y) + (q.up ? -8 : 14); return [x - 4, y - 13, x + w + 4, y + 5]; });
    for (const k of (o.hlines || [])) if (k.y >= y0 && k.y <= y1) {
      const w = k.label.length * 6.6, bx = [W - m.r - 4 - w, Y(k.y) - 16, W - m.r - 4, Y(k.y)], hit = dotBoxes.some(d => d[0] < bx[2] && d[2] > bx[0] && d[1] < bx[3] && d[3] > bx[1]);
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(k.y)}" y2="${Y(k.y)}" stroke="var(--ink2)" stroke-dasharray="3 3"/><text class="lab" x="${hit ? m.l + 5 : W - m.r - 4}" y="${Y(k.y) - 4}" text-anchor="${hit ? 'start' : 'end'}">${k.label}</text>`; }
    g += `<clipPath id="cp-${id}"><rect x="${m.l}" y="${m.t - 1}" width="${W - m.l - m.r}" height="${H - m.t - m.b + 2}"/></clipPath><g clip-path="url(#cp-${id})">`;
    o.series.forEach(s => {
      const d = s.pts.filter(p => Number.isFinite(p[1])).map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
      g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="5 4" opacity=".8"' : ''}/>`;
    });
    g += '</g>';
    for (const q of (o.scatter || [])) g += `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="4" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>`;
    for (const p of (o.dots || [])) if (Number.isFinite(p.y)) g += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5" fill="${p.c || 'var(--ink)'}" stroke="var(--surface)" stroke-width="2"/>${p.label ? `<text class="lab" x="${X(p.x) + (p.left ? -8 : 8)}" y="${Y(p.y) + (p.up ? -8 : 14)}" text-anchor="${p.left ? 'end' : 'start'}">${p.label}</text>` : ''}`;
    g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">${o.xl}</text><text transform="translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${o.yl}</text>`;
    if (!o.inleg) { g += '<circle class="hv" r="4.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2" visibility="hidden"/>'; CH[id] = { o, X, Y, W, H }; }
    const leg = items.length ? `<div class="legend">${items.map(it => (it.pt ? '<span><i class="pt"></i>Datos experimentales</span>' : `<span><i class="${it.dash ? 'dash' : ''}" style="--c:${it.c}"></i>${esc(it.n)}</span>`)).join('')}</div>` : '';
    return { id, W, H, leg, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.title)}">${g}</svg>` };
  }
  function chart(o) {
    const p = chartParts(o);
    return `<figure class="chart" data-id="${p.id}"><figcaption${o.tip ? ` data-tip="${o.tip}" tabindex="0"` : ''}>${o.title}</figcaption>${p.leg}<div class="plot">${p.svg}<div class="tip" hidden></div></div></figure>`;
  }
  function bindCharts(el) {
    $$('figure.chart[data-id]', el).forEach(f => {
      const c = CH[f.dataset.id]; if (!c || f.dataset.bound) return; f.dataset.bound = '1';
      const svg = $('svg', f), tip = $('.tip', f), hv = $('.hv', f);
      const move = e => {
        const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * c.W, py = (e.clientY - r.top) / r.height * c.H;
        let best = null;
        c.o.series.concat(c.o.scatter && c.o.scatter.length ? [{ name: 'Dato experimental', pts: c.o.scatter.map(q => [q.x, q.y]) }] : []).forEach(s => s.pts.forEach(p => { const dx = c.X(p[0]) - px, dy = c.Y(p[1]) - py, d = dx * dx + dy * dy * 0.25; if (!best || d < best.d) best = { d, p, s }; }));
        if (!best) return;
        const cx = c.X(best.p[0]), cy = c.Y(best.p[1]);
        hv.setAttribute('cx', cx); hv.setAttribute('cy', cy); hv.setAttribute('visibility', 'visible');
        tip.hidden = false; tip.style.left = clamp(cx / c.W * 100, 22, 78) + '%'; tip.style.top = (cy / c.H * 100) + '%';
        tip.innerHTML = `${c.o.series.length > 1 || c.o.scatter ? esc(best.s.name) + ' · ' : ''}<b>${nf(best.p[0], c.o.xd ?? 2)}</b> ${c.o.xu || ''} → <b>${nf(best.p[1], c.o.yd ?? 2)}</b> ${c.o.yu || ''}`;
      };
      svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move);
      svg.addEventListener('pointerleave', () => { tip.hidden = true; hv.setAttribute('visibility', 'hidden'); });
    });
  }

  /* 3D: tabletabilidad, compresibilidad y compactabilidad en un mismo espacio */
  const view3 = { yaw: 0.62, pitch: 0.42 };
  function draw3D(cv, wForced) {
    const css = getComputedStyle(document.documentElement), col = n => css.getPropertyValue(n).trim();
    const dpr = wForced ? 2 : Math.min(2, window.devicePixelRatio || 1), W = wForced || cv.clientWidth || 560, H = Math.round(W * (wForced ? 0.66 : 0.6));
    cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (wForced) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); }
    const all = R.sweeps.flatMap(s => s.cur);
    const sfMin = Math.floor(Math.min(...all.map(p => p.SF)) * 20) / 20, stMax = Math.max(...all.map(p => p.st)) * 1.08, Pm = R.Pmax;
    const cy = Math.cos(view3.yaw), sy = Math.sin(view3.yaw), cp = Math.cos(view3.pitch), sp = Math.sin(view3.pitch), sc = Math.min(W * 0.40, H * 0.56);
    // u: presión (hacia el observador), v: fracción sólida (hacia el fondo), w: resistencia (vertical)
    const pr = (u, v, w) => {
      const x = u - 0.5, y = 0.5 - v, z = w - 0.5;
      const xr = x * cy - y * sy, yr = x * sy + y * cy;
      return [W / 2 + 6 + xr * sc, H / 2 - 4 - (z * cp - yr * sp) * sc];
    };
    const N = p => [p.P / Pm, (p.SF - sfMin) / (1 - sfMin), p.st / stMax];
    const line = (a, b, st, w = 1, dash) => { c.beginPath(); c.setLineDash(dash || []); c.strokeStyle = st; c.lineWidth = w; c.moveTo(...pr(...a)); c.lineTo(...pr(...b)); c.stroke(); c.setLineDash([]); };
    const grid = col('--grid'), axis = col('--axis'), ink2 = col('--ink2'), ink = col('--ink'), ctr = pr(0.5, 0.5, 0.5);
    for (let i = 0; i <= 4; i++) { const t = i / 4; line([t, 0, 0], [t, 1, 0], grid); line([0, t, 0], [1, t, 0], grid); line([0, t, 0], [0, t, 1], grid); line([0, 0, t], [0, 1, t], grid); line([t, 1, 0], [t, 1, 1], grid); line([0, 1, t], [1, 1, t], grid); }
    line([0, 0, 0], [1, 0, 0], axis, 1.5); line([1, 0, 0], [1, 1, 0], axis, 1.5); line([0, 0, 0], [0, 0, 1], axis, 1.5);
    c.fillStyle = ink2; c.textAlign = 'center'; c.textBaseline = 'middle';
    const lab = (t, p, dist) => { const q = pr(...p), dx = q[0] - ctr[0], dy = q[1] - ctr[1], n = Math.hypot(dx, dy) || 1; c.fillText(t, q[0] + dx / n * dist, q[1] + dy / n * dist); };
    c.font = '10px Figtree, system-ui, sans-serif';
    for (let i = 0; i <= 4; i += 2) { const t = i / 4; if (i) { lab(nf(Pm * t, 0), [t, 0, 0], 14); lab(nf(sfMin + (1 - sfMin) * t, 2), [1, t, 0], 17); } lab(nf(stMax * t, 1), [0, 0, t], 16); }
    c.font = '11px Figtree, system-ui, sans-serif';
    lab('Presión (MPa)', [0.5, 0, 0], 36); lab(`Fracción sólida (desde ${nf(sfMin, 2)})`, [1, 0.5, 0], 56); c.fillText('σt (MPa)', pr(0, 0, 1)[0] + 4, pr(0, 0, 1)[1] - 16);
    R.sweeps.forEach((s, i) => {
      const colr = col('--s' + (i + 1)), P = s.cur.map(N);
      const path = (f, w, a, dash) => { c.beginPath(); c.globalAlpha = a; c.setLineDash(dash || []); c.strokeStyle = colr; c.lineWidth = w; P.forEach((p, k) => { const q = pr(...f(p)); k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); c.globalAlpha = 1; c.setLineDash([]); };
      path(p => [p[0], p[1], 0], 1.3, 0.55, [4, 3]);      // compresibilidad (suelo)
      path(p => [p[0], 1, p[2]], 1.3, 0.55, [4, 3]);      // tabletabilidad (pared de fondo)
      path(p => [0, p[1], p[2]], 1.3, 0.55, [4, 3]);      // compactabilidad (pared lateral)
      path(p => p, 2.6, 1);
    });
    R.zones.forEach(z => {
      const q = [z.P / Pm, (z.SFout - sfMin) / (1 - sfMin), z.st / stMax]; if (q[0] > 1) return;
      line(q, [q[0], q[1], 0], ink2, 1, [2, 3]);
      const p = pr(...q); c.beginPath(); c.fillStyle = ink; c.arc(p[0], p[1], 5, 0, 6.3); c.fill(); c.strokeStyle = col('--surface'); c.lineWidth = 2; c.stroke();
    });
  }
  function bind3D(el) {
    $$('canvas.c3d', el).forEach(cv => {
      draw3D(cv); if (cv.dataset.bound) return; cv.dataset.bound = '1'; let drag = null;
      cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (!drag) return; view3.yaw = clamp(view3.yaw + (e.clientX - drag[0]) * 0.008, 0.15, 1.42); view3.pitch = clamp(view3.pitch + (e.clientY - drag[1]) * 0.006, 0.05, 1.3); drag = [e.clientX, e.clientY]; draw3D(cv); });
      cv.addEventListener('pointerup', () => { drag = null; });
    });
  }
  function seq(t) { // rampa secuencial entre los dos extremos del tema
    const css = getComputedStyle(document.documentElement), h = n => css.getPropertyValue(n).trim().replace('#', '');
    const a = h('--seq-lo'), b = h('--seq-hi'), mix = i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t);
    return `rgb(${mix(0)},${mix(2)},${mix(4)})`;
  }
  // Sección del comprimido con la fracción sólida de cada zona
  function sectionSVG(W = 560, H = 300) {
    const g = R.g, sc = Math.min((W - 260) / g.L, (H - 130) / Math.max(1, R.thick)), cx = 20 + g.L * sc / 2, cy = (H - 30) / 2;
    const w = g.L * sc, band = Math.max(0, R.bandOut) * sc, cup = g.cup * sc, x0 = cx - w / 2, x1 = cx + w / 2, yb = cy + band / 2, yt = cy - band / 2;
    const outline = `M${x0} ${yb} Q${cx} ${yb + 2 * cup} ${x1} ${yb} L${x1} ${yt} Q${cx} ${yt - 2 * cup} ${x0} ${yt} Z`;
    const top = yt - cup, bot = yb + cup, tot = bot - top, tone = sf => seq(clamp((sf - 0.6) / 0.4, 0, 1)), cid = 'tc' + (chN++);
    let body = '', labs = '';
    const lab = (y, txt) => { labs += `<line x1="${x1 + 4}" x2="${x1 + 30}" y1="${y}" y2="${y}" stroke="var(--axis)"/><text class="lab" x="${x1 + 36}" y="${y - 2}">${txt[0]}</text><text x="${x1 + 36}" y="${y + 11}">${txt[1]}</text>`; };
    if (R.tit) {
      const c = R.core, t = R.tit, cw = c.D * sc, ch = t.hcIn * sc, ox = c.offset * sc;
      const yc0 = bot - t.tBottom / Math.max(1e-6, t.tBottom + t.tTop) * (tot - ch) - ch;
      body = `<rect x="${x0}" y="${top}" width="${w}" height="${tot}" fill="${tone(t.za.SFout)}"/><rect x="${cx - cw / 2 + ox}" y="${top}" width="${cw}" height="${tot}" fill="${tone(t.zc.SFout)}"/>
        <rect x="${cx - cw / 2 + ox}" y="${yc0}" width="${cw}" height="${ch}" fill="var(--surface2)" stroke="var(--ink)" stroke-width="1.5"/><text class="lab" x="${cx + ox}" y="${yc0 + ch / 2 + 4}" text-anchor="middle">Núcleo</text>`;
      lab(top + 14, [`Cubierta superior · ${nf(t.tTop, 2)} mm`, `SF ${nf(t.zc.SFout, 3)} · σt ${nf(t.zc.st, 2)} MPa`]);
      lab(cy, [`Cubierta lateral · ${nf(t.wallMin, 2)} mm mín.`, `SF ${nf(t.za.SFout, 3)} · σt ${nf(t.za.st, 2)} MPa`]);
      lab(bot - 10, [`Cubierta inferior · ${nf(t.tBottom, 2)} mm`, `Núcleo SF ${nf(c.SF, 3)}`]);
    } else {
      const sum = R.zones.reduce((s, z) => s + z.tOut, 0); let y = bot;
      R.zones.forEach((z, i) => {
        const hh = z.tOut / sum * tot; y -= hh;
        body += `<rect x="${x0}" y="${y}" width="${w}" height="${hh}" fill="${tone(z.SFout)}"/>` + (i ? `<line x1="${x0}" x2="${x1}" y1="${y + hh}" y2="${y + hh}" stroke="var(--surface)" stroke-width="2"/>` : '');
        lab(y + hh / 2, [`${z.name} · ${nf(z.tOut, 2)} mm`, `SF ${nf(z.SFout, 3)} · σt ${nf(z.st, 2)} MPa`]);
      });
    }
    const leg = [0.6, 0.7, 0.8, 0.9, 1].map((v, i) => `<rect x="${20 + i * 34}" y="${H - 22}" width="34" height="9" fill="${tone(v)}"/><text class="num" x="${20 + i * 34 + 17}" y="${H - 2}" text-anchor="middle">${nf(v, 1)}</text>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sección transversal del comprimido con la fracción sólida de cada zona">
      <defs><clipPath id="${cid}"><path d="${outline}"/></clipPath></defs><g clip-path="url(#${cid})">${body}</g><path d="${outline}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>${labs}${leg}<text x="20" y="${H - 28}">Fracción sólida</text></svg>`;
  }

  /* ================= Cuadros de cálculo (al pasar el cursor, con el foco o al tocar) ================= */
  const RI = window.SimRiskInfo;
  const box = (t, rows) => `<h5>${t}</h5><dl>${rows.filter(r => r && r[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  const limTxt = f => { const i = RI[f.k], up = f.hi > f.lo, u = i.u ? ' ' + i.u : '';
    return `Favorable: ${up ? '≤' : '≥'} ${nf(f.lo, i.dec)}${u}. Desfavorable: ${up ? '≥' : '≤'} ${nf(f.hi, i.dec)}${u}.`; };
  const matExp = i => { const f = R.xfit && R.xfit[i], ov = S.layers[i].ov || {}; return !!((f && f.ov && f.ov.PyS) || ov.PyS > 0 || ov.PyF > 0); };
  const allExp = () => R.L.every((l, i) => matExp(i));
  const SRC = () => (allExp() ? 'Propiedades de la mezcla calibradas con datos experimentales.'
    : 'Propiedades de la mezcla calculadas con los valores orientativos de la biblioteca de componentes: es una estimación de partida. Se calibra con el perfil de compactación del grupo «Datos experimentales de compactación».');
  const RD = () => 'z(s) = (R rodillo + r cabeza) − √[(R rodillo + r cabeza)² − s²], con s = R plato × sen(arco ÷ R plato) − medio plano de la cabeza, distancia horizontal del borde del plano al eje del rodillo (Rippie y Danielson, 1981)';
  const UNL = () => { const m = R.main; return `Recuperación axial en matriz al descargar de ${nf(m.Pd, 1)} MPa a cero con el ciclo de presión radial de Long (1960): ${nf(m.ERin * 100, 2)} % del thickness equivalente (${nf(m.hmin, 3)} mm) = ${nf(m.zDet, 3)} mm. Módulo secante de descarga: ${nf(m.Meff, 0)} MPa.`; };
  const KT = {
    peso: () => { const l = R.L[0]; return ['Peso medio', [['Previsto', 'Dosificación volumétrica: densidad aparente × (área de la cara de la punta × profundidad de llenado + volumen de la copa del punzón inferior)' +
        (R.core ? `, más el peso del núcleo = ${nf(R.massPred, 1)} mg.` : R.nL > 1 ? `, sumado para las ${R.nL} capas = ${nf(R.massPred, 1)} mg.`
          : ` = ${nf(l.ly.rhoB, 2)} g/cm³ × (${nf(R.g.A, 2)} mm² × ${nf(l.ly.fillDepth, 2)} mm + ${nf(R.g.Vc, 1)} mm³) = ${nf(R.massPred, 1)} mg.`)],
      R.L.some(q => q.FI < 1) ? ['Llenado', `Índice de llenado ${nf(Math.min(...R.L.map(q => q.FI)), 2)} (< 1): el caudal estimado no llena la matriz en el tiempo disponible. El peso real puede ser inferior al volumétrico y más variable.`] : null,
      ['Experimental', S.x.mass > 0 ? `${nf(S.x.mass, 1)} mg. La simulación usa este peso y atribuye la diferencia a la densidad de llenado real en la matriz${R.nL > 1 ? '; todas las capas se escalan por igual' : ''}.`
        : 'Peso medio de los comprimidos pesados en el control en proceso. Si se introduce, la simulación usa ese peso en lugar del previsto.']]]; },
    altura: () => ['Altura', [['Previsto', `Altura total del comprimido fuera de la matriz, después de la recuperación elástica: altura de banda ${nf(R.bandOut, 2)} mm + 2 × profundidad de la copa ${nf(R.g.cup, 2)} mm = ${nf(R.thick, 2)} mm.`],
      ['Experimental', S.x.thick > 0 ? `${nf(S.x.thick, 2)} mm. Se compara con el previsto; no modifica la simulación.` : 'Altura medida con micrómetro. Se compara con la prevista; no modifica la simulación.']]],
    banda: () => ['Altura de banda', [['Qué es', 'Altura de la pared cilíndrica del comprimido fuera de la matriz.'],
      ['Cálculo', `Thickness en matriz ${nf(R.main.bandMin, 2)} mm más la recuperación elástica axial (${nf(R.ERaxT * 100, 2)} %) de toda la altura del comprimido = ${nf(R.bandOut, 2)} mm.`]]],
    thick: () => ['Thickness en matriz', [['Qué es', 'Separación mínima entre los bordes de las puntas de los punzones bajo la compresión principal: altura de banda del comprimido dentro de la matriz, antes de la recuperación elástica.'],
      ['Cálculo', R.force ? `Separación a la que la presión de la mezcla, para el peso dosificado, equilibra la fuerza de ${nf(R.main.Fpk, 1)} kN = ${nf(R.main.bandMin, 2)} mm.`
        : `Profundidad del punzón inferior ${nf(S.m.mainDepthL, 2)} mm − penetración del punzón superior ${nf(S.m.mainPenU, 2)} mm = ${nf(R.main.bandMin, 2)} mm.`]]],
    diam: () => [R.g.round ? 'Diámetro' : 'Longitud × anchura', [['Cálculo', `Dimensión de la matriz × (1 + recuperación elástica radial, ${nf(R.ERradT * 100, 3)} %).`]]],
    sf: () => ['Fracción sólida', [['Qué es', 'Parte del volumen del comprimido ocupada por sólido. Fracción sólida = 1 − porosidad.'],
      ['Previsto', `Volumen de sólido (peso ÷ densidad real) ÷ volumen del comprimido fuera de la matriz = ${nf(R.SFout, 3)}. En matriz, bajo la fuerza máxima: ${nf(R.SFin, 3)}.`],
      ['Experimental', 'Valor derivado; aparece con el peso medio y la altura experimentales: fracción sólida prevista × volumen previsto ÷ volumen calculado con la altura experimental y la sección nominal de la matriz.']]],
    poro: () => ['Porosidad', [['Cálculo', `(1 − fracción sólida) × 100 = ${nf((1 - R.SFout) * 100, 1)} %. En matriz, bajo la fuerza máxima: ${nf((1 - R.SFin) * 100, 1)} %.`],
      ['Experimental', 'Valor derivado de la fracción sólida experimental.']]],
    st: () => { const b = R.L[R.weak.i].bl; return ['Resistencia a la tracción', [['Qué es', 'Resistencia mecánica del comprimido, independiente de su tamaño y de su forma.'],
      ['Cálculo', `σt = σ0 × e^(−b × porosidad) = ${nf(b.s0, 1)} MPa × e^(−${nf(b.b, 1)} × ${nf(R.weak.epsOut, 3)}) = ${nf(R.weak.st, 2)} MPa${R.zones.length > 1 ? ` (zona más débil: ${R.weak.name})` : ''}.`],
      S.x.Fb > 0 ? ['Experimental', `Valor derivado de la resistencia a la ruptura experimental: ${nf(R.weak.st, 2)} MPa. Previsto sin ese dato: ${nf(R.pred.st, 2)} MPa.`] : ['Experimental', 'Valor derivado; aparece al introducir la resistencia a la ruptura experimental.'],
      ['Referencia', '1,7 MPa o más: suficiente para la fabricación y la distribución industriales (Pitt y Heasley, 2013).']]]; },
    fb: () => ['Resistencia a la ruptura', [['Qué es', 'Fuerza diametral que rompe el comprimido (Ph. Eur. 2.9.8).'],
      ['Previsto', (R.g.cup > 0 ? `Caras convexas (Pitt et al., 1988): F = σt × π × D² ÷ 10 × (2,84 × t/D − 0,126 × t/W + 3,15 × W/D + 0,01)${R.g.round ? '' : ' × 3/2 (Pitt y Heasley, 2013)'}, con σt = ${nf(R.pred.st, 2)} MPa, D = ${nf(R.Dout, 2)} mm, t = ${nf(R.thick, 2)} mm y W = ${nf(R.bandOut, 2)} mm`
        : `Caras planas (Fell y Newton, 1970): F = σt × π × D × t ÷ 2${R.g.round ? '' : ' × 3/2'}, con σt = ${nf(R.pred.st, 2)} MPa, D = ${nf(R.Dout, 2)} mm y t = ${nf(R.thick, 2)} mm`) + ` = ${nf(R.pred.Fb, 0)} N = ${nf(R.pred.Fb / 9.80665, 1)} kp.`],
      R.g.cup > 0 ? ['Validez', `La ecuación de Pitt se obtuvo con discos de W/D entre 0,06 y 0,30. Aquí W/D = ${nf(R.bandOut / R.Dout, 2)}${R.bandOut / R.Dout < 0.06 || R.bandOut / R.Dout > 0.3 ? ': fuera del intervalo; el valor es una extrapolación' : ': dentro del intervalo'}.`] : null,
      ['Experimental', S.x.Fb > 0 ? `${nf(S.x.Fb, 0)} N. La simulación lo usa: la resistencia a la tracción a porosidad cero (σ0) de la mezcla se multiplica por ${nf(R.kS0, 2)} para reproducirlo.`
        : 'Si se introduce, la simulación escala σ0 de la mezcla para reproducirlo. La columna «Previsto» conserva la predicción sin calibrar.']]],
    fri: () => ['Friabilidad', [['Qué es', 'Pérdida de peso en el ensayo de friabilidad (Ph. Eur. 2.9.7). Criterio: no más del 1,0 %.'],
      ['Previsto', `Se prevé una clase, no un porcentaje. Con la resistencia a la tracción (${nf(R.weak.st, 2)} MPa): baja si σt ≥ 1,7 MPa; intermedia entre 1,0 y 1,7 MPa; alta si σt < 1,0 MPa.`],
      ['Límite del modelo', 'La relación entre friabilidad y resistencia sigue una ley de potencia propia de cada material (Osei-Yeboah y Sun, 2015).'],
      ['Experimental', Number.isFinite(S.x.fri) ? `${nf(S.x.fri, 2)} %. No modifica la simulación.` : 'Resultado del ensayo. No modifica la simulación.']]],
    dis: () => ['Tiempo de disgregación', [['Previsto', 'No se predice. Depende de la penetración del líquido, del hinchamiento del disgregante y de la estructura de poros (Markl y Zeitler, 2017); no existe un modelo validado que lo calcule con los datos de este simulador.'],
      ['Dato relacionado', `Porosidad prevista del comprimido: ${nf((1 - R.SFout) * 100, 1)} %.`],
      ['Experimental', S.x.dis > 0 ? `${nf(S.x.dis, 1)} min (Ph. Eur. 2.9.1). Se conserva en el informe.` : 'Resultado del ensayo (Ph. Eur. 2.9.1). Se conserva en el informe.']]],
    er: () => ['Recuperación elástica axial', [['Qué es', 'Expansión relativa de la altura del comprimido al retirar la carga.'],
      ['Cálculo', `(Altura final − altura bajo carga) ÷ altura bajo carga × 100 = ${nf(R.ERaxT * 100, 2)} %. Las alturas son las equivalentes: volumen ÷ área de la cara de la punta. En matriz, hasta el despegue del punzón superior: ${nf(R.main.ERin * 100, 2)} %. Radial: ${nf(R.ERradT * 100, 3)} %.`],
      ['En matriz', 'Descarga del ciclo de presión radial de Long (1960): tramo elástico con el módulo confinado y, si la presión radial supera a la axial en el límite elástico, tramo con fluencia inversa. Al salir de la matriz se añade la liberación de la presión radial residual.']]],
    fej: () => ['Fuerza de eyección', [['Qué es', 'Fuerza máxima que ejerce el punzón inferior para sacar el comprimido de la matriz. No es la fuerza de despegue (take-off force), que es la que separa el comprimido de la cara del punzón inferior.'],
      ['Previsto', 'μ × presión radial residual × perímetro × altura de banda' + (R.core || R.zones.length === 1 ? ` = ${nf(R.mu0, 3)} × ${nf(R.sresMax, 1)} MPa × ${nf(R.g.per, 2)} mm × ${nf(R.bandOut, 2)} mm` : ', sumado para las capas') + ` = ${nf(R.pred.Fej, 0)} N.`],
      ['Referencia', 'La fuerza de eyección depende del diámetro y la altura del comprimido, del coeficiente de fricción con la pared de la matriz y de la presión radial residual (Uzondu et al., 2018).'],
      ['Experimental', S.x.Fej > 0 ? `${nf(S.x.Fej, 0)} N. La simulación lo usa: el coeficiente de fricción μ se calibra a ${nf(R.mu, 3)} para reproducirlo.` : 'Fuerza máxima leída en la comprimidora. Si se introduce, la simulación calibra μ con ella.']]],
    tau: () => ['Tensión de cizalla en la eyección', [['Qué es', 'Fuerza de eyección repartida sobre la superficie lateral del comprimido. Permite comparar comprimidos de distinto tamaño.'],
      ['Cálculo', `μ × presión radial residual = ${nf(R.mu, 3)} × ${nf(R.sresMax, 1)} MPa = ${nf(R.tauEj, 2)} MPa. Equivale a fuerza de eyección ÷ (perímetro × altura de banda).`]]],
    transm: () => { const a = R.axial; return ['Fuerza en cada punzón', [['Qué es', 'Reparto de la fuerza entre los dos punzones por la fricción de la mezcla con la pared de la matriz. La fuerza de compresión indicada es la del punzón más cargado.'],
      ['Plano neutro', `Plano en el que la mezcla no desliza respecto a la pared. Queda a la fracción del recorrido bajo carga que hace el punzón superior: ${nf(R.main.sub ? R.pre.dU : R.main.dU, 3)} ÷ (${nf(R.main.sub ? R.pre.dU : R.main.dU, 3)} + ${nf(R.main.sub ? R.pre.dL : R.main.dL, 3)}) mm = ${nf(a.zeta * 100, 1)} % de la altura desde el punzón superior.`],
      ['Cálculo', `A cada lado del plano neutro la presión axial crece hacia el punzón como e^(4 × μ × K × distancia ÷ diámetro hidráulico), con 4 × μ × K × thickness en matriz ÷ diámetro hidráulico = 4 × ${nf(R.mu, 3)} × ${nf(R.Kmean, 2)} × ${nf(Math.max(0, (R.main.sub ? R.pre : R.main).bandMin), 2)} ÷ ${nf(R.g.Dh, 2)} = ${nf(a.a, 3)}. Punzón superior ${nf(a.FU, 2)} kN; punzón inferior ${nf(a.FL, 2)} kN; presión axial en el plano neutro ${nf(a.Pn, 0)} MPa. K es la relación entre la presión radial y la axial.`]]]; },
    srs: () => { const b = R.L[0].bl; return ['SRS de la mezcla', [['Qué es', 'Sensibilidad a la velocidad de deformación (strain rate sensitivity): cuánto aumenta la presión de fluencia al comprimir deprisa.'],
      ['Cálculo', '(Py rápido − Py lento) ÷ Py rápido × 100, con Py a 300 y 0,033 mm/s (Roberts y Rowe, 1985)' + (R.nL === 1 ? ` = (${nf(b.PyF, 0)} − ${nf(b.PyS, 0)}) ÷ ${nf(b.PyF, 0)} × 100 = ${nf(b.SRS, 1)} %.` : `; media de las capas ponderada por su peso = ${nf(R.srsMean, 1)} %.`)],
      ['Origen', 'No se obtiene de los controles en proceso de un comprimido: requiere la presión de fluencia a dos velocidades de punzón.']]]; },
    pyd: () => { const l = R.laws[0]; return ['Presión de fluencia a la velocidad de trabajo', [['Cálculo', `Interpolación logarítmica entre el Py lento (0,033 mm/s) y el Py rápido (300 mm/s) a la velocidad media de aproximación de los punzones (${nf(R.main.vpMean, 0)} mm/s) = ${nf(l.Py, 0)} MPa.`]]]; }
  };
  const TT = {
    dwell: () => { const m = R.main, off = Math.abs(m.off), arc = 2 * m.aF; return ['Tiempo de permanencia (dwell time)', [['Qué es', 'Tiempo durante el que los planos de las cabezas de los dos punzones están a la vez bajo su rodillo y el thickness en matriz es mínimo.'],
      ['Cálculo', off > 0
        ? `(Arco del plano de la cabeza − desfase entre los ejes de los rodillos) ÷ velocidad tangencial = (${nf(arc, 3)} − ${nf(off, 2)}) mm ÷ ${nf(R.v, 0)} mm/s = ${nf(m.dwell * 1000, 2)} ms.${m.plateau ? '' : ' El desfase supera el plano de la cabeza: no hay permanencia común y el thickness mínimo se alcanza en un instante.'}`
        : `Arco bajo el eje del rodillo ÷ velocidad tangencial = 2 × R × arcsen(Ø plano ÷ 2R) ÷ v = 2 × ${nf(S.m.R, 1)} × arcsen(${nf(S.t.flatD, 2)} ÷ ${nf(2 * S.m.R, 1)}) ÷ ${nf(R.v, 0)} mm/s = ${nf(m.dwell * R.v, 3)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(m.dwell * 1000, 2)} ms.`],
      ['Comparación', `La fórmula habitual, Ø plano ÷ v, da ${nf(S.t.flatD / R.v * 1000, 2)} ms: desprecia la curvatura de la trayectoria de la matriz${off > 0 ? ' y el desfase entre los rodillos' : ''}. No depende del diámetro del rodillo.`]]]; },
    off: () => { const m = R.main; return ['Desfase entre los ejes de los rodillos', [['Qué es', 'Longitud de arco, a centros de matriz, entre el plano vertical del eje del rodillo superior y el del inferior. Positivo: el rodillo inferior está más adelante en el sentido de giro.'],
      ['Efecto en el cálculo', `Cada punzón sigue a su propio rodillo. La permanencia común se acorta en el desfase; el thickness en matriz es h(t) = thickness mínimo + z del punzón superior + z del punzón inferior, cada uno respecto al eje de su rodillo. Tiempo equivalente al desfase: ${nf(Math.abs(m.off) / R.v * 1000, 2)} ms.`]]]; },
    indie: () => { const e = R.pre.none ? R.main : R.pre, nm = R.pre.none ? 'compresión principal' : 'precompresión'; return ['Entrada del punzón superior en la matriz', [
      ['Qué es', 'Cota de la punta del punzón superior por debajo del plato de matrices en el instante en que toca el polvo. Positiva: el punzón superior ya está dentro de la matriz y la cierra antes de que el lecho empiece a comprimirse. Negativa: el punzón inferior ha subido el lecho por encima del plato antes de que entre el superior, y la comprimidora perdería polvo.'],
      ['Cálculo', e.inDie == null ? 'No se calcula: el primer contacto lo gobiernan las levas o la estación no toca el lecho.' : `Penetración del punzón superior bajo su rodillo − lo que le falta por bajar en el primer contacto. En la ${nm}: ${nf(e.inDie, 2)} mm${e.tIn == null ? '' : `; la punta cruza el plano del plato ${nf(e.tIn * 1000, 2)} ms antes del primer contacto`}.`],
      ['De qué depende', 'De la penetración del punzón superior, de la altura del lecho y del thickness, de los diámetros de los rodillos y del desfase entre sus ejes: con el rodillo inferior más adelante en el sentido de giro (desfase positivo), el punzón inferior empieza a subir más tarde y el superior entra antes.']]]; },
    du: () => { const m = R.main; return ['Recorrido bajo carga de cada punzón', [['Qué es', 'Desplazamiento de cada punzón desde el primer contacto con el polvo hasta el thickness mínimo.'],
      ['Cálculo', `Punzón superior ${nf(m.dU, 3)} mm; punzón inferior ${nf(m.dL, 3)} mm; suma = separación al primer contacto − thickness mínimo = ${nf(m.h0 - m.hmin, 3)} mm. Con los ejes de los rodillos en el mismo plano y rodillos iguales, los dos recorridos son iguales.`]]]; },
    wk: () => { const w = R.work, m = w.main; return ['Trabajo de compresión', [['Qué es', 'Energía que cada punzón entrega a la mezcla: integral de su fuerza a lo largo de su propio recorrido, ∫ F dz, desde el primer contacto hasta el thickness mínimo. En la descompresión el comprimido devuelve una parte al recuperarse.'],
      ['Compresión principal', `Punzón superior ${nf(m.cU, 3)} J + punzón inferior ${nf(m.cL, 3)} J = ${nf(m.c, 3)} J. Recuperado en la descompresión: ${nf(m.e, 3)} J (${nf(m.el * 100, 1)} %). Neto: ${nf(m.n, 3)} J.`],
      ['Total del ciclo', `${w.pre ? `Neto de la precompresión ${nf(w.pre.n, 3)} J + neto` : 'Neto'} de la compresión principal ${nf(m.n, 3)} J = ${nf(w.net, 3)} J; ${nf(w.perMass, 1)} J/g; ${nf(w.perVol, 1)} MJ/m³ de comprimido.`],
      ['Origen', 'La fuerza procede de la ley de compresibilidad de la mezcla y el recorrido, de la geometría rodillo–cabeza. El reparto entre punzones depende del desfase entre los rodillos y de sus diámetros.']]]; },
    cons: () => { const m = R.main; return ['Tiempo de consolidación', [['Qué es', 'Tiempo desde el primer contacto de los punzones con el polvo hasta el inicio de la permanencia.'],
      ['Cálculo', `Arco de consolidación ÷ velocidad tangencial = ${nf(m.cons * R.v, 2)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(m.cons * 1000, 2)} ms.`],
      ['Arco de consolidación', `Arco en el que los dos rodillos cierran ${nf(m.h0 - m.hmin, 2)} mm, de la separación al primer contacto al thickness mínimo; longitud de arco ${nf(m.sC, 2)} mm. Para cada punzón, ${RD()}.`]]]; },
    decomp: () => { const m = R.main; return ['Tiempo de descompresión', [['Qué es', 'Tiempo desde el final de la permanencia hasta que el punzón superior se despega del comprimido.'],
      ['Cálculo', `Arco hasta el despegue ÷ velocidad tangencial = ${nf(m.decomp * R.v, 2)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(m.decomp * 1000, 2)} ms.`],
      ['Despegue', `El punzón se despega cuando los rodillos se han abierto lo que el comprimido recupera en matriz. ${UNL()}`]]]; },
    contact: () => { const m = R.main; return ['Tiempo de contacto total', [['Cálculo', `Consolidación + permanencia + descompresión = ${nf(m.cons * 1000, 2)} + ${nf(m.dwell * 1000, 2)} + ${nf(m.decomp * 1000, 2)} = ${nf(m.contact * 1000, 2)} ms.`]]]; },
    tdet: () => { const m = R.main; return ['Instante de despegue del punzón superior', [['Cálculo', `Desde ${m.off ? 'el punto medio entre los ejes de los dos rodillos' : 'el eje del rodillo'}: media permanencia + descompresión = ${nf(m.dwell * 500, 2)} + ${nf(m.decomp * 1000, 2)} = ${nf(m.tDet, 2)} ms. Desde el primer contacto con el polvo: ${nf(m.contact * 1000, 2)} ms.`]]]; },
    hdet: () => { const m = R.main; return ['Altura de banda en el despegue', [['Cálculo', `Thickness en matriz × (1 + recuperación elástica en matriz) = ${nf(m.bandMin, 3)} mm + ${nf(m.ERin * m.hmin, 3)} mm = ${nf(m.hDet, 3)} mm.`]]]; },
    thick: () => { const m = R.main; return ['Thickness en matriz', [['Qué es', 'Separación mínima entre los bordes de las puntas de los punzones bajo carga.'],
      ['Cálculo', R.force ? `Thickness al que la presión de la ley de compresibilidad de la mezcla, para el peso dosificado, iguala a fuerza ÷ área = ${nf(m.Fpk, 2)} kN ÷ ${nf(R.g.A, 2)} mm² = ${nf(m.Ppk, 1)} MPa. Resultado: ${nf(m.bandMin, 3)} mm.`
        : `Profundidad del punzón inferior − penetración del punzón superior = ${nf(S.m.mainDepthL, 3)} − ${nf(S.m.mainPenU, 3)} = ${nf(m.bandMin, 3)} mm.`]]]; },
    fpk: () => { const m = R.main; return ['Fuerza máxima', [['Cálculo', R.force ? `Dato de entrada: ${nf(m.Fpk, 2)} kN.` : `Presión de la ley de compresibilidad al thickness fijado × área de la cara de la punta = ${nf(m.Ppk, 1)} MPa × ${nf(R.g.A, 2)} mm² = ${nf(m.Fpk, 2)} kN.`]]]; },
    ppk: () => { const m = R.main; return ['Presión máxima', [['Cálculo', `Fuerza ÷ área de la cara de la punta = ${nf(m.Fpk, 2)} kN ÷ ${nf(R.g.A, 2)} mm² = ${nf(m.Ppk, 1)} MPa.`]]]; },
    pd: () => { const m = R.main; return ['Presión al final de la permanencia', [['Qué es', 'Presión que queda tras la relajación de tensiones durante la permanencia.'],
      ['Cálculo', `P máx × [1 − φ × (1 − e^(−t permanencia ÷ τ))] = ${nf(m.Ppk, 1)} × [1 − ${nf(m.phi, 3)} × (1 − e^(−${nf(m.dwell * 1000, 2)} ÷ ${nf(R.adv.tauR, 1)}))] = ${nf(m.Pd, 1)} MPa.`],
      ['Constantes', `φ = fracción relajable por unidad de SRS × SRS = ${nf(R.adv.phiK, 2)} × ${nf(R.srsMean, 1)} % = ${nf(m.phi, 3)}; τ = ${nf(R.adv.tauR, 1)} ms. Se editan en «Formulación y CMAs».`]]]; },
    vpmean: () => { const m = R.main; return ['Velocidad media de aproximación de los punzones', [['Cálculo', `(Separación al primer contacto − thickness mínimo) ÷ tiempo de consolidación = ${nf(m.h0 - m.hmin, 2)} mm ÷ ${nf(m.cons * 1000, 2)} ms = ${nf(m.vpMean, 0)} mm/s.`]]]; },
    vpmax: () => ['Velocidad máxima de aproximación de los punzones', [['Cálculo', `Derivada temporal de la separación entre punzones en el primer contacto con el polvo, donde la pendiente del perfil rodillo–cabeza es mayor: ${nf(R.main.vpMax, 0)} mm/s. Perfil: ${RD()}.`]]],
    vtan: () => ['Velocidad tangencial', [['Cálculo', `2π × radio del plato × rpm ÷ 60 = 2π × ${nf(S.m.R, 1)} mm × ${nf(S.m.rpm, 0)} ÷ 60 = ${nf(R.v, 0)} mm/s = ${nf(R.v / 1000, 3)} m/s.`]]],
    pitch: () => ['Paso entre matrices', [['Cálculo', `2π × radio del plato ÷ número de estaciones = 2π × ${nf(S.m.R, 1)} mm ÷ ${R.N} = ${nf(R.pitch, 2)} mm.`]]],
    tfill: () => ['Tiempo de llenado bajo el alimentador', [['Cálculo', `Longitud de arco de la abertura del alimentador ÷ velocidad tangencial = ${nf(S.m.feederLen, 0)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(R.tFill * 1000, 2)} ms.`]]],
    tpm: () => ['Intervalo entre precompresión y compresión principal', [['Cálculo', `Longitud de arco entre los ejes de los rodillos ÷ velocidad tangencial = ${nf(S.m.arcPreMain, 0)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(R.tPreMain * 1000, 2)} ms.`]]],
    tej: () => ['Tiempo de eyección', [['Cálculo', `Longitud de arco de la leva de eyección ÷ velocidad tangencial = ${nf(S.m.ejCamLen, 0)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(R.tEj * 1000, 2)} ms.`]]],
    vej: () => { const e = R.traj.ej; return ['Velocidad del punzón inferior en la eyección', [['Cálculo', `Media: carrera ÷ tiempo de eyección = ${nf(e.dz, 2)} mm ÷ ${nf(e.t * 1000, 2)} ms = ${nf(e.vmean, 0)} mm/s. Máxima: media × ${nf(e.vmax / (e.vmean || 1), 3)} = ${nf(e.vmax, 0)} mm/s.`],
      ['Origen', `El factor entre la velocidad máxima y la media es el de la ley de movimiento elegida (${R.traj.law}). La ley real es la del plano de leva del fabricante.`]]]; },
    rev: () => ['Tiempo por revolución del plato', [['Cálculo', `60 ÷ rpm = 60 ÷ ${nf(S.m.rpm, 0)} = ${nf(R.cycle, 3)} s. Comprobación: circunferencia ÷ velocidad tangencial = ${nf(2 * Math.PI * S.m.R, 1)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(2 * Math.PI * S.m.R / R.v, 3)} s.`]]],
    stroke: () => ['Carrera del punzón superior', [['Cálculo', `Elevación máxima sobre la superficie del plato + penetración en compresión principal = ${nf(S.m.Hup, 2)} + ${nf(S.m.mainPenU, 2)} = ${nf(R.stroke, 2)} mm.`]]],
    out: () => ['Producción', [['Cálculo', `Estaciones × rpm × 60 = ${R.N} × ${nf(S.m.rpm, 0)} × 60 = ${nf(R.output, 0)} comprimidos/h.`]]]
  };
  const CT = {
    ft: () => { const m = R.main; return ['Perfil fuerza–tiempo', [['Qué muestra', 'Fuerza sobre el punzón desde el primer contacto con el polvo (t = 0) hasta el despegue del punzón superior.'],
      ['Cálculo', `En cada instante se calcula el thickness en matriz con la geometría rodillo–cabeza. Consolidación: presión de la ley de compresibilidad a ese thickness. Permanencia: relajación exponencial. Descompresión: descarga con el ciclo de presión radial de Long (tramo elástico y, en su caso, fluencia inversa). Fuerza = presión × área de la cara de la punta (${nf(R.g.A, 2)} mm²).`],
      ['Escala de tiempo', `Tiempo = arco ÷ velocidad tangencial (${nf(R.v, 0)} mm/s). Consolidación ${nf(m.cons * 1000, 2)} ms; permanencia ${nf(m.dwell * 1000, 2)} ms; descompresión ${nf(m.decomp * 1000, 2)} ms.`], ['Origen de los datos', SRC()]]]; },
    ht: () => { const m = R.main; return ['Perfil de thickness en matriz', [['Qué muestra', 'Separación entre los bordes de las puntas de los punzones durante el paso bajo el rodillo de compresión principal.'],
      ['Cálculo', `h(t) = thickness mínimo + z del punzón superior + z del punzón inferior; ${RD()}.`],
      ['Datos usados', `Rodillos Ø ${nf(S.m.DrMainU, 0)} y ${nf(S.m.DrMainL, 0)} mm; radio de la cabeza ${nf(S.t.headR, 3)} mm; plano de la cabeza ${nf(S.t.flatD, 2)} mm; velocidad tangencial ${nf(R.v, 0)} mm/s. Al primer contacto ${nf(m.h0 - R.cupEq, 2)} mm; mínimo ${nf(m.bandMin, 3)} mm.`],
      ['Origen de los datos', 'La forma de la curva es geometría exacta. El punto de primer contacto y el mínimo dependen del modelo de la mezcla. ' + SRC()]]]; },
    rec: () => ['Descompresión y recuperación elástica axial', [['Qué muestra', 'Ampliación del final del paso bajo el rodillo. El eje vertical no empieza en cero: está ampliado para ver décimas de milímetro.'],
      ['Cálculo', `Hasta el despegue el comprimido sigue al punzón. ${UNL()} Después, recuperación diferida exponencial con constante de tiempo ${nf(R.adv.tauRec, 0)} ms.`],
      ['Origen de los datos', `El módulo elástico procede de las propiedades de la mezcla; la constante de tiempo se edita en «Formulación y CMAs». ${SRC()}`]]],
    vel: () => { const m = R.main; return ['Perfil de velocidad de los punzones', [['Qué muestra', 'Velocidad con la que cambia la separación entre los punzones. En la consolidación se aproximan; en la permanencia la velocidad es cero; en la descompresión se separan. Las dos se representan como valores positivos.'],
      ['Cálculo', `Derivada temporal de la separación entre punzones. Media en la consolidación: ${nf(m.h0 - m.hmin, 2)} mm ÷ ${nf(m.cons * 1000, 2)} ms = ${nf(m.vpMean, 0)} mm/s. Máxima: ${nf(m.vpMax, 0)} mm/s.`], ['Origen de los datos', 'Geometría exacta. El instante del primer contacto depende del modelo de la mezcla.']]]; },
    traj: () => { const T = R.traj; return ['Trayectoria de las puntas de los punzones', [['Qué muestra', 'Cota de la cara de la punta de cada punzón durante una revolución del plato. Cota 0: superficie del plato. Valores negativos: dentro de la matriz.'],
      ['Escala de tiempo', `Tiempo = arco recorrido a centros de matriz ÷ velocidad tangencial. Una revolución: ${nf(T.C, 1)} mm ÷ ${nf(R.v, 0)} mm/s = ${nf(T.C / R.v * 1000, 1)} ms = 60 ÷ rpm.`],
      ['Bajo los rodillos', `Posición impuesta por la geometría rodillo–cabeza: ${RD()}.`],
      ['En las levas', `Cada leva lleva el punzón de una cota a otra sobre su longitud de arco con la ley de movimiento «${T.law}». Las cotas y los arcos son datos de entrada. La ley real es la del plano de leva del fabricante.`]]]; },
    tab: () => ['Tabletabilidad', [['Qué muestra', 'Resistencia a la tracción del comprimido frente a la presión de compactación (USP <1062>).'], ['Cálculo', 'Para cada presión: fracción sólida fuera de matriz con la ley de compresibilidad y la recuperación elástica; resistencia a la tracción σt = σ0 × e^(−b × porosidad) (Ryshkewitch, 1953).'], ['Origen de los datos', SRC()]]],
    cmp: () => ['Compresibilidad', [['Qué muestra', 'Fracción sólida del comprimido frente a la presión de compactación (USP <1062>).'], ['Cálculo', 'ln ε = ln ε0 − P ÷ Py − B × (1 − e^(−P ÷ Pr)) en matriz (Heckel, 1961, con término de reordenamiento), con B = ln[ε0 ÷ (1 − DA)], DA la ordenada de Heckel de la mezcla y Pr su 1/b de Kawakita o, sin dato, la presión común; después, recuperación elástica.'], ['Origen de los datos', SRC()]]],
    cpt: () => ['Compactabilidad', [['Qué muestra', 'Resistencia a la tracción frente a la fracción sólida (USP <1062>).'], ['Cálculo', 'σt = σ0 × e^(−b × (1 − fracción sólida)) (Ryshkewitch, 1953).'], ['Origen de los datos', SRC()]]],
    c3d: () => ['Espacio presión – fracción sólida – resistencia a la tracción', [['Qué muestra', 'La curva de la mezcla en el espacio de las tres magnitudes. Sus proyecciones (líneas discontinuas) son la compresibilidad (suelo), la tabletabilidad (pared de fondo) y la compactabilidad (pared lateral). El punto es el de trabajo.'], ['Uso', 'Arrastre para girar.']]],
    hk: () => ['Heckel', [['Qué muestra', 'ln[1/(1 − D)] frente a la presión, con D la fracción sólida en matriz. El tramo lineal tiene pendiente 1/Py (Heckel, 1961).'], ['Ciclo en matriz', 'La segunda curva añade la descompresión: la fracción sólida disminuye por la recuperación elástica en matriz.'], ['Origen de los datos', SRC()]]],
    kw: () => ['Kawakita', [['Qué muestra', 'P/C frente a la presión, con C la reducción relativa de volumen. La recta tiene pendiente 1/a y ordenada 1/(a × b) (Kawakita y Lüdde, 1971).'], ['Origen de los datos', SRC()]]],
    sh: () => ['Shapiro', [['Qué muestra', 'ln ε frente a la presión. Ecuación general de compactación: ln ε = ln ε0 − k × P − f × √P (Shapiro, 1993).'], ['Origen de los datos', SRC()]]],
    rad: () => ['Ciclo de presión radial', [['Qué muestra', 'Presión radial sobre la pared de la matriz frente a la presión axial durante la carga y la descarga (Long, 1960). La presión radial que queda al anular la axial es la residual.'],
      ['Cálculo', 'Carga elástica con pendiente ν ÷ (1 − ν) hasta la fluencia, con σy = Py ÷ 3; carga plástica con pendiente 1; descarga elástica y, en su caso, fluencia inversa.'], ['Origen de los datos', SRC()]]],
    sec: () => ['Sección del comprimido', [['Qué muestra', 'Zonas del comprimido con su altura, su fracción sólida (tono) y su resistencia a la tracción fuera de la matriz.'], ['Origen de los datos', SRC()]]]
  };
  const HT = {
    PyS: 'Presión de fluencia de Heckel a 0,033 mm/s de velocidad de punzón (Roberts y Rowe, 1985). Media armónica de los componentes ponderada por su fracción en volumen, o valor experimental.',
    PyF: 'Presión de fluencia de Heckel a 300 mm/s (Roberts y Rowe, 1985). Misma regla de mezcla, o valor experimental.',
    SRS: '(Py rápido − Py lento) ÷ Py rápido × 100. No se obtiene de los IPC de un comprimido: requiere la presión de fluencia a dos velocidades de punzón.',
    Pyd: 'Presión de fluencia a la velocidad media de aproximación de los punzones de esta simulación: interpolación logarítmica entre 0,033 y 300 mm/s.',
    hPy: 'Py = 1/k de la regresión lineal de ln[1/(1 − D)] frente a la presión sobre la curva simulada en matriz, a presiones superiores a seis veces la presión de reordenamiento (Heckel, 1961).',
    hA: 'Ordenada en el origen de la regresión de Heckel.',
    D0: 'Fracción sólida inicial: densidad aparente ÷ densidad real.',
    DA: 'Fracción sólida extrapolada a presión cero: 1 − e^(−A).',
    DB: 'Densificación por reordenamiento: DA − D0.',
    ka: 'Constante a de Kawakita: reducción de volumen máxima. Regresión lineal de P/C frente a P (Kawakita y Lüdde, 1971).',
    kb: 'Constante 1/b de Kawakita: presión a la que se alcanza la mitad de la reducción de volumen máxima.',
    shk: 'Pendiente k de la ecuación general de compactación de Shapiro: ln ε = ln ε0 − k × P − f × √P. Ajuste por mínimos cuadrados.',
    shf: 'Constante f de Shapiro, asociada a la curvatura inicial por reordenamiento y fragmentación.',
    lg: 'Susceptibilidad a la compresión γ de Leuenberger: σt = σt máx × (1 − e^(−γ × P × D)). Ajuste por mínimos cuadrados.',
    stm: 'Resistencia a la tracción máxima de la ecuación de Leuenberger; se toma igual a σ0.'
  };
  const HN = { PyS: 'Py lento', PyF: 'Py rápido', SRS: 'SRS', Pyd: 'Py dinámico', hPy: 'Py de Heckel', hA: 'A de Heckel', D0: 'D0', DA: 'DA', DB: 'DB', ka: 'a de Kawakita', kb: '1/b de Kawakita', shk: 'k de Shapiro', shf: 'f de Shapiro', lg: 'γ de Leuenberger', stm: 'σt máx' };
  const TIPX = {
    x: (a, b) => {
      if (a === 'press') return box('Cómo leer el plano', [['Qué representa', 'La circunferencia de centros de matriz desplegada sobre una recta: una revolución del plato de izquierda a derecha, con cada estación del ciclo y sus parámetros de proceso encima y debajo.'],
        ['A escala', 'Arcos del alimentador, de los rodillos y de las levas; paso entre matrices; cotas de las caras de las puntas de los punzones, con escala vertical propia. El eje inferior da el arco recorrido y el tiempo desde el inicio del llenado.'],
        ['Esquemático', 'Tamaño de los punzones, del plato y de los rodillos.'], ['Valores', 'Cada valor muestra su cálculo al pasar el cursor o al tocarlo.']]);
      if (a !== 'fi') return ''; const l = R.L[+b] || R.L[0];
      return box('Índice de llenado', [['Qué es', 'Cociente entre el peso de mezcla que puede entrar en la matriz durante el paso bajo el alimentador y el peso que requiere la profundidad de llenado. Por debajo de 1, la matriz no se llena.'],
        ['Cálculo', `Factor de llenado × caudal por gravedad a través de la matriz × tiempo de llenado ÷ peso requerido = ${nf(R.ff, 2)} × ${nf(l.Wdie, 1)} g/s × ${nf(R.tFill * 1000, 1)} ms ÷ ${nf(l.mNeed * 1000, 0)} mg = ${nf(l.FI, 2)}.`],
        ['Caudal', `Ecuación de Beverloo con el diámetro hidráulico de la matriz (${nf(R.g.Dh, 2)} mm), ajustada a las velocidades de flujo por las boquillas de 10, 15 y 25 mm.`]]); }
  };
  function tipHTML(key) {
    const [t, a, b, c] = key.split(':');
    if (TIPX[t]) return TIPX[t](a, b, c);
    if (t === 'k') { const o = KT[a] && KT[a](); return o ? box(o[0], o[1]) : ''; }
    if (t === 't') { const o = TT[a] && TT[a](); return o ? box(o[0], o[1]) : ''; }
    if (t === 'c') { const o = CT[a] && CT[a](); return o ? box(o[0], o[1]) : ''; }
    if (t === 'h') return HT[a] ? box(HN[a] || a, [['Qué es y cómo se calcula', HT[a]]]) : '';
    const r = R.risks[+a]; if (!r) return '';
    if (t === 'r') return box(`${r.name}: ${nf(r.score, 0)} de 100 (${r.level.toLowerCase()})`, [
      ['Cálculo', `Suma de las aportaciones de los factores: ${r.facs.map(f => `${f.n.toLowerCase()} ${nf(f.pts, 1)}`).join(' + ')} = ${nf(r.sum, 1)}.` + (r.floor > r.sum + 1e-9 ? ` Se aplica el mínimo del 45 % del factor más alto: ${nf(r.floor, 1)}.` : '')],
      ['Aportación de un factor', 'Peso del factor × su posición entre el límite favorable (0 %) y el desfavorable (100 %).'],
      ['Niveles', 'Bajo: menos de 25. Moderado: de 25 a 50. Alto: de 50 a 75. Crítico: 75 o más.'],
      ['Origen', 'Pesos y niveles: convención del simulador. El índice ordena el riesgo y señala su causa; no sustituye al ensayo.']]);
    const f = r.facs[+b], i = f && RI[f.k]; if (!i) return '';
    if (c === 'n') return box(f.n, [['Qué representa', i.what], ['Cómo se obtiene', i.how]]);
    const pct = f.v * 100, verdict = pct <= 2 ? 'favorable' : pct >= 98 ? 'desfavorable' : 'intermedio';
    return box(f.n, [['Cálculo', esc(dc(f.c)) + '.'],
      ['Límites', limTxt(f) + (f.log ? ' Escala logarítmica entre ambos.' : '') + (f.mult != null ? ` El resultado se multiplica por el factor de concentración ${nf(f.mult, 2)}.` : '')],
      ['Resultado', `${nf(pct, 0)} % del recorrido entre el límite favorable (0 %) y el desfavorable (100 %): ${verdict}. Peso en este índice: ${nf(f.share * 100, 0)} %. Aportación: ${nf(f.pts, 1)} puntos de 100.`],
      ['Significado', i.why], ['Origen de los límites', i.src]]);
  }

  /* ================= Gráficos de la simulación ================= */
  const zip = (a, b) => a.map((x, i) => [x, b[i]]);
  function cyc() {                                            // origen de tiempos: primer contacto de los punzones con el polvo
    const m = R.main, tt = m.t.map(x => x - m.tC), c = m.cons * 1000, d = m.dwell * 1000, tEnd = m.contact * 1000, x1 = Math.max(tt[tt.length - 1], tEnd + 1);
    return { m, tt, c, d, tEnd, x1, XL: 'Tiempo desde el primer contacto (ms)',
      bands: [{ x0: 0, x1: c, label: 'Consolidación', short: 'Cons.', o: 0.6 }, { x0: c, x1: c + d, label: 'Permanencia', short: 'Perm.' }, { x0: c + d, x1: tEnd, label: '', o: 0.6 }],
      hIn: zip(tt, m.band).filter(q => q[0] <= tEnd + 1e-6), hOut: zip(tt, m.tab).filter(q => q[0] >= tEnd - 1e-6) };
  }
  function mixSer(fx, fy) {
    const multi = R.sweeps.length > 1, out = [];
    R.sweeps.forEach((s, i) => {
      out.push({ name: multi ? layerName(i) : 'Velocidad actual', c: SCOL[i], pts: s.cur.map(p => [fx(p), fy(p)]) });
      if (!multi) { out.push({ name: 'Cuasiestático (0,033 mm/s)', c: SCOL[1], dash: true, pts: s.slow.map(p => [fx(p), fy(p)]) }); out.push({ name: 'Rápido (300 mm/s)', c: SCOL[2], dash: true, pts: s.fast.map(p => [fx(p), fy(p)]) }); }
    });
    return out;
  }
  const okRows = () => (R.xfit || []).flatMap(f => (f ? f.rows.filter(r => r.ok) : []));
  const scat = (fx, fy) => okRows().map(r => ({ x: fx(r), y: fy(r) })).filter(q => Number.isFinite(q.x) && Number.isFinite(q.y));
  const sf0 = () => Math.floor(Math.min(...R.sweeps.flatMap(s => s.cur).map(p => p.SF), ...okRows().map(r => r.SF)) * 20) / 20;
  const wdots = (fx, fy) => R.zones.map(z => ({ x: fx(z), y: fy(z), label: R.zones.length > 1 ? z.short : 'Punto de trabajo', left: fx(z) > R.Pmax * 0.6 }));
  // Especificación de cada gráfico; `kind` distinto de 'xy' para el 3D y la sección
  const SP = {
    ft: () => { const q = cyc(); return { title: 'Perfil fuerza–tiempo de la compresión principal', tip: 'c:ft', xl: q.XL, yl: 'Fuerza (kN)', xu: 'ms', yu: 'kN', x0: 0, x1: q.x1, series: [{ name: 'Fuerza', c: SCOL[0], pts: zip(q.tt, q.m.F) }], bands: q.bands, marks: [{ x: q.tEnd, label: 'Despegue' }] }; },
    ht: () => { const q = cyc(); return { title: 'Thickness en matriz durante la compresión principal', tip: 'c:ht', xl: q.XL, yl: 'Thickness en matriz (mm)', xu: 'ms', yu: 'mm', yd: 3, x0: 0, x1: q.x1, y0: 0,
      series: [{ name: 'Thickness en matriz', c: SCOL[0], pts: q.hIn }, { name: 'Altura de banda tras el despegue', c: SCOL[1], pts: q.hOut }], bands: q.bands, marks: [{ x: q.tEnd, label: 'Despegue' }] }; },
    rec: () => { const q = cyc(), m = q.m; return { title: 'Descompresión y recuperación elástica axial (escala ampliada)', tip: 'c:rec', xl: q.XL, yl: 'Altura de banda (mm)', xu: 'ms', yu: 'mm', yd: 3, x0: q.c - q.d * 0.25, x1: q.x1, y0: Math.max(0, m.bandMin * 0.97), y1: m.bandMin + (m.hDet - m.bandMin) * 3.2 + 0.02,
      series: [{ name: 'Thickness en matriz', c: SCOL[0], pts: q.hIn }, { name: 'Altura de banda tras el despegue', c: SCOL[1], pts: q.hOut }], bands: [{ x0: q.c, x1: q.c + q.d, label: 'Permanencia', short: 'Perm.' }], marks: [{ x: q.tEnd, label: 'Despegue' }] }; },
    vel: () => { const q = cyc(), m = q.m, vv = zip(q.tt, m.vp); return { title: 'Velocidad de los punzones en la compresión principal', tip: 'c:vel', xl: q.XL, yl: 'Velocidad (mm/s)', xu: 'ms', yu: 'mm/s', yd: 0, x0: 0, x1: q.x1, y0: 0,
      series: [{ name: 'Aproximación (consolidación)', c: SCOL[0], pts: vv.filter(p => p[0] <= q.c + 1e-6).map(p => [p[0], Math.abs(p[1])]) }, { name: 'Separación (descompresión)', c: SCOL[1], pts: vv.filter(p => p[0] >= q.c + q.d - 1e-6).map(p => [p[0], Math.abs(p[1])]) }], bands: [{ x0: q.c, x1: q.c + q.d, label: 'Permanencia', short: 'Perm.' }] }; },
    traj: () => { const T = R.traj, stn = T.stations.filter(s => s.kind !== 'mark'); return { title: 'Trayectoria de las puntas de los punzones en una revolución', tip: 'c:traj', xl: 'Tiempo desde el inicio del llenado (ms)', yl: 'Cota sobre el plato (mm)', xu: 'ms', yu: 'mm', xd: 1, x0: 0, x1: T.tRev,
      hlines: [{ y: 0, label: 'Superficie del plato' }], bands: stn.map((s, i) => ({ x0: s.t0, x1: s.t1, label: String(i + 1), o: s.kind === 'fill' ? 0.6 : 1 })),
      series: [{ name: 'Punta del punzón superior', c: SCOL[0], pts: zip(T.t, T.up) }, { name: 'Punta del punzón inferior', c: SCOL[1], pts: zip(T.t, T.low) }] }; },
    tab: () => ({ title: 'Tabletabilidad', tip: 'c:tab', xl: 'Presión de compactación (MPa)', yl: 'Resistencia a la tracción σt (MPa)', xu: 'MPa', yu: 'MPa', xd: 0, x0: 0, series: mixSer(p => p.P, p => p.st), dots: wdots(z => z.P, z => z.st), scatter: scat(r => r.P, r => r.st), hlines: [{ y: 1.7, label: 'Objetivo 1,7 MPa' }] }),
    cmp: () => ({ title: 'Compresibilidad', tip: 'c:cmp', xl: 'Presión de compactación (MPa)', yl: 'Fracción sólida', xu: 'MPa', yu: '', xd: 0, yd: 3, x0: 0, y0: sf0(), y1: 1, series: mixSer(p => p.P, p => p.SF), dots: wdots(z => z.P, z => z.SFout), scatter: scat(r => r.P, r => r.SF) }),
    cpt: () => ({ title: 'Compactabilidad', tip: 'c:cpt', xl: 'Fracción sólida', yl: 'Resistencia a la tracción σt (MPa)', xu: '', yu: 'MPa', xd: 3, x0: sf0(), x1: 1, series: mixSer(p => p.SF, p => p.st), dots: R.zones.map(z => ({ x: z.SFout, y: z.st, label: '', left: true })), scatter: scat(r => r.SF, r => r.st) }),
    c3d: () => ({ kind: '3d', title: 'Espacio presión – fracción sólida – resistencia a la tracción', tip: 'c:c3d' }),
    hk: () => { const multi = R.sweeps.length > 1, s = R.sweeps.map((w, i) => ({ name: multi ? layerName(i) : 'Carga (ley de la mezcla)', c: SCOL[i], pts: w.cur.map(p => [p.P, Math.log(1 / (1 - p.SFin))]) }));
      if (R.heckelLoop.length) s.push({ name: 'Ciclo en matriz con descompresión', c: SCOL[multi ? 3 : 1], pts: R.heckelLoop });
      return { title: 'Heckel', tip: 'c:hk', xl: 'Presión (MPa)', yl: 'ln[1/(1 − D)]', xu: 'MPa', xd: 0, yd: 3, x0: 0, series: s }; },
    kw: () => ({ title: 'Kawakita', tip: 'c:kw', xl: 'Presión (MPa)', yl: 'P/C (MPa)', xu: 'MPa', yu: 'MPa', xd: 0, yd: 0, x0: 0, series: R.sweeps.map((w, i) => ({ name: layerName(i), c: SCOL[i], pts: w.cur.filter(p => p.P >= 5).map(p => [p.P, p.P / (1 - R.laws[i].sf0 / p.SFin)]) })) }),
    sh: () => ({ title: 'Shapiro', tip: 'c:sh', xl: 'Presión (MPa)', yl: 'ln ε', xu: 'MPa', xd: 0, yd: 3, x0: 0, series: R.sweeps.map((w, i) => ({ name: layerName(i), c: SCOL[i], pts: w.cur.map(p => [p.P, Math.log(1 - p.SFin)]) })) }),
    rad: () => ({ title: 'Ciclo de presión radial', tip: 'c:rad', xl: 'Presión axial (MPa)', yl: 'Presión radial (MPa)', xu: 'MPa', yu: 'MPa', xd: 0, yd: 1, x0: 0, y0: 0, series: R.zones.map((z, k) => ({ name: z.name, c: SCOL[k % 4], pts: z.long.path })) }),
    sec: () => ({ kind: 'sec', title: 'Sección del comprimido: fracción sólida por zona', tip: 'c:sec' })
  };
  const CGROUPS = [['Ciclo de compresión', ['ft', 'ht', 'rec', 'vel', 'traj']], ['Mezcla', ['tab', 'cmp', 'cpt', 'c3d']], ['Modelos de compactación', ['hk', 'kw', 'sh', 'rad']], ['Comprimido', ['sec']]];
  // Cifras clave de cada gráfico: [etiqueta, valor, clave del cuadro de cálculo]
  // Cifras bajo cada gráfico: solo las que no figuran ya en el plano de la comprimidora ni en la tabla de comprimidos
  function facts(key) {
    const m = R.main, w = R.weak, f = R.sweeps[0].fit;
    return ({
      ft: [['Presión al final de la permanencia', `${nf(m.Pd, 0)} MPa`, 't:pd'], ['Caída de presión durante la permanencia', `${nf((1 - m.Pd / m.Ppk) * 100, 1)} %`, 't:pd']],
      rec: [['Recuperación elástica en matriz', `${nf(m.ERin * 100, 2)} %`, 't:decomp'], ['Recuperación elástica radial', `${nf(R.ERradT * 100, 3)} %`, 'k:diam']],
      vel: [['Py a la velocidad de trabajo', `${nf(R.laws[0].Py, 0)} MPa`, 'k:pyd']],
      traj: [['Carrera del punzón superior', `${nf(R.stroke, 2)} mm`, 't:stroke'], ['Entre precompresión y compresión principal', `${ms(R.tPreMain)} ms`, 't:tpm']],
      cmp: [['Fracción sólida en matriz', nf(R.SFin, 3), 'k:sf']],
      hk: [['Py de Heckel', `${nf(f.heckel.Py, 0)} MPa`, 'h:hPy'], ['A', nf(f.heckel.A, 3), 'h:hA'], ['D0', nf(f.heckel.D0, 3), 'h:D0'], ['DA', nf(f.heckel.DA, 3), 'h:DA'], ['DB', nf(f.heckel.DB, 3), 'h:DB']],
      kw: [['a de Kawakita', nf(f.kawakita.a, 3), 'h:ka'], ['1/b de Kawakita', `${nf(f.kawakita.invb, 1)} MPa`, 'h:kb']],
      sh: [['k de Shapiro', `${nf(f.shapiro.k * 1000, 2)} · 10⁻³/MPa`, 'h:shk'], ['f de Shapiro', `${nf(f.shapiro.f, 4)} MPa⁻⁰·⁵`, 'h:shf']],
      rad: [['Presión radial máxima', `${nf(Math.max(...R.zones.map(z => z.srMax)), 0)} MPa`], ['Presión radial residual', `${nf(R.sresMax, 1)} MPa`], ['Fuerza en el punzón superior / inferior', `${nf(R.axial.FU, 2)} / ${nf(R.axial.FL, 2)} kN`, 'k:transm'], ['Cizalla en la eyección', `${nf(R.tauEj, 2)} MPa`, 'k:tau']],
      sec: R.zones.length > 1 ? [['Zona más débil', w.name]] : []
    })[key] || [];
  }
  const factsHTML = key => { const f = facts(key); return f.length ? `<dl class="facts">${f.map(([l, v, t]) => `<div${t ? ` data-tip="${t}" tabindex="0"` : ''}><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''; };
  function chartBlock(key, W, H) {
    const s = SP[key]();
    if (s.kind === '3d') return `<figure class="chart"><figcaption data-tip="${s.tip}" tabindex="0">${s.title}</figcaption>${R.sweeps.length > 1 ? `<div class="legend">${R.sweeps.map((w, i) => `<span><i style="--c:${SCOL[i]}"></i>${layerName(i)}</span>`).join('')}</div>` : ''}<canvas class="c3d" title="Arrastre para girar" aria-label="Curva tridimensional de presión, fracción sólida y resistencia a la tracción. Arrastre para girar."></canvas></figure>`;
    if (s.kind === 'sec') return `<figure class="chart"><figcaption data-tip="${s.tip}" tabindex="0">${s.title}</figcaption><div class="plot">${sectionSVG(W, H)}</div></figure>`;
    return chart(Object.assign(s, { w: W, h: H }));
  }

  /* ================= Pantalla de simulación ================= */
  function ipcRows() {
    const X = S.x, g = R.g, pct = (e, p) => (e > 0 && p > 0 ? (e / p - 1) * 100 : null);
    // fracción sólida experimental: el sólido de la simulación (peso experimental) en el volumen que da la altura experimental
    let sfx = null;
    if (X.mass > 0 && X.thick > 2 * g.cup) { const vp = g.A * R.bandOut + 2 * g.Vc, vx = g.A * (X.thick - 2 * g.cup) + 2 * g.Vc; sfx = R.SFout * vp / vx; if (!(sfx > 0.2 && sfx < 1)) sfx = null; }
    const rows = [
      { k: 'mass', lab: 'Peso medio', u: 'mg', tip: 'peso', p: R.massPred, d: 1, path: 'x.mass', x: X.mass, step: 0.1, used: X.mass > 0 },
      { k: 'thick', lab: 'Altura', u: 'mm', tip: 'altura', p: R.thick, d: 2, path: 'x.thick', x: X.thick, step: 0.01 },
      { k: 'band', lab: 'Altura de banda', u: 'mm', tip: 'banda', p: R.bandOut, d: 2 },
      g.round ? { k: 'diam', lab: 'Diámetro', u: 'mm', tip: 'diam', p: R.Dout, d: 2 } : { k: 'diam', lab: 'Longitud × anchura', u: 'mm', tip: 'diam', ps: `${nf(R.Lout, 2)} × ${nf(R.Dout, 2)}` },
      { k: 'sf', lab: 'Fracción sólida', u: '–', tip: 'sf', p: R.SFout, d: 3, xd: sfx },
      { k: 'poro', lab: 'Porosidad', u: '%', tip: 'poro', p: (1 - R.SFout) * 100, d: 1, xd: sfx != null ? (1 - sfx) * 100 : null },
      { k: 'st', lab: 'Resistencia a la tracción', u: 'MPa', tip: 'st', p: R.pred.st, d: 2, xd: X.Fb > 0 ? R.weak.st : null },
      { k: 'Fb', lab: 'Resistencia a la ruptura', u: 'N', tip: 'fb', p: R.pred.Fb, d: 0, path: 'x.Fb', x: X.Fb, step: 1, used: X.Fb > 0 },
      { k: 'fri', lab: 'Friabilidad', u: '%', tip: 'fri', ps: R.fri, path: 'x.fri', x: X.fri, step: 0.01, zero: true, d: 2 },
      { k: 'dis', lab: 'Tiempo de disgregación', u: 'min', tip: 'dis', ps: 'sin modelo', path: 'x.dis', x: X.dis, step: 0.1, d: 1 },
      { k: 'er', lab: 'Recuperación elástica axial', u: '%', tip: 'er', p: R.ERaxT * 100, d: 2 },
      { k: 'Fej', lab: 'Fuerza de eyección', u: 'N', tip: 'fej', p: R.pred.Fej, d: 0, path: 'x.Fej', x: X.Fej, step: 1, used: X.Fej > 0 }];
    for (const r of rows) {
      const xv = r.path ? (Number.isFinite(r.x) && (r.zero ? r.x >= 0 : r.x > 0) ? r.x : null) : (r.xd ?? null);
      r.xv = xv; r.diff = r.p != null && xv != null ? pct(xv, r.p) : null;
    }
    return rows;
  }
  const dTxt = d => (d == null ? '' : `${d >= 0 ? '+' : '−'}${nf(Math.abs(d), 1)} %`);
  const warnBox = () => (R.warns.length ? `<div class="warn"><strong>Revise los datos de entrada</strong><ul>${R.warns.map(w => `<li>${esc(dc(w))}</li>`).join('')}</ul></div>` : '');
  const chSelect = (i, key) => `<select data-ch="${i}" aria-label="Gráfico ${i + 1}">${CGROUPS.map(([g, ks]) => `<optgroup label="${g}">${ks.map(k => `<option value="${k}" ${k === key ? 'selected' : ''}>${esc(SP[k]().title)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  const PRESSCAP = 'Centros de matriz desplegados sobre una recta; giro de izquierda a derecha. A escala: arcos, paso entre matrices y cotas de las puntas (escala vertical propia). Esquemático: tamaño de punzones, plato y rodillos. Cada valor muestra su cálculo al pasar el cursor.';
  const VIEWS = {};
  VIEWS.simulacion = {
    mount(v) {
      const rows = ipcRows();
      v.innerHTML = `<div id="warn"></div>
        <section class="card"><header><h2>Plano lineal desarrollado de la comprimidora: parámetros de proceso en cada fase del ciclo</h2><div class="meta" id="pressMeta"></div></header><div class="pressbox" id="pressBox"></div></section>
        <div class="row3">
          <section class="card ipcc"><header><h2>Comprimidos/núcleos (IPCs/PCAs)</h2><span class="meta"><i class="key"></i>usado en el cálculo</span></header>
            <table class="ipc"><thead><tr><th scope="col">Atributo</th><th scope="col">Previsto</th><th scope="col">Experimental</th><th scope="col">Diferencia</th></tr></thead><tbody>
            ${rows.map(r => `<tr><td data-tip="k:${r.tip}" tabindex="0"><span id="ipc-l-${r.k}">${r.lab}</span><small>${r.u === '–' ? '' : r.u}</small></td><td class="v"><output id="ipc-p-${r.k}"></output></td><td class="v">${r.path
              ? `<input id="ipc-x-${r.k}" data-p="${r.path}" data-opt="${r.zero ? 0 : 1}" type="number" min="0" step="${r.step}" aria-label="${r.lab}, valor experimental" value="${r.xv != null ? r.xv : ''}">`
              : `<output id="ipc-x-${r.k}"></output>`}</td><td class="d" id="ipc-d-${r.k}"></td></tr>`).join('')}
            </tbody></table></section>
          ${[0, 1].map(i => `<section class="card viewer" data-v="${i}"><header>${chSelect(i, S.ui.ch[i])}<button type="button" class="btn ghost small" data-big="${i}">Ampliar</button></header><div class="vbody"></div></section>`).join('')}
          <section class="card riskc"><header><h2>Análisis de riesgo</h2><span class="meta">índice 0–100</span></header><div class="rstrip" id="rstrip"></div></section>
        </div>`;
    },
    update(v) {
      $('#warn', v).innerHTML = warnBox();
      const pb = $('#pressBox', v), P = window.SimPress.svg(S, R, { width: Math.max(760, pb.clientWidth - 2) });
      putPress(pb, P);
      const sp = (t, tip) => `<span data-tip="${tip}" tabindex="0">${t}</span>`;
      $('#pressMeta', v).innerHTML = [sp(`<b>${nf(S.m.rpm, 0)}</b> rpm`, 't:rev'), sp(`velocidad tangencial <b>${nf(R.v / 1000, 3)}</b> m/s`, 't:vtan'), sp(`paso <b>${nf(R.pitch, 2)}</b> mm`, 't:pitch'),
        sp(`<b>${nf(R.output, 0)}</b> comprimidos/h`, 't:out'), sp(`una revolución <b>${nf(R.cycle * 1000, 0)}</b> ms`, 't:rev'), `<span class="lnk" data-tip="x:press" tabindex="0">cómo leer el plano</span>`].join(' · ');
      const act = document.activeElement;
      for (const r of ipcRows()) {
        $('#ipc-p-' + r.k).textContent = r.ps != null ? r.ps : nf(r.p, r.d);
        const x = $('#ipc-x-' + r.k);
        if (r.path) { if (x !== act) x.value = r.xv != null ? r.xv : ''; x.classList.toggle('used', !!r.used); }
        else { x.textContent = r.xv != null ? nf(r.xv, r.d) : ''; x.classList.toggle('used', r.xv != null); x.hidden = r.xv == null; }
        $('#ipc-d-' + r.k).textContent = r.k === 'fri' && r.xv > 1 ? '> 1,0 %' : dTxt(r.diff);
      }
      $$('.viewer', v).forEach(el => drawViewer(el));
      $('#rstrip', v).innerHTML = R.risks.map((r, ri) => `<button type="button" class="rk ${r.cls}" data-risk="${ri}" aria-haspopup="dialog"><span class="n">${r.name}</span><span class="s"><b>${nf(r.score, 0)}</b> · ${r.level.toLowerCase()}</span><span class="meter"><b style="width:${clamp(r.score, 2, 100)}%"></b></span></button>`).join('');
    }
  };
  const riskDetail = ri => { const r = R.risks[ri];
    return `<div class="rdet"><h3>${r.name}: ${nf(r.score, 0)} de 100, ${r.level.toLowerCase()} · <span data-tip="r:${ri}" tabindex="0">cómo se calcula</span></h3><ul>${r.facs.map((f, fi) => [f, fi]).sort((a, b) => b[0].pts - a[0].pts).map(([f, fi]) =>
      `<li><span class="fn" data-tip="f:${ri}:${fi}:n" tabindex="0">${f.n}</span><span class="mini" data-tip="f:${ri}:${fi}:b" tabindex="0" aria-label="Cálculo y límites de ${esc(f.n.toLowerCase())}"><i><b style="width:${f.v * 100}%"></b></i></span><span class="d">${esc(dc(f.d))}</span></li>`).join('')}</ul></div>`; };
  const fitMode = () => getComputedStyle($('#view')).getPropertyValue('--fit').trim() === '1';
  function drawViewer(el) {
    const i = +el.dataset.v, key = S.ui.ch[i], body = $('.vbody', el), W = clamp(Math.round(body.clientWidth || 420), 300, 760), fit = fitMode();
    let H = clamp(Math.round(W * 0.56), 190, 300);
    const put = () => { for (const f of $$('figure.chart[data-id]', body)) delete CH[f.dataset.id]; body.innerHTML = chartBlock(key, W, H) + factsHTML(key); };
    put();
    if (fit) {                                               // la altura del gráfico es la que deja libre la tarjeta
      const cv = $('canvas.c3d', body), top = body.getBoundingClientRect().top;
      if (cv) { const used = body.lastElementChild.getBoundingClientRect().bottom - top - cv.getBoundingClientRect().height, wc = Math.max(240, Math.min(W, Math.round((body.clientHeight - used - 4) / 0.6))); cv.style.width = wc + 'px'; cv.style.margin = '0 auto'; }
      else for (let n = 0; n < 2; n++) {
        const sv = $('.plot svg', body), k = sv ? sv.getBoundingClientRect().width / W || 1 : 1, free = body.clientHeight - (body.lastElementChild.getBoundingClientRect().bottom - top) - 3;
        const H1 = clamp(Math.round(H + free / k), 150, Math.round(W * 0.95));
        if (Math.abs(H1 - H) < 3) break; H = H1; put();
      }
    }
    bindCharts(body); bind3D(body);
  }
  const putPress = (pb, P) => { pb.innerHTML = P.svg; const sv = pb.firstElementChild; if (P.w > pb.clientWidth + 1 && P.w <= pb.clientWidth * 1.16) { sv.style.width = '100%'; sv.style.height = 'auto'; } };
  function openRisk(ri) {
    const dlg = $('#big'), r = R.risks[ri]; $('#bigT').textContent = 'Análisis de riesgo: ' + r.name;
    $('#bigB').innerHTML = riskDetail(ri) + `<p class="cap">Cada barra sitúa el factor entre su límite favorable (izquierda) y su límite desfavorable (derecha). El cálculo, los límites y su origen aparecen al pasar el cursor por el nombre o por la barra.</p>`;
    if (!dlg.open) dlg.showModal();
  }
  function openBig(key) {
    const dlg = $('#big'); $('#bigT').textContent = SP[key]().title;
    $('#bigB').innerHTML = chartBlock(key, 1040, 420) + factsHTML(key) + (UI.detail ? UI.detail(key) : '');
    if (!dlg.open) dlg.showModal();
    bindCharts(dlg); bind3D(dlg);
  }

  function render(full) {
    R = compute(S); R.traj = E.trajectory(S, R); R.warns.push(...R.traj.warns);
    const sig = String(S.x.Fej > 0);
    if (sig !== lockSig) { const first = lockSig === ''; lockSig = sig; if (!first) renderInputs(); }
    syncForm(); save();
    const v = $('#view'), V = VIEWS[tab] || VIEWS.simulacion;
    if (mounted !== tab || full) { const sy = $('#scroll').scrollTop; for (const k in CH) delete CH[k]; V.mount(v); mounted = tab; $('#scroll').scrollTop = sy; fillCV(v); }
    V.update(v);
  }
  const refreshAll = () => { renderInputs(); render(true); };
  function setTab() {
    const h = location.hash.replace('#', ''); tab = TABS.includes(h) ? h : 'simulacion';
    $$('#tabs a').forEach(a => (a.getAttribute('href') === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.body.dataset.tab = tab; mounted = ''; render(true); $('#scroll').scrollTop = 0;
  }

  /* ================= Eventos ================= */
  function onField(e) {
    const t = e.target, p = t.dataset.p; if (!p || t.readOnly) return false;
    if (t.tagName === 'SELECT') {
      setP(p, t.value);
      if (p === 't.type') Object.assign(S.t, toolDims(t.value));
      if (p === 'sc.type') Object.assign(S.sc, toolDims(t.value));
      refreshAll(); return true;
    }
    const raw = t.value.trim(), v = parseFloat(raw);
    if (t.dataset.def) { if (raw !== '' && !(v >= 0)) return true; setP(p, raw === '' ? null : v); render(); return true; }
    if (t.dataset.opt) { if (raw !== '' && !(t.dataset.opt === '0' ? v >= 0 : v > 0)) return true; setP(p, raw === '' ? null : v); render(); return true; }
    if (!Number.isFinite(v)) return true;
    setP(p, v); render(); return true;
  }
  function start() {
    const inputs = $('#inputs'), view = $('#view');
    inputs.addEventListener('input', e => {
      if (onField(e)) return;
      const t = e.target;
      if (t.dataset.ov) {                                         // valor experimental de la mezcla
        const ly = S.layers[S.ui.layer], v = parseFloat(t.value);
        if (t.value.trim() !== '' && !(v > 0)) return;
        if (t.dataset.ov === 'DA' && v >= 1) return;
        if (v > 0) ly.ov[t.dataset.ov] = v; else delete ly.ov[t.dataset.ov];
        render(); return;
      }
      if (t.dataset.c) {
        const [i, k, key] = t.dataset.c.split(','), c = S.layers[+i].comps[+k];
        if (key === 'name') c.name = t.value; else if (key === 'lub' || key === 'fix') c[key] = t.checked;
        else if ((key === 'DA' || key === 'cNu') && t.value.trim() === '') c[key] = null;   // sin dato: DA de la densidad compactada, pendiente común
        else { const v = parseFloat(t.value); if (!Number.isFinite(v) || (key !== 'w' && key !== 'Tm' && key !== 'cNu' && v <= 0) || v < 0 || (key === 'DA' && v >= 1)) return; c[key] = v; }
        render();
      }
    });
    inputs.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.def && t.value.trim() === '') t.value = AUTO[t.dataset.def];
      if (!t.dataset.xp) return;                                  // dato experimental de compactación
      const [i, k, f] = t.dataset.xp.split(','), ly = S.layers[+i], v = parseFloat(t.value);
      while (ly.xp.length <= +k) ly.xp.push({});
      ly.xp[+k][f] = t.value.trim() !== '' && v > 0 ? v : null;
      render();
    });
    inputs.addEventListener('click', e => {
      const q = s => e.target.closest(s);
      let b;
      if ((b = q('[data-layer]'))) { S.ui.layer = +b.dataset.layer; S.ui.comp = null; renderInputs(); save(); if (tab === 'mezcla') render(); return; }
      if ((b = q('.ib'))) { const hp = document.getElementById(b.getAttribute('aria-controls')), open = hp.hidden; hp.hidden = !open; b.setAttribute('aria-expanded', open); if (open) HOPEN.add(b.dataset.h); else HOPEN.delete(b.dataset.h); return; }
      if ((b = q('[data-ctl] button'))) {
        const st = b.parentNode.dataset.ctl, kind = b.dataset.v; if (ctlOf(st) === kind) return;
        // el campo que pasa a ser dato de entrada parte del valor que el simulador estaba calculando
        if (kind === 'pos') S.m[st + 'DepthL'] = +R.calc[st + 'DepthL'].toFixed(3); else if (R.calc[st + 'F'] > 0) S.m[st + 'F'] = +R.calc[st + 'F'].toFixed(2);
        S.ctl[st] = kind; refreshAll(); return;
      }
      if ((b = q('[data-cx]'))) { S.ui.comp = S.ui.comp === b.dataset.cx ? null : b.dataset.cx; renderInputs(); return; }
      if ((b = q('[data-del]'))) { const [i, k] = b.dataset.del.split(','); if (S.layers[+i].comps.length > 1) { S.layers[+i].comps.splice(+k, 1); S.ui.comp = null; refreshAll(); } return; }
      if ((b = q('[data-add]'))) { S.layers[+b.dataset.add].comps.push(comp($('#addLib').value, 5)); refreshAll(); return; }
      if ((b = q('[data-xpadd]'))) { const ly = S.layers[+b.dataset.xpadd]; if (!ly.xp.length) ly.xp.push({}); ly.xp.push({}); refreshAll(); return; }
      if ((b = q('[data-xpdel]'))) { const [i, k] = b.dataset.xpdel.split(','); S.layers[+i].xp.splice(+k, 1); refreshAll(); }
    });
    view.addEventListener('input', e => { if (e.target.dataset.ch != null) return; if (onField(e)) return; if (VIEWS[tab] && VIEWS[tab].input) VIEWS[tab].input(e); });
    view.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.def && t.value.trim() === '') t.value = AUTO[t.dataset.def];
      if (t.dataset.ch != null) { S.ui.ch[+t.dataset.ch] = t.value; save(); drawViewer(t.closest('.viewer')); }
    });
    view.addEventListener('click', e => {
      const q = s => e.target.closest(s);
      let b;
      if ((b = q('[data-big]'))) { openBig(S.ui.ch[+b.dataset.big]); return; }
      if ((b = q('[data-risk]'))) { openRisk(+b.dataset.risk); return; }
      if ((b = q('.ib'))) { const hp = document.getElementById(b.getAttribute('aria-controls')), open = hp.hidden; hp.hidden = !open; b.setAttribute('aria-expanded', open); if (open) HOPEN.add(b.dataset.h); else HOPEN.delete(b.dataset.h); return; }
      if (VIEWS[tab] && VIEWS[tab].click) VIEWS[tab].click(e);
    });
    $('#bigX').addEventListener('click', () => $('#big').close());
    $('#big').addEventListener('click', e => { if (e.target === $('#big')) $('#big').close(); });
    $('#big').addEventListener('close', () => { hidePop(); document.body.appendChild(pop); $('#bigB').innerHTML = ''; });
    $('#segMode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const prev = S.mode; S.mode = b.dataset.v; S.ui.layer = 0; S.ui.comp = null; S.ui.risk = null;
      if (S.mode === 'tit' && S.layers[0].fillDepth === 8) S.layers[0].fillDepth = 3.5;
      if (prev === 'tit' && S.mode !== 'tit' && S.layers[0].fillDepth === 3.5) S.layers[0].fillDepth = 8;
      refreshAll(); });
    $('#btnReset').addEventListener('click', () => { const th = S.ui.theme; S = fixState(DEFAULTS()); S.ui.theme = th; lockSig = ''; refreshAll(); });
    $('#btnTheme').addEventListener('click', () => { S.ui.theme = isDark() ? 'light' : 'dark'; applyTheme(); render(true); });
    $('#btnPanel').addEventListener('click', () => { S.ui.hide = !S.ui.hide; applyPanel(); render(true); });
    applyTheme(); applyPanel();
    $('#scroll').addEventListener('scroll', hidePop, { passive: true });
    inputs.addEventListener('scroll', hidePop, { passive: true });
    window.addEventListener('scroll', hidePop, { passive: true });
    window.addEventListener('hashchange', setTab);
    let rz, lastW = window.innerWidth, lastH = window.innerHeight;
    window.addEventListener('resize', () => { hidePop(); if (window.innerWidth === lastW && window.innerHeight === lastH) return; lastW = window.innerWidth; lastH = window.innerHeight; clearTimeout(rz); rz = setTimeout(() => render(), 140); });
    renderInputs(); setTab();
  }
  const root = document.documentElement, isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  const applyPanel = () => { document.body.classList.toggle('nopanel', !!S.ui.hide); const b = $('#btnPanel'); b.textContent = S.ui.hide ? 'Mostrar datos de entrada' : 'Ocultar datos de entrada'; b.setAttribute('aria-pressed', !!S.ui.hide); };
  const applyTheme = () => { if (S.ui.theme) root.dataset.theme = S.ui.theme; $('#btnTheme').textContent = isDark() ? 'Fondo blanco' : 'Fondo antracita'; };

  /* Cuadro de cálculo único para todo elemento con data-tip */
  const pop = document.createElement('div');
  pop.id = 'pop'; pop.className = 'pop'; pop.setAttribute('role', 'tooltip'); pop.hidden = true;
  let popEl = null;
  function showPop(el) {
    const html = tipHTML(el.dataset.tip); if (!html) return;
    if (popEl && popEl !== el) popEl.removeAttribute('aria-describedby');
    const host = el.closest('dialog') || document.body; if (pop.parentNode !== host) host.appendChild(pop);
    popEl = el; pop.innerHTML = html; pop.hidden = false; el.setAttribute('aria-describedby', 'pop');
    const r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    let y = r.bottom + 8; if (y + ph > vh - 8) y = r.top - ph - 8; if (y < 8) y = 8;
    pop.style.left = clamp(r.left, 8, Math.max(8, vw - pw - 8)) + 'px'; pop.style.top = y + 'px';
  }
  function hidePop() { if (popEl) popEl.removeAttribute('aria-describedby'); popEl = null; pop.hidden = true; }
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (el) { if (el !== popEl) showPop(el); } else if (popEl && document.activeElement !== popEl) hidePop();
  });
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) showPop(el); else hidePop(); });
  document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) showPop(el); else hidePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(); });

  const UI = window.SimUI = {
    get S() { return S; }, get R() { return R; }, get tab() { return tab; },
    $, $$, nf, dc, esc, ms, clamp, SCOL, MODES, H, HT, HN, KT, TT, CT, TIPX, VIEWS, SP, CGROUPS, CH, AUTO, LIM, RI, OVS,
    nLayers, layerName, fld, lockRow, isStd, planTag, ctlOf, chart, chartParts, bindCharts, bind3D, draw3D, sectionSVG, punchFig, tabletFig, cupGeo,
    facts, factsHTML, chartBlock, ipcRows, dTxt, warnBox, riskDetail, render, refreshAll, save, tipHTML, allExp, SRC, PRESSCAP, cyc, CV, putPress
  };
  document.addEventListener('DOMContentLoaded', () => { document.body.appendChild(pop); start(); });
})();
