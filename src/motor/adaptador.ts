/* Conecta el motor (engine.js y defaults.js, módulos que se registran en globalThis) con la biblioteca
   de la base. Los valores de la base sustituyen en su sitio a los de SimData.LIB, de modo que
   DEFAULTS() y el resto del motor los usan sin cambios en su código. */
import '../../public/defaults.js';
import '../../public/engine.js';

type Lib = Record<string, Record<string, unknown>>;
interface SimData { LIB: Lib; DEFAULTS: () => any; comp: (n: string, w: number) => any; }
interface SimEngine { compute: (S: any) => any; }

const g = globalThis as unknown as { SimData: SimData; SimEngine: SimEngine };
export const SimData = g.SimData;
export const SimEngine = g.SimEngine;

/* Copia de la biblioteca original del motor, antes de cualquier sustitución (para sembrar la base). */
export const LIB_ORIGINAL: Lib = JSON.parse(JSON.stringify(g.SimData.LIB));

export function aplicarBiblioteca(lib: Lib): void {
  for (const [nombre, vals] of Object.entries(lib)) {
    if (!SimData.LIB[nombre]) SimData.LIB[nombre] = {};
    Object.assign(SimData.LIB[nombre], vals);
  }
}
