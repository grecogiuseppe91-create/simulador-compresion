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

  /* ---------------- Geometría del tooling (relaciones geométricas exactas) ----------------
     Formas: round, capsule, oblong (óvalo de cuatro arcos), modcap, ellipse. La copa es un perfil de arco de círculo de profundidad c.
     Redonda: casquete esférico. Cápsula: casquete + segmento cilíndrico. Óvalo y elipse: integración numérica
     del mismo perfil en función de la distancia al borde. */
  function bisect(f, a, b, n = 60) {
    let fa = f(a);
    for (let i = 0; i < n; i++) { const m = 0.5 * (a + b), fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; }
    return 0.5 * (a + b);
  }
  /* Profundidad de una copa angular a la distancia d del borde (tramo exterior w1 hasta h1, interior w2 hasta c, centro plano). */
  function perfilAngular(d, w1, w2, h1, c) {
    if (d <= 0) return 0;
    if (d < w1) return h1 * d / w1;
    if (w2 > 0 && d < w1 + w2) return h1 + (c - h1) * (d - w1) / w2;
    return c;
  }
  function geometria(u) {
    const forma = ['round', 'capsule', 'oblong', 'ellipse', 'modcap'].includes(u && u.forma) ? u.forma : null;
    const falta = [];
    if (!forma) falta.push('forma del punzón');
    if (!pos(u && u.D)) falta.push(forma === 'round' ? 'diámetro' : 'eje menor (anchura)');
    if (forma && forma !== 'round' && !pos(u.L)) falta.push('eje mayor (longitud)');
    const bisel = u && u.copa === 'bisel';
    if (!(u && esNum(u.c) && u.c >= 0)) falta.push('profundidad de copa (0 si es plana)');
    const ang = v => v > 0 && v < 90, unEje = forma === 'round' || forma === 'capsule';
    if (bisel && !ang(u.aW)) falta.push(unEje ? 'ángulo exterior' : 'ángulo exterior del eje menor');
    if (bisel && forma && !unEje && !ang(u.aL)) falta.push('ángulo exterior del eje mayor');
    const comp = u && u.copa === 'compuesta';
    if (comp && forma && forma !== 'round') falta.push('la copa compuesta de dos radios solo está definida para punta redonda');
    if (comp && !pos(u.R1)) falta.push('radio central de la copa');
    if (comp && !pos(u.R2)) falta.push('radio de borde de la copa');
    const doble = bisel && (pos(u.h1) || pos(u.bW) || pos(u.bL));
    if (doble && !pos(u.h1)) falta.push('profundidad del cambio de ángulo');
    if (doble && !ang(u.bW)) falta.push(unEje ? 'ángulo interior' : 'ángulo interior del eje menor');
    if (doble && forma && !unEje && !ang(u.bL)) falta.push('ángulo interior del eje mayor');
    if (doble && pos(u.h1) && esNum(u.c) && !(u.h1 < u.c)) falta.push('la profundidad del cambio de ángulo debe ser menor que la profundidad total');
    if (falta.length) return { ok: false, falta };
    const W = u.D, L = forma === 'round' ? W : u.L;
    if (L < W) return { ok: false, falta: ['el eje mayor debe ser igual o mayor que el menor'] };
    const a = L / 2, b = W / 2, c = u.c;
    if (c >= b) return { ok: false, falta: ['la profundidad de copa debe ser menor que la mitad de la anchura'] };
    let A, per, Vc;
    const Rc = c > 0 ? (b * b + c * c) / (2 * c) : Infinity;   // radio del arco de la copa
    let q0 = null;
    if (forma === 'round' || forma === 'capsule') {
      q0 = []; for (let i = 0; i <= 60; i++) { const t = Math.PI / 2 * i / 60; q0.push([a - b + b * Math.cos(t), b * Math.sin(t)]); } q0.push([0, b]);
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
      } else if (forma === 'modcap' || forma === 'oblong') {
        /* Oblongo y cápsula modificada (óvalo de cuatro arcos, extremos menos curvados que una elipse): lados en arco de radio lateral Rs centrado en el eje menor; extremos en arco
           de radio Re centrado en el eje mayor. Geometría exacta; si los radios no cierran un contorno tangente, no se calcula. */
        const Rs = u.rSide, Re = u.rEnd, RsMin = (a * a + b * b) / (2 * b);
        if (!(Rs > RsMin)) return { ok: false, falta: [`el radio lateral debe superar ${RsMin.toFixed(2).replace(".", ",")} mm para que el contorno alcance el eje mayor`] };
        const rt = (2 * Rs * b - a * a - b * b) / (2 * (Rs - a));
        if (!(Re >= rt - 1e-9) || !(Re <= b)) return { ok: false, falta: [`el radio de extremo debe estar entre ${rt.toFixed(2).replace(".", ",")} mm (contorno tangente) y ${b.toFixed(2).replace(".", ",")} mm`] };
        const xe = a - Re, ys = b - Rs;
        const arc = (cx, cy, r, t0, t1, n) => { for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; q.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } };
        const out = f => { const x = xe + Re * Math.cos(f), y = Re * Math.sin(f); return x * x + (y - ys) * (y - ys) - Rs * Rs; };
        const fT = Math.atan2(-ys, xe);
        const f1 = out(fT) > 1e-9 ? bisect(out, 0, fT) : fT;
        arc(xe, 0, Re, 0, f1, 60);
        const xi = xe + Re * Math.cos(f1), yi = Re * Math.sin(f1);
        arc(0, ys, Rs, Math.atan2(yi - ys, xi), Math.PI / 2, 90);
        for (let i = q.length - 1; i > 0; i--) if (Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) < 1e-9) q.splice(i, 1);
      } else {
        const rc = Math.min(u.rc, b);
        q.push([a, 0]);
        for (let i = 0; i <= 40; i++) { const t = Math.PI / 2 * i / 40; q.push([a - rc + rc * Math.cos(t), b - rc + rc * Math.sin(t)]); }
        q.push([0, b]);
      }
      q0 = q;
      let aq = 0, pq = 0;
      for (let i = 0; i < q.length - 1; i++) { aq += q[i][0] * q[i + 1][1] - q[i + 1][0] * q[i][1]; pq += Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); }
      A = 2 * aq; per = 4 * pq; Vc = 0;
      /* Copa de doble radio: en cada dirección desde el centro, la sección es un arco de círculo que pasa por el fondo de la copa
         (profundidad c) y por el borde del contorno. Así la sección por el eje menor tiene radio RW = (b² + c²)/(2c) y la sección
         por el eje mayor radio RL = (a² + c²)/(2c), y la copa llega al borde con profundidad 0 en todo el contorno.
         Volumen: V = ∫θ [(c − Rθ)ρ²/2 + (Rθ³ − (Rθ² − ρ²)^1,5)/3] dθ, con ρ(θ) la distancia al borde (integración numérica en θ). */
      if (c > 0) {
        const pol = q.map(([x, y]) => [Math.atan2(y, x), Math.hypot(x, y)]).sort((m, n) => m[0] - n[0]);
        const rho = th => { let i = 1; while (i < pol.length - 1 && pol[i][0] < th) i++; const [t0, r0] = pol[i - 1], [t1, r1] = pol[i]; return t1 > t0 ? r0 + (r1 - r0) * (th - t0) / (t1 - t0) : r1; };
        const n = 720;
        for (let i = 0; i < n; i++) {
          const th = (i + 0.5) / n * Math.PI / 2, r = rho(th), Rr = (r * r + c * c) / (2 * c);
          Vc += ((c - Rr) * r * r / 2 + (Rr ** 3 - Math.pow(Math.max(0, Rr * Rr - r * r), 1.5)) / 3) * (Math.PI / 2 / n);
        }
        Vc *= 4;
      }
    }
    /* Copa angular (Natoli 2008, configuraciones de copa: flat-face bevel edge y variantes): en cada eje, el perfil sube desde el
       borde en línea recta con el ángulo exterior (medido desde el plano de la cara) hasta la profundidad del cambio de ángulo h1;
       después, con el ángulo interior, hasta la profundidad total c; el centro es plano. Con un solo ángulo, h1 = c.
       Anchuras de los tramos: w1 = h1/tan(α1), w2 = (c − h1)/tan(α2). Entre los ejes, cada anchura se interpola de forma elíptica
       en la dirección polar (construcción geométrica declarada); el volumen se integra numéricamente. */
    let ejes = null;
    if (bisel) {
      const tg = x => Math.tan(x * Math.PI / 180), dob = pos(u.h1) && u.h1 < c;
      const h1 = dob ? u.h1 : c;
      const eje = (a1, a2) => ({ w1: c > 0 ? h1 / tg(a1) : 0, w2: dob ? (c - h1) / tg(a2) : 0, a1, a2: dob ? a2 : null });
      ejes = { h1, W: eje(u.aW, u.bW), L: unEje ? eje(u.aW, u.bW) : eje(u.aL, u.bL) };
      if (c > 0 && ejes.W.w1 + ejes.W.w2 > b) return { ok: false, falta: [`con esos ángulos el perfil del eje menor ocupa ${(ejes.W.w1 + ejes.W.w2).toFixed(2).replace('.', ',')} mm y supera la semianchura (${b.toFixed(2).replace('.', ',')} mm)`] };
      if (c > 0 && ejes.L.w1 + ejes.L.w2 > a) return { ok: false, falta: [`con esos ángulos el perfil del eje mayor ocupa ${(ejes.L.w1 + ejes.L.w2).toFixed(2).replace('.', ',')} mm y supera el semieje mayor (${a.toFixed(2).replace('.', ',')} mm)`] };
      Vc = 0;
      if (c > 0) {
        const pol = q0.map(([x, y]) => [Math.atan2(y, x), Math.hypot(x, y)]).sort((m, n) => m[0] - n[0]);
        const rho = th => { let i = 1; while (i < pol.length - 1 && pol[i][0] < th) i++; const [t0, r0] = pol[i - 1], [t1, r1] = pol[i]; return t1 > t0 ? r0 + (r1 - r0) * (th - t0) / (t1 - t0) : r1; };
        const el = (th, kW, kL) => kW > 0 && kL > 0 ? 1 / Math.hypot(Math.cos(th) / kL, Math.sin(th) / kW) : 0;
        const n = 720, m = 240;
        for (let i = 0; i < n; i++) {
          const th = (i + 0.5) / n * Math.PI / 2, r = rho(th), w1 = el(th, ejes.W.w1, ejes.L.w1), w2 = el(th, ejes.W.w2, ejes.L.w2);
          let acc = 0; for (let j = 0; j < m; j++) { const p = (j + 0.5) / m * r; acc += perfilAngular(r - p, w1, w2, h1, c) * p * (r / m); }
          Vc += acc * (Math.PI / 2 / n);
        }
        Vc *= 4;
      }
    }
    /* Copa compuesta de dos radios (compound cup, Natoli 2008, tabla 2): arco central de radio R1 con el fondo a la profundidad c,
       y arco de borde de radio R2 tangente al central que llega al borde de la punta. El centro del arco de borde está a R1 − R2 del
       centro del arco central (tangencia interior); su posición angular se obtiene por bisección para que el arco pase por el borde.
       Volumen por revolución: V = 2π ∫ r·z(r) dr (integración numérica). */
    let compuesta = null;
    if (comp) {
      const R1 = u.R1, R2 = u.R2;
      if (!(c > 0)) return { ok: false, falta: ['la copa compuesta necesita profundidad mayor que 0'] };
      if (!(R2 < R1)) return { ok: false, falta: ['el radio de borde debe ser menor que el radio central'] };
      if (R1 < c) return { ok: false, falta: ['el radio central debe ser mayor que la profundidad de copa'] };
      const zc = c - R1, d = R1 - R2;
      const err = ph => { const x2 = d * Math.sin(ph), z2 = zc + d * Math.cos(ph); return (b - x2) ** 2 + z2 * z2 - R2 * R2; };
      // err(0) > 0 si el arco central no alcanza el borde con R2; se busca el primer cambio de signo en (0, π/2)
      let ph = null, prev = err(0);
      for (let i = 1; i <= 400 && ph == null; i++) { const t = Math.PI / 2 * i / 400, e = err(t); if ((prev > 0) !== (e > 0)) ph = bisect(err, Math.PI / 2 * (i - 1) / 400, t); prev = e; }
      if (ph == null) return { ok: false, falta: ['con esos radios y esa profundidad la copa no cierra en el borde de la punta: revise los radios del plano'] };
      const x2 = d * Math.sin(ph), z2 = zc + d * Math.cos(ph), rt = R1 * Math.sin(ph);
      const zf = r => r <= rt ? zc + Math.sqrt(Math.max(0, R1 * R1 - r * r)) : z2 + Math.sqrt(Math.max(0, R2 * R2 - (r - x2) ** 2));
      compuesta = { R1, R2, rt, x2, z2, zc };
      let V = 0; const n = 4000; for (let i = 0; i < n; i++) { const r = (i + 0.5) / n * b; V += 2 * Math.PI * r * Math.max(0, zf(r)) * (b / n); }
      Vc = V;
    }
    const RW = c > 0 ? (b * b + c * c) / (2 * c) : Infinity, RL = c > 0 ? (forma === 'capsule' ? RW : (a * a + c * c) / (2 * c)) : Infinity;
    // contorno completo (cuatro cuadrantes) para dibujar la planta
    const cont = q0 ? [...q0, ...q0.slice().reverse().map(([x, y]) => [-x, y]), ...q0.map(([x, y]) => [-x, -y]), ...q0.slice().reverse().map(([x, y]) => [x, -y])] : [];
    return { ok: true, forma, copa: bisel ? 'bisel' : comp ? 'compuesta' : 'concava', ejes, compuesta, W, L, c, Rc: bisel ? Infinity : Rc, RW: bisel ? null : RW, RL: bisel ? null : RL, A, per, Vc, Dh: 4 * A / per, contorno: cont, redonda: forma === 'round', avisos: [] };
  }

  /* ---------------- Mezcla ----------------
     Densidad verdadera de la mezcla: 1/ρ = Σ xi/ρi (Vreeman y Sun, 2021, ec. 2), generalizada a n componentes. */
  /* Propiedades intrínsecas de la mezcla a partir de la composición. Solo reglas exactas por balance de materia:
     - densidad verdadera: 1/ρ = Σ xi/ρi (volúmenes de sólido aditivos; Vreeman y Sun, 2021);
     - propiedades por unidad de masa (agua LOD o KF, superficie específica): media ponderada por la fracción másica,
       exacta para una mezcla física sin cambio de los componentes (balance de masa).
     Las propiedades de empaquetamiento, flujo, tamaño o compactación no son aditivas: no se calculan, se miden.
     comps: [{nombre, w, props:{...}}] */
  function propsMezcla(comps) {
    const cs = (comps || []).filter(c => pos(c.w)), sw = cs.reduce((a, c) => a + c.w, 0);
    if (!cs.length || Math.abs(sw - 100) > 0.01) return null;
    const fila = (clave, nombre, unidad, regla, eq, ref) => {
      const falta = cs.filter(c => !esNum(c.props && c.props[clave])).map(c => c.nombre);
      const comp = cs.map(c => ({ nombre: c.nombre, w: c.w, v: c.props && esNum(c.props[clave]) ? c.props[clave] : null }));
      let r;
      if (falta.length) r = VACIO('Falta el dato de: ' + falta.join(', ') + '.');
      else if (regla === 'armonica') r = R(sw / cs.reduce((a, c) => a + c.w / c.props[clave], 0), 'calculado', eq, ref);
      else r = R(cs.reduce((a, c) => a + c.w * c.props[clave], 0) / sw, 'calculado', eq, ref);
      return { clave, nombre, unidad, r, comp };
    };
    return [
      fila('rhoT', 'Densidad verdadera', 'g/cm³', 'armonica', '1/ρ = Σ xi/ρi', ['vreeman2021']),
      fila('lod', 'Pérdida por desecación (LOD)', '%', 'masa', 'Σ xi·LODi (balance de masa)', []),
      fila('kf', 'Agua (Karl Fischer)', '%', 'masa', 'Σ xi·KFi (balance de masa)', []),
      fila('ssa', 'Superficie específica (BET)', 'm²/g', 'masa', 'Σ xi·SSAi (balance de masa)', []),
      fila('ssaLD', 'Superficie específica por difracción láser', 'm²/g', 'masa', 'Σ xi·SSAi (balance de masa)', [])
    ];
  }

  function mezcla(comps) {
    const cs = (comps || []).filter(c => pos(c.w));
    const sw = cs.reduce((s, c) => s + c.w, 0);
    const out = { n: cs.length, sumaW: sw, avisos: [] };
    if (!cs.length) { out.rhoT = VACIO('Sin composición definida.'); return out; }
    if (Math.abs(sw - 100) > 0.01) out.avisos.push(`La composición suma ${sw.toFixed(2).replace(".", ",")} % y debe sumar 100 %.`);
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
    if (!h || !pos(h.Py) || !esNum(h.A)) return VACIO('Faltan Py y A de Heckel (datos experimentales o publicados).');
    if (!esNum(h.Pmax)) return VACIO('El ajuste de Heckel no indica el intervalo de presión en que se obtuvo' + (h.nota ? ' (' + h.nota + ')' : '') + '. Sin ese intervalo no se puede predecir la fracción sólida sin extrapolar: introduzca un Heckel medido con su intervalo, o sus datos de presión y fracción sólida en el paso 6.');
    if (!enIntervalo(P, h.Pmin, h.Pmax)) return VACIO(`La presión (${P.toFixed(0)} MPa) está fuera del intervalo del ajuste de Heckel (${esNum(h.Pmin) ? h.Pmin.toFixed(0) : '?'}–${h.Pmax.toFixed(0)} MPa).`);
    const D = 1 - Math.exp(-(P / h.Py + h.A));
    const de = h.origen === 'literatura' ? ' — Py y A de la literatura' : h.origen === 'medido' ? ' — Py y A de sus datos medidos' : '';
    return R(D, 'calculado', 'D = 1 − exp[−(P/Py + A)]' + de, ['heckel1961'].concat(h.ref || []));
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
    if (!enIntervalo(eps, rd.epsMin, rd.epsMax)) return VACIO(`La porosidad (${eps.toFixed(3).replace(".", ",")}) está fuera del intervalo del ajuste (${rd.epsMin.toFixed(3).replace(".", ",")}–${rd.epsMax.toFixed(3).replace(".", ",")}).`);
    return R(rd.s0 * Math.exp(-rd.b * eps), 'calculado', 'σt = σ0 · exp(−b·ε)' + (rd.origen === 'medido' ? ' — σ0 y b de sus datos medidos' : ''), ['ryshkewitch1953', 'duckworth1953'].concat(rd.ref || []));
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
    return `Altura de banda ÷ diámetro = ${wd.toFixed(3).replace(".", ",")} y diámetro ÷ radio de copa = ${dr.toFixed(2).replace(".", ",")}: fuera del intervalo de validez de la ecuación de Pitt et al. (1988) (0,1 ≤ W/D ≤ 0,3, o W/D ≥ 0,06 con D/R < 1,0).`;
  }
  function fuerzaRotura(sig, g, t, W) {
    if (!pos(sig)) return VACIO('Falta la resistencia a la tracción.');
    if (!g || !g.ok) return VACIO('Falta la geometría del tooling.');
    if (g.copa === 'compuesta') return VACIO('Sin ecuación publicada verificada para copas compuestas de dos radios (Pitt et al., 1988, es para copa de radio único).');
    if (g.copa === 'bisel' && g.c > 0) return VACIO('Sin ecuación publicada verificada para copas angulares (Pitt et al., 1988, y Pitt y Heasley, 2013, son para copas cóncavas).');
    if (g.forma === 'capsule') {
      const k = 2.84 * t / g.W - 0.126 * t / W + 3.15 * W / g.W + 0.01;
      return R(sig * Math.PI * g.W * g.W * k / 10 * 1.5, 'calculado', 'F = σt · π · d² · k / (10 · 2/3), d = anchura (Pitt y Heasley, 2013)', ['pittheasley2013']);
    }
    if (!g.redonda) return VACIO('Para esta forma no hay ecuación publicada verificada (la oval requiere un factor de forma por elementos finitos).');
    const D = g.W;
    if (g.c === 0) return R(sig * Math.PI * D * t / 2, 'calculado', 'F = σt · π · D · t / 2', ['fell1970']);
    const fuera = validezPitt(g, W);
    if (fuera) return VACIO(fuera);
    const k = 2.84 * t / D - 0.126 * t / W + 3.15 * W / D + 0.01;
    return R(sig * Math.PI * D * D * k / 10, 'calculado', 'F = σt · π · D² · (2,84 t/D − 0,126 t/W + 3,15 W/D + 0,01) / 10', ['pitt1988', 'razavi2014']);
  }
  function tensionDesdeFuerza(F, g, t, W) {
    if (!pos(F) || !pos(t) || !g || !g.ok) return VACIO('Faltan datos.');
    if (g.copa === 'compuesta') return VACIO('Sin ecuación publicada verificada para copas compuestas de dos radios (Pitt et al., 1988, es para copa de radio único).');
    if (g.copa === 'bisel' && g.c > 0) return VACIO('Sin ecuación publicada verificada para copas angulares (Pitt et al., 1988, y Pitt y Heasley, 2013, son para copas cóncavas).');
    if (g.forma === 'capsule') {
      const k = 2.84 * t / g.W - 0.126 * t / W + 3.15 * W / g.W + 0.01;
      return R((2 / 3) * 10 * F / (Math.PI * g.W * g.W) / k, 'calculado', 'σt = (2/3)·10F/(π·d²·k), d = anchura', ['pittheasley2013']);
    }
    if (g.forma === 'modcap' || g.forma === 'oblong') {
      // Oblongo y cápsula modificada: comprimido alargado de caras convexas; la ecuación de Pitt y Heasley (2013) usa solo espesor total,
      // banda y anchura, no el radio de la copa. Su validación experimental fue con copa de radio único: se declara.
      const k = 2.84 * t / g.W - 0.126 * t / W + 3.15 * W / g.W + 0.01;
      return R((2 / 3) * 10 * F / (Math.PI * g.W * g.W) / k, 'calculado', 'σt = (2/3)·10F/(π·d²·k), d = anchura (Pitt y Heasley, 2013, para comprimidos alargados convexos). La copa compuesta de dos radios no forma parte de su validación y el factor 2/3 es exacto solo para razones longitud/anchura grandes (Razavi, 2017).', ['pittheasley2013', 'razavi2017']);
    }
    if (!g.redonda) return VACIO('Sin ecuación publicada verificada para esta forma.');
    const D = g.W;
    if (g.c === 0) return R(2 * F / (Math.PI * D * t), 'calculado', 'σt = 2F/(π·D·t)', ['fell1970']);
    const fuera = validezPitt(g, W);
    if (fuera) return VACIO(fuera);
    const k = 2.84 * t / D - 0.126 * t / W + 3.15 * W / D + 0.01;
    return R(10 * F / (Math.PI * D * D) / k, 'calculado', 'σt = 10F/(π·D²·k)', ['pitt1988', 'razavi2014']);
  }

  /* ---------------- Prensa rotativa (cinemática geométrica) ----------------
     Velocidad lineal en el círculo de paso v = π·PCD·n/60; tiempo de permanencia = diámetro plano de la cabeza / v. */
  /* ---------------- Cinemática bajo los rodillos (geometría exacta) ----------------
     Cada punzón sigue a su rodillo: la cabeza (plano de diámetro Lp con una cúpula de radio rh tangente que termina en el
     diámetro exterior Dc) rueda bajo un rodillo de radio Rr. Distancia horizontal s entre el eje del rodillo y el borde del
     plano: z(s) = (Rr + rh) − √[(Rr + rh)² − s²] mientras toca la cúpula; después sigue la tangente. La matriz describe la
     circunferencia de paso (radio Rt): x = Rt·sen(arco/Rt). Tiempo de permanencia: arco en que los dos planos están a la vez
     bajo su rodillo (definición de Neuhaus, 2007); con desfase δ = 0 se reduce a 2Rt·arcsen[Lp/(2Rt)]/v ≈ Lp/v
     (Tye, Sun y Amidon, 2005). Supuestos declarados: rodillo y cabeza rígidos; superficie del lecho plana. */
  const fin = x => (esNum(x) ? x : null);
  const arcOf = (Rt, x) => Rt * Math.asin(Math.max(-1, Math.min(1, x / Rt)));
  const horOf = (Rt, a) => Rt * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, a / Rt)));
  function zRoll(R, rh, th, s) {
    if (s <= 0) return 0;
    const c = R + rh, sl = c * Math.sin(th);
    if (s <= sl) return c - Math.sqrt(c * c - s * s);
    return c - Math.sqrt(c * c - sl * sl) + (s - sl) * Math.tan(th);
  }
  function geoRodillos(Ru, Rl, Rt, cab, off) {
    const rh = cab.radio, Lf = cab.plano;
    const th = Math.asin(Math.min(0.999, (cab.D - Lf) / (2 * rh)));
    const d = off || 0, aU = -d / 2, aL = d / 2;
    const sOf = (x, c) => Math.max(0, Math.abs(horOf(Rt, x - c)) - Lf / 2);
    const zU = x => zRoll(Ru, rh, th, sOf(x, aU)), zL = x => zRoll(Rl, rh, th, sOf(x, aL));
    const zs = x => zU(x) + zL(x);
    const aFh = arcOf(Rt, Lf / 2);
    let pA = Math.max(aU, aL) - aFh, pB = Math.min(aU, aL) + aFh, zm = 0;
    if (pA > pB) {
      let p = pB, q = pA;
      for (let i = 0; i < 80; i++) { const m1 = p + (q - p) / 3, m2 = q - (q - p) / 3; if (zs(m1) < zs(m2)) q = m2; else p = m1; }
      pA = pB = (p + q) / 2; zm = zs(pA);
    }
    // alcance de la cúpula: más allá la cabeza aún no toca el rodillo y la cota la fija la leva
    const sMax = (Math.min(Ru, Rl) + rh) * Math.sin(th) + (cab.D - Lf) / 2;
    return { rh, Lf, th, aU, aL, zU, zL, zs, pA, pB, zm, sMax };
  }
  /* Tiempos de compresión según Muñoz-Ruiz, Jiménez-Castellanos, Cunningham y Katdare (1992), Drug Dev Ind Pharm 18(19):2011–2028,
     con el desplazamiento del punzón de Rippie y Danielson (1981). Unidades: mm, rpm, ms.
     p: {pcd (Dmt), rpm, estaciones, salidas, rodSup, rodInf (diámetros), r2 (radio de curvatura de la cabeza), plano (longitud del
     plano de la cabeza, lhp = 2·x2), Hd (altura de llenado), Ht (altura del comprimido), arcoAlim, arcoEyec, arcoPreMain}. */
  function tiempos(p) {
    const o = { avisos: [] }, ref = ['munozruiz1992'];
    const w = p.rpm, Dmt = p.pcd, r3 = pos(Dmt) ? Dmt / 2 : null;
    o.v = pos(Dmt) && pos(w) ? R(Math.PI * w * Dmt / 60, 'calculado', 'v = π·ω·Dmt (ec. 1), en mm/s', ref) : VACIO('Faltan el diámetro entre centros de punzones opuestos (Dmt) y la velocidad de la torreta.');
    o.paso = pos(Dmt) && pos(p.estaciones) ? R(Math.PI * Dmt / p.estaciones, 'calculado', 'paso = π·Dmt/N') : VACIO('Faltan Dmt y el número de estaciones.');
    o.produccion = pos(p.estaciones) && pos(w) && pos(p.salidas) ? R(p.estaciones * w * 60 * p.salidas, 'calculado', 'comprimidos/h = N·ω·60·salidas') : VACIO('Faltan estaciones, velocidad o salidas por vuelta.');
    o.vuelta = pos(w) ? R(60000 / w, 'calculado', 't = 60 000/ω') : VACIO('Falta la velocidad de la torreta.');
    const v = o.v.v;
    const arco = (L, nom) => (v && pos(L) ? R(L / v * 1000, 'calculado', 't = arco/v') : VACIO(v ? `Falta la longitud de arco de ${nom} (plano de la comprimidora).` : o.v.motivo));
    o.tLlenado = arco(p.arcoAlim, 'la zona de llenado'); o.tEyeccion = arco(p.arcoEyec, 'la leva de eyección'); o.tPreMain = arco(p.arcoPreMain, 'precompresión a compresión principal');
    o.dwell = v && pos(p.plano) ? R(p.plano / v * 1000, 'calculado', 'td = lhp/v (ec. 2)', ref) : VACIO(!v ? o.v.motivo : 'Falta la longitud del plano de la cabeza del punzón (lhp).');
    const x2 = pos(p.plano) ? p.plano / 2 : null, r2 = p.r2, ru = pos(p.rodSup) ? p.rodSup / 2 : null, rl = pos(p.rodInf) ? p.rodInf / 2 : null;
    const falta = [!v && 'Dmt y velocidad', !pos(x2) && 'plano de la cabeza', !pos(r2) && 'radio de curvatura de la cabeza (r2)', !(ru && rl) && 'diámetros de los rodillos', !pos(p.Hd) && 'altura de llenado (Hd)', !pos(p.Ht) && 'altura del comprimido (Ht)'].filter(Boolean);
    const vac = VACIO('Falta: ' + falta.join('; ') + '.');
    o.consolidacion = o.tPlano = o.aproximacion = o.H1 = o.H2 = o.A = o.expansion = o.descompresion = o.contacto = vac;
    if (falta.length) return o;
    if (!(p.Hd > p.Ht)) { o.consolidacion = o.aproximacion = VACIO('La altura de llenado debe ser mayor que la del comprimido.'); return o; }
    const k = 1.047e-4 * w;                                      // rad/ms
    const iguales = Math.abs(ru - rl) < 1e-9;
    const sag = r => (r + r2) - Math.sqrt((r + r2) ** 2 - x2 * x2);
    const A = iguales ? 1 : sag(rl) / sag(ru);                   // ec. 17
    const H1 = (p.Hd - p.Ht) / (1 + A), H2 = A * H1;             // ec. 18 y 16 (ec. 5 si A = 1)
    o.A = R(A, 'calculado', iguales ? 'rodillos iguales: A = 1' : 'A = [(rl+r2) − √((rl+r2)² − x2²)]/[(ru+r2) − √((ru+r2)² − x2²)] (ec. 17)', ref);
    o.H1 = R(H1, 'calculado', iguales ? 'H = (Hd − Ht)/2 (ec. 5)' : 'H1 = (Hd − Ht)/(1 + A) (ec. 18)', ref);
    o.H2 = R(H2, 'calculado', iguales ? 'H = (Hd − Ht)/2 (ec. 5)' : 'H2 = A·H1 (ec. 16)', ref);
    const ru2 = ru + r2;
    if (H1 >= ru2) { o.consolidacion = o.aproximacion = VACIO('La penetración calculada supera el radio del rodillo más el de la cabeza: revise Hd y Ht.'); return o; }
    const arg = (Math.sqrt(ru2 * ru2 - (ru2 - H1) ** 2) + x2) / r3;
    if (!(arg <= 1)) { o.consolidacion = o.aproximacion = VACIO('El argumento del arcoseno de la ec. 9 supera 1 con estos datos: el contacto empezaría antes de que el punzón quede bajo el rodillo.'); return o; }
    const tc = Math.asin(arg) / k, tPl = Math.asin(Math.min(1, x2 / r3)) / k;
    o.consolidacion = R(tc, 'calculado', (iguales ? 'tc = arcsen{[√((r1+r2)² − ((r1+r2) − (Hd−Ht)/2)²) + x2]/r3}/(1,047·10⁻⁴·ω) (ec. 9)' : 'tc = arcsen{[√((ru+r2)² − ((ru+r2) − (Hd−Ht)/(1+A))²) + x2]/r3}/(1,047·10⁻⁴·ω) (ec. 19)') + '; medido desde el punzón alineado con el eje del rodillo', ref.concat(['rippie1981']));
    o.tPlano = R(tPl, 'calculado', 't = arcsen(x2/r3)/(1,047·10⁻⁴·ω): del eje del rodillo al inicio del plano (ec. 4 con r3·sen ωt = x2)', ref);
    o.aproximacion = R(tc - tPl, 'calculado', 'tc − t(inicio del plano): del primer contacto con el polvo a la fuerza máxima', ref);
    /* Descompresión. La ec. 4 (Rippie y Danielson, 1981) es simétrica respecto al eje del rodillo: al salir del plano el punzón
       se retira siguiendo la misma curva por la que entró. El punzón pierde el contacto cuando su retirada iguala la expansión
       axial del comprimido en matriz, que se obtiene de la recuperación elástica en matriz medida (ER en matriz, Schönfeld et
       al., 2022, ec. 5: ER = (V a presión mínima − V a separación mínima)/V a presión mínima × 100). Con esa retirada en lugar de
       H, la ec. 9 (o la 19 con rodillos distintos) da el tiempo del eje del rodillo al despegue. */
    o.descompresion = o.contacto = o.expansion = VACIO(esNum(p.erIn) ? 'Faltan el área de la punta y el volumen de copa del tooling (paso 4).' : 'Falta la recuperación elástica en matriz: registro de la comprimidora (paso 5) o datos experimentales (paso 6).');
    if (esNum(p.erIn) && p.erIn >= 0 && p.erIn < 100 && pos(p.areaPunta) && esNum(p.vCopa)) {
      const V0 = p.areaPunta * p.Ht + 2 * p.vCopa, dV = V0 * p.erIn / (100 - p.erIn), dH = dV / p.areaPunta;
      const d1 = dH / (1 + A); o.marcas = { dU: d1, dL: A * d1 };
      o.expansion = R(dH, 'calculado', 'Δh = (A·Ht + 2·Vcopa)·ER/[(100 − ER)·A], de ER = (Vfinal − Vmín)/Vfinal × 100 (Schönfeld et al., 2022, ec. 5)', ['schonfeld2022']);
      const argD = (Math.sqrt(ru2 * ru2 - (ru2 - d1) ** 2) + x2) / r3;
      if (argD <= 1) {
        const tD = Math.asin(argD) / k;
        o.descompresion = R(tD - tPl, 'calculado', 'arcsen{[√((ru+r2)² − ((ru+r2) − Δh/(1+A))²) + x2]/r3}/(1,047·10⁻⁴·ω) − t(fin del plano): ec. 9 aplicada a la retirada del punzón por la simetría de la ec. 4', ref.concat(['rippie1981', 'schonfeld2022']));
        o.contacto = R(tc + tD, 'calculado', 'tc + t(despegue): del primer contacto con el polvo al despegue del punzón', ref);
        Object.assign(o.marcas, { tc, tPl, tD });
      } else o.descompresion = o.contacto = VACIO('El argumento del arcoseno supera 1: el despegue ocurriría fuera de la cabeza del punzón.');
    }
    // Perfil de desplazamiento (ec. 4) del punzón superior e inferior, de −tc a +tc
    const pen = (r, t) => { const off = Math.abs(r3 * Math.sin(k * t)) - x2; return off <= 0 ? 0 : (r + r2) - Math.sqrt(Math.max(0, (r + r2) ** 2 - off * off)); };
    o.perfil = [];
    const tFin = (o.marcas && o.marcas.tD) || tPl; for (let i = 0; i <= 200; i++) { const t = -tc + (tc + tFin) * i / 200; if (t <= 0) { const zu = Math.min(H1, pen(ru, t)), zl = Math.min(H2, pen(rl, t)); o.perfil.push({ t, zU: zu, zL: zl, sep: p.Ht + zu + zl }); } else { const dU = o.marcas && o.marcas.dU || 0, dL = o.marcas && o.marcas.dL || 0, eu = Math.min(pen(ru, t), dU), el = Math.min(pen(rl, t), dL); o.perfil.push({ t, zU: dU - eu, zL: dL - el, sep: p.Ht + eu + el }); } }
    o.marcas = Object.assign({ tc, tPl }, o.marcas);
    return o;
  }

  function cinematica(p) {
    /* p: {pcd, rpm, estaciones, salidas, cab:{D, plano, radio}, rodSup, rodInf (diámetros), desfase, arcoAlim, arcoEyec,
           arcoPreMain, h0 (separación de bordes de punta en el primer contacto), hmin (separación mínima), zDet (recuperación
           en matriz hasta el despegue, mm)} — todas en mm. */
    const o = { avisos: [] };
    const Rt = pos(p.pcd) ? p.pcd / 2 : null;
    o.v = Rt && pos(p.rpm) ? R(Math.PI * p.pcd * p.rpm / 60, 'calculado', 'v = π · PCD · n / 60') : VACIO('Faltan el diámetro de paso (PCD) y la velocidad de la torreta.');
    const v = o.v.v;
    o.paso = Rt && pos(p.estaciones) ? R(Math.PI * p.pcd / p.estaciones, 'calculado', 'paso = π · PCD / N') : VACIO('Faltan PCD y número de estaciones.');
    o.produccion = pos(p.estaciones) && pos(p.rpm) && pos(p.salidas) ? R(p.estaciones * p.rpm * 60 * p.salidas, 'calculado', 'comprimidos/h = N × n × 60 × salidas') : VACIO('Faltan estaciones, velocidad o salidas por vuelta.');
    o.vuelta = pos(p.rpm) ? R(60000 / p.rpm, 'calculado', 't = 60 / n') : VACIO('Falta la velocidad de la torreta.');
    const t = (arc, nombre) => (v && pos(arc) ? R(arc / v * 1000, 'calculado', 't = longitud de arco / v') : VACIO(v ? `Falta la longitud de arco de ${nombre} (plano de la comprimidora).` : o.v.motivo));
    o.tLlenado = t(p.arcoAlim, 'la abertura del alimentador');
    o.tEyeccion = t(p.arcoEyec, 'la leva de eyección');
    o.tPreMain = t(p.arcoPreMain, 'precompresión a compresión principal');
    const cab = p.cab || {};
    const off = esNum(p.desfase) ? p.desfase : 0;
    if (!v) { o.dwell = VACIO(o.v.motivo); return o; }
    if (!pos(cab.plano)) { o.dwell = VACIO('Falta el diámetro del plano de la cabeza del punzón (plano del tooling).'); return o; }
    const arcoPlano = 2 * Rt * Math.asin(Math.min(1, cab.plano / (2 * Rt)));
    const dw = arcoPlano - Math.abs(off);
    o.dwell = dw > 0 ? R(dw / v * 1000, 'calculado', 't = (2·Rt·arcsen[Lp/(2·Rt)] − |δ|) / v', ['neuhaus2007', 'tye2005'])
      : VACIO('Con ese desfase entre rodillos no hay permanencia común: los planos de las cabezas no coinciden bajo sus rodillos.');
    const faltaCab = !pos(cab.D) ? 'diámetro exterior de la cabeza' : !pos(cab.radio) ? 'radio de la cabeza' : !(cab.D > cab.plano) ? 'diámetro exterior mayor que el plano' : null;
    const faltaRod = !pos(p.rodSup) || !pos(p.rodInf) ? 'diámetros de los rodillos superior e inferior' : null;
    const faltaH = !pos(p.h0) || !pos(p.hmin) ? 'altura del lecho al entrar en el rodillo y separación mínima entre puntas' : null;
    const falta = [faltaCab, faltaRod, faltaH].filter(Boolean);
    const vac = VACIO('Falta: ' + falta.join('; ') + '.');
    o.consolidacion = o.descompresion = o.contacto = o.compresion = o.vpMedia = o.vpMax = vac;
    if (falta.length) return o;
    if (p.h0 <= p.hmin) { o.consolidacion = VACIO('La altura del lecho debe ser mayor que la separación mínima.'); return o; }
    const q = geoRodillos(p.rodSup / 2, p.rodInf / 2, Rt, cab, off);
    const need = p.h0 - p.hmin;
    const xFar = Math.min(q.aU, q.aL) - arcOf(Rt, Math.min(Rt * 0.99, q.Lf / 2 + q.sMax));
    if (q.zs(xFar) - q.zm < need) {
      o.consolidacion = VACIO('El primer contacto con el lecho ocurre antes de que la cabeza llegue al rodillo: la cota la fija la leva, que no se modela.');
      return o;
    }
    const xC = bisect(x => q.zs(x) - q.zm - need, xFar, q.pA);
    const cons = (q.pA - xC) / v;
    o.consolidacion = R(cons * 1000, 'calculado', 'arco desde el primer contacto hasta el inicio de la permanencia / v');
    o.vpMedia = R(need / cons, 'calculado', 'v = (h0 − hmin) / t_consolidación');
    o.vpMax = R(Math.abs(q.zs(xC) - q.zs(xC + 1e-4)) / 1e-4 * v, 'calculado', 'd(zsup + zinf)/dt en el primer contacto');
    o.compresion = R((cons + (q.pB - q.pA) / v) * 1000, 'calculado', 'consolidación + permanencia');
    let xD = null;
    if (esNum(p.zDet) && p.zDet >= 0) {
      const xOut = Math.max(q.aU, q.aL) + arcOf(Rt, Math.min(Rt * 0.99, q.Lf / 2 + q.sMax));
      xD = p.zDet === 0 ? q.pB : (q.zs(xOut) - q.zm > p.zDet ? bisect(x => p.zDet - (q.zs(x) - q.zm), q.pB, xOut) : null);
      o.descompresion = xD != null ? R((xD - q.pB) / v * 1000, 'calculado', 'arco desde el final de la permanencia hasta el despegue / v')
        : VACIO('El despegue ocurre fuera de la cúpula de la cabeza.');
    } else o.descompresion = VACIO('Falta la recuperación en matriz hasta el despegue (mm), medida con la comprimidora instrumentada.');
    o.contacto = o.descompresion.v != null ? R(o.compresion.v + o.descompresion.v, 'calculado', 'consolidación + permanencia + descompresión') : VACIO(o.descompresion.motivo);
    // perfil de desplazamiento de los punzones para el gráfico
    const xb = (xD != null ? xD : q.pB) + (q.pA - xC), xa = xC - 0.2 * (q.pA - xC);
    o.perfil = [];
    for (let i = 0; i <= 200; i++) {
      const x = xa + (xb - xa) * i / 200;
      o.perfil.push({ t: x / v * 1000, sep: p.hmin + q.zs(x) - q.zm, zU: q.zU(x), zL: q.zL(x) });
    }
    o.marcas = { tC: xC / v * 1000, tA: q.pA / v * 1000, tB: q.pB / v * 1000, tD: xD != null ? xD / v * 1000 : null };
    return o;
  }

  function prensa(p) {
    const o = {};
    o.vLin = pos(p.pcd) && pos(p.rpm) ? R(Math.PI * p.pcd * p.rpm / 60, 'calculado', 'v = π · PCD · n / 60') : VACIO('Faltan el diámetro de paso y la velocidad de la torreta.');
    o.dwell = o.vLin.v && pos(p.cabeza) ? R(p.cabeza / o.vLin.v * 1000, 'calculado', 't = diámetro plano de la cabeza / v (ms)') : VACIO('Falta el diámetro plano de la cabeza del punzón.');
    o.produccion = pos(p.estaciones) && pos(p.rpm) && pos(p.salidas) ? R(p.estaciones * p.rpm * 60 * p.salidas, 'calculado', 'comprimidos/h = estaciones × n × 60 × salidas por vuelta') : VACIO('Faltan estaciones, velocidad o salidas por vuelta.');
    return o;
  }

  /* ---------------- Distribución granulométrica (difracción láser) ----------------
     filas: [[x (µm, límite superior de la clase), q (% en volumen de la clase)], …] ordenadas por tamaño. El límite inferior de la
     primera clase sigue la progresión geométrica de la escala (x0 = x1²/x2). Percentiles x10, x50, x90 por interpolación lineal de
     la curva acumulada frente a log x (Ph. Eur. 2.9.31). Momentos en volumen sobre el tamaño medio geométrico de cada clase:
     D[4,3] = Σq·x̄ / Σq; D[3,2] = Σq / Σ(q/x̄) (ISO 9276-2). Span = (x90 − x10)/x50. Uniformidad = Σ q·|x50 − x̄| / (x50·Σq)
     (definición de los informes de difracción láser de Malvern Panalytical). */
  function psd(filas) {
    const f = (filas || []).filter(r => pos(r[0]) && esNum(r[1]) && r[1] >= 0).sort((a, b) => a[0] - b[0]);
    if (f.length < 3) return null;
    const tot = f.reduce((t, r) => t + r[1], 0);
    if (!(tot > 0)) return null;
    const lo = i => i === 0 ? f[0][0] * f[0][0] / f[1][0] : f[i - 1][0];
    const xm = f.map((r, i) => Math.sqrt(lo(i) * r[0]));
    const cum = []; let a = 0; f.forEach((r, i) => { cum.push([lo(i), a]); a += r[1] / tot * 100; }); cum.push([f[f.length - 1][0], 100]);
    const pct = p => { for (let i = 1; i < cum.length; i++) if (cum[i][1] >= p) { const [x0, c0] = cum[i - 1], [x1, c1] = cum[i]; return c1 > c0 ? Math.exp(Math.log(x0) + (Math.log(x1) - Math.log(x0)) * (p - c0) / (c1 - c0)) : x1; } return null; };
    const d10 = pct(10), d50 = pct(50), d90 = pct(90);
    const d43 = f.reduce((t, r, i) => t + r[1] * xm[i], 0) / tot, d32 = tot / f.reduce((t, r, i) => t + r[1] / xm[i], 0);
    const unif = f.reduce((t, r, i) => t + r[1] * Math.abs(d50 - xm[i]), 0) / (d50 * tot);
    return { d10, d50, d90, d43, d32, span: (d90 - d10) / d50, unif, sumaQ: tot, cum };
  }

  /* ---------------- Capa: presión, fracción sólida, espesor y resistencia ----------------
     Volumen del sólido: m/ρt (mg ÷ g/cm³ = mm³). Volumen del comprimido = Vsólido / D.
     Altura de banda = (V − volumen de las copas que delimita esta capa) / área. */
  function capa(o) {
    // o: {g, masa, rhoT, modo:'fuerza'|'sf', F (kN), SF, heckel, er, rd, copas (0,1,2), etiqueta}
    const r = { avisos: [] };
    const g = o.g;
    if (!g || !g.ok) { r.P = VACIO('Falta la geometría del tooling.'); return r; }
    if (o.modo === 'sf') {
      r.SFin = pos(o.SF) && o.SF < 1 ? R(o.SF, 'usuario', 'Fracción sólida objetivo (dato de diseño)') : VACIO('Falta la fracción sólida objetivo.');
      r.P = r.SFin.v ? heckelP(o.SF, o.heckel) : VACIO('Falta la fracción sólida objetivo.');
      r.F = r.P.v ? R(r.P.v * g.A / 1000, 'calculado', 'F = P · A') : VACIO(r.P.motivo);
    } else {
      r.F = pos(o.F) ? R(o.F, 'usuario', 'Fuerza de compresión') : VACIO('Falta la fuerza de compresión.');
      r.P = r.F.v ? R(o.F * 1000 / g.A, 'calculado', 'P = F / A (área proyectada de la cara)') : VACIO('Falta la fuerza de compresión.');
      r.SFin = r.P.v ? heckelSF(r.P.v, o.heckel) : VACIO(r.P.motivo);
    }
    /* Sin Heckel de la mezcla, pero con ensayos de los componentes puros: predicción por reglas de mezcla publicadas.
       Los ensayos son de comprimidos expulsados, así que la porosidad prevista es fuera de matriz. */
    if (!o.heckel && o.pred && o.modo !== 'sf') {
      const vC = (o.copas || 0) * g.Vc;
      r.SFin = VACIO('La regla de mezcla se basa en comprimidos expulsados: no da la fracción sólida bajo carga.');
      r.bandaIn = VACIO(r.SFin.motivo);
      const e = r.P.v ? porosidadMezcla(r.P.v, o.pred) : VACIO(r.P.motivo);
      r.SFout = e.v != null ? R(1 - e.v, 'calculado', 'D = 1 − ε_mix (regla de Reynolds et al., 2017)', e.ref) : e;
      if (r.SFout.v && pos(o.masa) && pos(o.rhoT)) { const b = (o.masa / o.rhoT / r.SFout.v - vC) / g.A; r.bandaOut = b > 0 ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas.'); }
      else r.bandaOut = VACIO(r.SFout.motivo || 'Faltan masa o densidad verdadera.');
      r.sigma = e.v != null ? (o.rd ? rdSigma(e.v, o.rd) : tsMezclaBinaria(e.v, o.pred)) : VACIO(e.motivo); // ajuste RD medido de la mezcla: prioridad sobre la predicción
      if (r.sigma.aviso) r.avisos.push(r.sigma.aviso);
      return r;
    }
    /* Fracción sólida objetivo con predicción por componentes: se invierte ε_mix(P) por bisección dentro del intervalo
       de presión ensayado en todos los componentes (sin extrapolar). La fracción sólida objetivo es la del comprimido expulsado. */
    if (!o.heckel && o.pred && o.modo === 'sf') {
      const vC = (o.copas || 0) * g.Vc;
      r.SFin = VACIO('La regla de mezcla se basa en comprimidos expulsados: no da la fracción sólida bajo carga.');
      r.bandaIn = VACIO(r.SFin.motivo);
      const inv = presionMezclaParaSF(o.SF, o.pred);
      r.P = inv.P; r.F = r.P.v ? R(r.P.v * g.A / 1000, 'calculado', 'F = P · A') : VACIO(r.P.motivo);
      r.SFout = r.P.v ? R(o.SF, 'usuario', 'Fracción sólida objetivo del comprimido expulsado (dato de diseño)') : VACIO(r.P.motivo);
      if (r.SFout.v && pos(o.masa) && pos(o.rhoT)) { const b = (o.masa / o.rhoT / r.SFout.v - vC) / g.A; r.bandaOut = b > 0 ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas.'); }
      else r.bandaOut = VACIO(r.SFout.motivo || 'Faltan masa o densidad verdadera.');
      r.sigma = r.P.v ? (o.rd ? rdSigma(1 - o.SF, o.rd) : tsMezclaBinaria(1 - o.SF, o.pred)) : VACIO(r.P.motivo);
      if (r.sigma.aviso) r.avisos.push(r.sigma.aviso);
      return r;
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
    const real = n === 1 ? (S.real || {}) : {};
    const masaDe = c => n === 1 && pos(real.peso) ? real.peso : c.masa;
    const calc = F => capas.map((c, i) => {
      const mz = mezcla(c.comps);
      const rhoT = pos(c.rhoTmedida) ? c.rhoTmedida : mz.rhoT.v;
      const copas = n === 1 ? 2 : (i === 0 || i === n - 1 ? 1 : 0);
      const r = capa({ g, masa: masaDe(c), rhoT, modo: S.modo === 'posicion' ? 'fuerza' : S.modo, F, SF: c.SF, heckel: c.heckel, er: c.er, rd: c.rd, copas, pred: c.pred });
      r.mezcla = mz; r.rhoT = pos(c.rhoTmedida) ? R(c.rhoTmedida, 'medido', 'Densidad verdadera medida de la mezcla') : mz.rhoT;
      r.flujo = flujo(c.rhoB, c.rhoTap);
      r.nombre = c.nombre || `Capa ${i + 1}`;
      return r;
    });
    let Fuso = S.F;
    if (S.modo === 'posicion') {
      /* Posición de los punzones definida: la separación entre los bordes de las puntas en el punto de máxima penetración
         fija la altura de banda en matriz. Se busca la fuerza con la que la suma de las alturas de banda previstas en matriz
         (Heckel en matriz) es igual a esa separación; en monocapa con curva fuera de matriz, la separación se pasa a altura
         fuera de matriz con la recuperación elástica medida, h_fuera = h_dentro·(1 + ER/100) (Zakowiecki et al., 2025). */
      out.Fprev = buscarFuerzaPosicion(S, g, calc, n);
      Fuso = out.Fprev.v;
    }
    if (pos(real.F)) Fuso = real.F;
    out.capas = calc(Fuso);
    if (S.modo === 'posicion' || pos(real.F)) out.capas.forEach(r => {
      if (pos(real.F)) { r.F = R(real.F, 'medido', 'Fuerza de compresión medida (dato real)'); if (S.modo === 'posicion') r.Fprev = out.Fprev; }
      else if (out.Fprev.v) r.F = R(out.Fprev.v, 'calculado', 'Fuerza con la que la altura de banda prevista es igual a la separación entre puntas indicada', r.SFin && r.SFin.ref);
      else { r.F = out.Fprev; r.P = VACIO(out.Fprev.motivo); }
    });
    if (S.modo === 'posicion' && n === 1 && g.ok && pos(S.hIn) && out.capas[0]) {
      const r = out.capas[0], m = masaDe(capas[0]), rt = r.rhoT && r.rhoT.v;
      r.bandaIn = R(S.hIn, 'usuario', 'Separación entre puntas en compresión principal');
      if (pos(m) && pos(rt)) { const D = m / rt / (g.A * S.hIn + 2 * g.Vc); r.SFin = D < 1 ? R(D, 'calculado', 'D = m/(ρt·(A·h + 2·Vcopa)) con la separación entre puntas') : VACIO('Con esa separación entre puntas la fracción sólida en matriz superaría 1: el peso no cabe.'); }
    }
    if (S.modo === 'posicion' && !pos(real.F) && !out.Fprev.v) out.capas.forEach(r => { ['SFout', 'bandaOut', 'sigma'].forEach(k => { r[k] = VACIO(out.Fprev.motivo); }); });
    // Espesor real medido (monocapa): manda sobre el previsto en la fracción sólida y la resistencia del comprimido.
    if (n === 1 && pos(real.espesor) && g.ok && out.capas[0]) {
      const r = out.capas[0], c = capas[0], b = real.espesor - 2 * g.c;
      if (b > 0 && pos(masaDe(c)) && r.rhoT && pos(r.rhoT.v)) {
        r.bandaOut = R(b, 'medido', 'Espesor medido − 2 × profundidad de copa');
        const D = masaDe(c) / r.rhoT.v / (g.A * b + 2 * g.Vc);
        r.SFout = R(D, 'calculado', 'D = m/(ρt·V) con el espesor medido');
        r.sigma = c.rd ? rdSigma(1 - D, c.rd) : c.pred ? tsMezclaBinaria(1 - D, c.pred) : VACIO('Sin ajuste de Ryshkewitch–Duckworth medido ni curvas publicadas para la resistencia.');
      }
    }
    const bIn = out.capas.map(r => r.bandaIn && r.bandaIn.v), bOut = out.capas.map(r => r.bandaOut && r.bandaOut.v);
    out.bandaIn = bIn.every(pos) ? R(bIn.reduce((s, x) => s + x, 0), 'calculado', 'Σ alturas de banda de las capas') : VACIO('Falta la altura de alguna capa.');
    out.bandaOut = bOut.every(pos) ? R(bOut.reduce((s, x) => s + x, 0), 'calculado', 'Σ alturas de banda fuera de matriz') : VACIO('Falta la altura fuera de matriz de alguna capa.');
    out.espesor = out.bandaOut.v && g.ok ? R(out.bandaOut.v + 2 * g.c, 'calculado', 'banda + 2 × profundidad de copa') : VACIO(out.bandaOut.motivo || 'Falta la geometría.');
    out.masa = n === 1 && pos(real.peso) ? R(real.peso, 'medido', 'Peso medio medido (dato real)') : capas.every(c => pos(c.masa)) ? R(capas.reduce((s, c) => s + c.masa, 0), 'usuario', 'Σ masas de las capas') : VACIO('Falta la masa de alguna capa.');
    // Resistencia del comprimido: solo monocapa (en multicapa la rotura depende de la interfase, sin modelo publicado aplicable).
    if (n === 1 && out.capas[0] && out.capas[0].sigma && out.capas[0].sigma.v && out.bandaOut.v) {
      out.rotura = fuerzaRotura(out.capas[0].sigma.v, g, out.espesor.v, out.bandaOut.v);
    } else if (n > 1) out.rotura = VACIO('En comprimidos multicapa la resistencia depende de la adhesión entre capas; no existe un modelo publicado validado para predecirla. Introduzca el valor medido en el análisis de datos.');
    else out.rotura = VACIO(out.capas[0] ? (out.capas[0].sigma && out.capas[0].sigma.motivo) || 'Falta la resistencia a la tracción.' : 'Sin capas.');
    return out;
  }

  /* Fuerza que corresponde a una separación entre puntas: barrido logarítmico de la fuerza (0,05–200 kN) solo con los puntos
     en que todas las capas tienen predicción válida (dentro del intervalo de sus ajustes) y bisección en el tramo que contiene
     la solución. La altura de banda disminuye con la fuerza. */
  function buscarFuerzaPosicion(S, g, calc, n) {
    if (!g.ok) return VACIO('Falta la geometría del tooling.');
    if (!pos(S.hIn)) return VACIO('Falta la separación entre puntas en la compresión principal.');
    const c0 = (S.capas || [])[0] || {};
    const altura = F => {
      const cs = calc(F);
      const bi = cs.map(r => r.bandaIn && r.bandaIn.v);
      if (bi.every(pos)) return bi.reduce((a, b) => a + b, 0) - S.hIn;
      if (n === 1 && cs[0].bandaOut && pos(cs[0].bandaOut.v) && esNum(c0.er) && c0.er >= 0) return cs[0].bandaOut.v - ((S.hIn + 2 * g.c) * (1 + c0.er / 100) - 2 * g.c);
      return null;
    };
    const pts = []; for (let i = 0; i <= 160; i++) { const F = 0.05 * Math.pow(4000, i / 160), v = altura(F); if (v != null) pts.push([F, v]); }
    if (!pts.length) {
      const cs = calc(10), r = cs[0] || {};
      const sinIn = !(r.bandaIn && r.bandaIn.v != null) && r.bandaOut && r.bandaOut.v != null;
      return VACIO(sinIn ? (n === 1 ? 'Las curvas disponibles son fuera de matriz: para pasar la separación entre puntas a altura del comprimido falta la recuperación elástica medida (paso 6), o un Heckel en matriz medido en el registro de la comprimidora.' : 'En multicapa se necesita el Heckel en matriz de cada capa (registro de la comprimidora, paso 5).') : ((r.bandaIn && r.bandaIn.motivo) || (r.bandaOut && r.bandaOut.motivo) || 'Sin curva de compactación aplicable.'));
    }
    for (let i = 1; i < pts.length; i++) {
      const [Fa, va] = pts[i - 1], [Fb, vb] = pts[i];
      if (va >= 0 && vb <= 0 && Fb / Fa < 1.2) {
        let a = Fa, b = Fb; for (let k = 0; k < 50; k++) { const m = Math.sqrt(a * b), vm = altura(m); if (vm == null) break; if (vm > 0) a = m; else b = m; }
        return R(Math.sqrt(a * b), 'calculado', 'Fuerza con la que la altura de banda prevista es igual a la separación entre puntas indicada');
      }
    }
    const hMax = Math.max(...pts.map(p => p[1])) + S.hIn, hMin = Math.min(...pts.map(p => p[1])) + S.hIn;
    return VACIO(`Con esa separación entre puntas la presión queda fuera del intervalo válido de las curvas de compactación (altura alcanzable entre ${hMin.toFixed(3).replace('.', ',')} y ${hMax.toFixed(3).replace('.', ',')} mm).`);
  }

  /* Comprimido con núcleo (tablet-in-tablet): balance de volumen y de peso exacto. La distribución de presión entre núcleo y
     cubierta no tiene modelo publicado aplicable: no se predicen presiones ni resistencias, solo volúmenes y masas para
     fracciones sólidas objetivo dadas por el usuario. */
  function tabletInTablet(S, g, out) {
    const gn = geometria(S.utillajeNucleo || {});
    out.gNucleo = gn;
    out.supuestos.push('Tablet-in-tablet: solo balance de volumen y de peso. Las presiones locales en núcleo y cubierta no se predicen (sin modelo publicado validado).');
    const [cn, cc] = [S.capas[0] || {}, S.capas[1] || {}];
    const mzN = mezcla(cn.comps), mzC = mezcla(cc.comps);
    const rN = pos(cn.rhoTmedida) ? cn.rhoTmedida : mzN.rhoT.v, rC = pos(cc.rhoTmedida) ? cc.rhoTmedida : mzC.rhoT.v;
    const r = {};
    r.mezclaNucleo = mzN; r.mezclaCubierta = mzC;
    if (!g.ok || !gn.ok) { r.vTotal = VACIO('Falta la geometría del tooling exterior o del núcleo.'); out.tit = r; return out; }
    if (gn.W >= g.W || gn.L >= g.L) out.avisos.push('El núcleo debe ser menor que el tooling exterior en planta.');
    // núcleo: volumen a partir de su masa y su fracción sólida (objetivo o de Heckel a su fuerza)
    const capN = capa({ g: gn, masa: cn.masa, rhoT: rN, modo: S.modo, F: S.Fnucleo, SF: cn.SF, heckel: cn.heckel, er: cn.er, rd: cn.rd, copas: 2, pred: cn.pred });
    r.nucleo = capN;
    const SFn = capN.SFout.v || null;
    r.vNucleo = SFn && pos(cn.masa) && pos(rN) ? R(cn.masa / rN / SFn, 'calculado', 'V = m/(ρt·D)') : VACIO('Faltan peso, densidad verdadera o fracción sólida del núcleo (fuera de matriz).');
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
  // Fórmula tal como la transcribe Mohylyuk et al. (2025, ec. 2); es la que reproduce los SRS de la hoja de CMAs.
  // El denominador del artículo original de Roberts y Rowe (1985) no se ha podido comprobar.
  function srs(PyLenta, PyRapida) {
    if (!pos(PyLenta) || !pos(PyRapida)) return VACIO('Faltan Py a velocidad lenta y rápida.');
    return R((PyRapida - PyLenta) / PyLenta * 100, 'calculado', 'SRS = (Py,rápida − Py,lenta)/Py,lenta × 100', ['roberts1985', 'mohylyuk2025']);
  }

  /* ---------------- Predicción de la mezcla desde sus componentes ----------------
     Porosidad: Gurnham modificado por componente, ε_i(P) = −(1/K_i)·ln(P/P0_i), y regla de Reynolds et al. (2017):
     ε_mix(P) = Σ δi·ε_i(P), δi = [xi/((1 − ε_i)ρi)] / Σ [xj/((1 − ε_j)ρj)] (transcritas en Corrigan et al., 2024, ec. 3, 6 y 7).
     Resistencia: modelo de 4.º orden de Valekar y Buckner (2025, ec. 4 y 5) para mezclas binarias, con σ de cada componente
     puro (Ryshkewitch–Duckworth) a la porosidad de la mezcla. Validez publicada: porosidad 0,09–0,39; partículas de 90–250 µm
     de tamaño y forma similares. Con DCPA los autores recomiendan otra regla (J Pharm Sci 2025), que no se aplica aquí. */
  /* Presión de eyección: Pej = Fej / (π·d·h) (Mohylyuk et al., 2025, ec. 5). Es la fuerza dividida por el área de contacto
     con la pared de la matriz; para formas no redondas esa área es perímetro × altura de banda (misma definición, geometría exacta). */
  function presionEyeccion(Fej, g, W) {
    if (!pos(Fej)) return VACIO('Falta la fuerza de eyección medida.');
    if (!g || !g.ok || !pos(W)) return VACIO('Faltan la geometría o la altura de banda.');
    return R(Fej / (g.per * W), 'calculado', g.redonda ? 'Pej = Fej / (π·D·h)' : 'Pej = Fej / (perímetro·h), área de contacto con la pared', ['mohylyuk2025']);
  }

  /* Riesgos de incidencias de proceso. Solo se compara con un número cuando existe un criterio publicado;
     si no existe, se dice, y no se inventa un índice. */
  function riesgos(d) {
    const L = [], f = (x, n) => x.toFixed(n).replace('.', ',');
    const it = (incidencia, estado, valor, umbral, texto, ref, num) => L.push(Object.assign({ incidencia, estado, valor, umbral, texto, ref: ref || [] }, num || {}));
    // Resistencia mecánica
    if (d.sigma != null) it('Resistencia insuficiente (rotura, friabilidad)', d.sigma >= 1.7 ? 'ok' : 'riesgo', `σt ${f(d.sigma, 2)} MPa`, 'σt ≥ 1,7 MPa',
      'Resistencia a la tracción prevista a la presión de trabajo frente al criterio de procesado industrial.', ['zakowiecki2025'], { num: d.sigma, lim: 1.7, sentido: 'min', unidad: 'MPa', eje: 'σt (MPa)' });
    else it('Resistencia insuficiente (rotura, friabilidad)', 'falta', '—', 'σt ≥ 1,7 MPa', d.sigmaMotivo || 'Sin resistencia a la tracción prevista.', ['zakowiecki2025']);
    if (d.friab != null) it('Friabilidad > 1 %', d.friab <= 1 ? 'ok' : 'riesgo', `${f(d.friab, 2)} % (medida)`, '≤ 1,0 %', 'Friabilidad medida frente al criterio de la Ph. Eur. 2.9.7.', ['pheur297'], { num: d.friab, lim: 1, sentido: 'max', unidad: '%' });
    else it('Friabilidad > 1 %', 'sin criterio', '—', 'TBI ≤ 150 (Gong y Sun, 2015)', 'La fórmula exacta del TBI no se ha verificado en el original: no se calcula. Mida la friabilidad (Ph. Eur. 2.9.7 / USP <1216>).', ['gong2015', 'paul2017fr']);
    // Eyección
    const pe = (d.eyeccion || []).filter(x => x.pej != null);
    if (pe.length) {
      const mx = pe.reduce((a, b) => (b.pej > a.pej ? b : a));
      it('Eyección difícil (adherencia a la pared, desgaste, defectos)', mx.pej < 3 ? 'ok' : 'riesgo', `Pej máx. ${f(mx.pej, 2)} MPa (a ${f(mx.P, 0)} MPa)`, 'Pej < 3 MPa', 'Presión de eyección medida frente al límite recomendado. Criterio leído en cita secundaria (Mohylyuk et al., 2025).', ['polak2024', 'mohylyuk2025'], { num: mx.pej, lim: 3, sentido: 'max', unidad: 'MPa', eje: 'Pej (MPa)' });
      const ord = pe.slice().sort((a, b) => a.P - b.P);
      const caida = ord.findIndex((x, i) => i > 0 && x.pej < ord[i - 1].pej);
      if (caida > 0) it('Laminación o grieta interna', 'aviso', `Pej baja de ${f(ord[caida - 1].pej, 2)} a ${f(ord[caida].pej, 2)} MPa (${f(ord[caida - 1].P, 0)} → ${f(ord[caida].P, 0)} MPa)`, 'caída de Pej al subir la presión (señal cualitativa)', 'Kim et al. (2024) describen esa caída como síntoma previo a la deslaminación en bicapas; sus valores son de su producto, no un umbral general. Revise esos comprimidos.', ['kim2024']);
    } else it('Eyección difícil (adherencia a la pared, desgaste, defectos)', 'falta', '—', 'Pej < 3 MPa', 'Falta la fuerza de eyección en el ensayo de comprimidos (paso 6).', ['polak2024', 'mohylyuk2025']);
    // Flujo
    if (d.ci != null) it('Llenado irregular (variación de peso)', 'sin criterio', `Carr ${f(d.ci, 1)} % («${d.clase}»)`, 'sin límite publicado', 'USP <1174> clasifica el flujo, pero no fija un límite de aceptación para la compresión.', ['usp1174']);
    else it('Llenado irregular (variación de peso)', 'falta', '—', 'sin límite publicado', 'Faltan las densidades aparente y compactada medidas.', ['usp1174']);
    // Velocidad
    if (d.srs != null) it('Pérdida de resistencia al subir la velocidad', 'sin criterio', `SRS ${f(d.srs, 1)} %`, 'sin umbral publicado verificado', 'Roberts y Rowe (1985): los materiales plásticos aumentan Py con la velocidad y los que fragmentan apenas cambian. Compare con los tiempos de permanencia y consolidación del paso 5.', ['roberts1985', 'mohylyuk2025']);
    else it('Pérdida de resistencia al subir la velocidad', 'falta', '—', 'sin umbral publicado verificado', 'Faltan Py a dos velocidades (SRS, paso 6).', ['roberts1985']);
    // Sin criterio publicado
    it('Capping (decapado)', 'sin criterio', d.erIn != null ? `ER en matriz ${f(d.erIn, 1)} %` : '—', 'árbol de decisión de Meynard et al. (2022): umbrales no accesibles', 'Los parámetros únicos e índices de la literatura no predijeron el capping. El árbol usa energía plástica por volumen, recuperación elástica en matriz y presión residual en la pared, medidas en simulador de compactación. La razón entre resistencia al cizallamiento y resistencia diametral fue menor en las formulaciones con capping (Mazel et al., 2017).', ['meynard2022', 'mazel2017']);
    it('Laminación por aire atrapado', 'sin criterio', '—', 'sin umbral numérico publicado', 'Mazel et al. (2015): el aire atrapado puede causar laminación y la presión de laminación baja al aumentar el espesor del compacto.', ['mazel2015']);
    it('Adherencia a los punzones (sticking)', 'sin criterio', d.si != null ? `SI ${f(d.si, 3)}` : '—', 'sin umbral publicado: el SI ordena formulaciones y metales (mayor SI, mayor propensión)', d.si != null ? 'SI = ángulo de fricción con la pared / ángulo cinemático de fricción interna. Parekh et al. (2026) y Patel y Dave (2021) validan el orden que predice el SI con ensayos de compresión; no fijan un valor límite. Compare formulaciones o aceros con el mismo método.' : 'Mida los ángulos de fricción con la pared y de fricción interna (paso 6) para calcular el índice de adherencia SI. Paul et al. (2017) modelan la cantidad adherida frente al número de compresiones.', ['parekh2026', 'patel2021st', 'paul2017st']);
    if (d.multicapa) it('Separación de capas (bicapa, tricapa)', 'sin criterio', '—', 'sin criterio publicado verificado', 'Mida la resistencia axial de la interfase y vigile la presión de eyección (Kim et al., 2024).', ['kim2024']);
    return L;
  }

  function ajusteGurnham(P, eps) {
    const xs = [], ys = [];
    P.forEach((p, i) => { if (p > 0 && eps[i] > 0 && eps[i] < 1) { xs.push(Math.log(p)); ys.push(eps[i]); } });
    const r = regresion(xs, ys);
    if (!r || r.m >= 0) return null;
    const K = -1 / r.m;
    return { K, P0: Math.exp(r.b * K), r2: r.r2, n: r.n, Pmin: Math.exp(Math.min(...xs)), Pmax: Math.exp(Math.max(...xs)) };
  }
  /* Curva de porosidad de un componente puro (comprimido expulsado): ajuste de Gurnham de su propio ensayo o, si no lo hay,
     Heckel publicado del grado (ln(1/ε) = P/Py + A, comprimidos expulsados) dentro de su intervalo de ajuste. */
  function curvaComp(c) {
    if (c.gur && pos(c.gur.K) && pos(c.gur.P0)) return { eps: P => -Math.log(P / c.gur.P0) / c.gur.K, Pmin: c.gur.Pmin, Pmax: c.gur.Pmax, ref: [] };
    if (c.hk && pos(c.hk.Py) && esNum(c.hk.A)) return { eps: P => Math.exp(-(P / c.hk.Py + c.hk.A)), Pmin: c.hk.Pmin, Pmax: c.hk.Pmax, ref: ['heckel1961'].concat(c.hk.ref ? [c.hk.ref] : []) };
    return null;
  }
  function faltanCurvas(cs) {
    const falta = cs.filter(c => !curvaComp(c) || !pos(c.rhoT)).map(c => c.nombre);
    return falta.length ? 'Sin curva de compactación publicada ni ensayo propio (o sin densidad verdadera) de: ' + falta.join(', ') + '.' : null;
  }
  function porosidadMezcla(P, comps) {
    // comps: [{nombre, w (% masa), rhoT, gur:{K, P0, Pmin, Pmax} | hk:{Py, A, Pmin, Pmax, ref}}]
    const cs = (comps || []).filter(c => pos(c.w));
    if (!cs.length) return VACIO('Sin componentes.');
    const fm = faltanCurvas(cs);
    if (fm) return VACIO(fm);
    const cu = cs.map(curvaComp);
    const fuera = cs.filter((c, i) => !enIntervalo(P, cu[i].Pmin, cu[i].Pmax)).map(c => c.nombre);
    if (fuera.length) return VACIO(`La presión (${P.toFixed(0)} MPa) está fuera del intervalo publicado o ensayado de: ${fuera.join(', ')}.`);
    const ei = cu.map(k => k.eps(P));
    if (ei.some(e => !(e > 0 && e < 1))) return VACIO('Con esas curvas la porosidad de algún componente sale de 0–1 a esta presión.');
    const vi = cs.map((c, i) => c.w / ((1 - ei[i]) * c.rhoT)), sv = vi.reduce((a, b) => a + b, 0);
    const eps = vi.reduce((a, v, i) => a + v / sv * ei[i], 0);
    const refs = [...new Set(['reynolds2017', 'corrigan2024'].concat(...cu.map(k => k.ref)))];
    return R(eps, 'calculado', cs.length > 1 ? 'ε_mix = Σ δi·εi(P), δi fracción de volumen de sólido; εi de la curva de cada componente' : 'ε(P) de la curva del material', refs);
  }
  function intervaloComun(comps) {
    const cs = (comps || []).filter(c => pos(c.w)), cu = cs.map(curvaComp);
    if (!cs.length || cu.some(k => !k)) return null;
    const a = Math.max(...cu.map(k => k.Pmin)), b = Math.min(...cu.map(k => k.Pmax));
    return a < b ? { a, b } : null;
  }
  function presionMezclaParaSF(SF, comps) {
    if (!(pos(SF) && SF < 1)) return { P: VACIO('Falta la fracción sólida objetivo.') };
    const cs = (comps || []).filter(c => pos(c.w));
    if (!cs.length) return { P: VACIO('Sin componentes.') };
    const fm = faltanCurvas(cs);
    if (fm) return { P: VACIO(fm) };
    const iv = intervaloComun(cs);
    if (!iv) return { P: VACIO('Los intervalos de presión de las curvas de los componentes no se solapan.') };
    const { a, b } = iv;
    const eps = P => porosidadMezcla(P, cs).v;
    const ea = eps(a), eb = eps(b), objetivo = 1 - SF;
    if (ea == null || eb == null) return { P: VACIO('Con esas curvas la porosidad de algún componente sale de 0–1 dentro del intervalo común.') };
    const f = x => x.toFixed(3).replace('.', ',');
    if (objetivo > ea || objetivo < eb) return { P: VACIO(`La fracción sólida ${f(SF)} no se alcanza dentro del intervalo común de las curvas (${a.toFixed(0)}–${b.toFixed(0)} MPa: D de ${f(1 - ea)} a ${f(1 - eb)}).`) };
    const P = bisect(x => eps(x) - objetivo, a, b);
    return { P: R(P, 'calculado', 'P tal que 1 − ε_mix(P) = D objetivo (bisección dentro del intervalo común)', porosidadMezcla(P, cs).ref) };
  }
  /* ---------------- Análisis de datos de compresión (modo manual) ----------------
     Cada fila es un comprimido monocapa hecho con el tooling indicado (dos copas). Entradas medibles:
     v ('lenta'|'rapida'), F (kN, fuerza máxima), tIn (mm, espesor mínimo en matriz = separación mínima entre las puntas
     de los punzones), m (mg), tOut (mm, espesor tras la expulsión), Frot (N), Fej (N). Nada se rellena por defecto. */
  function analisisCompresion(o) {
    const g = o.g, rhoT = o.rhoT, out = { filas: [], avisos: [] };
    if (!g || !g.ok) { out.motivo = 'Falta la geometría del tooling.'; return out; }
    if (!pos(rhoT)) { out.motivo = 'Falta la densidad verdadera.'; return out; }
    const vol = t => { const W = t - 2 * g.c; return W > 0 ? { W, V: g.A * W + 2 * g.Vc } : null; };
    (o.filas || []).forEach(f => {
      const r = { v: f.v };
      r.P = pos(f.F) ? R(f.F * 1000 / g.A, 'calculado', 'P = F / A') : VACIO('Falta la fuerza.');
      const vi = pos(f.tIn) ? vol(f.tIn) : null, vo = pos(f.tOut) ? vol(f.tOut) : null;
      r.SFin = vi && pos(f.m) ? R(f.m / rhoT / vi.V, 'calculado', 'D = m/(ρt·(A·h + 2·Vcopa)), h = t − 2c') : VACIO(!pos(f.m) ? 'Falta el peso individual.' : 'Falta el espesor mínimo en matriz.');
      r.SFout = vo && pos(f.m) ? R(f.m / rhoT / vo.V, 'calculado', 'D = m/(ρt·(A·h + 2·Vcopa)), h = t − 2c') : VACIO(!pos(f.m) ? 'Falta el peso individual.' : 'Falta el espesor del comprimido expulsado.');
      r.eps = r.SFout.v != null ? R(1 - r.SFout.v, 'calculado', 'ε = 1 − D') : VACIO(r.SFout.motivo);
      r.ER = pos(f.tIn) && pos(f.tOut) ? R((f.tOut - f.tIn) / f.tIn * 100, 'calculado', 'ER = (t_fuera − t_dentro)/t_dentro × 100', ['zakowiecki2025']) : VACIO('Faltan los espesores en matriz y fuera de matriz.');
      r.sigma = vo && pos(f.Frot) ? tensionDesdeFuerza(f.Frot, g, f.tOut, vo.W) : VACIO(!pos(f.Frot) ? 'Falta la fuerza de rotura.' : 'Falta el espesor del comprimido expulsado.');
      r.Pej = vo ? presionEyeccion(f.Fej, g, vo.W) : VACIO('Falta el espesor del comprimido expulsado.');
      out.filas.push(r);
    });
    const heck = v => {
      const fs = out.filas.filter(r => r.v === v && r.P.v);
      const enM = fs.filter(r => r.SFin.v != null), fuera = fs.filter(r => r.SFout.v != null);
      const usa = enM.length >= 3 ? { tipo: 'en matriz', fs: enM, D: r => r.SFin.v } : { tipo: 'fuera de matriz', fs: fuera, D: r => r.SFout.v };
      const a = ajusteHeckel(usa.fs.map(r => r.P.v), usa.fs.map(usa.D));
      return a ? Object.assign(a, { tipo: usa.tipo }) : null;
    };
    out.heckelLenta = heck('lenta'); out.heckelRapida = heck('rapida');
    if (out.heckelLenta && out.heckelRapida && out.heckelLenta.tipo !== out.heckelRapida.tipo) out.avisos.push('Los Heckel lento y rápido no son del mismo tipo (en matriz y fuera de matriz): el SRS no es comparable.');
    out.SRS = out.heckelLenta && out.heckelRapida && out.heckelLenta.tipo === out.heckelRapida.tipo ? srs(out.heckelLenta.Py, out.heckelRapida.Py) : VACIO('Se necesitan al menos 3 comprimidos a velocidad lenta y 3 a velocidad rápida.');
    const ok = out.filas.filter(r => r.eps.v != null && r.sigma.v != null);
    out.rd = ajusteRD(ok.map(r => r.eps.v), ok.map(r => r.sigma.v));
    return out;
  }

  /* Tiempos a partir de un perfil registrado: columnas t (ms), F (kN) y, opcional, separación entre punzones (mm).
     Contacto: primer y último registro con F > umbral (umbral = 0 si no se indica; la línea base debe estar a cero).
     Consolidación: del inicio del contacto a Fmax. Descompresión: de Fmax al fin del contacto.
     Permanencia (dwell): intervalo en que la separación registrada es la mínima (tolerancia: media resolución del propio
     registro, menor diferencia no nula entre valores distintos). Definiciones de Muñoz-Ruiz et al. (1992) aplicadas a datos medidos. */
  function perfilCompresion(filas, umbral) {
    const d = (filas || []).filter(f => f.length >= 2 && esNum(f[0]) && esNum(f[1])).sort((a, b) => a[0] - b[0]);
    if (d.length < 5) return { motivo: 'Se necesitan al menos 5 registros (t, F).' };
    const u = esNum(umbral) ? umbral : 0;
    const iC = d.findIndex(f => f[1] > u), jC = d.length - 1 - [...d].reverse().findIndex(f => f[1] > u);
    if (iC < 0) return { motivo: 'Ningún registro supera el umbral de fuerza.' };
    let iM = iC; for (let i = iC; i <= jC; i++) if (d[i][1] > d[iM][1]) iM = i;
    const out = {
      Fmax: R(d[iM][1], 'medido', 'Fuerza máxima registrada'), tFmax: d[iM][0],
      contacto: R(d[jC][0] - d[iC][0], 'calculado', 'último − primer registro con F > umbral'),
      consolidacion: R(d[iM][0] - d[iC][0], 'calculado', 't(Fmax) − inicio del contacto', ['munozruiz1992']),
      descompresion: R(d[jC][0] - d[iM][0], 'calculado', 'fin del contacto − t(Fmax)'),
      umbral: u, n: d.length, t0: d[iC][0], t1: d[jC][0]
    };
    const conS = d.filter(f => f.length >= 3 && esNum(f[2]));
    if (conS.length >= 5) {
      const sMin = Math.min(...conS.map(f => f[2]));
      const vals = [...new Set(conS.map(f => f[2]))].sort((a, b) => a - b);
      let res = Infinity; for (let i = 1; i < vals.length; i++) res = Math.min(res, vals[i] - vals[i - 1]);
      if (!Number.isFinite(res)) res = 0;
      const en = conS.filter(f => f[2] <= sMin + res * 0.5);
      out.sMin = R(sMin, 'medido', 'Separación mínima registrada entre punzones (espesor mínimo en matriz)');
      out.dwell = R(en[en.length - 1][0] - en[0][0], 'calculado', `intervalo en que la separación registrada es la mínima (resolución del registro ${res > 0 ? res.toPrecision(3).replace('.', ',') : '—'} mm)`, ['munozruiz1992']);
      out.tDwell = [en[0][0], en[en.length - 1][0]];
    } else out.dwell = VACIO('Sin columna de separación entre punzones: el tiempo de permanencia necesita la posición.');
    out.d = d;
    return out;
  }
  /* Registro de la comprimidora instrumentada o del simulador de compactación (un ciclo, un comprimido).
     Columnas: t (ms), posición del punzón superior (mm), posición del punzón inferior (mm), fuerza superior (kN) y, opcional,
     fuerza inferior (kN). Posiciones de las puntas en el mismo eje vertical (positivo hacia arriba), de modo que
     separación = z_sup − z_inf + s0, con s0 = separación entre puntas cuando ambas lecturas son cero (calibración).
     Corrección opcional de la deformación elástica del tooling: h = separación + F/k, con k medida en calibración.
     h es la distancia entre los bordes de las puntas (altura de la banda): V = A·h + 2·Vcopa; D = m/(ρt·V); P = F/A.
     ER en matriz: Schönfeld et al. (2022), ec. 5: (V a presión mínima tras la descompresión − V a separación mínima)/V a presión mínima × 100. */
  function registroCompresion(o) {
    const g = o.g, out = { avisos: [] };
    if (!g || !g.ok) return { motivo: 'Falta la geometría del tooling (paso 4).' };
    if (!esNum(o.s0)) return { motivo: 'Falta la separación entre puntas con las lecturas de posición a cero (calibración de la comprimidora).' };
    const d = (o.filas || []).filter(f => f.length >= 4 && f.slice(0, 4).every(esNum)).sort((a, b) => a[0] - b[0]);
    if (d.length < 10) return { motivo: 'Se necesitan al menos 10 registros con t, posición superior, posición inferior y fuerza superior.' };
    const k = pos(o.k) ? o.k : null, u = esNum(o.umbral) ? o.umbral : 0;
    const pts = d.map(f => { const F = f[3], sep = f[1] - f[2] + o.s0, h = sep + (k ? F / k : 0);
      return { t: f[0], F, Fi: f.length >= 5 && esNum(f[4]) ? f[4] : null, sep, h, P: F * 1000 / g.A, V: g.A * h + 2 * g.Vc }; });
    const iC = pts.findIndex(p => p.F > u); let jC = -1; for (let i = pts.length - 1; i >= 0; i--) if (pts[i].F > u) { jC = i; break; }
    if (iC < 0) return { motivo: 'Ningún registro supera el umbral de fuerza.' };
    let iMin = iC, iFmax = iC; for (let i = iC; i <= jC; i++) { if (pts[i].h < pts[iMin].h) iMin = i; if (pts[i].F > pts[iFmax].F) iFmax = i; }
    out.pts = pts; out.iC = iC; out.jC = jC; out.iMin = iMin; out.iFmax = iFmax;
    out.Fmax = R(pts[iFmax].F, 'medido', 'Fuerza máxima del punzón superior'); out.Pmax = R(pts[iFmax].P, 'calculado', 'P = F/A');
    out.hMin = R(pts[iMin].h, 'medido', k ? 'Separación mínima corregida por la deformación del tooling' : 'Separación mínima entre puntas (sin corrección de deformación)');
    const conI = pts.slice(iC, jC + 1).filter(p => p.Fi != null);
    if (conI.length) { const fi = Math.max(...conI.map(p => p.Fi)); out.transmision = R(fi / pts[iFmax].F, 'calculado', 'Fuerza inferior máxima / fuerza superior máxima'); }
    else out.transmision = VACIO('Sin columna de fuerza inferior.');
    const t = perfilCompresion(pts.map(p => [p.t, p.F, p.h]), u);
    Object.assign(out, { contacto: t.contacto, consolidacion: t.consolidacion, descompresion: t.descompresion, dwell: t.dwell });
    if (pos(o.rhoT) && pos(o.m)) {
      pts.forEach(p => { p.D = p.V > 0 ? o.m / (o.rhoT * p.V) : null; });
      out.Dmax = R(pts[iMin].D, 'calculado', 'D = m/(ρt·(A·h + 2·Vcopa)) a la separación mínima');
      if (pts[iMin].D >= 1) out.avisos.push('La fracción sólida en matriz llega a 1 o más: revise la calibración de posiciones (s0), la corrección de deformación o la densidad verdadera.');
      const carga = pts.slice(iC, iMin + 1).filter(p => p.D > 0 && p.D < 1 && p.P > 0);
      const hk = ajusteHeckel(carga.map(p => p.P), carga.map(p => p.D), o.Pmin, o.Pmax);
      out.heckel = hk ? Object.assign(hk, { tipo: 'in-die', intervaloDado: esNum(o.Pmin) || esNum(o.Pmax) }) : null;
      out.carga = carga;
    } else out.motivoD = !pos(o.m) ? 'Falta el peso individual del comprimido.' : 'Falta la densidad verdadera de la mezcla.';
    const Vmin = pts[iMin].V, Vfin = pts[jC].V;
    out.erIn = Vfin > 0 ? R((Vfin - Vmin) / Vfin * 100, 'calculado', 'ER en matriz = (V a presión mínima tras la descompresión − V a separación mínima)/V a presión mínima × 100', ['schonfeld2022']) : VACIO('Volumen no válido.');
    out.Vmin = Vmin; out.Vfin = Vfin;
    return out;
  }
  function tsMezclaBinaria(eps, comps) {
    // comps: 2 × {nombre, w, rhoT, rd:{s0, b, epsMin, epsMax}, dcpa:bool, d50}
    const cs = (comps || []).filter(c => pos(c.w));
    if (cs.length === 1) return cs[0].rd ? rdSigma(eps, cs[0].rd) : VACIO('Sin ajuste de Ryshkewitch–Duckworth publicado ni ensayo propio de ' + cs[0].nombre + '.');
    if (cs.length !== 2) return VACIO(cs.length > 2 ? 'Para tres o más componentes las ecuaciones de Valekar y Buckner (2025) están en su información de apoyo, que no se ha podido leer: no se calcula.' : 'Se necesitan dos componentes.');
    if (cs.some(c => c.dcpa)) return VACIO('Mezcla con fosfato dicálcico anhidro: Valekar y Buckner (J Pharm Sci 2025) recomiendan otra regla, cuya forma exacta para la resistencia no se ha verificado. No se calcula.');
    if (!(eps >= 0.09 && eps <= 0.39)) return VACIO(`Porosidad ${eps.toFixed(3).replace(".", ",")} fuera del intervalo validado del modelo (0,09–0,39).`);
    const sig = cs.map(c => (c.rd ? rdSigma(eps, c.rd) : VACIO('Sin ajuste de Ryshkewitch–Duckworth publicado ni ensayo propio del componente puro.')));
    const mal = sig.findIndex(x => x.v == null);
    if (mal >= 0) return VACIO(cs[mal].nombre + ': ' + sig[mal].motivo);
    const v = cs.map(c => c.w / c.rhoT), sv = v[0] + v[1], VA = v[0] / sv, VB = v[1] / sv, a = sig[0].v, b = sig[1].v;
    const s = VA ** 4 * a + VB ** 4 * b + 4 * VA ** 3 * VB * (a ** 3 * b) ** 0.25 + 6 * VA * VA * VB * VB * (a * a * b * b) ** 0.25 + 4 * VA * VB ** 3 * (a * b ** 3) ** 0.25;
    const r = R(s, 'calculado', 'σmix = VA⁴σA + VB⁴σB + 4VA³VB(σA³σB)^¼ + 6VA²VB²(σA²σB²)^¼ + 4VAVB³(σAσB³)^¼', ['valekar2025']);
    const fueraTam = cs.filter(c => esNum(c.d50) && (c.d50 < 90 || c.d50 > 250)).map(c => `${c.nombre} (d50 ${c.d50} µm)`);
    if (fueraTam.length) r.aviso = 'Tamaño de partícula fuera del intervalo validado (90–250 µm): ' + fueraTam.join(', ') + '.';
    return r;
  }

  return {
    psd, geometria, perfilAngular, mezcla, flujo, CLASES_FLUJO, heckelSF, heckelP, kawakitaSF, rdSigma, fuerzaRotura, tensionDesdeFuerza,
    prensa, cinematica, capa, comprimido, regresion, ajusteHeckel, ajusteKawakita, ajusteRD, srs, bisect, ajusteGurnham, porosidadMezcla, presionMezclaParaSF, curvaComp, intervaloComun, analisisCompresion, perfilCompresion, registroCompresion, tsMezclaBinaria, presionEyeccion, riesgos, tiempos, propsMezcla
  };
}));
