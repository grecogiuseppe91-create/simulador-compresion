/* Trayectoria de las puntas de los punzones durante una revolución del plato y comprobaciones numéricas.
   Abscisa: tiempo = arco recorrido a centros de matriz / velocidad tangencial.
   Bajo cada rodillo la posición la impone la geometría rodillo–cabeza (Rippie y Danielson, 1981),
   con los mismos arcos de consolidación y descompresión que el resto del simulador.
   Fuera de los rodillos, cada leva lleva el punzón de una cota a otra sobre el arco indicado,
   con la ley de movimiento elegida (Norton, 2009; Rothbart, 2004). */
(function (root) {
  'use strict';
  const E = root.SimEngine, clamp = E.clamp;
  // u: fracción del arco de la leva; devuelve la fracción de la carrera recorrida. vmax: velocidad máxima / velocidad media
  const LAWS = {
    cyc: { n: 'Cicloidal', f: u => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI), vmax: 2 },
    har: { n: 'Armónica simple', f: u => (1 - Math.cos(Math.PI * u)) / 2, vmax: Math.PI / 2 },
    p345: { n: 'Polinómica 3-4-5', f: u => u * u * u * (10 - 15 * u + 6 * u * u), vmax: 1.875 },
    lin: { n: 'Velocidad constante (rampa recta)', f: u => u, vmax: 1 }
  };
  const ARC = { arcFillCam: 40, arcDose: 30, arcFeedRoll: 80, arcRollNext: 60, arcUpDown: 60, arcUpUp: 60 };

  function trajectory(S, R) {
    const M = S.m, T = S.t, v = R.v, Rt = M.R, C = 2 * Math.PI * Rt, warns = [];
    const law = LAWS[M.camLaw] || LAWS.cyc;
    const A = k => Math.max(0, Number.isFinite(M[k]) ? M[k] : ARC[k]);
    const rh = Math.max(1, T.headR), Lf = T.flatD, th = Math.asin(clamp((T.headD - Lf) / (2 * rh), 0.05, 0.98));
    const zR = (Rr, s) => E.zRoll(Rr, rh, th, Math.max(0, s));
    const reach = Rr => (Rr + rh) * Math.sin(th) + 0.5 * Math.max(0, T.headD - Lf);
    const inv = (Rr, z) => { let a = 0, b = reach(Rr); if (zR(Rr, b) <= z) return b; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; zR(Rr, m) < z ? a = m : b = m; } return (a + b) / 2; };
    // distancia horizontal de la matriz al plano del eje del rodillo, medida desde el borde del plano de la cabeza
    const arc = x => E.arcOf(Rt, x), sOf = (x, c) => Math.max(0, Math.abs(E.horOf(Rt, x - c)) - Lf / 2);
    const up = [], low = [], st = [];                            // segmentos {a, b, f} y estaciones
    const hold = (L, a, b, z) => { if (b > a) L.push({ a, b, f: () => z }); return z; };
    const cam = (L, a, b, z0, z1) => { if (b > a) L.push({ a, b, f: s => z0 + (z1 - z0) * law.f((s - a) / (b - a)) }); return z1; };
    const end = L => (L.length ? L[L.length - 1].b : 0);
    const cupL = R.g.Vc / R.g.A, H = M.Hup;
    let zl = 0, zu = H, s = 0;

    /* Un punzón llega a un rodillo. sgn = +1 punzón superior (el rodillo lo empuja hacia abajo), −1 inferior (hacia arriba).
       Si viene de su leva de bajada (free), la leva lo deja en la cota del primer contacto con el polvo.
       Si descansa a una cota fija, permanece en ella hasta que la cabeza toca el rodillo: recogida exacta. */
    function onRoller(L, z0, sgn, Rr, zAx, c, a, b, name, free) {
      const curve = x => zAx + sgn * zR(Rr, sOf(x, c));
      const d = sgn * (z0 - zAx), zin = curve(a);
      if (!free && d >= sgn * (zin - zAx) - 1e-9 && d <= zR(Rr, reach(Rr))) {
        const p = c - arc(Lf / 2 + inv(Rr, d));
        if (p >= end(L) - 1e-6) {
          hold(L, end(L), p, z0);
          const f = x => (sgn > 0 ? Math.min(z0, curve(x)) : Math.max(z0, curve(x)));
          L.push({ a: Math.max(p, end(L)), b, f });
          return f(b);
        }
      }
      let a0 = free ? a - A('arcUpDown') : Math.max(end(L), a - clamp(arc(reach(Rr)) - (c - a), 2, Math.max(2, a - end(L))));
      if (a0 < end(L)) { a0 = end(L); if (free) warns.push(`${name}: la leva de bajada del punzón superior no cabe antes del rodillo; se acorta a ${Math.max(0, a - a0).toFixed(0)} mm.`); }
      hold(L, end(L), a0, z0); cam(L, a0, a, z0, zin);
      L.push({ a: Math.max(a, end(L)), b, f: curve });
      return curve(b);
    }
    // ev: arcos de primer contacto (xC) y de despegue (xD) respecto al punto medio de la estación, y desfase entre
    // los planos de los ejes de los rodillos (off > 0: el inferior, más adelante en el sentido de giro)
    function roller(name, c, Ru, Rl, zU, zL, ev, kind) {
      const a = c + ev.xC, b = c + ev.xD, cU = c - ev.off / 2, cL = c + ev.off / 2;
      if (Rl) zl = onRoller(low, zl, -1, Rl, zL, cL, a, b, name, false);
      zu = onRoller(up, zu, 1, Ru, zU, cU, a, b, name, zu >= H - 1e-9);
      st.push({ n: name, a, b, c, cU, cL, kind });
      return b;
    }
    const liftUp = () => { const a = end(up); zu = cam(up, a, a + A('arcUpUp'), zu, H); };
    function fill(name, depth, over) {
      const a = s, L = M.feederLen, aF = Math.min(A('arcFillCam'), L), aD = over > depth ? Math.min(A('arcDose'), L - aF) : 0;
      if (A('arcFillCam') + (over > depth ? A('arcDose') : 0) > L) warns.push(`${name}: las levas de llenado y dosificación (${(A('arcFillCam') + A('arcDose')).toFixed(0)} mm) no caben bajo el alimentador (${L} mm).`);
      if (end(up) > a + 0.5 && zu < H - 0.01) warns.push(`${name}: el punzón superior sigue subiendo cuando la matriz entra bajo el alimentador.`);
      hold(low, end(low), a, zl);
      zl = cam(low, a, a + aF, zl, -Math.max(depth, over));
      if (aD > 0) { hold(low, a + aF, a + L - aD, zl); zl = cam(low, a + L - aD, a + L, zl, -depth); }
      st.push({ n: name, a, b: a + L, kind: 'fill' });
      s = a + L;
    }

    const nFill = S.mode === 'tit' ? 1 : R.nL;
    let bed = 0;
    for (let i = 0; i < nFill; i++) {
      const d = bed + S.layers[i].fillDepth;
      fill(nFill > 1 || S.mode === 'tit' ? `Llenado ${i + 1}` : 'Llenado y dosificación', d, S.mode === 'mono' ? Math.max(M.fillCam, d) : d);
      const t = R.tamps[i];
      if (t) {
        // apisonado: el punzón inferior no se mueve; la punta del superior entra hasta dejar el lecho a su altura apisonada
        const c = s + A('arcFeedRoll'), zT = -(d - Math.max(0, t.h - 2 * cupL)), sC = inv(M.DrPreU / 2, Math.max(0, -zT));
        roller(`Apisonado ${i + 1}`, c, M.DrPreU / 2, 0, zT, 0, { xC: -arc(Lf / 2 + sC), xD: arc(Lf / 2 + sC), off: 0 }, 'tamp'); liftUp();
        bed = Math.max(0, t.h - cupL); s = c + A('arcRollNext');
        if (S.mode === 'tit') { st.push({ n: 'Colocación del núcleo', a: c + A('arcRollNext') / 2, b: c + A('arcRollNext') / 2, kind: 'mark' }); fill('Llenado 2', bed + S.c.fill2, 0); }
      }
    }
    let c = s + A('arcFeedRoll');
    if (!R.pre.none) { roller('Precompresión', c, M.DrPreU / 2, M.DrPreL / 2, -M.prePenU, -R.calc.preDepthL, R.pre, 'pre'); c += M.arcPreMain; }
    const bM = roller('Compresión principal', c, M.DrMainU / 2, M.DrMainL / 2, -M.mainPenU, -R.calc.mainDepthL, R.main, 'main');
    const aM = st[st.length - 1].a, cM = c + (R.main.xA + R.main.xB) / 2;   // punto de separación mínima
    liftUp();
    const e0 = Math.max(bM, c + A('arcRollNext')), e1 = e0 + M.ejCamLen, dzEj = -zl;
    hold(low, end(low), e0, zl); zl = cam(low, e0, e1, zl, 0);
    st.push({ n: 'Eyección', a: e0, b: e1, kind: 'ej' });
    const used = Math.max(e1, end(up)), rest = C - used;
    if (rest < 0) warns.push(`La disposición de levas y rodillos ocupa ${used.toFixed(0)} mm de arco y el plato tiene ${C.toFixed(0)} mm: revise las longitudes de arco.`);
    const Cx = Math.max(C, used);
    hold(low, end(low), Cx, 0); hold(up, end(up), Cx, zu);

    // muestreo: paso fino en las zonas de rodillo y en las levas
    const xs = new Set();
    for (let i = 0; i <= 600; i++) xs.add(+(Cx * i / 600).toFixed(3));
    for (const L of [up, low]) for (const g of L) { const n = Math.min(160, Math.max(2, Math.ceil((g.b - g.a) / 0.5))); for (let i = 0; i <= n; i++) xs.add(+(g.a + (g.b - g.a) * i / n).toFixed(3)); }
    const sv = [...xs].sort((a, b) => a - b);
    const at = (L, x) => { for (const g of L) if (x >= g.a && x <= g.b) return g.f(x); return L[L.length - 1].f(x); };
    const ms = x => x / v * 1000;
    return {
      x: sv, t: sv.map(ms), up: sv.map(x => at(up, x)), low: sv.map(x => at(low, x)),
      stations: st.map(q => ({ n: q.n, kind: q.kind, a: q.a, b: q.b, c: q.c != null ? q.c : null, cU: q.cU != null ? q.cU : null, cL: q.cL != null ? q.cL : null, t0: ms(q.a), t1: ms(q.b), tc: q.c != null ? ms(q.c) : null, arc: q.b - q.a })),
      C, used, rest, tRev: ms(Cx), law: law.n, warns,
      sepAxis: at(up, cM) - at(low, cM), sepIn: at(up, aM) - at(low, aM),
      ej: { dz: dzEj, t: M.ejCamLen / v, vmean: dzEj / (M.ejCamLen / v), vmax: law.vmax * dzEj / (M.ejCamLen / v) }
    };
  }

  /* Comprobaciones numéricas de la simulación: cada magnitud se obtiene por dos caminos de cálculo distintos.
     Devuelve [{ n: nombre, a: [descripción, valor], b: [descripción, valor], u: unidad, tol: tolerancia relativa, dev, ok }]. */
  function verify(S, R, T) {
    const m = R.main, out = [];
    const add = (n, da, a, db, b, u, tol) => { const dev = Math.abs(b) > 1e-12 ? Math.abs(a / b - 1) : Math.abs(a - b); out.push({ n, a: [da, a], b: [db, b], u, tol, dev, ok: dev <= tol }); };
    if (m.none) return out;
    const lin = (xs, ys, x) => { for (let i = 1; i < xs.length; i++) if (xs[i] >= x) { const f = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1); return ys[i - 1] + f * (ys[i] - ys[i - 1]); } return ys[ys.length - 1]; };
    // 1. equilibrio de fuerzas
    if (!m.sub) add('Equilibrio de fuerzas', 'Σ (presión de cada columna × su área)', R.cols.reduce((a, c, k) => a + m.colPk[k] * c.A, 0) / 1000, 'fuerza máxima', m.Fpk, 'kN', 0.002);
    // 2. conservación del volumen: las capas a su fracción sólida suman la separación entre punzones
    if (!m.sub) { let w = null; R.cols.forEach((c, k) => { const h = c.segs.reduce((a, q) => a + q.hs / q.law.sf(m.colPk[k]), 0) + (c.core ? c.core.h * (1 - Math.min(m.colPk[k], 0.5 * c.core.M) / c.core.M) : 0); if (w == null || Math.abs(h - m.hmin) > Math.abs(w - m.hmin)) w = h; });
      add('Conservación del volumen', 'Σ (altura de sólido ÷ fracción sólida a la presión de la columna)', w, 'separación equivalente entre punzones', m.hmin, 'mm', 0.002); }
    // 3. cierre cinemático: integral de la velocidad durante la consolidación
    if (m.cons > 0 && !m.camContact) { let I = 0; const t = m.t, v = m.vp.map(Math.abs), V = x => lin(t, v, x);
      const pts = [m.tC, ...t.filter(x => x > m.tC && x < m.tD0), m.tD0];
      for (let i = 1; i < pts.length; i++) I += 0.5 * (V(pts[i]) + V(pts[i - 1])) * (pts[i] - pts[i - 1]) / 1000;
      add('Cierre cinemático', '∫ velocidad de aproximación dt en la consolidación', I, 'separación al primer contacto − thickness mínimo', m.h0 - m.hmin, 'mm', 0.01); }
    // 4. despegue: apertura de los rodillos en el instante de despegue
    if (m.zDet > 0) add('Despegue del punzón superior', 'apertura de los rodillos en el instante de despegue (curva)', lin(m.t, m.band, m.tDet) - m.bandMin, 'recuperación axial en matriz (ciclo de Long)', m.zDet, 'mm', 0.01);
    // 5. trayectoria frente al motor
    if (T) { add('Trayectoria: eje del rodillo principal', 'separación de las puntas en la trayectoria', T.sepAxis, 'thickness en matriz', m.bandMin, 'mm', 0.002);
      if (!m.camContact) add('Trayectoria: primer contacto', 'separación de las puntas al inicio de la consolidación', T.sepIn, 'altura del lecho al primer contacto', m.h0 - R.cupEq, 'mm', 0.002); }
    // 6. regresión de Heckel sobre la curva simulada en matriz
    R.sweeps.forEach((sw, i) => add(`Heckel en matriz${R.sweeps.length > 1 ? ` (capa ${i + 1})` : ''}`, 'Py de la regresión sobre la curva simulada', sw.fit.heckel.Py, 'Py introducida en la ley de compresibilidad', R.laws[i].Py, 'MPa', 0.01));
    // 7. ida y vuelta fuerza ↔ profundidad del punzón inferior
    if (!m.sub && !m.over) { const S2 = JSON.parse(JSON.stringify(S)); S2.ctl = Object.assign({}, S.ctl, { main: R.force ? 'pos' : 'force' });
      if (R.force) { S2.m.mainDepthL = R.calc.mainDepthL; const R2 = E.compute(S2); add('Ida y vuelta fuerza ↔ profundidad', 'fuerza recalculada con la profundidad obtenida', R2.main.Fpk, 'fuerza introducida', S.m.mainF, 'kN', 0.005); }
      else { S2.m.mainF = R.calc.mainF; const R2 = E.compute(S2); add('Ida y vuelta profundidad ↔ fuerza', 'profundidad recalculada con la fuerza obtenida', R2.calc.mainDepthL, 'profundidad introducida', S.m.mainDepthL, 'mm', 0.005); } }
    // 8. tiempo por revolución
    if (T) add('Tiempo por revolución', 'circunferencia primitiva ÷ velocidad tangencial', T.C / R.v, '60 ÷ rpm', 60 / S.m.rpm, 's', 1e-4);
    return out;
  }
  E.trajectory = trajectory; E.verify = verify; E.CAMLAWS = LAWS; E.ARC = ARC;
})(typeof window !== 'undefined' ? window : globalThis);
