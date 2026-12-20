/* Libro Excel con fórmulas vivas, generado en el navegador sin dependencias.
   Cada resultado del simulador se escribe como fórmula de Excel que apunta a las celdas de datos, con nombres definidos
   legibles (Fuerza_kN_C1, Area_mm2, …). Al cambiar un dato en Excel, el libro recalcula como el simulador.
   Lo que el simulador resuelve por iteración numérica (p. ej. tiempos de consolidación) se escribe como valor, marcado.
   Formato: SpreadsheetML (ECMA-376) en un ZIP sin compresión (método «stored», CRC-32). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ExcelVivo = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------- ZIP sin compresión ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const utf8 = s => new TextEncoder().encode(s);
  function zip(files) {
    const partes = [], central = []; let off = 0;
    const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const [nombre, texto] of files) {
      const n = utf8(nombre), d = utf8(texto), c = crc32(d);
      const loc = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
      partes.push(new Uint8Array(loc), n, d);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), n);
      off += loc.length + n.length + d.length;
    }
    const tamC = central.reduce((s, x) => s + x.length, 0);
    const fin = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(tamC), ...u32(off), ...u16(0)]);
    const todo = [...partes, ...central, fin], tot = todo.reduce((s, x) => s + x.length, 0), out = new Uint8Array(tot);
    let p = 0; for (const x of todo) { out.set(x, p); p += x.length; }
    return out;
  }

  /* ---------- Hojas ---------- */
  const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  function Hoja(nombre) {
    this.nombre = nombre; this.filas = []; this.anchos = [34, 16, 12, 16, 46, 50];
  }
  Hoja.prototype.fila = function (celdas) { this.filas.push(celdas); return this.filas.length; };
  Hoja.prototype.ref = function (r, c) { return `'${this.nombre}'!$${col(c)}$${r}`; };

  function libro(hojas, nombres) {
    const xmlH = h => {
      let d = '';
      h.filas.forEach((f, ri) => {
        const r = ri + 1; let cs = '';
        f.forEach((c, ci) => {
          if (c == null || c === '') return;
          const ref = col(ci) + r;
          if (typeof c === 'number') { if (Number.isFinite(c)) cs += `<c r="${ref}"><v>${c}</v></c>`; return; }
          if (typeof c === 'string') { cs += `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xe(c)}</t></is></c>`; return; }
          const s = c.b ? ' s="1"' : c.u ? ' s="2"' : '';
          if (c.f) cs += `<c r="${ref}"${s}><f>${xe(c.f)}</f>${Number.isFinite(c.v) ? `<v>${c.v}</v>` : ''}</c>`;
          else if (typeof c.v === 'number') cs += `<c r="${ref}"${s}><v>${c.v}</v></c>`;
          else cs += `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(c.t != null ? c.t : c.v)}</t></is></c>`;
        });
        if (cs) d += `<row r="${r}">${cs}</row>`;
      });
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${h.anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${d}</sheetData></worksheet>`;
    };
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${xe(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${nombres.length ? `<definedNames>${nombres.map(([n, r]) => `<definedName name="${n}">${xe(r)}</definedName>`).join('')}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((h, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" applyFont="1"/><xf fillId="2" applyFill="1"/></cellXfs></styleSheet>`]
    ];
    hojas.forEach((h, i) => files.push([`xl/worksheets/sheet${i + 1}.xml`, xmlH(h)]));
    return zip(files);
  }

  /* ---------- Contenido ----------
     S: estado de la interfaz (tal como lo construye entrada()); R: resultado de Nucleo.comprimido(S);
     N: Nucleo; B: Biblioteca; extra: {ensayos:[{nombre, filas:[[P,m,t,F]], g, rhoT}], cin: resultado de cinematica, prensa} */
  function construir(S, R, N, B, extra) {
    const nombres = [], usadas = new Set();
    const nom = (n, hoja, r, c) => { nombres.push([n, hoja.ref(r, c)]); return n; };
    const cab = ['Variable', 'Valor', 'Unidad', 'Origen', 'Ecuación (Excel)', 'Fuente'].map(t => ({ t, b: true }));
    const D = new Hoja('Datos'), C = new Hoja('Cálculo');
    D.fila([{ t: 'Simulador de compresión — datos de entrada', b: true }]);
    D.fila(['Las celdas amarillas son datos: cámbielos y el libro recalcula. Lo vacío no tiene dato.']);
    D.fila([]); D.fila(cab);
    C.fila([{ t: 'Cálculo con fórmulas vivas', b: true }]);
    C.fila(['Cada valor es una fórmula sobre la hoja Datos. Si falta un dato, la fórmula devuelve error o vacío en lugar de inventar.']);
    C.fila([]); C.fila(cab);
    const dato = (etq, v, u, origen, fuente, n) => { const r = D.fila([etq, Number.isFinite(v) ? { v, u: true } : { t: '', u: true }, u, origen, '', fuente || '']); if (n) nom(n, D, r, 1); return n; };
    const calc = (etq, f, v, u, eq, fuente, n, refs) => { (refs || []).forEach(k => usadas.add(k)); const r = C.fila([etq, { f, v: Number.isFinite(v) ? v : undefined }, u, 'calculado', eq, fuente || '']); if (n) nom(n, C, r, 1); return n; };
    const valor = (etq, v, u, eq, fuente, n) => { const r = C.fila([etq, Number.isFinite(v) ? v : '', u, 'calculado (numérico)', eq, fuente || '']); if (n) nom(n, C, r, 1); return n; };
    const cita = k => (B.REF[k] ? B.REF[k].cita.split('.').slice(0, 2).join('.') : k);

    // Utillaje
    const g = R.g || N.geometria(S.utillaje || {});
    D.fila([{ t: 'Tooling', b: true }]);
    if (g.ok) {
      dato('Forma de la punta', null, g.forma, 'usuario');
      dato(g.redonda ? 'Diámetro' : 'Eje menor', g.W, 'mm', 'usuario', 'plano del tooling', 'Ancho_mm');
      if (!g.redonda) dato('Eje mayor', g.L, 'mm', 'usuario', 'plano del tooling', 'Largo_mm');
      dato('Profundidad de copa', g.c, 'mm', 'usuario', 'plano del tooling', 'Copa_mm');
      C.fila([{ t: 'Tooling', b: true }]);
      if (g.forma === 'round') {
        calc('Área de la cara', 'PI()*Ancho_mm^2/4', g.A, 'mm²', 'A = π·D²/4', '', 'Area_mm2');
        calc('Volumen de una copa', 'PI()*Copa_mm*(3*(Ancho_mm/2)^2+Copa_mm^2)/6', g.Vc, 'mm³', 'casquete esférico π·c·(3a²+c²)/6', '', 'Vcopa_mm3');
      } else if (g.forma === 'capsule') {
        calc('Área de la cara', '(Largo_mm-Ancho_mm)*Ancho_mm+PI()*(Ancho_mm/2)^2', g.A, 'mm²', '(L−W)·W + π·(W/2)²', '', 'Area_mm2');
        valor('Volumen de una copa', g.Vc, 'mm³', 'casquete + segmento cilíndrico (simulador)', '', 'Vcopa_mm3');
      } else {
        valor('Área de la cara', g.A, 'mm²', 'integración del contorno (simulador)', '', 'Area_mm2');
        valor('Volumen de una copa', g.Vc, 'mm³', 'integración numérica del perfil de copa (simulador)', '', 'Vcopa_mm3');
      }
    }

    // Capas
    (S.capas || []).forEach((c, i) => {
      const k = '_C' + (i + 1), rc = (R.capas || [])[i] || {};
      const n = (S.capas || []).length, copas = n === 1 ? 2 : (i === 0 || i === n - 1 ? 1 : 0);
      D.fila([]); D.fila([{ t: (c.nombre || 'Capa ' + (i + 1)) + ': composición y datos', b: true }]);
      (c.comps || []).forEach((x, j) => {
        dato(`${x.nombre} — fracción en peso (% p/p)`, x.w, '%', 'usuario', '', 'w' + (j + 1) + k);
        dato(`${x.nombre} — densidad verdadera`, x.rhoT, 'g/cm³', Number.isFinite(x.rhoT) ? 'base de datos' : 'sin dato', Number.isFinite(x.rhoT) ? 'Base de CMAs de excipientes (fuente por fila)' : '', 'rho' + (j + 1) + k);
      });
      dato('Densidad verdadera medida de la mezcla', c.rhoTmedida, 'g/cm³', c.rhoTmedida ? 'medido' : 'sin dato', '', 'rhoMed' + k);
      dato('Peso nominal de la capa', c.masa, 'mg', 'usuario', '', 'Peso' + k);
      dato('Densidad aparente', c.rhoB, 'g/mL', c.rhoB ? 'medido' : 'sin dato', 'Ph. Eur. 2.9.34', 'rhoA' + k);
      dato('Densidad compactada', c.rhoTap, 'g/mL', c.rhoTap ? 'medido' : 'sin dato', 'Ph. Eur. 2.9.34', 'rhoC' + k);
      const h = c.heckel || {};
      dato('Py de Heckel', h.Py, 'MPa', h.origen || 'sin dato', h.ref && h.ref[1] ? cita(h.ref[1]) : '', 'Py' + k);
      dato('A de Heckel', h.A, '—', h.origen || 'sin dato', '', 'AH' + k);
      dato('Presión mínima del ajuste de Heckel', h.Pmin, 'MPa', h.origen || 'sin dato', '', 'Pmin' + k);
      dato('Presión máxima del ajuste de Heckel', h.Pmax, 'MPa', h.origen || 'sin dato', h.Pmax ? '' : 'sin intervalo publicado: no se predice', 'Pmax' + k);
      dato('Tipo de Heckel', null, h.tipo || '', '', '');
      dato('Recuperación elástica (ER)', c.er, '%', c.er != null ? 'medido' : 'sin dato', '', 'ER' + k);
      const rd = c.rd || {};
      dato('σ0 (Ryshkewitch–Duckworth)', rd.s0, 'MPa', rd.s0 ? 'medido' : 'sin dato', '', 's0' + k);
      dato('b (Ryshkewitch–Duckworth)', rd.b, '—', rd.b ? 'medido' : 'sin dato', '', 'bRD' + k);
      dato('Porosidad mínima del ajuste', rd.epsMin, '—', '', '', 'eMin' + k);
      dato('Porosidad máxima del ajuste', rd.epsMax, '—', '', '', 'eMax' + k);
      if (S.modo === 'fuerza') dato('Fuerza de compresión', S.F, 'kN', 'usuario', '', 'F' + k);
      else dato('Fracción sólida objetivo', c.SF, '—', 'usuario', '', 'SFobj' + k);

      C.fila([]); C.fila([{ t: c.nombre || 'Capa ' + (i + 1), b: true }]);
      const comps = (c.comps || []);
      if (comps.length) {
        const sw = comps.map((_, j) => `w${j + 1}${k}`).join('+'), sv = comps.map((_, j) => `w${j + 1}${k}/rho${j + 1}${k}`).join('+');
        calc('Densidad verdadera de la mezcla', `IF(ISNUMBER(rhoMed${k}),rhoMed${k},(${sw})/(${sv}))`, rc.rhoT && rc.rhoT.v, 'g/cm³', '1/ρ = Σ xi/ρi', cita('vreeman2021'), 'rhoT' + k, ['vreeman2021']);
      }
      calc('Índice de Carr', `IF(AND(ISNUMBER(rhoA${k}),ISNUMBER(rhoC${k})),100*(rhoC${k}-rhoA${k})/rhoC${k},"")`, rc.flujo && rc.flujo.ci.v, '%', '100·(ρc − ρa)/ρc', cita('carr1965'), 'Carr' + k, ['carr1965']);
      calc('Razón de Hausner', `IF(AND(ISNUMBER(rhoA${k}),ISNUMBER(rhoC${k})),rhoC${k}/rhoA${k},"")`, rc.flujo && rc.flujo.hr.v, '—', 'ρc/ρa', cita('hausner1967'), 'Hausner' + k, ['hausner1967']);
      if (S.modo === 'fuerza') calc('Presión de compactación', `F${k}*1000/Area_mm2`, rc.P && rc.P.v, 'MPa', 'P = F/A', '', 'P' + k);
      else calc('Presión necesaria', `Py${k}*(LN(1/(1-SFobj${k}))-AH${k})`, rc.P && rc.P.v, 'MPa', 'P = Py·[ln(1/(1−D)) − A]', cita('heckel1961'), 'P' + k, ['heckel1961']);
      const dentro = `AND(ISNUMBER(Pmax${k}),P${k}<=Pmax${k},OR(NOT(ISNUMBER(Pmin${k})),P${k}>=Pmin${k}))`;
      const fuera = h.tipo === 'out-of-die';
      calc(fuera ? 'Fracción sólida fuera de matriz' : 'Fracción sólida en matriz', `IF(${dentro},1-EXP(-(P${k}/Py${k}+AH${k})),"fuera del intervalo de Heckel")`, fuera ? rc.SFout && rc.SFout.v : rc.SFin && rc.SFin.v, '—', 'D = 1 − exp[−(P/Py + A)], solo dentro del intervalo', cita('heckel1961'), fuera ? 'SFout' + k : 'SFin' + k, ['heckel1961']);
      const Vc = copas ? `${copas}*Vcopa_mm3` : '0', kc = copas ? `${copas}*Copa_mm` : '0';
      if (!fuera) {
        calc('Altura de banda en matriz', `(Peso${k}/(rhoT${k}*SFin${k})-${Vc})/Area_mm2`, rc.bandaIn && rc.bandaIn.v, 'mm', 'h = (m/(ρt·D) − Vcopas)/A', '', 'hIn' + k);
        calc('Altura de banda fuera de matriz', `IF(ISNUMBER(ER${k}),(hIn${k}+${kc})*(1+ER${k}/100)-(${kc}),"falta ER medida")`, rc.bandaOut && rc.bandaOut.v, 'mm', 'h_fuera = h_dentro·(1 + ER/100)', cita('zakowiecki2025'), 'hOut' + k, ['zakowiecki2025']);
        calc('Fracción sólida fuera de matriz', `Peso${k}/rhoT${k}/(Area_mm2*hOut${k}+${Vc})`, rc.SFout && rc.SFout.v, '—', 'D = m/(ρt·V)', '', 'SFout' + k);
      } else {
        calc('Altura de banda fuera de matriz', `(Peso${k}/(rhoT${k}*SFout${k})-${Vc})/Area_mm2`, rc.bandaOut && rc.bandaOut.v, 'mm', 'h = (m/(ρt·D) − Vcopas)/A', '', 'hOut' + k);
      }
      calc('Resistencia a la tracción', `IF(AND(ISNUMBER(s0${k}),1-SFout${k}>=eMin${k},1-SFout${k}<=eMax${k}),s0${k}*EXP(-bRD${k}*(1-SFout${k})),"fuera del intervalo o sin ajuste")`, rc.sigma && rc.sigma.v, 'MPa', 'σt = σ0·exp(−b·ε), solo dentro del intervalo', cita('ryshkewitch1953'), 'Sigma' + k, ['ryshkewitch1953', 'duckworth1953']);
    });
    if ((S.capas || []).length === 1 && g.ok && g.forma === 'round' && g.c === 0) {
      C.fila([]); C.fila([{ t: 'Comprimido', b: true }]);
      calc('Espesor', 'hOut_C1', R.espesor && R.espesor.v, 'mm', 'cara plana: espesor = banda', '', 'Espesor');
      calc('Fuerza de rotura diametral prevista', 'Sigma_C1*PI()*Ancho_mm*Espesor/2', R.rotura && R.rotura.v, 'N', 'F = σt·π·D·t/2', cita('fell1970'), 'Rotura_N', ['fell1970']);
    } else if (R.rotura && R.rotura.v != null) {
      C.fila([]); C.fila([{ t: 'Comprimido', b: true }]);
      valor('Fuerza de rotura diametral prevista', R.rotura.v, 'N', R.rotura.eq, (R.rotura.ref || []).map(cita).join('; '));
    }
    C.fila([]); C.fila(['Criterio: σt ≥ 1,7 MPa, en general suficiente para el procesado industrial (' + cita('zakowiecki2025') + ').']);

    const hojas = [D, C];
    // Ensayo USP <1062>
    for (const e of (extra && extra.ensayos) || []) {
      if (!e.filas.length || !e.g || !e.g.ok || !e.rhoT) continue;
      const E = new Hoja(('Ensayo ' + e.nombre).slice(0, 31)); E.anchos = [12, 10, 10, 10, 14, 12, 12, 14, 14, 14, 14, 12];
      E.fila([{ t: 'Ensayo de comprimidos (USP <1062>) — ' + e.nombre, b: true }]);
      E.fila(['Datos medidos en amarillo. Banda = t − 2c; V = A·banda + 2·Vcopa; D = m/(ρt·V); σt de Fell y Newton (plana), Pitt (convexa, en validez) o Pitt y Heasley (cápsula u oblonga). Pej = Fej/(perímetro·banda) (Mohylyuk et al., 2025).']);
      E.fila(['ρt (g/cm³)', { v: e.rhoT, u: true }, 'A (mm²)', e.g.A, 'Vcopa (mm³)', e.g.Vc, 'c (mm)', e.g.c, 'D o W (mm)', e.g.W, 'Perímetro (mm)', e.g.per]);
      E.fila(['P (MPa)', 'm (mg)', 't (mm)', 'F (N)', 'Banda (mm)', 'D', 'ε', 'ln[1/(1−D)]', 'σt (MPa)', 'F eyección (N)', 'P eyección (MPa)'].map(t => ({ t, b: true })));
      const r0 = E.filas.length + 1;
      e.filas.forEach(([P, m, t, F, Fej], j) => {
        const r = r0 + j;
        const sig = e.g.copa === 'bisel' && e.g.c > 0 ? '"sin ecuación validada"' : e.g.redonda && e.g.c === 0 ? `2*D${r}/(PI()*$J$3*C${r})` : (e.g.redonda ? `10*D${r}/(PI()*$J$3^2*(2.84*C${r}/$J$3-0.126*C${r}/E${r}+3.15*E${r}/$J$3+0.01))` : (e.g.forma === 'capsule' || e.g.forma === 'oblong') ? `(2/3)*10*D${r}/(PI()*$J$3^2*(2.84*C${r}/$J$3-0.126*C${r}/E${r}+3.15*E${r}/$J$3+0.01))` : '"sin ecuación validada"');
        E.fila([{ v: P, u: true }, { v: m, u: true }, { v: t, u: true }, { v: F, u: true }, { f: `C${r}-2*$H$3` }, { f: `B${r}/$B$3/($D$3*E${r}+2*$F$3)` }, { f: `1-F${r}` }, { f: `LN(1/(1-F${r}))` }, { f: sig }].concat(Fej > 0 ? [{ v: Fej, u: true }, { f: `J${r}/($L$3*E${r})` }] : []));
      });
      const r1 = r0 + e.filas.length - 1;
      E.fila([]);
      E.fila([{ t: 'Heckel fuera de matriz', b: true }, 'Py (MPa)', { f: `1/SLOPE(H${r0}:H${r1},A${r0}:A${r1})` }, 'A', { f: `INTERCEPT(H${r0}:H${r1},A${r0}:A${r1})` }, 'R²', { f: `RSQ(H${r0}:H${r1},A${r0}:A${r1})` }]);
      E.fila([{ t: 'Ryshkewitch–Duckworth', b: true }, 'σ0 (MPa)', { f: `EXP(INTERCEPT(LN(I${r0}:I${r1}),G${r0}:G${r1}))` }, 'b', { f: `-SLOPE(LN(I${r0}:I${r1}),G${r0}:G${r1})` }, 'R²', { f: `RSQ(LN(I${r0}:I${r1}),G${r0}:G${r1})` }]);
      E.fila(['Las fórmulas de ajuste con LN sobre rangos son matriciales en Excel antiguo; en Excel 365 se calculan directamente.']);
      hojas.push(E);
      ['heckel1961', 'ryshkewitch1953', 'fell1970', 'pitt1988', 'usp1062'].concat(e.g.redonda ? [] : ['pittheasley2013']).concat(e.filas.some(f => f[4] > 0) ? ['mohylyuk2025'] : []).forEach(x => usadas.add(x));
    }
    // Prensa: Muñoz-Ruiz et al. (1992)
    const p = extra && extra.prensa, k = extra && extra.cin;
    if (p && k && k.v && k.v.v) {
      const P = new Hoja('Comprimidora'); usadas.add('munozruiz1992'); usadas.add('rippie1981');
      P.fila([{ t: 'Comprimidora rotativa y tiempos (Muñoz-Ruiz et al., 1992)', b: true }]); P.fila([]); P.fila(cab);
      const pd = (etq, v, u, n, o) => { const r = P.fila([etq, Number.isFinite(v) ? { v, u: true } : { t: '', u: true }, u, o || 'usuario', '', 'plano de la comprimidora o del punzón']); if (n) nom(n, P, r, 1); };
      const pc = (etq, f, v, u, eq, n) => { const r = P.fila([etq, { f, v: Number.isFinite(v) ? v : undefined }, u, 'calculado', eq, 'Muñoz-Ruiz et al. (1992)']); if (n) nom(n, P, r, 1); };
      pd('Dmt (entre centros de punzones opuestos)', p.pcd, 'mm', 'Dmt'); pd('Velocidad de la torreta ω', p.rpm, 'rpm', 'rpm'); pd('Estaciones', p.estaciones, '', 'Estaciones'); pd('Salidas por vuelta', p.salidas, '', 'Salidas');
      pd('Diámetro del rodillo superior', p.rodSup, 'mm', 'Dru'); pd('Diámetro del rodillo inferior', p.rodInf, 'mm', 'Drl');
      pd('Plano de la cabeza lhp', p.plano, 'mm', 'lhp'); pd('Radio de curvatura de la cabeza r2', p.r2, 'mm', 'r2c');
      pd('Altura de llenado Hd', p.Hd, 'mm', 'Hd', 'calculado en el simulador'); pd('Altura del comprimido Ht', p.Ht, 'mm', 'Ht', 'calculado en el simulador');
      pc('Velocidad lineal v', 'PI()*rpm*Dmt/60', k.v.v, 'mm/s', 'v = π·ω·Dmt (ec. 1)', 'v_lin');
      pc('Producción', 'Estaciones*rpm*60*Salidas', k.produccion && k.produccion.v, 'comprimidos/h', 'N·ω·60·salidas');
      pc('Tiempo de permanencia td', 'lhp/v_lin*1000', k.dwell && k.dwell.v, 'ms', 'td = lhp/v (ec. 2)');
      pc('A', '((Drl/2+r2c)-SQRT((Drl/2+r2c)^2-(lhp/2)^2))/((Dru/2+r2c)-SQRT((Dru/2+r2c)^2-(lhp/2)^2))', k.A && k.A.v, '', 'ec. 17 (1 con rodillos iguales)', 'A_rod');
      pc('H1', '(Hd-Ht)/(1+A_rod)', k.H1 && k.H1.v, 'mm', 'ec. 18 (ec. 5 con rodillos iguales)', 'H1');
      pc('Tiempo de consolidación tc', 'ASIN((SQRT((Dru/2+r2c)^2-((Dru/2+r2c)-H1)^2)+lhp/2)/(Dmt/2))/(0.0001047*rpm)', k.consolidacion && k.consolidacion.v, 'ms', 'ec. 9 / ec. 19, desde el eje del rodillo', 'tc');
      pc('Del eje al inicio del plano', 'ASIN(lhp/Dmt)/(0.0001047*rpm)', k.tPlano && k.tPlano.v, 'ms', 'arcsen(x2/r3)/(1,047·10⁻⁴·ω)', 't_plano');
      pc('Del primer contacto a la fuerza máxima', 'tc-t_plano', k.aproximacion && k.aproximacion.v, 'ms', 'tc − t(inicio del plano)');
      hojas.push(P);
    }
    // Referencias
    const Rf = new Hoja('Referencias'); Rf.anchos = [120];
    Rf.fila([{ t: 'Referencias', b: true }]);
    [...usadas].map(x => B.REF[x]).filter(Boolean).forEach(r => Rf.fila([r.cita + (r.doi ? ' doi:' + r.doi : '')]));
    hojas.push(Rf);
    return libro(hojas, nombres);
  }

  return { construir, zip, crc32 };
}));
