/* Informes en Word (.docx) y Excel (.xlsx) generados en el navegador a partir de un modelo sencillo.
   Única dependencia: JSZip 3.10.1 (global `JSZip` en el navegador; require('jszip') en Node, para las pruebas).
   Las partes OOXML (WordprocessingML y SpreadsheetML) se escriben a mano y los escritores no tocan el DOM.

     SimReport.docx(modelo) → Promise<Blob>      (en Node: Promise<Buffer>)
     SimReport.xlsx(modelo) → Promise<Blob>

   modelo = { title, subtitle?, meta?: [[clave, valor], …], sections: [{ h, level: 1–3, blocks: [
       { p: 'texto' } | { p: 'nota pequeña y gris', note: true } | { list: ['…', '…'] } | { pagebreak: true } |
       { table: { head: […], rows: [[…], …], caption?, widths?: [% por columna], sheet?: 'nombre de hoja' } } |
       { img: { data: Uint8Array de un PNG, w, h (px CSS), caption? } } ] }] }
   Celdas de tabla: número (celda numérica en XLSX; a la derecha y con coma decimal en DOCX), texto o { v, bold: true }. */
(function (root) {
  'use strict';
  const isNode = typeof window === 'undefined' && typeof process === 'object' && !!process && !!process.versions && !!process.versions.node;
  // Se resuelve al exportar y no al cargar: así no importa el orden de los <script>
  const zipLib = () => {
    const Z = root.JSZip || (typeof require === 'function' ? require('jszip') : null);
    if (!Z) throw new Error('SimReport: falta JSZip; cárguelo antes de exportar');
    return Z;
  };
  const CREATOR = 'Simulador de compresión';
  const MIME = {
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  };
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PKG = 'http://schemas.openxmlformats.org/package/2006';

  /* ---------- Texto y XML ---------- */
  // Fuera lo que XML 1.0 no admite (controles salvo tabulador y salto de línea, sustitutos sueltos); los saltos, siempre \n
  const clean = s => (s === null || s === undefined ? '' : String(s))
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, m => (m.length === 2 ? m : ''));
  const ent = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const esc = s => ent(clean(s));
  const attr = s => esc(s).replace(/'/g, '&apos;').replace(/\t/g, '&#9;').replace(/\n/g, '&#10;');
  const keep = s => (/^\s|\s$|\s\s|[\t\n]/.test(s) ? ' xml:space="preserve"' : '');
  const arr = x => (Array.isArray(x) ? x : []);
  const longest = s => s.split('\n').reduce((m, l) => Math.max(m, l.length), 0);

  /* ---------- Modelo: normalización común a los dos escritores ---------- */
  function cell(c) {
    let v = c, bold = false;
    if (c !== null && typeof c === 'object') { v = c.v; bold = !!c.bold; }
    if (typeof v === 'number') {
      return Number.isFinite(v) ? { num: true, n: v, text: String(v).replace('.', ','), right: true, bold }
        : { num: false, text: '—', right: true, bold };          // NaN e infinitos no caben en una celda numérica
    }
    if (typeof v === 'boolean') return { num: false, text: v ? 'Sí' : 'No', right: false, bold };
    return { num: false, text: clean(v), right: false, bold };
  }
  function table(t) {
    const head = arr(t.head).map(cell), rows = arr(t.rows).map(r => (Array.isArray(r) ? r : [r]).map(cell));
    const ncols = rows.reduce((n, r) => Math.max(n, r.length), head.length), hasHead = head.length > 0;
    const blank = () => ({ num: false, text: '', right: false, bold: false });
    [head].concat(rows).forEach(r => { while (r.length < ncols) r.push(blank()); });
    // Columna numérica: tiene algún número y ninguna celda de texto con contenido
    const numCol = [];
    for (let i = 0; i < ncols; i++) numCol.push(rows.some(r => r[i].right) && rows.every(r => r[i].right || r[i].text === ''));
    return { head, hasHead, rows, ncols, numCol, caption: clean(t.caption).trim(), widths: t.widths, sheet: clean(t.sheet).trim() };
  }
  const sectionsOf = m => arr(m.sections).filter(s => s && typeof s === 'object').map(s => ({
    h: clean(s.h).trim(),
    level: Math.min(3, Math.max(1, Math.round(Number(s.level)) || 1)),
    blocks: arr(s.blocks).filter(b => b && typeof b === 'object')
  }));
  const metaOf = m => arr(m.meta).filter(Array.isArray).map(kv => [cell(kv[0]), cell(kv[1])]);
  const titleOf = m => clean(m.title).trim() || 'Informe';
  const createdOf = m => (m.created instanceof Date && !isNaN(m.created) ? m.created : new Date());

  /* ---------- Partes comunes del paquete OPC ---------- */
  const relsXml = list => XML + `<Relationships xmlns="${PKG}/relationships">`
    + list.map((r, i) => `<Relationship Id="${r.id || 'rId' + (i + 1)}" Type="${r.type}" Target="${attr(r.target)}"/>`).join('') + '</Relationships>';
  const rootRels = main => relsXml([
    { type: REL + '/officeDocument', target: main },
    { type: PKG + '/relationships/metadata/core-properties', target: 'docProps/core.xml' },
    { type: REL + '/extended-properties', target: 'docProps/app.xml' }
  ]);
  const typesXml = (defaults, overrides) => XML + `<Types xmlns="${PKG}/content-types">`
    + defaults.map(d => `<Default Extension="${d[0]}" ContentType="${d[1]}"/>`).join('')
    + overrides.map(o => `<Override PartName="${o[0]}" ContentType="${o[1]}"/>`).join('') + '</Types>';
  const PROPS = [
    ['/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml'],
    ['/docProps/app.xml', 'application/vnd.openxmlformats-officedocument.extended-properties+xml']
  ];
  function coreXml(title, subtitle, date) {
    const when = date.toISOString().replace(/\.\d+Z$/, 'Z');
    return XML + `<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`
      + `<dc:title>${esc(title)}</dc:title>` + (subtitle ? `<dc:subject>${esc(subtitle)}</dc:subject>` : '')
      + `<dc:creator>${esc(CREATOR)}</dc:creator><cp:lastModifiedBy>${esc(CREATOR)}</cp:lastModifiedBy>`
      + `<dcterms:created xsi:type="dcterms:W3CDTF">${when}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${when}</dcterms:modified>`
      + '<dc:language>es-ES</dc:language></cp:coreProperties>';
  }
  const appXml = () => XML + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
    + `<Application>${esc(CREATOR)}</Application></Properties>`;
  // parts: [[ruta, contenido, compresión opcional]]; [Content_Types].xml va el primero y no se crean entradas de carpeta
  function pack(parts, mime, date) {
    const zip = new (zipLib())();
    parts.forEach(p => zip.file(p[0], p[1], { createFolders: false, date, compression: p[2] || null }));
    return zip.generateAsync({ type: isNode ? 'nodebuffer' : 'blob', mimeType: mime, compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }

  /* =====================================================================================================
     DOCX
     ===================================================================================================== */
  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const PIC_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
  const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  const W_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  // A4 vertical con márgenes de 2 cm, en vigésimos de punto; imágenes en EMU (1 px CSS = 9525 EMU)
  const PAGE_W = 11906, PAGE_H = 16838, MARGIN = 1134, TEXT_W = PAGE_W - 2 * MARGIN;
  const EMU_PX = 9525, EMU_CM = 360000, IMG_MAX_W = 16 * EMU_CM, IMG_MAX_H = 22 * EMU_CM;

  function run(text, rPr) {
    const s = clean(text);
    if (!s) return '';
    let x = '<w:r>' + (rPr ? `<w:rPr>${rPr}</w:rPr>` : '');
    s.split(/([\t\n])/).forEach(part => {
      if (part === '\n') x += '<w:br/>';
      else if (part === '\t') x += '<w:tab/>';
      else if (part) x += `<w:t${keep(part)}>${ent(part)}</w:t>`;
    });
    return x + '</w:r>';
  }
  const para = (pPr, inner) => `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${inner || ''}</w:p>`;
  const BOLD = '<w:b/><w:bCs/>';
  // Párrafo estrecho tras cada tabla: separa del texto y evita que Word funda dos tablas seguidas
  const GAP = para('<w:spacing w:before="0" w:after="0" w:line="160" w:lineRule="exact"/>');

  function docxStyles() {
    const sz = n => `<w:sz w:val="${n}"/><w:szCs w:val="${n}"/>`;
    const st = (id, name, ui, pPr, rPr, next) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/>`
      + (next ? '<w:next w:val="Normal"/>' : '') + `<w:uiPriority w:val="${ui}"/><w:qFormat/>`
      + (pPr ? `<w:pPr>${pPr}</w:pPr>` : '') + (rPr ? `<w:rPr>${rPr}</w:rPr>` : '') + '</w:style>';
    const hd = (n, before, after, color, size) => st('Heading' + n, 'heading ' + n, 9,
      `<w:keepNext/><w:keepLines/><w:spacing w:before="${before}" w:after="${after}"/><w:outlineLvl w:val="${n - 1}"/>`,
      `${BOLD}<w:color w:val="${color}"/>${sz(size)}`, true);
    return XML + `<w:styles xmlns:w="${W_NS}">`
      + '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>'
      + sz(20) + '<w:lang w:val="es-ES" w:eastAsia="es-ES" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>'
      + '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
      + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'
      + '<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>'
      + '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/>'
      + '<w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>'
      + '<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/></w:style>'
      + st('Title', 'Title', 10, '<w:keepNext/><w:spacing w:before="0" w:after="80" w:line="240" w:lineRule="auto"/>', `${BOLD}<w:color w:val="1F3864"/>${sz(44)}`, true)
      + st('Subtitle', 'Subtitle', 11, '<w:keepNext/><w:spacing w:before="0" w:after="200"/>', `<w:color w:val="595959"/>${sz(26)}`, true)
      + hd(1, 360, 120, '1F3864', 30) + hd(2, 240, 80, '2F5496', 24) + hd(3, 200, 60, '1F3864', 22)
      + st('Caption', 'caption', 35, '<w:spacing w:before="120" w:after="80"/>', `<w:i/><w:iCs/><w:color w:val="44546A"/>${sz(18)}`, true)
      + st('ListParagraph', 'List Paragraph', 34, '<w:ind w:left="425"/><w:contextualSpacing/>', '')
      + st('Footer', 'footer', 99, '<w:tabs><w:tab w:val="center" w:pos="4819"/><w:tab w:val="right" w:pos="9638"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/>', `<w:color w:val="595959"/>${sz(18)}`)
      + st('Nota', 'Nota', 20, '<w:spacing w:after="100"/>', `<w:color w:val="6B6B6B"/>${sz(17)}`)
      + st('Celda', 'Texto de tabla', 21, '<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>', '')
      + '</w:styles>';
  }
  const docxNumbering = () => XML + `<w:numbering xmlns:w="${W_NS}"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>`
    + '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/>'
    + '<w:pPr><w:ind w:left="425" w:hanging="283"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:hint="default"/></w:rPr></w:lvl>'
    + '</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
  const docxSettings = () => XML + `<w:settings xmlns:w="${W_NS}"><w:zoom w:percent="100"/><w:defaultTabStop w:val="708"/><w:characterSpacingControl w:val="doNotCompress"/>`
    + '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>'
    + '<w:themeFontLang w:val="es-ES"/><w:decimalSymbol w:val=","/><w:listSeparator w:val=";"/></w:settings>';
  const docxFooter = () => XML + `<w:ftr xmlns:w="${W_NS}" xmlns:r="${REL}">` + para('<w:pStyle w:val="Footer"/><w:jc w:val="center"/>',
    '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>'
    + '<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:noProof/></w:rPr><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>') + '</w:ftr>';

  // Anchos de columna en vigésimos de punto: los porcentajes dados o, si no, proporcionales al contenido
  function colTwips(t) {
    const n = t.ncols, g = t.widths;
    let w = [];
    if (Array.isArray(g) && g.length === n && g.every(x => typeof x === 'number' && Number.isFinite(x) && x > 0)) w = g.slice();
    else for (let i = 0; i < n; i++) w.push(Math.min(40, Math.max(4, t.rows.reduce((m, r) => Math.max(m, longest(r[i].text)), longest(t.head[i].text)))) + 2);
    const sum = w.reduce((a, b) => a + b, 0), out = [];
    let acc = 0;
    for (let i = 0; i < n; i++) { const x = i === n - 1 ? TEXT_W - acc : Math.round(TEXT_W * w[i] / sum); out.push(x); acc += x; }
    return out;
  }
  const BORDERS = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/>`).join('');
  function docxTable(t) {
    const cw = colTwips(t);
    const tc = (c, i, head) => `<w:tc><w:tcPr><w:tcW w:w="${cw[i]}" w:type="dxa"/>`
      + (head ? '<w:shd w:val="clear" w:color="auto" w:fill="E7E6E6"/><w:vAlign w:val="center"/>' : '') + '</w:tcPr>'
      + para('<w:pStyle w:val="Celda"/>' + (head ? '<w:keepNext/>' : '') + (c.right || (head && t.numCol[i]) ? '<w:jc w:val="right"/>' : ''),
        run(c.text, head || c.bold ? BOLD : '')) + '</w:tc>';
    return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' + BORDERS + '</w:tblBorders>'
      + '<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar>'
      + '<w:tblLook w:val="0420" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>'
      + '<w:tblGrid>' + cw.map(x => `<w:gridCol w:w="${x}"/>`).join('') + '</w:tblGrid>'
      + (t.hasHead ? '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + t.head.map((c, i) => tc(c, i, true)).join('') + '</w:tr>' : '')
      + t.rows.map(r => '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + r.map((c, i) => tc(c, i, false)).join('') + '</w:tr>').join('') + '</w:tbl>';
  }
  // Metadatos bajo el título: tabla de dos columnas sin bordes, con la clave en negrita
  function docxMeta(meta) {
    const w1 = Math.min(3969, Math.max(1134, 220 + 115 * meta.reduce((m, kv) => Math.max(m, longest(kv[0].text)), 0))), w2 = TEXT_W - w1;
    const tc = (c, w, bold) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>` + para('<w:pStyle w:val="Celda"/>', run(c.text, bold || c.bold ? BOLD : '')) + '</w:tc>';
    return `<w:tbl><w:tblPr><w:tblW w:w="${TEXT_W}" w:type="dxa"/><w:tblLayout w:type="fixed"/>`
      + '<w:tblCellMar><w:top w:w="20" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="20" w:type="dxa"/><w:right w:w="115" w:type="dxa"/></w:tblCellMar>'
      + '<w:tblLook w:val="0600" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr>'
      + `<w:tblGrid><w:gridCol w:w="${w1}"/><w:gridCol w:w="${w2}"/></w:tblGrid>`
      + meta.map(kv => '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + tc(kv[0], w1, true) + tc(kv[1], w2, false) + '</w:tr>').join('') + '</w:tbl>';
  }

  /* Imágenes: bytes a partir de Uint8Array, ArrayBuffer, vista tipada o cadena base64 / data URL */
  function bytesOf(d) {
    if (!d) return null;
    if (typeof d === 'string') {
      const b64 = d.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
      try {
        if (typeof atob === 'function') { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
        return new Uint8Array(Buffer.from(b64, 'base64'));
      } catch (e) { return null; }
    }
    if (ArrayBuffer.isView(d)) return new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    if (Object.prototype.toString.call(d) === '[object ArrayBuffer]') return new Uint8Array(d);
    return Array.isArray(d) ? Uint8Array.from(d) : null;
  }
  function imgKind(u) {
    const be = i => ((u[i] << 24) | (u[i + 1] << 16) | (u[i + 2] << 8) | u[i + 3]) >>> 0;
    if (u.length > 32 && u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4E && u[3] === 0x47) return { ext: 'png', mime: 'image/png', w: be(16), h: be(20) };
    if (u.length > 4 && u[0] === 0xFF && u[1] === 0xD8 && u[2] === 0xFF) return { ext: 'jpeg', mime: 'image/jpeg', w: 0, h: 0 };
    return null;
  }
  // Los Blob (canvas.toBlob) hay que leerlos antes de montar el documento; el resto se convierte al vuelo
  function loadImages(secs) {
    const map = new Map(), jobs = [];
    secs.forEach(s => s.blocks.forEach(b => {
      const d = b.img && b.img.data;
      if (d && typeof d === 'object' && typeof d.arrayBuffer === 'function') jobs.push(d.arrayBuffer().then(ab => { map.set(b.img, new Uint8Array(ab)); }, () => {}));
    }));
    return Promise.all(jobs).then(() => map);
  }
  function docxImage(im, ctx) {
    const cap = clean(im.caption).trim(), u = ctx.imgs.get(im) || bytesOf(im.data), kind = u && imgKind(u);
    const capP = cap ? para('<w:pStyle w:val="Caption"/><w:spacing w:before="0" w:after="200"/><w:jc w:val="center"/>', run(cap)) : '';
    if (!kind) return para('<w:pStyle w:val="Nota"/>' + (cap ? '<w:keepNext/>' : '') + '<w:jc w:val="center"/>', run('[Imagen no disponible]')) + capP;
    const ok = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
    const pw = ok(im.w) && ok(im.h) ? im.w : kind.w || 560, ph = ok(im.w) && ok(im.h) ? im.h : kind.h || 300;
    const k = Math.min(1, IMG_MAX_W / (pw * EMU_PX), IMG_MAX_H / (ph * EMU_PX));       // solo se reduce; la proporción se conserva
    const cx = Math.max(1, Math.round(pw * EMU_PX * k)), cy = Math.max(1, Math.round(ph * EMU_PX * k));
    const n = ctx.media.length + 1, name = `image${n}.${kind.ext}`, rid = 'rIdImg' + n;
    ctx.media.push({ name, data: u, ext: kind.ext, mime: kind.mime, rid });
    return para((cap ? '<w:keepNext/>' : '') + `<w:spacing w:before="120" w:after="${cap ? 60 : 200}"/><w:jc w:val="center"/>`,
      `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>`
      + `<wp:docPr id="${n}" name="Imagen ${n}"${cap ? ` descr="${attr(cap)}"` : ''}/>`
      + `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${A_NS}" noChangeAspect="1"/></wp:cNvGraphicFramePr>`
      + `<a:graphic xmlns:a="${A_NS}"><a:graphicData uri="${PIC_NS}"><pic:pic xmlns:pic="${PIC_NS}">`
      + `<pic:nvPicPr><pic:cNvPr id="${n}" name="${name}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr>`
      + `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
      + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>`
      + '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>') + capP;
  }

  function docxDocument(m, secs, ctx) {
    const sub = clean(m.subtitle).trim(), meta = metaOf(m), out = [];
    out.push(para('<w:pStyle w:val="Title"/>', run(titleOf(m))));
    if (sub) out.push(para('<w:pStyle w:val="Subtitle"/>', run(sub)));
    if (meta.length) out.push(docxMeta(meta), GAP);
    secs.forEach(s => {
      if (s.h) out.push(para(`<w:pStyle w:val="Heading${s.level}"/>`, run(s.h)));
      s.blocks.forEach(b => {
        if (b.pagebreak) out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
        else if (b.table && typeof b.table === 'object') {
          const t = table(b.table);
          if (!t.ncols) return;
          if (t.caption) out.push(para('<w:pStyle w:val="Caption"/><w:keepNext/>', run(t.caption)));
          out.push(docxTable(t), GAP);
        } else if (b.img && typeof b.img === 'object') out.push(docxImage(b.img, ctx));
        else if (Array.isArray(b.list)) b.list.forEach(it => { if (clean(it).trim()) out.push(para('<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>', run(it))); });
        else if (b.p !== undefined && b.p !== null) out.push(para(b.note ? '<w:pStyle w:val="Nota"/>' : '', run(b.p)));
      });
    });
    return XML + `<w:document xmlns:w="${W_NS}" xmlns:r="${REL}" xmlns:wp="${WP_NS}"><w:body>` + out.join('')
      + `<w:sectPr><w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}"/>`
      + `<w:pgMar w:top="${MARGIN}" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  }

  function docx(model) {
    return Promise.resolve().then(() => {
      zipLib();
      const m = model && typeof model === 'object' ? model : {}, secs = sectionsOf(m), date = createdOf(m);
      return loadImages(secs).then(imgs => {
        const ctx = { imgs, media: [] }, doc = docxDocument(m, secs, ctx);
        const exts = ctx.media.reduce((a, x) => (a.some(d => d[0] === x.ext) ? a : a.concat([[x.ext, x.mime]])), []);
        const parts = [
          ['[Content_Types].xml', typesXml([['rels', 'application/vnd.openxmlformats-package.relationships+xml'], ['xml', 'application/xml']].concat(exts), [
            ['/word/document.xml', W_TYPE + 'document.main+xml'], ['/word/styles.xml', W_TYPE + 'styles+xml'], ['/word/settings.xml', W_TYPE + 'settings+xml'],
            ['/word/numbering.xml', W_TYPE + 'numbering+xml'], ['/word/footer1.xml', W_TYPE + 'footer+xml']].concat(PROPS))],
          ['_rels/.rels', rootRels('word/document.xml')],
          ['word/document.xml', doc],
          ['word/_rels/document.xml.rels', relsXml([
            { type: REL + '/styles', target: 'styles.xml' }, { type: REL + '/settings', target: 'settings.xml' },
            { type: REL + '/numbering', target: 'numbering.xml' }, { type: REL + '/footer', target: 'footer1.xml' }
          ].concat(ctx.media.map(x => ({ id: x.rid, type: REL + '/image', target: 'media/' + x.name }))))],
          ['word/styles.xml', docxStyles()], ['word/settings.xml', docxSettings()], ['word/numbering.xml', docxNumbering()], ['word/footer1.xml', docxFooter()],
          ['docProps/core.xml', coreXml(titleOf(m), clean(m.subtitle).trim(), date)], ['docProps/app.xml', appXml()]
        ].concat(ctx.media.map(x => ['word/media/' + x.name, x.data, 'STORE']));
        return pack(parts, MIME.docx, date);
      });
    });
  }

  /* =====================================================================================================
     XLSX
     ===================================================================================================== */
  const S_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const S_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  // Índices de cellXfs en xl/styles.xml
  const XF = { title: 1, sub: 2, bold: 3, head: 4, headR: 5, wrap: 6, top: 7, link: 8, cap: 9, left: 10 };
  function xlsxStyles() {
    const font = (extra, size, color) => `<font>${extra}<sz val="${size}"/>${color ? `<color rgb="${color}"/>` : ''}<name val="Calibri"/><family val="2"/></font>`;
    const xf = (fontId, fillId, borderId, align) => `<xf numFmtId="0" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0"`
      + (fontId ? ' applyFont="1"' : '') + (fillId ? ' applyFill="1"' : '') + (borderId ? ' applyBorder="1"' : '')
      + (align ? ` applyAlignment="1"><alignment ${align}/></xf>` : '/>');
    return XML + `<styleSheet xmlns="${S_NS}">`
      + '<fonts count="6">' + font('', 11) + font('<b/>', 11) + font('<b/>', 16) + font('<i/>', 11, 'FF595959') + font('<u/>', 11, 'FF0563C1') + font('', 12, 'FF595959') + '</fonts>'
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
      + '<fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/><bgColor indexed="64"/></patternFill></fill></fills>'
      + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>'
      + '<border><left/><right/><top/><bottom style="thin"><color rgb="FF7F7F7F"/></bottom><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="11">' + xf(0, 0, 0) + xf(2, 0, 0) + xf(5, 0, 0) + xf(1, 0, 0)
      + xf(1, 2, 1, 'vertical="center" wrapText="1"') + xf(1, 2, 1, 'horizontal="right" vertical="center" wrapText="1"')
      + xf(0, 0, 0, 'vertical="top" wrapText="1"') + xf(0, 0, 0, 'vertical="top"') + xf(4, 0, 0) + xf(3, 0, 0) + xf(0, 0, 0, 'horizontal="left"') + '</cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
  const colName = i => { let s = ''; for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  const colW = len => Math.min(60, Math.max(8, len + 2));
  // Tabla de cadenas compartidas (xl/sharedStrings.xml)
  function strings() {
    const idx = new Map(), list = [];
    let count = 0;
    return {
      id(s) { if (s.length > 32767) s = s.slice(0, 32767); count++; let i = idx.get(s); if (i === undefined) { i = list.length; idx.set(s, i); list.push(s); } return i; },
      xml: () => XML + `<sst xmlns="${S_NS}" count="${count}" uniqueCount="${list.length}">` + list.map(s => `<si><t${keep(s)}>${ent(s)}</t></si>`).join('') + '</sst>'
    };
  }
  // Nombres de hoja: sin : \ / ? * [ ] (los tres primeros pasan a guion, salvo «: », que se suprime), sin apóstrofo en los extremos,
  // 31 caracteres como máximo y únicos sin distinguir mayúsculas (se añade « 2», « 3»…)
  function sheetNamer() {
    const used = new Set();
    const cut = (s, n) => s.slice(0, n).replace(/[\uD800-\uDBFF]$/, '').replace(/[\s']+$/, '');
    return (raw, fallback) => {
      const base = cut(clean(raw).replace(/[[\]?*]/g, '').replace(/:(?=\s)/g, '').replace(/[:\\\/]/g, '-').replace(/\s+/g, ' ').replace(/^[\s']+/, ''), 31) || fallback || 'Hoja';
      let name = base;
      for (let k = 2; used.has(name.toLowerCase()) || name.toLowerCase() === 'history'; k++) name = cut(base, 30 - String(k).length) + ' ' + k;
      used.add(name.toLowerCase());
      return name;
    };
  }
  // rows: filas (o null) de celdas [valor, estilo] (o null). o: { widths, freeze: filas inmovilizadas, links, first }
  function sheetXml(rows, o, sst) {
    let data = '', maxR = 1, maxC = 1;
    rows.forEach((row, r) => {
      let cs = '';
      arr(row).forEach((c, i) => {
        if (!c) return;
        const v = c[0], ref = colName(i) + (r + 1), s = c[1] ? ` s="${c[1]}"` : '';
        if (typeof v === 'number') cs += `<c r="${ref}"${s}><v>${v}</v></c>`;
        else if (v !== '') cs += `<c r="${ref}"${s} t="s"><v>${sst.id(v)}</v></c>`;
        else if (s) cs += `<c r="${ref}"${s}/>`;
        else return;
        maxC = Math.max(maxC, i + 1);
      });
      if (cs) { data += `<row r="${r + 1}">${cs}</row>`; maxR = r + 1; }
    });
    const cell0 = 'A' + ((o.freeze || 0) + 1);
    return XML + `<worksheet xmlns="${S_NS}" xmlns:r="${REL}"><dimension ref="${maxR === 1 && maxC === 1 ? 'A1' : 'A1:' + colName(maxC - 1) + maxR}"/>`
      + `<sheetViews><sheetView${o.first ? ' tabSelected="1"' : ''} workbookViewId="0">`
      + (o.freeze ? `<pane ySplit="${o.freeze}" topLeftCell="${cell0}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="${cell0}" sqref="${cell0}"/>` : '')
      + '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>'
      + (arr(o.widths).length ? '<cols>' + o.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>' : '')
      + (data ? `<sheetData>${data}</sheetData>` : '<sheetData/>')
      + (arr(o.links).length ? '<hyperlinks>' + o.links.map(l => `<hyperlink ref="${l.ref}" location="${attr("'" + l.name.replace(/'/g, "''") + "'!A1")}" display="${attr(l.name)}"/>`).join('') + '</hyperlinks>' : '')
      + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
  }

  function xlsx(model) {
    return Promise.resolve().then(() => {
      zipLib();
      const m = model && typeof model === 'object' ? model : {}, secs = sectionsOf(m), date = createdOf(m);
      const title = titleOf(m), sub = clean(m.subtitle).trim(), meta = metaOf(m), sst = strings(), namer = sheetNamer();
      const val = c => (c.num ? c.n : c.text);
      // Texto: párrafos que no son nota y elementos de lista, para que no se pierda nada
      const text = [];
      secs.forEach(s => s.blocks.forEach(b => {
        if (Array.isArray(b.list)) b.list.forEach(it => { if (clean(it).trim()) text.push([s.h, '• ' + clean(it)]); });
        else if (!b.table && !b.img && !b.pagebreak && !b.note && b.p !== undefined && b.p !== null && clean(b.p).trim()) text.push([s.h, clean(b.p)]);
      }));
      const first = namer('Resumen'), last = text.length ? namer('Texto') : '';
      // Una hoja por tabla
      const sheets = [];
      secs.forEach(s => {
        const tabs = s.blocks.filter(b => b.table && typeof b.table === 'object').map(b => table(b.table)).filter(t => t.ncols);
        tabs.forEach(t => {
          const both = s.h && t.caption ? s.h + ' - ' + t.caption : '';
          const name = namer(t.sheet || (tabs.length > 1 && t.caption ? (both && both.length <= 31 ? both : t.caption) : s.h || t.caption), 'Tabla');
          const rows = [[[s.h || name, XF.bold]]];
          if (t.caption) rows.push([[t.caption, XF.cap]]);
          let freeze = 0;
          if (t.hasHead) { rows.push(t.head.map((c, i) => [val(c), t.numCol[i] ? XF.headR : XF.head])); freeze = rows.length; }
          t.rows.forEach(r => rows.push(r.map(c => [val(c), c.bold ? XF.bold : 0])));
          const widths = [];
          for (let i = 0; i < t.ncols; i++) widths.push(colW(t.rows.reduce((mx, r) => Math.max(mx, longest(r[i].text)), longest(t.head[i].text))));
          sheets.push({ name, desc: [s.h, t.caption].filter(Boolean).join(' — '), rows, o: { widths, freeze } });
        });
      });
      if (text.length) {
        sheets.push({
          name: last, desc: 'Texto del informe',
          rows: [[['Sección', XF.head], ['Texto', XF.head]]].concat(text.map(x => [[x[0], XF.top], [x[1], XF.wrap]])),
          o: { widths: [Math.min(40, colW(text.reduce((mx, x) => Math.max(mx, x[0].length), 7))), 100], freeze: 1 }
        });
      }
      // Resumen: título, subtítulo, metadatos e índice de hojas con enlaces
      const res = [[[title, XF.title]]], links = [];
      let wa = 8, wb = 8;
      if (sub) res.push([[sub, XF.sub]]);
      if (meta.length) {
        res.push(null);
        meta.forEach(kv => { res.push([[kv[0].text, XF.bold], [val(kv[1]), kv[1].bold ? XF.bold : XF.left]]); wa = Math.max(wa, colW(longest(kv[0].text))); wb = Math.max(wb, colW(longest(kv[1].text))); });
      }
      if (sheets.length) {
        res.push(null, [['Hoja', XF.head], ['Contenido', XF.head]]);
        sheets.forEach(sh => { links.push({ ref: 'A' + (res.length + 1), name: sh.name }); res.push([[sh.name, XF.link], [sh.desc, 0]]); wa = Math.max(wa, colW(sh.name.length)); wb = Math.max(wb, colW(sh.desc.length)); });
      }
      sheets.unshift({ name: first, rows: res, o: { widths: [wa, wb], links, first: true } });

      const parts = [
        ['[Content_Types].xml', typesXml([['rels', 'application/vnd.openxmlformats-package.relationships+xml'], ['xml', 'application/xml']],
          [['/xl/workbook.xml', S_TYPE + 'sheet.main+xml']].concat(sheets.map((sh, i) => [`/xl/worksheets/sheet${i + 1}.xml`, S_TYPE + 'worksheet+xml']),
            [['/xl/styles.xml', S_TYPE + 'styles+xml'], ['/xl/sharedStrings.xml', S_TYPE + 'sharedStrings+xml']], PROPS))],
        ['_rels/.rels', rootRels('xl/workbook.xml')],
        ['xl/workbook.xml', XML + `<workbook xmlns="${S_NS}" xmlns:r="${REL}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="12300" activeTab="0"/></bookViews><sheets>`
          + sheets.map((sh, i) => `<sheet name="${attr(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
        ['xl/_rels/workbook.xml.rels', relsXml(sheets.map((sh, i) => ({ type: REL + '/worksheet', target: `worksheets/sheet${i + 1}.xml` }))
          .concat([{ type: REL + '/styles', target: 'styles.xml' }, { type: REL + '/sharedStrings', target: 'sharedStrings.xml' }]))],
        ['xl/styles.xml', xlsxStyles()]
      ].concat(sheets.map((sh, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sh.rows, sh.o, sst)]));
      // Las cadenas compartidas se escriben al final, cuando todas las hojas han registrado las suyas
      parts.push(['xl/sharedStrings.xml', sst.xml()], ['docProps/core.xml', coreXml(title, sub, date)], ['docProps/app.xml', appXml()]);
      return pack(parts, MIME.xlsx, date);
    });
  }

  const api = { docx, xlsx, mime: MIME };
  root.SimReport = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
