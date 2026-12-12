/* Motor de cálculo del simulador de compresión. Funciones puras, sin DOM.
   Unidades: mm, s, MPa, g/cm3, N. Las ecuaciones publicadas y los índices
   heurísticos están identificados en la pestaña "Método" de la página. */
(function (root) {
  'use strict';
  const G = 9.81, PATM = 101325, MU_AIR = 1.81e-5;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sstep = (x, lo, hi) => { const t = clamp((x - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };
  const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);
  const num = (x, d) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
  /* Valores automáticos de los parámetros internos del modelo: supuestos de partida documentados
     en la pestaña «Método». Se usan mientras no se introduzca un valor experimental. */
  const AUTO = { ff: 1.5, mu: 0.08, lambda: 0.85, Pr: 3, bE: 4.5, cNu: 0.8, phiK: 0.4, tauR: 5, kv: 1, tauRec: 40 };
  /* Límites de los factores de riesgo: [favorable, desfavorable]. Cada factor vale 0 en el
     primero y 1 en el segundo. Origen de cada límite: riskinfo.js. */
  const LIM = {
    er: [1, 5], cup: [0.08, 0.2], air: [0.3, 3], res: [5, 25], vis: [10, 60], sf: [0.90, 0.97],
    coh: [2.5, 1], tm: [180, 90], fin: [50, 10], lub: [1, 0.25], moi: [2, 6],
    st: [2, 1], fi: [2, 1], carr: [15, 26], dmin: [0.3, 0.8], tau: [2, 6],
    tamp: [0.05, 0.4], der: [0.5, 3], sint: [1.5, 0.5],
    deps: [0.2, 1], wall: [2, 1], dsf: [0.03, 0.12], core: [1, 3]
  };

  function bisect(f, a, b, n = 50) {
    let fa = f(a);
    for (let i = 0; i < n; i++) {
      const m = 0.5 * (a + b), fm = f(m);
      if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m;
    }
    return 0.5 * (a + b);
  }
  function linreg(xs, ys) {
    const n = xs.length; let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; syy += ys[i] * ys[i]; }
    const d = n * sxx - sx * sx;
    const slope = d ? (n * sxy - sx * sy) / d : 0, icpt = (sy - slope * sx) / n;
    const r = (n * sxy - sx * sy) / Math.sqrt(Math.max(1e-30, (n * sxx - sx * sx) * (n * syy - sy * sy)));
    return { slope, icpt, r2: r * r };
  }

  /* ---------- Geometría de la punta del punzón ----------
     Formas: round (redonda), capsule (lados rectos y extremos semicirculares),
     oblong (rectángulo con radio de esquina), ellipse (elipse) y modcap (cápsula
     modificada: arcos laterales de radio rSide y arcos de extremo de radio rEnd).
     La copa se describe con un perfil de arco de círculo de profundidad c que
     depende solo de la distancia al borde; en redonda y cápsula coincide con el
     casquete esférico y el segmento cilíndrico exactos. */
  const TG = { key: '', val: null };
  function tipGeom(T) {
    const key = [T.shape, T.Dmaj, T.Dmin, T.cup, T.rc, T.rEnd, T.rSide].join('|');
    if (TG.key === key) return TG.val;
    const shape = ['round', 'capsule', 'oblong', 'ellipse', 'modcap'].includes(T.shape) ? T.shape : 'round';
    const W = Math.max(0.5, T.Dmin), L = shape === 'round' ? W : Math.max(T.Dmaj, W);
    const a = L / 2, b = W / 2, c = Math.max(0, T.cup);
    let A, per, Vc, warn = '';
    const q = [];                                               // contorno del primer cuadrante, de (a,0) a (0,b)
    const arc = (cx, cy, r, t0, t1, n) => { for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; q.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } };
    if (shape === 'round' || shape === 'capsule') {
      A = (L - W) * W + Math.PI * b * b;
      per = 2 * (L - W) + Math.PI * W;
      Vc = Math.PI * c * (3 * b * b + c * c) / 6;               // casquete esférico (extremos)
      if (c > 0 && L > W) {                                     // tramo recto: segmento cilíndrico
        const R = (b * b + c * c) / (2 * c);
        const seg = R * R * Math.acos((R - c) / R) - (R - c) * Math.sqrt(Math.max(0, 2 * R * c - c * c));
        Vc += (L - W) * seg;
      }
      arc(a - b, 0, b, 0, Math.PI / 2, 40); q.push([0, b]);
    } else {
      if (shape === 'ellipse') {
        for (let i = 0; i <= 90; i++) { const t = Math.PI / 2 * i / 90; q.push([a * Math.cos(t), b * Math.sin(t)]); }
      } else if (shape === 'oblong') {
        const rc = clamp(fin(T.rc, b / 2), 0, b);
        if (fin(T.rc, 0) > b) warn = 'El radio de esquina no puede superar la mitad del eje menor; se limita a ese valor.';
        q.push([a, 0]); arc(a - rc, b - rc, rc, 0, Math.PI / 2, 30); q.push([0, b]);
      } else {                                                  // cápsula modificada
        const RsMin = (a * a + b * b) / (2 * b);
        let Rs = fin(T.rSide, 0), Re = fin(T.rEnd, 0);
        if (!(Rs > RsMin * 1.0005)) { Rs = RsMin * 1.0005; warn = `El radio lateral debe superar ${RsMin.toFixed(1)} mm para que el contorno alcance el eje mayor; se usa ese límite.`; }
        const rt = (2 * Rs * b - a * a - b * b) / (2 * (Rs - a));  // radio de extremo de tangencia (óvalo de cuatro arcos)
        if (!(Re >= rt)) { Re = rt; warn = `Con ese radio lateral el radio de extremo no puede bajar de ${rt.toFixed(2)} mm (contorno tangente); se usa ese valor.`; }
        const xe = a - Re, ys = b - Rs;
        const out = f => { const x = xe + Re * Math.cos(f), y = Re * Math.sin(f); return x * x + (y - ys) * (y - ys) - Rs * Rs; };
        // el punto del arco de extremo más alejado del centro del arco lateral está en fT; el cruce, si existe, queda en (0, fT)
        const fT = Math.atan2(-ys, xe);
        const f1 = out(fT) > 1e-9 ? bisect(out, 0, fT) : fT;
        arc(xe, 0, Re, 0, f1, 40);
        const xi = xe + Re * Math.cos(f1), yi = Re * Math.sin(f1);
        arc(0, ys, Rs, Math.atan2(yi - ys, xi), Math.PI / 2, 60);
      }
      for (let i = q.length - 1; i > 0; i--) if (Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) < 1e-7) q.splice(i, 1);   // sin vértices duplicados
      let aq = 0, pq = 0;
      for (let i = 0; i < q.length - 1; i++) { aq += q[i][0] * q[i + 1][1] - q[i + 1][0] * q[i][1]; pq += Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); }
      A = 2 * aq; per = 4 * pq;
      Vc = 0;
      if (c > 0) {                                              // integración numérica del perfil de copa
        const Rc = (b * b + c * c) / (2 * c), nx = 80, ny = 40, dx = a / nx, dy = b / ny;
        for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
          const x = (ix + 0.5) * dx, y = (iy + 0.5) * dy;
          let d2 = Infinity, inside = true;
          for (let i = 0; i < q.length - 1; i++) {
            const ex = q[i + 1][0] - q[i][0], ey = q[i + 1][1] - q[i][1], px = x - q[i][0], py = y - q[i][1];
            if (ex * py - ey * px < 0) { inside = false; break; }
            const t = clamp((px * ex + py * ey) / (ex * ex + ey * ey || 1), 0, 1), ux = px - t * ex, uy = py - t * ey;
            d2 = Math.min(d2, ux * ux + uy * uy);
          }
          if (!inside) continue;
          const tt = Math.max(0, b - Math.sqrt(d2));
          Vc += (Math.sqrt(Math.max(0, Rc * Rc - tt * tt)) - (Rc - c)) * dx * dy;
        }
        Vc *= 4;
      }
    }
    const val = { W, L, A, per, Vc, Dh: 4 * A / per, cup: c, round: shape === 'round', shape, q, warn };
    TG.key = key; TG.val = val;
    return val;
  }

  /* ---------- Reglas de mezcla (ponderación por fracción en volumen) ---------- */
  function blend(layer) {
    const cs = (layer.comps || []).filter(c => c.w > 0 && c.rho > 0);
    const sw = cs.reduce((s, c) => s + c.w, 0) || 1;
    const sv = cs.reduce((s, c) => s + c.w / c.rho, 0) || 1;
    let kS = 0, kF = 0, lnS0 = 0, b = 0, Ev = 0, Er = 0, nu = 0, lub = 0, TmMin = Infinity, TmName = '', TmFrac = 0;
    // ordenada de Heckel (D_A) y pendiente de Poisson por componente: solo los componentes con dato publicado la aportan
    let daS = 0, daW = 0, nuK = 0, nuU = 0;
    for (const c of cs) {
      const phi = (c.w / c.rho) / sv;
      kS += phi / c.PyS; kF += phi / c.PyF;
      lnS0 += phi * Math.log(Math.max(1e-3, c.s0)); b += phi * c.b;
      Ev += phi * c.E0; Er += phi / c.E0; nu += phi * c.nu;
      if (c.DA > 0 && c.DA < 1) { daS += phi * c.DA; daW += phi; }
      if (typeof c.cNu === 'number' && Number.isFinite(c.cNu) && c.cNu >= 0) nuK += phi * c.nu * c.cNu; else nuU += phi * c.nu;
      if (c.lub) lub += c.w / sw * 100;
      if (!c.lub && c.w / sw >= 0.05 && c.Tm < TmMin) { TmMin = c.Tm; TmName = c.name; TmFrac = c.w / sw; }
    }
    // valores automáticos (reglas de mezcla) y, si existen, valores experimentales de la mezcla que los sustituyen
    /* D_A automática: media ponderada por fracción en volumen de las D_A de los componentes; los que no tienen dato aportan
       la densidad relativa compactada de la mezcla (convención del simulador: no se ha localizado una regla de mezcla publicada) */
    const rtM = layer.rhoTrue > 0 ? layer.rhoTrue : sw / sv, dTap = layer.rhoTap > 0 && rtM > 0 ? layer.rhoTap / rtM : null;
    const DA = dTap != null ? daS + (1 - daW) * dTap : (daW > 0 ? daS / daW : null);
    const auto = { PyS: 1 / kS, PyF: 1 / kF, s0: Math.exp(lnS0), b, E0: 0.5 * (Ev + 1 / Er), nu0: clamp(nu, 0.05, 0.48), DA };
    const ov = layer.ov || {}, eff = {};
    for (const k in auto) eff[k] = ov[k] > 0 && (k !== 'DA' || ov[k] < 1) ? ov[k] : auto[k];
    // con un solo Py experimental, el otro se escala para conservar el SRS automático
    const scaled = {};
    if (ov.PyS > 0 && !(ov.PyF > 0)) { eff.PyF = ov.PyS * auto.PyF / auto.PyS; scaled.PyF = true; }
    if (ov.PyF > 0 && !(ov.PyS > 0)) { eff.PyS = ov.PyF * auto.PyS / auto.PyF; scaled.PyS = true; }
    eff.nu0 = clamp(eff.nu0, 0.05, 0.48);
    if (eff.PyF < eff.PyS) eff.PyF = eff.PyS;
    return {
      n: cs.length, sumW: sw, rhoMix: sw / sv, PyS: eff.PyS, PyF: eff.PyF,
      SRS: (eff.PyF - eff.PyS) / eff.PyF * 100,
      s0: eff.s0, b: eff.b, E0: eff.E0, nu0: eff.nu0, DA: eff.DA, daFrac: daW, auto, scaled,
      // presión de reordenamiento propia de la mezcla: 1/b de Kawakita medido (Klevan, 2011); sin dato, la común
      Pr: ov.invb > 0 ? ov.invb : null,
      // ν(ε) = Σ φi·νi·(1 − ci·ε): parte con pendiente propia (nuK) y parte que usa la pendiente común (nuU)
      nuK, nuU, nuAuto: nu,
      lub, TmMin: Number.isFinite(TmMin) ? TmMin : 999, TmName, TmFrac
    };
  }
  // Py a la velocidad de punzón vp (mm/s): interpolación logarítmica entre las
  // dos velocidades de referencia de Roberts y Rowe (0,033 y 300 mm/s).
  function pyAt(bl, vp) {
    const x = clamp(Math.log10(Math.max(vp, 1e-3) / 0.033) / Math.log10(300 / 0.033), 0, 1.2);
    return bl.PyS + (bl.PyF - bl.PyS) * x;
  }

  /* ---------- Ley de compresibilidad de una capa ---------- */
  /* Ordenada de Heckel: D_A de la mezcla (biblioteca, experimental o calibrada con el perfil de compactación). Sin D_A se
     usa la densidad compactada, que la subestima (Schönfeld et al., 2022: MCC 0,42–0,44; lactosa atomizada 0,58–0,62). */
  function mkLaw(ly, bl, Py, adv) {
    const rt = ly.rhoTrue;
    const sf0 = clamp(ly.rhoB / rt, 0.05, 0.9);
    const sfT = clamp(ly.rhoTap / rt, sf0 + 1e-4, 0.95);
    const sfA = bl.DA > 0 ? clamp(bl.DA, sf0 + 1e-3, 0.97) : sfT;
    const e0 = 1 - sf0, B = Math.log(e0 / (1 - sfA)), Pr = Math.max(0.2, bl.Pr > 0 ? bl.Pr : adv.Pr);
    const sf = P => 1 - e0 * Math.exp(-P / Py - B * (1 - Math.exp(-P / Pr)));
    const nuA = bl.nuAuto > 0 ? bl.nuAuto : bl.nu0;
    const cNu = bl.nuK != null && nuA > 0 ? (bl.nuK + bl.nuU * adv.cNu) / nuA : adv.cNu;
    return {
      Py, sf0, sfT, sfA, e0, B, Pr, sf, cNu,
      A: Math.log(1 / (1 - sfA)),
      P: s => (s <= sf0 ? 0 : bisect(P => sf(P) - s, 0, 4000)),
      E: eps => bl.E0 * Math.exp(-adv.bE * eps),                 // Spriggs, GPa
      nu: eps => clamp(bl.nu0 * (1 - cNu * eps), 0.05, 0.48),
      M(eps) { const E = this.E(eps) * 1000, n = this.nu(eps); return E * (1 - n) / ((1 + n) * (1 - 2 * n)); }
    };
  }

  /* Ciclo axial-radial de Long (1960): carga elástica, fluencia, descarga elástica */
  function longCycle(Pmax, nu, Y) {
    const k = nu / (1 - nu);
    const Py1 = Y / (1 - k);
    const srMax = Pmax <= Py1 ? k * Pmax : Pmax - Y;
    let sres = srMax - k * Pmax, Prev = 0;
    if (sres > Y) {                                             // fluencia inversa en descarga
      Prev = (srMax - k * Pmax - Y) / (1 - k); sres = Y;
    }
    sres = Math.max(0, sres);
    const path = [[0, 0]];
    if (Pmax > Py1) path.push([Py1, k * Py1]);
    path.push([Pmax, srMax]);
    if (Prev > 0) path.push([Prev, Prev + Y]);
    path.push([0, sres]);
    return { srMax, sres, path, Prev, K: Pmax > 0 ? srMax / Pmax : k };
  }
  /* Recuperación axial en matriz al descargar de Pd a P (0 ≤ P ≤ Pd) con el ciclo de Long.
     Con deformación radial nula la deformación axial es la volumétrica, ε = (1 − 2ν)(σa + 2σr)/E:
     tramo elástico de pendiente M (módulo confinado) y, con fluencia inversa (P < Prev), tramo de pendiente E/[3(1 − 2ν)].
     E y M en MPa. */
  function unloadStrain(lc, Pd, P, E, nu, M) {
    return P >= lc.Prev ? (Pd - P) / M : (Pd - lc.Prev) / M + 3 * (1 - 2 * nu) * (lc.Prev - P) / E;
  }

  /* Estado de una capa o zona a la presión pico Ppk y presión al final del dwell Pd */
  function layerState(law, bl, Ppk, Pd, adv) {
    const SF = law.sf(Ppk), eps = 1 - SF;
    const E = law.E(eps), nu = law.nu(eps), M = law.M(eps);
    const lc = longCycle(Pd, nu, law.Py / 3);
    const ERin = unloadStrain(lc, Pd, 0, E * 1000, nu, M);
    const ERax = Math.max(0, ERin * (1 + adv.kv * bl.SRS / 100) - 2 * nu * lc.sres / (E * 1000));
    const ERrad = (1 - nu) * lc.sres / (E * 1000);
    const SFout = SF / ((1 + ERax) * (1 + ERrad) * (1 + ERrad));
    const st = bl.s0 * Math.exp(-bl.b * (1 - SFout));
    return { P: Ppk, Pd, SF, eps, E, nu, M, srMax: lc.srMax, sres: lc.sres, K: lc.K, long: lc, ERin, ERax, ERrad, SFout, epsOut: 1 - SFout, st };
  }

  /* ---------- Columnas en paralelo, segmentos en serie ---------- */
  function colHeight(col, P) {
    let h = 0;
    for (const s of col.segs) h += s.hs / s.law.sf(P);
    if (col.core) h += col.core.h * (1 - Math.min(P, 0.5 * col.core.M) / col.core.M);
    return h;
  }
  function colP(col, h) { return h >= colHeight(col, 0) ? 0 : bisect(P => h - colHeight(col, P), 0, 3000, 44); }
  function stackF(cols, h) { let F = 0; for (const c of cols) F += colP(c, h) * c.A; return F; }
  function stackH0(cols) { return Math.max(...cols.map(c => colHeight(c, 0))); }
  function stackH(cols, F) {
    const h0 = stackH0(cols), hm = Math.max(...cols.map(c => colHeight(c, 3000)));
    if (F <= 0) return h0;
    return bisect(h => F - stackF(cols, h), h0, hm, 44);
  }

  /* ---------- Cinemática bajo rodillo (Rippie y Danielson) ---------- */
  function zRoll(R, rh, th, s) {
    if (s <= 0) return 0;
    const c = R + rh, sl = c * Math.sin(th);
    if (s <= sl) return c - Math.sqrt(c * c - s * s);
    return c - Math.sqrt(c * c - sl * sl) + (s - sl) * Math.tan(th);
  }
  // arco sobre la circunferencia primitiva (radio Rt) y distancia horizontal al plano del eje del rodillo: x = Rt·sen(arco/Rt)
  const arcOf = (Rt, x) => (Rt > 0 ? Rt * Math.asin(clamp(x / Rt, -1, 1)) : x);
  const horOf = (Rt, a) => (Rt > 0 ? Rt * Math.sin(clamp(a / Rt, -Math.PI / 2, Math.PI / 2)) : a);
  /* Estación de compresión con los ejes de los rodillos superior e inferior desfasados.
     off: longitud de arco (a centros de matriz) entre los planos verticales de los dos ejes; positiva si el rodillo
     inferior está más adelante en el sentido de giro (el punzón superior alcanza antes su punto más bajo).
     Origen de arcos: punto medio entre los dos planos. Cada punzón sigue a su rodillo (Rippie y Danielson, 1981).
     pA–pB: arco en el que los dos planos de cabeza están a la vez bajo su rodillo (permanencia común);
     si el desfase supera el plano de la cabeza no existe y la separación mínima (zm > 0) se da en un punto. */
  function rollGeo(Ru, Rl, Rt, tool, off) {
    const rh = Math.max(1, tool.headR), Lf = tool.flatD;
    // la cúpula de radio rh es tangente al plano y termina en el diámetro exterior de la cabeza
    const th = Math.asin(clamp((tool.headD - Lf) / (2 * rh), 0.05, 0.98));
    const d = fin(off, 0), aU = -d / 2, aL = d / 2;
    const sOf = (x, c) => Math.max(0, Math.abs(horOf(Rt, x - c)) - Lf / 2);
    const zU = x => zRoll(Ru, rh, th, sOf(x, aU)), zL = x => zRoll(Rl, rh, th, sOf(x, aL));
    const zs = x => zU(x) + zL(x);
    const aFh = arcOf(Rt, Lf / 2);
    let pA = Math.max(aU, aL) - aFh, pB = Math.min(aU, aL) + aFh, zm = 0;
    if (pA > pB) {                                              // sin permanencia común: mínimo de la separación (función convexa)
      let p = pB, q = pA;
      for (let i = 0; i < 70; i++) { const m1 = p + (q - p) / 3, m2 = q - (q - p) / 3; if (zs(m1) < zs(m2)) q = m2; else p = m1; }
      pA = pB = (p + q) / 2; zm = zs(pA);
    }
    const sMax = (Math.min(Ru, Rl) + rh) * Math.sin(th) + 0.5 * Math.max(0, tool.headD - Lf);
    return { rh, Lf, th, off: d, aU, aL, zU, zL, zs, aFh, pA, pB, zm, sMax, dwellArc: pB - pA };
  }
  function kin(o) {
    // o: {geo, Rt, v (mm/s), hmin (eq), h0 (eq), pressAt(h)->MPa, Ppk, fr, zDet, unload(x)->MPa, phi, tauR (s), cupEq, A}
    const { v, Rt } = o, q = o.geo, zs = q.zs, zm = q.zm, Lf = q.Lf;
    const need = Math.max(0, o.h0 - o.hmin);
    const xFar = Math.min(q.aU, q.aL) - arcOf(Rt, Lf / 2 + q.sMax);
    let xC, camContact = false;
    if (zs(xFar) - zm < need) { xC = xFar; camContact = true; } else xC = need > 0 ? bisect(x => zs(x) - zm - need, xFar, q.pA) : q.pA;
    const dwell = (q.pB - q.pA) / v, cons = (q.pA - xC) / v;
    /* Entrada del punzón superior en la matriz. Bajo su rodillo la punta queda a la penetración penU por debajo del plato;
       en el primer contacto con el polvo está zU(xC) más arriba. inDie > 0: la punta ya está dentro de la matriz cuando toca
       el polvo; inDie < 0: el punzón inferior ha subido el lecho por encima del plato antes de que entre el superior.
       tIn: tiempo entre el paso de la punta por el plano del plato y el primer contacto. */
    let inDie = null, tIn = null;
    if (o.penU != null && need > 0 && !camContact) {
      inDie = o.penU - q.zU(xC);
      if (o.penU > 0) { const xE = q.zU(xFar) > o.penU ? bisect(x => q.zU(x) - o.penU, xFar, q.aU) : xFar; tIn = (xC - xE) / v; }
    }
    const Ppk = o.Ppk != null ? o.Ppk : o.pressAt(o.hmin);
    const Pd = Ppk * o.fr;
    const zDet = Math.max(0, o.zDet), ERin = o.hmin > 0 ? zDet / o.hmin : 0;
    const xOut = Math.max(q.aU, q.aL) + arcOf(Rt, Lf / 2 + q.sMax * 3);
    const xD = zDet > 0 ? (zs(xOut) - zm > zDet ? bisect(x => zDet - (zs(x) - zm), q.pB, xOut) : xOut) : q.pB;
    const decomp = (xD - q.pB) / v;
    const xa = xC - 0.08 * Math.abs(xC) - 1, xb = q.pB + Math.max((q.pA - xC) * 0.6, (xD - q.pB) * 2.2) + 1;
    const n = 260, t = [], band = [], P = [], F = [], vp = [], tab = [], zu = [], zl = [], xs = [];
    const grid = [xC, q.pA, q.pB, xD];                          // primer contacto, inicio y fin de la permanencia, despegue
    for (let i = 0; i <= n; i++) grid.push(xa + (xb - xa) * i / n);
    grid.sort((p, r) => p - r);
    for (const x of grid) {
      const h = o.hmin + zs(x) - zm;
      let p;
      if (x < q.pA) p = h >= o.h0 ? 0 : Math.min(Ppk, o.pressAt(h));
      else if (x <= q.pB) p = Ppk * (1 - o.phi * (1 - Math.exp(-((x - q.pA) / v) / Math.max(1e-5, o.tauR))));
      else p = h - o.hmin >= zDet ? 0 : Math.max(0, o.unload(h - o.hmin));
      const dx = 0.01, dz = Math.abs(zs(x + dx) - zs(x)) / dx * v;   // velocidad relativa entre punzones, mm/s
      xs.push(x); t.push(x / v * 1000); band.push(h - o.cupEq); P.push(p); F.push(p * o.A / 1000);
      vp.push(x < q.pA ? -dz : (x > q.pB ? dz : 0));
      zu.push(q.zU(x)); zl.push(q.zL(x));
      // espesor del comprimido: sigue al punzón hasta el despegue; después recuperación diferida
      let ht = h;
      if (x > xD) {
        const dt = (x - xD) / v;
        ht = o.hmin + zDet + o.viscoGain * zDet * (1 - Math.exp(-dt / Math.max(1e-5, o.tauRec)));
      }
      tab.push(ht - o.cupEq);
    }
    // trabajo de cada punzón sobre su propio recorrido, ∫ F dz (N·mm = mJ): carga (xC–pA) y descarga (pB–xD)
    let WcU = 0, WcL = 0, WeU = 0, WeL = 0;
    for (let i = 1; i < xs.length; i++) {
      const fm = 0.5 * (P[i] + P[i - 1]) * o.A;
      if (xs[i] <= q.pA + 1e-12 && xs[i - 1] >= xC - 1e-12) { WcU += fm * (zu[i - 1] - zu[i]); WcL += fm * (zl[i - 1] - zl[i]); }
      else if (xs[i - 1] >= q.pB - 1e-12 && xs[i] <= xD + 1e-12) { WeU += fm * (zu[i] - zu[i - 1]); WeL += fm * (zl[i] - zl[i - 1]); }
    }
    // recorrido bajo carga de cada punzón y plano neutro (fracción de la altura medida desde el punzón superior)
    const dU = Math.max(0, q.zU(xC) - q.zU(q.pA)), dL = Math.max(0, q.zL(xC) - q.zL(q.pA));
    const zeta = dU + dL > 1e-12 ? dU / (dU + dL) : 0.5;
    // velocidad máxima de aproximación: en el primer contacto, donde la pendiente del perfil rodillo–cabeza es mayor
    const vpMax = cons > 0 ? Math.abs(zs(xC) - zs(xC + 1e-4)) / 1e-4 * v : 0;
    return {
      t, band, P, F, vp, tab, zu, zl, xC, xA: q.pA, xB: q.pB, xD, off: q.off, zm, plateau: q.pB > q.pA,
      sC: q.pA - xC, sD: xD - q.pB, aF: q.aFh, camContact, dwell, cons, decomp, contact: cons + dwell + decomp,
      tC: xC / v * 1000, tD0: q.pA / v * 1000, tD1: q.pB / v * 1000, tDet: xD / v * 1000,
      vpMean: cons > 0 ? need / cons : 0, vpMax, Ppk, Pd, ERin, zDet, hDet: o.hmin + zDet - o.cupEq,
      dU, dL, zeta, WcU, WcL, WeU, WeL, inDie, tIn
    };
  }

  /* ---------- Flujo: ajuste de Beverloo a los embudos de acero ---------- */
  function flowFit(ly) {
    const pts = [[25, ly.flow25], [15, ly.flow15], [10, ly.flow10]].filter(p => p[1] > 0);
    const rb = ly.rhoB * 1000;
    let C, Dmin, r2 = null, fitted = false;
    if (pts.length >= 2) {
      const f = linreg(pts.map(p => p[0] / 1000), pts.map(p => Math.pow(p[1] / 1000, 0.4)));
      if (f.slope > 0) { C = Math.pow(f.slope, 2.5) / (rb * Math.sqrt(G)); Dmin = Math.max(0, -f.icpt / f.slope * 1000); r2 = f.r2; fitted = true; }
    }
    if (!fitted) { C = 0.58; Dmin = 1.5 * ly.d50 / 1000; }
    const noFlow = [[25, ly.flow25], [15, ly.flow15], [10, ly.flow10]].filter(p => !(p[1] > 0)).map(p => p[0]);
    if (noFlow.length) Dmin = Math.max(Dmin, Math.max(...noFlow));
    const W = D => (D > Dmin ? C * rb * Math.sqrt(G) * Math.pow((D - Dmin) / 1000, 2.5) * 1000 : 0); // g/s
    const carr = (ly.rhoTap - ly.rhoB) / ly.rhoTap * 100, hausner = ly.rhoTap / ly.rhoB;
    const cls = carr <= 10 ? 'Excelente' : carr <= 15 ? 'Bueno' : carr <= 20 ? 'Aceptable' : carr <= 25 ? 'Pasable' : carr <= 31 ? 'Pobre' : carr <= 37 ? 'Muy pobre' : 'Extremadamente pobre';
    const lnSg = Math.log(Math.max(1.0001, ly.d90 / Math.max(1e-6, ly.d10))) / 2.563;
    const d32 = ly.d50 * Math.exp(-0.5 * lnSg * lnSg);
    return { C, Dmin, r2, fitted, W, carr, hausner, cls, span: (ly.d90 - ly.d10) / ly.d50, sg: Math.exp(lnSg), d32 };
  }

  /* ---------- Ajustes de modelos sobre el perfil simulado ---------- */
  function fits(law, bl, sweep) {
    const Ps = sweep.map(p => p.P), sfs = sweep.map(p => p.SF);
    const hk = sweep.filter(p => p.P >= 6 * law.Pr);
    const fh = linreg(hk.map(p => p.P), hk.map(p => Math.log(1 / (1 - p.SF))));
    const kw = sweep.filter(p => p.P >= 5);
    const fk = linreg(kw.map(p => p.P), kw.map(p => p.P / (1 - law.sf0 / p.SF)));
    // Shapiro: ln(eps) = ln(eps0) - kP - f sqrt(P), mínimos cuadrados en 2 parámetros
    let a11 = 0, a12 = 0, a22 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < Ps.length; i++) {
      const y = Math.log(law.e0) - Math.log(1 - sfs[i]), x1 = Ps[i], x2 = Math.sqrt(Ps[i]);
      a11 += x1 * x1; a12 += x1 * x2; a22 += x2 * x2; b1 += x1 * y; b2 += x2 * y;
    }
    const det = a11 * a22 - a12 * a12;
    const kS = (b1 * a22 - b2 * a12) / det, fS = (a11 * b2 - a12 * b1) / det;
    // Leuenberger: st = stmax (1 - exp(-gamma P SF)), stmax = s0
    let best = { g: 0, e: Infinity };
    for (let g = 1e-4; g < 0.05; g *= 1.06) {
      let e = 0; for (const p of sweep) { const m = bl.s0 * (1 - Math.exp(-g * p.P * (p.SFo || p.SF))); e += (m - p.st) * (m - p.st); }
      if (e < best.e) best = { g, e };
    }
    const DA = 1 - Math.exp(-fh.icpt);
    return {
      heckel: { k: fh.slope, Py: 1 / fh.slope, A: fh.icpt, DA, D0: law.sf0, DB: DA - law.sf0, r2: fh.r2 },
      kawakita: { a: 1 / fk.slope, b: fk.slope / fk.icpt, invb: fk.icpt / fk.slope, r2: fk.r2 },
      shapiro: { k: kS, f: fS, e0: law.e0 },
      leuenberger: { gamma: best.g, stmax: bl.s0 }
    };
  }

  /* Fuerza de rotura diametral a partir de la resistencia a la tracción.
     Caras planas: Fell y Newton (1970). Caras convexas: Pitt et al. (1988), ecuación empírica obtenida con discos de
     0,06 ≤ W/D ≤ 0,30 y D/R de 0 a 1,43; por debajo de ese intervalo se evalúa en su límite inferior (el paréntesis
     se anula y cambia de signo fuera de él).
     Formas alargadas: factor 3/2 de Pitt y Heasley (2013); en caras planas se aplica el mismo factor por coherencia. */
  const PITT = [0.06, 0.3], PITT_DR = 1.43;
  function breakingForce(st, g, t, W, D) {
    const el = g.round ? 1 : 1.5;
    if (g.cup <= 0) return el * st * Math.PI * D * t / 2;
    const We = Math.max(W, PITT[0] * D), te = t + (We - W);
    const k = 2.84 * te / D - 0.126 * te / We + 3.15 * We / D + 0.01;
    return el * st * Math.PI * D * D * k / 10;
  }

  const LEVELS = [[25, 'Bajo', 'good'], [50, 'Moderado', 'warning'], [75, 'Alto', 'serious'], [101, 'Crítico', 'critical']];
  function risk(name, facs, note) {
    const sw = facs.reduce((s, f) => s + f.w, 0) || 1;
    const sum = 100 * facs.reduce((s, f) => s + f.w * f.v, 0) / sw;
    const mx = Math.max(...facs.map(f => f.v));
    const floor = 100 * mx * 0.45;                              // un único factor dominante no queda diluido
    const sc = Math.max(sum, floor);
    facs.forEach(f => { f.share = f.w / sw; f.pts = 100 * f.w * f.v / sw; });
    const lv = LEVELS.find(l => sc < l[0]);
    return { name, score: sc, sum, floor, level: lv[1], cls: lv[2], facs, note };
  }
  const friClass = st => (st >= 1.7 ? 'baja' : st >= 1 ? 'intermedia' : 'alta');

  /* ====================== Cálculo principal ====================== */
  function run(S, kS, xo) {
    const T = S.t, M = S.m, mode = S.mode, X = S.x || {};
    // cada compresión se define por su fuerza o por la profundidad del punzón inferior
    const ctl = S.ctl || {}, legacy = S.control === 'position' ? 'pos' : 'force';
    const fPre = (ctl.pre || legacy) !== 'pos', fMain = (ctl.main || legacy) !== 'pos';
    // parámetros internos: valor experimental si existe; si no, valor automático
    const adv = {}; for (const k of ['Pr', 'bE', 'cNu', 'phiK', 'tauR', 'kv', 'tauRec']) adv[k] = num(S.a && S.a[k], AUTO[k]);
    const ff = Math.max(0, num(M.ff, AUTO.ff)), mu0 = Math.max(0, num(M.mu, AUTO.mu));
    const warns = [];
    const g = tipGeom(T);
    const v = 2 * Math.PI * M.R * Math.max(0.01, M.rpm) / 60;   // mm/s
    const N = Math.max(1, Math.round(M.N > 0 ? M.N : 2 * Math.PI * M.R / Math.max(1, M.pitch || 1)));
    const pitch = 2 * Math.PI * M.R / N;
    if (g.warn) warns.push(g.warn);
    if (g.L > pitch - 2) warns.push(`El eje mayor de la punta (${g.L.toFixed(1)} mm) no cabe en el paso entre matrices (${pitch.toFixed(2)} mm).`);
    const nL = { mono: 1, bi: 2, tri: 3, tit: 1 }[mode];
    const tFill = M.feederLen / v;
    const cupEq = 2 * g.Vc / g.A;
    const core = mode === 'tit' ? Object.assign({}, S.c) : null;
    if (core) {
      core.lambda = num(core.lambda, AUTO.lambda);
      core.A = Math.PI * core.D * core.D / 4;
      core.M = core.E * 1000 * (1 - core.nu) / ((1 + core.nu) * (1 - 2 * core.nu));
      core.SF = core.mass / 1000 / (core.rhoTrue * core.A * core.h / 1000);
      if (core.D >= g.W - 0.4) warns.push('El núcleo no cabe en la matriz: su diámetro debe ser menor que el eje menor de la punta.');
      if (core.fill2 <= core.h) warns.push('La profundidad de llenado tras posicionar el núcleo debe superar el espesor del núcleo para cubrirlo.');
    }

    const L = [];
    for (let i = 0; i < nL; i++) {
      const ly0 = S.layers[i], bl = blend(ly0);
      // propiedades ajustadas con el perfil de compactación experimental (expfit.js); un valor tecleado en la formulación tiene prioridad
      const xf = xo && xo[i], om = ly0.ov || {};
      if (xf) {
        if (xf.s0 > 0 && !(om.s0 > 0)) bl.s0 = xf.s0;
        if (xf.b > 0 && !(om.b > 0)) bl.b = xf.b;
        if (xf.PyS > 0 && !(om.PyS > 0 || om.PyF > 0)) { bl.PyS = xf.PyS; bl.PyF = Math.max(xf.PyS, xf.PyF); }
        if (xf.DA > 0 && !(om.DA > 0)) bl.DA = xf.DA;
        bl.SRS = (bl.PyF - bl.PyS) / bl.PyF * 100; bl.xf = xf;
      }
      bl.s0 *= kS;                                              // calibración con la resistencia a la ruptura experimental
      // densidad real: automática (composición) salvo valor experimental introducido
      const ly = Object.assign({}, ly0, { rhoTrue: ly0.rhoTrue > 0 ? ly0.rhoTrue : +bl.rhoMix.toFixed(4) });
      const fl = flowFit(ly);
      if (!(ly.rhoB < ly.rhoTap && ly.rhoTap < ly.rhoTrue)) warns.push(`Capa ${i + 1}: las densidades deben cumplir aparente < compactada < real.`);
      if (Math.abs(bl.sumW - 100) > 0.5) warns.push(`Capa ${i + 1}: la composición suma ${bl.sumW.toFixed(1)} % (se normaliza a 100 %).`);
      if (Math.abs(bl.rhoMix - ly.rhoTrue) / ly.rhoTrue > 0.06) warns.push(`Capa ${i + 1}: la densidad real experimental (${ly.rhoTrue}) difiere más de un 6 % de la calculada con los componentes (${bl.rhoMix.toFixed(3)} g/cm³).`);
      const depthRef = (mode === 'mono') ? Math.max(M.fillCam, ly.fillDepth) : ly.fillDepth;
      const Wdie = fl.W(g.Dh);
      const mGrav = Wdie * tFill, mNeed = ly.rhoB * (g.A * depthRef + (i === 0 ? g.Vc : 0)) / 1000;
      const FI = mNeed > 0 ? ff * mGrav / mNeed : 9;
      const eta = clamp(FI, 0, 1);
      // peso: dosificación volumétrica (densidad aparente × volumen dosificado). El índice de llenado no lo modifica:
      // alimenta el riesgo de variación de peso y el aviso de llenado incompleto.
      if (FI < 1) warns.push(`${nL > 1 ? `Capa ${i + 1}: í` : 'Í'}ndice de llenado ${FI.toFixed(2)} (< 1): el caudal estimado no llena la matriz en el tiempo bajo el alimentador. El peso real puede quedar por debajo del volumétrico mostrado y ser más variable: reduzca la velocidad, alargue el alimentador o mejore el flujo.`);
      let mass = ly.rhoB * (g.A * ly.fillDepth + (i === 0 ? g.Vc : 0)) / 1000;
      let massTop = 0;
      if (core) { massTop = ly.rhoB * Math.max(0, g.A * core.fill2 - core.A * core.h) / 1000; }
      if (mode === 'mono' && ly.fillDepth > M.fillCam) warns.push('La profundidad de llenado tras la dosificación supera la de la leva de llenado: la matriz no puede sobrellenarse.');
      L.push({ i, ly, bl, fl, Wdie, FI, eta, mass, massTop, depthRef, mNeed });
    }

    // peso: previsto con el llenado; con peso medio experimental, todas las capas se escalan a ese valor
    const coreG = core ? core.mass / 1000 : 0;
    const outerPred = L.reduce((s, l) => s + l.mass + l.massTop, 0);
    const massPred = (outerPred + coreG) * 1000;                // mg
    let kM = 1;
    if (X.mass > 0) {
      if (X.mass / 1000 > coreG && outerPred > 0) kM = (X.mass / 1000 - coreG) / outerPred;
      else warns.push('El peso medio experimental no supera el peso del núcleo: se ignora.');
      if (Math.abs(kM - 1) > 0.1) warns.push(`El peso medio experimental difiere un ${((kM - 1) * 100).toFixed(0)} % del calculado con la profundidad de llenado y la densidad aparente: revise esos datos.`);
    }
    for (const l of L) { l.massFill = l.mass; l.mass *= kM; l.massTop *= kM; }
    const srsMean = L.reduce((s, l) => s + l.bl.SRS * l.mass, 0) / (L.reduce((s, l) => s + l.mass, 0) || 1);

    function buildCols(laws, upto) {
      if (!core) {
        const segs = [];
        for (let i = 0; i <= upto; i++) segs.push({ i, law: laws[i], hs: L[i].mass * 1000 / (L[i].ly.rhoTrue * g.A) });
        return [{ id: 'col', A: g.A, segs }];
      }
      const l = L[0], r = l.ly.rhoB / l.ly.rhoTrue * kM;
      const hb = l.ly.fillDepth + g.Vc / g.A;
      if (upto < 1) return [{ id: 'col', A: g.A, segs: [{ i: 0, law: laws[0], hs: r * hb }] }];
      // columnas cinemáticas (sin flujo lateral) y estado equalizado (presión uniforme);
      // lambda interpola entre ambos límites
      const Aa = Math.max(1e-6, g.A - core.A);
      const hsA0 = r * (hb + core.fill2), hsC0 = r * Math.max(0.05, hb + core.fill2 - core.h);
      const Vs = hsA0 * Aa + hsC0 * core.A, lam = clamp(core.lambda, 0, 1);
      const mk = sfe => {
        const hf = (Vs / sfe + core.A * core.h) / g.A;
        return [
          { id: 'ann', A: Aa, segs: [{ i: 0, law: laws[0], hs: (1 - lam) * hsA0 + lam * sfe * hf }] },
          { id: 'cap', A: core.A, segs: [{ i: 0, law: laws[0], hs: Math.max(0.02, (1 - lam) * hsC0 + lam * sfe * (hf - core.h)) }], core: { h: core.h, M: core.M } }
        ];
      };
      if (fMain) return mk(laws[0].sf(M.mainF * 1000 / g.A));
      // profundidad como dato: se busca la fuerza cuya pila en equilibrio tiene esa altura,
      // de modo que fuerza y profundidad sean el mismo punto de trabajo en los dos sentidos
      const hT = Math.max(core.h + 0.1, M.mainDepthL - M.mainPenU + cupEq);
      let c = mk(Math.min(0.999, Vs / (g.A * hT - core.A * core.h)));
      for (let k = 0; k < 30; k++) {
        const F = stackF(c, hT), n = mk(laws[0].sf(F / g.A));
        const dF = Math.abs(stackF(n, hT) - F);
        c = n;
        if (dF < 0.5) break;
      }
      return c;
    }

    function runEvent(laws, cols, Fkn, bandPos, Ru, Rl, prev, byForce, off, penU) {
      const geo = rollGeo(Ru, Rl, M.R, T, off);
      let h0 = stackH0(cols);
      const virgin = h => stackF(cols, h) / g.A;
      // altura del sólido casi sin poros (fracción sólida 0,999): límite físico del cierre
      const hSol = Math.max(...cols.map(c => c.segs.reduce((a, q) => a + q.hs, 0) + (c.core ? c.core.h : 0))) / 0.999;
      // lecho precomprimido: llega recuperado a hS y se recarga elásticamente hasta retomar la curva virgen
      const pv = prev && !prev.none && prev.zDet > 0 ? prev : null;
      let pressAt = virgin;
      if (pv) {
        const hS = pv.hmin + pv.zDet;
        h0 = hS;
        pressAt = h => (h <= pv.hmin ? virgin(h) : (h >= hS ? 0 : pv.Pd * (hS - h) / (hS - pv.hmin)));
      }
      const Pset = Fkn * 1000 / g.A;
      let hmin;
      if (!byForce) hmin = bandPos + cupEq + geo.zm;            // las profundidades se dan con cada punzón bajo el eje de su rodillo
      else if (pv && Pset < pv.Ppk) hmin = Pset >= pv.Pd ? pv.hmin : h0 - Pset / pv.Pd * (h0 - pv.hmin);   // no supera el pico de la precompresión
      else hmin = stackH(cols, Fkn * 1000);
      let over = false;
      if (!byForce && hmin < hSol) { hmin = hSol; over = true; }
      const none = hmin >= h0 - 1e-6;
      if (none) hmin = h0;
      // sub: la compresión no densifica más que la precompresión; el estado final del comprimido es el de esta
      const sub = !!pv && (none || hmin >= pv.hmin - 1e-9);
      const Ppk = none ? 0 : (byForce && !over ? Pset : pressAt(hmin));
      const colPk = sub ? pv.colPk : cols.map(c => colP(c, hmin));
      const phi = clamp(adv.phiK * srsMean / 100, 0, 0.5);
      const dwellT = Math.max(0, geo.dwellArc) / v;              // permanencia común de los dos punzones
      const fr = 1 - phi * (1 - Math.exp(-dwellT / Math.max(1e-5, adv.tauR / 1000)));   // presión al final de la permanencia / presión máxima
      // descarga: recuperación axial (mm) de cada columna al bajar su presión de Pd a P
      let zDet, unload;
      const colM = [];
      if (sub) {
        zDet = h0 - hmin;
        unload = x => (zDet > 0 ? Ppk * fr * Math.max(0, 1 - x / zDet) : 0);
        pv.colM.forEach(m => colM.push(m));
      } else {
        const colU = cols.map((c, k) => {
          const Pd = colPk[k] * fr;
          const parts = c.segs.map(q => { const sf = q.law.sf(colPk[k]), eps = 1 - sf, nu = q.law.nu(eps); return { t: q.hs / sf, E: q.law.E(eps) * 1000, nu, Mm: q.law.M(eps), lc: longCycle(Pd, nu, q.law.Py / 3) }; });
          const rec = P => parts.reduce((x, q) => x + q.t * unloadStrain(q.lc, Pd, P, q.E, q.nu, q.Mm), 0) + (c.core ? c.core.h * (Pd - P) / c.core.M : 0);
          const x0 = rec(0);
          colM.push(x0 > 0 ? Pd * hmin / x0 : 0);                // módulo secante de descarga de la columna
          return { Pd, rec, x0 };
        });
        zDet = none ? 0 : Math.max(...colU.map(u => u.x0));
        unload = x => { let F = 0; cols.forEach((c, k) => { const u = colU[k]; if (x < u.x0) F += bisect(P => u.rec(P) - x, 0, u.Pd, 34) * c.A; }); return F / g.A; };
      }
      const Meff = zDet > 0 ? Ppk * fr * hmin / zDet : 0;        // módulo secante de descarga del conjunto
      const ev = kin({
        geo, Rt: M.R, v, hmin, h0, A: g.A, cupEq, phi, tauR: adv.tauR / 1000, Ppk, fr, zDet, unload,
        viscoGain: adv.kv * srsMean / 100, tauRec: adv.tauRec / 1000,
        pressAt, penU
      });
      ev.none = none; ev.sub = sub; ev.over = over; ev.hmin = hmin; ev.h0 = h0; ev.colPk = colPk; ev.colM = colM; ev.Meff = Meff; ev.phi = phi; ev.fr = fr;
      ev.Fpk = ev.Ppk * g.A / 1000; ev.bandMin = hmin - cupEq; ev.bandGeo = hmin - cupEq - geo.zm; ev.geo = geo;
      return ev;
    }

    let vp = 100, laws, cols, main, pre;
    for (let it = 0; it < 4; it++) {
      laws = L.map(l => mkLaw(l.ly, l.bl, pyAt(l.bl, vp), adv));
      cols = buildCols(laws, core ? 1 : nL - 1);
      pre = runEvent(laws, cols, M.preF, M.preDepthL - M.prePenU, M.DrPreU / 2, M.DrPreL / 2, null, fPre, num(M.offPre, 0), num(M.prePenU, null));
      main = runEvent(laws, cols, M.mainF, M.mainDepthL - M.mainPenU, M.DrMainU / 2, M.DrMainL / 2, pre, fMain, num(M.offMain, 0), num(M.mainPenU, null));
      const evV = main.sub ? pre : main;                        // evento que densifica el lecho
      if (Math.abs(evV.vpMean - vp) < 0.5) break;
      vp = Math.max(0.05, evV.vpMean);
    }
    if (main.none) warns.push('Compresión principal: la separación entre punzones no alcanza el lecho de polvo; no se genera fuerza.');
    if (main.bandMin <= 0.05) warns.push('La fuerza indicada dejaría al comprimido sin pared cilíndrica (altura de banda ≤ 0). Reduzca la fuerza o aumente el peso.');
    if (main.camContact) warns.push('El punzón contacta con el polvo antes de entrar en la zona de influencia del rodillo: el inicio de la consolidación lo gobiernan las levas de bajada.');
    if (main.sub) warns.push('La compresión principal no supera a la precompresión: no densifica más el lecho y el comprimido queda con el estado de la precompresión. Revise las fuerzas y las profundidades.');
    if (fMain && M.mainF * 1000 / g.A > 2500) warns.push('La presión de compresión principal supera 2500 MPa: está fuera del intervalo de cálculo del modelo.');
    if (main.over || pre.over) warns.push(`${main.over ? 'Compresión principal' : 'Precompresión'}: la separación entre punzones indicada es menor que la altura del sólido sin poros. Es inalcanzable: se limita a una fracción sólida de 0,999.`);
    const evF = main.sub ? pre : main;                          // evento que fija la densificación del comprimido
    // entrada del punzón superior en la matriz en la primera compresión que toca el lecho
    const ev1 = pre.none ? main : pre;
    if (!ev1.none && ev1.inDie != null && ev1.inDie < -0.05) warns.push(`${pre.none ? 'Compresión principal' : 'Precompresión'}: en el primer contacto con el polvo la punta del punzón superior está ${(-ev1.inDie).toFixed(2)} mm por encima del plato de matrices, es decir, el punzón inferior levanta el lecho fuera de la matriz antes de que entre el superior. Aumente la penetración del punzón superior o introduzca el desfase entre rodillos de su comprimidora.`);

    // estados por capa o zona
    const frac = evF.fr;
    const zones = [];
    cols.forEach((c, k) => c.segs.forEach(sg => {
      const st = layerState(sg.law, L[sg.i].bl, evF.colPk[k], evF.colPk[k] * frac, adv);
      st.col = c.id; st.i = sg.i; st.A = c.A; st.tIn = sg.hs / st.SF; st.tOut = st.tIn * (1 + st.ERax);
      st.name = core ? (c.id === 'ann' ? 'Cubierta lateral' : 'Cubierta superior e inferior') : (nL > 1 ? `Capa ${sg.i + 1}` : 'Comprimido');
      st.short = core ? (c.id === 'ann' ? 'Lateral' : 'Sup. e inf.') : (nL > 1 ? st.name : 'Punto de trabajo');
      zones.push(st);
    }));

    // tamping de capas previas
    const tamps = [];
    if (nL > 1 || core) {
      const nT = core ? 1 : nL - 1;
      for (let i = 0; i < nT; i++) {
        const tc = buildCols(laws, i), Ft = L[i].ly.tampF * 1000;
        const h = stackH(tc, Ft), P = Ft / g.A;
        tamps.push({ i, F: L[i].ly.tampF, P, h, band: h - g.Vc / g.A, SF: laws[i].sf(P) });
      }
    }

    // dimensiones y masa
    const massOuter = core ? L[0].mass + L[0].massTop : L.reduce((s, l) => s + l.mass, 0);
    const massTotal = massOuter * 1000 + (core ? core.mass : 0);   // mg
    const zRef = core ? zones.find(z => z.col === 'ann') : null;
    const ERaxT = core ? zRef.ERax : zones.reduce((s, z) => s + z.tIn * z.ERax, 0) / zones.reduce((s, z) => s + z.tIn, 0);
    const ERradT = Math.max(...zones.map(z => z.ERrad));
    const heqOut = evF.hmin * (1 + ERaxT);
    const bandOut = heqOut - cupEq, thick = bandOut + 2 * g.cup;
    const Dout = g.W * (1 + ERradT), Lout = g.L * (1 + ERradT);
    const solidV = L.reduce((s, l) => s + (core ? (l.mass + l.massTop) : l.mass) * 1000 / l.ly.rhoTrue, 0) + (core ? core.mass / core.rhoTrue : 0);
    const SFin = solidV / (g.A * evF.hmin), SFout = SFin / ((1 + ERaxT) * (1 + ERradT) * (1 + ERradT));
    const weak = zones.reduce((a, z) => (z.st < a.st ? z : a), zones[0]);
    const Fbreak = breakingForce(weak.st, g, thick, Math.max(0.01, bandOut), Dout);
    const wd = bandOut / Dout;
    if (g.cup > 0 && (wd < PITT[0] || wd > PITT[1])) warns.push(`Altura de banda ÷ ${g.round ? 'diámetro' : 'anchura'} = ${wd.toFixed(2)}: fuera del intervalo ${PITT[0].toFixed(2)}–${PITT[1].toFixed(2)} de los ensayos con los que se obtuvo la ecuación de Pitt et al. (1988). La resistencia a la ruptura prevista (${Fbreak.toFixed(0)} N) es una extrapolación${wd < PITT[0] ? ', calculada en el límite inferior del intervalo' : ''}.${g.round && wd > PITT[1] && wd <= 0.5 ? ` Con la ecuación de Podczeck et al. (2013), válida hasta 0,50, serían ${(weak.st * Math.PI * Dout * thick / 2).toFixed(0)} N.` : ''}`);
    const dR = g.round && g.cup > 0 ? g.W / ((g.W * g.W / 4 + g.cup * g.cup) / (2 * g.cup)) : 0;
    if (dR > PITT_DR) warns.push(`Curvatura de la cara: diámetro ÷ radio de la copa = ${dR.toFixed(2)}, por encima de 1,43, límite de los ensayos de Pitt et al. (1988). La resistencia a la ruptura prevista es una extrapolación.`);
    // forma del comprimido: ecuación de ruptura aplicada y su validez para el formato
    const flatEl = !g.round && g.cup <= 0, oval = g.shape === 'ellipse' && g.cup > 0;
    if (flatEl) warns.push('Comprimido alargado de caras planas: no se ha localizado una ecuación publicada que relacione su resistencia a la ruptura con la resistencia a la tracción. Se usa la de Fell y Newton (1970) con el factor 2/3 que Pitt y Heasley (2013) obtuvieron para formas alargadas convexas: la resistencia a la ruptura prevista es orientativa.');
    if (oval) warns.push('Formato elíptico: la ecuación de Pitt y Heasley (2013) se obtuvo con comprimidos alargados tipo cápsula y puede sobrestimar o subestimar la resistencia a la tracción de comprimidos ovalados (Yohannes y Abebe, 2021). La resistencia a la ruptura prevista es orientativa: introduzca el valor experimental para calibrarla.');
    const shapeQ = { aspect: g.L / g.W, wd, dR, cupFrac: 2 * g.Vc / Math.max(1e-9, g.A * Math.max(0, bandOut) + 2 * g.Vc), latFace: g.per * Math.max(0, bandOut) / (2 * g.A),
      eq: g.cup <= 0 ? (g.round ? 'Fell y Newton (1970): σt = 2·F ÷ (π·D·t)' : 'Fell y Newton (1970) × 2/3, con D = eje menor') : g.round ? 'Pitt et al. (1988), caras convexas' : 'Pitt y Heasley (2013): 2/3 de la de Pitt et al. (1988), con D = eje menor',
      eqNote: flatEl ? 'Sin ecuación publicada para este formato: valor orientativo' : oval ? 'Obtenida con formato tipo cápsula; en ovalados puede desviarse (Yohannes y Abebe, 2021)'
        : g.cup > 0 && (wd < PITT[0] || wd > PITT[1] || dR > PITT_DR) ? 'Fuera del intervalo de los ensayos de origen: extrapolación' : 'Dentro del intervalo de los ensayos de origen' };

    // eyección y transmisión
    const tEj = M.ejCamLen / v;
    let FejU = 0, sresMax = 0;                                  // FejU: fuerza de eyección por unidad de μ
    for (const z of zones) {
      if (core && z.col === 'cap') continue;
      const hz = core ? Math.max(0, bandOut) : Math.max(0, z.tOut - cupEq / 2 * ((z.i === 0 ? 1 : 0) + (z.i === nL - 1 ? 1 : 0)));
      FejU += z.sres * g.per * hz; sresMax = Math.max(sresMax, z.sres);
    }
    // μ automático o experimental; con fuerza de eyección experimental, μ se calibra con ella
    const FejAuto = mu0 * FejU;
    const mu = X.Fej > 0 && FejU > 0 ? X.Fej / FejU : mu0;
    const Fej = mu * FejU, tauEj = mu * sresMax;
    const Kmean = zones.reduce((s, z) => s + z.K, 0) / zones.length;
    /* Reparto axial de la fuerza (método de las rebanadas de Janssen–Walker a los dos lados del plano neutro).
       El plano neutro, donde el polvo no desliza respecto a la pared, queda a la fracción ζ de la altura desde el
       punzón superior, igual a la parte del recorrido bajo carga que hace ese punzón. La fuerza de compresión
       indicada es la del punzón más cargado. */
    const aW = 4 * mu * Kmean * Math.max(0, evF.bandMin) / g.Dh, zeta = evF.zeta;
    const kN = Math.exp(-aW * Math.max(zeta, 1 - zeta)), kU = kN * Math.exp(aW * zeta), kL = kN * Math.exp(aW * (1 - zeta));
    const axial = { zeta, a: aW, kU, kL, kN, FU: evF.Fpk * kU, FL: evF.Fpk * kL, Pn: evF.Ppk * kN };
    const transm = Math.min(kU, kL) / Math.max(kU, kL);
    // trabajo de compresión (J): carga, recuperado en la descarga y neto, por punzón y por evento
    const wk = ev => { const o = { cU: ev.WcU * kU / 1000, cL: ev.WcL * kL / 1000, eU: ev.WeU * kU / 1000, eL: ev.WeL * kL / 1000 };
      o.c = o.cU + o.cL; o.e = o.eU + o.eL; o.n = o.c - o.e; o.el = o.c > 0 ? o.e / o.c : 0; return o; };
    const wMain = wk(main), wPre = pre.none ? null : wk(pre);
    const wNet = wMain.n + (wPre ? wPre.n : 0), volT = solidV / Math.max(1e-9, SFout);   // mm³
    const work = { main: wMain, pre: wPre, net: wNet, perMass: massTotal > 0 ? wNet / (massTotal / 1000) : 0, perVol: volT > 0 ? wNet / (volT / 1000) : 0 };

    // aire ocluido (difusión de presión en medio poroso, Kozeny-Carman)
    const Lair = 0.5 * (main.h0 + main.hmin) / 1000;
    const tAvail = main.cons + (pre.none ? 0 : pre.cons + pre.dwell);
    const airOf = i => {                                        // con la permeabilidad de la mezcla de la capa i
      const z0 = zones.find(z => z.i === i) || zones[0];
      const eps = Math.sqrt(Math.max(1e-4, (1 - laws[i].sfT) * Math.max(0.01, 1 - z0.SF)));
      const d = L[i].fl.d32 * 1e-6, perm = d * d * Math.pow(eps, 3) / (180 * Math.pow(1 - eps, 2));
      const tAir = Lair * Lair / (perm * PATM / (MU_AIR * eps));
      return { perm, tAir, epsMid: eps, Da: tAir / Math.max(1e-6, tAvail) };
    };
    const { perm, tAir, epsMid, Da } = airOf(0);

    // barridos por capa (tabletabilidad, compresibilidad, compactabilidad)
    const Pmax = Math.max(400, Math.ceil(main.Ppk * 1.25 / 50) * 50);
    const sweeps = L.map((l, i) => {
      const run = law => { const out = []; for (let k = 1; k <= 64; k++) { const P = Pmax * k / 64; const s = layerState(law, l.bl, P, P * frac, adv); out.push({ P, SF: s.SFout, SFin: s.SF, eps: s.epsOut, st: s.st, ER: s.ERax * 100, sres: s.sres }); } return out; };
      const cur = run(laws[i]);
      const slow = run(mkLaw(l.ly, l.bl, l.bl.PyS, adv)), fast = run(mkLaw(l.ly, l.bl, l.bl.PyF, adv));
      return { i, cur, slow, fast, fit: fits(laws[i], l.bl, cur.map(p => ({ P: p.P, SF: p.SFin, SFo: p.SF, st: p.st }))) };
    });

    // bucle de Heckel en matriz (monocapa)
    const heckelLoop = [];
    if (!core && nL === 1) {
      const hs = cols[0].segs[0].hs;
      for (let k = 0; k < main.t.length; k++) {
        if (main.t[k] > main.tDet) break;
        const sf = clamp(hs / (main.band[k] + cupEq), 0, 0.9995);
        if (main.P[k] > 0) heckelLoop.push([main.P[k], Math.log(1 / (1 - sf))]);
      }
    }

    /* ----- Análisis de riesgo: cada factor se normaliza entre su límite favorable (0) y el desfavorable (1) -----
       k: clave de riskinfo.js; x: valor; d: texto corto; c: cálculo con sus números. */
    const mk = (k, x, d, c, o = {}) => {
      const [lo, hi] = LIM[k];
      let val = o.log ? sstep(Math.log10(Math.max(1e-9, x)), Math.log10(lo), Math.log10(hi)) : sstep(x, lo, hi);
      if (o.mult != null) val *= o.mult;
      return Object.assign({ k, x, lo, hi, v: val, d, c }, o);
    };
    const worst = fn => zones.map(fn).reduce((a, b) => (b.v > a.v ? b : a));
    const stz = z => Math.max(0.05, z.st), tipW = g.round ? 'Ø' : 'eje menor';
    const qER = z => { const e = z.ERax * 100, x = e / stz(z);
      return mk('er', x, `${x.toFixed(2)} %/MPa (${z.name})`, `recuperación elástica axial ${e.toFixed(2)} % ÷ resistencia a la tracción ${stz(z).toFixed(2)} MPa = ${x.toFixed(2)} %/MPa (${z.name})`, { li: z.i }); };
    const qSF = z => mk('sf', z.SF, `fracción sólida en matriz ${z.SF.toFixed(3)} (${z.name})`, `fracción sólida bajo la fuerza máxima = ${z.SF.toFixed(3)} (${z.name})`, { li: z.i });
    const qAir = i => { const a = airOf(i);
      return mk('air', a.Da, `t aire / t disponible = ${a.Da.toFixed(2)}`, `tiempo de evacuación del aire ${(a.tAir * 1000).toFixed(3)} ms ÷ tiempo disponible ${(tAvail * 1000).toFixed(2)} ms = ${a.Da.toFixed(2)}`, { log: true, li: i }); };
    const qRes = z => { const x = z.sres / stz(z);
      return mk('res', x, `σ radial residual / σt = ${x.toFixed(1)} (${z.name})`, `presión radial residual ${z.sres.toFixed(1)} MPa ÷ resistencia a la tracción ${stz(z).toFixed(2)} MPa = ${x.toFixed(1)} (${z.name})`, { li: z.i }); };
    const fER = worst(qER), fSF = worst(qSF), fAir = qAir(0), fRes = worst(qRes);
    const cupR = g.cup / g.W;
    const fCup = mk('cup', cupR, `profundidad de la copa / ${tipW} de la punta = ${cupR.toFixed(3)}`, `profundidad de la copa ${g.cup.toFixed(2)} mm ÷ ${tipW} de la punta ${g.W.toFixed(2)} mm = ${cupR.toFixed(3)}`);
    const qVis = z => { const l = L[z.i], py = laws[z.i].Py, x = (py - l.bl.PyS) / l.bl.PyS * 100;
      return mk('vis', x, `Py dinámico +${x.toFixed(0)} % sobre el cuasiestático (${z.name})`, `(Py a la velocidad del punzón ${py.toFixed(0)} MPa − Py cuasiestático ${l.bl.PyS.toFixed(0)} MPa) ÷ ${l.bl.PyS.toFixed(0)} MPa = ${x.toFixed(0)} % (${z.name})`, { li: z.i }); };
    const fVis = worst(qVis);
    // factores de una sola mezcla: se reutilizan en el análisis de riesgo y en el mapa de atributos de la mezcla
    const qCoh = z => mk('coh', z.st, `σt = ${z.st.toFixed(2)} MPa`, `resistencia a la tracción de la zona en contacto con el punzón superior = ${z.st.toFixed(2)} MPa (${z.name})`, { li: z.i });
    const qTm = l => { const m = clamp(l.bl.TmFrac / 0.2, 0.3, 1);
      return mk('tm', l.bl.TmMin, `${l.bl.TmName || 'n/d'}: ${l.bl.TmMin} °C al ${(l.bl.TmFrac * 100).toFixed(0)} %`,
        `${l.bl.TmName || 'sin componente por encima del 5 %'}: punto de fusión ${l.bl.TmMin} °C; concentración ${(l.bl.TmFrac * 100).toFixed(0)} % → factor de concentración ${m.toFixed(2)}`, { mult: m, li: l.i }); };
    const qFin = l => mk('fin', l.ly.d10, `d10 = ${l.ly.d10} µm`, `d10 de la mezcla = ${l.ly.d10} µm`, { li: l.i });
    const qLub = l => mk('lub', l.bl.lub, `lubricante = ${l.bl.lub.toFixed(2)} %`, `suma de los lubricantes de la mezcla = ${l.bl.lub.toFixed(2)} %`, { li: l.i });
    const qMoi = l => mk('moi', l.ly.moist, `humedad = ${l.ly.moist} %`, `contenido de humedad de la mezcla = ${l.ly.moist} %`, { li: l.i });
    const qSt = z => { const wb = L[z.i].bl; return mk('st', z.st, `σt = ${z.st.toFixed(2)} MPa (${z.name})`,
      `σ0 × e^(−b × porosidad) = ${wb.s0.toFixed(1)} MPa × e^(−${wb.b.toFixed(1)} × ${z.epsOut.toFixed(3)}) = ${z.st.toFixed(2)} MPa (${z.name})`, { li: z.i }); };
    const qFi = l => mk('fi', l.FI, `capacidad de llenado / peso requerido = ${l.FI.toFixed(2)}`,
      `factor de llenado ${ff.toFixed(2)} × caudal por la matriz ${l.Wdie.toFixed(1)} g/s × tiempo de llenado ${(tFill * 1000).toFixed(0)} ms ÷ peso requerido ${(l.mNeed * 1000).toFixed(0)} mg = ${l.FI.toFixed(2)}`, { li: l.i });
    const qCarr = l => mk('carr', l.fl.carr, `Carr = ${l.fl.carr.toFixed(1)} % (${l.fl.cls})`,
      `(densidad compactada ${l.ly.rhoTap.toFixed(2)} − densidad aparente ${l.ly.rhoB.toFixed(2)}) ÷ ${l.ly.rhoTap.toFixed(2)} × 100 = ${l.fl.carr.toFixed(1)} % (fluidez: ${l.fl.cls.toLowerCase()})`, { li: l.i });
    const qDmin = l => mk('dmin', l.fl.Dmin / g.Dh, `D mínimo ${l.fl.Dmin.toFixed(1)} mm frente a matriz ${g.Dh.toFixed(1)} mm`,
      `orificio mínimo de flujo ${l.fl.Dmin.toFixed(1)} mm ÷ diámetro hidráulico de la matriz ${g.Dh.toFixed(1)} mm = ${(l.fl.Dmin / g.Dh).toFixed(2)}`, { li: l.i });
    const ejZ = zones.filter(z => !(core && z.col === 'cap'));
    const qTau = (sr, li) => mk('tau', mu * sr, `τ = ${(mu * sr).toFixed(2)} MPa${li == null ? `; fuerza ${Fej.toFixed(0)} N` : ''}`,
      `coeficiente de fricción ${mu.toFixed(3)} × presión radial residual ${sr.toFixed(1)} MPa = ${(mu * sr).toFixed(2)} MPa${li == null ? ` (fuerza de eyección ${Fej.toFixed(0)} N)` : ''}`, { li: li == null ? ejZ.reduce((a, z) => (z.sres > a.sres ? z : a), ejZ[0]).i : li });
    const risks = [];
    risks.push(risk('Decapado (capping)', [
      { n: 'Recuperación elástica frente a resistencia', w: .3, ...fER }, { n: 'Profundidad relativa de la copa', w: .2, ...fCup },
      { n: 'Aire ocluido', w: .15, ...fAir }, { n: 'Presión radial residual', w: .15, ...fRes },
      { n: 'Sensibilidad a la velocidad de deformación', w: .1, ...fVis }, { n: 'Sobrecompresión', w: .1, ...fSF }]));
    risks.push(risk('Laminación', [
      { n: 'Aire ocluido', w: .3, ...fAir }, { n: 'Presión radial residual', w: .25, ...fRes },
      { n: 'Sobrecompresión', w: .2, ...fSF }, { n: 'Recuperación elástica frente a resistencia', w: .15, ...fER },
      { n: 'Sensibilidad a la velocidad de deformación', w: .1, ...fVis }]));
    const top = core ? zones.find(z => z.col === 'cap') : zones[zones.length - 1];
    const lt = L[top.i];
    risks.push(risk('Adherencia a los punzones (sticking / picking)', [
      { n: 'Cohesión superficial del comprimido', w: .25, ...qCoh(top) },
      { n: 'Componente de bajo punto de fusión', w: .25, ...qTm(lt) },
      { n: 'Fracción de finos', w: .15, ...qFin(lt) },
      { n: 'Lubricación', w: .15, ...qLub(lt) },
      { n: 'Contenido de humedad', w: .1, ...qMoi(lt) },
      { n: 'Profundidad relativa de la copa', w: .1, ...fCup }]));
    risks.push(risk('Baja resistencia a la ruptura (dureza)', [{ n: 'Resistencia a la tracción', w: 1, ...qSt(weak) }]));
    const wl = L.reduce((a, l) => (l.FI < a.FI ? l : a), L[0]);
    risks.push(risk('Variación de peso', [
      { n: 'Índice de llenado de la matriz', w: .5, ...qFi(wl) }, { n: 'Índice de Carr', w: .3, ...qCarr(wl) }, { n: 'Orificio mínimo de flujo', w: .2, ...qDmin(wl) }]));
    risks.push(risk('Fuerza de eyección elevada', [{ n: 'Tensión de cizalla en la eyección', w: 1, ...qTau(sresMax, null) }]));

    let interfaces = [], tit = null;
    if (!core && nL > 1) {
      for (let i = 0; i < nL - 1; i++) {
        const a = zones[i], b = zones[i + 1], tp = tamps[i];
        const ratio = main.Ppk > 0 ? tp.P / main.Ppk : 0;
        const eta = 1 - 0.7 * sstep(ratio, 0.02, 0.6);
        const dER = Math.abs(a.ERax - b.ERax) * 100;
        const sInt = Math.min(a.st, b.st) * eta;
        interfaces.push({ i, ratio, eta, dER, sInt, tamp: tp });
        risks.push(risk(`Delaminación de la interfaz ${i + 1}–${i + 2}`, [
          { n: 'Fuerza de apisonado de la capa inferior', w: .4, ...mk('tamp', ratio, `P de apisonado / P principal = ${ratio.toFixed(2)}`,
            `presión de apisonado ${tp.P.toFixed(1)} MPa ÷ presión de compresión principal ${main.Ppk.toFixed(0)} MPa = ${ratio.toFixed(2)}`) },
          { n: 'Desajuste de recuperación elástica', w: .35, ...mk('der', dER, `ΔER axial = ${dER.toFixed(2)} puntos`,
            `|${(a.ERax * 100).toFixed(2)} % − ${(b.ERax * 100).toFixed(2)} %| = ${dER.toFixed(2)} puntos porcentuales`) },
          { n: 'Resistencia interfacial estimada', w: .25, ...mk('sint', sInt, `σ interfaz ≈ ${sInt.toFixed(2)} MPa`,
            `menor resistencia a la tracción de las dos capas ${Math.min(a.st, b.st).toFixed(2)} MPa × factor de adhesión ${eta.toFixed(2)} = ${sInt.toFixed(2)} MPa`) }]));
      }
    }
    if (core) {
      const za = zones.find(z => z.col === 'ann'), zc = zones.find(z => z.col === 'cap');
      const hcIn = core.h * (1 - zc.P / core.M);
      const tCap = Math.max(0, main.hmin - hcIn);
      const fb = L[0].ly.fillDepth + g.Vc / g.A, shareB = fb / Math.max(1e-6, fb + core.fill2 - core.h);
      // barra compuesta: tras retirar el punzón ambas columnas comparten deformación axial ef
      const Mcol = main.hmin / (hcIn / core.M + tCap / zc.M);
      const ef = (zc.Pd * core.A + za.Pd * za.A) / (Mcol * core.A + za.M * za.A);
      const dEps = ef - za.Pd / za.M;                          // >0: la corona queda traccionada
      const sWall = Math.max(0, dEps) * za.M;                  // cota superior elástica lineal
      const wall = (g.W - core.D) / 2, wallMin = wall - Math.abs(core.offset);
      tit = { za, zc, hcIn, tBottom: tCap * shareB * (1 + zc.ERax), tTop: tCap * (1 - shareB) * (1 + zc.ERax), wall, wallMin, sWall, dEps, dSF: zc.SF - za.SF, coreOver: zc.P / Math.max(1, core.Pc0), ratioD: core.D / g.W };
      risks.push(risk('Fisura de la cubierta lateral', [
        { n: 'Desajuste de recuperación elástica núcleo–cubierta', w: .35, ...mk('deps', dEps * 100, `Δε = ${(dEps * 100).toFixed(2)} % (cota elástica ${sWall.toFixed(0)} MPa)`,
          `deformación común de las dos columnas ${(ef * 100).toFixed(3)} % − deformación libre de la cubierta lateral ${(za.Pd / za.M * 100).toFixed(3)} % = ${(dEps * 100).toFixed(2)} %`) },
        { n: 'Espesor mínimo de la cubierta lateral', w: .3, ...mk('wall', wallMin, `${wallMin.toFixed(2)} mm con excentricidad de ${core.offset} mm`,
          `(${tipW} de la punta ${g.W.toFixed(2)} mm − Ø del núcleo ${core.D.toFixed(2)} mm) ÷ 2 − excentricidad ${Math.abs(core.offset).toFixed(2)} mm = ${wallMin.toFixed(2)} mm`) },
        { n: 'Diferencia de fracción sólida en la cubierta', w: .25, ...mk('dsf', tit.dSF, `ΔSF = ${tit.dSF.toFixed(3)}`,
          `fracción sólida de la cubierta superior e inferior ${zc.SF.toFixed(3)} − fracción sólida de la cubierta lateral ${za.SF.toFixed(3)} = ${tit.dSF.toFixed(3)}`) },
        { n: 'Recompactación del núcleo', w: .1, ...mk('core', tit.coreOver, `P sobre núcleo ${zc.P.toFixed(0)} MPa; compactado a ${core.Pc0} MPa`,
          `presión sobre el núcleo ${zc.P.toFixed(0)} MPa ÷ presión de compactación del núcleo ${core.Pc0} MPa = ${tit.coreOver.toFixed(2)}`) }]));
      if (wallMin <= 0) warns.push('Con la excentricidad indicada el núcleo aflora por el lateral del comprimido.');
    }

    /* ----- Atributos de cada mezcla que intervienen en los índices de riesgo -----
       Mismos límites y la misma normalización que el análisis de riesgo, evaluados capa a capa.
       hit: índices de riesgo en los que interviene el atributo de esa capa, con su peso y los puntos que aporta. */
    const hitOf = (ks, li) => { const h = [];
      risks.forEach((r, ri) => r.facs.forEach(f => { if (ks.includes(f.k) && f.li === li) h.push({ ri, name: r.name, share: f.share, pts: f.pts }); }));
      return h; };
    // peso de cada atributo en los índices cuando la capa es la que los determina (estructura del análisis de riesgo)
    const WSTRUCT = { fi: .5, carr: .3, dmin: .2, air: .45, sf: .3, vis: .2, st: 1.25, er: .45, res: .4, tau: 1, lub: .15, tm: .25, fin: .15, moi: .1 };
    const blendQ = L.map(l => {
      const zs = zones.filter(z => z.i === l.i), wz = fn => zs.map(fn).reduce((a, b) => (b.v > a.v ? b : a));
      const zw = zs.reduce((a, z) => (z.st < a.st ? z : a), zs[0]), ze = zs.filter(z => ejZ.includes(z));
      const ax = [qFi(l), qCarr(l), qDmin(l), qAir(l.i), wz(qSF), wz(qVis), qSt(zw), wz(qER), wz(qRes),
        qTau(ze.length ? Math.max(...ze.map(z => z.sres)) : 0, l.i), qLub(l), qTm(l), qFin(l), qMoi(l)];
      ax.forEach(a => { a.hit = hitOf(a.k === 'st' ? ['st', 'coh'] : [a.k], l.i); a.pts = a.hit.reduce((s, h) => s + h.pts, 0); a.ws = WSTRUCT[a.k]; a.r = 10 * (1 - a.v); });
      return { i: l.i, ax };
    });

    return {
      blendQ, warns, g, v, N, pitch, nL, mode, force: fMain, forcePre: fPre, core, L, laws, cols, main, pre, zones, tamps, interfaces, tit, risks, sweeps, heckelLoop, Pmax,
      tFill, tEj, cycle: 60 / M.rpm, output: N * M.rpm * 60, tPreMain: M.arcPreMain / v,
      massTotal, massOuter: massOuter * 1000, thick, bandOut, Dout, Lout, SFin, SFout, weak, Fbreak, ERaxT, ERradT,
      massPred, kMass: kM, Fej, FejAuto, mu, mu0, sresMax, ff, adv, tauEj, transm, Flow: axial.FL, axial, work, Kmean,
      air: { perm, tAir, tAvail, Da, epsMid, Lair }, srsMean, vp: evF.vpMean, cupEq, shape: shapeQ,
      calc: {
        vTan: v / 1000, pitch,
        mainF: main.Fpk, preF: pre.none ? 0 : pre.Fpk,
        mainDepthL: M.mainPenU + main.bandGeo, preDepthL: M.prePenU + pre.bandGeo
      },
      stroke: M.Hup + M.mainPenU
    };
  }

  /* Cálculo con los datos experimentales del comprimido (IPCs): la resistencia a la ruptura
     experimental escala σ0 de la mezcla; `pred` conserva la predicción sin calibrar. */
  function compute(S) {
    const X = S.x || {}, XF = root.SimEngine.expfit;
    let R = run(S, 1), xfit = null, xo = null;
    // 1) perfil de compactación experimental de cada mezcla: sustituye σ0, b y la presión de fluencia
    if (XF && S.layers.some(l => l.xp && l.xp.length)) {
      xfit = R.L.map((l, i) => XF.fitLayer(S, R, i));
      xo = xfit.map(f => (f ? f.ov : null));
      if (xo.some(Boolean)) R = run(S, 1, xo); else xo = null;
    }
    // 2) IPC del comprimido: la resistencia a la ruptura experimental escala σ0
    const pred = { mass: R.massPred, thick: R.thick, Fb: R.Fbreak, st: R.weak.st, Fej: R.FejAuto };
    let kS0 = 1;
    if (X.Fb > 0 && R.Fbreak > 0) { kS0 = X.Fb / R.Fbreak; R = run(S, kS0, xo); }
    R.pred = pred; R.kS0 = kS0; R.fri = friClass(R.weak.st); R.xfit = xfit;
    if (X.thick > 0 && Math.abs(X.thick / R.thick - 1) > 0.05) R.warns.push(`La altura experimental (${X.thick.toFixed(2)} mm) difiere un ${((X.thick / R.thick - 1) * 100).toFixed(0)} % de la prevista (${R.thick.toFixed(2)} mm): revise el peso, las fuerzas y la presión de fluencia de la mezcla.`);
    if (kS0 > 2 || kS0 < 0.5) R.warns.push(`La resistencia a la ruptura experimental es ${kS0.toFixed(1)} veces la prevista: revise σ0 y b de los componentes en «Formulación y CMAs».`);
    if (X.fri > 1) R.warns.push(`Friabilidad experimental ${X.fri} %: supera el 1,0 % (Ph. Eur. 2.9.7).`);
    return R;
  }

  root.SimEngine = { compute, tipGeom, blend, flowFit, pyAt, clamp, AUTO, LIM, LEVELS, PITT, zRoll, arcOf, horOf, rollGeo, mkLaw, layerState, breakingForce };
})(typeof window !== 'undefined' ? window : globalThis);
