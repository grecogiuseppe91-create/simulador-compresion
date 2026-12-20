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
  },
  {
   "ids": [
    "emcompress-anhydrous-jrs-pharma",
    "di-cafos-a150-chemische-fabrik-budenheim",
    "di-cafos-a60-chemische-fabrik-budenheim"
   ],
   "clave": "rhoT",
   "v": 2.89,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Calcium Phosphate, Dibasic Anhydrous, sección 10 «Density» 2,89 g/cm³.",
   "nivel": "material"
  },
  {
   "ids": [
    "emcompress-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 2.389,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Calcium Phosphate, Dibasic Dihydrate, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "compactrol-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 2.308,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Calcium Sulfate, sección 10 «Density (true)» del dihidrato.",
   "nivel": "material"
  },
  {
   "ids": [
    "ac-di-sol-fmc"
   ],
   "clave": "rhoT",
   "v": 1.543,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Croscarmellose Sodium, sección 10 «Density (true) 1,543 g/cm³ for Ac-Di-Sol».",
   "nivel": "grado"
  },
  {
   "ids": [
    "l-hpc-lh-11-shin-etsu",
    "l-hpc-lh-21-shin-etsu",
    "l-hpc-lh-22-shin-etsu",
    "l-hpc-lh-31-shin-etsu",
    "l-hpc-lh-32-shin-etsu",
    "l-hpc-lh-b1-shin-etsu",
    "l-hpc-nbd-020-shin-etsu",
    "l-hpc-nbd-021-shin-etsu",
    "l-hpc-nbd-022-shin-etsu"
   ],
   "clave": "rhoT",
   "v": 1.3,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Hydroxypropyl Cellulose, Low-substituted, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "benecel-a15-lv-ph-prm-ashland",
    "benecel-a15c-pharm-ashland",
    "benecel-a4c-pharm-ashland",
    "benecel-a4m-pharm-ashland",
    "metolose-sm-100-shin-etsu",
    "metolose-sm-15-shin-etsu",
    "metolose-sm-25-shin-etsu",
    "metolose-sm-4-shin-etsu",
    "metolose-sm-1500-shin-etsu",
    "metolose-sm-400-shin-etsu",
    "metolose-sm-4000-shin-etsu"
   ],
   "clave": "rhoT",
   "v": 1.341,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Methylcellulose, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "metolose-60sh-50-shin-etsu",
    "metolose-65sh-50-shin-etsu",
    "pharmacoat-603-shin-etsu",
    "pharmacoat-606-shin-etsu",
    "pharmacoat-615-shin-etsu",
    "pharmacoat-645-shin-etsu",
    "hpmc-k100m-anhui-shanhe-anhui-shanhe",
    "hpmc-k100m-cr-dow-dow-chemical",
    "hpmc-k15m-anhui-shanhe-anhui-shanhe",
    "hpmc-k15m-dow-dow-chemical",
    "hpmc-k15m-cr-dow-dow-chemical",
    "hpmc-k4m-anhui-shanhe-anhui-shanhe",
    "hpmc-k4m-dow-dow-chemical",
    "hpmc-k4m-cr-dow-dow-chemical",
    "methocel-k100m-premium-dc2-iff-antes-dow-dupont",
    "benecel-e10m-pharm-ashland",
    "benecel-e4m-pharm-ashland",
    "benecel-k100m-ph-dc1-ashland",
    "benecel-k100m-pharm-ashland",
    "benecel-k15m-ph-dc1-ashland",
    "benecel-k200m-pharm-ashland",
    "benecel-k35m-pharm-ashland",
    "benecel-k4m-ph-dc1-ashland",
    "benecel-k4m-pharm-ashland",
    "methocel-k100-premium-lv-cr-iff-antes-dow-dupont",
    "methocel-k100m-premium-cr-iff-antes-dow-dupont",
    "methocel-k15m-premium-cr-iff-antes-dow-dupont",
    "benecel-k100lv-ph-prm-ashland",
    "benecel-k1500-ph-prm-ashland",
    "benecel-k15m-pharm-ashland",
    "benecel-k250-ph-prm-ashland",
    "benecel-k750-ph-prm-ashland",
    "methocel-k100-premium-lv-iff-antes-dow-dupont",
    "methocel-k4m-premium-iff-antes-dow-dupont",
    "metolose-sr-90sh-100000sr-shin-etsu",
    "metolose-sr-90sh-100sr-shin-etsu",
    "metolose-sr-90sh-15000sr-shin-etsu",
    "metolose-sr-90sh-4000sr-shin-etsu",
    "metolose-60sh-10000-shin-etsu",
    "metolose-60sh-4000-shin-etsu",
    "metolose-65sh-400-shin-etsu",
    "metolose-65sh-4000-shin-etsu",
    "metolose-90sh-100000-shin-etsu",
    "metolose-90sh-15000-shin-etsu",
    "metolose-90sh-4000-shin-etsu"
   ],
   "clave": "rhoT",
   "v": 1.326,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Hypromellose, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "kollidon-25-basf",
    "kollidon-30-basf",
    "kollidon-90-f-basf",
    "kollidon-12-pf-basf",
    "kollidon-17-pf-basf",
    "plasdone-k-12-ashland",
    "plasdone-k-17-ashland",
    "plasdone-k-25-ashland",
    "plasdone-k-29-32-ashland",
    "plasdone-k-90-ashland",
    "vivapharm-pvp-k25-jrs-pharma",
    "vivapharm-pvp-k30-jrs-pharma",
    "vivapharm-pvp-k90-jrs-pharma",
    "kollidon-30-lp-basf",
    "kollidon-90-evo-basf"
   ],
   "clave": "rhoT",
   "v": 1.18,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Povidone, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "ligamed-mf-2-v-peter-greven",
    "magnesium-stearate-roquette-roquette",
    "magnesium-stearate-hs-roquette-roquette"
   ],
   "clave": "rhoT",
   "v": 1.092,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Magnesium Stearate, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "pearlitol-200-sd-roquette",
    "pearlitol-100-sd-roquette",
    "pearlitol-160c-roquette",
    "pearlitol-200-gt-roquette",
    "pearlitol-110-c-roquette",
    "pearlitol-50-c-roquette",
    "pearlitol-150-sd-roquette",
    "parteck-delta-m-merck-kgaa",
    "parteck-m200-merck-kgaa",
    "pearlitol-25-c-roquette",
    "pearlitol-300-dc-roquette",
    "pearlitol-400-dc-roquette",
    "mannogem-xl-opal-sd-spi-pharma"
   ],
   "clave": "rhoT",
   "v": 1.514,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Mannitol, sección 10 «Density (true)»; solo para los grados sin valor propio ni de Schönfeld et al. (2022).",
   "nivel": "material"
  },
  {
   "ids": [
    "primojel-dfe-pharma"
   ],
   "clave": "rhoT",
   "v": 1.56,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Sodium Starch Glycolate, sección 10 «Density (true) 1,56 g/cm³ for Primojel».",
   "nivel": "grado"
  },
  {
   "ids": [
    "pruv-jrs-pharma",
    "pruv-cg-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 1.107,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Sodium Stearyl Fumarate, sección 10 «Density» (sin especificar el método).",
   "nivel": "material"
  },
  {
   "ids": [
    "ligamed-sa-1-v-peter-greven",
    "kolliwax-s-fine-basf"
   ],
   "clave": "rhoT",
   "v": 0.98,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Stearic Acid, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "extra-white-maize-starch-roquette"
   ],
   "clave": "rhoT",
   "v": 1.478,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Starch, sección 10 «Density (true) 1,478 g/cm³ for corn starch».",
   "nivel": "material"
  },
  {
   "ids": [
    "starch-1500-colorcon",
    "lycatab-c-roquette",
    "lycatab-c-lm-roquette",
    "lycatab-ct-roquette",
    "lycatab-pgs-roquette"
   ],
   "clave": "rhoT",
   "v": 1.516,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Starch, Pregelatinized, sección 10 «Density (true)».",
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
   "v": 1.507,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Sorbitol, sección 10 «Density (true)»; solo para los grados sin valor de Hancock et al. (2003).",
   "nivel": "material"
  },
  {
   "ids": [
    "emdex-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 1.539,
   "ref": "hpe2009",
   "det": "Rowe et al. (2009), monografía Dextrates, sección 10 «Density (true)».",
   "nivel": "material"
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "clave": "d10",
   "v": 13.67,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "clave": "d50",
   "v": 60.83,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "clave": "d90",
   "v": 145.0,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "clave": "rhoB",
   "v": 0.49,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "clave": "rhoTap",
   "v": 0.72,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "clave": "rhoT",
   "v": 1.5,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "clave": "reposo",
   "v": 42.47,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "clave": "d10",
   "v": 49.21,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "clave": "d50",
   "v": 161.68,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "clave": "d90",
   "v": 298.27,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "clave": "rhoB",
   "v": 0.32,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.46,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 1.55,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "clave": "reposo",
   "v": 37.2,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "clave": "d10",
   "v": 22.08,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "clave": "d50",
   "v": 60.03,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "clave": "d90",
   "v": 123.55,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "clave": "rhoB",
   "v": 0.29,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.47,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 1.56,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "clave": "reposo",
   "v": 43.89,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "clave": "d10",
   "v": 27.76,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "clave": "d50",
   "v": 100.42,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "clave": "d90",
   "v": 217.4,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "clave": "rhoB",
   "v": 0.3,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.48,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 1.56,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "clave": "reposo",
   "v": 43.22,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "clave": "d10",
   "v": 8.67,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "clave": "d50",
   "v": 22.94,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "clave": "d90",
   "v": 55.28,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "clave": "rhoB",
   "v": 0.24,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.47,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "clave": "rhoT",
   "v": 1.56,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "clave": "reposo",
   "v": 44.78,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "clave": "d10",
   "v": 83.11,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "clave": "d50",
   "v": 206.93,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "clave": "d90",
   "v": 337.23,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "clave": "rhoB",
   "v": 0.52,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "clave": "rhoTap",
   "v": 0.63,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "clave": "rhoT",
   "v": 1.49,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "clave": "reposo",
   "v": 34.93,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "clave": "d10",
   "v": 49.07,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "clave": "d50",
   "v": 162.75,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "clave": "d90",
   "v": 334.17,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "clave": "rhoB",
   "v": 0.51,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "clave": "rhoTap",
   "v": 0.67,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "clave": "rhoT",
   "v": 1.54,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "clave": "reposo",
   "v": 45.4,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "clave": "d10",
   "v": 49.05,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "clave": "d50",
   "v": 137.71,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "clave": "d90",
   "v": 231.07,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "clave": "rhoB",
   "v": 0.51,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "clave": "rhoTap",
   "v": 0.64,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "clave": "rhoT",
   "v": 1.54,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "clave": "reposo",
   "v": 39.47,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "clave": "d10",
   "v": 42.92,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "clave": "d50",
   "v": 108.39,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "clave": "d90",
   "v": 203.26,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "clave": "rhoB",
   "v": 0.61,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.75,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "clave": "rhoT",
   "v": 1.54,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "clave": "reposo",
   "v": 35.56,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "clave": "d10",
   "v": 37.34,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "clave": "d50",
   "v": 103.84,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "clave": "d90",
   "v": 203.83,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "clave": "rhoB",
   "v": 0.63,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.76,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "clave": "rhoT",
   "v": 1.54,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "clave": "reposo",
   "v": 34.67,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "clave": "d10",
   "v": 10.57,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "clave": "d50",
   "v": 147.62,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "clave": "d90",
   "v": 334.17,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "clave": "rhoB",
   "v": 0.66,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "clave": "rhoTap",
   "v": 0.97,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "clave": "rhoT",
   "v": 1.58,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "clave": "reposo",
   "v": 45.44,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "clave": "d10",
   "v": 4.09,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "clave": "d50",
   "v": 22.28,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "clave": "d90",
   "v": 70.11,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "clave": "rhoB",
   "v": 0.3,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "clave": "rhoTap",
   "v": 0.8,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "clave": "rhoT",
   "v": 1.53,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "clave": "reposo",
   "v": 48.89,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "clave": "d10",
   "v": 51.03,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X10 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "clave": "d50",
   "v": 163.9,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X50 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "clave": "d90",
   "v": 273.28,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla I, X90 por difracción láser (Sympatec HELOS, 1 bar).",
   "nivel": "grado"
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "clave": "rhoB",
   "v": 0.49,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad aparente (Seishin MT-1000, probeta de 100 mL).",
   "nivel": "grado"
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "clave": "rhoTap",
   "v": 0.63,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad compactada tras 2000 golpes (Seishin MT-1000).",
   "nivel": "grado"
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "clave": "rhoT",
   "v": 1.56,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, densidad verdadera por picnometría de helio (AccuPyc 1330).",
   "nivel": "grado"
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "clave": "reposo",
   "v": 37.11,
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla II, ángulo de reposo (Seishin MT-1000).",
   "nivel": "grado"
  }
 ],
 "compactacion": [
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "tipo": "heckel",
   "Py": 333.3,
   "k": 0.003,
   "A": 1.02,
   "r2": 0.87,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.30×10⁻² MPa⁻¹ (Py = 1/k), A = 1.02, r² = 0.87; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "vivapur-12-jrs-pharma"
   ],
   "tipo": "heckel",
   "Py": 122.0,
   "k": 0.008199999999999999,
   "A": 0.73,
   "r2": 0.95,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.82×10⁻² MPa⁻¹ (Py = 1/k), A = 0.73, r² = 0.95; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "vivapur-101-jrs-pharma"
   ],
   "tipo": "heckel",
   "Py": 117.6,
   "k": 0.0085,
   "A": 0.73,
   "r2": 0.96,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.85×10⁻² MPa⁻¹ (Py = 1/k), A = 0.73, r² = 0.96; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "vivapur-102-jrs-pharma"
   ],
   "tipo": "heckel",
   "Py": 122.0,
   "k": 0.008199999999999999,
   "A": 0.73,
   "r2": 0.95,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.82×10⁻² MPa⁻¹ (Py = 1/k), A = 0.73, r² = 0.95; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "vivapur-105-jrs-pharma"
   ],
   "tipo": "heckel",
   "Py": 119.0,
   "k": 0.0084,
   "A": 0.77,
   "r2": 0.96,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.84×10⁻² MPa⁻¹ (Py = 1/k), A = 0.77, r² = 0.96; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "ludipress-basf"
   ],
   "tipo": "heckel",
   "Py": 153.8,
   "k": 0.006500000000000001,
   "A": 1.03,
   "r2": 0.99,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.65×10⁻² MPa⁻¹ (Py = 1/k), A = 1.03, r² = 0.99; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "tablettose-80-meggle"
   ],
   "tipo": "heckel",
   "Py": 285.7,
   "k": 0.0034999999999999996,
   "A": 1.22,
   "r2": 0.96,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.35×10⁻² MPa⁻¹ (Py = 1/k), A = 1.22, r² = 0.96; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "flowlac-100-meggle"
   ],
   "tipo": "heckel",
   "Py": 270.3,
   "k": 0.0037,
   "A": 1.17,
   "r2": 0.97,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.37×10⁻² MPa⁻¹ (Py = 1/k), A = 1.17, r² = 0.97; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "supertab-11sd-dfe-pharma"
   ],
   "tipo": "heckel",
   "Py": 250.0,
   "k": 0.004,
   "A": 1.11,
   "r2": 0.95,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.40×10⁻² MPa⁻¹ (Py = 1/k), A = 1.11, r² = 0.95; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "supertab-14sd-dfe-pharma"
   ],
   "tipo": "heckel",
   "Py": 243.9,
   "k": 0.0040999999999999995,
   "A": 1.02,
   "r2": 0.97,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.41×10⁻² MPa⁻¹ (Py = 1/k), A = 1.02, r² = 0.97; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "supertab-21an-dfe-pharma"
   ],
   "tipo": "heckel",
   "Py": 285.7,
   "k": 0.0034999999999999996,
   "A": 1.24,
   "r2": 0.98,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.35×10⁻² MPa⁻¹ (Py = 1/k), A = 1.24, r² = 0.98; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "granulac-230-meggle"
   ],
   "tipo": "heckel",
   "Py": 333.3,
   "k": 0.003,
   "A": 1.33,
   "r2": 0.96,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.30×10⁻² MPa⁻¹ (Py = 1/k), A = 1.33, r² = 0.96; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "cellactose-80-meggle"
   ],
   "tipo": "heckel",
   "Py": 238.1,
   "k": 0.0042,
   "A": 0.98,
   "r2": 0.95,
   "Pmin": 23.25,
   "Pmax": 154.99,
   "medio": "fuera de matriz",
   "ref": "choi2010",
   "det": "Choi et al. (2010), tabla III: k = 0.42×10⁻² MPa⁻¹ (Py = 1/k), A = 0.98, r² = 0.95; comprimidos de 500 mg, punzones planos de 12 mm, comprimidora Carver de un punzón; D de comprimidos expulsados (peso y dimensiones); ajuste de 23,25 a 154,99 MPa."
  },
  {
   "ids": [
    "avicel-ph-102-iff-antes-fmc-dupont"
   ],
   "tipo": "rd",
   "s0": 29.964,
   "b": 7.6,
   "epsMin": 0.13,
   "epsMax": 0.5,
   "ref": "wu2005",
   "det": "Wu et al. (2005), tabla 2: σ̄ = 29,964 y k = 7,6 (Avicel PH-102, lote 7201C). La tabla rotula σ̄ en N/m²; la fig. 1 (σt en MPa) solo es coherente con MPa. Intervalo de densidad relativa de los datos de la fig. 1: 0,5–0,87. Comprimidos sin lubricante, matriz de 8 y 13 mm."
  },
  {
   "ids": [
    "starch-1500-colorcon"
   ],
   "tipo": "rd",
   "s0": 12.183,
   "b": 12.0,
   "epsMin": 0.1,
   "epsMax": 0.35,
   "ref": "wu2005",
   "det": "Wu et al. (2005), tabla 2: σ̄ = 12,183 y k = 12,0 (Starch 1500, lote IN504910). La tabla rotula σ̄ en N/m²; la fig. 1 (σt en MPa) solo es coherente con MPa. Intervalo de densidad relativa de los datos de la fig. 1: 0,65–0,9. Comprimidos sin lubricante."
  }
 ]
};
}));
