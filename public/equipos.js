/* Bases de datos de equipo del simulador de compresión: comprimidoras rotativas, tipos de punzón y copas normalizadas.
   Regla: cada valor procede de la tabla aportada por el usuario o de una publicación citada en `fuente`; lo que no consta
   queda en null y la interfaz lo muestra vacío. Los valores se corrigen en «Bases de datos», no en los pasos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Equipos = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const F_US = 'Tabla de comprimidoras del usuario (2026-12-20)';
  const F_MR = 'Muñoz-Ruiz et al. (1992)';
  const F_SCH = 'Schomberg, Kwade y Finke (2020)';
  /* m(fabricante, modelo, estaciones, salidas, tooling, diámetro del plato, rodillo de compresión principal, rpm mín, rpm máx,
       boca del repartidor, inclinación de la leva de eyección).
     Rodillo: la columna «ratio del rodillo de compresión» de la tabla coincide con el DIÁMETRO del rodillo en las dos máquinas
     que publican Muñoz-Ruiz et al. (1992): Manesty Betapress (r1 = 88,9 mm) y Korsch PH106 (ru = 60 mm). Se carga como diámetro. */
  const m = (fab, mod, n, sal, tool, pcd, rod, rpmMin, rpmMax, boca, eyec, extra) => Object.assign({
    id: (fab + '_' + mod).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''), fab, mod, n, sal, tool, pcd,
    rodSup: rod, rodInf: rod, rodPreSup: null, rodPreInf: null, desfase: null, desfasePre: null, distPreMain: null,
    rpmMin, rpmMax, boca: boca == null ? null : boca, eyec: eyec == null ? null : eyec, levas: null, sobreMin: null, sobreMax: null, fuente: F_US
  }, extra || {});
  const COMPRIMIDORAS = [
    m('B&D', 'PZ3', 29, 1, 'eu_d1', 410, 150, 5, 60, 200),
    m('Fette', 'P1000', 33, 1, 'eu_b19', 315, 125, 20, 75),
    m('Fette', '2090', 43, 2, 'B', 420, 125, 15, 100, 200),
    m('Fette', 'PT 3090 IC', 55, 2, 'eu_d1', 680, 125, 30, 160, 218, 7.0),
    m('Fette', '3200i', 55, 2, 'eu_d1', 680, 125, 15, 120, 218, 7.0),
    m('Kikusui', 'Libra 836', 36, 1, 'eu_b19', 410, 200, 10, 100, 229, 4.1),
    m('Kikusui', 'Libra 849', 49, 1, 'B', 410, 200, 10, 100),
    m('Kikusui', 'Virgo 519', 19, 1, 'B', 220, 180, 22, 70, 200),
    m('Kilian', 'T100', 18, 1, 'B', 205, 170, 5, 120, 178),
    m('Kilian', 'RX45', 45, 2, 'eutsm_d', 620, 150, 10, 50, 260, 7.0),
    m('Kilian', 'XT26', 26, 1, 'eutsm_d', 360, 150, 13, 68, 200, 7.0),
    m('Korsch', 'PH106', 6, 1, 'B', 100, 120, 15, 90, null, null, { fuente: F_US + '; Dmt y rodillo superior coinciden con ' + F_MR }),
    m('Korsch', '106', 6, 1, 'B', 360, 150, 10, 90, 200, 7.0),
    m('Korsch', 'PH336', 36, 1, 'B', 410, 150, 5, 100),
    m('Korsch', 'PH853', 53, 1, 'B', 740, 190, 47, 314),
    m('Korsch', 'XL100 tipo B', 10, 1, 'B', 118, 150, 20, 120, 127, null, { levas: [10, 14, 16], sobreMin: 0.5, sobreMax: 5.5, fuente: F_US + '; levas de llenado y sobrellenado: ' + F_SCH }),
    m('Korsch', 'XL100 tipo D', 10, 1, 'eu_d1', 118, 150, 20, 120, 127, null, { levas: [10, 14, 16], sobreMin: 0.5, sobreMax: 5.5, fuente: F_US + '; levas de llenado y sobrellenado: ' + F_SCH }),
    m('Manesty', 'B3B', 16, 1, 'B', 228.6, 203.2, 0, 44),
    m('Manesty', 'Beta', 16, 1, 'B', 228.6, 177.8, 38, 104, 216, 7.1, { fuente: F_US + '; Dmt y rodillo coinciden con ' + F_MR }),
    m('Manesty', 'Express', 25, 1, 'B', 292.1, 254, 40, 100),
    m('Manesty', 'Novapress 37', 37, 1, 'B', 533.4, 305, 20, 100),
    m('Manesty', 'Novapress 55', 55, 1, 'B', 533.4, 305, 20, 100),
    m('Manesty', 'Rotapress Mark IV', 55, 1, 'B', 660.4, 317.5, 47, 133),
    m('Manesty', 'Unipress', 34, 1, 'B', 300, 280, 48, 121, 216, 5.2),
    m('PTK', 'PR1000 tipo B', 8, 1, 'B', 225, 90, 15, 100, 200, 12.0),
    m('PTK', 'PR1000 tipo D', 8, 1, 'eu_d1', 225, 90, 15, 100, 200, 12.0),
    m('Riva', 'Piccola', 10, 1, 'B', 150, 120, 3, 100, 150, 12.0),
    m('Sejong', 'Vantix 13', 8, 1, 'eu_d1', 300, 150, 10, 35, 200),
    m('Stokes', '512 B2', 16, 1, 'B', 228.6, 203.2, 22, 66)
  ];
  /* Campos de una comprimidora en «Bases de datos»: [clave, etiqueta, unidad, viñeta]. */
  const DESF = 'Distancia sobre el círculo de paso entre el eje\ndel rodillo superior y el del inferior.\nPositiva si el inferior va después.';
  const CAMPOS_M = [
    ['fab', 'Fabricante', '', null, 'Identificación'], ['mod', 'Modelo', '', null, 'Identificación'], ['fuente', 'Fuente', '', null, 'Identificación'],
    ['n', 'Estaciones', '', null, 'Torreta'], ['sal', 'Salidas', '', 'Comprimidos por estación y vuelta.', 'Torreta'],
    ['tool', 'Tooling', '', 'Tipo de punzón que admite.', 'Torreta'],
    ['pcd', 'Diámetro del plato', 'mm', 'Diámetro entre centros de punzones opuestos.', 'Torreta'],
    ['rpmMin', 'Velocidad mínima', 'rpm', null, 'Torreta'], ['rpmMax', 'Velocidad máxima', 'rpm', null, 'Torreta'],
    ['boca', 'Boca del repartidor', 'mm', 'Longitud de la abertura de llenado\nsobre el círculo de paso.', 'Llenado'],
    ['levas', 'Levas de llenado', 'mm', 'Profundidades disponibles,\nseparadas por punto y coma.', 'Llenado'],
    ['sobreMin', 'Altura de sobrellenado mínima', 'mm', null, 'Llenado'], ['sobreMax', 'Altura de sobrellenado máxima', 'mm', null, 'Llenado'],
    ['rodPreSup', 'Diámetro del rodillo superior', 'mm', null, 'Precompresión'], ['rodPreInf', 'Diámetro del rodillo inferior', 'mm', null, 'Precompresión'],
    ['desfasePre', 'Desfase entre rodillos', 'mm', DESF, 'Precompresión'],
    ['rodSup', 'Diámetro del rodillo superior', 'mm', null, 'Compresión principal'], ['rodInf', 'Diámetro del rodillo inferior', 'mm', null, 'Compresión principal'],
    ['desfase', 'Desfase entre rodillos', 'mm', DESF, 'Compresión principal'],
    ['distPreMain', 'Distancia entre centros de rodillos', 'mm', 'Distancia entre los centros del rodillo\nde precompresión y del rodillo principal\ndel mismo lado.', 'Compresión principal'],
    ['eyec', 'Ángulo de inclinación de la leva de eyección', '°', 'Ángulo de la rampa de la leva de eyección\nrespecto a la mesa de matrices.', 'Eyección']
  ];
  const TEXTO_M = new Set(['fab', 'mod', 'tool', 'fuente', 'levas']);

  /* Tipos de punzón. Cabeza: tabla de tooling del usuario (2026-12-20). Cuerpo y matriz: Natoli (2008): tipo B, cuerpo de
     0,750 in (19 mm) y matriz de 30,16 mm o BB de 24 mm; tipo D, cuerpo de 1 in (25,4 mm) y matriz de 38,10 mm. */
  const F_PU = 'Tabla de tooling del usuario (2026-12-20); cuerpo y matriz: Natoli (2008)';
  const PUNZONES = [
    { id: 'eu_b19', nombre: 'EU B, EU19', clase: 'B', plano: 9.60, r2: 16.00, union: 16.00, recorrido: 8.15, cuerpo: 19.00, matriz: 30.16, fuente: F_PU },
    { id: 'eu_d1', nombre: 'EU D, EU1', clase: 'D', plano: 16.00, r2: 16.00, union: 16.00, recorrido: 8.15, cuerpo: 25.40, matriz: 38.10, fuente: F_PU },
    { id: 'tsm_b_domed', nombre: 'TSM B, cabeza abovedada', clase: 'B', plano: 9.60, r2: 15.88, union: 15.88, recorrido: 10.16, cuerpo: 19.05, matriz: 30.16, fuente: F_PU },
    { id: 'tsm_d_domed', nombre: 'TSM D, cabeza abovedada', clase: 'D', plano: 15.88, r2: 15.88, union: 15.88, recorrido: 9.91, cuerpo: 25.40, matriz: 38.10, fuente: F_PU },
    { id: 'eutsm_d', nombre: 'EU/TSM D', clase: 'D', plano: 9.32, r2: 7.94, union: 7.94, recorrido: 10.31, cuerpo: 25.40, matriz: 38.10, fuente: F_PU }
  ];
  const CAMPOS_P = [
    ['nombre', 'Tipo de punzón', '', null, 'Identificación'], ['clase', 'Clase', '', 'B o D.', 'Identificación'], ['fuente', 'Fuente', '', null, 'Identificación'],
    ['plano', 'Diámetro del plano de la cabeza', 'mm', 'Parte plana de la cabeza que contacta con el rodillo.\nFija el tiempo de permanencia.', 'Cabeza'],
    ['r2', 'Radio de la parte abovedada', 'mm', 'Radio de curvatura de la cabeza\nentre el plano y su parte más ancha.', 'Cabeza'],
    ['union', 'Unión entre el plano y la parte más ancha', 'mm', null, 'Cabeza'],
    ['recorrido', 'Recorrido en contacto con el rodillo', 'mm', 'Recorrido vertical del punzón\nmientras la cabeza toca el rodillo.', 'Cabeza'],
    ['cuerpo', 'Diámetro del cuerpo', 'mm', null, 'Cuerpo y matriz'], ['matriz', 'Diámetro exterior de la matriz', 'mm', null, 'Cuerpo y matriz']
  ];
  const TEXTO_P = new Set(['nombre', 'clase', 'fuente']);

  /* Profundidad de copa normalizada TSM para punzones redondos de un radio, en mm (Natoli, 2008, tabla 3).
     Columnas: diámetro; poco profunda; estándar; profunda; extraprofunda; bola modificada. */
  const TSM_COPA = {
    tipos: ['Poco profunda', 'Estándar', 'Profunda', 'Extraprofunda', 'Bola modificada'],
    filas: [[3.175, .127, .432, .610, .762, 1.016], [3.970, .178, .533, .762, .914, 1.245], [4.763, .203, .737, .914, 1.067, 1.499], [5.555, .229, .635, 1.067, 1.219, 1.753],
      [6.350, .254, .787, 1.143, 1.270, 2.007], [7.142, .305, .838, 1.168, 1.372, 2.261], [7.938, .330, .864, 1.194, 1.524, 2.515], [8.730, .356, .899, 1.245, 1.676, 2.769],
      [9.525, .406, .914, 1.270, 1.829, 3.023], [10.318, .432, .965, 1.321, 1.981, 3.251], [11.113, .457, 1.016, 1.372, 2.134, 3.378], [11.905, .508, 1.041, 1.422, 2.286, 3.759],
      [12.700, .533, 1.092, 1.499, 2.413, 4.013], [13.493, .559, 1.143, 1.549, 2.565, 4.267], [14.288, .610, 1.168, 1.600, 2.718, 4.521], [15.080, .635, 1.219, 1.676, 2.870, 4.775],
      [15.875, .660, 1.270, 1.727, 3.023, 5.029], [17.463, .737, 1.372, 1.854, 3.327, 5.512], [19.050, .787, 1.473, 1.981, 3.632, 6.020], [20.638, .864, 1.549, 2.108, 3.937, 6.528],
      [22.225, .940, 1.651, 2.260, 4.242, 7.036], [23.813, .991, 1.753, 2.388, 4.547, 7.518], [25.400, 1.067, 1.854, 2.515, 4.851, 8.026]]
  };
  const filaTSM = D => TSM_COPA.filas.find(f => Math.abs(f[0] - D) <= 0.01) || null;

  /* Aplica las modificaciones guardadas por el usuario en «Bases de datos»: {mod: {id: {campo: valor}}, propias: [registro]}. */
  const combinar = (base, bd) => {
    const mod = (bd && bd.mod) || {}, propias = (bd && bd.propias) || [];
    return base.map(x => (mod[x.id] ? Object.assign({}, x, mod[x.id], { modificada: true }) : x)).concat(propias.map(x => Object.assign({}, x, { propia: true })));
  };
  return { COMPRIMIDORAS, CAMPOS_M, TEXTO_M, PUNZONES, CAMPOS_P, TEXTO_P, TSM_COPA, filaTSM, combinar };
}));
