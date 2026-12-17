/* Mapa de atributos de la mezcla: los CQAs de la mezcla que pesan sobre los CQAs del comprimido.
   - Radio r = 10·(1 − v). v es el factor normalizado del análisis de riesgo, con sus mismos límites;
     r = 5 es el punto medio entre el límite favorable y el desfavorable.
   - Impacto: puntos que el atributo de esa mezcla aporta ahora a los índices de riesgo del comprimido.
   - Objetivo: valor del atributo que da r = 5; óptimo: límite favorable (r = 10).
   - Propuestas: cambios de composición evaluados con el motor completo. Solo cambian las propiedades que
     el modelo deriva de la composición; densidades, tamaño de partícula, flujo y humedad son datos medidos.
   - Contraste con los valores guía del MCS para compresión directa (Leane et al., 2015, tabla 2). */
(function (root) {
  'use strict';
  const E = root.SimEngine, D = root.SimData, clamp = E.clamp;

  const GROUPS = [
    { id: 'flow', n: 'Flujo y llenado' },
    { id: 'dens', n: 'Densificación y aire' },
    { id: 'coh', n: 'Cohesión del compacto' },
    { id: 'fric', n: 'Fricción y lubricación' },
    { id: 'surf', n: 'Superficie y adherencia' }];
  // kind: 'medido' (dato experimental de la mezcla), 'composición' (sale de la fórmula), 'modelo' (lo calcula el modelo con la mezcla y el proceso)
  const AX = {
    fi: { g: 'flow', n: 'Capacidad de llenado de la matriz', s: 'Llenado de la matriz', q: 'Índice de llenado', u: '', d: 2, kind: 'modelo',
      inp: 'Velocidad de flujo por las boquillas, densidad aparente y profundidad de llenado; velocidad del plato, longitud del alimentador y factor de llenado.' },
    carr: { g: 'flow', n: 'Índice de Carr', s: 'Índice de Carr', q: 'Índice de Carr', u: '%', d: 1, kind: 'medido',
      inp: 'Densidad aparente y densidad compactada de la mezcla.' },
    dmin: { g: 'flow', n: 'Formación de bóveda sobre la matriz', s: 'Bóveda en la matriz', q: 'Orificio mínimo de flujo ÷ diámetro hidráulico de la matriz', u: '', d: 2, kind: 'medido',
      inp: 'Velocidad de flujo por las boquillas de 10, 15 y 25 mm (ajuste de Beverloo) y tamaño de la matriz.' },
    air: { g: 'dens', n: 'Evacuación del aire', s: 'Evacuación del aire', q: 'Tiempo de evacuación del aire ÷ tiempo disponible', u: '', d: 2, kind: 'modelo',
      inp: 'd10, d50 y d90 (diámetro de Sauter), porosidad y altura del lecho; tiempo de consolidación y precompresión.' },
    sf: { g: 'dens', n: 'Margen frente a la sobrecompresión', s: 'Sobrecompresión', q: 'Fracción sólida en matriz', u: '', d: 3, kind: 'modelo',
      inp: 'Presión de fluencia de la mezcla y fuerza de compresión.' },
    vis: { g: 'dens', n: 'Sensibilidad a la velocidad de deformación', s: 'Sensibilidad a la velocidad', q: 'Aumento de Py a la velocidad de trabajo', u: '%', d: 0, kind: 'modelo',
      inp: 'Py lento y rápido de los componentes (SRS) y velocidad del punzón.' },
    st: { g: 'coh', n: 'Compactabilidad', s: 'Compactabilidad', q: 'Resistencia a la tracción', u: 'MPa', d: 2, kind: 'modelo',
      inp: 'σ0 y b de los componentes y fracción sólida alcanzada.' },
    er: { g: 'coh', n: 'Recuperación elástica frente a resistencia', s: 'Recuperación elástica', q: 'Recuperación elástica axial ÷ resistencia a la tracción', u: '%/MPa', d: 2, kind: 'modelo',
      inp: 'Módulo de Young, coeficiente de Poisson, Py y SRS de la mezcla; resistencia a la tracción.' },
    res: { g: 'coh', n: 'Presión radial residual frente a resistencia', s: 'Presión radial residual', q: 'Presión radial residual ÷ resistencia a la tracción', u: '', d: 1, kind: 'modelo',
      inp: 'Py y coeficiente de Poisson de la mezcla; resistencia a la tracción.' },
    tau: { g: 'fric', n: 'Fricción en la eyección', s: 'Fricción en la eyección', q: 'Tensión de cizalla en la eyección', u: 'MPa', d: 2, kind: 'modelo',
      inp: 'Coeficiente de fricción con la pared de la matriz (lubricación) y presión radial residual.' },
    lub: { g: 'fric', n: 'Nivel de lubricante', s: 'Lubricante', q: 'Lubricante en la mezcla', u: '%', d: 2, kind: 'composición',
      inp: 'Porcentaje de lubricante de la fórmula.' },
    tm: { g: 'surf', n: 'Componente de bajo punto de fusión', s: 'Bajo punto de fusión', q: 'Punto de fusión del componente más fusible', u: '°C', d: 0, kind: 'composición',
      inp: 'Punto de fusión y concentración del componente más fusible (por encima del 5 %).' },
    fin: { g: 'surf', n: 'Finos', s: 'Finos (d10)', q: 'd10', u: 'µm', d: 0, kind: 'medido',
      inp: 'Distribución de tamaño de partícula de la mezcla.' },
    moi: { g: 'surf', n: 'Humedad', s: 'Humedad', q: 'Contenido de humedad', u: '%', d: 1, kind: 'medido',
      inp: 'Contenido de humedad de la mezcla.' }
  };
  // Medidas documentadas en la bibliografía, por familia (texto con su cita; no sustituyen al ensayo)
  const LIT = {
    flow: ['Un deslizante (sílice coloidal anhidra) mejora el flujo hasta una concentración óptima que depende del excipiente (Majerová et al., 2016).',
      'Si las propiedades de la mezcla no alcanzan las de compresión directa, el MCS sitúa el producto en granulación por vía seca o por vía húmeda (Leane et al., 2015).'],
    dens: ['Por encima de una fracción sólida de 0,90 aumenta el riesgo de decapado y de laminación por regiones locales de alta densidad (Leane et al., 2015).',
      'El decapado se correlaciona con una recuperación elástica en matriz alta, un coeficiente de Poisson alto, una resistencia a la tracción baja y la presión radial en la pared de la matriz (Paul y Sun, 2017).'],
    coh: ['Guía del MCS: resistencia a la tracción superior a 1,0 MPa a una fracción sólida de 0,85; con más de 1,7 MPa a una fracción sólida inferior a 0,90 el comprimido suele resistir el procesado posterior (Leane et al., 2015).',
      'El decapado se correlaciona con una recuperación elástica en matriz alta, un coeficiente de Poisson alto, una resistencia a la tracción baja y la presión radial en la pared de la matriz (Paul y Sun, 2017).'],
    fric: ['Aumentar el estearato de magnesio reduce la tensión de eyección (Osamura et al., 2016).',
      'La lubricación adicional de la mezcla reduce la resistencia a la tracción del comprimido (Osman et al., 2026): el nivel de lubricante se fija con los dos atributos a la vista.'],
    surf: ['La adherencia a los punzones es multifactorial: una sola medida rara vez la resuelve y puede agravar otro problema; la estrategia combina principio activo, formulación, tooling y proceso (Chattoraj et al., 2018).',
      'Con tamaños de partícula bajos aparecen problemas electrostáticos, de flujo y de adhesión; el intervalo deseable de d50 para comprimir es de 50 a 500 µm (Leane et al., 2015).']
  };
  const LEVEL = r => (r >= 7.5 ? ['Favorable', 'good'] : r >= 5 ? ['Aceptable', 'warning'] : r >= 2.5 ? ['En riesgo', 'serious'] : ['Crítico', 'critical']);

  // Valor del atributo que da el radio rT (inversa de la normalización del análisis de riesgo)
  function target(a, rT) {
    const m = a.mult != null ? a.mult : 1, vT = 1 - rT / 10;
    if (m <= 0 || vT / m >= 1) return null;                     // con ese factor de concentración el radio nunca baja de rT
    let lo = 0, hi = 1; const y = vT / m;
    for (let i = 0; i < 50; i++) { const t = (lo + hi) / 2; if (t * t * (3 - 2 * t) < y) lo = t; else hi = t; }
    const t = (lo + hi) / 2;
    return a.log ? Math.pow(10, Math.log10(a.lo) + t * (Math.log10(a.hi) - Math.log10(a.lo))) : a.lo + t * (a.hi - a.lo);
  }

  function map(R, li) {
    const q = R.blendQ[li] || R.blendQ[0];
    const axes = q.ax.map(a => { const m = AX[a.k], lv = LEVEL(a.r);
      return Object.assign({}, a, m, { gi: GROUPS.findIndex(g => g.id === m.g), tgt: target(a, 5), opt: a.lo, up: a.lo > a.hi, level: lv[0], cls: lv[1] }); });
    const n = axes.length, ok = axes.filter(a => a.r >= 5).length;
    const sw = axes.reduce((s, a) => s + a.ws, 0);
    const lim = axes.reduce((a, b) => (b.r < a.r ? b : a), axes[0]);
    return { li: q.i, axes, idx: { n, ok, ip: ok / n, mean: axes.reduce((s, a) => s + a.r, 0) / n, wmean: axes.reduce((s, a) => s + a.ws * a.r, 0) / sw,
      pts: axes.reduce((s, a) => s + a.pts, 0), lim } };
  }

  /* ---------- Contraste con los valores guía del MCS (Leane et al., 2015, tabla 2) ---------- */
  function mcs(R, li) {
    const l = R.L[li], ly = l.ly, bl = l.bl, sw = R.sweeps[li] ? R.sweeps[li].cur : [];
    const lnSg = Math.log(l.fl.sg), d43 = ly.d50 * Math.exp(0.5 * lnSg * lnSg);
    const st85 = bl.s0 * Math.exp(-bl.b * 0.15);
    let p85 = null;
    for (let k = 1; k < sw.length; k++) if (sw[k - 1].SF < 0.85 && sw[k].SF >= 0.85) { const t = (0.85 - sw[k - 1].SF) / (sw[k].SF - sw[k - 1].SF); p85 = sw[k - 1].P + t * (sw[k].P - sw[k - 1].P); break; }
    if (p85 == null && sw.length && sw[0].SF >= 0.85) p85 = sw[0].P;
    const zs = R.zones.filter(z => z.i === li), zw = zs.reduce((a, z) => (z.st < a.st ? z : a), zs[0]);
    const row = (n, v, d, u, guide, ok, note) => ({ n, v, d, u, guide, ok, note: note || '' });
    return [
      row('D[4,3], diámetro medio en volumen', d43, 0, 'µm', '> 80 µm', d43 > 80, 'Estimado con d50 y la dispersión de d10 y d90 (distribución log-normal).'),
      row('d10', ly.d10, 0, 'µm', '> 30 µm', ly.d10 > 30),
      row('d50', ly.d50, 0, 'µm', '50 a 500 µm', ly.d50 >= 50 && ly.d50 <= 500, 'Intervalo deseable para comprimir, del texto de la referencia.'),
      row('d90', ly.d90, 0, 'µm', '≤ 1000 µm', ly.d90 <= 1000),
      row('Densidad real', ly.rhoTrue, 3, 'g/cm³', '1,0 a 2,5 g/cm³', ly.rhoTrue >= 1 && ly.rhoTrue <= 2.5),
      row('Densidad aparente', ly.rhoB, 2, 'g/cm³', '> 0,5 g/cm³', ly.rhoB > 0.5),
      row('Presión de compactación para una fracción sólida de 0,85', p85, 0, 'MPa', '20 a 125 MPa', p85 == null ? false : p85 >= 20 && p85 <= 125, p85 == null ? `No se alcanza en el intervalo calculado (hasta ${R.Pmax.toFixed(0)} MPa).` : 'Fracción sólida fuera de matriz, a la velocidad de trabajo.'),
      row('Resistencia a la tracción a una fracción sólida de 0,85', st85, 2, 'MPa', '> 1,0 MPa', st85 > 1, 'σ0 × e^(−b × 0,15).'),
      row('Resistencia a la tracción en el punto de trabajo', zw.st, 2, 'MPa', '> 1,7 MPa con fracción sólida < 0,90', zw.st > 1.7 && zw.SFout < 0.9, `Fracción sólida fuera de matriz ${zw.SFout.toFixed(3)}.`),
      row('Sensibilidad al tiempo de permanencia (SRS)', bl.SRS, 1, '%', 'baja (sin valor numérico)', null, 'La referencia no da un límite numérico.')
    ];
  }
  const MCS_NA = 'No disponibles en el simulador: relación de aspecto de las partículas, uniformidad de la mezcla, ángulo efectivo de fricción interna, índice de fractura frágil y dureza de indentación.';

  /* ---------- Propuestas de formulación: cambios de composición evaluados con el motor ---------- */
  const isFix = c => (c.fix != null ? !!c.fix : /^API\b/i.test(c.name));
  const calibrated = (S, R, li) => { const ly = S.layers[li], x = S.x || {};
    return !!(Object.keys(ly.ov || {}).some(k => ly.ov[k] > 0) || (ly.xp && ly.xp.length) || ly.rhoTrue > 0 || x.Fb > 0 || x.Fej > 0); };
  const PK = ['PyS', 'PyF', 's0', 'b', 'E0', 'nu0'];
  /* Estado con otra composición en la capa li. Las propiedades en uso (incluidas las calibradas con datos experimentales)
     se multiplican por la variación relativa que dan las reglas de mezcla; el resto de capas queda como está. */
  function variant(S, R, li, comps) {
    const S2 = JSON.parse(JSON.stringify(S));
    S2.layers.forEach((ly, j) => {
      const l = R.L[j]; if (!l) return;
      const bl = l.bl, a0 = bl.auto, nb = j === li ? E.blend(Object.assign({}, S.layers[j], { comps, ov: {} })) : null, a1 = nb ? nb.auto : a0;
      const inv = (S.layers[j].ov || {}).invb;
      if (j === li) ly.comps = comps.map(c => Object.assign({}, c));
      ly.xp = []; ly.ov = {};
      for (const k of PK) ly.ov[k] = bl[k] * a1[k] / a0[k];
      // ordenada de Heckel en uso (incluida la experimental o la ajustada) con la variación relativa de la regla de mezcla; 1/b de Kawakita, sin cambio
      if (bl.DA > 0 && a0.DA > 0 && a1.DA > 0) ly.ov.DA = Math.min(0.97, bl.DA * a1.DA / a0.DA);
      if (inv > 0) ly.ov.invb = inv;
      if (j === li && S.layers[j].rhoTrue > 0) ly.rhoTrue = +(S.layers[j].rhoTrue * nb.rhoMix / bl.rhoMix).toFixed(4);
    });
    S2.x = Object.assign({}, S2.x, { Fb: null, Fej: null }); S2.m.mu = R.mu;
    return S2;
  }
  const short = n => n.replace(/\s*\(.*\)$/, '');
  function candidates(S, li) {
    const ly = S.layers[li], cs = ly.comps, out = [];
    const idx = cs.map((c, k) => k).filter(k => cs[k].w > 0);
    const exch = idx.filter(k => !cs[k].lub && !isFix(cs[k])), lubs = idx.filter(k => cs[k].lub);
    const clone = () => cs.map(c => Object.assign({}, c));
    const big = exch.length ? exch.reduce((a, k) => (cs[k].w > cs[a].w ? k : a), exch[0]) : -1;
    const STEPS = [5, 10, 20];
    // a) redistribuir entre los excipientes intercambiables presentes
    for (const a of exch) for (const b of exch) if (a !== b) for (const d of STEPS) {
      if (cs[a].w - d < -1e-9) continue;
      const c2 = clone(); c2[a].w = +(c2[a].w - d).toFixed(3); c2[b].w = +(c2[b].w + d).toFixed(3);
      out.push({ type: 'swap', d, from: cs[a].name, to: cs[b].name, label: `Sustituir ${d} puntos de ${short(cs[a].name)} por ${short(cs[b].name)}`, comps: c2.filter(c => c.w > 0) });
    }
    // b) introducir un diluyente de la biblioteca que la fórmula no contiene
    if (big >= 0) for (const name of Object.keys(D.LIB)) {
      const lb = D.LIB[name]; if (lb.role !== 'dil' || cs.some(c => c.name === name && c.w > 0)) continue;
      for (const d of STEPS) {
        if (cs[big].w - d < -1e-9) continue;
        const c2 = clone(); c2[big].w = +(c2[big].w - d).toFixed(3); c2.push(D.comp(name, d));
        out.push({ type: 'add', d, from: cs[big].name, to: name, label: `Sustituir ${d} puntos de ${short(cs[big].name)} por ${short(name)} (biblioteca)`, comps: c2.filter(c => c.w > 0) });
      }
    }
    // c) nivel de lubricante, a costa del excipiente intercambiable mayoritario
    if (big >= 0 && lubs.length) { const k = lubs[0];
      for (const d of [-0.5, -0.25, 0.25, 0.5]) {
        const w = cs[k].w + d; if (w < 0.25 - 1e-9 || w > 2 + 1e-9 || cs[big].w - d < 0) continue;
        const c2 = clone(); c2[k].w = +w.toFixed(3); c2[big].w = +(c2[big].w - d).toFixed(3);
        out.push({ type: 'lub', d, from: cs[big].name, to: cs[k].name, label: `${d > 0 ? 'Subir' : 'Bajar'} ${short(cs[k].name)} de ${cs[k].w.toFixed(2)} a ${w.toFixed(2)} %`, comps: c2 });
      }
    }
    return { list: out, nExch: exch.length, hasLub: lubs.length > 0 };
  }
  function propose(S, R, li) {
    const base = E.compute(variant(S, R, li, S.layers[li].comps));
    const sc0 = base.risks.map(r => r.score), m0 = map(base, li);
    const cand = candidates(S, li);
    const res = cand.list.map(c => {
      const R1 = E.compute(variant(S, R, li, c.comps)), sc1 = R1.risks.map(r => r.score), d = sc1.map((x, i) => x - sc0[i]);
      const m1 = map(R1, li), gain = -d.reduce((s, x) => s + x, 0), worse = Math.max(0, ...d);
      return Object.assign({}, c, { d, gain, worse, score: gain - 2 * d.reduce((s, x) => s + Math.max(0, x), 0), m1,
        out: { st: R1.weak.st, Fb: R1.Fbreak, sf: R1.SFout, er: R1.ERaxT * 100, tau: R1.tauEj, Fej: R1.Fej, srs: R1.L[li].bl.SRS, thick: R1.thick } });
    });
    // de cada pareja de componentes, la mejor cantidad; solo propuestas que mejoran el conjunto sin empeorar ningún índice más de 5 puntos
    const best = {};
    for (const r of res) { if (!(r.score > 0.5) || r.worse > 5) continue; const key = r.type + '|' + r.from + '|' + r.to; if (!best[key] || r.score > best[key].score) best[key] = r; }
    const top = Object.values(best).sort((a, b) => b.score - a.score).slice(0, 5);
    // mejor cambio para cada atributo (aunque no figure entre las propuestas generales)
    const byAxis = {};
    m0.axes.forEach((a, k) => { let bx = null; for (const r of res) { const dr = r.m1.axes[k].r - a.r; if (dr > 0.25 && r.worse <= 5 && (!bx || dr > bx.dr)) bx = { dr, r }; } if (bx) byAxis[a.k] = bx; });
    return { base: { risks: base.risks.map(r => ({ name: r.name, score: r.score })), map: m0,
      out: { st: base.weak.st, Fb: base.Fbreak, sf: base.SFout, er: base.ERaxT * 100, tau: base.tauEj, Fej: base.Fej, srs: base.L[li].bl.SRS, thick: base.thick } },
      top, byAxis, n: res.length, nExch: cand.nExch, hasLub: cand.hasLub, calibrated: calibrated(S, R, li) };
  }

  root.SimBlend = { GROUPS, AX, LIT, LEVEL, map, mcs, MCS_NA, target, propose, variant, candidates, isFix, calibrated };
})(typeof window !== 'undefined' ? window : globalThis);
