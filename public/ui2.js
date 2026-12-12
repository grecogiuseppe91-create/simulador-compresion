/* Interfaz, segunda parte: tablas de detalle, vista «Escalado y transferencia» y vista «Informe»
   (vista previa y exportación a Word y Excel). Depende de ui.js (window.SimUI). */
(function () {
  'use strict';
  const UI = window.SimUI, E = window.SimEngine, { $, $$, nf, dc, esc, clamp, SCOL, MODES, VIEWS, SP, CGROUPS } = UI;
  const { TOOLS, LIB } = window.SimData;
  const gS = () => UI.S, gR = () => UI.R;

  /* ================= Tablas ================= */
  // Celdas: texto o [valor, decimales]. Fila de grupo: { grp: 'texto' }. tips: clave del cuadro de cálculo por fila; htips: por columna.
  const cellTxt = c => (Array.isArray(c) ? nf(c[0], c[1]) : c == null ? '' : String(c));
  const cellVal = c => (Array.isArray(c) ? (Number.isFinite(c[0]) ? +c[0].toFixed(c[1]) : '–') : c == null ? '' : String(c));
  function tableHTML(t) {
    const n = t.head.length;
    return `<div class="tbw"><table class="tb">${t.caption ? `<caption>${esc(t.caption)}</caption>` : ''}<thead><tr>${t.head.map((h, i) => `<th scope="col"${t.htips && t.htips[i] ? ` data-tip="${t.htips[i]}" tabindex="0"` : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r, k) =>
      (r.grp ? `<tr><td class="grp" colspan="${n}">${esc(r.grp)}</td></tr>` : `<tr${t.tips && t.tips[k] ? ` data-tip="${t.tips[k]}" tabindex="0"` : ''}>${r.map(c => `<td>${esc(cellTxt(c))}</td>`).join('')}</tr>`)).join('')}</tbody></table></div>`;
  }
  const tableModel = (t, sheet) => ({ head: t.head, caption: t.caption, sheet: sheet || t.sheet, widths: t.widths,
    rows: t.rows.map(r => (r.grp ? [{ v: r.grp, bold: true }].concat(Array(t.head.length - 1).fill('')) : r.map(cellVal))) });
  const lname = i => UI.layerName(i);
  const un = u => (u === '–' ? '' : u);
  const T = {
    ipc() { const rows = UI.ipcRows();
      return { caption: 'Comprimidos/núcleos (IPCs/PCAs): previsto y experimental', sheet: 'Comprimidos', widths: [24, 9, 11, 14, 13, 29], head: ['Atributo', 'Unidad', 'Previsto', 'Experimental', 'Diferencia (%)', 'Uso del dato experimental'],
        rows: rows.map(r => [r.lab, un(r.u), r.ps != null ? r.ps : [r.p, r.d], r.xv != null ? [r.xv, r.d] : '', r.diff != null ? [r.diff, 1] : '',
          r.xv == null ? '' : r.used ? 'La simulación lo usa en lugar del previsto' : r.path ? 'Comparación; no modifica el cálculo' : 'Derivado de los datos experimentales']) }; },
    cycle() { const R = gR(), m = R.main, p = R.pre, ev = (f, d) => (p.none ? '—' : [f(p), d]), w = R.work, wp = f => (w.pre ? [f(w.pre), 3] : '—');
      return { caption: 'Tiempos y magnitudes de la precompresión y de la compresión principal', sheet: 'Ciclo', head: ['Parámetro', 'Precompresión', 'Compresión principal', 'Unidad'],
        tips: ['t:dwell', 't:cons', 't:decomp', 't:contact', 't:tdet', 't:hdet', 't:thick', 't:fpk', 't:ppk', 't:pd', 't:vpmean', 't:vpmax', 't:off', 't:indie', 't:indie', 't:du', 't:du', 't:wk', 't:wk', 't:wk', 't:wk'],
        rows: [['Tiempo de permanencia (dwell time)', ev(e => e.dwell * 1000, 2), [m.dwell * 1000, 2], 'ms'],
          ['Tiempo de consolidación', ev(e => e.cons * 1000, 2), [m.cons * 1000, 2], 'ms'],
          ['Tiempo de descompresión, hasta el despegue del punzón superior', ev(e => e.decomp * 1000, 2), [m.decomp * 1000, 2], 'ms'],
          ['Tiempo de contacto total', ev(e => e.contact * 1000, 2), [m.contact * 1000, 2], 'ms'],
          [m.off || (!p.none && p.off) ? 'Instante de despegue del punzón superior, desde el punto medio entre los ejes de los rodillos' : 'Instante de despegue del punzón superior, desde el eje del rodillo', ev(e => e.tDet, 2), [m.tDet, 2], 'ms'],
          ['Altura de banda en el despegue', ev(e => e.hDet, 3), [m.hDet, 3], 'mm'],
          ['Thickness en matriz', ev(e => e.bandMin, 3), [m.bandMin, 3], 'mm'],
          ['Fuerza máxima', ev(e => e.Fpk, 2), [m.Fpk, 2], 'kN'],
          ['Presión máxima', ev(e => e.Ppk, 1), [m.Ppk, 1], 'MPa'],
          ['Presión al final de la permanencia', ev(e => e.Pd, 1), [m.Pd, 1], 'MPa'],
          ['Velocidad media de aproximación de los punzones', ev(e => e.vpMean, 0), [m.vpMean, 0], 'mm/s'],
          ['Velocidad máxima de aproximación de los punzones', ev(e => e.vpMax, 0), [m.vpMax, 0], 'mm/s'],
          ['Desfase entre los ejes de los rodillos superior e inferior', ev(e => e.off, 2), [m.off, 2], 'mm'],
          ['Profundidad de la punta del punzón superior en la matriz en el primer contacto con el polvo', ev(e => (e.inDie == null ? NaN : e.inDie), 2), m.inDie == null ? '—' : [m.inDie, 2], 'mm'],
          ['Tiempo entre la entrada del punzón superior en la matriz y el primer contacto con el polvo', ev(e => (e.tIn == null ? NaN : e.tIn * 1000), 2), m.tIn == null ? '—' : [m.tIn * 1000, 2], 'ms'],
          ['Recorrido bajo carga del punzón superior', ev(e => e.dU, 3), [m.dU, 3], 'mm'],
          ['Recorrido bajo carga del punzón inferior', ev(e => e.dL, 3), [m.dL, 3], 'mm'],
          ['Trabajo de compresión del punzón superior', wp(q => q.cU), [w.main.cU, 3], 'J'],
          ['Trabajo de compresión del punzón inferior', wp(q => q.cL), [w.main.cL, 3], 'J'],
          ['Trabajo recuperado en la descompresión', wp(q => q.e), [w.main.e, 3], 'J'],
          ['Trabajo neto de compresión', wp(q => q.n), [w.main.n, 3], 'J']] }; },
    global() { const R = gR(), Tj = R.traj;
      return { caption: 'Magnitudes globales del ciclo', sheet: 'Ciclo global', head: ['Parámetro', 'Valor', 'Unidad'], tips: ['t:vtan', 't:pitch', 't:tfill', 't:tpm', 't:tej', 't:vej', 't:vej', 't:rev', 't:stroke', 't:out', 'k:transm', 'k:transm', 'k:transm', 'k:transm', 't:wk', 't:wk', 't:wk'],
        rows: [['Velocidad tangencial', [R.v / 1000, 3], 'm/s'], ['Paso entre matrices', [R.pitch, 2], 'mm'], ['Tiempo de llenado bajo el alimentador', [R.tFill * 1000, 2], 'ms'],
          ['Intervalo entre precompresión y compresión principal', [R.tPreMain * 1000, 2], 'ms'], ['Tiempo de eyección', [R.tEj * 1000, 2], 'ms'],
          ['Velocidad media del punzón inferior en la eyección', [Tj.ej.vmean, 0], 'mm/s'], ['Velocidad máxima del punzón inferior en la eyección', [Tj.ej.vmax, 0], 'mm/s'],
          ['Tiempo por revolución del plato', [R.cycle, 3], 's'], ['Carrera del punzón superior', [R.stroke, 2], 'mm'], ['Producción', [R.output, 0], 'comprimidos/h'],
          ['Fuerza máxima en el punzón superior', [R.axial.FU, 2], 'kN'], ['Fuerza máxima en el punzón inferior', [R.axial.FL, 2], 'kN'],
          ['Posición del plano neutro, desde el punzón superior', [R.axial.zeta * 100, 1], '% de la altura'], ['Presión axial en el plano neutro', [R.axial.Pn, 0], 'MPa'],
          ['Trabajo neto de compresión del ciclo', [R.work.net, 3], 'J'], ['Trabajo neto por unidad de masa', [R.work.perMass, 1], 'J/g'], ['Trabajo neto por unidad de volumen del comprimido', [R.work.perVol, 1], 'MJ/m³']] }; },
    stations() { const R = gR(), Tj = R.traj, stn = Tj.stations.filter(s => s.kind !== 'mark');
      return { caption: 'Estaciones de una revolución (tiempo desde el inicio del llenado)', sheet: 'Estaciones', head: ['Estación', 'Inicio (ms)', 'Fin (ms)', 'Duración (ms)', 'Arco (mm)'],
        rows: stn.map((s, i) => [`${i + 1} · ${s.n}`, [s.t0, 1], [s.t1, 1], [s.t1 - s.t0, 2], [s.arc, 1]])
          .concat([['Resto de la revolución', [Tj.used / R.v * 1000, 1], [Tj.tRev, 1], [Math.max(0, Tj.rest) / R.v * 1000, 2], [Math.max(0, Tj.rest), 1]]]) }; },
    sweep(i) { const R = gR(), s = R.sweeps[i].cur.filter((_, k) => k % 4 === 3);
      return { caption: `Barrido de presión de ${R.sweeps.length > 1 ? lname(i).toLowerCase() : 'la mezcla'} a la velocidad actual`, sheet: `Barrido ${i + 1}`, head: ['Presión (MPa)', 'Fracción sólida en matriz', 'Fracción sólida final', 'Porosidad (%)', 'σt (MPa)', 'Recuperación axial (%)', 'Presión radial residual (MPa)'],
        rows: s.map(p => [[p.P, 0], [p.SFin, 3], [p.SF, 3], [p.eps * 100, 1], [p.st, 2], [p.ER, 2], [p.sres, 1]]) }; },
    compaction() { const R = gR(), L = R.sweeps.map((s, i) => ({ f: s.fit, b: R.L[i].bl, l: R.laws[i] }));
      const row = (n, u, fn, d, tip) => [n, u].concat(L.map(q => [fn(q), d]));
      return { caption: 'Parámetros de compactación', sheet: 'Compactación', head: ['Parámetro', 'Unidad'].concat(R.sweeps.map((s, i) => lname(i))),
        tips: ['h:PyS', 'h:PyF', 'h:SRS', 'h:Pyd', 'h:hPy', 'h:hA', 'h:D0', 'h:DA', 'h:DB', 'h:ka', 'h:kb', 'h:shk', 'h:shf', 'h:lg', 'h:stm'],
        rows: [row('Py lento (0,033 mm/s)', 'MPa', q => q.b.PyS, 0), row('Py rápido (300 mm/s)', 'MPa', q => q.b.PyF, 0), row('SRS', '%', q => q.b.SRS, 1), row('Py a la velocidad de trabajo', 'MPa', q => q.l.Py, 0),
          row('Py de Heckel', 'MPa', q => q.f.heckel.Py, 0), row('A de Heckel', '', q => q.f.heckel.A, 3), row('D0', '', q => q.f.heckel.D0, 3), row('DA', '', q => q.f.heckel.DA, 3), row('DB', '', q => q.f.heckel.DB, 3),
          row('a de Kawakita', '', q => q.f.kawakita.a, 3), row('1/b de Kawakita', 'MPa', q => q.f.kawakita.invb, 1), row('k de Shapiro', '10⁻³/MPa', q => q.f.shapiro.k * 1000, 2), row('f de Shapiro', 'MPa⁻⁰·⁵', q => q.f.shapiro.f, 4),
          row('γ de Leuenberger', '10⁻³/MPa', q => q.f.leuenberger.gamma * 1000, 2), row('σt máxima de Leuenberger', 'MPa', q => q.f.leuenberger.stmax, 1)] }; },
    zonesEl() { const Z = gR().zones, row = (n, u, fn, d) => [n, u].concat(Z.map(z => [fn(z), d]));
      return { caption: 'Elasticidad, Poisson y presión radial en el punto de trabajo', sheet: 'Elasticidad', head: ['Magnitud', 'Unidad'].concat(Z.map(z => z.name)),
        rows: [row('Presión axial', 'MPa', z => z.P, 0), row('Módulo de Young', 'GPa', z => z.E, 2), row('Coeficiente de Poisson', '', z => z.nu, 3), row('Módulo confinado', 'GPa', z => z.M / 1000, 2),
          row('Recuperación elástica en matriz', '%', z => z.ERin * 100, 2), row('Recuperación elástica axial final', '%', z => z.ERax * 100, 2), row('Recuperación elástica radial', '%', z => z.ERrad * 100, 3),
          row('Presión radial máxima', 'MPa', z => z.srMax, 0), row('Presión radial residual', 'MPa', z => z.sres, 1), row('Relación presión radial / axial', '', z => z.K, 2)] }; },
    air() { const R = gR(), a = R.air;
      return { caption: 'Desaireación', sheet: 'Desaireación', head: ['Parámetro', 'Valor', 'Unidad'],
        rows: [['Diámetro de Sauter estimado (d32)', [R.L[0].fl.d32, 0], 'µm'], ['Porosidad media durante la consolidación', [a.epsMid, 3], ''], ['Permeabilidad de Kozeny–Carman', a.perm.toExponential(2).replace('.', ','), 'm²'],
          ['Tiempo característico de evacuación del aire', [a.tAir * 1000, 3], 'ms'], ['Tiempo disponible (precompresión y consolidación)', [a.tAvail * 1000, 2], 'ms'], ['Relación tiempo de evacuación / tiempo disponible', [a.Da, 3], '']] }; },
    zones() { const Z = gR().zones, row = (n, u, fn, d) => [n, u].concat(Z.map(z => [fn(z), d]));
      return { caption: 'Estado de cada zona del comprimido', sheet: 'Zonas', head: ['Magnitud', 'Unidad'].concat(Z.map(z => z.name)),
        rows: [row('Altura', 'mm', z => z.tOut, 2), row('Presión axial', 'MPa', z => z.P, 0), row('Fracción sólida en matriz', '', z => z.SF, 3), row('Fracción sólida final', '', z => z.SFout, 3),
          row('Porosidad', '%', z => z.epsOut * 100, 1), row('Resistencia a la tracción', 'MPa', z => z.st, 2), row('Recuperación elástica axial', '%', z => z.ERax * 100, 2), row('Presión radial residual', 'MPa', z => z.sres, 1)] }; },
    interfaces() { const F = gR().interfaces, row = (n, u, fn, d) => [n, u].concat(F.map(f => [fn(f), d]));
      return { caption: 'Interfaces entre capas', sheet: 'Interfaces', head: ['Magnitud', 'Unidad'].concat(F.map(f => `Capa ${f.i + 1} – ${f.i + 2}`)),
        rows: [row('Fuerza de apisonado', 'kN', f => f.tamp.F, 1), row('Presión de apisonado', 'MPa', f => f.tamp.P, 1), row('Fracción sólida tras el apisonado', '', f => f.tamp.SF, 3), row('Presión de apisonado / presión principal', '', f => f.ratio, 3),
          row('Factor de adhesión', '', f => f.eta, 2), row('Diferencia de recuperación elástica axial', 'puntos', f => f.dER, 2), row('Resistencia interfacial estimada', 'MPa', f => f.sInt, 2)] }; },
    tit() { const R = gR(), t = R.tit, c = R.core;
      return { caption: 'Comprimido con núcleo (tablet-in-tablet)', sheet: 'Núcleo', head: ['Parámetro', 'Valor', 'Unidad'],
        rows: [['Relación de diámetros núcleo / comprimido', [t.ratioD, 2], ''], ['Espesor nominal de la cubierta lateral', [t.wall, 2], 'mm'], ['Espesor mínimo de la cubierta lateral, con la excentricidad', [t.wallMin, 2], 'mm'],
          ['Espesor de la cubierta inferior', [t.tBottom, 2], 'mm'], ['Espesor de la cubierta superior', [t.tTop, 2], 'mm'], ['Altura del núcleo bajo carga', [t.hcIn, 3], 'mm'], ['Fracción sólida inicial del núcleo', [c.SF, 3], ''],
          ['Presión sobre el núcleo', [t.zc.P, 0], 'MPa'], ['Presión sobre el núcleo / presión de su compactación', [t.coreOver, 2], ''], ['Presión en la cubierta lateral', [t.za.P, 0], 'MPa'],
          ['Diferencia de fracción sólida: cubierta superior e inferior − lateral', [t.dSF, 3], ''], ['Desajuste de recuperación elástica', [t.dEps * 100, 3], '%'], ['Tracción elástica equivalente en la cubierta lateral (cota superior)', [t.sWall, 1], 'MPa']] }; },
    tamp() { return { caption: 'Apisonado del primer lecho', sheet: 'Apisonado', head: ['Lecho', 'Fuerza (kN)', 'Presión (MPa)', 'Fracción sólida'], rows: gR().tamps.map(t => ['Lecho inferior', [t.F, 1], [t.P, 1], [t.SF, 3]]) }; },
    risks() { const R = gR();
      return { caption: 'Análisis de riesgo', sheet: 'Riesgo', head: ['Incidencia', 'Índice (0–100)', 'Nivel', 'Factor con mayor aportación'],
        rows: R.risks.map(r => { const f = r.facs.slice().sort((a, b) => b.pts - a.pts)[0]; return [r.name, [r.score, 0], r.level, f ? `${f.n}: ${dc(f.d)}` : '']; }) }; },
    riskFacs() { const R = gR(), rows = [];
      R.risks.forEach(r => { rows.push({ grp: `${r.name}: ${nf(r.score, 0)} de 100, ${r.level.toLowerCase()}` });
        r.facs.slice().sort((a, b) => b.pts - a.pts).forEach(f => rows.push([f.n, dc(f.d), [f.v * 100, 0], [f.share * 100, 0], [f.pts, 1]])); });
      return { caption: 'Factores de cada índice de riesgo', sheet: 'Factores de riesgo', head: ['Factor', 'Valor', 'Posición entre el límite favorable y el desfavorable (%)', 'Peso en el índice (%)', 'Aportación (puntos)'], rows }; },
    checks() { const R = gR(), V = E.verify(gS(), R, R.traj), d = x => { const a = Math.abs(x); return a >= 100 ? 2 : a >= 1 ? 4 : 5; };
      return { caption: 'Comprobaciones numéricas: cada magnitud calculada por dos caminos', sheet: 'Comprobaciones', widths: [19, 17, 9, 17, 9, 7, 8, 7, 7], head: ['Comprobación', 'Por un camino', 'Valor', 'Por otro camino', 'Valor', 'Unidad', 'Diferencia (%)', 'Tolerancia (%)', 'Resultado'],
        rows: V.map(c => [c.n, c.a[0], [c.a[1], d(c.a[1])], c.b[0], [c.b[1], d(c.b[1])], c.u, [c.dev * 100, 4], [c.tol * 100, 2], c.ok ? 'Coincide' : 'No coincide']) }; },
    /* ---- datos de entrada ---- */
    machine() { const S = gS(), R = gR(), m = S.m;
      return { caption: 'Comprimidora rotativa', sheet: 'Comprimidora', head: ['Parámetro', 'Valor', 'Unidad'],
        rows: [['Radio del plato (a centros de matriz)', [m.R, 1], 'mm'], ['Número de estaciones', [R.N, 0], ''], ['Paso entre matrices (calculado)', [R.pitch, 3], 'mm'], ['Velocidad angular del plato', [m.rpm, 1], 'rpm'],
          ['Velocidad tangencial (calculada)', [R.v / 1000, 3], 'm/s'], ['Producción (calculada)', [R.output, 0], 'comprimidos/h'],
          ['Ø rodillo superior de precompresión', [m.DrPreU, 0], 'mm'], ['Ø rodillo inferior de precompresión', [m.DrPreL, 0], 'mm'], ['Ø rodillo superior de compresión principal', [m.DrMainU, 0], 'mm'], ['Ø rodillo inferior de compresión principal', [m.DrMainL, 0], 'mm'],
          ['Desfase entre los ejes de los rodillos superior e inferior de precompresión', [m.offPre || 0, 2], 'mm'], ['Desfase entre los ejes de los rodillos superior e inferior de compresión principal', [m.offMain || 0, 2], 'mm'],
          ['Elevación máxima de la punta del punzón superior sobre el plato', [m.Hup, 1], 'mm'], ['Profundidad de la leva de llenado', [m.fillCam, 1], 'mm'], ['Arco de la abertura del alimentador', [m.feederLen, 0], 'mm'],
          ['Factor de llenado respecto al flujo por gravedad', [R.ff, 2], ''], ['Arco de la leva de eyección', [m.ejCamLen, 0], 'mm'], ['Arco entre los ejes de los rodillos de precompresión y de compresión principal', [m.arcPreMain, 0], 'mm'],
          ['Arco de la leva de llenado', [m.arcFillCam, 0], 'mm'], ['Arco de la leva de dosificación', [m.arcDose, 0], 'mm'], ['Arco entre el final del alimentador y el eje del rodillo siguiente', [m.arcFeedRoll, 0], 'mm'],
          ['Arco entre el eje de un rodillo y el inicio de la estación siguiente', [m.arcRollNext, 0], 'mm'], ['Arco de la leva de bajada del punzón superior', [m.arcUpDown, 0], 'mm'], ['Arco de la leva de subida del punzón superior', [m.arcUpUp, 0], 'mm'],
          ['Ley de movimiento de las levas', E.CAMLAWS[m.camLaw] ? E.CAMLAWS[m.camLaw].n : m.camLaw, '']] }; },
    tooling() { const S = gS(), R = gR(), t = S.t, g = R.g, cg = UI.cupGeo(g), sh = { round: 'Redondo', oblong: 'Oblongo', ellipse: 'Elíptico', capsule: 'Tipo cápsula', modcap: 'Tipo cápsula modificado' }[t.shape];
      const rows = [['Tipo de tooling', t.type, ''], ['Ø exterior de la cabeza (A)', [t.headD, 2], 'mm'], ['Ø del plano de la cabeza (B)', [t.flatD, 3], 'mm'], ['Radio de la cabeza (C)', [t.headR, 3], 'mm'], ['Formato de la punta', sh, '']];
      if (!g.round) rows.push(['Eje mayor de la punta', [g.L, 2], 'mm']);
      rows.push([g.round ? 'Ø de la punta (D)' : 'Eje menor de la punta (D)', [g.W, 2], 'mm']);
      if (t.shape === 'oblong') rows.push(['Radio de esquina', [t.rc, 2], 'mm']);
      if (t.shape === 'modcap') rows.push(['Radio de extremo', [t.rEnd, 2], 'mm'], ['Radio lateral', [t.rSide, 2], 'mm']);
      rows.push(['Profundidad de la copa (E)', [g.cup, 2], 'mm'], ['Área de la cara de la punta (calculada)', [g.A, 2], 'mm²'], ['Perímetro de la cara de la punta (calculado)', [g.per, 2], 'mm'],
        ['Radio de la copa (calculado)', Number.isFinite(cg.Rc) ? [cg.Rc, 2] : 'cara plana', 'mm'], ['Ángulo de la copa en el borde (calculado)', [cg.th, 1], '°']);
      const q = R.shape;
      rows.push({ grp: 'Forma del comprimido en los cálculos' });
      if (!g.round) rows.push(['Eje mayor ÷ eje menor', [q.aspect, 2], '']);
      rows.push(['Diámetro hidráulico de la matriz (4 × área ÷ perímetro): fricción con la pared y llenado', [g.Dh, 2], 'mm'], ['Volumen de una copa: fracción sólida y porosidad', [g.Vc, 2], 'mm³'],
        ['Altura equivalente de las dos copas (2 × volumen ÷ área)', [R.cupEq, 3], 'mm'], ['Fracción del volumen del comprimido contenida en las copas', [q.cupFrac * 100, 1], '%'],
        ['Superficie lateral ÷ área proyectada de las dos caras', [q.latFace, 2], ''], [`Altura de banda ÷ ${g.round ? 'diámetro' : 'eje menor'}`, [q.wd, 2], ''],
        ['Ecuación entre resistencia a la ruptura y resistencia a la tracción', q.eq, ''], ['Validez de esa ecuación para este formato', q.eqNote, '']);
      return { caption: 'Tooling', sheet: 'Tooling', head: ['Parámetro', 'Valor', 'Unidad'], rows }; },
    cpp() { const S = gS(), R = gR(), m = S.m, n = UI.nLayers(), rows = [];
      if (S.mode === 'tit') rows.push(['Profundidad de llenado del primer lecho de la cubierta', [S.layers[0].fillDepth, 2], 'mm'], ['Fuerza de apisonado del primer lecho', [S.layers[0].tampF, 2], 'kN'], ['Excentricidad radial del núcleo', [S.c.offset, 2], 'mm'], ['Profundidad de llenado tras posicionar el núcleo', [S.c.fill2, 2], 'mm']);
      else for (let i = 0; i < n; i++) { const s = n > 1 ? `, capa ${i + 1}` : ''; rows.push([`Profundidad de llenado${s}`, [S.layers[i].fillDepth, 2], 'mm']); if (i < n - 1) rows.push([`Fuerza de apisonado${s}`, [S.layers[i].tampF, 2], 'kN']); }
      const st = (k, name, pen) => { const f = UI.ctlOf(k) === 'force'; rows.push({ grp: `${name}: dato de entrada, ${f ? 'la fuerza' : 'la profundidad del punzón inferior'}` },
        [`Fuerza${f ? '' : ' (calculada)'}`, [R.calc[k + 'F'], 2], 'kN'], ['Penetración del punzón superior', [pen, 2], 'mm'], [`Profundidad del punzón inferior${f ? ' (calculada)' : ''}`, [R.calc[k + 'DepthL'], 3], 'mm']); };
      st('pre', 'Precompresión', m.prePenU); st('main', 'Compresión principal', m.mainPenU);
      return { caption: 'Parámetros críticos del proceso (CPPs)', sheet: 'CPPs', head: ['Parámetro', 'Valor', 'Unidad'], rows }; },
    formulation(i) { const ly = gS().layers[i];
      return { caption: `Composición de ${UI.nLayers() > 1 || gS().mode === 'tit' ? lname(i).toLowerCase() : 'la mezcla'} y propiedades de los componentes`, sheet: `Composición ${i + 1}`,
        head: ['Componente', '% p/p', 'ρ real (g/cm³)', 'Py lento (MPa)', 'Py rápido (MPa)', 'σ0 (MPa)', 'b', 'E0 (GPa)', 'ν', 'Pendiente de ν', 'DA', 'T de fusión (°C)', 'Lubricante'],
        rows: ly.comps.map(c => [c.name, [c.w, 2], [c.rho, 2], [c.PyS, 0], [c.PyF, 0], [c.s0, 1], [c.b, 1], [c.E0, 1], [c.nu, 2], c.cNu != null ? [c.cNu, 2] : 'común', c.DA > 0 ? [c.DA, 3] : 'sin dato', [c.Tm, 0], c.lub ? 'sí' : 'no']) }; },
    blend(i) { const S = gS(), R = gR(), b = R.L[i].bl, ly = S.layers[i], ov = ly.ov || {};
      const src = k => (ov[k] > 0 ? 'experimental' : b.xf && (k === 's0' || k === 'b' || k === 'DA' ? b.xf[k] > 0 : (k === 'PyS' || k === 'PyF') && b.xf.PyS > 0 && !(ov.PyS > 0 || ov.PyF > 0)) ? 'regresión de los datos de compactación' : b.scaled[k] ? 'escalado para conservar el SRS calculado' : 'calculada');
      const row = (n, u, k, d) => [n, u, [b.auto[k], d], ov[k] > 0 ? [ov[k], d] : '', [b[k], d], src(k)];
      return { caption: `Propiedades de ${UI.nLayers() > 1 || S.mode === 'tit' ? lname(i).toLowerCase() : 'la mezcla'}`, sheet: `Mezcla ${i + 1}`, head: ['Propiedad', 'Unidad', 'Calculada', 'Experimental', 'En uso', 'Origen del valor en uso'],
        rows: [['Densidad real', 'g/cm³', [b.rhoMix, 3], ly.rhoTrue > 0 ? [ly.rhoTrue, 3] : '', [R.L[i].ly.rhoTrue, 3], ly.rhoTrue > 0 ? 'experimental' : 'calculada'],
          row('Py a 0,033 mm/s', 'MPa', 'PyS', 0), row('Py a 300 mm/s', 'MPa', 'PyF', 0), row('σ0, resistencia a la tracción a porosidad cero', 'MPa', 's0', 1), row('b de Ryshkewitch', '', 'b', 1),
          row('E0, módulo de Young a porosidad cero', 'GPa', 'E0', 1), row('ν0, coeficiente de Poisson a porosidad cero', '', 'nu0', 2),
          row('DA, ordenada de Heckel en matriz', '', 'DA', 3),
          ['1/b de Kawakita (presión de reordenamiento)', 'MPa', [R.adv.Pr, 1], ov.invb > 0 ? [ov.invb, 1] : '', [R.laws[i].Pr, 1], ov.invb > 0 ? 'experimental' : 'presión de reordenamiento común'],
          ['SRS', '%', '', '', [b.SRS, 1], 'de los Py en uso'], ['Lubricante', '%', [b.lub, 2], '', [b.lub, 2], 'composición']] }; },
    flow(i) { const S = gS(), R = gR(), l = R.L[i], f = l.fl, ly = S.layers[i];
      return { caption: `Atributos de ${UI.nLayers() > 1 || S.mode === 'tit' ? lname(i).toLowerCase() : 'la mezcla'} y llenado de la matriz`, sheet: `CQAs ${i + 1}`, head: ['Parámetro', 'Valor', 'Unidad'],
        rows: [['Densidad aparente', [ly.rhoB, 3], 'g/cm³'], ['Densidad compactada', [ly.rhoTap, 3], 'g/cm³'], ['d10', [ly.d10, 0], 'µm'], ['d50', [ly.d50, 0], 'µm'], ['d90', [ly.d90, 0], 'µm'],
          ['Velocidad de flujo, embudo de vidrio', [ly.flowGlass, 1], 'g/s'], ['Velocidad de flujo, boquilla de 25 mm', [ly.flow25, 1], 'g/s'], ['Velocidad de flujo, boquilla de 15 mm', [ly.flow15, 1], 'g/s'], ['Velocidad de flujo, boquilla de 10 mm', [ly.flow10, 1], 'g/s'],
          ['Contenido de humedad', [ly.moist, 1], '%'], { grp: 'Calculados' }, ['Índice de Carr', [f.carr, 1], '%'], ['Fluidez según el índice de Carr', f.cls.toLowerCase(), ''], ['Índice de Hausner', [f.hausner, 2], ''], ['Span', [f.span, 2], ''],
          ['Diámetro de Sauter estimado (d32)', [f.d32, 0], 'µm'], ['Constante C de Beverloo', [f.C, 2], ''], ['Orificio mínimo de flujo', [f.Dmin, 1], 'mm'], ['Caudal por gravedad a través de la matriz', [l.Wdie, 1], 'g/s'],
          ['Índice de llenado', [l.FI, 2], ''], [S.mode === 'tit' ? 'Peso de la cubierta' : 'Peso dosificado', [R.core ? R.massOuter : l.mass * 1000, 1], 'mg']] }; },
    constants() { const S = gS(), R = gR(), A = UI.AUTO, o = (v, k) => (v == null ? 'valor de partida' : 'introducido');
      const rows = [['Presión característica de reordenamiento', [R.adv.Pr, 2], 'MPa', o(S.a.Pr)], ['Sensibilidad del módulo elástico a la porosidad', [R.adv.bE, 2], '', o(S.a.bE)], ['Sensibilidad del coeficiente de Poisson a la porosidad', [R.adv.cNu, 2], '', o(S.a.cNu)],
        ['Fracción de tensión relajable por unidad de SRS', [R.adv.phiK, 2], '', o(S.a.phiK)], ['Constante de tiempo de relajación en la permanencia', [R.adv.tauR, 1], 'ms', o(S.a.tauR)],
        ['Ganancia de recuperación diferida por SRS', [R.adv.kv, 2], '', o(S.a.kv)], ['Constante de tiempo de recuperación diferida', [R.adv.tauRec, 0], 'ms', o(S.a.tauRec)],
        ['Coeficiente de fricción comprimido–pared de la matriz (μ)', [R.mu, 3], '', S.x.Fej > 0 ? 'calibrado con la fuerza de eyección experimental' : o(S.m.mu)]];
      if (S.mode === 'tit') rows.push(['Redistribución lateral de la mezcla', [S.c.lambda ?? A.lambda, 2], '', o(S.c.lambda)]);
      return { caption: 'Constantes de comportamiento en compresión', sheet: 'Constantes', head: ['Constante', 'Valor', 'Unidad', 'Origen'], rows }; },
    core() { const c = gS().c;
      return { caption: 'Núcleo prefabricado (comprimido interior)', sheet: 'Núcleo prefabricado', head: ['Parámetro', 'Valor', 'Unidad'],
        rows: [['Ø del núcleo', [c.D, 2], 'mm'], ['Altura del núcleo', [c.h, 2], 'mm'], ['Peso del núcleo', [c.mass, 1], 'mg'], ['Densidad real del núcleo', [c.rhoTrue, 3], 'g/cm³'], ['Módulo de Young del núcleo', [c.E, 1], 'GPa'], ['Coeficiente de Poisson del núcleo', [c.nu, 2], ''], ['Presión de compactación del núcleo', [c.Pc0, 0], 'MPa']] }; },
    xp(i) { const R = gR(), fit = R.xfit && R.xfit[i]; if (!fit) return null;
      return { caption: `Datos experimentales de compactación de ${UI.nLayers() > 1 ? lname(i).toLowerCase() : 'la mezcla'}`, sheet: `Compactación exp. ${i + 1}`, head: ['Fuerza (kN)', 'Peso (mg)', 'Altura (mm)', 'Resistencia a la ruptura (N)', 'Velocidad (rpm)', 'Presión (MPa)', 'Fracción sólida', 'σt (MPa)', 'Observación'],
        rows: fit.rows.map(q => [q.F > 0 ? [q.F, 2] : '', q.m > 0 ? [q.m, 1] : '', q.h > 0 ? [q.h, 2] : '', q.Fb > 0 ? [q.Fb, 0] : '', [q.rpm, 0], q.ok ? [q.P, 0] : '', q.ok ? [q.SF, 3] : '', q.ok && q.st ? [q.st, 2] : '', q.ok ? '' : dc(q.why || '')]) }; },
    xpfit(i) { const R = gR(), fit = R.xfit && R.xfit[i]; if (!fit || !fit.reg.n) return null; const rows = [];
      for (const g of fit.reg.groups) if (g.heckel) rows.push([`Heckel fuera de matriz, ${nf(g.rpm, 0)} rpm`, 'Py = 1/k', [g.heckel.Py, 0], 'MPa', `IC 95 %: ${nf(g.heckel.lo, 0)} a ${Number.isFinite(g.heckel.hi) ? nf(g.heckel.hi, 0) : '∞'}; R² ${nf(g.heckel.r2, 4)}; n ${g.n}`]);
      const rd = fit.reg.rd;
      if (rd) rows.push(['Ryshkewitch–Duckworth', 'σ0', [rd.s0, 1], 'MPa', `IC 95 %: ${nf(rd.s0Lo, 1)} a ${nf(rd.s0Hi, 1)}; R² ${nf(rd.r2, 4)}; n ${rd.n}`], ['Ryshkewitch–Duckworth', 'b', [rd.b, 2], '', `IC 95 %: ${nf(rd.bLo, 2)} a ${nf(rd.bHi, 2)}`]);
      if (fit.DA) rows.push(['Ordenada de Heckel del modelo', 'DA', [fit.DA.v, 3], '', `ajustada junto con Py${fit.DA.n > 1 ? `; media de ${fit.DA.n} velocidades` : ''}`]);
      for (const q of fit.py) rows.push([`Presión de fluencia del modelo, ${nf(q.rpm, 0)} rpm`, 'Py en matriz', [q.Py, 0], 'MPa', `a ${nf(q.vp, 0)} mm/s de velocidad media de punzón; R² ${nf(q.r2, 4)}; n ${q.n}`]);
      if (fit.srs) rows.push(['Sensibilidad a la velocidad', 'SRS extrapolado a 0,033 y 300 mm/s', [fit.srs.ref, 1], '%', `aumento medido de Py entre ${nf(fit.srs.vp0, 0)} y ${nf(fit.srs.vp1, 0)} mm/s: ${nf(fit.srs.meas, 1)} %`]);
      return rows.length ? { caption: 'Regresiones de los datos experimentales de compactación', sheet: `Regresiones ${i + 1}`, head: ['Regresión', 'Parámetro', 'Valor', 'Unidad', 'Estadística'], rows } : null; }
  };
  // Tablas de detalle que acompañan a cada gráfico ampliado
  function detailTables(key) {
    const R = gR();
    if (['ft', 'ht', 'rec', 'vel'].includes(key)) return [T.cycle()];
    if (key === 'traj') return [T.stations(), T.global()];
    if (['tab', 'cmp', 'cpt', 'c3d'].includes(key)) return R.sweeps.map((s, i) => T.sweep(i));
    if (['hk', 'kw', 'sh'].includes(key)) return [T.compaction()];
    if (key === 'rad') return [T.zonesEl(), T.air()];
    const t = [T.zones()]; if (R.interfaces.length) t.push(T.interfaces()); if (R.tit) t.push(T.tit()); if (R.tamps.length && !R.interfaces.length) t.push(T.tamp());
    return t;
  }
  UI.detail = key => detailTables(key).map(tableHTML).join('');
  UI.T = T; UI.tableHTML = tableHTML;
  function riskTableHTML() {
    const RI = UI.RI, LIM = UI.LIM;
    return `<table class="eq"><tr><th>Factor</th><td>límite favorable → límite desfavorable</td><td>Mecanismo y origen de los límites</td></tr>${Object.keys(LIM).map(k => {
      const i = RI[k], [lo, hi] = LIM[k], up = hi > lo, u = i.u ? ' ' + i.u : '';
      return `<tr><th>${i.n}</th><td>${up ? '≤' : '≥'} ${nf(lo, i.dec)}${u} → ${up ? '≥' : '≤'} ${nf(hi, i.dec)}${u}</td><td>${i.src}</td></tr>`; }).join('')}</table>`;
  }

  /* ================= Escalado y transferencia ================= */
  let RUN = null;
  const scaleRun = () => (RUN = window.SimScale.run(gS(), gR()));
  const VM = [['dwell', 'Igual tiempo de permanencia (dwell time)'], ['cons', 'Igual tiempo de consolidación'], ['comp', 'Igual tiempo de compresión (consolidación + permanencia)'], ['contact', 'Igual tiempo de contacto total'], ['out', 'Igual producción'], ['rpm', 'Velocidad indicada']];
  const FM = [['auto', 'Automático según el SRS de la mezcla'], ['sf', 'Igual thickness en matriz (igual fracción sólida en matriz)'], ['force', 'Igual fuerza de compresión'], ['st', 'Igual resistencia a la tracción']];
  const HS = {
    vMode: 'Criterio que fija la velocidad de la comprimidora de destino. Igual tiempo de permanencia: velocidad a la que los planos de las cabezas de los dos punzones están bajo sus rodillos el mismo tiempo que en el origen; es el criterio geométrico de uso general (Mohylyuk, 2024). Igual tiempo de consolidación: mismo tiempo desde el primer contacto con el polvo hasta el thickness mínimo; depende del diámetro de los rodillos y de la altura del lecho. Igual tiempo de compresión: consolidación más permanencia. Igual tiempo de contacto total: consolidación, permanencia y descompresión hasta el despegue del punzón superior. Los tres últimos dependen de la mezcla y se igualan por iteración. Igual producción: velocidad que da los mismos comprimidos por hora. Velocidad indicada: la que se escriba.',
    fMode: 'Criterio que fija el ajuste de compresión en el destino. Automático según el SRS: se calcula el destino con las fuerzas del origen; si, por la sensibilidad a la velocidad de deformación de la mezcla, la resistencia a la tracción se desvía más que la tolerancia, se ajustan las profundidades de los punzones para conservar el thickness en matriz, y la fuerza resultante es la que se propone; si no, se conservan las fuerzas. Igual thickness en matriz: mismas posiciones de punzón; con el mismo peso equivale a igual fracción sólida en matriz, y la compactabilidad (resistencia a la tracción frente a fracción sólida) es independiente de la velocidad de compresión (Tye, Sun y Amidon, 2005). Igual fuerza: mismas fuerzas de precompresión y de compresión principal. Igual resistencia a la tracción: fuerza de compresión principal que reproduce la resistencia a la tracción del origen.'
  };
  UI.CV['sc.rpm'] = () => (RUN ? nf(RUN.rpm, 1) : nf(gS().sc.rpm, 1));
  UI.CV['sc.tolSt'] = () => nf(gS().sc.tolSt, 1);
  function scaleTable(run) {
    const S = gS(), R = gR(), S2 = run.S2, R2 = run.R2, rows = [];
    const row = (n, u, a, b, d, tip) => { rows.push([n, u, [a, d], [b, d], Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) > 1e-9 ? (Math.abs(b / a - 1) < 0.0005 ? '0,0 %' : `${b >= a ? '+' : '−'}${nf(Math.abs(b / a - 1) * 100, 1)} %`) : '']); tips.push(tip || null); };
    const tips = [], grp = t => { rows.push({ grp: t }); tips.push(null); };
    grp('Comprimidora');
    row('Radio del plato', 'mm', S.m.R, S2.m.R, 1); row('Número de estaciones', '', R.N, R2.N, 0); row('Ø del plano de la cabeza del punzón', 'mm', S.t.flatD, S2.t.flatD, 2);
    row('Ø de los rodillos de compresión principal (superior)', 'mm', S.m.DrMainU, S2.m.DrMainU, 0); if (R.main.off || R2.main.off) row('Desfase entre los ejes de los rodillos de compresión principal', 'mm', R.main.off, R2.main.off, 2);
    row('Velocidad angular del plato', 'rpm', S.m.rpm, S2.m.rpm, 1); row('Velocidad tangencial', 'm/s', R.v / 1000, R2.v / 1000, 3); row('Producción', 'comprimidos/h', R.output, R2.output, 0);
    grp('Tiempos');
    row('Permanencia (dwell time)', 'ms', R.main.dwell * 1000, R2.main.dwell * 1000, 2); row('Consolidación', 'ms', R.main.cons * 1000, R2.main.cons * 1000, 2); row('Compresión (consolidación + permanencia)', 'ms', (R.main.cons + R.main.dwell) * 1000, (R2.main.cons + R2.main.dwell) * 1000, 2); row('Descompresión', 'ms', R.main.decomp * 1000, R2.main.decomp * 1000, 2);
    row('Contacto total', 'ms', R.main.contact * 1000, R2.main.contact * 1000, 2); row('Llenado bajo el alimentador', 'ms', R.tFill * 1000, R2.tFill * 1000, 1); row('Entre precompresión y compresión principal', 'ms', R.tPreMain * 1000, R2.tPreMain * 1000, 1);
    row('Eyección', 'ms', R.tEj * 1000, R2.tEj * 1000, 1);
    grp('Parámetros críticos del proceso (CPPs) propuestos para el destino');
    row('Velocidad angular del plato', 'rpm', S.m.rpm, S2.m.rpm, 1);
    if (!R.pre.none) { row('Fuerza de precompresión', 'kN', R.pre.Fpk, R2.pre.none ? NaN : R2.pre.Fpk, 2); row('Profundidad del punzón inferior en precompresión', 'mm', R.calc.preDepthL, R2.calc.preDepthL, 3); }
    row('Fuerza de compresión principal', 'kN', R.main.Fpk, R2.main.Fpk, 2); row('Presión de compresión principal', 'MPa', R.main.Ppk, R2.main.Ppk, 0); row('Thickness en matriz', 'mm', R.main.bandMin, R2.main.bandMin, 3);
    row('Profundidad del punzón inferior en compresión principal', 'mm', R.calc.mainDepthL, R2.calc.mainDepthL, 3);
    grp('Sensibilidad a la velocidad de deformación');
    row('SRS de la mezcla', '%', R.srsMean, R2.srsMean, 1); row('Velocidad media de aproximación de los punzones', 'mm/s', R.main.vpMean, R2.main.vpMean, 0); row('Presión de fluencia a la velocidad de trabajo', 'MPa', R.laws[0].Py, R2.laws[0].Py, 1);
    row('Presión al final de la permanencia', 'MPa', R.main.Pd, R2.main.Pd, 1); row('Trabajo neto de compresión', 'J', R.work.net, R2.work.net, 2);
    grp('Comprimido');
    row('Peso', 'mg', R.massTotal, R2.massTotal, 1); row('Altura', 'mm', R.thick, R2.thick, 2); row('Fracción sólida', '', R.SFout, R2.SFout, 3); row('Resistencia a la tracción', 'MPa', R.weak.st, R2.weak.st, 2);
    row('Resistencia a la ruptura', 'N', R.Fbreak, R2.Fbreak, 0); row('Recuperación elástica axial', '%', R.ERaxT * 100, R2.ERaxT * 100, 2); row('Fuerza de eyección', 'N', R.Fej, R2.Fej, 0);
    row('Índice de llenado mínimo', '', Math.min(...R.L.map(l => l.FI)), Math.min(...R2.L.map(l => l.FI)), 2); row('Relación tiempo de evacuación del aire / tiempo disponible', '', R.air.Da, R2.air.Da, 3);
    grp('Análisis de riesgo (índice de 0 a 100)');
    R.risks.forEach((r, i) => { const q = R2.risks.find(z => z.name === r.name) || R2.risks[i]; if (!q) return; const d = q.score - r.score;
      rows.push([r.name, '', `${nf(r.score, 0)} · ${r.level.toLowerCase()}`, `${nf(q.score, 0)} · ${q.level.toLowerCase()}`, Math.abs(d) < 0.5 ? '' : `${d > 0 ? '+' : '−'}${nf(Math.abs(d), 0)} puntos`]); tips.push(null); });
    return { caption: 'Origen frente a destino', sheet: 'Escalado', widths: [40, 15, 15, 15, 15], head: ['Magnitud', 'Unidad', 'Origen', 'Destino', 'Diferencia'], rows, tips };
  }
  const sg = (x, d) => `${x >= 0 ? '+' : '−'}${nf(Math.abs(x), d)}`;
  const lc = s => s.charAt(0).toLowerCase() + s.slice(1);
  function scaleNotes(run) {
    const R2 = run.R2, n = run.notes.slice();
    const a = run.auto, R = gR();
    if (a) n.unshift(a.adjust
      ? `SRS de la mezcla ${nf(R.srsMean, 1)} %. Con las fuerzas del origen, en el destino la presión de fluencia a la velocidad de trabajo cambia un ${sg(a.dPy, 1)} % y la resistencia a la tracción un ${sg(a.dSt, 1)} %, más que la tolerancia de ±${nf(a.tol, 1)} %: se ajustan los CPPs del destino para conservar el thickness en matriz. Fuerza de compresión principal propuesta: ${nf(run.R2.main.Fpk, 2)} kN (origen: ${nf(R.main.Fpk, 2)} kN).`
      : `SRS de la mezcla ${nf(R.srsMean, 1)} %. Con las fuerzas del origen, en el destino la presión de fluencia a la velocidad de trabajo cambia un ${sg(a.dPy, 1)} % y la resistencia a la tracción un ${sg(a.dSt, 1)} %, dentro de la tolerancia de ±${nf(a.tol, 1)} %: se conservan las fuerzas del origen.`);
    n.unshift(`Velocidad de destino: ${nf(run.rpm, 1)} rpm (${lc(VM.find(q => q[0] === run.vMode)[1])}${run.iter ? `; ${run.iter} iteraciones` : ''}). Ajuste de compresión: ${lc(FM.find(q => q[0] === run.mode)[1])}${a ? ` → ${lc(FM.find(q => q[0] === run.fMode)[1])}` : ''}.`);
    if (run.rpmFI != null) n.push(`En el destino el índice de llenado baja a 1 a ${nf(run.rpmFI, 0)} rpm: por encima, el llenado de la matriz limita la velocidad.`);
    else if (Math.min(...R2.L.map(l => l.FI)) < 1) n.push('En el destino el índice de llenado es inferior a 1 en todo el barrido de velocidad: el caudal de mezcla estimado no llena la matriz.');
    if (run.rpmSt != null) n.push(`En el destino la resistencia a la tracción baja a 1,7 MPa a ${nf(run.rpmSt, 0)} rpm con este ajuste de compresión.`);
    R2.warns.forEach(w => n.push('Destino: ' + dc(w)));
    n.push('La mezcla conserva en el destino las propiedades en uso en el origen, incluidas las calibradas con datos experimentales. El modelo no calcula la lubricación adicional de la mezcla por el cizallamiento del alimentador, que a igual porosidad en matriz redujo la resistencia a la tracción más que el acortamiento del tiempo de permanencia (Osman et al., 2026): confirme el resultado con un lote de verificación.');
    return n;
  }
  function scaleCharts(run, W, H, inleg) {
    const sw = run.sweep, mk = [{ x: run.rpm, label: 'Velocidad de destino' }], XL = 'Velocidad angular del plato de destino (rpm)';
    const base = { w: W, h: H, xl: XL, xu: 'rpm', xd: 0, x0: sw[0].rpm, x1: sw[sw.length - 1].rpm, marks: mk, inleg };
    const c = [Object.assign({ title: 'Resistencia a la tracción frente a la velocidad en el destino', yl: 'Resistencia a la tracción σt (MPa)', yu: 'MPa', y0: 0, series: [{ name: 'Resistencia a la tracción', c: SCOL[0], pts: sw.map(p => [p.rpm, p.st]) }], hlines: [{ y: 1.7, label: 'Objetivo 1,7 MPa' }] }, base),
      Object.assign({ title: 'Índice de llenado frente a la velocidad en el destino', yl: 'Índice de llenado', yd: 2, y0: 0, series: [{ name: 'Índice de llenado', c: SCOL[1], pts: sw.map(p => [p.rpm, Math.min(p.FI, 5)]) }], hlines: [{ y: 1, label: 'Llenado completo' }] }, base)];
    c.push(run.fMode === 'sf'
      ? Object.assign({ title: 'Fuerza necesaria para el mismo thickness frente a la velocidad', yl: 'Fuerza de compresión principal (kN)', yu: 'kN', y0: 0, series: [{ name: 'Fuerza de compresión principal', c: SCOL[2], pts: sw.map(p => [p.rpm, p.F]) }] }, base)
      : Object.assign({ title: 'Fracción sólida a fuerza constante frente a la velocidad', yl: 'Fracción sólida', yd: 3, series: [{ name: 'Fracción sólida', c: SCOL[2], pts: sw.map(p => [p.rpm, p.SF]) }], y0: Math.floor(Math.min(...sw.map(p => p.SF)) * 20) / 20, y1: Math.min(1, Math.ceil(Math.max(...sw.map(p => p.SF)) * 20) / 20) }, base));
    return c;
  }
  const destPress = (run, width) => { const R2 = run.R2; R2.traj = run.T2; return window.SimPress.svg(run.S2, R2, { width }); };
  let scT = 0;
  VIEWS.escalado = {
    mount(v) {
      const S = gS(), f = UI.fld;
      const selRow = (p, lab, opts, hk) => `<div class="fld sel"><div class="lb"><label for="f-${p.replace('.', '-')}">${lab}</label><button type="button" class="ib" data-h="${p}" aria-expanded="false" aria-controls="h-f-${p.replace('.', '-')}" aria-label="Qué es">i</button></div><select id="f-${p.replace('.', '-')}" data-p="${p}">${opts.map(([k, t]) => `<option value="${k}" ${S.sc[p.split('.')[1]] === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div><p class="hint" id="h-f-${p.replace('.', '-')}" hidden>${HS[hk]}</p>`;
      v.innerHTML = `<div class="sgrid">
        <section class="card"><header><h2>Comprimidora de destino</h2></header><div class="sform">
          ${[['sc.R', 'Radio del plato (a centros de matriz)', 'mm', 1], ['sc.N', 'Número de estaciones', '–', 1],
            ['sc.type', 'Tipo de tooling', '', null, { opts: Object.keys(TOOLS).map(k => [k, k]) }],
            ['sc.headD', 'Ø exterior de la cabeza', 'mm', 0.01, { std: () => UI.isStd('headD', S.sc), tag: () => UI.planTag('headD', S.sc) }],
            ['sc.flatD', 'Ø del plano de la cabeza', 'mm', 0.01, { std: () => UI.isStd('flatD', S.sc), tag: () => UI.planTag('flatD', S.sc) }],
            ['sc.headR', 'Radio de la cabeza', 'mm', 0.005, { std: () => UI.isStd('headR', S.sc), tag: () => UI.planTag('headR', S.sc) }],
            ['sc.DrPreU', 'Ø rodillo superior de precompresión', 'mm', 1], ['sc.DrPreL', 'Ø rodillo inferior de precompresión', 'mm', 1],
            ['sc.DrMainU', 'Ø rodillo superior de compresión principal', 'mm', 1], ['sc.DrMainL', 'Ø rodillo inferior de compresión principal', 'mm', 1],
            ['sc.offPre', 'Desfase entre los ejes de los rodillos superior e inferior de precompresión', 'mm', 0.5], ['sc.offMain', 'Desfase entre los ejes de los rodillos superior e inferior de compresión principal', 'mm', 0.5],
            ['sc.fillCam', 'Profundidad de la leva de llenado', 'mm', 0.5], ['sc.feederLen', 'Longitud de arco de la abertura del alimentador', 'mm', 1],
            ['sc.ff', 'Factor de llenado respecto al flujo por gravedad', '–', 0.1, { def: 'ff' }], ['sc.ejCamLen', 'Longitud de arco de la leva de eyección', 'mm', 1],
            ['sc.arcPreMain', 'Longitud de arco entre los ejes de los rodillos de precompresión y de compresión principal', 'mm', 1]].map(f).join('')}
          <h4 class="sub">Criterios de equivalencia</h4>
          ${selRow('sc.vMode', 'Velocidad', VM, 'vMode')}
          ${f(['sc.rpm', 'Velocidad angular del plato de destino', 'rpm', 1, { lock: () => S.sc.vMode !== 'rpm' }])}
          ${selRow('sc.fMode', 'Compresión', FM, 'fMode')}
          ${f(['sc.tolSt', 'Tolerancia de la resistencia a la tracción para ajustar los CPPs', '%', 0.5, { lock: () => S.sc.fMode !== 'auto' }])}
          <p class="note">La punta del punzón, el llenado, las levas restantes y la mezcla son los del origen (panel de la izquierda). Campo gris: valor calculado o fijado por la norma.</p>
        </div></section>
        <div class="stack">
          <section class="card"><header><h2>Origen frente a destino</h2></header><div id="scTable"></div><ul class="note" id="scNotes"></ul></section>
          <section class="card"><header><h2>Barrido de velocidad en la comprimidora de destino</h2></header><div class="charts" id="scCharts"></div></section>
        </div></div>
        <section class="card"><header><h2>Plano lineal desarrollado de la comprimidora de destino</h2><div class="meta" id="scMeta"></div></header><div class="pressbox" id="scPress"></div><p class="cap">${UI.PRESSCAP}</p></section>`;
      this.fresh = true; this.draw(v);
    },
    update(v) { if (this.fresh) { this.fresh = false; return; } clearTimeout(scT); scT = setTimeout(() => { if (UI.tab === 'escalado') this.draw(v); }, 140); },
    draw(v) {
      const run = scaleRun(), R2 = run.R2;
      $$('[data-cv="sc.rpm"]', v).forEach(o => { o.textContent = nf(run.rpm, 1); });
      $('#scTable', v).innerHTML = tableHTML(Object.assign(scaleTable(run), { caption: '' }));
      $('#scNotes', v).innerHTML = scaleNotes(run).map(n => `<li>${esc(n)}</li>`).join('');
      const box = $('#scCharts', v), W = clamp(Math.round((box.clientWidth - 24) / (box.clientWidth > 1080 ? 3 : box.clientWidth > 700 ? 2 : 1)), 300, 620), H = clamp(Math.round(W * 0.6), 200, 300);
      for (const f of $$('figure.chart[data-id]', box)) delete UI.CH[f.dataset.id];
      box.innerHTML = scaleCharts(run, W, H).map(UI.chart).join(''); UI.bindCharts(box);
      const pb = $('#scPress', v); UI.putPress(pb, destPress(run, Math.max(760, pb.clientWidth - 2)));
      $('#scMeta', v).innerHTML = `<b>${nf(run.rpm, 1)}</b> rpm · velocidad tangencial <b>${nf(R2.v / 1000, 3)}</b> m/s · paso <b>${nf(R2.pitch, 2)}</b> mm · <b>${nf(R2.output, 0)}</b> comprimidos/h`;
    }
  };

  /* ================= Informe ================= */
  const today = () => new Date().toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' });
  const TEXTCSS = 'text{font-family:Figtree,Arial,Helvetica,sans-serif}';
  const CHARTCSS = TEXTCSS + 'text{font-size:11px;fill:var(--ink2)}text.num{font-size:10.5px}text.lab{fill:var(--ink);font-weight:600}';
  const withStyle = (svg, css) => svg.replace(/(<svg[^>]*>)/, `$1<style>${css}</style>`);
  const wrapSvg = (q, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${q.vb || `0 0 ${q.w} ${q.h}`}" width="${q.w}" height="${Math.round(q.h)}" role="img" aria-label="${esc(label)}">${q.inner}</svg>`;
  // Bloques del informe: { p }, { p, note }, { list }, { tbl: tabla }, { fig: { svg | c3d, w, h, caption, css, slice } }, { html } (solo vista previa)
  function buildReport() {
    const S = gS(), R = gR(), run = scaleRun(), n = UI.nLayers(), secs = [];
    const tb = t => (t ? { tbl: t } : null);
    const chartFig = (key, cap) => { const s = SP[key]();
      if (s.kind === '3d') return { fig: { c3d: true, w: 620, h: Math.round(620 * 0.66), caption: cap || s.title } };
      if (s.kind === 'sec') return { fig: { svg: UI.sectionSVG(620, 300), w: 620, h: 300, caption: cap || s.title, css: CHARTCSS } };
      const p = UI.chartParts(Object.assign(s, { w: 620, h: 320, inleg: true })); return { fig: { svg: p.svg, w: p.W, h: p.H, caption: cap || s.title, css: CHARTCSS } }; };
    const sec = (h, level, blocks) => secs.push({ h, level, blocks: blocks.filter(Boolean) });
    const press = window.SimPress.svg(S, R, { width: 980 });
    const pf = UI.punchFig(), tf = UI.tabletFig(R.g, R.bandOut, { w: 420 });

    sec('Resultados: comprimidos/núcleos', 1, [tb(T.ipc()),
      { p: 'Previsto: valor calculado por el simulador. Experimental: dato introducido por el usuario o derivado de él. El peso medio, la resistencia a la ruptura y la fuerza de eyección experimentales sustituyen a los previstos en el cálculo; los demás se comparan con el previsto y no lo modifican.', note: true },
      R.warns.length ? { p: 'Avisos sobre los datos de entrada:' } : null, R.warns.length ? { list: R.warns.map(dc) } : null]);
    sec('Ciclo de compresión', 1, [{ fig: { svg: press.svg, w: press.w, h: press.h, caption: 'Plano lineal desarrollado de la comprimidora con los parámetros de proceso de cada estación. ' + UI.PRESSCAP.replace(' Cada valor muestra su cálculo al pasar el cursor.', ''), css: TEXTCSS, slice: true } },
      tb(T.cycle()), tb(T.global()), tb(T.stations()), chartFig('ft'), chartFig('ht'), chartFig('rec'), chartFig('vel'), chartFig('traj')]);
    sec('Tabletabilidad, compresibilidad y compactabilidad', 1, [{ p: UI.SRC(), note: true }, chartFig('tab'), chartFig('cmp'), chartFig('cpt'), chartFig('c3d')].concat(R.sweeps.map((s, i) => tb(T.sweep(i)))));
    sec('Modelos de compactación', 1, [tb(T.compaction()), chartFig('hk'), chartFig('kw'), chartFig('sh'), chartFig('rad'), tb(T.zonesEl()), tb(T.air())]);
    sec('Estructura del comprimido', 1, [chartFig('sec'), { fig: { svg: wrapSvg(tf, 'Comprimido previsto: planta, alzado y perfil'), w: tf.w, h: tf.h, caption: 'Comprimido previsto, a escala: planta, alzado y perfil. Banda resaltada: altura de banda prevista fuera de la matriz.', css: TEXTCSS } },
      tb(T.zones()), R.interfaces.length ? tb(T.interfaces()) : null, R.tit ? tb(T.tit()) : null, R.tamps.length && !R.interfaces.length ? tb(T.tamp()) : null]);
    if (UI.blendTables) for (let i = 0; i < n; i++) { const bt = UI.blendTables(i);
      sec(`CQAs de la mezcla que pesan sobre el comprimido${n > 1 || S.mode === 'tit' ? ': ' + UI.layerName(i).toLowerCase() : ''}`, 1, [
        { fig: { cvd: 'mz', arg: i, w: 620, h: Math.round(620 * 0.68), caption: 'Mapa radial de atributos de la mezcla. Radio: puntuación de 0 a 10 (anillo discontinuo: radio 5). Altura: puntos de riesgo que el atributo aporta a los índices del comprimido. Color: favorable (verde), aceptable (amarillo), en riesgo (naranja) o crítico (rojo). Contorno discontinuo: radios tras la primera propuesta de formulación.' } },
        tb(bt.tables[1]), tb(bt.tables[0]), tb(bt.tables[2]), bt.tables[4] ? tb(bt.tables[4]) : { p: `De ${bt.n} variantes de composición evaluadas, ninguna mejora el conjunto de índices de riesgo en más de 0,5 puntos sin empeorar alguno más de 5 puntos.` },
        { p: 'Las propuestas se obtienen recalculando la simulación completa con cada composición. Solo cambian las propiedades que el modelo obtiene de la composición; las densidades aparente y compactada, el tamaño de partícula, el flujo y la humedad son datos medidos y deben medirse de nuevo en la mezcla modificada.', note: true },
        tb(bt.tables[3]), { p: 'Valores guía de un material ideal para compresión directa (Leane et al., 2015, tabla 2): orientación independiente del proceso, no criterio de aceptación.', note: true }]); }
    sec('Análisis de riesgo', 1, [tb(T.risks()), tb(T.riskFacs()), { p: 'El índice ordena el riesgo y señala su causa; no sustituye al ensayo. Los pesos y los niveles son una convención del simulador; el origen de cada límite figura en el método.', note: true }]);
    const dp = destPress(run, 980);
    sec('Escalado y transferencia', 1, [tb(Object.assign(scaleTable(run), { caption: `Origen frente a destino (${S.sc.type}, radio del plato ${nf(S.sc.R, 0)} mm, ${nf(S.sc.N, 0)} estaciones)` })), { list: scaleNotes(run) }]
      .concat(scaleCharts(run, 620, 320, true).map(o => { const p = UI.chartParts(o); return { fig: { svg: p.svg, w: p.W, h: p.H, caption: o.title, css: CHARTCSS } }; }))
      .concat([{ fig: { svg: dp.svg, w: dp.w, h: dp.h, caption: 'Plano lineal desarrollado de la comprimidora de destino con los parámetros de proceso de cada estación.', css: TEXTCSS, slice: true } }]));
    sec('Datos de entrada', 1, [tb(T.machine()), { fig: { svg: wrapSvg(pf, 'Sección del punzón superior'), w: pf.w, h: pf.h, caption: 'Sección del punzón superior con las cotas A a E de la tabla de tooling.', css: TEXTCSS } }, tb(T.tooling()), tb(T.cpp())]);
    for (let i = 0; i < n; i++) sec(n > 1 || S.mode === 'tit' ? UI.layerName(i) : 'Mezcla', 2, [tb(T.formulation(i)), tb(T.blend(i)), tb(T.flow(i)), tb(T.xp(i)), tb(T.xpfit(i)),
      R.xfit && R.xfit[i] && R.xfit[i].notes.length ? { list: R.xfit[i].notes.map(dc) } : null]);
    sec('Constantes y núcleo', 2, [tb(T.constants()), S.mode === 'tit' ? tb(T.core()) : null]);
    // método y referencias, a partir de la plantilla de la página
    const tpl = $('#tpl-metodo').content.cloneNode(true), root = tpl.querySelector('.metodo');
    tpl.querySelector('#riskTable').innerHTML = riskTableHTML();
    tpl.querySelector('#checkTable').innerHTML = tableHTML(T.checks());
    let cur = null; const push = b => { if (cur) cur.blocks.push(b); };
    secs.push({ h: 'Método de cálculo', level: 1, blocks: [{ html: root.innerHTML }], preview: true });
    const eqTable = (tbEl, first) => { const rows = [...tbEl.querySelectorAll('tr')].map(tr => [...tr.children].map(td => td.textContent.replace(/\s+/g, ' ').trim()));
      const nc = Math.max(...rows.map(r => r.length)), head = first ? rows.shift() : ['Concepto', 'Expresión', 'Descripción'].slice(0, nc);
      return { tbl: { head, rows: rows.map(r => r.concat(Array(nc - r.length).fill(''))), sheet: 'Método' }, noSheet: true }; };
    const walk = el => { for (const c of el.children) {
      const tg = c.tagName;
      if (tg === 'H2') { cur = { h: c.textContent.trim(), level: c.textContent.trim() === 'Referencias' ? 1 : 2, blocks: [], hidden: true }; secs.push(cur); }
      else if (tg === 'P') push({ p: c.textContent.replace(/\s+/g, ' ').trim() });
      else if (tg === 'TABLE') push(eqTable(c, !!c.closest('#riskTable')));
      else if (tg === 'OL' || tg === 'UL') push({ list: [...c.children].map(li => li.textContent.replace(/\s+/g, ' ').trim()) });
      else if (tg === 'DIV' && c.id === 'checkTable') push({ tbl: T.checks() });
      else if (tg === 'DIV') walk(c);
    } };
    walk(root);
    return { title: 'Informe de simulación de compresión', subtitle: `Comprimido ${MODES[S.mode]} · ${today()}`,
      meta: [['Comprimidora', `radio del plato ${nf(S.m.R, 0)} mm, ${R.N} estaciones, ${nf(S.m.rpm, 0)} rpm, ${nf(R.output, 0)} comprimidos/h`],
        ['Tooling', `${S.t.type}; punta ${R.g.round ? `redonda de ${nf(R.g.W, 2)} mm` : `de ${nf(R.g.L, 2)} × ${nf(R.g.W, 2)} mm`}; copa de ${nf(R.g.cup, 2)} mm`],
        ['Compresión principal', `${nf(R.main.Fpk, 1)} kN (${nf(R.main.Ppk, 0)} MPa); permanencia ${nf(R.main.dwell * 1000, 2)} ms`],
        ['Propiedades de la mezcla', UI.allExp() ? 'calibradas con datos experimentales' : 'calculadas con valores orientativos de la biblioteca de componentes, sin datos experimentales de compactación'],
        ['Alcance', 'Simulación de partida para el desarrollo. No sustituye a los ensayos.']], sections: secs };
  }
  // Vista previa: el mismo modelo que se exporta
  function previewHTML(m) {
    let h = `<h1>${esc(m.title)}</h1><p>${esc(m.subtitle)}</p><dl class="meta">${m.meta.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
    for (const s of m.sections) {
      if (s.hidden) continue;
      h += `<h${s.level + 1}>${esc(s.h)}</h${s.level + 1}>`;
      for (const b of s.blocks) {
        if (b.html) h += `<div class="metodo">${b.html}</div>`;
        else if (b.tbl) h += tableHTML(b.tbl);
        else if (b.list) h += `<ul>${b.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
        else if (b.fig) h += `<figure class="${b.fig.slice ? 'pressbox' : ''}">${b.fig.c3d ? '<canvas class="c3d" style="max-width:620px"></canvas>' : b.fig.cvd ? `<canvas class="cvd" data-k="${b.fig.cvd}" data-a="${esc(String(b.fig.arg))}" style="width:100%;max-width:${b.fig.w}px"></canvas>` : withStyle(b.fig.svg, b.fig.css || '')}<figcaption>${esc(b.fig.caption)}</figcaption></figure>`;
        else if (b.p != null) h += `<p${b.note ? ' class="note"' : ''}>${esc(b.p)}</p>`;
      }
    }
    return h;
  }
  /* ---- imágenes para Word: SVG → PNG con los colores del tema claro ---- */
  function lightVars() {
    const root = document.documentElement, prev = root.dataset.theme; root.dataset.theme = 'light';
    const cs = getComputedStyle(root), map = {};
    for (const k of ['bg', 'surface', 'surface2', 'ink', 'ink2', 'line', 'axis', 'grid', 'hl', 'hl-ink', 'hl-line', 'band', 'plate', 'steel', 's1', 's2', 's3', 's4', 'good', 'warning', 'serious', 'critical', 'field', 'locked', 'field-line', 'mk', 'seq-lo', 'seq-hi']) map['--' + k] = cs.getPropertyValue('--' + k).trim();
    if (prev) root.dataset.theme = prev; else delete root.dataset.theme;
    return s => s.replace(/var\((--[a-z0-9-]+)\)/gi, (q, n) => map[n] || '#000000');
  }
  function withLight(fn) {                                    // construye con el tema claro (los tonos de la sección se calculan al dibujar)
    const root = document.documentElement, prev = root.dataset.theme; root.dataset.theme = 'light';
    try { return fn(); } finally { if (prev) root.dataset.theme = prev; else delete root.dataset.theme; }
  }
  const pngOf = cv => new Promise((res, rej) => cv.toBlob(b => (b ? b.arrayBuffer().then(ab => res(new Uint8Array(ab)), rej) : rej(new Error('png'))), 'image/png'));
  function rasterSvg(svg, w, h) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img); img.onerror = () => rej(new Error('svg'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  async function figImages(f, fix) {
    const K = 2;
    if (f.c3d) { const cv = document.createElement('canvas'); withLight(() => UI.draw3D(cv, f.w)); return [{ data: await pngOf(cv), w: f.w, h: f.h, caption: f.caption }]; }
    if (f.cvd) { const cv = document.createElement('canvas'); withLight(() => UI.CVD[f.cvd](cv, f.w, f.arg)); return [{ data: await pngOf(cv), w: f.w, h: f.h, caption: f.caption }]; }
    const img = await rasterSvg(fix(withStyle(f.svg, f.css || '')), f.w, f.h);
    const cut = (x, w) => { const cv = document.createElement('canvas'); cv.width = Math.round(w * K); cv.height = Math.round(f.h * K); const c = cv.getContext('2d'); c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height);
      c.drawImage(img, 0, 0, f.w, f.h, -x * K, 0, f.w * K, f.h * K); return pngOf(cv); };
    const MAXW = 640, OV = 150;
    if (!f.slice || f.w <= MAXW + 40) return [{ data: await cut(0, f.w), w: f.w, h: f.h, caption: f.caption }];
    const n = Math.ceil((f.w - OV) / (MAXW - OV)), sw = (f.w + (n - 1) * OV) / n, out = [];
    for (let i = 0; i < n; i++) out.push({ data: await cut(i * (sw - OV), sw), w: sw, h: f.h, caption: `${f.caption} Parte ${i + 1} de ${n}, de izquierda a derecha, con solape.` });
    return out;
  }
  async function exportModel(kind) {
    const m = withLight(buildReport), fix = lightVars(), out = { title: m.title, subtitle: m.subtitle, meta: m.meta, sections: [] };
    let lost = 0; const met = [];
    for (const s of m.sections) {
      if (s.preview) { out.sections.push({ h: s.h, level: s.level, blocks: [] }); continue; }
      const blocks = [];
      for (const b of s.blocks) {
        if (b.tbl && kind === 'xlsx' && b.noSheet) { met.push([{ v: s.h, bold: true }, '', '']); if (b.tbl.head[0] !== 'Concepto') met.push(b.tbl.head.slice(0, 3).map(v => ({ v, bold: true }))); b.tbl.rows.forEach(r => met.push([0, 1, 2].map(i => r[i] || ''))); }
        else if (b.tbl) blocks.push({ table: tableModel(b.tbl) });
        else if (b.list) blocks.push({ list: b.list });
        else if (b.p != null) blocks.push(b.note ? { p: b.p, note: true } : { p: b.p });
        else if (b.fig && kind === 'docx') {
          try { for (const im of await figImages(b.fig, fix)) blocks.push({ img: im }); }
          catch (e) { lost++; blocks.push({ p: `[Figura no incluida] ${b.fig.caption}`, note: true }); }
        }
      }
      out.sections.push({ h: s.h, level: s.level, blocks });
    }
    if (met.length) out.sections.push({ h: 'Expresiones del método de cálculo', level: 1, blocks: [{ table: { head: ['Concepto', 'Expresión', 'Descripción'], rows: met, sheet: 'Método' } }] });
    return { model: out, lost };
  }
  function reportText(m) {
    const L = [m.title, m.subtitle, ''].concat(m.meta.map(([k, v]) => `${k}: ${v}`));
    for (const s of m.sections) {
      if (s.preview) continue;
      L.push('', (s.level === 1 ? s.h.toUpperCase() : s.h));
      for (const b of s.blocks) {
        if (b.tbl) { if (b.tbl.caption) L.push(b.tbl.caption); L.push(b.tbl.head.join('\t')); b.tbl.rows.forEach(r => L.push(r.grp ? r.grp : r.map(cellTxt).join('\t'))); L.push(''); }
        else if (b.list) b.list.forEach(x => L.push('- ' + x));
        else if (b.p != null) L.push(b.p);
      }
    }
    return L.join('\n');
  }
  /* ---- guardado ---- */
  let DL, dlAsked = false, busy = false, msg = '';
  function askDL() {
    if (dlAsked) return; dlAsked = true;
    if (!window.claude || typeof window.claude.use !== 'function') { DL = 'local'; return; }   // fuera del visor: descarga directa del navegador
    window.claude.use('downloads').then(d => { DL = d || null; bar(); }, () => { DL = null; bar(); });
  }
  const ERR = { declined: 'Descarga cancelada.', too_large: 'El archivo supera el tamaño admitido.', rate_limited: 'Demasiadas descargas seguidas: espere un momento y repita.', not_granted: 'La descarga de archivos no está autorizada para esta página.',
    capability_disabled: 'La descarga de archivos está desactivada.', capability_removed: 'La descarga de archivos ya no está disponible en esta página.', host_unavailable: 'El visor no responde: repita la descarga.', unavailable: 'La descarga de archivos no está disponible en este visor.' };
  function bar() {
    const el = $('#rbar'); if (!el) return;
    const wait = DL === undefined, none = DL === null;
    el.innerHTML = (none ? '' : `<button type="button" class="btn" data-save="docx" ${wait || busy ? 'disabled' : ''}>Guardar en Word (.docx)</button><button type="button" class="btn" data-save="xlsx" ${wait || busy ? 'disabled' : ''}>Guardar en Excel (.xlsx)</button>`)
      + `<button type="button" class="btn ghost" data-save="txt" ${busy ? 'disabled' : ''}>Copiar el texto</button>`
      + `<span class="msg" role="status">${esc(msg || (wait ? 'Preparando la descarga de archivos…' : none ? 'La descarga de archivos no está disponible en este visor. El texto del informe se puede copiar.' : 'Word: informe completo con figuras. Excel: una hoja por tabla, con valores numéricos.'))}</span>`;
  }
  async function saveAs(kind) {
    if (busy) return; busy = true; msg = kind === 'txt' ? '' : 'Generando el archivo…'; bar();
    try {
      if (kind === 'txt') { await navigator.clipboard.writeText(reportText(buildReport())); msg = 'Texto del informe copiado.'; }
      else {
        const { model, lost } = await exportModel(kind), blob = await window.SimReport[kind](model);
        const d = new Date(), name = `simulacion-compresion-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.${kind}`;
        if (DL === 'local') { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); msg = `Archivo generado: ${name}.`; }
        else { const r = await DL.save({ filename: name, data: blob }); msg = (r && r.status === 'saved' ? `Archivo guardado: ${name}.` : `Archivo entregado para su descarga: ${name}.`); }
        if (lost) msg += ` ${lost} figura(s) no se pudieron convertir a imagen y no se incluyen.`;
        window.__lastExport = { kind, name, blob };
      }
    } catch (e) {
      msg = kind === 'txt' ? 'No se pudo copiar: el visor no permite el acceso al portapapeles.' : (e && ERR[e.code]) || `No se pudo guardar el archivo${e && (e.code || e.message) ? ` (${e.code || e.message})` : ''}.`;
    }
    busy = false; bar();
  }
  let rpT = 0;
  VIEWS.informe = {
    mount(v) {
      askDL();
      v.innerHTML = '<div class="rbar" id="rbar"></div><article class="rep" id="rep"></article>';
      bar(); this.fresh = true; this.draw(v);
    },
    update(v) { if (this.fresh) { this.fresh = false; return; } clearTimeout(rpT); rpT = setTimeout(() => { if (UI.tab === 'informe') this.draw(v); }, 220); },
    draw(v) {
      const el = $('#rep', v); if (!el) return;
      for (const f of $$('figure.chart[data-id]', el)) delete UI.CH[f.dataset.id];
      el.innerHTML = previewHTML(buildReport());
      $$('canvas.c3d', el).forEach(cv => UI.draw3D(cv));
      $$('canvas.cvd', el).forEach(cv => UI.CVD[cv.dataset.k](cv, null, cv.dataset.a));
    },
    click(e) { const b = e.target.closest('[data-save]'); if (b && !b.disabled) saveAs(b.dataset.save); }
  };
  UI.buildReport = buildReport; UI.exportModel = exportModel; UI.scaleRun = scaleRun; UI.reportText = reportText;
})();
