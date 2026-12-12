import { DatabaseSync } from 'node:sqlite';
import type { Ejecutor, Valor } from '../src/db/ejecutor';

/* node:sqlite no enlaza $1 por posición; ?1 es la forma equivalente de SQLite. */
const q = (sql: string) => sql.replace(/\$(\d+)/g, '?$1');

export function ejecutorMemoria(ruta = ':memory:'): Ejecutor & { cerrar(): void } {
  const db = new DatabaseSync(ruta);
  db.exec('PRAGMA foreign_keys = ON');
  return {
    async ejecutar(sql: string, params: Valor[] = []) { db.prepare(q(sql)).run(...params); },
    async consultar<T>(sql: string, params: Valor[] = []) { return db.prepare(q(sql)).all(...params) as T[]; },
    cerrar() { db.close(); },
  };
}
