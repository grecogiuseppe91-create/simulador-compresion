/* Escalado y transferencia: la misma mezcla y el mismo tooling de punta en otra comprimidora.
   El cálculo es el del simulador, repetido con la geometría de la comprimidora de destino.
   Criterios de equivalencia:
   - velocidad: igual tiempo de permanencia, de consolidación, de compresión (consolidación + permanencia) o de
     contacto total; igual producción, o velocidad angular indicada;
   - compresión: igual thickness en matriz (igual fracción sólida en matriz), igual fuerza, igual resistencia a la
     tracción, o automático: se conserva la fuerza del origen salvo que, por la sensibilidad a la velocidad de
     deformación de la mezcla, la resistencia a la tracción en el destino se desvíe más que la tolerancia indicada.
   Fundamento: la compactabilidad (resistencia a la tracción frente a fracción sólida) es independiente de la
   velocidad de compresión, mientras que la tabletabilidad y la compresibilidad no lo son (Tye, Sun y Amidon, 2005). */
(function (root) {
  'use strict';
  const E = root.SimEngine, D = root.SimData;
  const MK = ['R', 'N', 'DrPreU', 'DrPreL', 'DrMainU', 'DrMainL', 'offPre', 'offMain', 'feederLen', 'ejCamLen', 'arcPreMain', 'fillCam', 'ff'];
  const TK = ['type', 'headD', 'flatD', 'headR'];
  // tiempos del paso bajo el rodillo de compresión principal que pueden igualarse
  const TIME = { dwell: m => m.dwell, cons: m => m.cons, comp: m => m.cons + m.dwell, contact: m => m.contact };
  const num = (x, d) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

  // Estado de destino: máquina y cabeza del punzón de destino; mezcla con las propiedades efectivas del origen
  // (incluidas las calibraciones con datos experimentales), sin volver a calibrar con los IPCs del origen.
  function destState(S, R, rpm) {
    const S2 = JSON.parse(JSON.stringify(S)), sc = S.sc;
    for (const k of MK) S2.m[k] = sc[k];
    for (const k of TK) S2.t[k] = sc[k];
    const td = D.TOOLS[S2.t.type]; if (td) td.std.forEach(k => { S2.t[k] = td[k]; });
    S2.m.rpm = rpm; S2.m.mu = R.mu;
    S2.x = { mass: S.x && S.x.mass > 0 ? S.x.mass : null, thick: null, Fb: null, fri: null, dis: null, Fej: null };
    S2.layers.forEach((l, i) => {
      const b = R.L[i] && R.L[i].bl; l.xp = [];
      if (b) l.ov = Object.assign({}, l.ov, { PyS: b.PyS, PyF: b.PyF, s0: b.s0, b: b.b, E0: b.E0, nu0: b.nu0 });
    });
    return S2;
  }
  // geometría de la estación de compresión principal del destino (arco de permanencia común y separación mínima)
  function destGeo(S, R, main) {
    const S2 = destState(S, R, 1), m = S2.m;
    return main === false ? E.rollGeo(m.DrPreU / 2, m.DrPreL / 2, m.R, S2.t, num(m.offPre, 0)) : E.rollGeo(m.DrMainU / 2, m.DrMainL / 2, m.R, S2.t, num(m.offMain, 0));
  }
  // aplica el criterio de compresión y calcula
  function solve(S, R, rpm, fMode, fixed) {
    const S2 = destState(S, R, rpm);
    if (fMode === 'sf') {
      S2.ctl = { pre: R.pre.none ? S.ctl.pre : 'pos', main: 'pos' };
      S2.m.mainDepthL = S2.m.mainPenU + R.main.bandMin - destGeo(S, R).zm;
      if (!R.pre.none) S2.m.preDepthL = S2.m.prePenU + R.pre.bandMin - destGeo(S, R, false).zm;
      return { S2, R2: E.compute(S2) };
    }
    S2.ctl = { pre: 'force', main: 'force' };
    S2.m.preF = R.pre.none ? S.m.preF : R.pre.Fpk;
    S2.m.mainF = fixed != null ? fixed : R.main.Fpk;
    let R2 = E.compute(S2);
    if (fMode === 'st' && fixed == null) {                      // fuerza que iguala la resistencia a la tracción del origen
      const tgt = R.weak.st, f = F => { S2.m.mainF = F; R2 = E.compute(S2); return R2.weak.st - tgt; };
      let a = 0.2, b = Math.max(2 * R.main.Fpk, 5), fa = f(a), fb = f(b), ok = fa * fb <= 0;
      for (let k = 0; ok && k < 22; k++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; } if (Math.abs(fm) < 1e-3 * tgt) break; }
      if (!ok) { f(R.main.Fpk); R2.noSt = true; }
    }
    return { S2, R2 };
  }
  /* Velocidad angular del destino según el criterio de velocidad. Los tiempos que dependen de la mezcla
     (consolidación, compresión, contacto) se igualan por iteración: tiempo ∝ 1 / velocidad en primera aproximación. */
  function rpmFor(S, R, fMode) {
    const sc = S.sc, C2 = 2 * Math.PI * sc.R, vMode = sc.vMode || 'dwell', out = { rpm: 0, iter: 0, target: null, miss: '' };
    if (vMode === 'out') { out.rpm = R.output / (Math.max(1, Math.round(sc.N)) * 60); return out; }
    if (vMode === 'rpm') { out.rpm = Math.max(1, sc.rpm); return out; }
    const key = TIME[vMode] || TIME.dwell, tgt = key(R.main); out.target = tgt;
    const sameV = R.v / C2 * 60;                                 // misma velocidad tangencial
    if (!(tgt > 0)) { out.rpm = sameV; out.miss = 'En el origen ese tiempo es nulo: se conserva la velocidad tangencial.'; return out; }
    if (vMode === 'dwell') {
      const arc = destGeo(S, R).dwellArc;
      if (!(arc > 0)) { out.rpm = sameV; out.miss = 'En el destino el desfase entre los rodillos supera el plano de la cabeza del punzón: no hay permanencia común que igualar; se conserva la velocidad tangencial.'; return out; }
      out.rpm = arc / tgt / C2 * 60; return out;
    }
    let rpm = sameV;
    for (let k = 0; k < 9; k++) {
      const t2 = key(solve(S, R, rpm, fMode === 'st' ? 'force' : fMode).R2.main); out.iter = k + 1;
      if (!(t2 > 0)) { out.miss = 'En el destino ese tiempo es nulo: se conserva la velocidad tangencial.'; rpm = sameV; break; }
      const r = t2 / tgt; rpm = Math.min(600, Math.max(0.5, rpm * r));
      if (Math.abs(r - 1) < 2e-4) break;
    }
    out.rpm = rpm; return out;
  }

  function run(S, R) {
    const sc = S.sc, mode = sc.fMode || 'auto', tol = Math.max(0.1, num(sc.tolSt, 5));
    let fMode = mode, auto = null, v = null;
    if (mode === 'auto') {
      // a igual fuerza: ¿cuánto se desvían la resistencia a la tracción y la fracción sólida por el cambio de velocidad?
      v = rpmFor(S, R, 'force');
      const q = solve(S, R, v.rpm, 'force').R2;
      const dSt = R.weak.st > 0 ? (q.weak.st / R.weak.st - 1) * 100 : 0;
      auto = { dSt, dSF: q.SFout - R.SFout, dPy: R.laws[0].Py > 0 ? (q.laws[0].Py / R.laws[0].Py - 1) * 100 : 0, tol, adjust: Math.abs(dSt) > tol, Fsame: q.main.Fpk };
      fMode = auto.adjust ? 'sf' : 'force';
      if (auto.adjust) v = null;
    }
    if (!v) v = rpmFor(S, R, fMode);
    const rpm = v.rpm;
    const { S2, R2 } = solve(S, R, rpm, fMode);
    const T2 = E.trajectory(S2, R2);
    const notes = [];
    if (v.miss) notes.push(v.miss);
    if (R2.noSt) notes.push('No existe una fuerza de compresión que iguale la resistencia a la tracción del origen en la comprimidora de destino: se muestra el resultado con la fuerza del origen.');
    if (S2.t.flatD !== S.t.flatD) notes.push(`El plano de la cabeza del punzón cambia de ${S.t.flatD} a ${S2.t.flatD} mm: a igual velocidad tangencial, el tiempo de permanencia cambia en la misma proporción.`);
    // barrido de velocidad en el destino con el ajuste de máquina encontrado (thickness o fuerza fijos)
    const lim = Math.max(20, Math.ceil(Math.max(rpm * 1.6, 60) / 10) * 10), sweep = [];
    for (let k = 0; k <= 16; k++) {
      const n = 5 + (lim - 5) * k / 16, q = solve(S, R, n, fMode === 'sf' ? 'sf' : 'force', fMode === 'sf' ? null : R2.main.Fpk).R2;
      sweep.push({ rpm: n, out: q.output, dwell: q.main.dwell * 1000, cons: q.main.cons * 1000, st: q.weak.st, SF: q.SFout, FI: Math.min(...q.L.map(l => l.FI)), F: q.main.Fpk, ER: q.ERaxT * 100, Da: q.air.Da });
    }
    const cross = (key, y) => { for (let i = 1; i < sweep.length; i++) { const a = sweep[i - 1], b = sweep[i]; if ((a[key] - y) * (b[key] - y) <= 0 && a[key] !== b[key]) return a.rpm + (y - a[key]) / (b[key] - a[key]) * (b.rpm - a.rpm); } return null; };
    return { S2, R2, T2, rpm, fMode, mode, auto, vMode: sc.vMode || 'dwell', target: v.target, iter: v.iter, notes, sweep, rpmFI: cross('FI', 1), rpmSt: cross('st', 1.7), lim };
  }
  root.SimScale = { run, destState, rpmFor, solve, MK, TK, TIME };
})(typeof window !== 'undefined' ? window : globalThis);
