/* Datos experimentales de compactación de una mezcla: regresión y calibración del modelo.
   Cada fila es un comprimido (o la media de un nivel de fuerza): fuerza de compresión, peso, altura,
   resistencia a la ruptura y, opcionalmente, diámetro (o anchura) medido y velocidad de la comprimidora.
   - Heckel (1961), fuera de matriz: ln[1/(1 − D)] = k·P + A; Py = 1/k.
   - Ryshkewitch (1953) y Duckworth (1953): ln σt = ln σ0 − b·ε.
   - Sensibilidad a la velocidad (Roberts y Rowe, 1985): requiere perfiles a dos velocidades. */
(function (root) {
  'use strict';
  const E = root.SimEngine, clamp = E.clamp;
  // t de Student bilateral al 95 % para n − 2 grados de libertad
  const T95 = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086];
  const t95 = df => (df < 1 ? NaN : df <= 20 ? T95[df] : df <= 30 ? 2.042 + (2.086 - 2.042) * (30 - df) / 10 : 1.96 + 2.4 / df);
  function ols(xs, ys) {
    const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    let sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2; }
    if (!(sxx > 0)) return null;
    const slope = sxy / sxx, icpt = my - slope * mx, sse = Math.max(0, syy - slope * sxy);
    const s2 = n > 2 ? sse / (n - 2) : NaN, seS = Math.sqrt(s2 / sxx), seI = Math.sqrt(s2 * (1 / n + mx * mx / sxx));
    return { n, slope, icpt, r2: syy > 0 ? 1 - sse / syy : 1, seS, seI, t: t95(n - 2), mx, sxx, s2 };
  }
  const num = x => typeof x === 'number' && Number.isFinite(x) && x > 0;

  /* Magnitudes derivadas de cada fila con la geometría del tooling actual */
  function derive(rows, ly, g, rpmNow) {
    return (rows || []).map(r => {
      const o = { F: r.F, m: r.m, h: r.h, Fb: r.Fb, rpm: num(r.rpm) ? r.rpm : rpmNow, ok: false, why: '', dm: num(r.d) };
      if (!num(r.F) || !num(r.m) || !num(r.h)) { o.why = 'faltan fuerza, peso o altura'; return o; }
      const band = r.h - 2 * g.cup;
      if (band <= 0) { o.why = 'la altura no supera la de las dos copas'; return o; }
      const kD = o.dm ? r.d / g.W : 1;                           // diámetro o anchura medidos; sin dato, sección nominal de la matriz
      o.P = r.F * 1000 / g.A; o.V = (g.A * band + 2 * g.Vc) * kD * kD; o.SF = r.m / (ly.rhoTrue * o.V); o.eps = 1 - o.SF;
      if (!(o.SF > 0.3 && o.SF < 1)) { o.why = `fracción sólida ${o.SF.toFixed(3)} fuera de 0,3–1: revise peso, altura o densidad real`; return o; }
      if (num(r.Fb)) { const D = g.W * kD, wd = band / D; o.st = r.Fb / E.breakingForce(1, g, r.h, band, D); o.pitt = g.cup > 0 && (wd < E.PITT[0] || wd > E.PITT[1]); }
      o.ok = true; return o;
    });
  }

  /* Regresiones clásicas sobre las filas válidas */
  function regress(d) {
    const ok = d.filter(r => r.ok), out = { n: ok.length, groups: [], rd: null };
    const rpms = [...new Set(ok.map(r => r.rpm))].sort((a, b) => a - b);
    for (const rpm of rpms) {
      const q = ok.filter(r => r.rpm === rpm), g = { rpm, n: q.length, pts: q, heckel: null };
      if (q.length >= 3 && new Set(q.map(r => r.P.toFixed(1))).size >= 3) {
        const f = ols(q.map(r => r.P), q.map(r => Math.log(1 / (1 - r.SF))));
        if (f && f.slope > 0) g.heckel = { k: f.slope, A: f.icpt, Py: 1 / f.slope, r2: f.r2, n: f.n, lo: 1 / (f.slope + f.t * f.seS), hi: f.slope - f.t * f.seS > 0 ? 1 / (f.slope - f.t * f.seS) : Infinity };
      }
      out.groups.push(g);
    }
    const s = ok.filter(r => num(r.st));
    if (s.length >= 3 && new Set(s.map(r => r.eps.toFixed(3))).size >= 3) {
      const f = ols(s.map(r => r.eps), s.map(r => Math.log(r.st)));
      if (f && f.slope < 0) out.rd = { s0: Math.exp(f.icpt), b: -f.slope, r2: f.r2, n: f.n, bLo: -f.slope - f.t * f.seS, bHi: -f.slope + f.t * f.seS, s0Lo: Math.exp(f.icpt - f.t * f.seI), s0Hi: Math.exp(f.icpt + f.t * f.seI) };
    }
    return out;
  }

  /* Py del modelo que mejor reproduce la fracción sólida medida (mínimos cuadrados, sección áurea) */
  function calibPy(ly, bl, adv, frac, pts) {
    const sse = Py => { const law = E.mkLaw(ly, bl, Py, adv); let e = 0; for (const p of pts) { const z = E.layerState(law, bl, p.P, p.P * frac, adv), d = (p.dm ? z.SFout : z.SFout * (1 + z.ERrad) * (1 + z.ERrad)) - p.SF; e += d * d; } return e; };
    let a = Math.log(5), b = Math.log(3000); const gr = (Math.sqrt(5) - 1) / 2;
    let c = b - gr * (b - a), d = a + gr * (b - a), fc = sse(Math.exp(c)), fd = sse(Math.exp(d));
    for (let i = 0; i < 60; i++) {
      if (fc < fd) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = sse(Math.exp(c)); }
      else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = sse(Math.exp(d)); }
    }
    const Py = Math.exp((a + b) / 2), e = sse(Py), my = pts.reduce((s, p) => s + p.SF, 0) / pts.length, sst = pts.reduce((s, p) => s + (p.SF - my) ** 2, 0);
    return { Py, r2: sst > 0 ? 1 - e / sst : 1, rmse: Math.sqrt(e / pts.length) };
  }

  /* P_y y ordenada de Heckel D_A del modelo ajustadas a la vez (sección áurea anidada). Con menos de cuatro puntos, o con D_A
     tecleada en «Formulación y CMAs», solo se ajusta P_y. */
  function calibPyDA(ly, bl, adv, frac, pts, fixDA) {
    if (fixDA > 0 || pts.length < 4) return Object.assign(calibPy(ly, fixDA > 0 ? Object.assign({}, bl, { DA: fixDA }) : bl, adv, frac, pts), { DA: null });
    const sf0 = clamp(ly.rhoB / ly.rhoTrue, 0.05, 0.9), memo = new Map();
    const at = DA => { const k = DA.toFixed(5); if (!memo.has(k)) memo.set(k, calibPy(ly, Object.assign({}, bl, { DA }), adv, frac, pts)); return memo.get(k); };
    let a = sf0 + 0.005, b = 0.95; const gr = (Math.sqrt(5) - 1) / 2;
    let c = b - gr * (b - a), d = a + gr * (b - a);
    for (let i = 0; i < 36; i++) { if (at(c).rmse < at(d).rmse) { b = d; d = c; c = b - gr * (b - a); } else { a = c; c = d; d = a + gr * (b - a); } }
    const DA = (a + b) / 2;
    return Object.assign({}, at(DA), { DA });
  }

  /* Sustituciones de las propiedades de la mezcla i a partir de sus datos experimentales.
     R0: simulación de partida (aporta la velocidad de punzón y la relajación en la permanencia). */
  function fitLayer(S, R0, i) {
    const l = R0.L[i], rows = S.layers[i].xp || [];
    if (!rows.length) return null;
    const d = derive(rows, l.ly, R0.g, S.m.rpm), reg = regress(d), fit = { rows: d, reg, ov: null, py: [], srs: null, notes: [] };
    if (!reg.n) return fit;
    const ov = {}, bl = Object.assign({}, l.bl);
    if (reg.rd) { ov.s0 = bl.s0 = reg.rd.s0; ov.b = bl.b = reg.rd.b; }
    const frac = R0.main.Ppk > 0 ? R0.main.Pd / R0.main.Ppk : 1;
    const X = vp => clamp(Math.log10(Math.max(vp, 1e-3) / 0.033) / Math.log10(300 / 0.033), 0, 1.2);
    // ordenada de Heckel: se ajusta con cada velocidad y se usa la media; después se recalcula P_y con ella fija
    const omDA = (S.layers[i].ov || {}).DA, fixDA = omDA > 0 && omDA < 1 ? omDA : null;
    const gs = reg.groups.filter(g => g.n >= 3 && g.heckel);
    const das = gs.map(g => calibPyDA(l.ly, bl, R0.adv, frac, g.pts, fixDA).DA).filter(v => v > 0);
    if (das.length) { ov.DA = bl.DA = das.reduce((s, v) => s + v, 0) / das.length; fit.DA = { v: ov.DA, n: das.length }; }
    else if (gs.length && !fixDA) fit.notes.push('Se necesitan al menos cuatro niveles de fuerza a una misma velocidad para ajustar la ordenada de Heckel (DA) junto con la presión de fluencia; se conserva la DA de la mezcla.');
    for (const g of gs) {
      const c = calibPy(l.ly, bl, R0.adv, frac, g.pts), vp = R0.main.vpMean * g.rpm / S.m.rpm;
      fit.py.push({ rpm: g.rpm, vp, x: X(vp), Py: c.Py, r2: c.r2, rmse: c.rmse, n: g.n });
    }
    if (fit.py.length === 1) {
      const p = fit.py[0], k = p.Py / E.pyAt(l.bl, p.vp);
      ov.PyS = l.bl.PyS * k; ov.PyF = l.bl.PyF * k;
      fit.notes.push('Perfil a una sola velocidad: la presión de fluencia queda calibrada a esa velocidad y la sensibilidad a la velocidad (SRS) no se puede medir; se conserva la de los valores orientativos.');
    } else if (fit.py.length >= 2) {
      const f = ols(fit.py.map(p => p.x), fit.py.map(p => p.Py));
      const a = fit.py[0], z = fit.py[fit.py.length - 1], dec = Math.log10(z.vp / a.vp);
      // una sola velocidad de referencia: se calibra a la velocidad ensayada más próxima a la actual y se conserva el SRS de partida
      const local = why => { const p = fit.py.reduce((b, q) => (Math.abs(q.rpm - S.m.rpm) < Math.abs(b.rpm - S.m.rpm) ? q : b)), k = p.Py / E.pyAt(l.bl, p.vp); ov.PyS = l.bl.PyS * k; ov.PyF = l.bl.PyF * k; fit.notes.push(why + ` La presión de fluencia se calibra a ${p.rpm} rpm y se conserva la sensibilidad a la velocidad de partida.`); };
      fit.srsLocal = { meas: (z.Py - a.Py) / z.Py * 100, vp0: a.vp, vp1: z.vp, dec, slope: dec > 0 ? (z.Py - a.Py) / dec : NaN };
      if (!f || Math.abs(z.x - a.x) <= 0.02) local('Las velocidades ensayadas son demasiado próximas para medir la sensibilidad a la velocidad.');
      else if (f.slope <= 0) local('Entre las velocidades ensayadas la presión de fluencia no aumenta: no se mide sensibilidad a la velocidad.');
      else if (f.icpt <= 0) local('La extrapolación de las velocidades ensayadas a 0,033 mm/s da una presión de fluencia no positiva: el intervalo ensayado no permite obtener el SRS de referencia.');
      else {
        const PyS = f.icpt, PyF = f.icpt + f.slope;
        ov.PyS = PyS; ov.PyF = PyF;
        fit.srs = Object.assign({ ref: (PyF - PyS) / PyF * 100, PyS, PyF }, fit.srsLocal);
        fit.notes.push(`SRS de referencia (0,033 y 300 mm/s) extrapolado de un intervalo ensayado de ${dec.toFixed(2)} décadas de velocidad a las 3,96 décadas que separan las velocidades de referencia: es una extrapolación, no una medida, y es muy sensible al error experimental.`);
      }
    } else if (reg.n) fit.notes.push('Se necesitan al menos tres niveles de fuerza a una misma velocidad para calibrar la presión de fluencia.');
    if (!reg.rd) fit.notes.push('Se necesitan al menos tres filas con resistencia a la ruptura para ajustar σ0 y b.');
    const okr = d.filter(r => r.ok), om = S.layers[i].ov || {};
    if (okr.some(r => !r.dm)) fit.notes.push('Filas sin diámetro medido: el volumen del comprimido se calcula con la sección nominal de la matriz y la recuperación radial no se descuenta, lo que sesga σ0 y b. La presión de fluencia se ajusta comparando el modelo en esas mismas condiciones. Introduzca el diámetro medido para eliminar el sesgo.');
    if (okr.some(r => r.pitt)) fit.notes.push('Hay filas con altura de banda ÷ diámetro fuera de 0,06–0,30, intervalo de los ensayos con los que se obtuvo la ecuación de Pitt et al. (1988): su resistencia a la tracción es una extrapolación.');
    if (om.s0 > 0 || om.b > 0 || om.PyS > 0 || om.PyF > 0 || om.DA > 0) fit.notes.push('Hay valores de la mezcla tecleados en «Formulación y CMAs»: tienen prioridad sobre los ajustados con esta tabla.');
    fit.notes.push('Los datos deben ser de comprimidos de esta mezcla sola, fabricados con el tooling y la comprimidora descritos en los datos de entrada.');
    if (Object.keys(ov).length) fit.ov = ov;
    return fit;
  }
  E.expfit = { derive, regress, calibPy, calibPyDA, fitLayer, ols };
})(typeof window !== 'undefined' ? window : globalThis);
