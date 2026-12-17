import Database from '@tauri-apps/plugin-sql';
import type { Ejecutor, Valor } from './ejecutor';

/* Adaptador del plugin SQL de Tauri. La ruta es relativa a la carpeta de configuración de la aplicación. */
export async function abrirBaseLocal(nombre = 'simulador.db'): Promise<Ejecutor> {
  const db = await Database.load(`sqlite:${nombre}`);
  await db.execute('PRAGMA foreign_keys = ON');
  return {
    async ejecutar(sql: string, params: Valor[] = []) { await db.execute(sql, params); },
    async consultar<T>(sql: string, params: Valor[] = []) { return db.select<T[]>(sql, params); },
  };
}
