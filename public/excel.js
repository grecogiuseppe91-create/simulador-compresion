/* Libro Excel con fórmulas vivas, generado en el navegador sin dependencias.
   Cada resultado de la aplicación se escribe como fórmula de Excel sobre las celdas de datos, con nombres definidos legibles
   (Peso_C1, Area_mm2, Vlin_mm_s…). Al cambiar un dato, el libro recalcula como la aplicación.
   Lo que la aplicación resuelve por búsqueda numérica se escribe como valor y se declara en la columna de la ecuación.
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
  /* Texto con símbolos: «h_{d}» se escribe con la d en subíndice (texto enriquecido de la celda). */
  const rico = (s, negrita) => {
    s = String(s);
    if (!/_\{[^}]*\}/.test(s)) return `<t xml:space="preserve">${xe(s)}</t>`;
    const b = negrita ? '<b/>' : '';
    return s.split(/(_\{[^}]*\})/).filter(x => x !== '').map(x => (/^_\{/.test(x)
      ? `<r><rPr>${b}<vertAlign val="subscript"/><sz val="11"/><rFont val="Calibri"/></rPr><t xml:space="preserve">${xe(x.slice(2, -1))}</t></r>`
      : `<r>${negrita ? '<rPr><b/><sz val="11"/><rFont val="Calibri"/></rPr>' : ''}<t xml:space="preserve">${xe(x)}</t></r>`)).join('');
  };
  function Hoja(nombre) {
    this.nombre = nombre; this.filas = []; this.anchos = [52, 14, 14, 66, 52];
  }
  Hoja.prototype.fila = function (celdas) { this.filas.push(celdas); return this.filas.length; };
  Hoja.prototype.ref = function (r, c) { return `'${this.nombre}'!$${col(c)}$${r}`; };

  /* Estilos de celda: 0 normal, 1 negrita, 2 dato (amarillo), 3–7 número con 0–4 decimales, 8–12 dato con 0–4 decimales. */
  const estilo = c => (c.b ? 1 : Number.isInteger(c.d) && c.d >= 0 && c.d <= 4 ? (c.u ? 8 : 3) + c.d : c.u ? 2 : 0);
  function libro(hojas, nombres) {
    const xmlH = h => {
      let d = '';
      h.filas.forEach((f, ri) => {
        const r = ri + 1; let cs = '';
        f.forEach((c, ci) => {
          if (c == null || c === '') return;
          const ref = col(ci) + r;
          if (typeof c === 'number') { if (Number.isFinite(c)) cs += `<c r="${ref}"><v>${c}</v></c>`; return; }
          if (typeof c === 'string') { cs += `<c r="${ref}" t="inlineStr"><is>${rico(c)}</is></c>`; return; }
          const e = estilo(c), s = e ? ` s="${e}"` : '';
          if (c.vacia) cs += `<c r="${ref}"${s}/>`;
          else if (c.f) cs += typeof c.v === 'string' ? `<c r="${ref}"${s} t="str"><f>${xe(c.f)}</f><v>${xe(c.v)}</v></c>` : `<c r="${ref}"${s}><f>${xe(c.f)}</f>${Number.isFinite(c.v) ? `<v>${c.v}</v>` : ''}</c>`;
          else if (typeof c.v === 'number' && Number.isFinite(c.v)) cs += `<c r="${ref}"${s}><v>${c.v}</v></c>`;
          else cs += `<c r="${ref}"${s} t="inlineStr"><is>${rico(c.t != null ? c.t : c.v == null ? '' : c.v, c.b)}</is></c>`;
        });
        if (cs) d += `<row r="${r}">${cs}</row>`;
      });
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${h.anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${d}</sheetData></worksheet>`;
    };
    const fmt = ['0', '0.0', '0.00', '0.000', '0.0000'];
    const xfs = '<xf/><xf fontId="1" applyFont="1"/><xf fillId="2" applyFill="1"/>'
      + fmt.map((_, i) => `<xf numFmtId="${164 + i}" applyNumberFormat="1"/>`).join('')
      + fmt.map((_, i) => `<xf numFmtId="${164 + i}" fillId="2" applyNumberFormat="1" applyFill="1"/>`).join('');
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${xe(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${nombres.length ? `<definedNames>${nombres.map(([n, r]) => `<definedName name="${n}">${xe(r)}</definedName>`).join('')}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((h, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="${fmt.length}">${fmt.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${f}"/>`).join('')}</numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${3 + 2 * fmt.length}">${xfs}</cellXfs></styleSheet>`]
    ];
    hojas.forEach((h, i) => files.push([`xl/worksheets/sheet${i + 1}.xml`, xmlH(h)]));
    return zip(files);
  }

  /* ---------- Contenido ----------
     S: entrada del cálculo (como la construye la interfaz); R: resultado de Nucleo.comprimido(S), con los datos reales;
     N: Nucleo; B: Biblioteca; extra: {nombre, objetivo (resultado sin datos reales), real {peso, espesor, F}, ipc,
     ensayos [{nombre, filas, g, rhoT, hk}] (runs de monocapa), unidades {filas, friab, disg, d1, d2}, run (nombre del run activo),
     ciclo {maq, cab, p, al, et, k, vf, ey}}.
     Hojas: Datos, Cálculo, Ciclo de compresión, Atributos (monocapa), Comprimidos, Runs (monocapa) y Referencias.
     Todo lo que tiene expresión cerrada es una fórmula; lo que la aplicación resuelve por búsqueda numérica se escribe
     como valor y se declara. */
  function construir(S, R, N, B, extra) {
    extra = extra || {};
    const R0 = extra.objetivo || R, ci = extra.ciclo || null, real = extra.real || {};
    const ipc = extra.ipc || { peso: [2.5, 5], espesor: 4, durezaMin: 18, durezaMax: 20 };
    const mono = S.tipo === 'mono', tit = S.tipo === 'tit', modo = S.modo, capas = S.capas || [], nCap = capas.length;
    const num = Number.isFinite, val = x => (x && num(x.v) ? x.v : undefined);
    const nombres = [], usadas = new Set();
    const nom = (n, H, r) => { if (n) nombres.push([n, H.ref(r, 1)]); return n; };
    /* Cita breve: «Apellido (año)», «A y B (año)» o «A et al. (año)»; las farmacopeas, por su capítulo. */
    const cita = k => {
      const c = B.REF[k] && B.REF[k].cita; if (!c) return '';
      if (/^European Pharmacopoeia/.test(c)) { const n = c.match(/\b(\d\.\d+\.\d+)\b/); return n ? 'Ph. Eur. ' + n[1] : 'Ph. Eur., monografía de comprimidos'; }
      if (/^United States Pharmacopeia/.test(c)) { const n = c.match(/<\d+>/); return 'USP ' + (n ? n[0] : ''); }
      const m = c.match(/^(.*?)\s\((\d{4}[a-z]?)\)/); if (!m) return c;
      const ap = m[1].replace(/\s*\(eds?\.\)/, '').split(/,\s+|\s+y\s+/).filter(x => x && !/^([A-ZÀ-Ý]\.[\s-]?)+$/.test(x.trim()));
      return (ap.length > 2 ? ap[0] + ' et al.' : ap.join(' y ')) + ' (' + m[2] + ')';
    };
    const fuentes = refs => (refs || []).map(k => { usadas.add(k); return cita(k); }).filter(Boolean).join('; ');
    const CAB = ['Variable', 'Valor', 'Unidad', 'Ecuación', 'Fuente'].map(t => ({ t, b: true }));
    const NUMERICO = 'valor numérico de la aplicación';
    /* Dato o resultado que falta: una raya. Un texto no numérico da error en cualquier operación, así que lo que depende de él
       queda también con raya (una celda vacía contaría como cero). */
    const SIN = '—', FALTA = { t: SIN }, FALTA_DATO = { t: SIN, u: true };
    const esc = H => ({
      tit: t => { if (H.filas.length > 4) H.fila([]); H.fila([{ t, b: true }]); },
      dato: (etq, v, u, d, fuente, n) => nom(n, H, H.fila([etq, num(v) ? { v, u: true, d } : FALTA_DATO, u || '', '', fuente || ''])),
      texto: (etq, t) => { H.fila([etq, { t: t == null || t === '' ? SIN : String(t), u: true }]); },
      calc: (etq, f, v, u, d, eq, refs, n) => nom(n, H, H.fila([etq, { f: `IFERROR(${f},"—")`, v: num(v) ? v : undefined, d }, u || '', eq || '', fuentes(refs)])),
      valor: (etq, v, u, d, eq, refs, n) => nom(n, H, H.fila([etq, num(v) ? { v, d } : FALTA, u || '', eq || NUMERICO, fuentes(refs)]))
    });
    const D = new Hoja('Datos'), C = new Hoja('Cálculo'), d = esc(D), c = esc(C);
    D.fila([{ t: 'Simulador de compresión' + (extra.nombre ? ': ' + extra.nombre : ''), b: true }]);
    D.fila(['Las celdas amarillas son datos. Al cambiar un dato, el libro recalcula. Una raya es un dato que falta.']);
    D.fila([]); D.fila(CAB);
    C.fila([{ t: 'Cálculo', b: true }]);
    C.fila(['Cada valor es una fórmula sobre los datos. Si falta un dato, el resultado queda con una raya.']);
    C.fila([]); C.fila(CAB);

    /* ----- Tooling ----- */
    const FORMA = { round: 'Redonda', capsule: 'Cápsula', oblong: 'Oblonga', ellipse: 'Elíptica', modcap: 'Cápsula modificada' };
    const COPA = { concava: 'Cóncava', compuesta: 'Compuesta', concava_bisel: 'Cóncava con bisel', plana_redondeada: 'Plana con borde redondeado', plana_bisel: 'Plana con bisel' };
    function geo(g, x, titulo) {
      const n = { g, ok: !!g.ok, W: 'Ancho' + x + '_mm', L: 'Largo' + x + '_mm', c: 'Copa' + x + '_mm', t: 'Tierra' + x + '_mm', A: 'Area' + x + '_mm2', per: 'Per' + x + '_mm', Vc: 'Vcopa' + x + '_mm3', SA: 'SAcara' + x + '_mm2', Rc: 'Rcopa' + x + '_mm' };
      d.tit(titulo);
      if (!g.ok) { d.texto('Forma de la punta', ''); return n; }
      d.texto('Forma de la punta', FORMA[g.forma]); d.texto('Tipo de copa', g.c > 0 ? COPA[g.copa] : 'Plana');
      d.dato(g.redonda ? 'Diámetro' : 'Diámetro menor', g.W, 'mm', 2, 'plano del tooling', n.W);
      if (!g.redonda) d.dato('Diámetro mayor', g.L, 'mm', 2, 'plano del tooling', n.L);
      d.dato('Profundidad de copa', g.c, 'mm', 3, 'plano del tooling', n.c);
      d.dato('Tierra', g.land, 'mm', 3, 'plano del tooling', n.t);
      c.tit(titulo);
      const exacta = (g.forma === 'round' || g.forma === 'capsule') && (g.c === 0 || g.copa === 'concava');
      const recto = `(${n.L}-${n.W})`, ai = `(${n.W}/2-${n.t})`;
      if (exacta) {
        c.calc('Área de la cara', g.redonda ? `PI()*${n.W}^2/4` : `${recto}*${n.W}+PI()*(${n.W}/2)^2`, g.A, 'mm²', 2, g.redonda ? 'π·D²/4' : '(diámetro mayor − diámetro menor)·diámetro menor + π·(diámetro menor/2)²', null, n.A);
        c.calc('Perímetro de la cara', g.redonda ? `PI()*${n.W}` : `2*${recto}+PI()*${n.W}`, g.per, 'mm', 3, g.redonda ? 'π·D' : '2·(diámetro mayor − diámetro menor) + π·diámetro menor', null, n.per);
        c.calc('Radio de la copa', `IF(${n.c}>0,(${ai}^2+${n.c}^2)/(2*${n.c}),"—")`, g.c > 0 ? g.Rc : undefined, 'mm', 3, '(a² + c²)/(2·c), con a = semidiámetro menor − tierra y c = profundidad de copa', null, n.Rc);
        c.calc('Volumen de una copa', `IF(${n.c}>0,PI()*${n.c}*(3*${ai}^2+${n.c}^2)/6` + (g.redonda ? '' : `+${recto}*(${n.Rc}^2*ACOS((${n.Rc}-${n.c})/${n.Rc})-(${n.Rc}-${n.c})*SQRT(2*${n.Rc}*${n.c}-${n.c}^2))`) + ',0)', g.Vc, 'mm³', 2, g.redonda ? 'casquete esférico: π·c·(3·a² + c²)/6' : 'casquete esférico más tramo recto de sección circular', null, n.Vc);
        c.calc('Superficie de una cara', `IF(${n.c}>0,PI()*(${ai}^2+${n.c}^2)` + (g.redonda ? '' : `+${recto}*2*${n.Rc}*ASIN(${ai}/${n.Rc})`) + `+${n.A}-PI()*${ai}^2` + (g.redonda ? '' : `-${recto}*2*${ai}`) + `,${n.A})`, g.SAcara, 'mm²', 2, 'superficie de la copa más la tierra', null, n.SA);
      } else {
        const EQ = 'integración numérica de la forma; ' + NUMERICO;
        c.valor('Área de la cara', g.A, 'mm²', 2, EQ, null, n.A);
        c.valor('Perímetro de la cara', g.per, 'mm', 3, EQ, null, n.per);
        c.valor('Radio de la copa en el diámetro menor', num(g.Rc) ? g.Rc : undefined, 'mm', 3, EQ, null, n.Rc);
        c.valor('Volumen de una copa', g.Vc, 'mm³', 2, EQ, null, n.Vc);
        c.valor('Superficie de una cara', g.SAcara, 'mm²', 2, EQ, null, n.SA);
      }
      return n;
    }
    const g = R.g && R.g.ok !== undefined ? R.g : N.geometria(S.utillaje || {});
    const gn = geo(g, '', tit ? 'Tooling del comprimido final' : 'Tooling');
    const gnN = tit ? geo(R.gNucleo || N.geometria(S.utillajeNucleo || {}), 'N', 'Tooling del núcleo') : null;

    /* Tensile strength desde la resistencia a la ruptura, y su inversa, con las mismas ecuaciones que la aplicación. */
    const kPitt = (t, W, Dn) => `(2.84*${t}/${Dn}-0.126*${t}/${W}+3.15*${W}/${Dn}+0.01)`;
    const validoPitt = (W, Dn, Rc) => `OR(AND(${W}/${Dn}>=0.1,${W}/${Dn}<=0.3),AND(${W}/${Dn}>=0.06,${W}/${Dn}<0.1,${Dn}/${Rc}<1))`;
    const FUERA_PITT = '"fuera de la validez de Pitt et al. (1988)"', K_PITT = 'k = 2,84·t/D − 0,126·t/W + 3,15·W/D + 0,01; t: espesor; W: altura de banda';
    function fSigma(F, t, W, n) {
      const q = n.g;
      if (!q.ok || (q.copa !== 'concava' && q.c > 0)) return null;
      if (q.forma === 'capsule' || q.forma === 'modcap' || q.forma === 'oblong') return { f: `(2/3)*10*${F}/(PI()*${n.W}^2*${kPitt(t, W, n.W)})`, eq: '(2/3)·10·F/(π·D²·k), con D = diámetro menor; ' + K_PITT, refs: ['pittheasley2013'] };
      if (!q.redonda) return null;
      if (q.c === 0) return { f: `2*${F}/(PI()*${n.W}*${t})`, eq: '2·F/(π·D·t)', refs: ['fell1970'] };
      return { f: `IF(${validoPitt(W, n.W, n.Rc)},10*${F}/(PI()*${n.W}^2*${kPitt(t, W, n.W)}),${FUERA_PITT})`, eq: '10·F/(π·D²·k); ' + K_PITT, refs: ['pitt1988', 'razavi2014'] };
    }
    function fRotura(sig, t, W, n) {
      const q = n.g;
      if (!q.ok || (q.copa !== 'concava' && q.c > 0)) return null;
      if (q.forma === 'capsule') return { f: `${sig}*PI()*${n.W}^2*${kPitt(t, W, n.W)}/10*1.5`, eq: 'σt·π·D²·k/(10·2/3), con D = diámetro menor; ' + K_PITT, refs: ['pittheasley2013'] };
      if (!q.redonda) return null;
      if (q.c === 0) return { f: `${sig}*PI()*${n.W}*${t}/2`, eq: 'σt·π·D·t/2', refs: ['fell1970'] };
      return { f: `IF(${validoPitt(W, n.W, n.Rc)},${sig}*PI()*${n.W}^2*${kPitt(t, W, n.W)}/10,${FUERA_PITT})`, eq: 'σt·π·D²·k/10; ' + K_PITT, refs: ['pitt1988', 'razavi2014'] };
    }

    /* ----- Planteamiento y datos de cada capa ----- */
    const PLANT = { fuerza: 'Fuerza de compresión definida', sf: 'Fracción sólida objetivo', posicion: 'Posición de los punzones definida' };
    d.tit('Planteamiento del cálculo');
    d.texto('Tipo de comprimido', { mono: 'Monocapa', bi: 'Bicapa', tri: 'Tricapa', tit: 'Tablet in tablet' }[S.tipo] || '');
    d.texto('Planteamiento', PLANT[modo] || '');
    if (extra.run) d.texto('Run', extra.run);
    if (modo === 'fuerza' && !tit) d.dato('Fuerza de compresión principal', S.F, 'kN', 2, '', 'F_dato');
    if (tit && modo !== 'sf') d.dato('Fuerza de compresión del núcleo', S.Fnucleo, 'kN', 2, '', 'Fnucleo_dato');
    if (tit) d.dato('Altura de banda del comprimido final', S.bandaTotal, 'mm', 3, '', 'BandaTotal_mm');
    const multi = !mono && !tit;   // bicapa y tricapa
    const conFReal = (mono || multi) && modo !== 'fuerza';
    if (conFReal) d.dato(multi ? 'Fuerza de compresión final real' : 'Fuerza de compresión principal real', real.F, 'kN', 2, '', 'FReal_kN');
    if (modo === 'posicion' && mono && !ci) d.dato('Distancia entre puntas en la compresión principal', S.hIn, 'mm', 3, '', 'Dist_main_mm');
    capas.forEach((cp, i) => {
      const k = '_C' + (i + 1), nombre = cp.nombre || 'Capa ' + (i + 1), h = cp.heckel || {}, rd = cp.rd || {};
      d.tit(nombre + ': composición y CQA de la mezcla');
      (cp.comps || []).forEach((x, j) => {
        d.dato(`${x.nombre}: proporción`, x.w, '% p/p', 2, '', 'w' + (j + 1) + k);
        d.dato(`${x.nombre}: densidad verdadera`, x.rhoT, 'g/cm³', 3, num(x.rhoT) ? 'Base de datos de materias primas' : '', 'rho' + (j + 1) + k);
      });
      d.dato('Densidad verdadera experimental de la mezcla', cp.rhoTmedida, 'g/cm³', 3, '', 'rhoMed' + k);
      d.dato('Peso nominal', cp.masa, 'mg', 1, '', 'Peso' + k);
      d.dato('Densidad aparente', cp.rhoB, 'g/mL', 3, 'Ph. Eur. 2.9.34', 'rhoA' + k);
      d.dato('Densidad compactada', cp.rhoTap, 'g/mL', 3, 'Ph. Eur. 2.9.34', 'rhoC' + k);
      if (modo === 'sf' || (tit && i === 1)) d.dato('Fracción sólida objetivo', cp.SF, '', 4, '', 'SFobj' + k);
      if (tit && i === 1) return;
      d.tit(nombre + ': curvas de compactación');
      d.texto('Ajuste de Heckel', h.tipo === 'out-of-die' ? 'Fuera de matriz' : cp.heckel ? 'En matriz' : '');
      d.dato('Presión de fluencia de Heckel', h.Py, 'MPa', 1, fuentes(['heckel1961'].concat([].concat(h.ref || []).filter(x => B.REF[x]))), 'Py' + k);
      d.dato('Ordenada en el origen de Heckel', h.A, '', 4, '', 'AH' + k);
      d.dato('Presión mínima del ajuste de Heckel', h.Pmin, 'MPa', 0, '', 'Pmin' + k);
      d.dato('Presión máxima del ajuste de Heckel', h.Pmax, 'MPa', 0, '', 'Pmax' + k);
      d.dato('Recuperación elástica fuera de matriz', cp.er, '%', 2, fuentes(['zakowiecki2025']), 'ER' + k);
      d.dato('Tensile strength a porosidad cero', rd.s0, 'MPa', 2, fuentes(['ryshkewitch1953', 'duckworth1953']), 's0' + k);
      d.dato('Constante de Ryshkewitch y Duckworth', rd.b, '', 3, '', 'bRD' + k);
      d.dato('Porosidad mínima del ajuste', rd.epsMin, '', 4, '', 'eMin' + k);
      d.dato('Porosidad máxima del ajuste', rd.epsMax, '', 4, '', 'eMax' + k);
    });

    /* ----- Cadena de cálculo de una capa -----
       o: {titulo, k (sufijo de los resultados), kb (sufijo de los datos de la capa), n (nombres del tooling), copas, peso (expresión),
           rc (resultado de la capa, para los valores guardados), F0 (dato de fuerza), FReal, EspReal, dist (distancia entre puntas)} */
    function cadena(cp, o) {
      const k = o.k, kb = o.kb, n = o.n, rc = o.rc || {}, h = cp.heckel || null, fuera = !!(h && h.tipo === 'out-of-die');
      const A = n.A, Vc = o.copas ? `${o.copas}*${n.Vc}` : '0', kc = o.copas ? `${o.copas}*${n.c}` : '0';
      const peso = o.peso, rho = 'rhoT' + kb, Py = 'Py' + kb, AH = 'AH' + kb, ER = 'ER' + kb, sf = modo === 'sf', porPos = modo === 'posicion' && !!o.dist;
      const dentro = P => `AND(ISNUMBER(Pmax${kb}),${P}<=Pmax${kb}+1E-9,OR(NOT(ISNUMBER(Pmin${kb})),${P}>=Pmin${kb}-1E-9))`;
      const FUERA = '"fuera del intervalo de Heckel"', HK = ['heckel1961'];
      const pDe = Dx => `${Py}*(LN(1/(1-${Dx}))-${AH})`, pValida = p => `IF(AND(${p}>0,${dentro(p)}),${p},${FUERA})`;
      const Fn = 'F' + k, Pn = 'P' + k, SFin = 'SFin' + k, hIn = 'hIn' + k, hOut = 'hOut' + k, SFout = 'SFout' + k, Sig = 'Sigma' + k;
      const sfDist = `${peso}/${rho}/(${A}*${o.dist}+${Vc})`;
      c.tit(o.titulo);
      // Fuerza y presión
      const fFinal = fPrev => (o.FReal ? `IF(ISNUMBER(${o.FReal}),${o.FReal},${fPrev})` : fPrev);
      const EQ_FREAL = o.FReal ? '; la fuerza real tiene prioridad' : '';
      if (h && sf) {
        c.calc('Presión de compactación', pValida(pDe('SFobj' + kb)), val(rc.P), 'MPa', 1, 'Py·[ln(1/(1 − D)) − A], dentro del intervalo del ajuste', HK, Pn);
        c.calc('Fuerza de compresión principal', fFinal(`${Pn}*${A}/1000`), val(rc.F), 'kN', 2, 'presión·área' + EQ_FREAL, null, Fn);
      } else if (h && porPos) {
        const Dx = fuera ? `${peso}/${rho}/(${A}*((${o.dist}+${kc})*(1+${ER}/100)-(${kc}))+${Vc})` : sfDist;
        c.calc('Fuerza de compresión principal', fFinal(`${pValida(pDe(`(${Dx})`))}*${A}/1000`), val(rc.F), 'kN', 2,
          (fuera ? 'la distancia entre puntas se pasa a altura del comprimido con la recuperación elástica; ' : '') + 'D = peso/[densidad verdadera·(área·distancia entre puntas + copas)]; P = Py·[ln(1/(1 − D)) − A]; F = P·área' + EQ_FREAL, HK, Fn);
        c.calc('Presión de compactación', `${Fn}*1000/${A}`, val(rc.P), 'MPa', 1, 'fuerza/área', null, Pn);
      } else {
        if (modo === 'fuerza' || (tit && !sf) || (modo === 'posicion' && !mono && !tit)) c.calc('Fuerza de compresión principal', fFinal(o.F0), val(rc.F), 'kN', 2, (modo === 'posicion' ? 'la de la compresión final' : 'dato') + EQ_FREAL, null, Fn);
        else if (o.FReal && num(real.F)) c.calc('Fuerza de compresión principal', o.FReal, val(rc.F), 'kN', 2, 'fuerza de compresión real', null, Fn);
        else c.valor('Fuerza de compresión principal', val(rc.F), 'kN', 2, (cp.pred && !h ? 'regla de mezcla de los componentes; ' : 'búsqueda numérica; ') + NUMERICO, cp.pred && !h ? ['reynolds2017'] : null, Fn);
        c.calc('Presión de compactación', `${Fn}*1000/${A}`, val(rc.P), 'MPa', 1, 'fuerza/área', null, Pn);
      }
      // Fracción sólida y altura de banda
      let hOutP, SFoutP = null;
      if (h && !fuera) {
        const SFh = sf ? `IF(ISNUMBER(${Pn}),SFobj${kb},"—")` : `IF(${dentro(Pn)},1-EXP(-(${Pn}/${Py}+${AH})),${FUERA})`;
        const EQ_H = sf ? 'fracción sólida objetivo' : '1 − exp[−(P/Py + A)], dentro del intervalo del ajuste';
        let hInH = hIn;
        if (porPos) {
          c.calc('Fracción sólida en matriz', `IF(${sfDist}<1,${sfDist},"—")`, val(rc.SFin), '', 4, 'peso/[densidad verdadera·(área·distancia entre puntas + copas)]', null, SFin);
          c.calc('Altura de banda en matriz', o.dist, val(rc.bandaIn), 'mm', 3, 'distancia entre puntas', null, hIn);
          hInH = 'hInH' + k;
          c.calc('Altura de banda en matriz a la fuerza de compresión', `(${peso}/(${rho}*(${SFh}))-${Vc})/${A}`, undefined, 'mm', 3, 'con la fracción sólida de Heckel a la presión de compactación', HK, hInH);
        } else {
          c.calc('Fracción sólida en matriz', SFh, val(rc.SFin), '', 4, EQ_H, HK, SFin);
          c.calc('Altura de banda en matriz', `(${peso}/(${rho}*${SFin})-${Vc})/${A}`, val(rc.bandaIn), 'mm', 3, '[peso/(densidad verdadera·D) − copas]/área', null, hIn);
        }
        hOutP = `IF(ISNUMBER(${ER}),(${hInH}+${kc})*(1+${ER}/100)-(${kc}),"—")`;
        c.calc('Altura de banda fuera de matriz', o.EspReal ? `IF(ISNUMBER(${o.EspReal}),${o.EspReal}-2*${n.c},${hOutP})` : hOutP, val(rc.bandaOut), 'mm', 3,
          'altura en matriz con las copas·(1 + recuperación elástica/100) − copas' + (o.EspReal ? '; el espesor real tiene prioridad' : ''), ['zakowiecki2025'], hOut);
        c.calc('Fracción sólida fuera de matriz', `${peso}/${rho}/(${A}*${hOut}+${Vc})`, val(rc.SFout), '', 4, 'peso/(densidad verdadera·volumen)', null, SFout);
      } else {
        if (porPos) {
          c.calc('Fracción sólida en matriz', `IF(${sfDist}<1,${sfDist},"—")`, val(rc.SFin), '', 4, 'peso/[densidad verdadera·(área·distancia entre puntas + copas)]', null, SFin);
          c.calc('Altura de banda en matriz', o.dist, val(rc.bandaIn), 'mm', 3, 'distancia entre puntas', null, hIn);
        } else {
          c.valor('Fracción sólida en matriz', undefined, '', 4, 'sin curva de compactación en matriz', null, SFin);
          c.valor('Altura de banda en matriz', undefined, 'mm', 3, 'sin curva de compactación en matriz', null, hIn);
        }
        SFoutP = o.EspReal ? 'SFoutP' + k : SFout;
        if (h) c.calc(o.EspReal ? 'Fracción sólida fuera de matriz predicha' : 'Fracción sólida fuera de matriz', sf ? `IF(ISNUMBER(${Pn}),SFobj${kb},"—")` : `IF(${dentro(Pn)},1-EXP(-(${Pn}/${Py}+${AH})),${FUERA})`,
          o.EspReal ? undefined : val(rc.SFout), '', 4, sf ? 'fracción sólida objetivo' : '1 − exp[−(P/Py + A)], dentro del intervalo del ajuste', HK, SFoutP);
        else c.valor(o.EspReal ? 'Fracción sólida fuera de matriz predicha' : 'Fracción sólida fuera de matriz', o.EspReal ? val(o.rc0 && o.rc0.SFout) : val(rc.SFout), '', 4,
          cp.pred ? 'regla de mezcla de los componentes; ' + NUMERICO : 'sin curva de compactación', cp.pred ? ['reynolds2017'] : null, SFoutP);
        hOutP = `(${peso}/(${rho}*${SFoutP})-${Vc})/${A}`;
        c.calc('Altura de banda fuera de matriz', o.EspReal ? `IF(ISNUMBER(${o.EspReal}),${o.EspReal}-2*${n.c},${hOutP})` : hOutP, val(rc.bandaOut), 'mm', 3,
          '[peso/(densidad verdadera·D) − copas]/área' + (o.EspReal ? '; el espesor real tiene prioridad' : ''), null, hOut);
        if (o.EspReal) c.calc('Fracción sólida fuera de matriz', `IF(ISNUMBER(${o.EspReal}),${peso}/${rho}/(${o.Esc || 1}*(${A}*${hOut}+${Vc})),${SFoutP})`, val(rc.SFout), '', 4, 'con las dimensiones reales: peso/(densidad verdadera·volumen)', null, SFout);
      }
      // Tensile strength
      if (cp.rd) c.calc('Tensile strength', `IF(AND(ISNUMBER(s0${kb}),ISNUMBER(eMin${kb}),ISNUMBER(eMax${kb}),1-${SFout}>=eMin${kb}-1E-9,1-${SFout}<=eMax${kb}+1E-9),s0${kb}*EXP(-bRD${kb}*(1-${SFout})),"fuera del intervalo del ajuste")`,
        val(rc.sigma), 'MPa', 2, 'σ0·exp(−b·porosidad), dentro del intervalo del ajuste', ['ryshkewitch1953', 'duckworth1953'], Sig);
      else c.valor('Tensile strength', val(rc.sigma), 'MPa', 2, cp.pred ? 'modelo de interacción de los componentes; ' + NUMERICO : 'sin ajuste de Ryshkewitch y Duckworth', cp.pred ? ['valekar2025'] : null, Sig);
      return { F: Fn, P: Pn, SFin, hIn, hOut, SFout, Sig };
    }
    const propsMezcla = (cp, i, rc) => {
      const k = '_C' + (i + 1), comps = cp.comps || [];
      c.tit((cp.nombre || 'Capa ' + (i + 1)) + ': mezcla');
      const sw = comps.map((_, j) => `w${j + 1}${k}`).join('+'), sv = comps.map((_, j) => `w${j + 1}${k}/rho${j + 1}${k}`).join('+');
      c.calc('Densidad verdadera de la mezcla', comps.length ? `IF(ISNUMBER(rhoMed${k}),rhoMed${k},(${sw})/(${sv}))` : `rhoMed${k}`, val(rc.rhoT), 'g/cm³', 4, 'la experimental tiene prioridad; si no, 1/ρ = Σ (proporción/densidad verdadera)', ['vreeman2021'], 'rhoT' + k);
      c.calc('Índice de Carr', `100*(rhoC${k}-rhoA${k})/rhoC${k}`, rc.flujo && val(rc.flujo.ci), '%', 1, '100·(densidad compactada − densidad aparente)/densidad compactada', ['carr1965'], 'Carr' + k);
      c.calc('Razón de Hausner', `rhoC${k}/rhoA${k}`, rc.flujo && val(rc.flujo.hr), '', 2, 'densidad compactada/densidad aparente', ['hausner1967'], 'Hausner' + k);
    };
    const comprimidoMono = (x, nm, titulo, rr, sufijo) => {
      c.tit(titulo);
      c.calc('Espesor', `${nm.hOut}+2*${gn.c}`, val(rr.espesor), 'mm', 3, 'altura de banda + 2·profundidad de copa', null, 'Espesor' + sufijo);
      const fr = fRotura(nm.Sig, 'Espesor' + sufijo, nm.hOut, gn);
      if (fr) c.calc('Resistencia a la ruptura', fr.f, val(rr.rotura), 'N', 0, fr.eq, fr.refs, 'Rotura' + sufijo);
      else c.valor('Resistencia a la ruptura', val(rr.rotura), 'N', 0, 'sin ecuación publicada verificada para esta forma', null, 'Rotura' + sufijo);
    };

    let kCiclo = '_C1';   // cadena que usa la hoja del ciclo
    if (tit) {
      const cn = capas[0] || {}, cc = capas[1] || {}, t = R.tit || {};
      propsMezcla(cn, 0, { rhoT: num(cn.rhoTmedida) ? { v: cn.rhoTmedida } : (t.mezclaNucleo || {}).rhoT, flujo: N.flujo(cn.rhoB, cn.rhoTap) });
      const nm = cadena(cn, { titulo: (cn.nombre || 'Núcleo') + ': compresión', k: '_C1', kb: '_C1', n: gnN, copas: 2, peso: 'Peso_C1', rc: t.nucleo || {}, F0: 'Fnucleo_dato' });
      c.tit('Núcleo');
      c.calc('Espesor del núcleo', `${nm.hOut}+2*${gnN.c}`, val(t.espesorNucleo), 'mm', 3, 'altura de banda + 2·profundidad de copa', null, 'EspesorN_mm');
      c.calc('Volumen del núcleo', `Peso_C1/rhoT_C1/${nm.SFout}`, val(t.vNucleo), 'mm³', 1, 'peso/(densidad verdadera·fracción sólida)', null, 'VolN_mm3');
      propsMezcla(cc, 1, { rhoT: num(cc.rhoTmedida) ? { v: cc.rhoTmedida } : (t.mezclaCubierta || {}).rhoT, flujo: N.flujo(cc.rhoB, cc.rhoTap) });
      c.tit('Cubierta y comprimido final');
      c.calc('Volumen total', `${gn.A}*BandaTotal_mm+2*${gn.Vc}`, val(t.vTotal), 'mm³', 1, 'área·altura de banda + 2·volumen de la copa', null, 'VolTotal_mm3');
      c.calc('Volumen de la cubierta', 'IF(VolTotal_mm3-VolN_mm3>0,VolTotal_mm3-VolN_mm3,"—")', val(t.vCubierta), 'mm³', 1, 'volumen total − volumen del núcleo', null, 'VolCub_mm3');
      c.calc('Peso nominal de la cubierta para la fracción sólida objetivo', 'VolCub_mm3*rhoT_C2*SFobj_C2', val(t.masaCubierta), 'mg', 1, 'volumen·densidad verdadera·fracción sólida objetivo');
    } else if (mono) {
      const cp = capas[0] || {}, r0 = (R0.capas || [])[0] || {}, r1 = (R.capas || [])[0] || {};
      propsMezcla(cp, 0, r0);
      const dist = modo === 'posicion' ? 'Dist_main_mm' : null;
      const n0 = cadena(cp, { titulo: 'Objetivo: predicción con los parámetros del run', k: '_C1', kb: '_C1', n: gn, copas: 2, peso: 'Peso_C1', rc: r0, F0: 'F_dato', dist });
      comprimidoMono(cp, n0, 'Comprimido objetivo', R0, '_obj');
      c.tit('Datos reales');
      c.calc('Peso en la matriz', 'IF(ISNUMBER(PesoReal_mg),PesoReal_mg,Peso_C1)', val(R.masa), 'mg', 1, 'el peso medio real tiene prioridad sobre el nominal', null, 'PesoUso_mg');
      c.calc('Hay datos reales', `IF(OR(ISNUMBER(PesoReal_mg),ISNUMBER(EspReal_mm)${conFReal ? ',ISNUMBER(FReal_kN)' : ''}),1,0)`, real.peso != null || real.espesor != null || real.F != null ? 1 : 0, '', 0, '1: sí; 0: no', null, 'HayReal');
      const n1 = cadena(cp, { titulo: 'Con los datos reales: el valor real tiene prioridad sobre el predicho', k: '_U1', kb: '_C1', n: gn, copas: 2, peso: 'PesoUso_mg', rc: r1, rc0: r0, F0: 'F_dato', FReal: conFReal ? 'FReal_kN' : null, EspReal: 'EspReal_mm', Esc: 'EscReal', dist });
      comprimidoMono(cp, n1, 'Comprimido con los datos reales', R, '_uso');
      const tSt = 'IF(ISNUMBER(EspReal_mm),EspReal_mm,Espesor_obj)', WSt = `IF(ISNUMBER(EspReal_mm),EspReal_mm-2*${gn.c},hOut_C1)`;
      c.calc('Espesor para el tensile strength real', tSt, undefined, 'mm', 3, 'el real o, sin él, el predicho', null, 'EspSt_mm');
      c.calc('Altura de banda para el tensile strength real', WSt, undefined, 'mm', 3, 'espesor − 2·profundidad de copa', null, 'BandaSt_mm');
      kCiclo = '_U1';
    } else {
      // Bicapa y tricapa: las capas soportan la misma fuerza en la compresión final.
      const fPos = modo === 'posicion' ? val(R.Fprev) : undefined;
      if (modo === 'posicion') { c.tit('Compresión final'); c.valor('Fuerza de compresión principal', fPos, 'kN', 2, 'fuerza con la que la suma de las alturas de banda en matriz es igual a la distancia entre puntas; ' + NUMERICO, null, 'Fpos_num'); }
      const ns = capas.map((cp, i) => {
        const rc = (R.capas || [])[i] || {};
        propsMezcla(cp, i, rc);
        return cadena(cp, { titulo: (cp.nombre || 'Capa ' + (i + 1)) + ': compresión', k: '_C' + (i + 1), kb: '_C' + (i + 1), n: gn, copas: i === 0 || i === nCap - 1 ? 1 : 0, peso: 'Peso_C' + (i + 1), rc, F0: modo === 'posicion' ? 'Fpos_num' : 'F_dato', FReal: conFReal ? 'FReal_kN' : null });
      });
      c.tit('Comprimido');
      c.calc('Peso nominal total', capas.map((_, i) => 'Peso_C' + (i + 1)).join('+'), val(R.masa), 'mg', 1, 'suma de las capas');
      c.calc('Altura de banda total', ns.map(x => x.hOut).join('+'), val(R.bandaOut), 'mm', 3, 'suma de las alturas de banda fuera de matriz', null, 'BandaTotalCalc_mm');
      c.calc('Espesor total', `BandaTotalCalc_mm+2*${gn.c}`, val(R.espesor), 'mm', 3, 'altura de banda + 2·profundidad de copa');
    }

    const hojas = [D, C];

    /* ----- Ciclo de compresión ----- */
    if (ci) {
      const maq = ci.maq || {}, cab = ci.cab || {}, p = ci.p || {}, al = ci.al || {}, et = ci.et || {}, K = ci.k || {}, mn = et.mn || {}, pre = et.pre || null;
      const X = new Hoja('Ciclo de compresión'), x = esc(X);
      X.fila([{ t: 'Ciclo de compresión: parámetros críticos del proceso (CPP)', b: true }]);
      X.fila(['Las celdas amarillas son datos de la comprimidora, del punzón y del proceso.']);
      X.fila([]); X.fila(CAB);
      const MR = ['munozruiz1992'], MZ = ['muzzio2008'], SCH = ['schomberg2020'];
      const gC = tit ? gnN : gn, ciclo = (mono || tit) && gC.ok, kU = kCiclo;
      const fm = 'Bases de datos: comprimidoras', fp = 'Bases de datos: punzones';
      const pesoU = mono ? 'PesoUso_mg' : 'Peso_C1';
      x.tit('Comprimidora y punzón');
      x.texto('Comprimidora', maq.fab ? maq.fab + ' ' + maq.mod : '');
      x.texto('Tipo de punzón', cab.tipo ? cab.tipo.nombre : '');
      x.dato('Estaciones', maq.n, '', 0, fm, 'Estaciones_n');
      x.dato('Salidas', maq.sal, '', 0, fm, 'Salidas_n');
      x.dato('Diámetro del plato D_{mt}', maq.pcd, 'mm', 1, fm, 'Dmt_mm');
      x.dato('Diámetro del plano de la cabeza del punzón l_{hp}', cab.plano, 'mm', 2, fp, 'Plano_mm');
      x.dato('Radio de la parte abovedada de la cabeza r_{2}', cab.r2, 'mm', 2, fp, 'Rcab_mm');
      x.tit('Torreta');
      x.dato('Velocidad de la torreta ω', p.rpm, 'rpm', 0, '', 'Vel_rpm');
      x.calc('Velocidad lineal de los punzones v', 'PI()*Vel_rpm*Dmt_mm/60', val(K.v), 'mm/s', 0, 'π·ω·D_{mt}/60', MR, 'Vlin_mm_s');
      x.calc('Producción', 'Estaciones_n*Vel_rpm*60*Salidas_n', val(K.produccion), 'comprimidos/h', 0, 'estaciones·ω·60·salidas');
      x.calc('Tiempo por vuelta', '60000/Vel_rpm', val(K.vuelta), 'ms', 0, '60 000/ω');
      x.calc('Tiempo por comprimido t_{t}', '60000/(Vel_rpm*Estaciones_n)', val(K.tComprimido), 'ms', 1, '60 000/(ω·estaciones)', MZ);
      x.tit('Llenado');
      x.dato('Boca del repartidor', maq.boca, 'mm', 1, fm, 'Boca_mm');
      x.dato('Leva de llenado h_{f}', p.leva, 'mm', 2, '', 'Leva_mm');
      x.dato('Sobrellenado mínimo de la comprimidora', maq.sobreMin, 'mm', 2, fm, 'SobreMin_mm');
      x.dato('Profundidad de llenado leída en la comprimidora', al.HdReal, 'mm', 3, '', 'HdReal_mm');
      const hf = num(p.leva) && p.leva > 0 ? p.leva : null, sobre = hf != null && num(al.Hd) ? hf - al.Hd : undefined;
      if (ciclo) {
        const hdp = `(Peso_C1/rhoA_C1-${gC.Vc})/${gC.A}`, c0 = al.c0 || {};
        x.calc('Profundidad de llenado h_{d}', `IF(ISNUMBER(HdReal_mm),HdReal_mm,IF(ISNUMBER(Leva_mm),MIN(${hdp},Leva_mm-N(SobreMin_mm)),${hdp}))`, num(al.Hd) ? al.Hd : undefined, 'mm', 3,
          '(peso nominal/densidad aparente − volumen de la copa)/área, sin superar la leva menos el sobrellenado mínimo; la leída en la comprimidora tiene prioridad', SCH, 'Hd_mm');
        x.calc('Profundidad de llenado con la densidad mínima', 'Leva_mm-N(SobreMin_mm)', num(al.tope) ? al.tope : undefined, 'mm', 3, 'leva de llenado − sobrellenado mínimo', SCH);
        x.calc('Altura de sobrellenado Δh', 'Leva_mm-Hd_mm', sobre, 'mm', 3, 'h_{f} − h_{d}', SCH, 'Sobre_mm');
        x.calc('Sobrellenado', `IF(Sobre_mm>=0,${gC.A}*Sobre_mm,"—")`, sobre != null && sobre >= 0 ? gC.g.A * sobre : undefined, 'mm³', 1, 'volumen de la matriz en el punto más profundo de la leva de llenado − volumen a la profundidad de llenado = área·Δh', SCH);
        x.calc('Relación de sobrellenado r_{o}', 'IF(Sobre_mm>=0,Sobre_mm/Leva_mm,"—")', sobre != null && sobre >= 0 ? sobre / hf : undefined, '', 3, 'Δh/h_{f}', SCH);
        const phi = num(al.Hd) && num(c0.masa) && num(c0.rhoTap) && c0.rhoTap > 0 ? c0.masa / ((gC.g.A * al.Hd + gC.g.Vc) * c0.rhoTap) : undefined;
        x.calc('Rendimiento de llenado φ', `Peso_C1/((${gC.A}*Hd_mm+${gC.Vc})*rhoC_C1)`, phi, '', 3, 'peso nominal/[(área·h_{d} + volumen de la copa)·densidad compactada]', SCH);
      } else x.valor('Profundidad de llenado h_{d}', undefined, 'mm', 3, tit ? 'falta el tooling del núcleo' : 'en un multicapa la columna de polvo incluye capas ya precomprimidas: no se calcula', null, 'Hd_mm');
      x.calc('Tiempo de llenado t_{f}', 'Boca_mm/Vlin_mm_s*1000', val(K.tLlenado), 'ms', 1, 'boca del repartidor/v');

      const kRad = '(0.0001047*Vel_rpm)', tPl = `ASIN(Plano_mm/Dmt_mm)/${kRad}`;
      const tDesde = (Dr, H) => `ASIN((SQRT((${Dr}/2+Rcab_mm)^2-((${Dr}/2+Rcab_mm)-(${H}))^2)+Plano_mm/2)/(Dmt_mm/2))/${kRad}-${tPl}`;
      const EQ_T = 'arcsen{[√((r_{1} + r_{2})² − (r_{1} + r_{2} − H)²) + l_{hp}/2]/(D_{mt}/2)}/(1,047·10⁻⁴·ω) − arcsen(l_{hp}/D_{mt})/(1,047·10⁻⁴·ω); r_{1}: radio del rodillo; H: ';
      const usu = r => !!(r && r.origen === 'usuario' && num(r.v));
      function etapa(nombre, sx, E, Kx, o) {
        Kx = Kx || {};
        x.tit(nombre);
        x.dato('Diámetro del rodillo superior', o.dru, 'mm', 1, fm, 'Dru' + sx + '_mm');
        x.dato('Diámetro del rodillo inferior', o.drl, 'mm', 1, fm, 'Drl' + sx + '_mm');
        x.dato('Desfase entre el rodillo superior y el inferior', o.des, 'mm', 2, fm, 'Desf' + sx + '_mm');
        const Pen = 'Pen' + sx + '_mm', Prof = 'Prof' + sx + '_mm', Dist = 'Dist' + sx + '_mm', Lecho = 'Lecho' + sx + '_mm';
        x.dato('Penetración del punzón superior', usu(E.pen) ? E.pen.v : undefined, 'mm', 3, '', Pen);
        if (usu(E.prof)) x.dato('Profundidad del punzón inferior', E.prof.v, 'mm', 3, '', Prof);
        else x.calc('Profundidad del punzón inferior', `${Pen}+${Dist}`, val(E.prof), 'mm', 3, 'penetración del punzón superior + distancia entre puntas', null, Prof);
        if (usu(E.pen) && usu(E.prof)) x.calc('Distancia entre puntas', `IF(${Prof}>${Pen},${Prof}-${Pen},"—")`, val(E.dist), 'mm', 3, 'profundidad del punzón inferior − penetración del superior: ajuste de espesor de la comprimidora', null, Dist);
        else if (o.dist) x.calc('Distancia entre puntas', o.dist, val(E.dist), 'mm', 3, 'altura de banda en matriz predicha a la fuerza de compresión', null, Dist);
        else x.valor('Distancia entre puntas', val(E.dist), 'mm', 3, 'altura de banda en matriz predicha a la fuerza; ' + NUMERICO, null, Dist);
        x.calc('Volumen dentro de la matriz', `IF(ISNUMBER(${Dist}),${gC.A}*${Dist}+2*${gC.Vc},"—")`, num(val(E.dist)) && gC.g.ok ? gC.g.A * val(E.dist) + 2 * gC.g.Vc : undefined, 'mm³', 1, 'área·distancia entre puntas + 2·volumen de la copa');
        x.calc('Altura del lecho a la entrada', o.lecho, o.lechoV, 'mm', 3, o.lechoEq, null, Lecho);
        const Fn = 'F' + sx + '_kN';
        if (o.fuerza) o.fuerza(Fn);
        else if (usu(E.F)) x.dato('Fuerza', E.F.v, 'kN', 2, '', Fn);
        else x.valor('Fuerza', val(E.F), 'kN', 2, 'predicha con la curva de compactación a esa distancia entre puntas; ' + NUMERICO, null, Fn);
        x.calc('Presión de compactación', o.presion || `${Fn}*1000/${gC.A}`, val(E.P), 'MPa', 1, 'fuerza/área');
        const sfD = `${pesoU}/rhoT_C1/(${gC.A}*${Dist}+2*${gC.Vc})`;
        x.calc('Fracción sólida en matriz', o.sf ? o.sf(sfD) : `IF(${sfD}<1,${sfD},"—")`, val(E.SF), '', 4, 'peso/[densidad verdadera·(área·distancia entre puntas + 2·volumen de la copa)]');
        const iguales = num(o.dru) && o.dru === o.drl && !(num(o.des) && o.des !== 0), H = `(${Lecho}-${Dist})/2`, Ts = 'Ts' + sx + '_ms', Td = 'Td' + sx + '_ms', Tr = 'Tr' + sx + '_ms';
        const NUM_T = 'rodillos de distinto diámetro o desfasados: solución numérica del desplazamiento de cada punzón; ' + NUMERICO, RD = MR.concat(['rippie1981']);
        if (iguales) {
          x.calc('Recorrido del punzón superior desde el contacto', H, val(Kx.H1), 'mm', 3, 'rodillos iguales y enfrentados: (altura del lecho − distancia entre puntas)/2', MR);
          x.calc('Recorrido del punzón inferior desde el contacto', H, val(Kx.H2), 'mm', 3, 'rodillos iguales y enfrentados: (altura del lecho − distancia entre puntas)/2', MR);
          x.calc('Tiempo de consolidación t_{s}', tDesde('Dru' + sx + '_mm', H), val(Kx.aproximacion), 'ms', 2, EQ_T + 'recorrido de cada punzón desde el contacto', RD, Ts);
        } else {
          x.valor('Recorrido del punzón superior desde el contacto', val(Kx.H1), 'mm', 3, NUM_T, MR);
          x.valor('Recorrido del punzón inferior desde el contacto', val(Kx.H2), 'mm', 3, NUM_T, MR);
          x.valor('Tiempo de consolidación t_{s}', val(Kx.aproximacion), 'ms', 2, NUM_T, RD, Ts);
        }
        x.calc('Tiempo de permanencia t_{d}', `IF(2*${tPl}>ABS(N(Desf${sx}_mm))/Vlin_mm_s*1000,2*${tPl}-ABS(N(Desf${sx}_mm))/Vlin_mm_s*1000,"—")`, val(Kx.dwell), 'ms', 2, '2·arcsen(l_{hp}/D_{mt})/(1,047·10⁻⁴·ω) − desfase/v: tiempo con los planos de las dos cabezas bajo sus rodillos', MR, Td);
        x.calc('Velocidad media de acercamiento de las puntas', `(${Lecho}-${Dist})/${Ts}*1000`, val(Kx.vVert), 'mm/s', 1, '(altura del lecho − distancia entre puntas)/t_{s}', MZ);
        x.valor('Velocidad máxima de acercamiento de las puntas', val(Kx.vMax), 'mm/s', 1, 'máximo de la velocidad durante la consolidación; ' + NUMERICO, MR.concat(MZ));
        if (o.exp) {
          if (iguales) x.calc('Tiempo de descompresión t_{r}', tDesde('Dru' + sx + '_mm', `${o.exp}/2`), val(Kx.descompresion), 'ms', 2, EQ_T + 'mitad de la expansión axial en matriz', RD.concat(['schonfeld2022']), Tr);
          else x.valor('Tiempo de descompresión t_{r}', val(Kx.descompresion), 'ms', 2, NUM_T, RD.concat(['schonfeld2022']), Tr);
          x.calc('Tiempo de contacto t_{c}', `${Ts}+${Td}+${Tr}`, val(Kx.contacto), 'ms', 2, 't_{s} + t_{d} + t_{r}', MZ);
        }
      }
      const cadU = { hIn: 'hIn' + kU, hOut: 'hOut' + kU, SFin: 'SFin' + kU, F: 'F' + kU, P: 'P' + kU };
      if (pre) {
        etapa('Precompresión', '_pre', pre, K.pre, { dru: maq.rodPreSup, drl: maq.rodPreInf, des: maq.desfasePre, lecho: 'Hd_mm', lechoV: num(al.Hd) ? al.Hd : undefined, lechoEq: 'profundidad de llenado' });
        x.dato('Distancia entre centros de los rodillos de precompresión y principal', maq.distPreMain, 'mm', 1, fm, 'DistRod_mm');
        x.calc('Tiempo hasta la compresión principal', 'Dmt_mm*ASIN(DistRod_mm/Dmt_mm)/Vlin_mm_s*1000', val(K.tPreMain), 'ms', 1, 'D_{mt}·arcsen(distancia entre centros/D_{mt})/v');
      }
      const vf = ci.vf || null;
      /* Bicapa y tricapa: fracción sólida media del comprimido completo en matriz = volumen de sólido de todas las capas
         (con el peso medio real, si lo hay) / volumen dentro de la matriz. Espesor en uso: el real o, sin él, el predicho. */
      const solidoM = capas.map((_, i) => `Peso_C${i + 1}/rhoT_C${i + 1}`).join('+'), pesoM = capas.map((_, i) => `Peso_C${i + 1}`).join('+');
      const sfMulti = `(${solidoM})${extra.unidades ? `*IF(ISNUMBER(PesoReal_mg),PesoReal_mg/(${pesoM}),1)` : ''}/(${gC.A}*Dist_main_mm+2*${gC.Vc})`;
      const espU = mono ? 'Espesor_uso' : multi ? (extra.unidades ? `IF(ISNUMBER(EspReal_mm),EspReal_mm,BandaTotalCalc_mm+2*${gn.c})` : `(BandaTotalCalc_mm+2*${gn.c})`) : null;
      etapa('Compresión principal', '_main', mn, K.main, {
        dru: maq.rodSup, drl: maq.rodInf, des: maq.desfase,
        dist: ciclo ? `IF(ISNUMBER(${cadU.hIn}),${cadU.hIn},${cadU.hOut})` : null,
        lecho: pre ? 'Dist_pre_mm' : 'Hd_mm', lechoV: pre ? (num(pre.d) ? pre.d : undefined) : (num(al.Hd) ? al.Hd : undefined), lechoEq: pre ? 'distancia entre puntas en la precompresión' : 'profundidad de llenado',
        fuerza: ciclo ? Fn => {
          if (vf) x.valor('Fuerza mínima', val(vf.min), 'kN', 2, `fuerza con la que la resistencia a la ruptura predicha baja a su mínimo de control en proceso; ` + NUMERICO);
          x.calc(vf ? 'Fuerza objetivo' : 'Fuerza', cadU.F, val(mn.F), 'kN', 2, 'hoja Cálculo', null, Fn);
          if (vf) x.valor('Fuerza máxima', val(vf.max), 'kN', 2, `fuerza con la que la resistencia a la ruptura predicha sube a su máximo de control en proceso; ` + NUMERICO);
        } : multi ? Fn => x.calc('Fuerza', 'F_C1', val(mn.F), 'kN', 2, 'la de la compresión final, igual en todas las capas: hoja Cálculo', null, Fn)
          : Fn => x.valor('Fuerza', undefined, 'kN', 2, 'falta el tooling', null, Fn),
        presion: ciclo ? cadU.P : multi ? 'P_C1' : null,
        sf: ciclo ? sfD => `IF(ISNUMBER(${cadU.SFin}),${cadU.SFin},IF(ISNUMBER(${cadU.hIn}),IF(${sfD}<1,${sfD},"—"),"—"))`
          : multi && num(val(mn.SF)) ? () => `IF(${sfMulti}<1,${sfMulti},"—")` : () => '"—"',
        exp: 'Exp_mm'
      });
      x.tit('Eyección');
      x.dato('Ángulo de inclinación de la leva de eyección α', maq.eyec, '°', 1, fm, 'AngEy_grados');
      x.calc('Profundidad del punzón inferior al iniciar la eyección', 'Prof_main_mm', val(mn.prof), 'mm', 3, 'la de la compresión principal');
      if ((mono || multi) && modo === 'posicion') x.calc('Expansión axial Δh', `IF(AND(ISNUMBER(${espU}),ISNUMBER(Dist_main_mm)),IF(${espU}-(Dist_main_mm+2*${gC.c})>=0,${espU}-(Dist_main_mm+2*${gC.c}),"—"),"—")`, val(K.expansion), 'mm', 4, 'espesor del comprimido − (distancia entre puntas + 2·profundidad de copa); incluye la recuperación posterior a la eyección', ['anuar2009'], 'Exp_mm');
      else x.valor('Expansión axial Δh', undefined, 'mm', 4, 'necesita las posiciones reales de los punzones y el espesor del comprimido', null, 'Exp_mm');
      x.calc('Volumen en la eyección', `IF(AND(ISNUMBER(Exp_mm),ISNUMBER(Dist_main_mm)),${gC.A}*(Dist_main_mm+Exp_mm)+2*${gC.Vc},"—")`, num(val(K.expansion)) && num(val(mn.dist)) && gC.g.ok ? gC.g.A * (val(mn.dist) + val(K.expansion)) + 2 * gC.g.Vc : undefined, 'mm³', 1, 'área·(distancia entre puntas + Δh) + 2·volumen de la copa; valor máximo');
      x.calc('Velocidad vertical de eyección', 'Vlin_mm_s*TAN(RADIANS(AngEy_grados))', val(K.vEyeccion), 'mm/s', 1, 'v·tan α');
      x.calc('Tiempo de eyección t_{e}', 'Prof_main_mm/(Vlin_mm_s*TAN(RADIANS(AngEy_grados)))*1000', val(K.tEyeccion), 'ms', 1, 'profundidad del punzón inferior/(v·tan α)', MZ);
      const ey = ci.ey || {};
      if (ey.F && ey.F.origen === 'medido') x.dato('Fuerza de eyección real', ey.F.v, 'N', 0, '', 'Fej_N');
      else x.valor('Fuerza de eyección', val(ey.F), 'N', 0, 'interpolada entre los runs con fuerza de eyección real a la presión de trabajo, sin extrapolar; ' + NUMERICO, ['usp1062'], 'Fej_N');
      if (ciclo) x.calc('Presión de eyección', `Fej_N/(${gC.per}*IF(ISNUMBER(${cadU.hOut}),${cadU.hOut},${cadU.hIn}))`, val(ey.P), 'MPa', 2, 'fuerza de eyección/(perímetro·altura de banda)', ['mohylyuk2025']);
      else if (multi && gC.ok) x.calc('Presión de eyección', `Fej_N/(${gC.per}*(${espU}-2*${gC.c}))`, val(ey.P), 'MPa', 2, 'fuerza de eyección/(perímetro·altura de banda del comprimido completo)', ['mohylyuk2025']);
      hojas.push(X);
    }

    /* ----- Comprimidos fabricados ----- */
    const un = extra.unidades || null;
    if (un || mono) {
      const U = new Hoja('Comprimidos'); U.anchos = [44, 22, 16, 28, 52];
      const filas = (un && un.filas) || [], nF = Math.max(20, filas.length);
      U.fila([{ t: 'Comprimidos fabricados', b: true }]);
      U.fila(['Las celdas amarillas son los valores de cada unidad.']);
      U.fila([]);
      const redU = !g.ok || g.redonda, nCol = redU ? 4 : 5;
      U.fila(['Unidad', 'Peso individual (mg)', 'Espesor (mm)', 'Resistencia a la ruptura (N)'].concat(redU ? ['Diámetro (mm)'] : ['Longitud (mm)', 'Anchura (mm)']).map(t => ({ t, b: true })));
      const r0 = U.filas.length + 1;
      for (let i = 0; i < nF; i++) { const f = filas[i] || []; U.fila([i + 1].concat([0, 1, 2, 3, 4].slice(0, nCol).map(j => (num(f[j]) && f[j] > 0 ? { v: f[j], u: true } : { u: true, vacia: true })))); }
      const r1 = r0 + nF - 1, rg = cl => `${cl}${r0}:${cl}${r1}`, cols = ['B', 'C', 'D', 'E', 'F'].slice(0, nCol), dec = [1, 3, 0, 2, 2];
      const serie = j => filas.map(f => f[j]).filter(v => num(v) && v > 0), media = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : undefined);
      const sd = a => (a.length > 1 ? Math.sqrt(a.reduce((s, v) => s + (v - media(a)) ** 2, 0) / (a.length - 1)) : undefined);
      const est = (etq, fn, vfn, dd) => U.fila([{ t: etq, b: true }].concat(cols.map((cl, j) => ({ f: `IFERROR(${fn(rg(cl))},"—")`, v: vfn(serie(j)), d: dd != null ? dd : dec[j] }))));
      U.fila([]);
      const rM = est('Media', r => `AVERAGE(${r})`, media);
      est('Desviación estándar', r => `STDEV(${r})`, sd, null);
      est('Desviación estándar relativa (%)', r => `100*STDEV(${r})/AVERAGE(${r})`, a => (sd(a) != null ? 100 * sd(a) / media(a) : undefined), 2);
      est('Mínimo', r => `IF(COUNT(${r})>0,MIN(${r}),"—")`, a => (a.length ? Math.min(...a) : undefined));
      est('Máximo', r => `IF(COUNT(${r})>0,MAX(${r}),"—")`, a => (a.length ? Math.max(...a) : undefined));
      const rN = est('Número de unidades', r => `COUNT(${r})`, a => a.length, 0);
      U.fila([]);
      const u = esc(U);
      u.calc('Peso medio real', `IF(COUNT(${rg('B')})>0,B${rM},"—")`, real.peso != null ? real.peso : undefined, 'mg', 1, 'media de las unidades', null, 'PesoReal_mg');
      u.calc('Espesor real', `IF(COUNT(${rg('C')})>0,C${rM},"—")`, real.espesor != null ? real.espesor : undefined, 'mm', 3, 'media de las unidades', null, 'EspReal_mm');
      u.calc('Resistencia a la ruptura real', `IF(COUNT(${rg('D')})>0,D${rM},"—")`, media(serie(2)), 'N', 0, 'media de las unidades', null, 'FrReal_N');
      const d1 = media(serie(3)), d2 = redU ? undefined : media(serie(4)), anchoR = redU ? d1 : d2;
      const escV = g.ok ? (d1 != null ? d1 / (redU ? g.W : g.L) : 1) * (redU ? (d1 != null ? d1 / g.W : 1) : (d2 != null ? d2 / g.W : 1)) : 1;
      if (!g.ok) u.calc('Sección real frente a la del tooling', '1', 1, '', 5, 'sin tooling', null, 'EscReal');
      else if (redU) u.calc('Sección real frente a la del tooling', `IF(COUNT(${rg('E')})>0,(E${rM}/${gn.W})^2,1)`, escV, '', 5, '(diámetro real/diámetro del tooling)²; 1 sin diámetro real', null, 'EscReal');
      else u.calc('Sección real frente a la del tooling', `IF(COUNT(${rg('E')})>0,E${rM}/${gn.L},1)*IF(COUNT(${rg('F')})>0,F${rM}/${gn.W},1)`, escV, '', 5, '(longitud real/diámetro mayor)·(anchura real/diámetro menor); 1 sin dimensiones reales', null, 'EscReal');
      if (g.ok) u.calc(redU ? 'Diámetro para el tensile strength real' : 'Anchura para el tensile strength real', `IF(COUNT(${rg(redU ? 'E' : 'F')})>0,${redU ? 'E' : 'F'}${rM},${gn.W})`, anchoR != null ? anchoR : (g.ok ? g.W : undefined), 'mm', 2, 'la real o, sin ella, la del tooling', null, 'AnchoSt_mm');
      U.fila([]);
      U.fila([{ t: 'Uniformidad de peso', b: true }, '', '', '', fuentes(['pheur295'])]);
      const pes = serie(0), mP = media(pes), lim = mP == null ? undefined : mP <= 80 ? 10 : mP < 250 ? 7.5 : 5;
      const rL = u.calc('Límite de desviación', `IF(COUNT(${rg('B')})>0,IF(B${rM}<=80,10,IF(B${rM}<250,7.5,5)),"—")`, lim, '%', 1, '10 % hasta 80 mg; 7,5 % entre 80 y 250 mg; 5 % desde 250 mg', null, 'LimPeso_pct');
      const fuera = k => `COUNTIF(${rg('B')},">"&B${rM}*(1+${k}*LimPeso_pct/100))+COUNTIF(${rg('B')},"<"&B${rM}*(1-${k}*LimPeso_pct/100))`;
      const nFu = k => (mP == null ? undefined : pes.filter(w => Math.abs(w - mP) > mP * k * lim / 100).length);
      u.calc('Unidades fuera del límite', fuera(1), nFu(1), '', 0, 'dos como máximo', null, 'FueraPeso_n');
      u.calc('Unidades fuera del doble del límite', fuera(2), nFu(2), '', 0, 'ninguna', null, 'FueraPeso2_n');
      U.fila(['Resultado', { f: `IFERROR(IF(B${rN}<20,"faltan unidades: se necesitan 20",IF(AND(FueraPeso_n<=2,FueraPeso2_n=0),"cumple","no cumple")),"—")` }]);
      U.fila([]);
      U.fila([{ t: 'Friabilidad y disgregación', b: true }]);
      U.fila(['Friabilidad', num(un && un.friab) ? { v: un.friab, u: true, d: 2 } : FALTA_DATO, '%', '1,0 % como máximo', fuentes(['pheur297'])]);
      U.fila(['Tiempo de disgregación', num(un && un.disg) ? { v: un.disg, u: true, d: 1 } : FALTA_DATO, 'min', '15 min como máximo; unidad más lenta de las seis', fuentes(['pheurTab'])]);
      void rL;
      hojas.push(U);
    }

    /* ----- Atributos del comprimido (monocapa) ----- */
    if (mono) {
      const T = new Hoja('Atributos'); T.anchos = [46, 14, 14, 14, 14, 60];
      T.fila([{ t: 'Atributos del comprimido (IPC y CQA)', b: true }]);
      T.fila(['Objetivo: valor predicho con los parámetros del run. Real: comprimidos del run, con prioridad sobre lo predicho en todos los cálculos.']);
      T.fila([]);
      T.fila([{ t: 'Límites de control en proceso respecto al objetivo', b: true }]);
      const lim = (etq, v, n) => nom(n, T, T.fila([etq, { v, u: true, d: 1 }, '%']));
      lim('Peso medio: primer límite', ipc.peso[0], 'IPC_peso1_pct'); lim('Peso medio: segundo límite', ipc.peso[1], 'IPC_peso2_pct');
      lim('Espesor', ipc.espesor, 'IPC_esp_pct'); lim('Resistencia a la ruptura: límite inferior', ipc.durezaMin, 'IPC_rotMin_pct'); lim('Resistencia a la ruptura: límite superior', ipc.durezaMax, 'IPC_rotMax_pct');
      T.fila([]);
      T.fila(['Atributo', 'Mínimo', 'Objetivo', 'Máximo', 'Real', 'Ecuación'].map(t => ({ t, b: true })));
      const r0 = (R0.capas || [])[0] || {}, r1 = (R.capas || [])[0] || {};
      const hay = real.peso != null && real.espesor != null, escR = num(real.escala) ? real.escala : 1;
      const m = val(R0.masa), t = val(R0.espesor), W = val(R0.bandaOut), sfO = val(r0.SFout), st = val(r0.sigma), fr = val(R0.rotura);
      const tR = real.espesor != null ? real.espesor : undefined, WR = tR != null && g.ok ? tR - 2 * g.c : undefined, sfR = hay ? val(r1.SFout) : undefined;
      const frR = (() => { const a = ((un && un.filas) || []).map(f => f[2]).filter(v => num(v) && v > 0); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : undefined; })();
      const q = g, vol = w => (q.ok && w != null ? q.A * w + 2 * q.Vc : undefined), sup = w => (q.ok && w != null ? 2 * q.SAcara + q.per * w : undefined);
      const pct = (v, p) => (v != null ? v * (1 + p / 100) : undefined), div = (a, b) => (a != null && b ? a / b : undefined);
      const cel = (f, v, dd) => (f == null ? '' : { f: `IFERROR(${f},"—")`, v: num(v) ? v : undefined, d: dd });
      const fila = (etq, fmin, fobj, fmax, freal, dd, vs, eq) => T.fila([etq, cel(fmin, vs[0], dd), cel(fobj, vs[1], dd), cel(fmax, vs[2], dd), cel(freal, vs[3], dd), eq || '']);
      const siReal = f => `IF(ISNUMBER(EspReal_mm),${f},"—")`;
      const rot = l => ({ f: `"Peso medio ± "&${l}&" % (mg)"`, v: undefined });
      fila(rot('IPC_peso2_pct'), 'Peso_C1*(1-IPC_peso2_pct/100)', 'Peso_C1', 'Peso_C1*(1+IPC_peso2_pct/100)', 'PesoReal_mg', 1, [pct(m, -ipc.peso[1]), m, pct(m, ipc.peso[1]), real.peso]);
      fila(rot('IPC_peso1_pct'), 'Peso_C1*(1-IPC_peso1_pct/100)', 'Peso_C1', 'Peso_C1*(1+IPC_peso1_pct/100)', null, 1, [pct(m, -ipc.peso[0]), m, pct(m, ipc.peso[0])]);
      fila('Espesor (mm)', 'Espesor_obj*(1-IPC_esp_pct/100)', 'Espesor_obj', 'Espesor_obj*(1+IPC_esp_pct/100)', 'EspReal_mm', 3, [pct(t, -ipc.espesor), t, pct(t, ipc.espesor), tR]);
      fila('Altura de banda (mm)', null, 'hOut_C1', null, siReal('hOut_U1'), 3, [null, W, null, WR], 'espesor − 2·profundidad de copa');
      fila('Resistencia a la ruptura (N)', 'Rotura_obj*(1-IPC_rotMin_pct/100)', 'Rotura_obj', 'Rotura_obj*(1+IPC_rotMax_pct/100)', 'FrReal_N', 0, [pct(fr, -ipc.durezaMin), fr, pct(fr, ipc.durezaMax), frR]);
      const fs = fSigma('FrReal_N', 'EspSt_mm', 'BandaSt_mm', Object.assign({}, gn, { W: 'AnchoSt_mm' }));
      if (fs) (fs.refs || []).forEach(k => usadas.add(k));
      const stR = (() => { if (frR == null || !q.ok) return undefined; const tS = tR != null ? tR : t, wS = tR != null ? tR - 2 * q.c : W; if (!(tS > 0 && wS > 0)) return undefined; const aS = (() => { const a = ((un && un.filas) || []).map(f => f[q.redonda ? 3 : 4]).filter(v => num(v) && v > 0); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; })(); const r = N.tensionDesdeFuerza(frR, aS != null ? Object.assign({}, q, { W: aS }) : q, tS, wS); return val(r); })();
      fila('Tensile strength (MPa)', null, 'Sigma_C1', null, fs ? fs.f : null, 2, [null, st, null, stR], fs ? 'real: ' + fs.eq : '');
      fila('Fracción sólida', null, 'SFout_C1', null, `IF(AND(ISNUMBER(EspReal_mm),ISNUMBER(PesoReal_mg)),SFout_U1,"—")`, 4, [null, sfO, null, sfR]);
      fila('Porosidad (%)', null, '100*(1-SFout_C1)', null, `IF(AND(ISNUMBER(EspReal_mm),ISNUMBER(PesoReal_mg)),100*(1-SFout_U1),"—")`, 2, [null, sfO != null ? 100 * (1 - sfO) : undefined, null, sfR != null ? 100 * (1 - sfR) : undefined]);
      fila('Relación diámetro menor/espesor', `${gn.W}/(Espesor_obj*(1+IPC_esp_pct/100))`, `${gn.W}/Espesor_obj`, `${gn.W}/(Espesor_obj*(1-IPC_esp_pct/100))`, `${gn.W}/EspReal_mm`, 3,
        q.ok ? [div(q.W, pct(t, ipc.espesor)), div(q.W, t), div(q.W, pct(t, -ipc.espesor)), div(q.W, tR)] : [], 'mínimo con el espesor máximo; máximo con el espesor mínimo');
      const V = h => `(${gn.A}*${h}+2*${gn.Vc})`, SA = h => `(2*${gn.SA}+${gn.per}*${h})`;
      const volR = vol(WR) != null ? escR * vol(WR) : undefined;
      fila('Volumen (mm³)', null, V('hOut_C1'), null, siReal('EscReal*' + V('hOut_U1')), 1, [null, vol(W), null, volR], 'área·altura de banda + 2·volumen de la copa; real: con la sección real');
      fila('Superficie (mm²)', null, SA('hOut_C1'), null, siReal(SA('hOut_U1')), 1, [null, sup(W), null, sup(WR)], '2·superficie de una cara + perímetro·altura de banda');
      fila('Relación volumen/superficie (mm)', null, `${V('hOut_C1')}/${SA('hOut_C1')}`, null, siReal(`EscReal*${V('hOut_U1')}/${SA('hOut_U1')}`), 3, [null, div(vol(W), sup(W)), null, div(volR, sup(WR))]);
      fila('Relación superficie/volumen (mm⁻¹)', null, `${SA('hOut_C1')}/${V('hOut_C1')}`, null, siReal(`${SA('hOut_U1')}/(EscReal*${V('hOut_U1')})`), 3, [null, div(sup(W), vol(W)), null, div(sup(WR), volR)]);
      hojas.splice(hojas.length - 1, 0, T);   // antes de la hoja de comprimidos fabricados
    }

    /* ----- Runs (monocapa): un run por fila, ordenados por presión. Heckel fuera de matriz en el intervalo lineal que la
       aplicación identifica de forma automática y Ryshkewitch–Duckworth con todos los runs con tensile strength. ----- */
    for (const e of extra.ensayos || []) {
      if (!e.filas.length || !e.g || !e.g.ok || !e.rhoT) continue;
      const q = e.g, E = new Hoja('Runs'); E.anchos = [16, 12, 12, 16, 16, 14, 14, 16, 16, 16, 18, 16, 16, 16, 14];
      const filasE = e.filas.slice().sort((a, b) => a[0] - b[0]);
      E.fila([{ t: 'Runs: ' + e.nombre, b: true }]);
      E.fila(['Las celdas amarillas son los valores reales de cada run (medias de sus unidades). Altura de banda = espesor − 2·profundidad de copa; fracción sólida = peso/(densidad verdadera·volumen); porosidad = 100 − 100·fracción sólida; presión de eyección = fuerza de eyección/(perímetro·altura de banda).']);
      E.fila(['Densidad verdadera (g/cm³)', { v: e.rhoT, u: true, d: 4 }, 'Área (mm²)', { v: q.A, d: 2 }, 'Volumen de una copa (mm³)', { v: q.Vc, d: 2 }, 'Profundidad de copa (mm)', { v: q.c, d: 3 }, 'Diámetro menor (mm)', { v: q.W, d: 2 }, 'Perímetro (mm)', { v: q.per, d: 3 }, 'Radio de la copa (mm)', num(q.Rc) ? { v: q.Rc, d: 3 } : '']);
      E.fila(['Presión (MPa)', 'Peso medio (mg)', 'Espesor (mm)', 'Resistencia a la ruptura (N)', 'Altura de banda (mm)', 'Fracción sólida', 'Porosidad (%)', 'ln[1/(1 − D)]', 'Tensile strength (MPa)', 'Fuerza de eyección (N)', 'Presión de eyección (MPa)', 'Velocidad de la torreta (rpm)', 'Sección real/sección del tooling', 'Diámetro o anchura real (mm)', 'ln(tensile strength)'].map(t => ({ t, b: true })));
      const r0 = E.filas.length + 1, dato = (v, dd) => (num(v) && v > 0 ? { v, u: true, d: dd } : { u: true, vacia: true });
      filasE.forEach(([P, m, t, F, Fej, rpm, escF, anchoF], j) => {
        const r = r0 + j, fs = fSigma(`D${r}`, `C${r}`, `E${r}`, { g: q, W: `(IF(ISNUMBER(N${r}),N${r},$J$3))`, Rc: '$N$3' });
        E.fila([{ v: P, u: true }, { v: m, u: true }, { v: t, u: true }, dato(F), { f: `IFERROR(C${r}-2*$H$3,"—")`, d: 3 }, { f: `IFERROR(B${r}/$B$3/(M${r}*($D$3*E${r}+2*$F$3)),"—")`, d: 4 }, { f: `IFERROR(100*(1-F${r}),"—")`, d: 2 }, { f: `IFERROR(IF(AND(F${r}>0,F${r}<1),LN(1/(1-F${r})),"—"),"—")`, d: 4 },
          { f: fs ? `IFERROR(IF(ISNUMBER(D${r}),${fs.f},"—"),"—")` : '"sin ecuación verificada"', d: 2 }, dato(Fej), { f: `IFERROR(IF(ISNUMBER(J${r}),J${r}/($L$3*E${r}),"—"),"—")`, d: 2 }, dato(rpm, 0), { v: num(escF) ? escF : 1, u: true, d: 5 }, dato(anchoF, 2),
          { f: `IFERROR(IF(AND(ISNUMBER(I${r}),F${r}>0,F${r}<1),LN(I${r}),""),"")`, d: 4 }]);
      });
      const r1 = r0 + filasE.length - 1, hk = e.hk;
      E.fila([]);
      if (hk && num(hk.Pmin) && num(hk.Pmax)) {
        const dentro = filasE.map((f, j) => (f[0] >= hk.Pmin - 1e-9 && f[0] <= hk.Pmax + 1e-9 ? j : -1)).filter(j => j >= 0), a = r0 + dentro[0], b = r0 + dentro[dentro.length - 1];
        E.fila([{ t: 'Heckel fuera de matriz', b: true }, 'Presión de fluencia (MPa)', { f: `IFERROR(1/SLOPE(H${a}:H${b},A${a}:A${b}),"—")`, v: hk.Py, d: 1 }, 'Ordenada en el origen', { f: `IFERROR(INTERCEPT(H${a}:H${b},A${a}:A${b}),"—")`, v: hk.A, d: 4 }, 'R²', { f: `IFERROR(RSQ(H${a}:H${b},A${a}:A${b}),"—")`, v: hk.r2, d: 4 }, 'Intervalo lineal (MPa)', { v: hk.Pmin, d: 0 }, { v: hk.Pmax, d: 0 }]);
        E.fila([`El intervalo lineal se identifica de forma automática: el tramo más amplio con R² de 0,95 o más (filas ${a} a ${b}).`]);
        usadas.add('choi2010');
      } else E.fila([{ t: 'Heckel fuera de matriz', b: true }, 'Necesita tres runs o más con fuerza de compresión real y comprimidos analizados.']);
      E.fila([{ t: 'Ryshkewitch y Duckworth', b: true }, 'Tensile strength a porosidad cero (MPa)', { f: `IFERROR(EXP(INTERCEPT(O${r0}:O${r1},G${r0}:G${r1})),"—")`, d: 2 }, 'Constante b', { f: `IFERROR(-100*SLOPE(O${r0}:O${r1},G${r0}:G${r1}),"—")`, d: 3 }, 'R²', { f: `IFERROR(RSQ(O${r0}:O${r1},G${r0}:G${r1}),"—")`, d: 4 }]);
      E.fila(['Ryshkewitch y Duckworth usa todos los runs con tensile strength; la constante b se da con la porosidad en fracción.']);
      hojas.push(E);
      const fs0 = fSigma('D1', 'C1', 'E1', { g: q, W: '$J$3', Rc: '$N$3' });
      ['heckel1961', 'ryshkewitch1953', 'duckworth1953', 'usp1062'].concat(fs0 ? fs0.refs : []).concat(filasE.some(f => f[4] > 0) ? ['mohylyuk2025'] : []).forEach(k => usadas.add(k));
    }

    /* ----- Referencias ----- */
    const Rf = new Hoja('Referencias'); Rf.anchos = [160];
    Rf.fila([{ t: 'Referencias', b: true }]);
    [...usadas].map(k => B.REF[k]).filter(Boolean).map(r => r.cita + (r.doi ? ' https://doi.org/' + r.doi : r.url ? ' ' + r.url : '')).sort((a, b) => a.localeCompare(b, 'es')).forEach(t => Rf.fila([t]));
    hojas.push(Rf);
    return libro(hojas, nombres);
  }

  return { construir, zip, crc32 };
}));
