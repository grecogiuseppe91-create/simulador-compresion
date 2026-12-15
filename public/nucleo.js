/* Núcleo de cálculo del simulador de compresión, versión 2.
   Regla de diseño: cada número que sale de aquí procede de (a) un dato medido que introduce el usuario,
   (b) un valor publicado de la biblioteca con su referencia, o (c) una ecuación publicada o una relación
   geométrica exacta aplicada a (a) o (b). Si falta un dato, el resultado es null y se devuelve el motivo.
   No hay valores por defecto, constantes de ajuste ni extrapolaciones fuera del intervalo medido.
   Unidades: mm, mg, MPa, kN, g/cm³, s. Funciones puras, sin DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Nucleo = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const esNum = x => typeof x === 'number' && Number.isFinite(x);
  const pos = x => esNum(x) && x > 0;
  /* Resultado con trazabilidad: valor, origen y explicación. */
  const R = (v, origen, eq, ref) => ({ v, origen, eq: eq || '', ref: ref || [] });
  const VACIO = motivo => ({ v: null, origen: 'vacio', motivo });

  /* ---------------- Geometría del utillaje (relaciones geométricas exactas) ----------------
     Formas: round, capsule, oblong, ellipse. La copa es un perfil de arco de círculo de profundidad c.
     Redonda: casquete esférico. Cápsula: casquete + segmento cilíndrico. Óvalo y elipse: integración numérica
     del mismo perfil en función de la distancia al borde. */
  function bisect(f, a, b, n = 60) {
    let fa = f(a);
    for (let i = 0; i < n; i++) { const m = 0.5 * (a + b), fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; }
    return 0.5 * (a + b);
  }
  function geometria(u) {
    const forma = ['round', 'capsule', 'oblong', 'ellipse'].includes(u && u.forma) ? u.forma : null;
    const falta = [];
    if (!forma) falta.push('forma del punzón');
    if (!pos(u && u.D)) falta.push(forma === 'round' ? 'diámetro' : 'eje menor (anchura)');
    if (forma && forma !== 'round' && !pos(u.L)) falta.push('eje mayor (longitud)');
    if (!(u && esNum(u.c) && u.c >= 0)) falta.push('profundidad de copa (0 si es plana)');
    if (forma === 'oblong' && !(esNum(u.rc) && u.rc >= 0)) falta.push('radio de esquina');
    if (falta.length) return { ok: false, falta };
    const W = u.D, L = forma === 'round' ? W : u.L;
    if (L < W) return { ok: false, falta: ['el eje mayor debe ser igual o mayor que el menor'] };
    const a = L / 2, b = W / 2, c = u.c;
    if (c >= b) return { ok: false, falta: ['la profundidad de copa debe ser menor que la mitad de la anchura'] };
    let A, per, Vc;
    const Rc = c > 0 ? (b * b + c * c) / (2 * c) : Infinity;   // radio del arco de la copa
    if (forma === 'round' || forma === 'capsule') {
      A = (L - W) * W + Math.PI * b * b;
      per = 2 * (L - W) + Math.PI * W;
      Vc = Math.PI * c * (3 * b * b + c * c) / 6;
      if (c > 0 && L > W) {
        const seg = Rc * Rc * Math.acos((Rc - c) / Rc) - (Rc - c) * Math.sqrt(Math.max(0, 2 * Rc * c - c * c));
        Vc += (L - W) * seg;
      }
    } else {
      const q = [];
      if (forma === 'ellipse') {
        for (let i = 0; i <= 180; i++) { const t = Math.PI / 2 * i / 180; q.push([a * Math.cos(t), b * Math.sin(t)]); }
      } else {
        const rc = Math.min(u.rc, b);
        q.push([a, 0]);
        for (let i = 0; i <= 40; i++) { const t = Math.PI / 2 * i / 40; q.push([a - rc + rc * Math.cos(t), b - rc + rc * Math.sin(t)]); }
        q.push([0, b]);
      }
      let aq = 0, pq = 0;
      for (let i = 0; i < q.length - 1; i++) { aq += q[i][0] * q[i + 1][1] - q[i + 1][0] * q[i][1]; pq += Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); }
      A = 2 * aq; per = 4 * pq; Vc = 0;
      if (c > 0) {
        const nx = 120, ny = 60, dx = a / nx, dy = b / ny;
        for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
          const x = (ix + 0.5) * dx, y = (iy + 0.5) * dy;
          let d2 = Infinity, dentro = true;
          for (let i = 0; i < q.length - 1; i++) {
            const ex = q[i + 1][0] - q[i][0], ey = q[i + 1][1] - q[i][1], px = x - q[i][0], py = y - q[i][1];
            if (ex * py - ey * px < 0) { dentro = false; break; }
            const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey || 1))), ux = px - t * ex, uy = py - t * ey;
            d2 = Math.min(d2, ux * ux + uy * uy);
          }
          if (!dentro) continue;
          const tt = Math.max(0, b - Math.sqrt(d2));
          Vc += (Math.sqrt(Math.max(0, Rc * Rc - tt * tt)) - (Rc - c)) * dx * dy;
        }
        Vc *= 4;
      }
    }
    return { ok: true, forma, W, L, c, Rc, A, per, Vc, redonda: forma === 'round' };
  }

  /* ---------------- Mezcla ----------------
     Densidad verdadera de la mezcla: 1/ρ = Σ xi/ρi (Vreeman y Sun, 2021, ec. 2), generalizada a n componentes. */
  function mezcla(comps) {
    const cs = (comps || []).filter(c => pos(c.w));
    const sw = cs.reduce((s, c) => s + c.w, 0);
    const out = { n: cs.length, sumaW: sw, avisos: [] };
    if (!cs.length) { out.rhoT = VACIO('Sin composición definida.'); return out; }
    if (Math.abs(sw - 100) > 0.01) out.avisos.push(`La composición suma ${sw.toFixed(2)} % y debe sumar 100 %.`);
    const sinRho = cs.filter(c => !pos(c.rhoT));
    if (sinRho.length) {
      out.rhoT = VACIO('Falta la densidad verdadera de: ' + sinRho.map(c => c.nombre).join(', ') + '.');
      out.fv = null;
      return out;
    }
    const sv = cs.reduce((s, c) => s + c.w / c.rhoT, 0);
    out.rhoT = R(sw / sv, 'calculado', '1/ρt = Σ xi/ρt,i', ['vreeman2021']);
    out.fv = cs.map(c => ({ nombre: c.nombre, w: c.w, v: (c.w / c.rhoT) / sv * 100 }));
    return out;
  }

  /* ---------------- Flujo: índice de Carr y razón de Hausner ----------------
     Carr (1965); Hausner (1967). Clases de USP <1174> y Ph. Eur. 2.9.36. */
  const CLASES_FLUJO = [
    [10, 1.11, 'Excelente'], [15, 1.18, 'Buena'], [20, 1.25, 'Aceptable'], [25, 1.34, 'Pasable'],
    [31, 1.45, 'Pobre'], [37, 1.59, 'Muy pobre'], [Infinity, Infinity, 'Muy, muy pobre']
  ];
  function flujo(rhoB, rhoTap) {
    if (!pos(rhoB) || !pos(rhoTap)) return { ci: VACIO('Faltan las densidades aparente y compactada medidas de la mezcla.'), hr: VACIO('Faltan las densidades aparente y compactada medidas de la mezcla.') };
    if (rhoTap < rhoB) return { ci: VACIO('La densidad compactada no puede ser menor que la aparente.'), hr: VACIO('La densidad compactada no puede ser menor que la aparente.') };
    const ci = 100 * (rhoTap - rhoB) / rhoTap, hr = rhoTap / rhoB;
    const cl = CLASES_FLUJO.find(k => Math.round(ci) <= k[0]);
    return {
      ci: R(ci, 'calculado', 'IC = 100 × (ρc − ρa) / ρc', ['carr1965', 'usp1174']),
      hr: R(hr, 'calculado', 'RH = ρc / ρa', ['hausner1967', 'usp1174']),
      clase: R(cl[2], 'calculado', 'Escala de USP <1174> / Ph. Eur. 2.9.36', ['usp1174'])
    };
  }

  /* ---------------- Compresibilidad ----------------
     Heckel (1961): ln[1/(1 − D)] = P/Py + A. Solo dentro del intervalo de presión del ajuste.
     Kawakita y Lüdde (1971): C = (V0 − V)/V0 = a·b·P/(1 + b·P). */
  function enIntervalo(x, lo, hi) { return (!esNum(lo) || x >= lo - 1e-9) && (!esNum(hi) || x <= hi + 1e-9); }
  function heckelSF(P, h) {
    if (!h || !pos(h.Py) || !esNum(h.A)) return VACIO('Faltan Py y A de Heckel (medidos o de la biblioteca).');
    if (!esNum(h.Pmax)) return VACIO('El ajuste de Heckel no indica el intervalo de presión en que se obtuvo' + (h.nota ? ' (' + h.nota + ')' : '') + '. Sin ese intervalo no se puede predecir la fracción sólida sin extrapolar: introduzca un Heckel medido con su intervalo, o pegue sus datos P–D en el paso 3.');
    if (!enIntervalo(P, h.Pmin, h.Pmax)) return VACIO(`La presión (${P.toFixed(0)} MPa) está fuera del intervalo del ajuste de Heckel (${esNum(h.Pmin) ? h.Pmin.toFixed(0) : '?'}–${h.Pmax.toFixed(0)} MPa).`);
    const D = 1 - Math.exp(-(P / h.Py + h.A));
    return R(D, h.origen || 'calculado', 'D = 1 − exp[−(P/Py + A)]', ['heckel1961'].concat(h.ref || []));
  }
  function heckelP(D, h) {
    if (!h || !pos(h.Py) || !esNum(h.A)) return VACIO('Faltan Py y A de Heckel.');
    if (!(D > 0 && D < 1)) return VACIO('La fracción sólida debe estar entre 0 y 1.');
    const P = h.Py * (Math.log(1 / (1 - D)) - h.A);
    if (!(P > 0)) return VACIO('Con esos parámetros de Heckel, esa fracción sólida no requiere presión (está por debajo de la ordenada A).');
    if (!esNum(h.Pmax) || !enIntervalo(P, h.Pmin, h.Pmax)) return VACIO(`La presión necesaria (${P.toFixed(0)} MPa) queda fuera del intervalo del ajuste de Heckel.`);
    return R(P, 'calculado', 'P = Py × [ln(1/(1 − D)) − A]', ['heckel1961'].concat(h.ref || []));
  }
  function kawakitaSF(P, k, D0) {
    if (!k || !pos(k.a) || !pos(k.b)) return VACIO('Faltan a y b de Kawakita.');
    if (!(D0 > 0 && D0 < 1)) return VACIO('Falta la fracción sólida inicial del lecho (ρ aparente / ρ verdadera).');
    if (!esNum(k.Pmax) || !enIntervalo(P, k.Pmin, k.Pmax)) return VACIO('La presión está fuera del intervalo del ajuste de Kawakita.');
    const C = k.a * k.b * P / (1 + k.b * P);
    return R(D0 / (1 - C), 'calculado', 'C = a·b·P/(1 + b·P);  D = D0/(1 − C)', ['kawakita1971']);
  }

  /* ---------------- Compactibilidad ----------------
     Ryshkewitch (1953) y Duckworth (1953): σt = σ0 · exp(−b·ε). Solo dentro del intervalo de porosidad del ajuste. */
  function rdSigma(eps, rd) {
    if (!rd || !pos(rd.s0) || !pos(rd.b)) return VACIO('Faltan σ0 y b de Ryshkewitch–Duckworth (medidos).');
    if (!esNum(rd.epsMin) || !esNum(rd.epsMax)) return VACIO('El ajuste de Ryshkewitch–Duckworth no indica el intervalo de porosidad.');
    if (!enIntervalo(eps, rd.epsMin, rd.epsMax)) return VACIO(`La porosidad (${eps.toFixed(3)}) está fuera del intervalo del ajuste (${rd.epsMin.toFixed(3)}–${rd.epsMax.toFixed(3)}).`);
    return R(rd.s0 * Math.exp(-rd.b * eps), rd.origen || 'calculado', 'σt = σ0 · exp(−b·ε)', ['ryshkewitch1953', 'duckworth1953'].concat(rd.ref || []));
  }

  /* ---------------- Resistencia a la rotura diametral ----------------
     Plana redonda: Fell y Newton (1970), σt = 2F/(π·D·t).
     Convexa redonda: Pitt et al. (1988), σt = 10F/{π·D²·[2,84 t/D − 0,126 t/W + 3,15 W/D + 0,01]}.
     Validez (según Razavi et al., arXiv:1408.3767, que la recoge): 0,1 ≤ W/D ≤ 0,3, o W/D = 0,06 con D/R < 1,0.
     Se acepta 0,06 ≤ W/D < 0,1 solo si D/R < 1,0. Fuera de eso, y en formas no redondas, no se calcula. */
  function validezPitt(g, W) {
    const wd = W / g.W, dr = g.W / g.Rc;
    if (wd >= 0.1 && wd <= 0.3) return null;
    if (wd >= 0.06 && wd < 0.1 && dr < 1.0) return null;
    return `Altura de banda ÷ diámetro = ${wd.toFixed(3)} y diámetro ÷ radio de copa = ${dr.toFixed(2)}: fuera del intervalo de validez de la ecuación de Pitt et al. (1988) (0,1 ≤ W/D ≤ 0,3, o W/D ≥ 0,06 con D/R < 1,0).`;
  }
  function fuerzaRotura(sig, g, t, W) {
    if (!pos(sig)) return VACIO('Falta la resistencia a la tracción.');
    if (!g || !g.ok) return VACIO('Falta la geometría del utillaje.');
    if (!g.redonda) return VACIO('Para comprimidos no redondos no se aplica en esta versión ninguna ecuación publicada validada.');
    const D = g.W;
    if (g.c === 0) return R(sig * Math.PI * D * t / 2, 'calculado', 'F = σt · π · D · t / 2', ['fell1970']);
    const fuera = validezPitt(g, W);
    if (fuera) return VACIO(fuera);
    const k = 2.84 * t / D - 0.126 * t / W + 3.15 * W / D + 0.01;
    return R(sig * Math.PI * D * D * k / 10, 'calculado', 'F = σt · π · D² · (2,84 t/D − 0,126 t/W + 3,15 W/D + 0,01) / 10', ['pitt1988', 'razavi2014']);
  }
  function tensionDesdeFuerza(F, g, t, W) {
    if (!pos(F) || !pos(t) || !g || !g.ok) return VACIO('Faltan datos.');
    if (!g.redonda) return VACIO('Sin ecuación validada para esta forma.');
    const D = g.W;
    if (g.c === 0) return R(2 * F / (Math.PI * D * t), 'calculado', 'σt = 2F/(π·D·t)', ['fell1970']);
    const fuera = validezPitt(g, W);
    if (fuera) return VACIO(fuera);
    const k = 2.84 * t / D - 0.126 * t / W + 3.15 * W / D + 0.01;
    return R(10 * F / (Math.PI * D * D) / k, 'calculado', 'σt = 10F/(π·D²·k)', ['pitt1988', 'razavi2014']);
  }

  /* ---------------- Prensa rotativa (cinemática geométrica) ----------------
     Velocidad lineal en el círculo de paso v = π·PCD·n/60; tiempo de permanencia = diámetro plano de la cabeza / v. */
  function prensa(p) {
    const o = {};
    o.vLin = pos(p.pcd) && pos(p.rpm) ? R(Math.PI * p.pcd * p.rpm / 60, 'calculado', 'v = π · PCD · n / 60') : VACIO('Faltan el diámetro de paso y la velocidad de la torreta.');
    o.dwell = o.vLin.v && pos(p.cabeza) ? R(p.cabeza / o.vLin.v * 1000, 'calculado', 't = diámetro plano de la cabeza / v (ms)') : VACIO('Falta el diámetro plano de la cabeza del punzón.');
    o.produccion = pos(p.estaciones) && pos(p.rpm) && pos(p.salidas) ? R(p.estaciones * p.rpm * 60 * p.salidas, 'calculado', 'comprimidos/h = estaciones × n × 60 × salidas por vuelta') : VACIO('Faltan estaciones, velocidad o salidas por vuelta.');
    return o;
  }

  /* ---------------- Capa: presión, fracción sólida, espesor y resistencia ----------------
     Volumen del sólido: m/ρt (mg ÷ g/cm³ = mm³). Volumen del comprimido = Vsólido / D.
     Altura de banda = (V − volumen de las copas que delimita esta capa) / área. */
  function capa(o) {
    // o: {g, masa, rhoT, modo:'fuerza'|'sf', F (kN), SF, heckel, er, rd, copas (0,1,2), etiqueta}
    const r = { avisos: [] };
    const g = o.g;
    if (!g || !g.ok) { r.P = VACIO('Falta la geometría del utillaje.'); return r; }
    if (o.modo === 'sf') {
      r.SFin = pos(o.SF) && o.SF < 1 ? R(o.SF, 'usuario', 'Fracción sólida objetivo (dato de diseño)') : VACIO('Falta la fracción sólida objetivo.');
      r.P = r.SFin.v ? heckelP(o.SF, o.heckel) : VACIO('Falta la fracción sólida objetivo.');
      r.F = r.P.v ? R(r.P.v * g.A / 1000, 'calculado', 'F = P · A') : VACIO(r.P.motivo);
    } else {
      r.F = pos(o.F) ? R(o.F, 'usuario', 'Fuerza de compresión') : VACIO('Falta la fuerza de compresión.');
      r.P = r.F.v ? R(o.F * 1000 / g.A, 'calculado', 'P = F / A (área proyectada de la cara)') : VACIO('Falta la fuerza de compresión.');
      r.SFin = r.P.v ? heckelSF(r.P.v, o.heckel) : VACIO(r.P.motivo);
    }
    /* Heckel en matriz da la fracción sólida bajo carga; el comprimido expulsado necesita la recuperación elástica medida,
       ER = (h_fuera − h_dentro)/h_dentro × 100 (Zakowiecki et al., 2025). Heckel fuera de matriz (comprimidos expulsados,
       USP <1062>) da directamente la fracción sólida del comprimido. */
    const vCopas = (o.copas || 0) * g.Vc, kc = (o.copas || 0) * g.c;
    const fueraDeMatriz = o.heckel && o.heckel.tipo === 'out-of-die';
    const falta = !pos(o.masa) ? 'Falta la masa de la capa.' : !pos(o.rhoT) ? 'Falta la densidad verdadera.' : null;
    const banda = SF => { const b = (o.masa / o.rhoT / SF - vCopas) / g.A; return b > 0 ? b : null; };
    if (fueraDeMatriz) {
      r.SFout = r.SFin.v != null ? R(r.SFin.v, r.SFin.origen, r.SFin.eq + ' (Heckel fuera de matriz)', r.SFin.ref) : r.SFin;
      r.SFin = VACIO('El ajuste de Heckel es fuera de matriz: no da la fracción sólida bajo carga.');
      r.bandaIn = VACIO('Sin Heckel en matriz.');
      if (falta || !r.SFout.v) r.bandaOut = VACIO(falta || r.SFout.motivo);
      else { const b = banda(r.SFout.v); r.bandaOut = b ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas: aumente la masa.'); }
    } else {
      if (falta || !r.SFin.v) r.bandaIn = VACIO(falta || r.SFin.motivo);
      else { const b = banda(r.SFin.v); r.bandaIn = b ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas: aumente la masa.'); }
      if (r.bandaIn.v && esNum(o.er) && o.er >= 0) {
        const hOut = (r.bandaIn.v + kc) * (1 + o.er / 100);
        r.bandaOut = R(hOut - kc, 'calculado', 'h_fuera = h_dentro × (1 + ER/100)', ['zakowiecki2025']);
        r.SFout = R(o.masa / o.rhoT / (g.A * r.bandaOut.v + vCopas), 'calculado', 'D_fuera = m/(ρt·V_fuera)');
      } else {
        r.bandaOut = VACIO(r.bandaIn.v ? 'Falta la recuperación elástica medida (ER, %) para pasar de la matriz al comprimido expulsado.' : r.bandaIn.motivo);
        r.SFout = VACIO(r.bandaOut.motivo);
      }
    }
    r.sigma = r.SFout.v ? rdSigma(1 - r.SFout.v, o.rd) : VACIO(r.SFout.motivo);
    return r;
  }

  /* ---------------- Comprimido completo ----------------
     Monocapa, bicapa y tricapa: las capas se apilan en la matriz; en la compresión final todas soportan la misma fuerza axial
     (equilibrio de fuerzas en serie, sin fricción con la pared). Este es un supuesto mecánico declarado, no un ajuste.
     Las capas precomprimidas (tamping) se evalúan con su curva de Heckel a la presión final. */
  function comprimido(S) {
    const out = { tipo: S.tipo, capas: [], avisos: [], supuestos: [] };
    const g = geometria(S.utillaje || {});
    out.g = g;
    const capas = S.capas || [];
    const n = capas.length;
    if (S.tipo === 'tit') return tabletInTablet(S, g, out);
    if (n > 1) out.supuestos.push('Compresión final: todas las capas soportan la misma fuerza axial (equilibrio en serie, sin fricción con la pared de la matriz).');
    capas.forEach((c, i) => {
      const mz = mezcla(c.comps);
      const rhoT = pos(c.rhoTmedida) ? c.rhoTmedida : mz.rhoT.v;
      const copas = n === 1 ? 2 : (i === 0 || i === n - 1 ? 1 : 0);
      const r = capa({ g, masa: c.masa, rhoT, modo: S.modo, F: S.F, SF: c.SF, heckel: c.heckel, er: c.er, rd: c.rd, copas });
      r.mezcla = mz; r.rhoT = pos(c.rhoTmedida) ? R(c.rhoTmedida, 'medido', 'Densidad verdadera medida de la mezcla') : mz.rhoT;
      r.flujo = flujo(c.rhoB, c.rhoTap);
      r.nombre = c.nombre || `Capa ${i + 1}`;
      out.capas.push(r);
    });
    const bIn = out.capas.map(r => r.bandaIn && r.bandaIn.v), bOut = out.capas.map(r => r.bandaOut && r.bandaOut.v);
    out.bandaIn = bIn.every(pos) ? R(bIn.reduce((s, x) => s + x, 0), 'calculado', 'Σ alturas de banda de las capas') : VACIO('Falta la altura de alguna capa.');
    out.bandaOut = bOut.every(pos) ? R(bOut.reduce((s, x) => s + x, 0), 'calculado', 'Σ alturas de banda fuera de matriz') : VACIO('Falta la altura fuera de matriz de alguna capa.');
    out.espesor = out.bandaOut.v && g.ok ? R(out.bandaOut.v + 2 * g.c, 'calculado', 'banda + 2 × profundidad de copa') : VACIO(out.bandaOut.motivo || 'Falta la geometría.');
    out.masa = capas.every(c => pos(c.masa)) ? R(capas.reduce((s, c) => s + c.masa, 0), 'usuario', 'Σ masas de las capas') : VACIO('Falta la masa de alguna capa.');
    // Resistencia del comprimido: solo monocapa (en multicapa la rotura depende de la interfase, sin modelo publicado aplicable).
    if (n === 1 && out.capas[0].sigma.v && out.bandaOut.v) {
      out.rotura = fuerzaRotura(out.capas[0].sigma.v, g, out.espesor.v, out.bandaOut.v);
    } else if (n > 1) out.rotura = VACIO('En comprimidos multicapa la resistencia depende de la adhesión entre capas; no existe un modelo publicado validado para predecirla. Introduzca el valor medido en el análisis de datos.');
    else out.rotura = VACIO(out.capas[0] ? out.capas[0].sigma.motivo || 'Falta la resistencia a la tracción.' : 'Sin capas.');
    return out;
  }

  /* Comprimido con núcleo (tablet-in-tablet): balance de volumen y masa exacto. La distribución de presión entre núcleo y
     cubierta no tiene modelo publicado aplicable: no se predicen presiones ni resistencias, solo volúmenes y masas para
     fracciones sólidas objetivo dadas por el usuario. */
  function tabletInTablet(S, g, out) {
    const gn = geometria(S.utillajeNucleo || {});
    out.gNucleo = gn;
    out.supuestos.push('Tablet-in-tablet: solo balance de volumen y masa. Las presiones locales en núcleo y cubierta no se predicen (sin modelo publicado validado).');
    const [cn, cc] = [S.capas[0] || {}, S.capas[1] || {}];
    const mzN = mezcla(cn.comps), mzC = mezcla(cc.comps);
    const rN = pos(cn.rhoTmedida) ? cn.rhoTmedida : mzN.rhoT.v, rC = pos(cc.rhoTmedida) ? cc.rhoTmedida : mzC.rhoT.v;
    const r = {};
    r.mezclaNucleo = mzN; r.mezclaCubierta = mzC;
    if (!g.ok || !gn.ok) { r.vTotal = VACIO('Falta la geometría del utillaje exterior o del núcleo.'); out.tit = r; return out; }
    if (gn.W >= g.W || gn.L >= g.L) out.avisos.push('El núcleo debe ser menor que el utillaje exterior en planta.');
    // núcleo: volumen a partir de su masa y su fracción sólida (objetivo o de Heckel a su fuerza)
    const capN = capa({ g: gn, masa: cn.masa, rhoT: rN, modo: S.modo, F: S.Fnucleo, SF: cn.SF, heckel: cn.heckel, er: cn.er, rd: cn.rd, copas: 2 });
    r.nucleo = capN;
    const SFn = capN.SFout.v || null;
    r.vNucleo = SFn && pos(cn.masa) && pos(rN) ? R(cn.masa / rN / SFn, 'calculado', 'V = m/(ρt·D)') : VACIO('Faltan masa, densidad verdadera o fracción sólida del núcleo (fuera de matriz).');
    r.espesorNucleo = SFn ? R(capN.bandaOut.v + 2 * gn.c, 'calculado', 'banda + 2 × copa') : VACIO(capN.bandaOut.motivo);
    if (pos(S.bandaTotal)) {
      r.vTotal = R(g.A * S.bandaTotal + 2 * g.Vc, 'calculado', 'V = A·banda + 2·Vcopa');
      r.vCubierta = r.vNucleo.v ? R(r.vTotal.v - r.vNucleo.v, 'calculado', 'V_cubierta = V_total − V_núcleo') : VACIO(r.vNucleo.motivo);
      if (r.vCubierta.v != null && r.vCubierta.v <= 0) r.vCubierta = VACIO('El núcleo no cabe en el comprimido final con esa altura de banda.');
      r.masaCubierta = r.vCubierta.v && pos(cc.SF) && pos(rC) ? R(r.vCubierta.v * rC * cc.SF, 'calculado', 'm = V · ρt · D_objetivo') : VACIO('Faltan la fracción sólida objetivo de la cubierta y su densidad verdadera.');
    } else r.vTotal = VACIO('Falta la altura de banda del comprimido final (dato de diseño).');
    out.tit = r;
    out.capas = [];
    out.rotura = VACIO('Sin modelo publicado validado para la resistencia de comprimidos con núcleo.');
    return out;
  }

  /* ---------------- Análisis de datos medidos ---------------- */
  function regresion(xs, ys) {
    const n = xs.length;
    if (n < 3) return null;
    let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; syy += ys[i] * ys[i]; }
    const d = n * sxx - sx * sx;
    if (!d) return null;
    const m = (n * sxy - sx * sy) / d, b = (sy - m * sx) / n;
    let sse = 0; for (let i = 0; i < n; i++) sse += (ys[i] - (m * xs[i] + b)) ** 2;
    const sst = syy - sy * sy / n;
    const s2 = sse / (n - 2), sxxc = sxx - sx * sx / n;
    return { m, b, r2: sst > 0 ? 1 - sse / sst : 1, n, seM: Math.sqrt(s2 / sxxc), seB: Math.sqrt(s2 * (1 / n + (sx / n) ** 2 / sxxc)) };
  }
  // Heckel: datos (P, D) en el intervalo [Pmin, Pmax] elegido por el usuario.
  function ajusteHeckel(P, D, Pmin, Pmax) {
    const xs = [], ys = [];
    P.forEach((p, i) => { if (p > 0 && D[i] > 0 && D[i] < 1 && (!esNum(Pmin) || p >= Pmin) && (!esNum(Pmax) || p <= Pmax)) { xs.push(p); ys.push(Math.log(1 / (1 - D[i]))); } });
    const r = regresion(xs, ys);
    if (!r || r.m <= 0) return null;
    return { Py: 1 / r.m, A: r.b, r2: r.r2, n: r.n, sePy: r.seM / (r.m * r.m), seA: r.seB, Pmin: Math.min(...xs), Pmax: Math.max(...xs) };
  }
  // Kawakita: P/C = P/a + 1/(a·b)
  function ajusteKawakita(P, C) {
    const xs = [], ys = [];
    P.forEach((p, i) => { if (p > 0 && C[i] > 0 && C[i] < 1) { xs.push(p); ys.push(p / C[i]); } });
    const r = regresion(xs, ys);
    if (!r || r.m <= 0 || r.b <= 0) return null;
    const a = 1 / r.m, b = 1 / (a * r.b);
    return { a, b, invb: 1 / b, r2: r.r2, n: r.n, Pmin: Math.min(...xs), Pmax: Math.max(...xs) };
  }
  // Ryshkewitch–Duckworth: ln σ = ln σ0 − b·ε
  function ajusteRD(eps, sig) {
    const xs = [], ys = [];
    eps.forEach((e, i) => { if (e >= 0 && e < 1 && sig[i] > 0) { xs.push(e); ys.push(Math.log(sig[i])); } });
    const r = regresion(xs, ys);
    if (!r || r.m >= 0) return null;
    return { s0: Math.exp(r.b), b: -r.m, r2: r.r2, n: r.n, epsMin: Math.min(...xs), epsMax: Math.max(...xs) };
  }
  // Sensibilidad a la velocidad: SRS = (Py,rápida − Py,lenta)/Py,rápida × 100 (Roberts y Rowe, 1985)
  function srs(PyLenta, PyRapida) {
    if (!pos(PyLenta) || !pos(PyRapida)) return VACIO('Faltan Py a velocidad lenta y rápida.');
    return R((PyRapida - PyLenta) / PyRapida * 100, 'calculado', 'SRS = (Py,r − Py,l)/Py,r × 100', ['roberts1985']);
  }

  return {
    geometria, mezcla, flujo, CLASES_FLUJO, heckelSF, heckelP, kawakitaSF, rdSigma, fuerzaRotura, tensionDesdeFuerza,
    prensa, capa, comprimido, regresion, ajusteHeckel, ajusteKawakita, ajusteRD, srs, bisect
  };
}));
