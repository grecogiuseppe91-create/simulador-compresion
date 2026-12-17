/* Datos de partida: la biblioteca que trae el motor (SimData.LIB), registrada como mediciones aceptadas
   con su procedencia real. Solo algunos valores tienen respaldo bibliográfico verificado; el resto se
   marca como valor orientativo, tal como advierte el propio motor. */
import type { Repositorio } from './repositorio';
import { uuidDeterminista } from './util';
import type { Rol } from './tipos';

type Entrada = Record<string, unknown> & { role: Rol; lub: boolean; fix: boolean };
const PARAMS = ['rho', 'PyS', 'PyF', 's0', 'b', 'E0', 'nu', 'cNu', 'Tm', 'DA'] as const;

const FUENTES = {
  orientativo: { tipo: 'valor_orientativo' as const, cita: 'Biblioteca inicial del simulador (engine.js 1797002544-aba1): valores orientativos del orden de magnitud descrito en la literatura; sustituir por datos experimentales propios.' },
  schonfeld: { tipo: 'articulo' as const, cita: 'Schönfeld, B. V., Westedt, U. y Wagner, K. G. (2022). Compression modulus and apparent density of polymeric excipients during compression — impact on tabletability. Pharmaceutics, 14(5), 913.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9147214', ubicacion: 'Tabla 3' },
  mitra: { tipo: 'articulo' as const, cita: 'Mitra, B., Hilden, J. y Litster, J. D. (2016). Compaction mechanics of plastically deformable dry granules. Powder Technology, 291, 328–336.', doi: '10.1016/j.powtec.2015.12.022' },
};

/* Procedencia de cada valor revisado (véase la nota de fuentes en defaults.js). */
function procedencia(material: string, p: string): { fuente: keyof typeof FUENTES; notas?: string } {
  if (material === 'MCC PH102') {
    if (p === 'DA') return { fuente: 'schonfeld', notas: 'Avicel PH101 en matriz, 0,420–0,436 a 320 mm/s; se adopta 0,43 para PH102.' };
    if (p === 'E0') return { fuente: 'schonfeld', notas: 'Módulo de 8,9 GPa a partir de la recuperación elástica en matriz.' };
    if (p === 'PyS' || p === 'PyF') return { fuente: 'schonfeld', notas: 'Escalado ×0,85 (SRS conservado) para Py ≈ 67 MPa a 320 mm/s; medido 65,0 y 69,3 MPa. Valor derivado, no medido.' };
    if (p === 'nu' || p === 'cNu') return { fuente: 'mitra', notas: 'Ajuste propio de ν = ν0·(1 − cNu·ε) a MCC PH200 virgen con fracción sólida 0,69–0,89. Valor derivado.' };
  }
  if (material === 'Lactosa monohidrato SD' && p === 'DA') return { fuente: 'schonfeld', notas: 'FlowLac 100 en matriz, 0,582–0,621.' };
  return { fuente: 'orientativo' };
}

export async function sembrar(repo: Repositorio, lib: Record<string, Entrada>): Promise<number> {
  const ids: Record<string, string> = {};
  for (const [k, f] of Object.entries(FUENTES)) ids[k] = (await repo.crearFuente({ ...f, id: await uuidDeterminista(`fuente:${k}`) })).id;
  let n = 0;
  for (const [nombre, e] of Object.entries(lib)) {
    const mat = await repo.crearMaterial({ id: await uuidDeterminista(`material:${nombre}`), nombre, rol: e.role, lubricante: !!e.lub, fijo: !!e.fix });
    for (const p of PARAMS) {
      const v = e[p];
      if (typeof v !== 'number') continue;
      const pr = procedencia(nombre, p);
      await repo.guardarMedicion(
        { material_id: mat.id, parametro: p, valor: v, fuente_id: ids[pr.fuente], privada: false, notas: pr.notas ?? null },
        { id: await uuidDeterminista(`medicion:${nombre}:${p}`), estado: 'aceptada' });
      n++;
    }
  }
  return n;
}
