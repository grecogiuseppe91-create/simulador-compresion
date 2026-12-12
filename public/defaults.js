/* Valores iniciales y bibliotecas. Los parámetros de material son valores
   orientativos del orden de magnitud descrito en la literatura: deben
   sustituirse por datos experimentales propios de cada lote. */
(function (root) {
  'use strict';
  /* Fuentes de los valores de MCC PH102 y lactosa atomizada revisados con datos publicados:
     - DA, fracción sólida en la ordenada de la recta de Heckel en matriz: Schönfeld et al. (2022), tabla 3, Avicel PH101 0,420–0,436 y
       FlowLac 100 0,582–0,621 (simulador de compactación, 320 mm/s). Los componentes sin DA usan la densidad compactada de la mezcla.
     - PyS/PyF de MCC: escalados (×0,85, SRS conservado) para que el motor dé Py ≈ 67 MPa en las condiciones de Schönfeld et al. (2022),
       que miden 65,0 y 69,3 MPa en matriz. El SRS de 29 % sigue siendo un valor orientativo.
     - nu y cNu de MCC: ajuste propio de ν = ν0·(1 − cNu·ε) a los coeficientes de Poisson de Mitra et al. (2016), MCC PH200 virgen:
       0,09, 0,12 y 0,17 con fracción sólida 0,69, 0,79 y 0,89. Válido en ese intervalo.
     - E0 de MCC (9 GPa) coincide con el módulo de 8,9 GPa que Schönfeld et al. (2022) obtienen de la recuperación elástica en matriz,
       que es el uso que le da el motor; los módulos medidos fuera de la matriz son mayores (Mitra et al., 2016) y dependen del método.
     role: 'dil' diluyente o aglutinante seco, 'fun' excipiente funcional (disgregante, polímero de liberación), 'api' principio activo, 'lub' lubricante.
     fix: fracción fija en las propuestas de formulación (principio activo y excipientes funcionales). */
  const LIB = {
    'MCC PH102':                 { rho: 1.56, PyS: 51,  PyF: 72,  s0: 22,  b: 7.5, E0: 9,  nu: 0.21, cNu: 1.87, Tm: 260, lub: false, role: 'dil', fix: false, DA: 0.43 },
    'Lactosa monohidrato SD':    { rho: 1.54, PyS: 150, PyF: 180, s0: 12,  b: 12,  E0: 24, nu: 0.25, Tm: 202, lub: false, role: 'dil', fix: false, DA: 0.60 },
    'Fosfato dicálcico dihidrato': { rho: 2.31, PyS: 350, PyF: 355, s0: 8, b: 9,   E0: 45, nu: 0.25, Tm: 999, lub: false, role: 'dil', fix: false },
    'Manitol SD':                { rho: 1.49, PyS: 110, PyF: 130, s0: 9,   b: 10,  E0: 20, nu: 0.26, Tm: 166, lub: false, role: 'dil', fix: false },
    'Almidón pregelatinizado':   { rho: 1.50, PyS: 55,  PyF: 100, s0: 5,   b: 8,   E0: 5,  nu: 0.32, Tm: 250, lub: false, role: 'dil', fix: false },
    'HPMC K100M':                { rho: 1.30, PyS: 60,  PyF: 85,  s0: 8,   b: 6,   E0: 4,  nu: 0.33, Tm: 190, lub: false, role: 'fun', fix: true },
    'Croscarmelosa sódica':      { rho: 1.54, PyS: 80,  PyF: 105, s0: 8,   b: 7,   E0: 5,  nu: 0.30, Tm: 250, lub: false, role: 'fun', fix: true },
    'API frágil (tipo paracetamol)': { rho: 1.29, PyS: 95, PyF: 100, s0: 3, b: 10, E0: 10, nu: 0.30, Tm: 169, lub: false, role: 'api', fix: true },
    'API bajo punto de fusión (tipo ibuprofeno)': { rho: 1.11, PyS: 25, PyF: 32, s0: 3, b: 8, E0: 5, nu: 0.35, Tm: 76, lub: false, role: 'api', fix: true },
    'Estearato de magnesio':     { rho: 1.09, PyS: 20,  PyF: 30,  s0: 0.5, b: 5,   E0: 1,  nu: 0.40, Tm: 120, lub: true, role: 'lub', fix: false }
  };
  const comp = (name, w) => Object.assign({ name, w }, LIB[name]);
  /* Cotas de la cabeza del punzón. `std` enumera las que proceden de una fuente
     verificada y se muestran sin edición; el resto debe confirmarse en el plano.
     - EU B / EU D: ISO 18084:2011, tabla 1 (D3 diámetro exterior de la cabeza, D4 plano de la cabeza).
     - TSM B (cabeza abovedada): plano 0,375 in y radio de cúpula 0,625 in (Natoli Engineering,
       «Extended head flats increase dwell time», figura 3); diámetro exterior 1,000 in.
     - TSM D: diámetro exterior 1,250 in; plano de la cabeza no verificado.
     - Radio de cúpula de EU B, EU D y TSM D: no verificado (ISO 18084, anexo A, no consultado);
       valor de partida igual al de la cabeza abovedada TSM B. */
  const TOOLS = {
    'EU B (EU19)': { headD: 25.27, flatD: 9.6, headR: 15.875, std: ['headD', 'flatD'] },
    'EU D (EU1")': { headD: 31.6, flatD: 16, headR: 15.875, std: ['headD', 'flatD'] },
    'TSM B':       { headD: 25.4, flatD: 9.525, headR: 15.875, std: ['headD', 'flatD', 'headR'] },
    'TSM D':       { headD: 31.75, flatD: 16, headR: 15.875, std: ['headD'] },
    'Personalizado': null
  };
  const toolDims = k => { const t = TOOLS[k]; return t ? { headD: t.headD, flatD: t.flatD, headR: t.headR } : {}; };
  const layer = (o) => Object.assign({
    fillDepth: 8, tampF: 1.5, rhoB: 0.45, rhoTap: 0.56, rhoTrue: null, ov: {}, xp: [],
    d10: 35, d50: 110, d90: 240, flowGlass: 4, flow25: 62, flow15: 16, flow10: 4.5, moist: 3,
    comps: [comp('API frágil (tipo paracetamol)', 30), comp('MCC PH102', 40), comp('Lactosa monohidrato SD', 26), comp('Croscarmelosa sódica', 3), comp('Estearato de magnesio', 1)]
  }, o);
  const DEFAULTS = () => ({
    v: 4, mode: 'mono',
    // cada compresión se define por su fuerza ('force') o por la profundidad del punzón inferior ('pos')
    ctl: { pre: 'force', main: 'force' },
    m: {
      R: 175, N: 32, rpm: 60, DrMainU: 250, DrMainL: 250, DrPreU: 100, DrPreL: 100,
      // desfase (longitud de arco) entre los planos de los ejes del rodillo superior y del inferior de cada estación; 0 = mismo plano vertical
      offPre: 0, offMain: 0,
      Hup: 30, fillCam: 10, feederLen: 120, ejCamLen: 60, arcPreMain: 150, ff: null, mu: null,
      // disposición de levas y rodillos sobre el plato (longitudes de arco a centros de matriz) y ley de movimiento de las levas
      arcFillCam: 40, arcDose: 30, arcFeedRoll: 80, arcRollNext: 60, arcUpDown: 60, arcUpUp: 60, camLaw: 'cyc',
      preF: 2, prePenU: 4, preDepthL: 7.5, mainF: 15, mainPenU: 2.5, mainDepthL: 4.5
    },
    t: Object.assign({ type: 'EU B (EU19)', shape: 'round', Dmaj: 17, Dmin: 10, cup: 1, rc: 2, rEnd: 5, rSide: 40 }, toolDims('EU B (EU19)')),
    layers: [
      layer({}),
      layer({ fillDepth: 4, rhoB: 0.52, rhoTap: 0.63, d10: 45, d50: 130, d90: 280, flow25: 75, flow15: 20, flow10: 6,
        comps: [comp('MCC PH102', 35), comp('Lactosa monohidrato SD', 60), comp('Croscarmelosa sódica', 4), comp('Estearato de magnesio', 1)] }),
      layer({ fillDepth: 3, rhoB: 0.40, rhoTap: 0.52, d10: 30, d50: 95, d90: 210, flow25: 50, flow15: 12, flow10: 3,
        comps: [comp('HPMC K100M', 40), comp('MCC PH102', 39), comp('API frágil (tipo paracetamol)', 20), comp('Estearato de magnesio', 1)] })
    ],
    c: { D: 6, h: 2.2, mass: 80, rhoTrue: 1.45, E: 6, nu: 0.28, st: 2, Pc0: 120, offset: 0.3, fill2: 6.5, lambda: null },
    // parámetros internos del modelo: null = valor automático (SimEngine.AUTO)
    a: { Pr: null, bE: null, cNu: null, phiK: null, tauR: null, kv: null, tauRec: null },
    // datos experimentales del comprimido (IPCs): null = sin dato
    x: { mass: null, thick: null, Fb: null, fri: null, dis: null, Fej: null },
    // comprimidora de destino del escalado o la transferencia (valores de ejemplo, no de una máquina concreta)
    sc: Object.assign({ R: 205, N: 45, rpm: 50, DrPreU: 110, DrPreL: 110, DrMainU: 250, DrMainL: 250, type: 'EU B (EU19)',
      offPre: 0, offMain: 0, feederLen: 180, ejCamLen: 70, arcPreMain: 180, fillCam: 10, ff: null, vMode: 'dwell', fMode: 'auto', tolSt: 5 }, toolDims('EU B (EU19)')),
    ui: { layer: 0, theme: null, ch: ['ft', 'tab'], risk: null, comp: null }
  });
  root.SimData = { LIB, TOOLS, DEFAULTS, comp, toolDims };
})(typeof window !== 'undefined' ? window : globalThis);
