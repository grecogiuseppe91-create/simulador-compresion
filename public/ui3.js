/* Interfaz, tercera parte: vista «Mezcla». Mapa radial 3D de los atributos de la mezcla, su peso sobre los CQAs del comprimido,
   objetivos por atributo, contraste con el MCS y propuestas de formulación. Depende de ui.js, ui2.js y blend.js. */
(function () {
  'use strict';
  const UI = window.SimUI, BL = window.SimBlend, { $, $$, nf, esc, clamp, VIEWS } = UI;
  const gS = () => UI.S, gR = () => UI.R;
  const PITCH3 = 0.9, R0 = 1.5, ZH = 4.6;
  const rad = r => R0 + (10 - R0) * Math.min(10, Math.max(0, r)) / 10;   // radio en pantalla: el 0 de la escala está en el borde del núcleo
  const V = { yaw: 0.36, pitch: PITCH3, sel: null, ov: 0, hover: null };
  let PRO = null, proT = 0, HIT = [], UNDO = null, TW = null, LAST = null, raf = 0;
  const li = () => Math.min(gS().ui.layer || 0, gR().nL - 1);
  const lname = i => (gR().nL > 1 || gS().mode === 'tit' ? UI.layerName(i) : 'Mezcla');
  const fv = (a, x) => (x == null || !Number.isFinite(x) ? '–' : nf(x, a.d) + (a.u ? ' ' + a.u : ''));
  const RSHORT = n => (/^Decapado/.test(n) ? 'Decapado' : /^Adherencia/.test(n) ? 'Adherencia' : /^Baja resistencia/.test(n) ? 'Dureza baja' : /^Fuerza de eyección/.test(n) ? 'Eyección'
    : /^Delaminación de la interfaz/.test(n) ? n.replace('Delaminación de la interfaz', 'Interfaz') : /^Fisura/.test(n) ? 'Cubierta lateral' : n);
  // índices de riesgo en los que cada atributo puede intervenir (estructura del análisis de riesgo; los seis primeros índices son fijos)
  const STRUCT = { fi: [4], carr: [4], dmin: [4], air: [0, 1], sf: [0, 1], vis: [0, 1], st: [2, 3], er: [0, 1], res: [0, 1], tau: [5], lub: [2], tm: [2], fin: [2], moi: [2] };
  const sg = (x, d) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${nf(Math.abs(x), d)}`;
  const proOf = l => (PRO && PRO.li === l && PRO.sig === sigOf() ? PRO.p : null);
  const sigOf = () => { const S = gS(); return JSON.stringify([S.mode, S.m, S.t, S.layers, S.c, S.a, S.x, S.ctl]); };
  const afterOf = l => { const p = proOf(l); return p && V.ov >= 0 && p.top[V.ov] ? p.top[V.ov] : null; };

  /* ================= Mapa radial 3D (canvas) ================= */
  const wrap = (s, n, k = 2) => { const w = s.split(' '), out = ['']; for (const x of w) { if ((out[out.length - 1] + ' ' + x).trim().length > n && out[out.length - 1]) out.push(x); else out[out.length - 1] = (out[out.length - 1] + ' ' + x).trim(); }
    if (out.length > k) { out[k - 1] = out.slice(k - 1).join(' '); out.length = k; } return out; };
  function paint(cv, wForced, l, o = {}) {
    const css = getComputedStyle(document.documentElement), col = n => css.getPropertyValue(n).trim();
    const R = gR(), m = BL.map(R, l), ax = m.axes, n = ax.length, after = o.after || null;
    const yaw = o.yaw != null ? o.yaw : V.yaw, pitch = o.pitch != null ? o.pitch : V.pitch, sp = Math.sin(pitch), cp = Math.cos(pitch);
    const dpr = wForced ? 2 : Math.min(2, window.devicePixelRatio || 1), W = wForced || cv.clientWidth || 640, H = Math.round(W * (o.ratio || (W < 520 ? 0.86 : 0.68)));
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (wForced) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); }
    const narrow = W < 520, wrapN = narrow ? 11 : 15;
    c.font = '600 11px Figtree, system-ui, sans-serif';
    const labW = narrow ? 14 : Math.max(...ax.map(a => Math.max(...wrap(a.s, wrapN).map(t => c.measureText(t).width)))) + 8;
    const Rpx = Math.max(40, Math.min(W * (narrow ? 0.42 : 0.285), (W / 2 - labW - 4) / 1.075, (H - 74) / (2.26 * sp + ZH / 10 * cp))), sc = Rpx / 10, cx = W / 2, cy = 34 + ZH * sc * cp + 1.13 * Rpx * sp;
    const P = (r, th, z) => [cx + r * Math.cos(th) * sc, cy + r * Math.sin(th) * sc * sp - z * sc * cp];
    const th = j => yaw + (j + 0.5) * 2 * Math.PI / n - Math.PI / 2, hw = Math.PI / n * 0.8;
    // valores (con transición) y escala de altura
    const now = ax.map(a => [a.r, a.pts]), vals = o.vals || now;
    const ptsMax = Math.max(20, Math.ceil(Math.max(...ax.map(a => a.pts), ...(after ? after.m1.axes.map(a => a.pts) : [0])) / 10 - 1e-9) * 10);
    const ink = col('--ink'), ink2 = col('--ink2'), grid = col('--grid'), axis = col('--axis'), surf = col('--surface'), surf2 = col('--surface2');
    const poly = (pts, fill, stroke, lw, dash) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.setLineDash(dash || []); c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); c.setLineDash([]); } };
    const ring = (r, st, lw, dash) => { c.beginPath(); c.ellipse(cx, cy, r * sc, r * sc * sp, 0, 0, 2 * Math.PI); c.setLineDash(dash || []); c.strokeStyle = st; c.lineWidth = lw; c.stroke(); c.setLineDash([]); };
    const arcPts = (r, a0, a1, z, k = 8) => Array.from({ length: k + 1 }, (_, i) => P(r, a0 + (a1 - a0) * i / k, z));
    // suelo: disco, familias en bandas alternas, anillos y radios
    c.beginPath(); c.ellipse(cx, cy, 10 * sc, 10 * sc * sp, 0, 0, 2 * Math.PI); c.fillStyle = surf; c.fill();
    let j0 = 0;
    BL.GROUPS.forEach((g, gi) => { const k = ax.filter(a => a.gi === gi).length; if (!k) return;
      const a0 = th(j0) - Math.PI / n, a1 = th(j0 + k - 1) + Math.PI / n;
      if (gi % 2 === 0) poly([P(0, 0, 0)].concat(arcPts(10, a0, a1, 0, 6 * k)), surf2);
      j0 += k; });
    [2.5, 7.5].forEach(r => ring(rad(r), grid, 1)); ring(10, axis, 1.2); ring(R0, axis, 1); ring(rad(5), ink2, 1.4, [5, 4]);
    for (let j = 0; j < n; j++) { const a = P(R0, th(j), 0), b = P(10, th(j), 0); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.strokeStyle = grid; c.lineWidth = 1; c.stroke(); }
    // contorno tras la propuesta: sobre el suelo en 3D, sobre los sectores en planta
    const flat = cp <= 0.02;
    const drawAfter = () => { if (!after) return; const pts = after.m1.axes.map((a, j) => P(rad(a.r), th(j), 0)); poly(pts, null, flat ? surf : null, 3.4); poly(pts, null, ink, 1.6, [6, 4]);
      after.m1.axes.forEach((a, j) => { if (Math.abs(a.r - ax[j].r) < 0.05) return; c.beginPath(); c.arc(pts[j][0], pts[j][1], 3.4, 0, 6.3); c.fillStyle = ink; c.fill(); c.strokeStyle = surf; c.lineWidth = 1; c.stroke(); }); };
    if (!flat) drawAfter();
    // prismas: radio = puntuación; altura = puntos que aporta al comprimido
    const shade = (fill, k) => { c.fillStyle = `rgba(0,0,0,${k})`; c.fill(); };
    const items = ax.map((a, j) => { const t = th(j), r = Math.max(R0 + 0.35, rad(vals[j][0])), h = Math.max(0.05, vals[j][1] / ptsMax * ZH); return { a, j, t, r, h, depth: Math.sin(t) * (R0 + r) / 2 }; }).sort((x, y) => x.depth - y.depth);
    HIT = [];
    const drawPrism = it => {
      const { a, t, r, h } = it, a0 = t - hw, a1 = t + hw, fillc = col('--' + a.cls), polys = [];
      const face = (pts, k) => { poly(pts, fillc, null); if (k) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); shade(null, k); }
        c.strokeStyle = surf; c.lineWidth = 0.8; c.stroke(); polys.push(pts); };
      if (cp > 0.02) {
        if (-Math.sin(t) > 0) face(arcPts(R0, a0, a1, 0).concat(arcPts(R0, a1, a0, h)), 0.34);                                     // pared interior
        if (-Math.cos(a0) > 0) face([P(R0, a0, 0), P(r, a0, 0), P(r, a0, h), P(R0, a0, h)], 0.28);                                  // pared lateral
        if (Math.cos(a1) > 0) face([P(R0, a1, 0), P(r, a1, 0), P(r, a1, h), P(R0, a1, h)], 0.28);
        for (let i = 0; i < 8; i++) { const b0 = a0 + (a1 - a0) * i / 8, b1 = a0 + (a1 - a0) * (i + 1) / 8; if (Math.sin((b0 + b1) / 2) <= 0) continue;   // pared exterior visible
          const q = [P(r, b0, 0), P(r, b1, 0), P(r, b1, h), P(r, b0, h)]; c.beginPath(); q.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = fillc; c.fill(); shade(null, 0.16); polys.push(q); }
      }
      const top = arcPts(r, a0, a1, h).concat(arcPts(R0, a1, a0, h));
      const on = V.sel === a.k, hv = V.hover === a.k && !wForced;
      poly(top, fillc, on || hv ? ink : surf, on ? 2.2 : hv ? 1.6 : 0.8); polys.push(top);
      HIT.push({ k: a.k, polys });
    };
    items.forEach(drawPrism);
    if (flat) drawAfter();
    // escala de radios, en el hueco entre el último sector y el primero
    c.font = '10px Figtree, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    { const a = yaw - Math.PI / 2; [[0, '0'], [5, '5'], [10, '10']].forEach(([r, t]) => { const p = P(rad(r), a, 0); c.strokeStyle = surf; c.lineWidth = 3.5; c.strokeText(t, p[0], p[1]); c.fillStyle = ink; c.fillText(t, p[0], p[1]); }); }
    // escala de alturas, fija en la esquina (no se dibuja en planta)
    if (cp > 0.12) { const hpx = ZH * sc * cp, x0 = 14, y1 = H - 16, y0 = y1 - hpx;
      c.strokeStyle = ink2; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.stroke();
      c.font = '10px Figtree, system-ui, sans-serif'; c.fillStyle = ink2; c.textAlign = 'left'; c.textBaseline = 'middle';
      [0, 0.5, 1].forEach(f => { const y = y1 - hpx * f; c.beginPath(); c.moveTo(x0 - 3, y); c.lineTo(x0 + 3, y); c.stroke(); c.fillText(nf(ptsMax * f, 0), x0 + 7, y); });
      c.textBaseline = 'alphabetic'; c.fillText('Altura (puntos)', x0 - 4, y0 - 9); }
    // rótulos de los atributos
    ax.forEach((a, j) => {
      const t = th(j), p = P(10.75, t, 0), cs = Math.cos(t), sn = Math.sin(t), lines = wrap(a.s, wrapN), on = V.sel === a.k;
      if (narrow) { const q = P(10.95, t, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.font = `${on ? '700' : '600'} 11px Figtree, system-ui, sans-serif`; c.fillText(String(j + 1), q[0], q[1] + (sn < -0.3 ? -3 : sn > 0.3 ? 3 : 0)); return; }
      c.textAlign = cs > 0.28 ? 'left' : cs < -0.28 ? 'right' : 'center'; c.textBaseline = 'middle';
      const lh = 12, tot = (lines.length + 1) * lh, y0 = p[1] + (sn > 0.3 ? 6 : sn < -0.3 ? -tot + 4 : -tot / 2 + 6), x = p[0] + (cs > 0.28 ? 4 : cs < -0.28 ? -4 : 0);
      c.fillStyle = ink; c.font = `${on ? '700' : '600'} 11px Figtree, system-ui, sans-serif`;
      lines.forEach((s, k) => c.fillText(s, x, y0 + k * lh));
      c.fillStyle = ink2; c.font = '10.5px Figtree, system-ui, sans-serif'; c.fillText(`${nf(a.r, 1)} · ${a.level.toLowerCase()}`, x, y0 + lines.length * lh);
    });
    return { W, H, m };
  }
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawMap(animate) {
    const cv = $('#mzCv'); if (!cv) return;
    const l = li(), m = BL.map(gR(), l), now = m.axes.map(a => [a.r, a.pts]), o = { after: afterOf(l) };
    cancelAnimationFrame(raf);
    if (animate && LAST && LAST.length === now.length && !reduced() && LAST.some((p, j) => Math.abs(p[0] - now[j][0]) > 0.02 || Math.abs(p[1] - now[j][1]) > 0.05)) {
      const from = LAST, t0 = performance.now();
      const step = t => { const u = clamp((t - t0) / 360, 0, 1), e = u * u * (3 - 2 * u);
        paint(cv, null, l, Object.assign({ vals: now.map((p, j) => [from[j][0] + (p[0] - from[j][0]) * e, from[j][1] + (p[1] - from[j][1]) * e]) }, o));
        if (u < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    } else paint(cv, null, l, o);
    LAST = now;
    const key = $('#mzKey'); if (key) { key.hidden = !((cv.clientWidth || 640) < 520);
      if (!key.hidden) key.innerHTML = m.axes.map((a, j) => `<li class="${V.sel === a.k ? 'on' : ''}"><button type="button" class="axb" data-ax="${a.k}"><b>${j + 1}</b> ${esc(a.s)}</button><span class="lv ${a.cls}">${nf(a.r, 1)}</span></li>`).join(''); }
  }
  const inPoly = (pts, x, y) => { let inq = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inq = !inq; } return inq; };
  const hitAt = (x, y) => { for (let i = HIT.length - 1; i >= 0; i--) if (HIT[i].polys.some(p => inPoly(p, x, y))) return HIT[i].k; return null; };
  function bindMap(v) {
    const cv = $('#mzCv', v), tip = $('#mzTip', v); let drag = null, moved = 0;
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };
    const showTip = (k, x, y, r) => { if (!k) { tip.hidden = true; return; } const a = BL.map(gR(), li()).axes.find(q => q.k === k); if (!a) { tip.hidden = true; return; }
      tip.innerHTML = `<b>${esc(a.n)}</b><span>${esc(a.q)}: ${esc(fv(a, a.x))}</span><span>Radio ${nf(a.r, 1)} de 10 · ${a.level.toLowerCase()}</span><span>${a.pts > 0.05 ? `Aporta ${nf(a.pts, 1)} puntos de riesgo al comprimido` : 'Ahora no aporta puntos de riesgo'}</span><span class="g">${esc(BL.GROUPS[a.gi].n)}</span>`;
      tip.hidden = false; tip.style.left = clamp(x + 14, 4, r.width - 236) + 'px'; tip.style.top = clamp(y + 12, 4, r.height - 96) + 'px'; };
    cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      const [x, y, r] = pos(e);
      if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); V.yaw += dx * 0.01; V.pitch = clamp(V.pitch + dy * 0.006, 0.42, Math.PI / 2); drag = [e.clientX, e.clientY]; tip.hidden = true; syncSeg(v); paint(cv, null, li(), { after: afterOf(li()) }); return; }
      const k = hitAt(x, y); if (k !== V.hover) { V.hover = k; paint(cv, null, li(), { after: afterOf(li()) }); }
      cv.style.cursor = k ? 'pointer' : 'grab'; showTip(k, x, y, r);
    });
    cv.addEventListener('pointerup', e => { const was = drag; drag = null; if (!was || moved > 5) return; const [x, y] = pos(e), k = hitAt(x, y); select(k === V.sel ? null : k, v); });
    cv.addEventListener('pointerleave', () => { if (drag) return; tip.hidden = true; if (V.hover) { V.hover = null; paint(cv, null, li(), { after: afterOf(li()) }); } });
    cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (!d) return; e.preventDefault();
      V.yaw += d[0]; V.pitch = clamp(V.pitch + d[1], 0.42, Math.PI / 2); syncSeg(v); paint(cv, null, li(), { after: afterOf(li()) }); });
  }
  const syncSeg = v => $$('[data-mzview]', v).forEach(b => b.setAttribute('aria-pressed', String((b.dataset.mzview === 'top') === (V.pitch > Math.PI / 2 - 0.02))));
  function select(k, v) { V.sel = k; drawMap(false); side(v); $$('#mzTgt [data-ax]', v).forEach(b => b.closest('tr').classList.toggle('on', b.dataset.ax === k)); }

  /* ================= Paneles ================= */
  function side(v) {
    const R = gR(), l = li(), m = BL.map(R, l), I = m.idx, p = proOf(l);
    const tile = (lab, val, sub, tip) => `<div class="mzt" data-tip="t:${tip}" tabindex="0"><span class="l">${lab}</span><b>${val}</b><span class="s">${sub}</span></div>`;
    $('#mzIdx', v).innerHTML = tile('Atributos aceptables', `${I.ok} de ${I.n}`, `fracción ${nf(I.ip, 2)}`, 'mzip') + tile('Radio medio', nf(I.mean, 1), 'de 10', 'mzmean')
      + tile('Radio medio ponderado', nf(I.wmean, 1), 'por el peso en los índices', 'mzw') + tile('Peso sobre el comprimido', nf(I.pts, 0), 'puntos de riesgo', 'mzpts');
    const a = m.axes.find(q => q.k === V.sel) || m.axes.reduce((x, y) => (y.pts > x.pts + 1e-9 || (Math.abs(y.pts - x.pts) < 1e-9 && y.r < x.r) ? y : x), m.axes[0]);
    const auto = !m.axes.some(q => q.k === V.sel);
    const hits = a.hit.length ? `<ul>${a.hit.map(h => `<li>${esc(h.name)}: <b>${nf(h.pts, 1)}</b> puntos (peso del ${nf(h.share * 100, 0)} % en el índice)</li>`).join('')}</ul>`
      : `<p>Ahora no aporta puntos a ningún índice${R.nL > 1 && a.v > 0.02 ? ': otra capa determina el factor' : ''}.</p>`;
    const tg = a.tgt == null ? 'cumple con cualquier valor a esta concentración' : `${a.up ? '≥' : '≤'} ${fv(a, a.tgt)}`;
    const bx = p && p.byAxis[a.k];
    const chg = !p ? 'Calculando…' : bx ? `${esc(bx.r.label)}: radio ${nf(a.r, 1)} → ${nf(bx.r.m1.axes.find(q => q.k === a.k).r, 1)}.`
      : a.kind === 'medido' ? 'Ninguno: depende de un dato medido de la mezcla, que el modelo no deduce de la composición.' : 'Ninguno de los cambios evaluados lo mejora sin empeorar otro índice más de 5 puntos.';
    $('#mzSel', v).innerHTML = `<h3><span class="lv ${a.cls}">${a.level}</span>${esc(a.n)}</h3>
      ${auto ? '<p class="note">Atributo con más peso sobre el comprimido. Pulse otro en el mapa o en la tabla de objetivos.</p>' : ''}
      <dl class="mzd">
        <dt>${esc(a.q)}</dt><dd><b>${esc(fv(a, a.x))}</b> · radio ${nf(a.r, 1)} de 10</dd>
        <dt>Objetivo (radio 5)</dt><dd>${esc(tg)} · óptimo (radio 10): ${a.up ? '≥' : '≤'} ${esc(fv(a, a.opt))}</dd>
        <dt>Peso sobre el comprimido</dt><dd>${hits}</dd>
        <dt>Qué lo mueve en el modelo</dt><dd>${esc(a.inp)} <span class="kd">Dato ${a.kind === 'modelo' ? 'calculado por el modelo' : a.kind === 'medido' ? 'medido en la mezcla' : 'de la composición'}.</span></dd>
        <dt>Mejor cambio de composición evaluado</dt><dd>${chg}</dd>
        <dt>Medidas documentadas</dt><dd><ul>${BL.LIT[a.g].map(t => `<li>${esc(t)}</li>`).join('')}</ul></dd>
      </dl>`;
  }
  function impact() {
    const R = gR(), l = li(), m = BL.map(R, l), rk = R.risks;
    const cell = (a, ri) => { const h = a.hit.find(q => q.ri === ri);
      if (h) return `<td class="n" style="--k:${clamp(h.pts / 30, 0.06, 1).toFixed(2)}">${nf(h.pts, 1)}</td>`;
      return (STRUCT[a.k] || []).includes(ri) ? '<td class="z">0,0</td>' : '<td></td>'; };
    let h = `<div class="tbw"><table class="tb mzi"><thead><tr><th scope="col">Atributo de la mezcla</th><th scope="col">Radio</th>${rk.map(r => `<th scope="col">${esc(RSHORT(r.name))}</th>`).join('')}<th scope="col">Suma</th></tr></thead><tbody>`;
    BL.GROUPS.forEach((g, gi) => { const as = m.axes.filter(a => a.gi === gi); if (!as.length) return;
      h += `<tr><td class="grp" colspan="${rk.length + 3}">${esc(g.n)}</td></tr>` + as.map(a => `<tr><td>${esc(a.n)}</td><td>${nf(a.r, 1)}</td>${rk.map((r, ri) => cell(a, ri)).join('')}<td><b>${nf(a.pts, 1)}</b></td></tr>`).join(''); });
    const colSum = rk.map((r, ri) => m.axes.reduce((s, a) => s + a.hit.filter(q => q.ri === ri).reduce((x, y) => x + y.pts, 0), 0));
    h += `<tr class="tot"><td>Puntos que aporta esta mezcla</td><td></td>${colSum.map(x => `<td><b>${nf(x, 1)}</b></td>`).join('')}<td><b>${nf(m.idx.pts, 1)}</b></td></tr>`
      + `<tr class="tot"><td>Índice de riesgo del comprimido (0–100)</td><td></td>${rk.map(r => `<td>${nf(r.score, 0)}</td>`).join('')}<td></td></tr></tbody></table></div>`;
    return h + `<p class="cap">Cada celda: puntos de 100 que el atributo aporta al índice (peso del factor × su posición entre el límite favorable y el desfavorable). «0,0»: interviene en el índice, pero ahora no aporta puntos${R.nL > 1 ? ' o lo determina otra capa' : ''}. La diferencia hasta el índice corresponde a factores que no son de la mezcla (tooling, proceso${R.nL > 1 ? ', otras capas' : ''}) o al mínimo del 45 % del factor más alto.</p>`;
  }
  function targets() {
    const m = BL.map(gR(), li());
    let h = '<div class="tbw"><table class="tb mzg"><thead><tr><th scope="col">Atributo</th><th scope="col">Magnitud</th><th scope="col">Valor</th><th scope="col">Radio</th><th scope="col">Nivel</th><th scope="col">Objetivo (radio 5)</th><th scope="col">Óptimo (radio 10)</th><th scope="col">Peso actual (puntos)</th><th scope="col">Dato</th></tr></thead><tbody>';
    BL.GROUPS.forEach((g, gi) => { const as = m.axes.filter(a => a.gi === gi); if (!as.length) return;
      h += `<tr><td class="grp" colspan="9">${esc(g.n)}</td></tr>` + as.map(a => `<tr class="${V.sel === a.k ? 'on' : ''}"><td><button type="button" class="axb" data-ax="${a.k}">${esc(a.n)}</button></td><td>${esc(a.q)}</td><td>${esc(fv(a, a.x))}</td><td>${nf(a.r, 1)}</td><td><span class="lv ${a.cls}">${a.level}</span></td><td>${a.tgt == null ? 'cumple' : `${a.up ? '≥' : '≤'} ${esc(fv(a, a.tgt))}`}</td><td>${a.up ? '≥' : '≤'} ${esc(fv(a, a.opt))}</td><td>${nf(a.pts, 1)}</td><td>${a.kind}</td></tr>`).join(''); });
    return h + '</tbody></table></div><p class="cap">Radio = 10 × (1 − posición del atributo entre su límite favorable y su límite desfavorable), con los límites del análisis de riesgo. Dato «medido»: se introduce en «Atributos críticos de calidad (CQAs)»; «composición»: sale de la fórmula; «modelo»: lo calcula el simulador con la mezcla y el proceso, y cambia con la velocidad, la fuerza y el tooling.</p>';
  }
  function mcsHTML() {
    const rows = BL.mcs(gR(), li());
    return `<div class="tbw"><table class="tb mzm"><thead><tr><th scope="col">Propiedad</th><th scope="col">Valor</th><th scope="col">Valor guía</th><th scope="col">Dentro de la guía</th><th scope="col">Nota</th></tr></thead><tbody>${rows.map(r =>
      `<tr><td>${esc(r.n)}</td><td>${r.v == null ? '–' : nf(r.v, r.d)} ${r.v == null ? '' : esc(r.u)}</td><td>${esc(r.guide)}</td><td>${r.ok == null ? '–' : r.ok ? 'Sí' : '<b>No</b>'}</td><td>${esc(r.note)}</td></tr>`).join('')}</tbody></table></div>
      <p class="cap">Valores guía de un material ideal para compresión directa (Leane et al., 2015, tabla 2, adaptada de McCormick, 2005). Son una orientación independiente del proceso, no un criterio de aceptación. ${esc(BL.MCS_NA)}</p>`;
  }
  const compTxt = cs => { const sw = cs.reduce((s, c) => s + c.w, 0) || 1; return cs.map(c => `${c.name.replace(/\s*\(.*\)$/, '')} ${nf(c.w / sw * 100, c.w % 1 ? 2 : 1)} %`).join(' · '); };
  function proposals(v) {
    const el = $('#mzPro', v); if (!el) return;
    const l = li(), p = proOf(l), R = gR();
    if (!p) { el.innerHTML = '<p class="note">Calculando las variantes de composición…</p>'; return; }
    const b = p.base, cal = p.calibrated;
    let h = '';
    if (!p.nExch) h += '<p class="note">La fórmula no tiene ningún excipiente intercambiable: todos los componentes están marcados como fracción fija o como lubricante. Desmarque «Fracción fija» en las propiedades del componente (panel «Formulación») para evaluar intercambios.</p>';
    if (!p.top.length) h += `<p>De ${p.n} variantes de composición evaluadas, ninguna mejora el conjunto de índices de riesgo en más de 0,5 puntos sin empeorar alguno más de 5 puntos.${BL.map(R, l).axes.some(a => a.kind === 'medido' && a.r < 5) ? ' Los atributos por debajo del radio 5 son datos medidos de la mezcla (flujo, densidades, tamaño de partícula o humedad): véanse sus objetivos y las medidas documentadas.' : ''}</p>`;
    else h += p.top.map((r, i) => {
      const d = r.d.map((x, k) => [x, b.risks[k].name]).filter(q => Math.abs(q[0]) >= 0.05);
      const o = r.out, o0 = b.out;
      return `<div class="pp${V.ov === i ? ' on' : ''}"><div class="pt"><span class="pn">${i + 1}</span>${esc(r.label)}</div>
        <div class="pc">Composición resultante: ${esc(compTxt(r.comps))}</div>
        <div class="pd">${d.map(q => `<span class="ch ${q[0] < 0 ? 'dn' : 'up'}">${esc(RSHORT(q[1]))} ${sg(q[0], 1)}</span>`).join('')}</div>
        <div class="po">Resistencia a la tracción ${nf(o0.st, 2)} → <b>${nf(o.st, 2)}</b> MPa · resistencia a la ruptura ${nf(o0.Fb, 0)} → <b>${nf(o.Fb, 0)}</b> N · recuperación elástica axial ${nf(o0.er, 2)} → <b>${nf(o.er, 2)}</b> % · tensión de eyección ${nf(o0.tau, 2)} → <b>${nf(o.tau, 2)}</b> MPa · SRS ${nf(o0.srs, 1)} → <b>${nf(o.srs, 1)}</b> % · radio medio ponderado ${nf(b.map.idx.wmean, 2)} → <b>${nf(r.m1.idx.wmean, 2)}</b></div>
        <div class="pb"><button type="button" class="btn ghost small" data-ppsel="${i}" aria-pressed="${V.ov === i}">${V.ov === i ? 'En el mapa (contorno discontinuo)' : 'Ver en el mapa'}</button><button type="button" class="btn ghost small" data-ppapply="${i}" ${cal ? 'disabled' : ''}>Aplicar a la formulación</button></div></div>`; }).join('');
    if (UNDO && UNDO.li === l) h += '<div class="pb"><button type="button" class="btn ghost small" data-ppundo="1">Deshacer el último cambio aplicado</button></div>';
    h += `<p class="cap">Cada propuesta se obtiene recalculando la simulación completa con la nueva composición (${p.n} variantes: intercambios de 5, 10 y 20 puntos porcentuales entre excipientes y cambios de ±0,25 y ±0,5 puntos de lubricante). Índices: cambio en puntos de cada índice de riesgo del comprimido. Solo cambian las propiedades que el modelo obtiene de la composición con sus reglas de mezcla (presión de fluencia, SRS, σ0, b, módulo de Young, coeficiente de Poisson, densidad real, lubricante y punto de fusión). Densidades aparente y compactada, tamaño de partícula, flujo y humedad son datos medidos y deben medirse de nuevo en la mezcla modificada. Los componentes marcados como fracción fija no se modifican.${cal ? ' Esta mezcla usa datos experimentales: a los valores en uso se les aplica la variación relativa que predicen las reglas de mezcla, y «Aplicar» queda desactivado porque esos datos corresponden a la fórmula actual.' : ''}</p>`;
    el.innerHTML = h;
  }
  function schedule(v) {
    clearTimeout(proT);
    const l = li(), sig = sigOf();
    if (PRO && PRO.li === l && PRO.sig === sig) { proposals(v); return; }
    proposals(v);
    proT = setTimeout(() => { if (UI.tab !== 'mezcla') return; PRO = { li: l, sig, p: BL.propose(gS(), gR(), l) }; if (!(V.ov < PRO.p.top.length)) V.ov = PRO.p.top.length ? 0 : -1; if (V.ov < 0 && PRO.p.top.length) V.ov = 0;
      proposals(v); side(v); drawMap(false); }, 160);
  }

  /* ================= Textos de ayuda ================= */
  Object.assign(UI.TT, {
    mzmap: () => ['Cómo leer el mapa', [['Radio', 'Puntuación del atributo de 0 a 10: 10 en su límite favorable y 0 en el desfavorable, con los límites del análisis de riesgo. El anillo discontinuo marca el radio 5, punto medio entre ambos.'],
      ['Altura', 'Puntos de riesgo que el atributo aporta ahora a los índices del comprimido. Un sector corto y alto es un atributo deficiente que pesa sobre el comprimido; uno corto y plano es deficiente, pero ahora no pesa.'],
      ['Color', 'Nivel del atributo: favorable (radio de 7,5 a 10), aceptable (de 5 a 7,5), en riesgo (de 2,5 a 5) o crítico (menos de 2,5).'],
      ['Contorno discontinuo', 'Radios que resultan de la propuesta de formulación seleccionada.'],
      ['Uso', 'Arrastre para girar e inclinar; con el teclado, las flechas. Pulse un sector para ver su detalle.'],
      ['Relación con SeDeM', 'El diagrama SeDeM representa doce parámetros del polvo con radios de 0 a 10 y aceptación en 5 (Suñé-Negre et al., 2008). Este mapa conserva esa lectura y añade lo que SeDeM no incluye: atributos de compactación, dependencia del proceso y peso de cada atributo sobre el comprimido.']]],
    mzip: () => ['Atributos aceptables', [['Cálculo', 'Número de atributos con radio igual o superior a 5 ÷ número de atributos.'], ['Equivalencia', 'Es el índice paramétrico (IP) del método SeDeM, cuyo límite de aceptación es 0,5 (Suñé-Negre et al., 2008).']]],
    mzmean: () => ['Radio medio', [['Cálculo', 'Media aritmética de los radios de los catorce atributos.'], ['Equivalencia', 'Es el índice de perfil paramétrico (IPP) del método SeDeM, con aceptación en 5. Todos los atributos cuentan lo mismo.']]],
    mzw: () => ['Radio medio ponderado', [['Cálculo', 'Media de los radios ponderada por el peso de cada atributo en los índices de riesgo del comprimido (suma de sus pesos en los índices en los que interviene).'],
      ['Para qué sirve', 'Un atributo que decide un índice completo, como la resistencia a la tracción en la dureza, cuenta más que uno con un peso del 10 % en un solo índice.'], ['Origen', 'Los pesos son los del análisis de riesgo: una convención del simulador.']]],
    mzpts: () => ['Peso sobre el comprimido', [['Cálculo', 'Suma de los puntos que los atributos de esta mezcla aportan a todos los índices de riesgo del comprimido.'], ['Lectura', 'Cada índice va de 0 a 100. Cuanto mayor es la suma, más condiciona la mezcla los CQAs del comprimido en las condiciones de proceso actuales.']]]
  });

  /* ================= Vista ================= */
  const layerTabs = () => (gR().nL > 1 ? `<div class="ltabs">${Array.from({ length: gR().nL }, (_, i) => `<button type="button" data-mzlayer="${i}" aria-pressed="${i === li()}">${UI.layerName(i)}</button>`).join('')}</div>` : '');
  const ariaMap = () => { const m = BL.map(gR(), li()); return `Mapa radial de atributos de ${lname(li()).toLowerCase()}: ${m.axes.map(a => `${a.n}, radio ${nf(a.r, 1)}, ${a.level.toLowerCase()}`).join('; ')}. La tabla de objetivos contiene los mismos datos.`; };
  VIEWS.mezcla = {
    mount(v) {
      v.innerHTML = `<div id="warn"></div>
        <div class="mz">
          <section class="card mzmap"><header><h2>CQAs de la mezcla que pesan sobre los CQAs del comprimido</h2><div class="meta"><span id="mzTabs"></span>
            <div class="seg" role="group" aria-label="Vista del mapa"><button type="button" data-mzview="3d" aria-pressed="true">3D</button><button type="button" data-mzview="top" aria-pressed="false">Planta</button></div>
            <span class="lnk" data-tip="t:mzmap" tabindex="0">cómo leer el mapa</span></div></header>
            <div class="mzbox"><canvas id="mzCv" class="mz3d" tabindex="0" role="img"></canvas><div class="mztip" id="mzTip" hidden></div></div>
            <ol class="mzkey" id="mzKey" hidden aria-label="Atributos numerados del mapa"></ol>
            <div class="legend mzleg"><span><i class="sw good"></i>Favorable</span><span><i class="sw warning"></i>Aceptable</span><span><i class="sw serious"></i>En riesgo</span><span><i class="sw critical"></i>Crítico</span><span><i class="dash" style="--c:var(--ink2)"></i>Radio 5</span><span><i class="dash" style="--c:var(--ink)"></i>Tras la propuesta seleccionada</span></div>
            <p class="cap">Radio: puntuación del atributo (0 a 10). Altura: puntos de riesgo que aporta ahora al comprimido. Arrastre para girar.</p>
          </section>
          <section class="card mzside"><header><h2>Índices de la mezcla</h2></header><div class="mzts" id="mzIdx"></div><div id="mzSel"></div></section>
          <section class="card mzimp"><header><h2>Peso de cada atributo de la mezcla sobre los índices de riesgo del comprimido</h2></header><div id="mzImp"></div></section>
          <section class="card mzpro"><header><h2>Propuestas de formulación</h2></header><div id="mzPro"></div></section>
          <section class="card mzwide"><header><h2>Objetivos por atributo</h2></header><div id="mzTgt"></div></section>
          <section class="card mzwide"><header><h2>Contraste con los valores guía del MCS para compresión directa</h2></header><div id="mzMcs"></div></section>
        </div>`;
      bindMap(v); LAST = null;
    },
    update(v) {
      const R = gR(), m = BL.map(R, li());
      $('#warn', v).innerHTML = UI.warnBox();
      $('#mzTabs', v).innerHTML = layerTabs();
      if (V.sel && !m.axes.some(a => a.k === V.sel)) V.sel = null;
      $('#mzCv', v).setAttribute('aria-label', ariaMap());
      syncSeg(v); drawMap(true); side(v);
      $('#mzImp', v).innerHTML = impact(); $('#mzTgt', v).innerHTML = targets(); $('#mzMcs', v).innerHTML = mcsHTML();
      schedule(v);
    },
    click(e) {
      const q = s => e.target.closest(s), v = $('#view'), S = gS(); let b;
      if ((b = q('[data-mzlayer]'))) { S.ui.layer = +b.dataset.mzlayer; S.ui.comp = null; V.sel = null; V.ov = 0; UNDO = null; UI.refreshAll(); return; }
      if ((b = q('[data-mzview]'))) { V.pitch = b.dataset.mzview === 'top' ? Math.PI / 2 : PITCH3; syncSeg(v); drawMap(false); return; }
      if ((b = q('[data-ax]'))) { select(b.dataset.ax === V.sel ? null : b.dataset.ax, v); return; }
      if ((b = q('[data-ppsel]'))) { const i = +b.dataset.ppsel; V.ov = V.ov === i ? -1 : i; proposals(v); drawMap(false); return; }
      if ((b = q('[data-ppapply]'))) { const p = proOf(li()), r = p && p.top[+b.dataset.ppapply]; if (!r || p.calibrated) return;
        UNDO = { li: li(), comps: S.layers[li()].comps.map(c => Object.assign({}, c)) }; S.layers[li()].comps = r.comps.map(c => Object.assign({}, c)); S.ui.comp = null; V.ov = 0; UI.refreshAll(); return; }
      if ((b = q('[data-ppundo]'))) { if (UNDO) { S.layers[UNDO.li].comps = UNDO.comps; UNDO = null; S.ui.comp = null; UI.refreshAll(); } }
    }
  };

  /* ================= Informe ================= */
  UI.CVD = UI.CVD || {};
  UI.CVD.mz = (cv, w, arg) => { const keep = [V.sel, V.hover]; V.sel = null; V.hover = null; const l = +arg || 0, p = PRO && PRO.li === l ? PRO.p : null;
    paint(cv, w, l, { yaw: 0.36, pitch: PITCH3, after: p && p.top[0] ? p.top[0] : null }); V.sel = keep[0]; V.hover = keep[1]; };
  UI.blendTables = l => {
    const R = gR(), m = BL.map(R, l), rk = R.risks, nm = lname(l), tag = R.nL > 1 || gS().mode === 'tit' ? ` (${nm.toLowerCase()})` : '';
    const rowsA = [], rowsI = [];
    BL.GROUPS.forEach((g, gi) => { const as = m.axes.filter(a => a.gi === gi); if (!as.length) return;
      rowsA.push({ grp: g.n }); rowsI.push({ grp: g.n });
      as.forEach(a => { rowsA.push([a.n, a.q, a.u, [a.x, a.d], [a.r, 1], a.level, a.tgt == null ? 'cumple' : `${a.up ? '≥' : '≤'} ${nf(a.tgt, a.d)}`, `${a.up ? '≥' : '≤'} ${nf(a.opt, a.d)}`, [a.pts, 1], a.kind]);
        rowsI.push([a.n, [a.r, 1]].concat(rk.map((r, ri) => { const h = a.hit.find(q => q.ri === ri); return h ? [h.pts, 1] : (STRUCT[a.k] || []).includes(ri) ? [0, 1] : ''; }), [[a.pts, 1]])); }); });
    const out = [
      { caption: `Atributos de la mezcla${tag}: valor, radio, objetivo y peso sobre el comprimido`, sheet: `Mezcla mapa${R.nL > 1 ? ' ' + (l + 1) : ''}`, widths: [34, 44, 9, 10, 8, 12, 18, 18, 12, 13],
        head: ['Atributo', 'Magnitud', 'Unidad', 'Valor', 'Radio', 'Nivel', 'Objetivo (radio 5)', 'Óptimo (radio 10)', 'Peso actual (puntos)', 'Dato'], rows: rowsA },
      { caption: `Índices de la mezcla${tag}`, sheet: `Mezcla índices${R.nL > 1 ? ' ' + (l + 1) : ''}`, head: ['Índice', 'Valor', 'Cálculo'],
        rows: [['Atributos aceptables', `${m.idx.ok} de ${m.idx.n}`, 'Atributos con radio ≥ 5'], ['Fracción de atributos aceptables', [m.idx.ip, 2], 'Equivale al índice paramétrico (IP) de SeDeM'], ['Radio medio', [m.idx.mean, 2], 'Equivale al índice de perfil paramétrico (IPP) de SeDeM'],
          ['Radio medio ponderado', [m.idx.wmean, 2], 'Ponderado por el peso de cada atributo en los índices de riesgo'], ['Peso sobre el comprimido (puntos)', [m.idx.pts, 1], 'Suma de los puntos que la mezcla aporta a los índices de riesgo'], ['Atributo limitante', m.idx.lim.n, `Radio ${nf(m.idx.lim.r, 1)}`]] },
      { caption: `Puntos que cada atributo de la mezcla${tag} aporta a los índices de riesgo del comprimido`, sheet: `Mezcla impacto${R.nL > 1 ? ' ' + (l + 1) : ''}`, head: ['Atributo', 'Radio'].concat(rk.map(r => RSHORT(r.name)), ['Suma']), rows: rowsI },
      { caption: `Contraste con los valores guía del MCS para compresión directa${tag} (Leane et al., 2015)`, sheet: `Mezcla MCS${R.nL > 1 ? ' ' + (l + 1) : ''}`, head: ['Propiedad', 'Valor', 'Unidad', 'Valor guía', 'Dentro de la guía', 'Nota'],
        rows: BL.mcs(R, l).map(r => [r.n, r.v == null ? '–' : [r.v, r.d], r.u, r.guide, r.ok == null ? '–' : r.ok ? 'Sí' : 'No', r.note]) }];
    const p = BL.propose(gS(), R, l);
    PRO = PRO && PRO.li === l && PRO.sig === sigOf() ? PRO : { li: l, sig: sigOf(), p };
    if (p.top.length) out.push({ caption: `Propuestas de formulación${tag}`, sheet: `Mezcla propuestas${R.nL > 1 ? ' ' + (l + 1) : ''}`, widths: [46, 60, 14, 14, 14, 14, 14, 50],
      head: ['Cambio', 'Composición resultante', 'σt (MPa)', 'Ruptura (N)', 'ER axial (%)', 'τ eyección (MPa)', 'Radio medio ponderado', 'Cambio de los índices de riesgo (puntos)'],
      rows: [['Formulación actual', compTxt(gS().layers[l].comps.filter(c => c.w > 0)), [p.base.out.st, 2], [p.base.out.Fb, 0], [p.base.out.er, 2], [p.base.out.tau, 2], [p.base.map.idx.wmean, 2], '']].concat(
        p.top.map(r => [r.label, compTxt(r.comps), [r.out.st, 2], [r.out.Fb, 0], [r.out.er, 2], [r.out.tau, 2], [r.m1.idx.wmean, 2], r.d.map((x, k) => [x, p.base.risks[k].name]).filter(q => Math.abs(q[0]) >= 0.05).map(q => `${RSHORT(q[1])} ${sg(q[0], 1)}`).join('; ')])) });
    return { tables: out, none: !p.top.length, n: p.n };
  };
  UI.TABS_EXTRA = true;
})();
