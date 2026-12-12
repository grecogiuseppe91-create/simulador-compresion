/* Plano lineal desarrollado de la comprimidora rotativa.
   La circunferencia de centros de matrices se despliega sobre una recta: la abscisa es el arco recorrido.
   A escala: posiciones horizontales (arcos de alimentador, rodillos y levas, paso entre matrices) y cotas
   verticales de las caras de las puntas (escala vertical propia, mayor que la horizontal).
   Esquemático: longitud y anchura de los punzones, espesor del plato y tamaño de los rodillos
   (proporcionales entre sí, no a la escala horizontal).
   Devuelve una cadena SVG; los textos con data-tip abren el cuadro de cálculo de la interfaz. */
(function (root) {
  'use strict';
  const nf = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const f1 = x => (Math.round(x * 10) / 10).toString();
  const FS = 11, LH = 13.5, CW = 0.535;                         // tamaño de letra, interlínea y anchura media de carácter (em)
  const tw = (s, fs = FS) => String(s).length * fs * CW;

  function interp(xs, ys, x) {
    let a = 0, b = xs.length - 1;
    if (x <= xs[0]) return ys[0]; if (x >= xs[b]) return ys[b];
    while (b - a > 1) { const m = (a + b) >> 1; if (xs[m] <= x) a = m; else b = m; }
    const f = (x - xs[a]) / ((xs[b] - xs[a]) || 1);
    return ys[a] + f * (ys[b] - ys[a]);
  }

  /* Bloques de texto de cada estación: nombre, líneas superiores (piezas de arriba) e inferiores (piezas de abajo).
     Cada línea: [texto, clave del cuadro de cálculo]. */
  function blocks(S, R) {
    const T = R.traj, M = S.m, ms = x => nf(x * 1000, 2), out = [];
    const multi = R.nL > 1 || S.mode === 'tit';
    let fillN = 0, bed = 0;
    const roll = (e, DU, DL, pen, depth, main) => {
      const top = [[`Fuerza ${nf(e.Fpk, 2)} kN · presión ${nf(e.Ppk, 0)} MPa`, main ? 't:fpk' : ''], [`Penetración del punzón superior ${nf(pen, 2)} mm`, '']];
      if (main) top.push([`Consolidación ${ms(e.cons)} ms · permanencia ${ms(e.dwell)} ms`, 't:cons'], [`Descompresión ${ms(e.decomp)} ms · contacto ${ms(e.contact)} ms`, 't:contact']);
      else top.push([`Permanencia ${ms(e.dwell)} ms · contacto ${ms(e.contact)} ms`, '']);
      const bot = [[`Punzón inferior a ${nf(depth, 2)} mm de profundidad`, ''], [`Thickness en matriz ${nf(e.bandMin, 2)} mm`, main ? 't:thick' : '']];
      if (e.off) bot.push([`Rodillo inferior desfasado ${nf(e.off, 1)} mm`, 't:off']);
      if (main) bot.push([`Velocidad del punzón ${nf(e.vpMean, 0)} mm/s (máx. ${nf(e.vpMax, 0)})`, 't:vpmean'], [`Despegue a ${nf(e.tDet, 2)} ms del eje · ${nf(e.hDet, 2)} mm`, 't:tdet']);
      return { top, bot };
    };
    for (const s of T.stations) {
      const b = { n: s.n, kind: s.kind, a: s.a, b: s.b, x: s.c != null ? s.c : (s.a + s.b) / 2, top: [], bot: [] };
      if (s.kind === 'fill') {
        const two = S.mode === 'tit' && fillN === 1, i = two ? 0 : fillN, l = R.L[i], ly = S.layers[i];
        const depth = two ? S.c.fill2 : ly.fillDepth, over = S.mode === 'mono' ? Math.max(M.fillCam, depth) : depth;
        b.top.push([`Alimentador · arco ${nf(M.feederLen, 0)} mm`, ''], [`Tiempo de llenado ${ms(R.tFill)} ms`, 't:tfill']);
        if (!two && l) b.top.push([`Índice de llenado ${nf(l.FI, 2)}`, 'x:fi:' + i]);
        if (S.mode === 'mono') b.bot.push([`Leva de llenado a ${nf(over, 2)} mm`, ''], [`Dosificación a ${nf(depth, 2)} mm`, ''], [`Peso dosificado ${nf(R.massPred, 1)} mg`, 'k:peso']);
        else {
          b.bot.push([`Profundidad de llenado ${nf(depth, 2)} mm`, ''], [`Punzón inferior a ${nf(bed + depth, 2)} mm`, '']);
          if (l) b.bot.push([two ? `Peso de la cubierta ${nf(R.massOuter, 1)} mg` : `${S.mode === 'tit' ? 'Peso del primer lecho' : 'Peso de la capa'} ${nf(l.mass * 1000, 1)} mg`, '']);
        }
        fillN++;
      } else if (s.kind === 'tamp') {
        const t = R.tamps[fillN - 1] || R.tamps[0];
        if (t) { b.top.push([`Fuerza ${nf(t.F, 2)} kN · presión ${nf(t.P, 1)} MPa`, '']);
          b.bot.push([`Altura del lecho ${nf(t.band, 2)} mm`, ''], [`Fracción sólida ${nf(t.SF, 3)}`, '']); bed = Math.max(0, t.h - R.g.Vc / R.g.A); }
      } else if (s.kind === 'mark') {
        b.top.push([`Núcleo Ø ${nf(S.c.D, 1)} × ${nf(S.c.h, 2)} mm`, ''], [`Excentricidad ${nf(S.c.offset, 2)} mm`, '']);
      } else if (s.kind === 'pre') Object.assign(b, roll(R.pre, M.DrPreU, M.DrPreL, M.prePenU, R.calc.preDepthL, false));
      else if (s.kind === 'main') Object.assign(b, roll(R.main, M.DrMainU, M.DrMainL, M.mainPenU, R.calc.mainDepthL, true));
      else if (s.kind === 'ej') {
        b.top.push([`Fuerza de eyección ${nf(R.Fej, 0)} N`, 'k:fej'], [`Tiempo de eyección ${ms(R.tEj)} ms`, 't:tej']);
        b.bot.push([`Leva de eyección · arco ${nf(M.ejCamLen, 0)} mm`, ''], [`Carrera del punzón inferior ${nf(T.ej.dz, 2)} mm`, ''], [`Velocidad ${nf(T.ej.vmean, 0)} mm/s (máx. ${nf(T.ej.vmax, 0)})`, 't:vej']);
      }
      out.push(b);
    }
    return out;
  }

  function svg(S, R, o = {}) {
    const T = R.traj, M = S.m, g = R.g, v = R.v;
    const B = blocks(S, R), pitch = R.pitch;
    const mainSt = T.stations.find(s => s.kind === 'main'), ejSt = T.stations.find(s => s.kind === 'ej');
    const xA = -0.75 * pitch, xB = (ejSt ? ejSt.b : T.used) + 2.1 * pitch, span = xB - xA;
    const padL = 14, padR = 14;
    // escala horizontal: la del ancho disponible o, si los textos de las estaciones no caben en fila, la mínima necesaria
    const GAP = 14, wOf = (b, key) => Math.max(tw(b.n, 12) + 6, ...b[key].map(l => tw(l[0]) + 6), 40);
    B.forEach(b => { b.w = Math.max(wOf(b, 'top'), wOf(b, 'bot')); });
    const need = B.reduce((q, b) => q + b.w + GAP, 0) + 8;
    const W = Math.round(Math.max(o.width || 1040, need * 1.08)), kx = (W - padL - padR) / span, X = x => padL + (x - xA) * kx;
    // posición de cada bloque de texto: centrado en su estación y desplazado lo justo para no pisar al contiguo
    B.forEach(b => { b.cx = clamp(X(b.x), b.w / 2 + 4, W - b.w / 2 - 4); });
    for (let i = 1; i < B.length; i++) B[i].cx = Math.max(B[i].cx, B[i - 1].cx + (B[i - 1].w + B[i].w) / 2 + GAP);
    for (let i = B.length - 1; i >= 0; i--) B[i].cx = Math.min(B[i].cx, i === B.length - 1 ? W - B[i].w / 2 - 4 : B[i + 1].cx - (B[i + 1].w + B[i].w) / 2 - GAP);
    const nTop = Math.max(1, ...B.map(b => b.top.length)), nBot = Math.max(1, ...B.map(b => b.bot.length));
    // escala vertical: 3 px/mm hasta 4 mm sobre el plato; por encima, comprimida para que la elevación máxima quepa
    const zUp = Math.max(4, ...T.up), zLow = Math.max(2, -Math.min(...T.low)), kz = 3, zc = 4, kz2 = Math.min(kz, 30 / Math.max(1, zUp - zc));
    const LpU = 32, yT0 = 30, yUp = yT0 + nTop * LH + 6, y0 = yUp + LpU + zc * kz + Math.max(0, zUp - zc) * kz2;
    const Y = z => y0 - (z <= zc ? z * kz : zc * kz + (z - zc) * kz2);
    const dieH = (zLow + 2.5) * kz, LpL = dieH + 3 + 15;       // el cuerpo del punzón inferior queda bajo el plato
    const Dmax = Math.max(M.DrMainU, M.DrMainL, M.DrPreU, M.DrPreL, 1), rOf = D => 12 + 12 * D / Dmax;
    const rollers = [];
    for (const q of T.stations) {
      if (q.c == null || q.kind === 'mark') continue;
      const main = q.kind === 'main', DU = main ? M.DrMainU : M.DrPreU, DL = main ? M.DrMainL : M.DrPreL;
      rollers.push({ x: q.cU != null ? q.cU : q.c, r: rOf(DU), D: DU, up: true });
      if (q.kind !== 'tamp') rollers.push({ x: q.cL != null ? q.cL : q.c, r: rOf(DL), D: DL, up: false });
    }
    const upAt = x => interp(T.x, T.up, x), lowAt = x => interp(T.x, T.low, x);
    let yBot = y0 + zLow * kz + LpL;
    for (const r of rollers) if (!r.up) yBot = Math.max(yBot, Y(lowAt(r.x)) + LpL + 2 * r.r);
    yBot += 5;
    const yB0 = yBot + 5, yAx = yB0 + nBot * LH + 5, H = Math.round(yAx + 20);
    const pp = pitch * kx, wt = clamp(g.W * kx, 5, pp * 0.56), wb = Math.min(pp - 3, Math.max(wt + 3, Math.min(22, pp * 0.6))), wh = Math.min(pp - 1.5, wb + 5);

    let s = '';
    const line = (x1, y1, x2, y2, st, w = 1, extra = '') => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${st}" stroke-width="${w}" ${extra}/>`;
    const text = (x, y, t, o2 = {}) => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${o2.a || 'middle'}" font-size="${o2.fs || FS}"${o2.b ? ' font-weight="700"' : ''} fill="${o2.c || 'var(--ink)'}"${o2.tip ? ` data-tip="${o2.tip}" tabindex="0" class="tp"` : ''}>${esc(t)}</text>`;

    // plato de la comprimidora y eje de cada rodillo
    s += `<rect x="0" y="${f1(y0)}" width="${W}" height="${f1(dieH)}" fill="var(--plate)"/>` + line(0, y0, W, y0, 'var(--ink)', 1.2);
    // con desfase, el eje de cada rodillo se dibuja en su propio plano: el superior, sobre el plato; el inferior, bajo él
    for (const q of T.stations) { if (q.c == null || q.kind === 'mark') continue;
      if (q.cU != null && q.cL != null && Math.abs(q.cL - q.cU) > 1e-9 && q.kind !== 'tamp') s += line(X(q.cU), yUp - 2, X(q.cU), y0, 'var(--axis)', 1, 'stroke-dasharray="3 3"') + line(X(q.cL), y0, X(q.cL), yBot, 'var(--axis)', 1, 'stroke-dasharray="3 3"');
      else s += line(X(q.c), yUp - 2, X(q.c), yBot, 'var(--axis)', 1, 'stroke-dasharray="3 3"'); }
    // alimentadores
    for (const b of B) if (b.kind === 'fill') {
      s += `<rect x="${f1(X(b.a))}" y="${f1(y0 - 17)}" width="${f1((b.b - b.a) * kx)}" height="16" rx="3" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.2"/><rect x="${f1(X(b.a) + 2)}" y="${f1(y0 - 11)}" width="${f1((b.b - b.a) * kx - 4)}" height="10" fill="var(--hl)" opacity=".45"/>`
        + text((X(b.a) + X(b.b)) / 2, y0 - 5.5, 'Alimentador', { fs: 10 });
    }
    // levas: recorrido de las cabezas de los punzones
    const path = (ys, sgn) => { let d = ''; for (let i = 0; i < T.x.length; i += 2) { const x = T.x[i]; if (x < xA || x > xB) continue; d += (d ? 'L' : 'M') + f1(X(x)) + ' ' + f1(Y(ys[i]) + sgn * ((sgn < 0 ? LpU : LpL) + 1.5)); } return d; };
    const ext = (ys, sgn) => { const L = (sgn < 0 ? LpU : LpL) + 1.5; return `M0 ${f1(Y(ys[ys.length - 1]) + sgn * L)}L${f1(X(0))} ${f1(Y(ys[0]) + sgn * L)}`; };
    s += `<path d="${ext(T.up, -1)}${path(T.up, -1).replace('M', 'L')}L${W} ${f1(Y(upAt(xB)) - LpU - 1.5)}" fill="none" stroke="var(--axis)" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="${ext(T.low, 1)}${path(T.low, 1).replace('M', 'L')}L${W} ${f1(Y(lowAt(xB)) + LpL + 1.5)}" fill="none" stroke="var(--axis)" stroke-width="3" stroke-linejoin="round"/>`;
    // rodillos
    for (const r of rollers) {
      const cy = r.up ? Y(upAt(r.x)) - LpU - 1.5 - r.r : Y(lowAt(r.x)) + LpL + 1.5 + r.r;
      s += `<circle cx="${f1(X(r.x))}" cy="${f1(cy)}" r="${f1(r.r)}" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.4"/>` + text(X(r.x), cy + 3.3, `Ø ${nf(r.D, 0)}`, { fs: 9.5 });
    }

    // estado del lecho a lo largo del arco: altura sobre la cara del punzón inferior
    const fills = T.stations.filter(q => q.kind === 'fill'), mark = T.stations.find(q => q.kind === 'mark');
    const xMainEnd = mainSt ? mainSt.c : Infinity, xOut = ejSt ? ejSt.b + 1.2 * pitch : Infinity;
    const bed = [];                                             // [x, h, fase] fase: 0 suelto, 1 apisonado o precomprimido, 2 comprimido
    { let h = 0, ph = 0;
      for (let i = 0; i < T.x.length; i++) {
        const x = T.x[i], zl = T.low[i], zu = T.up[i];
        if (fills.some(q => x >= q.a && x <= q.b)) { h = Math.max(0, -zl); if (ph > 1) ph = 0; }
        else if (h > 0 && zu - zl < h) { h = Math.max(0, zu - zl); ph = x >= xMainEnd - 1e-6 ? 2 : Math.max(ph, 1); }
        if (x >= xMainEnd && h > 0) ph = 2;
        if (x > xOut) { h = 0; ph = 0; }
        bed.push([x, h, ph]);
      } }
    const bedAt = x => { let a = 0, b = bed.length - 1; if (x <= bed[0][0]) return bed[0]; if (x >= bed[b][0]) return bed[b]; while (b - a > 1) { const m = (a + b) >> 1; if (bed[m][0] <= x) a = m; else b = m; } return bed[a]; };
    const hMark = mark ? bedAt(mark.a)[1] : 0, hFill2 = mark && fills[1] ? bedAt(fills[1].b)[1] : 0;

    // matrices y punzones, uno por paso; un punzón queda en el eje del rodillo de compresión principal
    const c0 = mainSt ? mainSt.c : 0, k0 = Math.ceil((xA + pitch * 0.35 - c0) / pitch), k1 = Math.floor((xB - pitch * 0.35 - c0) / pitch);
    const punch = (cx, yTip, sgn) => {                           // sgn −1: punzón superior (cuerpo hacia arriba); +1: inferior
      const tip = sgn < 0 ? 12 : dieH + 3, L = sgn < 0 ? LpU : LpL, y1 = yTip + sgn * tip, y3 = yTip + sgn * (L - 6), y2 = y3 - sgn * 2, y4 = yTip + sgn * L;
      const r = (x, ya, w, yb) => `<rect x="${f1(x - w / 2)}" y="${f1(Math.min(ya, yb))}" width="${f1(w)}" height="${f1(Math.abs(yb - ya))}"/>`;
      return `<g fill="var(--steel)" stroke="var(--ink)" stroke-width="1">${r(cx, yTip, wt, y1)}${r(cx, y1, wb, y2)}${r(cx, y2, wb * 0.7, y3)}<rect x="${f1(cx - wh / 2)}" y="${f1(Math.min(y3, y4))}" width="${f1(wh)}" height="${f1(Math.abs(y4 - y3))}" rx="2.5"/></g>`;
    };
    for (let k = k0; k <= k1; k++) {
      const x = c0 + k * pitch, cx = X(x), zu = upAt(x), zl = lowAt(x), [, h, ph] = bedAt(x);
      s += `<rect x="${f1(cx - wt / 2 - 0.6)}" y="${f1(y0)}" width="${f1(wt + 1.2)}" height="${f1(dieH)}" fill="var(--surface)"/>`;
      if (h > 0.02) {
        const top = Math.min(zl + h, zu, ph === 2 ? Infinity : 0.0), yt = Y(Math.max(top, zl + 0.02)), yb = Y(zl);
        s += `<rect x="${f1(cx - wt / 2)}" y="${f1(yt)}" width="${f1(wt)}" height="${f1(Math.max(1.2, yb - yt))}" fill="var(--hl)" opacity="${ph === 2 ? 1 : ph === 1 ? 0.7 : 0.45}"${ph === 2 ? ' stroke="var(--ink)" stroke-width="1"' : ''}/>`;
        if (mark && x > mark.a && R.core && hFill2 > 0) {       // núcleo dentro del lecho (esquemático)
          const fr = clamp(h / hFill2, 0.2, 1), cw = clamp(R.core.D / g.W, 0.2, 0.9) * wt, chh = Math.max(1.5, Math.min(R.core.h, h * 0.7) * kz), yc = Y(zl + hMark * fr) - chh;
          s += `<rect x="${f1(cx - cw / 2)}" y="${f1(yc)}" width="${f1(cw)}" height="${f1(chh)}" fill="var(--ink)" opacity=".55"/>`;
        }
      }
      s += punch(cx, Y(zu), -1) + punch(cx, Y(zl), 1);
    }
    // descarga
    if (ejSt) {
      const xs = X(ejSt.b + 1.4 * pitch);
      s += `<path d="M${f1(xs - 10)} ${f1(y0 - 14)}L${f1(xs + 3)} ${f1(y0 - 14)}L${f1(xs + 3)} ${f1(y0 - 1)}Z" fill="var(--steel)" stroke="var(--ink)" stroke-width="1"/>` + text(xs - 3, y0 - 19, 'Rascador', { fs: 10, c: 'var(--ink2)' });
    }
    if (mark) { const xm = X(mark.a); s += `<path d="M${f1(xm)} ${f1(y0 - 30)}V${f1(y0 - 4)}M${f1(xm - 4)} ${f1(y0 - 10)}L${f1(xm)} ${f1(y0 - 4)}L${f1(xm + 4)} ${f1(y0 - 10)}" fill="none" stroke="var(--ink)" stroke-width="1.4"/>`; }

    // tramo de cada estación, nombre y textos junto a sus piezas
    for (const b of B) {
      const xm = X(b.x);
      if (b.b > b.a) s += line(X(b.a), 7, X(b.b), 7, 'var(--ink)', 1.6) + line(X(b.a), 4, X(b.a), 10, 'var(--ink)', 1.2) + line(X(b.b), 4, X(b.b), 10, 'var(--ink)', 1.2);
      else s += `<circle cx="${f1(xm)}" cy="7" r="2.5" fill="var(--ink)"/>`;
      if (Math.abs(b.cx - xm) > 10) s += line(xm, 7, b.cx, 13, 'var(--ink2)', 0.8);
      s += text(b.cx, 24, b.n, { fs: 12, b: true });
      b.top.forEach((l, i) => { s += text(b.cx, yT0 + (i + 0.75) * LH, l[0], { tip: l[1] }); });
      b.bot.forEach((l, i) => { s += text(b.cx, yB0 + (i + 0.75) * LH, l[0], { tip: l[1] }); });
    }
    // eje: arco desarrollado y tiempo desde el inicio del llenado
    const step = [20, 25, 50, 100, 200, 250, 500].find(q => q * kx >= 96) || 500;
    s += line(X(0), yAx, X(xB - pitch * 0.6), yAx, 'var(--axis)', 1);
    for (let x = 0; x <= xB - pitch * 0.6; x += step) s += line(X(x), yAx, X(x), yAx + 4, 'var(--axis)', 1) + text(X(x), yAx + 15, `${nf(x, 0)} mm · ${nf(x / v * 1000, 0)} ms`, { fs: 10, c: 'var(--ink2)' });
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Plano lineal desarrollado de la comprimidora rotativa con los parámetros de proceso de cada estación">${s}</svg>`, w: W, h: H, kx, kz, kz2, zc, stations: B };
  }
  root.SimPress = { svg, blocks };
})(typeof window !== 'undefined' ? window : globalThis);
