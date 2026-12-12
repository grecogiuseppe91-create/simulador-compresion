/* Interfaz mínima con la base. La implementan el plugin SQL de Tauri (aplicación),
   node:sqlite (pruebas) y, en la fase 2, el cliente remoto. Parámetros con la sintaxis $1, $2…,
   válida en SQLite y en PostgreSQL. */
export type Valor = string | number | null;

export interface Ejecutor {
  ejecutar(sql: string, params?: Valor[]): Promise<void>;
  consultar<T = Record<string, unknown>>(sql: string, params?: Valor[]): Promise<T[]>;
}
