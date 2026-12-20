/* CMA añadidos desde literatura abierta leída en texto completo (2026-12-20). Solo rellenan valores que la base de datos no tiene:
   nunca sustituyen un valor existente. nivel 'material': propiedad del material (densidad verdadera) medida en un grado concreto
   y aplicada a los grados del mismo material y forma sólida; nivel 'grado': medido en ese grado. Cada valor lleva referencia y detalle. */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.CmaLiteratura = f(); }(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
 "fecha": "2026-12-20",
 "valores": [
  {
   "ids": [
    "microcel-mc-102-roquette",
    "microcel-mc-200-roquette",
    "pharmacel-101-dfe-pharma",
    "pharmacel-102-dfe-pharma",
    "vivapur-102-jrs-pharma",
    "microcel-mc-101-roquette",
    "avicel-ph-101-fmc",
    "ceolus-kg-1000-asahi-kasei",
    "ceolus-kg-802-asahi-kasei",
    "ceolus-ph-101-asahi-kasei",
    "ceolus-ph-102-asahi-kasei",
    "ceolus-ph-200-asahi-kasei",
    "ceolus-ph-301-asahi-kasei",
    "ceolus-ph-302-asahi-kasei",
    "ceolus-ph-f20jp-asahi-kasei",
    "ceolus-uf-702-asahi-kasei",
    "ceolus-uf-711-asahi-kasei",
    "avicel-ph-102-iff-antes-fmc-dupont",
    "avicel-ph-105-iff-antes-fmc-dupont",
    "avicel-ph-112-iff-antes-fmc-dupont",
    "avicel-ph-200-lm-iff-antes-fmc-dupont",
    "avicel-ph-301-iff-antes-fmc-dupont",
    "avicel-ph-302-iff-antes-fmc-dupont",
    "emcocel-xlm90-jrs-pharma",
    "vivapur-103-jrs-pharma",
    "emcocel-50m-jrs-pharma",
    "emcocel-90m-jrs-pharma",
    "emcocel-hd90-jrs-pharma",
    "emcocel-lp200-jrs-pharma",
    "vivapur-101-jrs-pharma",
    "vivapur-102-scg-jrs-pharma",
    "vivapur-105-jrs-pharma",
    "vivapur-112-jrs-pharma",
    "vivapur-12-jrs-pharma",
    "vivapur-14-jrs-pharma",
    "vivapur-200-jrs-pharma",
    "vivapur-200-xlm-jrs-pharma",
    "vivapur-301-jrs-pharma",
    "vivapur-302-jrs-pharma",
    "microcel-200-sd-roquette",
    "microcel-mc-112-roquette",
    "microcel-mc-12-roquette",
    "microcel-mc-302-roquette"
   ],
   "clave": "rhoT",
   "v": 1.558,
   "ref": "schonfeld2022",
   "det": "Picnometría de helio, Avicel PH-101 (tabla 1). Densidad verdadera del material, aplicada a los grados de celulosa microcristalina sin valor propio.",
   "nivel": "material"
  },
  {
   "ids": [
    "pharmatose-200m-dfe-pharma",
    "pharmatose-150m-dfe-pharma",
    "supertab-11sd-dfe-pharma",
    "supertab-30gr-dfe-pharma",
    "pharmatose-350m-dfe-pharma",
    "pharmatose-450m-dfe-pharma",
    "pharmatose-80m-dfe-pharma",
    "supertab-14sd-dfe-pharma",
    "tablettose-80-meggle",
    "flowlac-100-meggle",
    "capsulac-60-meggle",
    "granulac-140-meggle",
    "granulac-200-meggle",
    "granulac-230-meggle",
    "granulac-70-meggle",
    "prismalac-40-meggle",
    "sachelac-80-meggle",
    "sorbolac-400-meggle",
    "spherolac-100-meggle",
    "flowlac-90-meggle",
    "granulac-80-meggle",
    "tablettose-100-meggle",
    "tablettose-70-meggle"
   ],
   "clave": "rhoT",
   "v": 1.546,
   "ref": "schonfeld2022",
   "det": "Picnometría de helio, FlowLac 100 (tabla 1). Densidad verdadera de la lactosa monohidrato, aplicada a sus grados sin valor propio.",
   "nivel": "material"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma",
    "supertab-22an-dfe-pharma",
    "lactopress-anhydrous-dfe-pharma",
    "supertab-24an-dfe-pharma",
    "lactose-anhydrous-nf-dt-sheffield-bio-science"
   ],
   "clave": "rhoT",
   "v": 1.552,
   "ref": "wunsch2019",
   "det": "Picnometría de helio, Lactose Anhydrous NF DT. Densidad verdadera de la lactosa anhidra, aplicada a sus grados sin valor propio; la proporción α/β puede variar entre grados.",
   "nivel": "material"
  },
  {
   "ids": [
    "pearlitol-200-sd-roquette",
    "pearlitol-100-sd-roquette",
    "pearlitol-160c-roquette",
    "pearlitol-200-gt-roquette",
    "pearlitol-150-sd-roquette",
    "parteck-m200-merck-kgaa",
    "mannogem-xl-opal-sd-spi-pharma"
   ],
   "clave": "rhoT",
   "v": 1.466,
   "ref": "schonfeld2022",
   "det": "Picnometría de helio, Pearlitol 100 SD (manitol atomizado, tabla 1). Aplicada a los grados de manitol β sin valor propio; no al manitol δ.",
   "nivel": "material"
  },
  {
   "ids": [
    "neosorb-p-100-c-roquette",
    "neosorb-p-200-sd-roquette",
    "neosorb-p-300-sd-roquette",
    "neosorb-p-650-dc-roquette",
    "neosorb-p-100-t-roquette",
    "neosorb-p-30-60-roquette",
    "neosorb-p-60-roquette",
    "neosorb-p-60w-roquette",
    "neosorb-xtab-290-roquette"
   ],
   "clave": "rhoT",
   "v": 1.48,
   "ref": "hancock2003",
   "det": "Picnometría de helio, 1 g, media de 3 (tabla I, sorbitol; grado no indicado). Aplicada a los grados de sorbitol sin valor propio.",
   "nivel": "material"
  },
  {
   "ids": [
    "polyplasdone-ultra-ashland",
    "polyplasdone-xl-ashland",
    "polyplasdone-xl-10-ashland",
    "kollidon-cl-basf",
    "kollidon-cl-f-basf",
    "polyplasdone-inf-10-ashland",
    "polyplasdone-ultra-10-ashland",
    "vivapharm-pvpp-xl-jrs-pharma",
    "vivapharm-pvpp-xl-10-jrs-pharma",
    "kollidon-cl-m-basf",
    "kollidon-cl-sf-basf"
   ],
   "clave": "rhoT",
   "v": 1.21,
   "ref": "hancock2003",
   "det": "Picnometría de helio, 1 g, media de 3 (tabla I, crospovidona; grado no indicado). Aplicada a los grados de crospovidona sin valor propio.",
   "nivel": "material"
  },
  {
   "ids": [
    "kollidon-va-64-basf",
    "kollidon-va-64-fine-basf",
    "plasdone-s-630-ashland",
    "plasdone-s-630-ultra-ashland"
   ],
   "clave": "rhoT",
   "v": 1.207,
   "ref": "schonfeld2022",
   "det": "Picnometría de helio, Kollidon VA 64 (tabla 1). Aplicada a los grados de copovidona sin valor propio.",
   "nivel": "material"
  },
  {
   "ids": [
    "lycatab-ct-roquette"
   ],
   "clave": "rhoT",
   "v": 1.49,
   "ref": "schonfeld2022",
   "det": "Picnometría de helio, Starch 1500 (almidón de maíz parcialmente pregelatinizado, tabla 1). Densidad del material.",
   "nivel": "material"
  },
  {
   "ids": [
    "compritol-888-ato-gattefosse"
   ],
   "clave": "rhoT",
   "v": 1.0,
   "ref": "hancock2003",
   "det": "Picnometría de helio (tabla I, behenato de glicerilo; grado no indicado).",
   "nivel": "material"
  },
  {
   "ids": [
    "ligamed-sa-1-v-peter-greven"
   ],
   "clave": "rhoT",
   "v": 0.99,
   "ref": "hancock2003",
   "det": "Picnometría de helio (tabla I, ácido esteárico; grado no indicado).",
   "nivel": "material"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "rhoB",
   "v": 0.72,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.902,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34, 2500 golpes.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "ci",
   "v": 20.2,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "hr",
   "v": 1.252,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "reposo",
   "v": 20.4,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.36, embudo SeDeM.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "tFlujo",
   "v": 1.46,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.16, s/100 g.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "lod",
   "v": 4.86,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.2.32, 105 °C hasta peso constante.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "higro",
   "v": 0.3,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método aumento de peso a 76 % HR y 22 °C, 24 h.",
   "nivel": "grado"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "finos50",
   "v": 4.2,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 9003) invirtiendo la conversión de la tabla 2; método tamiz de 50 µm, Ph. Eur. 2.9.12.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "rhoB",
   "v": 0.351,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "rhoTap",
   "v": 0.439,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34, 2500 golpes.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "ci",
   "v": 20.05,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "hr",
   "v": 1.25,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "reposo",
   "v": 17.6,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.36, embudo SeDeM.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "tFlujo",
   "v": 4.0,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.9.16, s/100 g.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "lod",
   "v": 1.82,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método Ph. Eur. 2.2.32, 105 °C hasta peso constante.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "higro",
   "v": 15.54,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método aumento de peso a 76 % HR y 22 °C, 24 h.",
   "nivel": "grado"
  },
  {
   "ids": [
    "kollidon-va-64-basf"
   ],
   "clave": "finos50",
   "v": 11.9,
   "ref": "nofrerias2018",
   "det": "Calculado del radio SeDeM publicado (tabla 3, lote 51799616150) invirtiendo la conversión de la tabla 2; método tamiz de 50 µm, Ph. Eur. 2.9.12.",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludiflash-basf"
   ],
   "clave": "rhoB",
   "v": 0.54,
   "ref": "woyna2023",
   "det": "Woyna-Orlewicz et al. (2023), tabla IV, media ± DE; lote no declarado. Método ph. eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludiflash-basf"
   ],
   "clave": "rhoTap",
   "v": 0.65,
   "ref": "woyna2023",
   "det": "Woyna-Orlewicz et al. (2023), tabla IV, media ± DE; lote no declarado. Método ph. eur. 2.9.34.",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludiflash-basf"
   ],
   "clave": "ci",
   "v": 17,
   "ref": "woyna2023",
   "det": "Woyna-Orlewicz et al. (2023), tabla IV, media ± DE; lote no declarado. Índice de carr, ph. eur. 2.9.36.",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludiflash-basf"
   ],
   "clave": "rhoT",
   "v": 1.439,
   "ref": "woyna2023",
   "det": "Woyna-Orlewicz et al. (2023), tabla IV, media ± DE; lote no declarado. Picnometría de gas.",
   "nivel": "grado"
  }
 ]
};
}));
