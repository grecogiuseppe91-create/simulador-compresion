import type { Ejecutor } from './ejecutor';
import m0001 from './migraciones/0001_inicial.sql?raw';
import m0002 from './migraciones/0002_proyectos.sql?raw';

export const MIGRACIONES: { version: number; nombre: string; sql: string }[] = [
  { version: 1, nombre: 'inicial', sql: m0001 },
  { version: 2, nombre: 'proyectos', sql: m0002 },
];

/* Divide un script en sentencias, respetando los cuerpos BEGIN … END de los disparadores. */
export function dividirSentencias(sql: string): string[] {
  const out: string[] = [];
  let actual: string[] = [];
  let dentro = 0;
  for (const linea of sql.split(/\r?\n/)) {
    const t = linea.trim();
    if (!t || t.startsWith('--')) continue;
    actual.push(linea);
    if (/\bBEGIN$/i.test(t)) dentro++;
    if (dentro > 0 && /^END;$/i.test(t)) dentro--;
    if (dentro === 0 && t.endsWith(';')) { out.push(actual.join('\n')); actual = []; }
  }
  if (actual.length) out.push(actual.join('\n'));
  return out;
}

export async function migrar(db: Ejecutor): Promise<number> {
  await db.ejecutar('CREATE TABLE IF NOT EXISTS esquema_version (version INTEGER PRIMARY KEY, nombre TEXT NOT NULL, aplicada_en TEXT NOT NULL)');
  const hechas = new Set((await db.consultar<{ version: number }>('SELECT version FROM esquema_version')).map((r) => Number(r.version)));
  let ultima = Math.max(0, ...hechas);
  for (const m of MIGRACIONES) {
    if (hechas.has(m.version)) continue;
    for (const s of dividirSentencias(m.sql)) await db.ejecutar(s);
    await db.ejecutar('INSERT INTO esquema_version (version, nombre, aplicada_en) VALUES ($1, $2, $3)', [m.version, m.nombre, new Date().toISOString()]);
    ultima = m.version;
  }
  return ultima;
}
