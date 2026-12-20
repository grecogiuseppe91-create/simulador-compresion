/* Biblioteca de materiales y referencias del simulador, versión 2.
   Cada valor lleva su referencia, la tabla o el apartado de donde se copió y las condiciones de medida.
   Un material sin valores aparece con sus propiedades vacías: se rellenan con mediciones propias o con
   nuevos valores publicados verificados. Ningún valor se ha estimado, interpolado ni copiado de memoria. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Biblioteca = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const REF = {
    vreeman2021: { cita: 'Vreeman, G. y Sun, C. C. (2021). Mean yield pressure from the in-die Heckel analysis is a reliable plasticity parameter. International Journal of Pharmaceutics: X, 3, 100094.', doi: '10.1016/j.ijpx.2021.100094' },
    schonfeld2022: { cita: 'Schönfeld, B. V., Westedt, U. y Wagner, K. G. (2022). Compression modulus and apparent density of polymeric excipients during compression—impact on tabletability. Pharmaceutics, 14(5), 913.', doi: '10.3390/pharmaceutics14050913' },
    zakowiecki2025: { cita: 'Zakowiecki, D., Kukuls, K., Cal, K., Pelloux, A. y Mohylyuk, V. (2025). Investigating the mechanical behaviour of viscoelastic and brittle pharmaceutical excipients during tabletting. Pharmaceutics, 17(12), 1606.', doi: '10.3390/pharmaceutics17121606' },
    heckel1961: { cita: 'Heckel, R. W. (1961). Density-pressure relationships in powder compaction. Transactions of the Metallurgical Society of AIME, 221, 671–675.' },
    kawakita1971: { cita: 'Kawakita, K. y Lüdde, K.-H. (1971). Some considerations on powder compression equations. Powder Technology, 4(2), 61–68.' },
    ryshkewitch1953: { cita: 'Ryshkewitch, E. (1953). Compression strength of porous sintered alumina and zirconia. Journal of the American Ceramic Society, 36(2), 65–68.' },
    duckworth1953: { cita: 'Duckworth, W. (1953). Discussion of Ryshkewitch paper. Journal of the American Ceramic Society, 36(2), 68.' },
    fell1970: { cita: 'Fell, J. T. y Newton, J. M. (1970). Determination of tablet strength by the diametral-compression test. Journal of Pharmaceutical Sciences, 59(5), 688–691.', doi: '10.1002/jps.2600590523' },
    pitt1988: { cita: 'Pitt, K. G., Newton, J. M. y Stanley, P. (1988). Tensile fracture of doubly-convex cylindrical discs under diametral loading. Journal of Materials Science, 23, 2723–2728.' },
    razavi2014: { cita: 'Razavi, S. M., Gonzalez, M. y Cuitiño, A. M. (2014). General and mechanistic optimal relationships for tensile strength of doubly convex tablets under diametrical compression. arXiv:1408.3767.', url: 'https://arxiv.org/abs/1408.3767' },
    roberts1985: { cita: 'Roberts, R. J. y Rowe, R. C. (1985). The effect of punch velocity on the compaction of a variety of materials. Journal of Pharmacy and Pharmacology, 37(6), 377–384.', doi: '10.1111/j.2042-7158.1985.tb03019.x' },
    valekar2025: { cita: 'Valekar, P. y Buckner, I. S. (2025). Interaction-based model to predict tensile strength of compacted mixtures from individual component data. Molecular Pharmaceutics, 22(8), 5050–5061.', doi: '10.1021/acs.molpharmaceut.5c00709' },
    reynolds2017: { cita: 'Reynolds, G. K., Campbell, J. I. y Roberts, R. J. (2017). A compressibility based model for predicting the tensile strength of directly compressed pharmaceutical powder mixtures. International Journal of Pharmaceutics, 531, 215–224.', doi: '10.1016/j.ijpharm.2017.08.075', nota: 'Ecuaciones leídas en su transcripción literal de Corrigan et al. (2024).' },
    corrigan2024: { cita: 'Corrigan, J., Li, F., Dawson, N., Reynolds, G., Bellinghausen, S., Zomer, S. y Litster, J. (2024). An interaction-based mixing model for predicting porosity and tensile strength of directly compressed ternary blends of pharmaceutical powders. International Journal of Pharmaceutics, 664, 124587.', doi: '10.1016/j.ijpharm.2024.124587' },
    pittheasley2013: { cita: 'Pitt, K. G. y Heasley, M. G. (2013). Determination of the tensile strength of elongated tablets. Powder Technology, 238, 169–175.', doi: '10.1016/j.powtec.2011.12.060', nota: 'Ecuación leída en su transcripción en Vorländer et al. (2025) y Triboandas et al. (2022).' },
    polak2024: { cita: 'Polak, P., Sinka, I. C., Reynolds, G. K. y Roberts, R. J. (2024). Successful Formulation Window for the design of pharmaceutical tablets with required mechanical properties. International Journal of Pharmaceutics, 650, 123705.', doi: '10.1016/j.ijpharm.2023.123705', nota: 'Umbral de 3 MPa leído en su cita por Mohylyuk et al. (2025).' },
    paul2017st: { cita: 'Paul, S., Taylor, L. J., Murphy, B. et al. (2017). Mechanism and kinetics of punch sticking of pharmaceuticals. Journal of Pharmaceutical Sciences, 106, 151–158.', doi: '10.1016/j.xphs.2016.07.015', nota: 'Resumen leído.' },
    mazel2015: { cita: 'Mazel, V., Busignies, V., Diarra, H. y Tchoreloff, P. (2015). Lamination of pharmaceutical tablets due to air entrapment: direct visualization and influence of the compact thickness. International Journal of Pharmaceutics, 478, 702–704.', doi: '10.1016/j.ijpharm.2014.12.023', nota: 'Resumen leído.' },
    mazel2017: { cita: 'Mazel, V., Diarra, H., Busignies, V. y Tchoreloff, P. (2017). Shear strength of pharmaceutical tablets: theoretical considerations, evaluation and relation with the capping tendency of biconvex tablets. International Journal of Pharmaceutics, 532, 421–426.', doi: '10.1016/j.ijpharm.2017.09.030', nota: 'Resumen leído.' },
    munozruiz1992: { cita: 'Muñoz-Ruiz, A., Jiménez-Castellanos, M. R., Cunningham, J. C. y Katdare, A. V. (1992). Theoretical estimation of dwell and consolidation times in rotary tablet machines. Drug Development and Industrial Pharmacy, 18(19), 2011–2028.', doi: '10.3109/03639049209040917' },
    schomberg2020: { cita: 'Schomberg, A. K., Kwade, A. y Finke, J. H. (2020). The challenge of die filling in rotary presses: a systematic study of material properties and process parameters. Pharmaceutics, 12(3), 248.', doi: '10.3390/pharmaceutics12030248' },
    natoli2008: { cita: 'Natoli, D. (2008). Tooling for pharmaceutical processing. En L. L. Augsburger y S. W. Hoag (Eds.), Pharmaceutical dosage forms: tablets (3.ª ed., vol. 3, pp. 1–48). Informa Healthcare.' },
    muzzio2008: { cita: 'Muzzio, F. J., Ierapetritou, M., Portillo, P., Llusa, M., Levin, M., Morris, K. R., Soh, J. L. P., McCann, R. J. y Alexander, A. (2008). A forward-looking approach to process scale-up for solid dose manufacturing. En L. L. Augsburger y S. W. Hoag (Eds.), Pharmaceutical dosage forms: tablets (3.ª ed., vol. 3, pp. 119–152). Informa Healthcare.' },
    rippie1981: { cita: 'Rippie, E. G. y Danielson, D. W. (1981). Viscoelastic stress/strain behavior of pharmaceutical tablets: analysis during unloading and postcompression periods. Journal of Pharmaceutical Sciences, 70(5), 476–482.', doi: '10.1002/jps.2600700503', nota: 'Ecuación del desplazamiento del punzón tal como la transcriben Muñoz-Ruiz et al. (1992).' },
    kim2024: { cita: 'Kim, S. H., Han, S. H., Oh, J.-S., Seo, D.-W. y Kang, M. J. (2024). Evaluation of the ejection pressure for tracking internal cracks during compaction in bilayer tablet formulations using experimental and finite element methods. Pharmaceuticals, 17(3), 330.', doi: '10.3390/ph17030330' },
    mohylyuk2025: { cita: 'Mohylyuk, V., Kukuls, K., Frolova, A. J., Horváth, Z. M., Kolisnyk, T., Buczkowska, E. M., Pētersone, L. y Pelloux, A. (2025). Difference in tableting of lubricated spray-dried mannitol and fluid-bed granulated isomalt. Pharmaceutics, 17(12), 1566.', doi: '10.3390/pharmaceutics17121566' },
    meynard2022: { cita: 'Meynard, J., Amado-Becker, F., Tchoreloff, P. y Mazel, V. (2022). On the complexity of predicting tablet capping. International Journal of Pharmaceutics, 623, 121949.', doi: '10.1016/j.ijpharm.2022.121949', nota: 'Resumen leído: los umbrales del árbol de decisión no se han verificado.' },
    carr1965: { cita: 'Carr, R. L. (1965). Evaluating flow properties of solids. Chemical Engineering, 72(2), 163–168.' },
    hausner1967: { cita: 'Hausner, H. H. (1967). Friction conditions in a mass of metal powder. International Journal of Powder Metallurgy, 3(4), 7–13.' },
    razavi2017: { cita: 'Modarres Razavi, S. (2017). A framework for developing optimal tensile strength relationships based on characterization tools with focus on particle size, lubricant sensitivity, and tablet shape. Tesis doctoral, Rutgers, The State University of New Jersey. https://rucore.libraries.rutgers.edu/rutgers-lib/55599/' },
    parekh2026: { cita: 'Parekh, B. V., Saddik, J. S., Shah, H. G. y Dave, R. H. (2026). Predicting and mitigating sticking in high-drug-load acetaminophen tablets using a powder rheology-compression approach: evaluation of glidant type and punch metal selection. Powders, 5(3), 31.', doi: '10.3390/powders5030031' },
    patel2021st: { cita: 'Patel, D. B. y Dave, R. H. (2021). Predicting lubricants effect on tablet sticking using ketoprofen as model drug and evaluating sticking propensity using different metals and powder rheology. International Journal of Pharmaceutics, 606, 120913.', doi: '10.1016/j.ijpharm.2021.120913', nota: 'Resumen leído.' },
    pheur295: { cita: 'European Pharmacopoeia. 2.9.5 Uniformity of mass of single-dose preparations (comprimidos no recubiertos y con cubierta pelicular: 10 % hasta 80 mg; 7,5 % entre 80 y 250 mg; 5 % desde 250 mg; de 20 unidades, como máximo 2 fuera del límite y ninguna fuera del doble).' },
    pheur297: { cita: 'European Pharmacopoeia. 2.9.7 Friability of uncoated tablets (pérdida de peso media máxima del 1,0 % aceptable para la mayoría de los productos).' },
    pheurTab: { cita: 'European Pharmacopoeia. Monografía Tablets (0478): los comprimidos no recubiertos se disgregan en 15 min según 2.9.1.' },
    hpe2009: { cita: 'Rowe, R. C., Sheskey, P. J. y Quinn, M. E. (eds.) (2009). Handbook of Pharmaceutical Excipients, 6.ª ed. Pharmaceutical Press, Londres. Tablas «Pharmacopeial specifications» de cada monografía (JP XV, PhEur 6.x, USP32–NF27).' },
    pheur2936: { cita: 'European Pharmacopoeia 9.0. 2.9.36 Powder flow, tablas 2.9.36.-1 y 2.9.36.-2 (escala de Carr: carácter «Fair», sin ayuda de flujo, índice de compresibilidad 16–20 %, razón de Hausner 1,19–1,25, ángulo de reposo 36–40°).' },
    usp1174: { cita: 'United States Pharmacopeia. General Chapter <1174> Powder Flow; European Pharmacopoeia 2.9.36 Powder flow.' },
    hancock2003: { cita: 'Hancock, B. C., Colvin, J. T., Mullarney, M. P. y Zinchuk, A. V. (2003). The relative densities of pharmaceutical powders, blends, dry granulations, and immediate-release tablets. Pharmaceutical Technology, abril de 2003, págs. 64–80 (tabla I).' },
    anuar2009: { cita: 'Anuar, M. S. (2009). The elastic relaxation during tabletting [tesis doctoral]. Imperial College London, Department of Chemical Engineering (ec. 2.1).' },
    choi2010: { cita: 'Choi, D. H., Kim, N. A., Chu, K. R., Jung, Y. J., Yoon, J.-H. y Jeong, S. H. (2010). Material Properties and Compressibility Using Heckel and Kawakita Equation with Commonly Used Pharmaceutical Excipients. Journal of Pharmaceutical Investigation, 40(4), 237–244 (tablas I–III).', doi: '10.4333/KPS.2010.40.4.237' },
    wu2005: { cita: 'Wu, C.-Y., Best, S. M., Bentham, A. C., Hancock, B. C. y Bonfield, W. (2005). A simple predictive model for the tensile strength of binary tablets. European Journal of Pharmaceutical Sciences, 25, 331–336 (tabla 2, ec. 4).', doi: '10.1016/j.ejps.2005.03.004' },
    woyna2023: { cita: 'Woyna-Orlewicz, K., Brniak, W., Tatara, W. et al. (2023). Investigating the Impact of Co-processed Excipients on the Formulation of Bromhexine Hydrochloride Orally Disintegrating Tablets (ODTs). Pharmaceutical Research, 40(12), 2947–2962 (tabla IV).', doi: '10.1007/s11095-023-03605-x' },
    nofrerias2018: { cita: 'Nofrerias, I., Nardi, A., Suñé-Pou, M. et al. (2018). Optimization of the Cohesion Index in the SeDeM Diagram Expert System and application of SeDeM Diagram. PLoS ONE, 13(9), e0203846 (tabla 3).', doi: '10.1371/journal.pone.0203846' },
    wunsch2019: { cita: 'Wünsch, I., Finke, J. H., John, E., Juhnke, M. y Kwade, A. (2019). A mathematical approach to consider solid compressibility in the compression of pharmaceutical powders. Pharmaceutics, 11(3), 121.', doi: '10.3390/pharmaceutics11030121' },
    usp1062: { cita: 'United States Pharmacopeia. General Chapter <1062> Tablet Compression Characterization.' }
  };

  /* Base de excipientes: hoja «Base de datos de CMAs de excipientes para formas sólidas» (datos-excipientes.js),
     316 grados comerciales con la fuente de cada fila. Encima se añaden los parámetros de Heckel completos (Py y A) de
     Schönfeld et al. (2022), tabla 3, que la hoja no recoge y que el cálculo necesita. */
  const CS = 'Heckel en matriz con densidad de partícula; simulador HB-50; punzón plano de 10 mm; perfil Fette 3090i a 15 rpm (permanencia 19 ms).';
  /* Intervalo de ajuste: el artículo (apartado 2.2.10) ajusta una ventana de 30 MPa (compactos a 100 MPa) o de 100 MPa
     (compactos a 300 MPa) en el tramo lineal ascendente, elegida por R² > 0,999, sin publicar dónde empieza. Por eso
     Pmin y Pmax quedan vacíos: estos valores sirven para caracterizar y comparar materiales, no para predecir la
     fracción sólida a una presión dada (sería extrapolar fuera de un intervalo desconocido). */
  const hk = (Py, sPy, A, sA, CP) => ({ Py, sdPy: sPy, A, sdA: sA, Pmin: null, Pmax: null, CP, ventana: CP === 100 ? 30 : 100, tipo: 'in-die', ref: 'schonfeld2022', fuente: `Tabla 3, compactos a ${CP} MPa, densidad de partícula`, cond: CS,
    nota: `Ventana de ajuste de ${CP === 100 ? 30 : 100} MPa dentro de 0–${CP} MPa; posición no publicada.` });
  const HECKEL = {
    'avicel-ph-101-fmc': [hk(65.0, 0.8, 0.544, 0.005, 100), hk(69.3, 0.7, 0.572, 0.005, 300)],
    'flowlac-100-meggle': [hk(137.7, 6.0, 0.873, 0.007, 100), hk(159.5, 2.8, 0.971, 0.002, 300)],
    'pearlitol-100-sd-roquette': [hk(129.7, 2.9, 0.865, 0.008, 100), hk(160.0, 4.7, 0.945, 0.004, 300)],
    'di-cafos-a60-chemische-fabrik-budenheim': [hk(293.2, 10.4, 0.776, 0.038, 100), hk(584.8, 62.0, 0.943, 0.008, 300)],
    'tricaci-jungbunzlauer': [hk(243.4, 2.7, 0.682, 0.006, 100), hk(336.0, 5.2, 0.748, 0.002, 300)],
    'starch-1500-colorcon': [hk(82.3, 0.6, 0.875, 0.002, 100), hk(101.4, 0.7, 0.877, 0.001, 300)],
    'kollidon-va-64-basf': [hk(80.2, 0.2, 0.603, 0.001, 100), hk(79.0, 3.2, 0.595, 0.006, 300)],
    'aqoat-as-mmp-shin-etsu': [hk(41.8, 0.3, 0.486, 0.006, 100)],
    'soluplus-basf': [hk(57.1, 0.5, 0.816, 0.007, 100)]
  };
  /* Valores de la hoja comprobados uno a uno contra el artículo original (fecha y tabla). */
  const VERIFICADOS = {};
  for (const id of Object.keys(HECKEL)) VERIFICADOS[id] = { claves: ['rhoT', 'py', 'E'], contra: 'Schönfeld et al. (2022), tablas 1, 2 y 3', fecha: '2026-12-15' };

  const DE = (typeof globalThis !== 'undefined' && globalThis.DatosExcipientes) ? globalThis.DatosExcipientes
    : (typeof require === 'function' ? require('./datos-excipientes.js') : { materiales: [], unidades: {}, nombres: {} });

  /* Verificación valor a valor de las filas que citan artículos abiertos (60 grados, 17 artículos leídos en texto completo).
     Los valores excluidos (fuente incoherente, media de ajustes distintos, valor recalculado) no se usan en ningún cálculo:
     se muestran aparte con el motivo. Los Py con su intervalo de presión publicado se añaden como entradas de Heckel. */
  const VE = (typeof globalThis !== 'undefined' && globalThis.VerificacionExcipientes) || { verificados: {}, heckelIntervalos: {}, estados: {}, avisos: {} };
  for (const [id, v] of Object.entries(VE.verificados || {})) {
    const prev = VERIFICADOS[id];
    VERIFICADOS[id] = { claves: [...new Set([...(prev ? prev.claves : []), ...(v.claves || [])])], detalle: v.detalle || {}, excluidas: v.excluidas || {}, noVerificadas: v.noVerificadas || [],
      contra: [prev && prev.contra, 'verificación valor a valor de la hoja (revisión ' + VE.revision + ')'].filter(Boolean).join('; '), fecha: v.fecha || VE.fecha };
  }
  const REFS_VE = { wunsch2019: 'Wünsch et al. (2019)', lura2020: 'Lura et al. (2020)', mohylyuk2025: 'Mohylyuk et al. (2025)' };
  for (const [id, lista] of Object.entries(VE.heckelIntervalos || {})) {
    HECKEL[id] = (HECKEL[id] || []).concat(lista.filter(e => /^py( |$)/.test(e.clave)).map(e => ({
      Py: e.Py, sdPy: e.sdPy, A: Number.isFinite(e.A) ? e.A : null, Pmin: e.Pmin, Pmax: e.Pmax, tipo: 'in-die', refTexto: REFS_VE[e.ref] || e.ref,
      fuente: `${REFS_VE[e.ref] || e.ref}, ${e.fuente}`, cond: e.condiciones || '',
      nota: (Number.isFinite(e.A) ? '' : 'El artículo no publica la ordenada A: sirve para caracterizar, no para predecir la fracción sólida. ') + (e.intervalo ? 'Intervalo: ' + e.intervalo + '.' : '')
    })));
  }

  const MATERIALES = DE.materiales.map(m => {
    const ver = VERIFICADOS[m.id] || null, exc = ver && ver.excluidas ? ver.excluidas : {};
    const props = Object.assign({}, m.props), propsExcluidas = {};
    for (const k of Object.keys(exc)) if (k in props) { propsExcluidas[k] = { v: props[k], motivo: exc[k] }; delete props[k]; }
    return Object.assign({}, m, { props, propsExcluidas, nombre: `${m.grado} — ${m.excipiente}`, clase: 'excipiente', heckel: HECKEL[m.id] || [], verificado: ver });
  });

  /* CMA de literatura abierta (cma-literatura.js): solo rellenan huecos, con referencia y detalle por valor. */
  const LIT = (typeof globalThis !== 'undefined' && globalThis.CmaLiteratura) ? globalThis.CmaLiteratura
    : (typeof require === 'function' ? (() => { try { return require('./cma-literatura.js'); } catch (e) { return { valores: [] }; } })() : { valores: [] });
  const porId = new Map(MATERIALES.map(m => [m.id, m]));
  for (const r of LIT.valores || []) for (const id of r.ids) {
    const m = porId.get(id);
    if (!m || typeof m.props[r.clave] === 'number' || (m.propsExcluidas && r.clave in m.propsExcluidas)) continue;
    m.props[r.clave] = r.v;
    m.origenProp = m.origenProp || {};
    m.origenProp[r.clave] = { ref: r.ref, det: r.det, nivel: r.nivel };
  }
  /* Curvas de compactación publicadas por grado: Heckel de comprimidos eyectados (P, A e intervalo) y Ryshkewitch–Duckworth. */
  for (const r of LIT.compactacion || []) for (const id of r.ids) {
    const m = porId.get(id);
    if (!m) continue;
    m.compactacion = m.compactacion || {};
    if (!m.compactacion[r.tipo]) m.compactacion[r.tipo] = r;
  }

  /* Criterios de aceptación con fuente. */
  const CRITERIOS = {
    sigmaMin: { v: 1.7, unidad: 'MPa', texto: 'Tensile strength de 1,7 MPa o más: en general suficiente para soportar el procesado industrial.', ref: 'zakowiecki2025' }
  };

  /* Límites de agua de las monografías (Ph. Eur.; si la Ph. Eur. no tiene el ensayo, se indica la farmacopea usada), transcritos de
     Rowe et al. (2009). lod = pérdida por desecación; kf = agua (Karl Fischer). Se aplican por material (campo excipiente). */
  const LIMITES_AGUA = [
    [/^Celulosa microcristalina$/, { lod: { max: 7.0, f: 'PhEur 6.3' } }],
    [/^Celulosa en polvo/, { lod: { max: 6.5, f: 'PhEur 6.3' } }],
    [/^Lactosa anhidra/, { lod: { max: 0.5, f: 'USP32–NF27' }, kf: { max: 1.0, f: 'PhEur 6.5' } }],
    [/^(α-)?Lactosa (monohidrato(?! modificada)|atomizada)/, { lod: { max: 0.5, f: 'USP32–NF27' }, kf: { min: 4.5, max: 5.5, f: 'PhEur 6.5' } }],
    [/^Manitol/, { lod: { max: 0.5, f: 'PhEur 6.4' } }],
    [/^Sorbitol/, { kf: { max: 1.5, f: 'PhEur 6.4' } }],
    [/^Maltitol/, { kf: { max: 1.0, f: 'PhEur 6.3' } }],
    [/^Almidón de maíz$/, { lod: { max: 15.0, f: 'PhEur 6.3' } }],
    [/^Almidón de patata/, { lod: { max: 20.0, f: 'PhEur 6.3' } }],
    [/^Almidón (de maíz )?(parcialmente )?pregelatinizado/, { lod: { max: 15.0, f: 'PhEur 6.3' } }],
    [/^β-ciclodextrina/, { lod: { max: 16.0, f: 'PhEur 6.0' } }],
    [/^Hidroxipropilbetadex/, { lod: { max: 10.0, f: 'PhEur 6.3' } }],
    [/^Hidroxietilcelulosa/, { lod: { max: 10.0, f: 'PhEur 6.0' } }],
    [/^Hidroxipropilcelulosa(?! de baja)/, { lod: { max: 7.0, f: 'PhEur 6.0' } }],
    [/^Hidroxipropilcelulosa de baja sustitución/, { lod: { max: 5.0, f: 'USP32–NF27' } }],
    [/^Hipromelosa(?! acetato)/, { lod: { max: 5.0, f: 'PhEur' } }],
    [/^Metilcelulosa/, { lod: { max: 5.0, f: 'PhEur 6.3' } }],
    [/^Etilcelulosa/, { lod: { max: 3.0, f: 'PhEur 6.0' } }],
    [/^Povidona/, { kf: { max: 5.0, f: 'PhEur 6.5' } }],
    [/^Copovidona/, { lod: { max: 5.0, f: 'PhEur 6.0' } }],
    [/^Croscarmelosa sódica/, { lod: { max: 10.0, f: 'PhEur 6.5' } }],
    [/^Glicolato sódico de almidón/, { lod: { max: 10.0, f: 'PhEur 6.0 (tipos A y B)' } }],
    [/^Crospovidona/, { lod: { max: 5.0, f: 'PhEur 6.3' } }],
    [/^Sílice coloidal anhidra hidrófila/, { lod: { max: 2.5, f: 'USP32–NF27 (la PhEur solo fija la pérdida por calcinación)' } }],
    [/^Estearato de magnesio/, { lod: { max: 6.0, f: 'PhEur 6.5' } }],
    [/^Estearil fumarato sódico/, { kf: { max: 5.0, f: 'PhEur 6.0' } }],
    [/^Dibehenato de glicer/, { kf: { max: 1.0, f: 'PhEur 6.0' } }],
    [/^Poloxámero/, { kf: { max: 1.0, f: 'PhEur 6.0' } }],
    [/^Maltodextrina/, { lod: { max: 6.0, f: 'PhEur 6.5' } }],
    [/^Fosfato dicálcico anhidro/, { lod: { max: 1.0, f: 'JP XV (la PhEur solo fija la pérdida por calcinación)' } }],
    [/^Fosfato dicálcico dihidrato/, { lod: { min: 19.5, max: 22.0, f: 'JP XV (la PhEur solo fija la pérdida por calcinación)' } }],
    [/^Sulfato cálcico dihidrato/, { lod: { min: 19.0, max: 23.0, f: 'USP32–NF27' } }]
  ];
  const limitesAgua = m => { const e = m && (m.excipiente || ''); const r = LIMITES_AGUA.find(([re]) => re.test(e)); return r ? r[1] : null; };

  return { REF, MATERIALES, CRITERIOS, limitesAgua, UNIDADES: DE.unidades, NOMBRES: DE.nombres, ORIGEN: DE.origen, REVISION: DE.revision };
}));
