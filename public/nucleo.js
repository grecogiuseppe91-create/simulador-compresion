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

  function bisect(f, a, b, n = 60) {
    let fa = f(a);
    for (let i = 0; i < n; i++) { const m = 0.5 * (a + b), fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; }
    return 0.5 * (a + b);
  }  /* ---------------- Geometría del tooling ----------------
     Contorno de la punta (planta) y perfil de la copa. Nomenclatura de tooling (Natoli 2008, tablas 1 y 2): eje mayor y menor,
     radio de extremo y lateral, tierra (land, franja plana del borde de la punta), banda, copa compuesta.
     Formas: round, capsule (extremos semicirculares), modcap y oblong (óvalo de cuatro arcos tangentes: en la cápsula modificada
     se da el radio lateral y se calcula el de extremo; en el oblongo se da el de extremo y se calcula el lateral), ellipse.
     Tipos de copa, todos medidos desde el borde interior de la tierra:
       concava: arco de círculo por el fondo (profundidad c) y por el borde, en cada dirección; radio por eje R = (s² + c²)/(2c).
       compuesta: por eje, arco central R1 y arco de borde R2 tangentes (compound cup); entre ejes, el perfil se interpola con
         sen²θ y cos²θ (construcción declarada; exacta en los ejes y en la punta redonda).
       concava_bisel: bisel de ángulo α y profundidad cb desde el borde, y copa cóncava (como «concava») en la zona central.
       plana_redondeada: cara plana unida al borde por un arco de radio Rb tangente a la cara (flat face radius edge).
       plana_bisel: cara plana con bisel de ángulo α hasta la profundidad c (flat face bevel edge).
     Los perfiles de borde (bisel y arco) dependen de la distancia al borde interior, por lo que son exactos en cualquier
     contorno convexo. Volumen y superficie de la copa por integración numérica sobre una malla del cuadrante. */
  function arcoCompuesto(s, c, R1, R2) {
    // perfil de copa compuesta en una sección de semianchura s: devuelve {z(r), rt} o null
    if (!(c > 0) || !(R2 < R1) || R1 < c) return null;
    const zc = c - R1, d = R1 - R2;
    const err = ph => { const x2 = d * Math.sin(ph), z2 = zc + d * Math.cos(ph); return (s - x2) ** 2 + z2 * z2 - R2 * R2; };
    let ph = null, prev = err(0);
    for (let i = 1; i <= 400 && ph == null; i++) { const t = Math.PI / 2 * i / 400, e = err(t); if ((prev > 0) !== (e > 0)) ph = bisect(err, Math.PI / 2 * (i - 1) / 400, t); prev = e; }
    if (ph == null) return null;
    const x2 = d * Math.sin(ph), z2 = zc + d * Math.cos(ph), rt = R1 * Math.sin(ph);
    return { rt, z: r => Math.max(0, r <= rt ? zc + Math.sqrt(Math.max(0, R1 * R1 - r * r)) : z2 + Math.sqrt(Math.max(0, R2 * R2 - (r - x2) ** 2))) };
  }
  function contornoCuadrante(forma, a, b, u) {
    // primer cuadrante, de (a,0) a (0,b); devuelve {q, Rs, Re} o {error}
    const q = [];
    if (forma === 'round' || forma === 'capsule') {
      for (let i = 0; i <= 90; i++) { const t = Math.PI / 2 * i / 90; q.push([a - b + b * Math.cos(t), b * Math.sin(t)]); }
      if (a > b) q.push([0, b]);
      return { q };
    }
    if (forma === 'ellipse') { for (let i = 0; i <= 240; i++) { const t = Math.PI / 2 * i / 240; q.push([a * Math.cos(t), b * Math.sin(t)]); } return { q }; }
    // óvalo de cuatro arcos tangentes: Rs = (a² + b² − 2·Re·a)/(2(b − Re)) (tangencia de los arcos de extremo y lateral)
    let Rs, Re;
    if (forma === 'oblong') {
      Re = u.rEnd;
      if (!(Re > 0 && Re < b)) return { error: `el radio de extremo debe ser mayor que 0 y menor que la mitad del diámetro menor (${b.toFixed(2).replace('.', ',')} mm)` };
      Rs = (a * a + b * b - 2 * Re * a) / (2 * (b - Re));
      if (!(Rs > b)) return { error: 'con ese radio de extremo el contorno no cierra: el radio de extremo debe ser menor' };
    } else {
      Rs = u.rSide;
      const RsMin = (a * a + b * b) / (2 * b);
      if (!(Rs > RsMin)) return { error: `el radio lateral debe superar ${RsMin.toFixed(2).replace('.', ',')} mm para que el contorno cierre` };
      Re = (2 * Rs * b - a * a - b * b) / (2 * (Rs - a));
      if (!(Re > 0 && Re < b)) return { error: 'con ese radio lateral el contorno no cierra' };
    }
    const xe = a - Re, ys = b - Rs, fT = Math.atan2(-ys, xe);   // ángulo del punto de tangencia sobre el arco de extremo
    for (let i = 0; i <= 80; i++) { const t = fT * i / 80; q.push([xe + Re * Math.cos(t), Re * Math.sin(t)]); }
    const t0 = Math.atan2(Re * Math.sin(fT) - ys, xe + Re * Math.cos(fT));
    for (let i = 1; i <= 120; i++) { const t = t0 + (Math.PI / 2 - t0) * i / 120; q.push([Rs * Math.cos(t), ys + Rs * Math.sin(t)]); }
    return { q, Rs, Re };
  }
  // desplazamiento hacia dentro de una polilínea convexa del cuadrante (normal interior en cada vértice)
  function desplazar(q, d) {
    if (!(d > 0)) return q.slice();
    return q.map((p, i) => {
      const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
      let x = p[0] - ty * d, y = p[1] + tx * d;   // normal interior (giro de la tangente)
      if (i === 0) y = 0; if (i === q.length - 1) x = 0;
      return [x, y];
    }).filter(p => p[0] >= -1e-9 && p[1] >= -1e-9);
  }
  function polar(q) {
    const pol = q.map(([x, y]) => [Math.atan2(y, x), Math.hypot(x, y)]).sort((m, n) => m[0] - n[0]);
    return th => { let i = 1; while (i < pol.length - 1 && pol[i][0] < th) i++; const [t0, r0] = pol[i - 1], [t1, r1] = pol[i]; return t1 > t0 ? r0 + (r1 - r0) * (th - t0) / (t1 - t0) : r1; };
  }
  function distPolilinea(q, x, y) {
    let m = Infinity;
    for (let i = 0; i < q.length - 1; i++) {
      const [x0, y0] = q[i], [x1, y1] = q[i + 1], dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy;
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L2)) : 0;
      const e = Math.hypot(x - x0 - t * dx, y - y0 - t * dy); if (e < m) m = e;
    }
    return m;
  }
  function areaPer(q) {
    let aq = 0, pq = 0;
    for (let i = 0; i < q.length - 1; i++) { aq += q[i][0] * q[i + 1][1] - q[i + 1][0] * q[i][1]; pq += Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); }
    return { A: 2 * aq, per: 4 * pq };   // el triángulo con el origen de cada segmento; ×4 cuadrantes / 2
  }
  const COPAS = ['concava', 'compuesta', 'concava_bisel', 'plana_redondeada', 'plana_bisel'];
  function geometria(u) {
    u = u || {};
    const forma = ['round', 'capsule', 'oblong', 'ellipse', 'modcap'].includes(u.forma) ? u.forma : null;
    const copa = COPAS.includes(u.copa) ? u.copa : (u.copa === 'bisel' ? 'plana_bisel' : 'concava');
    const falta = [];
    const ang = v => v > 0 && v < 90;
    if (!forma) falta.push('forma del punzón');
    if (!pos(u.D)) falta.push(forma === 'round' ? 'diámetro' : 'diámetro menor');
    if (forma && forma !== 'round' && !pos(u.L)) falta.push('diámetro mayor');
    if (forma === 'oblong' && !pos(u.rEnd)) falta.push('radio de extremo');
    if (forma === 'modcap' && !pos(u.rSide)) falta.push('radio lateral');
    if (!(esNum(u.land) && u.land >= 0)) falta.push('tierra (0 si no tiene)');
    if (!(esNum(u.c) && u.c >= 0)) falta.push('profundidad de copa (0 si es plana)');
    const R1W = pos(u.R1W) ? u.R1W : u.R1, R2W = pos(u.R2W) ? u.R2W : u.R2;
    if (copa === 'compuesta') {
      if (!pos(R1W)) falta.push(forma === 'round' ? 'radio central' : 'radio central del eje menor');
      if (!pos(R2W)) falta.push(forma === 'round' ? 'radio de borde' : 'radio de borde del eje menor');
      if (forma && forma !== 'round' && forma !== 'capsule') { if (!pos(u.R1L)) falta.push('radio central del eje mayor'); if (!pos(u.R2L)) falta.push('radio de borde del eje mayor'); }
    }
    if (copa === 'concava_bisel') { if (!pos(u.cb)) falta.push('profundidad del bisel'); if (!ang(u.ang)) falta.push('ángulo del bisel'); }
    if (copa === 'plana_bisel' && !ang(u.ang)) falta.push('ángulo del bisel');
    if (copa === 'plana_redondeada' && !pos(u.Rb)) falta.push('radio del borde');
    if (falta.length) return { ok: false, falta };
    const W = u.D, L = forma === 'round' ? W : u.L;
    if (L < W) return { ok: false, falta: ['el diámetro mayor debe ser igual o mayor que el menor'] };
    const a = L / 2, b = W / 2, c = u.c, land = u.land;
    if (land >= b) return { ok: false, falta: ['la tierra debe ser menor que la mitad del diámetro menor'] };
    const ct = contornoCuadrante(forma, a, b, u);
    if (ct.error) return { ok: false, falta: [ct.error] };
    const q0 = ct.q; let { A, per } = areaPer(q0);
    if (forma === 'round' || forma === 'capsule') { A = 4 * (a - b) * b + Math.PI * b * b; per = 4 * (a - b) + 2 * Math.PI * b; }   // exactos
    const qi = desplazar(q0, land), ai = a - land, bi = b - land;   // borde interior de la tierra (inicio de la copa)
    const rhoI = polar(qi);
    const tg = x => Math.tan(x * Math.PI / 180);
    const av = [];
    // perfil z(x, y) de la copa (profundidad sobre el plano del borde de la banda), con x en el eje mayor
    let zAt, RW = null, RL = null, extra = {};
    const conc = (sW, sL, cc, rhoF) => {
      // copa cóncava de doble radio de profundidad cc sobre un contorno de semiejes sW, sL y radio polar rhoF
      const rw = (sW * sW + cc * cc) / (2 * cc), rl = (sL * sL + cc * cc) / (2 * cc);
      const capsula = forma === 'capsule' || forma === 'round';
      const f = (x, y) => {
        if (capsula) { const e = Math.max(0, Math.abs(x) - (a - b)), rr = Math.hypot(e, y); return rr >= sW ? 0 : cc - rw + Math.sqrt(rw * rw - rr * rr); }
        const th = Math.atan2(Math.abs(y), Math.abs(x)), r = rhoF(th), p = Math.hypot(x, y); if (p >= r) return 0;
        const R = (r * r + cc * cc) / (2 * cc); return cc - R + Math.sqrt(Math.max(0, R * R - p * p));
      };
      return { f, rw, rl: capsula ? rw : rl };
    };
    if (c === 0) zAt = () => 0;
    else if (copa === 'concava') {
      if (c >= bi) return { ok: false, falta: ['la profundidad de copa debe ser menor que la mitad del diámetro menor sin la tierra'] };
      const k = conc(bi, ai, c, rhoI); zAt = k.f; RW = k.rw; RL = k.rl;
    } else if (copa === 'compuesta') {
      const pw = arcoCompuesto(bi, c, R1W, R2W);
      if (!pw) return { ok: false, falta: ['con esos radios y esa profundidad la copa del eje menor no cierra en el borde'] };
      let pl = pw;
      if (forma !== 'round' && forma !== 'capsule') { pl = arcoCompuesto(ai, c, u.R1L, u.R2L); if (!pl) return { ok: false, falta: ['con esos radios y esa profundidad la copa del eje mayor no cierra en el borde'] }; }
      extra.compuesta = { R1W, R2W, R1L: forma === 'round' || forma === 'capsule' ? R1W : u.R1L, R2L: forma === 'round' || forma === 'capsule' ? R2W : u.R2L, rtW: pw.rt, rtL: pl.rt };
      zAt = (x, y) => {
        if (forma === 'round' || forma === 'capsule') { const e = Math.max(0, Math.abs(x) - (a - b)), rr = Math.hypot(e, y); return rr >= bi ? 0 : pw.z(rr); }
        const th = Math.atan2(Math.abs(y), Math.abs(x)), r = rhoI(th), p = Math.hypot(x, y); if (p >= r) return 0;
        const s = p / r, sn = Math.sin(th) ** 2; return sn * pw.z(s * bi) + (1 - sn) * pl.z(s * ai);
      };
    } else if (copa === 'concava_bisel') {
      const cb = u.cb, w = cb / tg(u.ang);
      if (!(cb < c)) return { ok: false, falta: ['la profundidad del bisel debe ser menor que la profundidad de copa'] };
      if (w >= bi) return { ok: false, falta: ['con ese ángulo el bisel ocupa toda la semianchura'] };
      const qc = desplazar(qi, w), k = conc(bi - w, ai - w, c - cb, polar(qc));
      RW = k.rw; RL = k.rl; extra.bisel = { w, cb, ang: u.ang };
      zAt = (x, y) => {
        const th = Math.atan2(Math.abs(y), Math.abs(x)), p = Math.hypot(x, y);
        if (p >= rhoI(th)) return 0;
        const d = distPolilinea(qi, Math.abs(x), Math.abs(y));
        return d < w ? d * tg(u.ang) : cb + k.f(x, y);
      };
    } else if (copa === 'plana_redondeada') {
      const Rb = u.Rb; if (c > Rb) return { ok: false, falta: ['el radio del borde debe ser igual o mayor que la profundidad de copa'] };
      const wR = Math.sqrt(Rb * Rb - (Rb - c) * (Rb - c)); if (wR >= bi) return { ok: false, falta: ['el arco del borde ocupa toda la semianchura'] };
      extra.borde = { Rb, w: wR };
      zAt = (x, y) => { const th = Math.atan2(Math.abs(y), Math.abs(x)), p = Math.hypot(x, y); if (p >= rhoI(th)) return 0; const d = distPolilinea(qi, Math.abs(x), Math.abs(y)); return d >= wR ? c : (c - Rb) + Math.sqrt(Math.max(0, Rb * Rb - (wR - d) ** 2)); };
    } else {
      const w = c / tg(u.ang); if (w >= bi) return { ok: false, falta: ['con ese ángulo el bisel ocupa toda la semianchura'] };
      extra.bisel = { w, cb: c, ang: u.ang };
      zAt = (x, y) => { const th = Math.atan2(Math.abs(y), Math.abs(x)), p = Math.hypot(x, y); if (p >= rhoI(th)) return 0; return Math.min(c, distPolilinea(qi, Math.abs(x), Math.abs(y)) * tg(u.ang)); };
    }
    // volumen y superficie de la copa: malla de puntos medios sobre el cuadrante interior
    let Ai = areaPer(qi).A;
    if (forma === 'round' || forma === 'capsule') Ai = Math.PI * bi * bi + 4 * (a - b) * bi;   // exacta
    let Vc = 0, SAc = Ai;
    if (c > 0) {
      const n = 220, hx = ai / n, hy = bi / n, Z = [];
      for (let i = 0; i <= n + 1; i++) { Z.push([]); for (let j = 0; j <= n + 1; j++) Z[i].push(zAt((i - 0.5) * hx, (j - 0.5) * hy)); }
      let v = 0, s = 0;
      for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) {
        const x = (i - 0.5) * hx, y = (j - 0.5) * hy;
        if (Math.hypot(x, y) >= rhoI(Math.atan2(y, x))) continue;
        v += Z[i][j];
        const zx = (Z[i + 1][j] - Z[i - 1][j]) / (2 * hx), zy = (Z[i][j + 1] - Z[i][j - 1]) / (2 * hy);
        s += Math.sqrt(1 + zx * zx + zy * zy);
      }
      Vc = 4 * v * hx * hy;
      // superficie: celdas interiores con pendiente; la diferencia con el área plana interior se añade al área plana exacta
      let n0 = 0; for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) { const x = (i - 0.5) * hx, y = (j - 0.5) * hy; if (Math.hypot(x, y) < rhoI(Math.atan2(y, x))) n0++; }
      SAc = Ai + 4 * (s - n0) * hx * hy;
      // Copa cóncava de un radio en punta redonda o cápsula: casquete esférico y tramo cilíndrico, con expresión exacta.
      if (copa === 'concava' && (forma === 'round' || forma === 'capsule')) {
        const seg = RW * RW * Math.acos((RW - c) / RW) - (RW - c) * Math.sqrt(2 * RW * c - c * c);
        Vc = Math.PI * c * (3 * bi * bi + c * c) / 6 + 2 * (a - b) * seg;
        SAc = Math.PI * (bi * bi + c * c) + 2 * (a - b) * 2 * RW * Math.asin(bi / RW);
      }
    }
    const SAcara = SAc + (A - Ai);   // superficie de una cara: copa + tierra
    const cont = [...q0, ...q0.slice().reverse().map(([x, y]) => [-x, y]), ...q0.map(([x, y]) => [-x, -y]), ...q0.slice().reverse().map(([x, y]) => [x, -y])];
    const contI = [...qi, ...qi.slice().reverse().map(([x, y]) => [-x, y]), ...qi.map(([x, y]) => [-x, -y]), ...qi.slice().reverse().map(([x, y]) => [x, -y])];
    const Rc = RW != null ? RW : Infinity;
    return Object.assign({ ok: true, forma, copa, W, L, c, land, Rc, RW, RL, Rs: ct.Rs || null, Re: forma === 'capsule' || forma === 'round' ? b : (ct.Re || null),
      A, per, Vc, SAcara, Dh: 4 * A / per, contorno: cont, contornoInt: contI, redonda: forma === 'round', avisos: av,
      zSec: (eje, s) => eje === 'menor' ? zAt(0, s) : zAt(s, 0) }, extra);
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
      fila('lod', 'Pérdida por desecación (LOD)', '%', 'masa', 'Σ xi·LODi (balance de materia)', []),
      fila('kf', 'Agua (Karl Fischer)', '%', 'masa', 'Σ xi·KFi (balance de materia)', []),
      fila('ssa', 'Superficie específica (BET)', 'm²/g', 'masa', 'Σ xi·SSAi (balance de materia)', []),
      fila('ssaLD', 'Superficie específica por difracción láser', 'm²/g', 'masa', 'Σ xi·SSAi (balance de materia)', [])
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
    if (!pos(rhoB) || !pos(rhoTap)) return { ci: VACIO('Faltan las densidades aparente y compactada de la mezcla.'), hr: VACIO('Faltan las densidades aparente y compactada de la mezcla.') };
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
    if (!h || !pos(h.Py) || !esNum(h.A)) return VACIO('Falta el ajuste de Heckel:\npresión de fluencia y ordenada en el origen.');
    if (!esNum(h.Pmax)) return VACIO('El ajuste de Heckel no indica su intervalo de presión' + (h.nota ? ' (' + h.nota + ')' : '') + '.\nSin él no se predice la fracción sólida:\nfalta un Heckel con su intervalo (Datos experimentales).');
    if (!enIntervalo(P, h.Pmin, h.Pmax)) return VACIO(`La presión (${P.toFixed(0)} MPa) está fuera del intervalo del ajuste de Heckel (${esNum(h.Pmin) ? h.Pmin.toFixed(0) : '?'}–${h.Pmax.toFixed(0)} MPa).`);
    const D = 1 - Math.exp(-(P / h.Py + h.A));
    const de = h.origen === 'literatura' ? ' — Py y A de la literatura' : h.origen === 'medido' ? ' — Py y A de los datos experimentales' : '';
    return R(D, 'calculado', 'D = 1 − exp[−(P/Py + A)]' + de, ['heckel1961'].concat(h.ref || []));
  }
  function heckelP(D, h) {
    if (!h || !pos(h.Py) || !esNum(h.A)) return VACIO('Falta el ajuste de Heckel:\npresión de fluencia y ordenada en el origen.');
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
    if (!rd || !pos(rd.s0) || !pos(rd.b)) return VACIO('Falta el ajuste de Ryshkewitch–Duckworth:\ntres runs o más con resistencia a la ruptura.');
    if (!esNum(rd.epsMin) || !esNum(rd.epsMax)) return VACIO('El ajuste de Ryshkewitch–Duckworth no indica el intervalo de porosidad.');
    if (!enIntervalo(eps, rd.epsMin, rd.epsMax)) return VACIO(`La porosidad (${(100 * eps).toFixed(1).replace(".", ",")} %) queda fuera del intervalo\ndel ajuste de Ryshkewitch–Duckworth\n(${(100 * rd.epsMin).toFixed(1).replace(".", ",")}–${(100 * rd.epsMax).toFixed(1).replace(".", ",")} %).`);
    return R(rd.s0 * Math.exp(-rd.b * eps), 'calculado', 'σt = σ0 · exp(−b·ε)' + (rd.origen === 'medido' ? ' — σ0 y b de los datos experimentales' : ''), ['ryshkewitch1953', 'duckworth1953'].concat(rd.ref || []));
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
    return `Fuera del intervalo de validez de Pitt et al. (1988).\nAltura de banda ÷ diámetro = ${wd.toFixed(3).replace(".", ",")} (válido de 0,1 a 0,3).\nDiámetro ÷ radio de copa = ${dr.toFixed(2).replace(".", ",")}.`;
  }
  function fuerzaRotura(sig, g, t, W) {
    if (!pos(sig)) return VACIO('Falta el tensile strength.');
    if (!g || !g.ok) return VACIO('Falta la geometría del tooling.');
    if (g.copa !== 'concava' && g.c > 0) return VACIO('Sin ecuación publicada verificada\npara esta configuración de copa.\nPitt et al. (1988) y Pitt y Heasley (2013)\nvalen para copas cóncavas de radio único.');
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
    if (g.copa !== 'concava' && g.c > 0) return VACIO('Sin ecuación publicada verificada\npara esta configuración de copa.\nPitt et al. (1988) y Pitt y Heasley (2013)\nvalen para copas cóncavas de radio único.');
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

  /* ---------------- Comprimidora rotativa: tiempos del ciclo ---------------- */
  /* Tiempos de compresión según Muñoz-Ruiz, Jiménez-Castellanos, Cunningham y Katdare (1992), Drug Dev Ind Pharm 18(19):2011–2028,
     con el desplazamiento del punzón de Rippie y Danielson (1981). Unidades: mm, rpm, ms.
     p: {pcd (Dmt), rpm, estaciones, salidas, rodSup, rodInf (diámetros), r2 (radio de curvatura de la cabeza), plano (longitud del
     plano de la cabeza, lhp = 2·x2), Hd (altura de llenado), Ht (altura del comprimido), arcoAlim, arcoEyec, arcoPreMain}. */
  function tiempos(p) {
    /* Tiempos de una comprimidora rotativa con precompresión y compresión principal, cada una con rodillo superior e
       inferior que pueden ser de distinto diámetro y estar desfasados a lo largo del círculo de paso.
       Base: ec. 1–2 y 4 de Muñoz-Ruiz et al. (1992) (desplazamiento de Rippie y Danielson, 1981) aplicadas a cada punzón
       bajo su rodillo. La distancia entre puntas es S(t) = Ht + zU(t) + zL(t − τ), con τ = desfase/v. El primer contacto es
       S = altura del lecho y el despegue S − Smín = expansión en matriz. Sin desfase y con rodillos iguales la solución
       coincide con la ec. 9; con rodillos distintos es la solución exacta de la ec. 4, de la que la ec. 19 es una aproximación. */
    const o = { avisos: [] }, ref = ['munozruiz1992'];
    const w = p.rpm, Dmt = p.pcd, r3 = pos(Dmt) ? Dmt / 2 : null;
    o.v = pos(Dmt) && pos(w) ? R(Math.PI * w * Dmt / 60, 'calculado', 'v = π·ω·Dmt (ec. 1), en mm/s', ref) : VACIO('Faltan la comprimidora y la velocidad de la torreta (Proceso y Equipo).');
    o.paso = pos(Dmt) && pos(p.estaciones) ? R(Math.PI * Dmt / p.estaciones, 'calculado', 'paso = π·Dmt/N') : VACIO('Falta la comprimidora (Proceso y Equipo).');
    o.produccion = pos(p.estaciones) && pos(w) && pos(p.salidas) ? R(p.estaciones * w * 60 * p.salidas, 'calculado', 'comprimidos/h = N·ω·60·salidas') : VACIO('Faltan la comprimidora y la velocidad de la torreta (Proceso y Equipo).');
    o.vuelta = pos(w) ? R(60000 / w, 'calculado', 't = 60 000/ω') : VACIO('Falta la velocidad de la torreta.');
    const v = o.v.v;
    const arco = (L, nom) => (v && pos(L) ? R(L / v * 1000, 'calculado', 't = arco/v') : VACIO(v ? `Falta la longitud de ${nom}.\nSe añade en Bases de datos.` : o.v.motivo));
    o.tLlenado = arco(p.arcoAlim, 'la boca del repartidor');
    /* Tiempo entre precompresión y compresión principal: los centros de los dos rodillos del mismo lado están sobre el círculo
       de paso, así que su distancia d es una cuerda; el arco que recorre el punzón es Dmt·arcsen(d/Dmt). */
    const arcoPM = pos(p.distPreMain) && pos(Dmt) && p.distPreMain < Dmt ? Dmt * Math.asin(p.distPreMain / Dmt) : p.arcoPreMain;
    o.tPreMain = v && pos(arcoPM) ? R(arcoPM / v * 1000, 'calculado', 't = Dmt·arcsen(d/Dmt)/v') : VACIO(v ? 'Falta la distancia entre centros de los rodillos\nde precompresión y de compresión principal.\nSe añade en Bases de datos.' : o.v.motivo);
    o.tComprimido = pos(w) && pos(p.estaciones) ? R(60000 / (w * p.estaciones), 'calculado', 'tt = 60 000/(ω·N): tiempo entre dos comprimidos consecutivos de una salida', ['muzzio2008']) : VACIO('Faltan la comprimidora y la velocidad de la torreta (Proceso y Equipo).');
    /* Eyección por una leva recta de inclinación α: el punzón inferior sube a v·tan α. El comprimido sale cuando el borde de la
       punta inferior, que en la compresión principal queda a (penetración del punzón superior + altura de banda) bajo la mesa
       de la matriz, llega a la mesa. Es cinemática de un plano inclinado; no incluye el tramo de aproximación a la leva. */
    const tgE = pos(p.angEyec) && p.angEyec < 90 ? Math.tan(p.angEyec * Math.PI / 180) : null;
    o.vEyeccion = v && tgE ? R(v * tgE, 'calculado', 'velocidad vertical = v·tan α') : VACIO(!v ? o.v.motivo : 'Falta el ángulo de inclinación\nde la leva de eyección.\nSe añade en Bases de datos.');
    const prof = pos(p.profInf) ? p.profInf : (esNum(p.penSup) && p.penSup >= 0 && pos(p.Ht) ? p.penSup + p.Ht : null);
    o.tEyeccion = !(v && tgE) ? VACIO(o.vEyeccion.motivo) : !pos(prof) ? VACIO('Falta la profundidad del punzón inferior\nen la compresión principal.')
      : R(prof / (v * tgE) * 1000, 'calculado', 'te = profundidad del punzón inferior en la compresión principal/(v·tan α)', ['muzzio2008']);
    const x2 = pos(p.plano) ? p.plano / 2 : null, r2 = p.r2;
    o.dwellCabeza = v && x2 ? R(p.plano / v * 1000, 'calculado', 'td = lhp/v (ec. 2)', ref) : VACIO(!v ? o.v.motivo : 'Falta el tipo de punzón (Tooling).');
    const k = v ? 1.047e-4 * w : null;                               // rad/ms
    const pen = (r, t) => { const off = Math.abs(r3 * Math.sin(k * t)) - x2; return off <= 0 ? 0 : (r + r2) - Math.sqrt(Math.max(0, (r + r2) ** 2 - off * off)); };
    const etapa = (nombre, rU, rL, des, Hd, Ht, dH, sinDH) => {
      const e = {}, falta = [!v && 'comprimidora y velocidad de la torreta (Proceso y Equipo)', !x2 && 'tipo de punzón (Tooling)', !pos(r2) && 'tipo de punzón (Tooling)', !(pos(rU) && pos(rL)) && `diámetros de los rodillos de ${nombre} (Bases de datos)`,
        !pos(Hd) && 'profundidad de llenado', !pos(Ht) && `posiciones de los punzones en ${nombre}`].filter((x, i, a) => x && a.indexOf(x) === i);
      const vac = VACIO('Falta:\n' + falta.join('\n'));
      e.dwell = e.aproximacion = e.descompresion = e.contacto = e.H1 = e.H2 = e.Smin = e.vVert = e.vMax = vac;
      // Sin desfase en la base de datos el cálculo supone los rodillos superior e inferior enfrentados y cada valor lo declara.
      const SIN_DES = esNum(des) ? null : 'Calculado con los rodillos superior e inferior\nenfrentados: falta su desfase (Bases de datos).';
      const marca = r => { if (SIN_DES && r && r.v != null) r.nota = SIN_DES; return r; };
      // La permanencia solo depende de la cabeza del punzón, de la velocidad lineal y del desfase (ec. 2).
      if (v && x2 && r3) { const tp = Math.asin(Math.min(1, x2 / r3)) / k, ta = esNum(des) ? Math.abs(des) / v * 1000 : 0;
        e.dwell = 2 * tp > ta ? marca(R(2 * tp - ta, 'calculado', ta ? 'tiempo con ambas cabezas en su plano: (lhp − |desfase|)/v' : 'td = lhp/v (ec. 2)', ref)) : VACIO('Con este desfase los planos de las dos cabezas\nno coinciden bajo sus rodillos.'); }
      if (falta.length) return e;
      if (!(Hd > Ht)) { e.aproximacion = VACIO('La altura del lecho a la entrada debe ser mayor\nque la distancia entre puntas.'); return e; }
      const ru = rU / 2, rl = rL / 2, tau = esNum(des) ? des / v * 1000 : 0, tPl = Math.asin(Math.min(1, x2 / r3)) / k, tMax = 0.999 * (Math.PI / 2) / k;
      const S = t => Ht + pen(ru, t) + pen(rl, t - tau);
      // zona de distancia mínima: planos de ambas cabezas bajo sus rodillos a la vez
      let tA = Math.max(-tPl, tau - tPl), tB = Math.min(tPl, tau + tPl), m0 = 0;
      if (!(tB > tA)) { let best = Infinity, tb = 0; const a = Math.min(-tPl, tau - tPl), b = Math.max(tPl, tau + tPl); for (let i = 0; i <= 4000; i++) { const t = a + (b - a) * i / 4000, s = S(t); if (s < best) { best = s; tb = t; } } m0 = best - Ht; tA = tB = tb; e.aviso = 'Con este desfase los planos de las dos cabezas no coinciden bajo sus rodillos: no hay permanencia común.'; }
      const Smin = Ht + m0; e.Smin = R(Smin, 'calculado', 'mínimo de S(t)');
      e.dwell = R(tB - tA, 'calculado', tau ? 'tiempo con ambas cabezas en su plano: (lhp − |desfase|)/v' : 'td = lhp/v (ec. 2)', ref);
      const t0 = Math.min(0, tau) - tMax;
      if (S(t0) < Hd) { e.aproximacion = VACIO('El primer contacto con el lecho ocurre antes\nde que la cabeza llegue al rodillo.'); return e; }
      const tc = bisect(t => S(t) - Hd, t0, tA);
      e.aproximacion = R(tA - tc, 'calculado', 'del primer contacto (S = altura del lecho) al inicio de la distancia mínima; ec. 4 para cada punzón', ref.concat(['rippie1981']));
      e.H1 = R(pen(ru, tc), 'calculado', 'penetración del punzón superior desde el primer contacto (ec. 4)', ref);
      e.H2 = R(pen(rl, tc - tau), 'calculado', 'penetración del punzón inferior desde el primer contacto (ec. 4)', ref);
      e.marcas = { tc, tA, tB };
      e.vVert = tA > tc ? R((Hd - Smin) / (tA - tc) * 1000, 'calculado', 'velocidad media de acercamiento de las puntas = (altura del lecho − distancia mínima)/ts', ['muzzio2008']) : VACIO('Sin tiempo de consolidación.');
      // velocidad vertical máxima: máximo de −dS/dt entre el primer contacto y el inicio de la permanencia (derivada numérica de la ec. 4)
      if (tA > tc) { let vm = 0; const n = 2000, dt = (tA - tc) / n; for (let i = 0; i < n; i++) { const d = (S(tc + i * dt) - S(tc + (i + 1) * dt)) / dt; if (d > vm) vm = d; }
        e.vMax = R(vm * 1000, 'calculado', 'máximo de −dS/dt durante la consolidación (ec. 4)', ref.concat(['muzzio2008'])); } else e.vMax = VACIO('Sin tiempo de consolidación.');
      if (esNum(dH)) {
        const t1 = Math.max(0, tau) + tMax;
        if (S(t1) - Smin < dH) e.descompresion = e.contacto = VACIO('El despegue ocurre fuera de la cabeza del punzón.');
        else { const tD = bisect(t => S(t) - Smin - dH, tB, t1); e.marcas.tD = tD;
          e.descompresion = R(tD - tB, 'calculado', 'del fin de la distancia mínima al despegue: S − Smín = Δh (ec. 4 aplicada a la retirada de los punzones)', ref.concat(['schonfeld2022']));
          e.contacto = R(tD - tc, 'calculado', 'del primer contacto al despegue', ref); }
      } else e.descompresion = e.contacto = VACIO(sinDH || 'Necesita las posiciones reales de los punzones\n(Proceso y Equipo) y el espesor real\n(Datos experimentales).');
      const tF = e.marcas.tD != null ? e.marcas.tD : tB + (tA - tc) * 0.25;
      e.perfil = []; for (let i = 0; i <= 240; i++) { const t = tc + (tF - tc) * i / 240; e.perfil.push({ t, zU: pen(ru, t), zL: pen(rl, t - tau), sep: S(t) }); }
      e.tau = tau;
      [e.dwell, e.aproximacion, e.descompresion, e.contacto, e.H1, e.H2, e.vVert, e.vMax].forEach(marca);
      return e;
    };
    // expansión axial en matriz a partir de la recuperación elástica en matriz medida (Schönfeld et al., 2022, ec. 5)
    let dH = null;
    if (esNum(p.dH) && p.dH >= 0) { dH = p.dH; o.expansion = R(dH, 'calculado', 'Δh = espesor real − altura en matriz en la compresión principal (relajación elástica total; Anuar, 2009, ec. 2.1)'); }
    else if (esNum(p.erIn) && p.erIn >= 0 && p.erIn < 100 && pos(p.areaPunta) && esNum(p.vCopa) && pos(p.Ht)) {
      const V0 = p.areaPunta * p.Ht + 2 * p.vCopa; dH = V0 * p.erIn / (100 - p.erIn) / p.areaPunta;
      o.expansion = R(dH, 'calculado', 'Δh = (A·Ht + 2·Vcopa)·ER/[(100 − ER)·A]', ['schonfeld2022']);
    } else o.expansion = VACIO('Necesita las posiciones reales de los punzones\n(Proceso y Equipo) y el espesor real\n(Datos experimentales).');
    const hayPre = pos(p.HtPre);
    o.pre = hayPre ? etapa('precompresión', p.rodPreSup, p.rodPreInf, p.desfasePre, p.Hd, p.HtPre, null, 'La recuperación elástica tras la precompresión\nno se conoce: sin despegue calculable.') : null;
    // el lecho entra en la compresión principal con la altura que deja la precompresión; su recuperación elástica no se conoce y no se suma
    o.main = etapa('compresión principal', p.rodSup, p.rodInf, p.desfase, hayPre ? p.HtPre : p.Hd, p.Ht, dH);
    if (hayPre) o.notaPre = 'Igual a la distancia entre puntas en precompresión.\nLa recuperación elástica tras la precompresión\nno se conoce y no se suma.';
    // compatibilidad con la interfaz y el informe
    Object.assign(o, { dwell: o.main.dwell, aproximacion: o.main.aproximacion, descompresion: o.main.descompresion, contacto: o.main.contacto, H1: o.main.H1, H2: o.main.H2, perfil: o.main.perfil, marcas: o.main.marcas });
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
       Los ensayos son de comprimidos eyectados, así que la porosidad prevista es fuera de matriz. */
    if (!o.heckel && o.pred && o.modo !== 'sf') {
      const vC = (o.copas || 0) * g.Vc;
      r.SFin = VACIO('La regla de mezcla se basa en comprimidos eyectados: no da la fracción sólida bajo carga.');
      r.bandaIn = VACIO(r.SFin.motivo);
      const e = r.P.v ? porosidadMezcla(r.P.v, o.pred) : VACIO(r.P.motivo);
      r.SFout = e.v != null ? R(1 - e.v, 'calculado', 'D = 1 − ε_mix (regla de Reynolds et al., 2017)', e.ref) : e;
      if (r.SFout.v && pos(o.masa) && pos(o.rhoT)) { const b = (o.masa / o.rhoT / r.SFout.v - vC) / g.A; r.bandaOut = b > 0 ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas.'); }
      else r.bandaOut = VACIO(r.SFout.motivo || 'Faltan el peso nominal o la densidad verdadera.');
      r.sigma = e.v != null ? (o.rd ? rdSigma(e.v, o.rd) : tsMezclaBinaria(e.v, o.pred)) : VACIO(e.motivo); // ajuste RD medido de la mezcla: prioridad sobre la predicción
      if (r.sigma.aviso) r.avisos.push(r.sigma.aviso);
      return r;
    }
    /* Fracción sólida objetivo con predicción por componentes: se invierte ε_mix(P) por bisección dentro del intervalo
       de presión ensayado en todos los componentes (sin extrapolar). La fracción sólida objetivo es la del comprimido eyectado. */
    if (!o.heckel && o.pred && o.modo === 'sf') {
      const vC = (o.copas || 0) * g.Vc;
      r.SFin = VACIO('La regla de mezcla se basa en comprimidos eyectados: no da la fracción sólida bajo carga.');
      r.bandaIn = VACIO(r.SFin.motivo);
      const inv = presionMezclaParaSF(o.SF, o.pred);
      r.P = inv.P; r.F = r.P.v ? R(r.P.v * g.A / 1000, 'calculado', 'F = P · A') : VACIO(r.P.motivo);
      r.SFout = r.P.v ? R(o.SF, 'usuario', 'Fracción sólida objetivo del comprimido eyectado (dato de diseño)') : VACIO(r.P.motivo);
      if (r.SFout.v && pos(o.masa) && pos(o.rhoT)) { const b = (o.masa / o.rhoT / r.SFout.v - vC) / g.A; r.bandaOut = b > 0 ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas.'); }
      else r.bandaOut = VACIO(r.SFout.motivo || 'Faltan el peso nominal o la densidad verdadera.');
      r.sigma = r.P.v ? (o.rd ? rdSigma(1 - o.SF, o.rd) : tsMezclaBinaria(1 - o.SF, o.pred)) : VACIO(r.P.motivo);
      if (r.sigma.aviso) r.avisos.push(r.sigma.aviso);
      return r;
    }
    /* Heckel en matriz da la fracción sólida bajo carga; el comprimido eyectado necesita la recuperación elástica medida,
       ER = (h_fuera − h_dentro)/h_dentro × 100 (Zakowiecki et al., 2025). Heckel fuera de matriz (comprimidos eyectados,
       USP <1062>) da directamente la fracción sólida del comprimido. */
    const vCopas = (o.copas || 0) * g.Vc, kc = (o.copas || 0) * g.c;
    const fueraDeMatriz = o.heckel && o.heckel.tipo === 'out-of-die';
    const falta = !pos(o.masa) ? 'Falta el peso nominal de la capa.' : !pos(o.rhoT) ? 'Falta la densidad verdadera.' : null;
    const banda = SF => { const b = (o.masa / o.rhoT / SF - vCopas) / g.A; return b > 0 ? b : null; };
    if (fueraDeMatriz) {
      r.SFout = r.SFin.v != null ? R(r.SFin.v, r.SFin.origen, r.SFin.eq + ' (Heckel fuera de matriz)', r.SFin.ref) : r.SFin;
      r.SFin = VACIO('El ajuste de Heckel es fuera de matriz: no da la fracción sólida bajo carga.');
      r.bandaIn = VACIO('Sin Heckel en matriz.');
      if (falta || !r.SFout.v) r.bandaOut = VACIO(falta || r.SFout.motivo);
      else { const b = banda(r.SFout.v); r.bandaOut = b ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas:\nel peso nominal es insuficiente para este tooling.'); }
    } else {
      if (falta || !r.SFin.v) r.bandaIn = VACIO(falta || r.SFin.motivo);
      else { const b = banda(r.SFin.v); r.bandaIn = b ? R(b, 'calculado', 'h = (m/(ρt·D) − Vcopas)/A') : VACIO('El volumen de la capa no llena las copas:\nel peso nominal es insuficiente para este tooling.'); }
      const erP = r.bandaIn.v ? erEn(o.er, r.P.v) : null;
      if (r.bandaIn.v && erP != null) {
        const hOut = (r.bandaIn.v + kc) * (1 + erP / 100);
        r.bandaOut = R(hOut - kc, 'calculado', 'h_fuera = h_dentro × (1 + ER/100)', ['zakowiecki2025']);
        r.SFout = R(o.masa / o.rhoT / (g.A * r.bandaOut.v + vCopas), 'calculado', 'D_fuera = m/(ρt·V_fuera)');
      } else {
        r.bandaOut = VACIO(r.bandaIn.v ? 'Sin recuperación elástica real a esta presión\npara pasar de la matriz al comprimido eyectado:\nfaltan runs con posiciones de punzones y espesor real.' : r.bandaIn.motivo);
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
    if (n > 1) out.supuestos.push('Compresión final: todas las capas soportan\nla misma fuerza axial. Equilibrio en serie,\nsin fricción con la pared de la matriz.');
    const real = n === 1 ? (S.real || {}) : { F: (S.real || {}).F };   // multicapa: solo la fuerza de compresión final real
    const masaDe = c => n === 1 && pos(real.peso) ? real.peso : c.masa;
    const calc = F => capas.map((c, i) => {
      const mz = mezcla(c.comps);
      const rhoT = pos(c.rhoTmedida) ? c.rhoTmedida : mz.rhoT.v;
      const copas = n === 1 ? 2 : (i === 0 || i === n - 1 ? 1 : 0);
      const r = capa({ g, masa: masaDe(c), rhoT, modo: S.modo === 'posicion' ? 'fuerza' : S.modo, F, SF: c.SF, heckel: c.heckel, er: c.er, rd: c.rd, copas, pred: c.pred });
      r.mezcla = mz; r.rhoT = pos(c.rhoTmedida) ? R(c.rhoTmedida, 'medido', 'Densidad verdadera experimental de la mezcla') : mz.rhoT;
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
      if (pos(real.F)) { r.F = R(real.F, 'medido', 'Fuerza de compresión real'); if (S.modo === 'posicion') r.Fprev = out.Fprev; }
      else if (out.Fprev.v) r.F = R(out.Fprev.v, 'calculado', 'Fuerza con la que la altura de banda prevista es igual a la distancia entre puntas indicada', r.SFin && r.SFin.ref);
      else { r.F = out.Fprev; r.P = VACIO(out.Fprev.motivo); }
    });
    if (S.modo === 'posicion' && n === 1 && g.ok && pos(S.hIn) && out.capas[0]) {
      const r = out.capas[0], m = masaDe(capas[0]), rt = r.rhoT && r.rhoT.v;
      r.bandaIn = R(S.hIn, 'usuario', 'Distancia entre puntas en compresión principal');
      if (pos(m) && pos(rt)) { const D = m / rt / (g.A * S.hIn + 2 * g.Vc); r.SFin = D < 1 ? R(D, 'calculado', 'D = m/(ρt·(A·h + 2·Vcopa)) con la distancia entre puntas') : VACIO('Con esa distancia entre puntas la fracción sólida\nen matriz superaría 1: el peso no cabe.'); }
    }
    if (S.modo === 'posicion' && !pos(real.F) && !out.Fprev.v) out.capas.forEach(r => { ['SFout', 'bandaOut', 'sigma'].forEach(k => { r[k] = VACIO(out.Fprev.motivo); }); });
    // Espesor real medido (monocapa): manda sobre el previsto en la fracción sólida y la resistencia del comprimido.
    if (n === 1 && pos(real.espesor) && g.ok && out.capas[0]) {
      const r = out.capas[0], c = capas[0], b = real.espesor - 2 * g.c;
      if (b > 0 && pos(masaDe(c)) && r.rhoT && pos(r.rhoT.v)) {
        r.bandaOut = R(b, 'medido', 'Espesor real − 2 × profundidad de copa');
        const D = masaDe(c) / r.rhoT.v / ((pos(real.escala) ? real.escala : 1) * (g.A * b + 2 * g.Vc));   // escala: sección real/sección del tooling
        r.SFout = R(D, 'calculado', 'D = m/(ρt·V) con las dimensiones reales');
        r.sigma = c.rd ? rdSigma(1 - D, c.rd) : c.pred ? tsMezclaBinaria(1 - D, c.pred) : VACIO('Sin ajuste de Ryshkewitch–Duckworth de los runs\nni curvas publicadas para el tensile strength.');
      }
    }
    const bIn = out.capas.map(r => r.bandaIn && r.bandaIn.v), bOut = out.capas.map(r => r.bandaOut && r.bandaOut.v);
    out.bandaIn = bIn.every(pos) ? R(bIn.reduce((s, x) => s + x, 0), 'calculado', 'Σ alturas de banda de las capas') : VACIO(n === 1 && out.capas[0] && out.capas[0].bandaIn && out.capas[0].bandaIn.motivo ? out.capas[0].bandaIn.motivo : 'Falta la altura de alguna capa.');
    out.bandaOut = bOut.every(pos) ? R(bOut.reduce((s, x) => s + x, 0), 'calculado', 'Σ alturas de banda fuera de matriz') : VACIO(n === 1 && out.capas[0] && out.capas[0].bandaOut && out.capas[0].bandaOut.motivo ? out.capas[0].bandaOut.motivo : 'Falta la altura fuera de matriz de alguna capa.');
    out.espesor = out.bandaOut.v && g.ok ? R(out.bandaOut.v + 2 * g.c, 'calculado', 'banda + 2 × profundidad de copa') : VACIO(out.bandaOut.motivo || 'Falta la geometría.');
    out.masa = n === 1 && pos(real.peso) ? R(real.peso, 'medido', 'Peso medio real') : capas.every(c => pos(c.masa)) ? R(capas.reduce((s, c) => s + c.masa, 0), 'usuario', 'Σ pesos nominales de las capas') : VACIO('Falta el peso nominal de alguna capa.');
    // Resistencia del comprimido: solo monocapa (en multicapa la rotura depende de la interfase, sin modelo publicado aplicable).
    if (n === 1 && out.capas[0] && out.capas[0].sigma && out.capas[0].sigma.v && out.bandaOut.v) {
      out.rotura = fuerzaRotura(out.capas[0].sigma.v, g, out.espesor.v, out.bandaOut.v);
    } else if (n > 1) out.rotura = VACIO('En multicapa depende de la adhesión entre capas.\nSin modelo validado en la bibliografía revisada:\nse obtiene de forma experimental.');
    else out.rotura = VACIO(out.capas[0] ? (out.capas[0].sigma && out.capas[0].sigma.motivo) || 'Falta el tensile strength.' : 'Sin capas.');
    return out;
  }

  /* Fuerza que corresponde a una distancia entre puntas: barrido logarítmico de la fuerza (0,05–200 kN) solo con los puntos
     en que todas las capas tienen predicción válida (dentro del intervalo de sus ajustes) y bisección en el tramo que contiene
     la solución. La altura de banda disminuye con la fuerza. */
  function buscarFuerzaPosicion(S, g, calc, n) {
    if (!g.ok) return VACIO('Falta la geometría del tooling.');
    if (!pos(S.hIn)) return VACIO('Falta la distancia entre puntas en la compresión principal.');
    const c0 = (S.capas || [])[0] || {};
    const altura = F => {
      const cs = calc(F);
      const bi = cs.map(r => r.bandaIn && r.bandaIn.v);
      if (bi.every(pos)) return bi.reduce((a, b) => a + b, 0) - S.hIn;
      const erP = n === 1 ? erEn(c0.er, F * 1000 / g.A) : null;
      if (n === 1 && cs[0].bandaOut && pos(cs[0].bandaOut.v) && erP != null) return cs[0].bandaOut.v - ((S.hIn + 2 * g.c) * (1 + erP / 100) - 2 * g.c);
      return null;
    };
    const pts = []; for (let i = 0; i <= 160; i++) { const F = 0.05 * Math.pow(4000, i / 160), v = altura(F); if (v != null) pts.push([F, v]); }
    if (!pts.length) {
      const cs = calc(10), r = cs[0] || {};
      const sinIn = !(r.bandaIn && r.bandaIn.v != null) && r.bandaOut && r.bandaOut.v != null;
      return VACIO(sinIn ? (n === 1 ? 'Las curvas disponibles son fuera de matriz.\nFaltan runs con posiciones de punzones\ny espesor real (Datos experimentales).' : 'En multicapa se necesita la curva\nde compactación en matriz de cada capa.') : ((r.bandaIn && r.bandaIn.motivo) || (r.bandaOut && r.bandaOut.motivo) || 'Sin curva de compactación aplicable.'));
    }
    for (let i = 1; i < pts.length; i++) {
      const [Fa, va] = pts[i - 1], [Fb, vb] = pts[i];
      if (va >= 0 && vb <= 0 && Fb / Fa < 1.2) {
        let a = Fa, b = Fb; for (let k = 0; k < 50; k++) { const m = Math.sqrt(a * b), vm = altura(m); if (vm == null) break; if (vm > 0) a = m; else b = m; }
        return R(Math.sqrt(a * b), 'calculado', 'Fuerza con la que la altura de banda prevista es igual a la distancia entre puntas indicada');
      }
    }
    const hMax = Math.max(...pts.map(p => p[1])) + S.hIn, hMin = Math.min(...pts.map(p => p[1])) + S.hIn;
    return VACIO(`Con esa distancia entre puntas la presión queda fuera\ndel intervalo de las curvas de compactación.\nDistancia alcanzable: de ${hMin.toFixed(3).replace('.', ',')} a ${hMax.toFixed(3).replace('.', ',')} mm.`);
  }

  /* Comprimido con núcleo (tablet-in-tablet): balance de volumen y de peso exacto. La distribución de presión entre núcleo y
     cubierta no tiene modelo publicado aplicable: no se predicen presiones ni resistencias, solo volúmenes y masas para
     fracciones sólidas objetivo dadas por el usuario. */
  function tabletInTablet(S, g, out) {
    const gn = geometria(S.utillajeNucleo || {});
    out.gNucleo = gn;
    out.supuestos.push('Tablet in tablet: solo balance de volumen y de peso.\nLas presiones locales en núcleo y cubierta no se predicen:\nsin modelo publicado validado.');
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
    out.rotura = VACIO('Sin modelo publicado validado para la resistencia\nde un Tablet in tablet.');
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
  /* Heckel con el intervalo lineal identificado de forma automática: de todos los tramos contiguos de tres o más puntos se
     toma el más amplio en presión cuyo coeficiente de determinación es 0,95 o más (criterio de selección del tramo lineal de
     Choi et al., 2010); a igual amplitud, el de mayor R². Si ninguno llega a 0,95 se da el de mayor R² y se indica. */
  function ajusteHeckelAuto(P, D) {
    const pts = P.map((p, i) => [p, D[i]]).filter(([p, d]) => p > 0 && d > 0 && d < 1).sort((a, b) => a[0] - b[0]);
    if (pts.length < 3) return null;
    let mejor = null, resto = null;
    for (let i = 0; i <= pts.length - 3; i++) for (let j = i + 2; j < pts.length; j++) {
      const t = pts.slice(i, j + 1), a = ajusteHeckel(t.map(x => x[0]), t.map(x => x[1]));
      if (!a) continue;
      a.span = a.Pmax - a.Pmin;
      if (a.r2 >= 0.95 && (!mejor || a.span > mejor.span + 1e-9 || (Math.abs(a.span - mejor.span) <= 1e-9 && a.r2 > mejor.r2))) mejor = a;
      if (!resto || a.r2 > resto.r2) resto = a;
    }
    const r = mejor || (resto ? Object.assign({}, resto, { bajoR2: true }) : null);
    if (r) { r.total = pts.length; r.auto = true; }
    return r;
  }
  /* Recuperación elástica aplicable a una presión: un número, o una tabla [[P, ER %], …] de runs reales que se interpola
     linealmente entre los dos puntos vecinos, sin extrapolar (con un solo run, solo a su presión). */
  function erEn(er, P) {
    if (esNum(er)) return er >= 0 ? er : null;
    if (!Array.isArray(er) || !esNum(P)) return null;
    const t = er.filter(x => x && esNum(x[0]) && esNum(x[1]) && x[1] >= 0).sort((a, b) => a[0] - b[0]);
    if (!t.length) return null;
    const tol = 1e-6 * Math.max(1, Math.abs(P));
    if (P < t[0][0] - tol || P > t[t.length - 1][0] + tol) return null;
    if (t.length === 1) return t[0][1];
    let i = 1; while (i < t.length - 1 && t[i][0] < P) i++;
    const a = t[i - 1], b = t[i];
    return b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (P - a[0]) / (b[0] - a[0])));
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
    if (!pos(PyLenta) || !pos(PyRapida)) return VACIO('Faltan las presiones de fluencia\na velocidad lenta y rápida.');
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
    if (!pos(Fej)) return VACIO('Falta la fuerza de eyección real.');
    if (!g || !g.ok || !pos(W)) return VACIO('Faltan la geometría o la altura de banda.');
    return R(Fej / (g.per * W), 'calculado', g.redonda ? 'Pej = Fej / (π·D·h)' : 'Pej = Fej / (perímetro·h), área de contacto con la pared', ['mohylyuk2025']);
  }

  /* Riesgos de incidencias de proceso. Solo se compara con un número cuando existe un criterio publicado;
     si no existe, se dice, y no se inventa un índice. */
  /* Análisis de riesgos: cada modo de fallo con su indicador, su valor, el criterio publicado (cuando existe) y la evaluación.
     Sin criterio publicado y verificado no se evalúa con un número: se indica y se muestra el indicador disponible. */
  function riesgos(d) {
    const L = [], f = (x, n) => x.toFixed(n).replace('.', ',');
    const it = (incidencia, estado, indicador, valor, criterio, detalle, ref, num) => L.push(Object.assign({ incidencia, estado, indicador, valor, criterio, detalle, ref: ref || [] }, num || {}));
    const SIN = 'Sin umbral publicado';
    // Llenado de la matriz: la profundidad de llenado no puede superar la leva de llenado menos el sobrellenado mínimo
    if (d.llenado && d.llenado.hd != null && d.llenado.tope != null) it('Llenado insuficiente de la matriz', d.llenado.hd <= d.llenado.tope + 1e-9 ? 'ok' : 'riesgo', 'Profundidad de llenado', `${f(d.llenado.hd, 2)} mm`, `≤ ${f(d.llenado.tope, 2)} mm`,
      'Leva de llenado menos el sobrellenado mínimo:\nuna comprimidora rotativa dosifica por sobrellenado.', ['schomberg2020'], { num: d.llenado.hd, lim: d.llenado.tope, sentido: 'max', unidad: 'mm' });
    else it('Llenado insuficiente de la matriz', 'falta', 'Profundidad de llenado', '—', '≤ leva de llenado', (d.llenado && d.llenado.motivo) || 'Faltan la leva de llenado\ny la profundidad de llenado (Proceso y Equipo).', ['schomberg2020']);
    // Flujo
    if (d.ci != null) it('Variación de peso por flujo deficiente', d.ci <= 20 ? 'ok' : 'riesgo', 'Índice de Carr', `${f(d.ci, 1)} %`, '≤ 20 %', 'Límite del flujo aceptable sin ayuda.\nPh. Eur. 2.9.36, escala de fluidez.', ['pheur2936'], { num: d.ci, lim: 20, sentido: 'max', unidad: '%' });
    else it('Variación de peso por flujo deficiente', 'falta', 'Índice de Carr', '—', '≤ 20 %', 'Faltan las densidades aparente\ny compactada de la mezcla (CQA Mezcla final).', ['pheur2936']);
    // Resistencia mecánica
    if (d.sigma != null) it('Resistencia mecánica insuficiente', d.sigma >= 1.7 ? 'ok' : 'riesgo', 'Tensile strength', `${f(d.sigma, 2)} MPa`, '≥ 1,7 MPa',
      (d.sigmaMedida ? 'Tensile strength real\nde los comprimidos fabricados' : 'Tensile strength predicho\na la presión de trabajo') + '\nfrente al criterio de procesado industrial.', ['zakowiecki2025'], { num: d.sigma, lim: 1.7, sentido: 'min', unidad: 'MPa', eje: 'Tensile strength (MPa)' });
    else it('Resistencia mecánica insuficiente', 'falta', 'Tensile strength', '—', '≥ 1,7 MPa', d.sigmaMotivo || 'Sin tensile strength predicho.', ['zakowiecki2025']);
    if (d.friab != null) it('Friabilidad excesiva', d.friab <= 1 ? 'ok' : 'riesgo', 'Friabilidad', `${f(d.friab, 2)} %`, '≤ 1,0 %', 'Friabilidad de los comprimidos fabricados.\nPh. Eur. 2.9.7.', ['pheur297'], { num: d.friab, lim: 1, sentido: 'max', unidad: '%' });
    else it('Friabilidad excesiva', 'falta', 'Friabilidad', '—', '≤ 1,0 %', 'Falta la friabilidad (Datos experimentales).\nPh. Eur. 2.9.7.', ['pheur297']);
    if (d.disg != null) it('Disgregación lenta', d.disg <= 15 ? 'ok' : 'riesgo', 'Tiempo de disgregación', `${f(d.disg, 1)} min`, '≤ 15 min', 'Unidad más lenta, ensayo 2.9.1.\nComprimidos no recubiertos, Ph. Eur.', ['pheurTab'], { num: d.disg, lim: 15, sentido: 'max', unidad: 'min' });
    else it('Disgregación lenta', 'falta', 'Tiempo de disgregación', '—', '≤ 15 min', 'Falta el tiempo de disgregación\n(Datos experimentales).\nComprimidos no recubiertos, Ph. Eur.', ['pheurTab']);
    // Eyección: presión de eyección a la presión de trabajo o, sin ella, la más alta del ensayo de comprimidos
    const pe = (d.eyeccion || []).filter(x => x.pej != null);
    const CRIT_EJ = 'Límite recomendado para la presión de eyección,\ncitado por Mohylyuk et al. (2025).';
    if (d.pejTrabajo != null) it('Eyección difícil', d.pejTrabajo < 3 ? 'ok' : 'riesgo', 'Presión de eyección', `${f(d.pejTrabajo, 2)} MPa`, '< 3 MPa', 'Presión de eyección a la presión de trabajo.\n' + CRIT_EJ, ['polak2024', 'mohylyuk2025'], { num: d.pejTrabajo, lim: 3, sentido: 'max', unidad: 'MPa' });
    else if (pe.length) {
      const mx = pe.reduce((a, b) => (b.pej > a.pej ? b : a));
      it('Eyección difícil', mx.pej < 3 ? 'ok' : 'riesgo', 'Presión de eyección máxima de los runs', `${f(mx.pej, 2)} MPa`, '< 3 MPa', `Valor más alto de los runs,\na ${f(mx.P, 0)} MPa de compactación.\n` + CRIT_EJ, ['polak2024', 'mohylyuk2025'], { num: mx.pej, lim: 3, sentido: 'max', unidad: 'MPa', eje: 'Pej (MPa)' });
    } else it('Eyección difícil', 'falta', 'Presión de eyección', '—', '< 3 MPa', 'Falta la fuerza de eyección real\n(Proceso y Equipo).', ['polak2024', 'mohylyuk2025']);
    if (pe.length > 1) {
      const ord = pe.slice().sort((a, b) => a.P - b.P);
      const caida = ord.findIndex((x, i) => i > 0 && x.pej < ord[i - 1].pej);
      if (caida > 0) it('Laminación o grieta interna', 'aviso', 'Caída de la presión de eyección', `${f(ord[caida - 1].pej, 2)} a ${f(ord[caida].pej, 2)} MPa`, 'Señal cualitativa',
        `La presión de eyección baja al subir la compactación\nde ${f(ord[caida - 1].P, 0)} a ${f(ord[caida].P, 0)} MPa.\nKim et al. (2024) lo describen como síntoma previo\na la deslaminación; no es un umbral general.`, ['kim2024']);
    }
    // Velocidad
    if (d.srs != null) it('Pérdida de resistencia con la velocidad', 'sin criterio', 'Sensibilidad a la velocidad de deformación', `${f(d.srs, 1)} %`, SIN, 'Roberts y Rowe (1985): los materiales plásticos\naumentan su presión de fluencia con la velocidad;\nlos que fragmentan apenas cambian.', ['roberts1985', 'mohylyuk2025']);
    else it('Pérdida de resistencia con la velocidad', 'falta', 'Sensibilidad a la velocidad de deformación', '—', SIN, 'Necesita tres runs o más a cada una\nde dos velocidades de la torreta.', ['roberts1985']);
    // Sin criterio publicado
    it('Capping', 'sin criterio', 'Recuperación elástica axial', d.erAx != null ? `${f(d.erAx, 2)} %` : '—', SIN, 'El árbol de decisión de Meynard et al. (2022) usa\nenergía plástica por volumen, recuperación elástica\nen matriz y presión residual en la pared.\nSus umbrales no se han podido verificar.', ['meynard2022', 'mazel2017']);
    it('Laminación por aire atrapado', 'sin criterio', '—', '—', SIN, 'Mazel et al. (2015): el aire atrapado puede causar laminación;\nla presión de laminación baja al aumentar el espesor.', ['mazel2015']);
    it('Adherencia a los punzones', 'sin criterio', '—', '—', SIN, 'Sin modelo validado que la prediga desde\nla composición en la bibliografía revisada.\nSe evalúa de forma experimental\ncon los comprimidos fabricados.', ['paul2017st', 'patel2021st', 'parekh2026']);
    if (d.multicapa) it('Separación de capas', 'sin criterio', '—', '—', SIN, 'Kim et al. (2024): resistencia axial de la interfase\ny presión de eyección como indicadores.', ['kim2024']);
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
  /* Curva de porosidad de un componente puro (comprimido eyectado): ajuste de Gurnham de su propio ensayo o, si no lo hay,
     Heckel publicado del grado (ln(1/ε) = P/Py + A, comprimidos eyectados) dentro de su intervalo de ajuste. */
  function curvaComp(c) {
    if (c.gur && pos(c.gur.K) && pos(c.gur.P0)) return { eps: P => -Math.log(P / c.gur.P0) / c.gur.K, Pmin: c.gur.Pmin, Pmax: c.gur.Pmax, ref: [] };
    if (c.hk && pos(c.hk.Py) && esNum(c.hk.A)) return { eps: P => Math.exp(-(P / c.hk.Py + c.hk.A)), Pmin: c.hk.Pmin, Pmax: c.hk.Pmax, ref: ['heckel1961'].concat(c.hk.ref ? [c.hk.ref] : []) };
    return null;
  }
  function faltanCurvas(cs) {
    const falta = cs.filter(c => !curvaComp(c) || !pos(c.rhoT)).map(c => c.nombre);
    return falta.length ? 'Sin curva de compactación publicada ni datos experimentales (o sin densidad verdadera) de: ' + falta.join(', ') + '.' : null;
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
     v ('lenta'|'rapida'), F (kN, fuerza máxima), tIn (mm, espesor mínimo en matriz = distancia mínima entre las puntas
     de los punzones), m (mg), tOut (mm, espesor tras la eyección), Frot (N), Fej (N). Nada se rellena por defecto. */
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
      r.SFout = vo && pos(f.m) ? R(f.m / rhoT / vo.V, 'calculado', 'D = m/(ρt·(A·h + 2·Vcopa)), h = t − 2c') : VACIO(!pos(f.m) ? 'Falta el peso individual.' : 'Falta el espesor fuera de matriz.');
      r.eps = r.SFout.v != null ? R(1 - r.SFout.v, 'calculado', 'ε = 1 − D') : VACIO(r.SFout.motivo);
      r.ER = pos(f.tIn) && pos(f.tOut) ? R((f.tOut - f.tIn) / f.tIn * 100, 'calculado', 'ER = (t_fuera − t_dentro)/t_dentro × 100', ['zakowiecki2025']) : VACIO('Faltan los espesores en matriz y fuera de matriz.');
      r.sigma = vo && pos(f.Frot) ? tensionDesdeFuerza(f.Frot, g, f.tOut, vo.W) : VACIO(!pos(f.Frot) ? 'Falta la resistencia a la ruptura.' : 'Falta el espesor fuera de matriz.');
      r.Pej = vo ? presionEyeccion(f.Fej, g, vo.W) : VACIO('Falta el espesor fuera de matriz.');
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
    const distintos = out.heckelLenta && out.heckelRapida && out.heckelLenta.tipo !== out.heckelRapida.tipo;
    out.SRS = distintos ? VACIO('Los ajustes de Heckel de las dos velocidades\nson de distinto tipo: en matriz y fuera de matriz.')
      : out.heckelLenta && out.heckelRapida ? srs(out.heckelLenta.Py, out.heckelRapida.Py) : VACIO('Necesita 3 comprimidos a velocidad lenta\ny 3 a velocidad rápida.');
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
    if (d.length < 5) return { motivo: 'Necesita 5 registros o más con tiempo y fuerza.' };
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
      out.sMin = R(sMin, 'medido', 'Distancia mínima registrada entre punzones (espesor mínimo en matriz)');
      out.dwell = R(en[en.length - 1][0] - en[0][0], 'calculado', `intervalo en que la separación registrada es la mínima (resolución del registro ${res > 0 ? res.toPrecision(3).replace('.', ',') : '—'} mm)`, ['munozruiz1992']);
      out.tDwell = [en[0][0], en[en.length - 1][0]];
    } else out.dwell = VACIO('Falta la distancia entre puntas:\nel tiempo de permanencia la necesita.');
    out.d = d;
    return out;
  }
  /* Registro de la comprimidora instrumentada o del simulador de compactación (un ciclo, un comprimido).
     Columnas: t (ms), posición del punzón superior (mm), posición del punzón inferior (mm), fuerza superior (kN) y, opcional,
     fuerza inferior (kN). Posiciones de las puntas en el mismo eje vertical (positivo hacia arriba), de modo que
     separación = z_sup − z_inf + s0, con s0 = distancia entre puntas cuando ambas lecturas son cero (calibración).
     Corrección opcional de la deformación elástica del tooling: h = separación + F/k, con k medida en calibración.
     h es la distancia entre los bordes de las puntas (altura de la banda): V = A·h + 2·Vcopa; D = m/(ρt·V); P = F/A.
     ER en matriz: Schönfeld et al. (2022), ec. 5: (V a presión mínima tras la descompresión − V a distancia mínima)/V a presión mínima × 100. */
  function registroCompresion(o) {
    const g = o.g, out = { avisos: [] };
    if (!g || !g.ok) return { motivo: 'Falta la geometría del tooling (Tooling).' };
    if (!esNum(o.s0)) return { motivo: 'Falta la distancia entre puntas con las lecturas\nde posición a cero: calibración de la comprimidora.' };
    const d = (o.filas || []).filter(f => f.length >= 4 && f.slice(0, 4).every(esNum)).sort((a, b) => a[0] - b[0]);
    if (d.length < 10) return { motivo: 'Necesita 10 registros o más con tiempo,\nposición de los dos punzones y fuerza superior.' };
    const k = pos(o.k) ? o.k : null, u = esNum(o.umbral) ? o.umbral : 0;
    const pts = d.map(f => { const F = f[3], sep = f[1] - f[2] + o.s0, h = sep + (k ? F / k : 0);
      return { t: f[0], F, Fi: f.length >= 5 && esNum(f[4]) ? f[4] : null, sep, h, P: F * 1000 / g.A, V: g.A * h + 2 * g.Vc }; });
    const iC = pts.findIndex(p => p.F > u); let jC = -1; for (let i = pts.length - 1; i >= 0; i--) if (pts[i].F > u) { jC = i; break; }
    if (iC < 0) return { motivo: 'Ningún registro supera el umbral de fuerza.' };
    let iMin = iC, iFmax = iC; for (let i = iC; i <= jC; i++) { if (pts[i].h < pts[iMin].h) iMin = i; if (pts[i].F > pts[iFmax].F) iFmax = i; }
    out.pts = pts; out.iC = iC; out.jC = jC; out.iMin = iMin; out.iFmax = iFmax;
    out.Fmax = R(pts[iFmax].F, 'medido', 'Fuerza máxima del punzón superior'); out.Pmax = R(pts[iFmax].P, 'calculado', 'P = F/A');
    out.hMin = R(pts[iMin].h, 'medido', k ? 'Distancia mínima corregida por la deformación del tooling' : 'Distancia mínima entre puntas (sin corrección de deformación)');
    const conI = pts.slice(iC, jC + 1).filter(p => p.Fi != null);
    if (conI.length) { const fi = Math.max(...conI.map(p => p.Fi)); out.transmision = R(fi / pts[iFmax].F, 'calculado', 'Fuerza inferior máxima / fuerza superior máxima'); }
    else out.transmision = VACIO('Sin columna de fuerza inferior.');
    const t = perfilCompresion(pts.map(p => [p.t, p.F, p.h]), u);
    Object.assign(out, { contacto: t.contacto, consolidacion: t.consolidacion, descompresion: t.descompresion, dwell: t.dwell });
    if (pos(o.rhoT) && pos(o.m)) {
      pts.forEach(p => { p.D = p.V > 0 ? o.m / (o.rhoT * p.V) : null; });
      out.Dmax = R(pts[iMin].D, 'calculado', 'D = m/(ρt·(A·h + 2·Vcopa)) a la distancia mínima');
      if (pts[iMin].D >= 1) out.avisos.push('La fracción sólida en matriz llega a 1 o más.\nCausas posibles: calibración de posiciones,\ncorrección de deformación o densidad verdadera.');
      const carga = pts.slice(iC, iMin + 1).filter(p => p.D > 0 && p.D < 1 && p.P > 0);
      const hk = ajusteHeckel(carga.map(p => p.P), carga.map(p => p.D), o.Pmin, o.Pmax);
      out.heckel = hk ? Object.assign(hk, { tipo: 'in-die', intervaloDado: esNum(o.Pmin) || esNum(o.Pmax) }) : null;
      out.carga = carga;
    } else out.motivoD = !pos(o.m) ? 'Falta el peso individual del comprimido.' : 'Falta la densidad verdadera de la mezcla.';
    const Vmin = pts[iMin].V, Vfin = pts[jC].V;
    out.erIn = Vfin > 0 ? R((Vfin - Vmin) / Vfin * 100, 'calculado', 'ER en matriz = (V a presión mínima tras la descompresión − V a distancia mínima)/V a presión mínima × 100', ['schonfeld2022']) : VACIO('Volumen no válido.');
    out.Vmin = Vmin; out.Vfin = Vfin;
    return out;
  }
  function tsMezclaBinaria(eps, comps) {
    // comps: 2 × {nombre, w, rhoT, rd:{s0, b, epsMin, epsMax}, dcpa:bool, d50}
    const cs = (comps || []).filter(c => pos(c.w));
    if (cs.length === 1) return cs[0].rd ? rdSigma(eps, cs[0].rd) : VACIO('Sin ajuste de Ryshkewitch–Duckworth publicado\nde ' + cs[0].nombre + ' ni tres runs\ncon resistencia a la ruptura.');
    if (cs.length !== 2) return VACIO(cs.length > 2 ? 'Para tres o más componentes las ecuaciones de Valekar y Buckner (2025) están en su información de apoyo, que no se ha podido leer: no se calcula.' : 'Se necesitan dos componentes.');
    if (cs.some(c => c.dcpa)) return VACIO('Mezcla con hidrogenofosfato de calcio anhidro:\nValekar y Buckner (2025) recomiendan otra regla,\nno verificada para la resistencia. No se calcula.');
    if (!(eps >= 0.09 && eps <= 0.39)) return VACIO(`Porosidad ${eps.toFixed(3).replace(".", ",")} fuera del intervalo validado del modelo (0,09–0,39).`);
    const sig = cs.map(c => (c.rd ? rdSigma(eps, c.rd) : VACIO('Sin ajuste de Ryshkewitch–Duckworth publicado\ndel componente puro.')));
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
    psd, geometria, mezcla, flujo, CLASES_FLUJO, heckelSF, heckelP, kawakitaSF, rdSigma, fuerzaRotura, tensionDesdeFuerza,
    capa, comprimido, regresion, ajusteHeckel, ajusteHeckelAuto, erEn, ajusteKawakita, ajusteRD, srs, bisect, ajusteGurnham, porosidadMezcla, presionMezclaParaSF, curvaComp, intervaloComun, analisisCompresion, perfilCompresion, registroCompresion, tsMezclaBinaria, presionEyeccion, riesgos, tiempos, propsMezcla
  };
}));
