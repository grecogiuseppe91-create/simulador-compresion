export type Rol = 'dil' | 'fun' | 'api' | 'lub';
export type Estado = 'enviada' | 'aceptada' | 'rechazada';
export type TipoFuente = 'articulo' | 'tesis' | 'libro' | 'norma' | 'ensayo_propio' | 'valor_orientativo';
export type MetodoAgregacion = 'unico' | 'media' | 'inversa_varianza' | 'dersimonian_laird';

export interface Material { id: string; nombre: string; grado?: string | null; proveedor?: string | null; cas?: string | null; rol: Rol; lubricante: boolean; fijo: boolean; }
export interface Fuente { id: string; tipo: TipoFuente; cita: string; doi?: string | null; url?: string | null; ubicacion?: string | null; licencia?: string | null; }
export interface Metodo { id: string; descripcion: string; equipo?: string | null; velocidad_mm_s?: number | null; diametro_mm?: number | null; en_matriz?: boolean | null; lubricacion_ext?: boolean | null; }
export interface NuevaMedicion {
  material_id: string; parametro: string; valor: number; fuente_id: string;
  incertidumbre?: number | null; n?: number | null; metodo_id?: string | null; lote_id?: string | null;
  privada?: boolean; sustituye_a?: string | null; notas?: string | null;
}
export interface Medicion extends NuevaMedicion { id: string; autor_id: string; estado: Estado; creado_en: string; }
export interface ValorBiblioteca {
  material_id: string; parametro: string; valor: number; ic95_inf: number | null; ic95_sup: number | null;
  metodo_agreg: MetodoAgregacion; mediciones: string[]; actualizado_en: string;
}
export interface VersionBiblioteca { numero: number; sha256: string; origen: 'local' | 'descargada'; notas?: string | null; creado_en: string; }
export interface Proyecto { id: string; nombre: string; estado: string; version_motor: string; creado_en: string; actualizado_en: string; }
