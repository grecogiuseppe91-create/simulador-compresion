/* Capa de repositorio: el motor y la interfaz solo hablan con esta interfaz.
   Fase 1: RepositorioLocal sobre SQLite. Fase 2: se añade un adaptador remoto con la misma interfaz
   y la cola de envíos; el resto del código no cambia. */
import type { Ejecutor, Valor } from './ejecutor';
import { migrar } from './migrador';
import { sintetizar } from './agregacion';
import { ahoraISO, jsonCanonico, sha256Hex, uuidv7 } from './util';
import type { Estado, Fuente, Proyecto, Material, Medicion, Metodo, NuevaMedicion, ValorBiblioteca, VersionBiblioteca } from './tipos';

export interface Instantanea {
  formato: 'simulador-compresion/biblioteca';
  version: number;
  creada_en: string;
  materiales: Material[];
  fuentes: Fuente[];
  metodos: Metodo[];
  mediciones: Medicion[];
}
export interface InstantaneaFirmada { contenido: Instantanea; sha256: string; }

export interface Repositorio {
  inicializar(): Promise<void>;
  usuarioLocal(): Promise<string>;
  listarMateriales(): Promise<Material[]>;
  crearMaterial(m: Omit<Material, 'id'> & { id?: string }): Promise<Material>;
  crearFuente(f: Omit<Fuente, 'id'> & { id?: string }): Promise<Fuente>;
  listarFuentes(): Promise<Fuente[]>;
  crearMetodo(m: Omit<Metodo, 'id'> & { id?: string }): Promise<Metodo>;
  guardarMedicion(n: NuevaMedicion, opciones?: { id?: string; estado?: Estado }): Promise<Medicion>;
  listarMediciones(filtro?: { material_id?: string; parametro?: string }): Promise<Medicion[]>;
  revisar(medicionId: string, decision: 'aceptada' | 'rechazada', motivo?: string): Promise<void>;
  recalcular(materialId: string, parametro: string): Promise<ValorBiblioteca | null>;
  valoresBiblioteca(materialId?: string): Promise<ValorBiblioteca[]>;
  bibliotecaParaMotor(): Promise<Record<string, Record<string, unknown>>>;
  exportarInstantanea(notas?: string): Promise<InstantaneaFirmada>;
  importarInstantanea(i: InstantaneaFirmada): Promise<{ nuevas: number }>;
  versionBiblioteca(): Promise<VersionBiblioteca | null>;
  copiaSeguridad(rutaDestino: string): Promise<void>;
  guardarProyecto(nombre: string, estado: string, versionMotor: string): Promise<Proyecto>;
  listarProyectos(): Promise<Omit<Proyecto, 'estado'>[]>;
  cargarProyecto(id: string): Promise<Proyecto | null>;
  borrarProyecto(id: string): Promise<void>;
}

const bool = (v: unknown): boolean => Number(v) === 1;
const nb = (v: boolean | null | undefined): Valor => (v == null ? null : v ? 1 : 0);

export class RepositorioLocal implements Repositorio {
  constructor(private db: Ejecutor) {}

  async inicializar(): Promise<void> {
    await migrar(this.db);
    await this.usuarioLocal();
  }

  /* En la fase 1 hay un único usuario, curador de su propia biblioteca. Su UUID se genera al instalar
     y en la fase 2 se asocia a su cuenta, de modo que la autoría de sus mediciones se conserva. */
  async usuarioLocal(): Promise<string> {
    const r = await this.db.consultar<{ valor: string }>("SELECT valor FROM ajuste WHERE clave = 'usuario_local'");
    if (r.length) return r[0].valor;
    const id = uuidv7();
    await this.db.ejecutar("INSERT INTO usuario (id, nombre, rol, creado_en) VALUES ($1, 'Usuario local', 'curador', $2)", [id, ahoraISO()]);
    await this.db.ejecutar("INSERT INTO ajuste (clave, valor) VALUES ('usuario_local', $1)", [id]);
    return id;
  }

  async listarMateriales(): Promise<Material[]> {
    const r = await this.db.consultar<Record<string, unknown>>('SELECT * FROM material ORDER BY nombre');
    return r.map((x) => ({ ...(x as unknown as Material), lubricante: bool(x.lubricante), fijo: bool(x.fijo) }));
  }

  async crearMaterial(m: Omit<Material, 'id'> & { id?: string }): Promise<Material> {
    const id = m.id ?? uuidv7();
    await this.db.ejecutar(
      'INSERT INTO material (id, nombre, grado, proveedor, cas, rol, lubricante, fijo, creado_en) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING',
      [id, m.nombre, m.grado ?? null, m.proveedor ?? null, m.cas ?? null, m.rol, nb(m.lubricante), nb(m.fijo), ahoraISO()]);
    return { ...m, id };
  }

  async crearFuente(f: Omit<Fuente, 'id'> & { id?: string }): Promise<Fuente> {
    const id = f.id ?? uuidv7();
    await this.db.ejecutar(
      'INSERT INTO fuente (id, tipo, cita, doi, url, ubicacion, licencia, creado_en) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',
      [id, f.tipo, f.cita, f.doi ?? null, f.url ?? null, f.ubicacion ?? null, f.licencia ?? null, ahoraISO()]);
    return { ...f, id };
  }

  async listarFuentes(): Promise<Fuente[]> {
    return this.db.consultar<Fuente>('SELECT id, tipo, cita, doi, url, ubicacion, licencia FROM fuente ORDER BY cita');
  }

  async crearMetodo(m: Omit<Metodo, 'id'> & { id?: string }): Promise<Metodo> {
    const id = m.id ?? uuidv7();
    await this.db.ejecutar(
      'INSERT INTO metodo (id, descripcion, equipo, velocidad_mm_s, diametro_mm, en_matriz, lubricacion_ext, creado_en) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',
      [id, m.descripcion, m.equipo ?? null, m.velocidad_mm_s ?? null, m.diametro_mm ?? null, nb(m.en_matriz), nb(m.lubricacion_ext), ahoraISO()]);
    return { ...m, id };
  }

  async guardarMedicion(n: NuevaMedicion, opciones: { id?: string; estado?: Estado } = {}): Promise<Medicion> {
    const id = opciones.id ?? uuidv7();
    const autor = await this.usuarioLocal();
    const estado = opciones.estado ?? 'enviada';
    const creado = ahoraISO();
    await this.db.ejecutar(
      `INSERT INTO medicion (id, material_id, lote_id, metodo_id, fuente_id, parametro, valor, incertidumbre, n, autor_id, estado, privada, sustituye_a, notas, creado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [id, n.material_id, n.lote_id ?? null, n.metodo_id ?? null, n.fuente_id, n.parametro, n.valor, n.incertidumbre ?? null, n.n ?? null,
        autor, estado, nb(n.privada ?? true), n.sustituye_a ?? null, n.notas ?? null, creado]);
    if (estado === 'aceptada') await this.recalcular(n.material_id, n.parametro);
    return { ...n, id, autor_id: autor, estado, creado_en: creado };
  }

  async listarMediciones(filtro: { material_id?: string; parametro?: string } = {}): Promise<Medicion[]> {
    const cond: string[] = []; const p: Valor[] = [];
    if (filtro.material_id) { p.push(filtro.material_id); cond.push(`material_id = $${p.length}`); }
    if (filtro.parametro) { p.push(filtro.parametro); cond.push(`parametro = $${p.length}`); }
    const r = await this.db.consultar<Record<string, unknown>>(
      `SELECT * FROM medicion ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY creado_en`, p);
    return r.map((x) => ({ ...(x as unknown as Medicion), privada: bool(x.privada) }));
  }

  async revisar(medicionId: string, decision: 'aceptada' | 'rechazada', motivo?: string): Promise<void> {
    const m = await this.db.consultar<{ material_id: string; parametro: string }>('SELECT material_id, parametro FROM medicion WHERE id = $1', [medicionId]);
    if (!m.length) throw new Error(`medición ${medicionId} no encontrada`);
    await this.db.ejecutar('INSERT INTO revision (id, medicion_id, curador_id, decision, motivo, creado_en) VALUES ($1,$2,$3,$4,$5,$6)',
      [uuidv7(), medicionId, await this.usuarioLocal(), decision, motivo ?? null, ahoraISO()]);
    await this.db.ejecutar('UPDATE medicion SET estado = $1 WHERE id = $2', [decision, medicionId]);
    await this.recalcular(m[0].material_id, m[0].parametro);
  }

  /* Recalcula el valor de biblioteca con las mediciones aceptadas que no hayan sido sustituidas
     por una corrección aceptada. */
  async recalcular(materialId: string, parametro: string): Promise<ValorBiblioteca | null> {
    const filas = await this.db.consultar<{ id: string; valor: number; incertidumbre: number | null }>(
      `SELECT m.id, m.valor, m.incertidumbre FROM medicion m
       WHERE m.material_id = $1 AND m.parametro = $2 AND m.estado = 'aceptada'
         AND NOT EXISTS (SELECT 1 FROM medicion c WHERE c.sustituye_a = m.id AND c.estado = 'aceptada')
       ORDER BY m.creado_en`, [materialId, parametro]);
    if (!filas.length) {
      await this.db.ejecutar('DELETE FROM valor_biblioteca WHERE material_id = $1 AND parametro = $2', [materialId, parametro]);
      return null;
    }
    const s = sintetizar(filas.map((f) => ({ id: f.id, valor: Number(f.valor), u: f.incertidumbre == null ? null : Number(f.incertidumbre) })));
    const v: ValorBiblioteca = { material_id: materialId, parametro, valor: s.valor, ic95_inf: s.ic95_inf, ic95_sup: s.ic95_sup,
      metodo_agreg: s.metodo, mediciones: filas.map((f) => f.id), actualizado_en: ahoraISO() };
    await this.db.ejecutar(
      `INSERT INTO valor_biblioteca (material_id, parametro, valor, ic95_inf, ic95_sup, metodo_agreg, mediciones, actualizado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (material_id, parametro) DO UPDATE SET valor = excluded.valor, ic95_inf = excluded.ic95_inf, ic95_sup = excluded.ic95_sup,
         metodo_agreg = excluded.metodo_agreg, mediciones = excluded.mediciones, actualizado_en = excluded.actualizado_en`,
      [v.material_id, v.parametro, v.valor, v.ic95_inf, v.ic95_sup, v.metodo_agreg, JSON.stringify(v.mediciones), v.actualizado_en]);
    return v;
  }

  async valoresBiblioteca(materialId?: string): Promise<ValorBiblioteca[]> {
    const r = await this.db.consultar<Record<string, unknown>>(
      `SELECT * FROM valor_biblioteca ${materialId ? 'WHERE material_id = $1' : ''} ORDER BY material_id, parametro`, materialId ? [materialId] : []);
    return r.map((x) => ({ ...(x as unknown as ValorBiblioteca), valor: Number(x.valor), mediciones: JSON.parse(String(x.mediciones)) }));
  }

  /* Biblioteca con la forma que espera el motor (SimData.LIB): { nombre: { rho, PyS, …, role, lub, fix } }. */
  async bibliotecaParaMotor(): Promise<Record<string, Record<string, unknown>>> {
    const mats = await this.listarMateriales();
    const vals = await this.valoresBiblioteca();
    const lib: Record<string, Record<string, unknown>> = {};
    for (const m of mats) lib[m.nombre] = { role: m.rol, lub: m.lubricante, fix: m.fijo };
    const porId = new Map(mats.map((m) => [m.id, m.nombre]));
    for (const v of vals) { const nom = porId.get(v.material_id); if (nom) lib[nom][v.parametro] = v.valor; }
    return lib;
  }

  /* Instantánea compartible: materiales, fuentes, métodos y mediciones aceptadas no privadas. */
  async exportarInstantanea(notas?: string): Promise<InstantaneaFirmada> {
    const anterior = await this.versionBiblioteca();
    const contenido: Instantanea = {
      formato: 'simulador-compresion/biblioteca',
      version: (anterior?.numero ?? 0) + 1,
      creada_en: ahoraISO(),
      materiales: await this.listarMateriales(),
      fuentes: await this.listarFuentes(),
      metodos: (await this.db.consultar<Record<string, unknown>>('SELECT id, descripcion, equipo, velocidad_mm_s, diametro_mm, en_matriz, lubricacion_ext FROM metodo ORDER BY id'))
        .map((x) => ({ ...(x as unknown as Metodo), en_matriz: x.en_matriz == null ? null : bool(x.en_matriz), lubricacion_ext: x.lubricacion_ext == null ? null : bool(x.lubricacion_ext) })),
      mediciones: (await this.listarMediciones()).filter((m) => m.estado === 'aceptada' && !m.privada),
    };
    const sha256 = await sha256Hex(jsonCanonico(contenido));
    await this.db.ejecutar("INSERT INTO version_biblioteca (numero, sha256, origen, notas, creado_en) VALUES ($1,$2,'local',$3,$4)",
      [contenido.version, sha256, notas ?? null, contenido.creada_en]);
    return { contenido, sha256 };
  }

  /* Importa una instantánea descargada. Verifica el hash; las filas ya presentes (mismo UUID) se ignoran,
     así que importar dos veces no duplica nada. */
  async importarInstantanea(i: InstantaneaFirmada): Promise<{ nuevas: number }> {
    if (i.contenido?.formato !== 'simulador-compresion/biblioteca') throw new Error('formato de instantánea desconocido');
    const h = await sha256Hex(jsonCanonico(i.contenido));
    if (h !== i.sha256) throw new Error('la instantánea no coincide con su hash: descarga corrupta o manipulada');
    const c = i.contenido;
    for (const m of c.materiales) await this.crearMaterial(m);
    for (const f of c.fuentes) await this.crearFuente(f);
    for (const m of c.metodos) await this.crearMetodo(m);
    const existentes = new Set((await this.db.consultar<{ id: string }>('SELECT id FROM medicion')).map((r) => r.id));
    const autores = new Set<string>();
    let nuevas = 0;
    for (const m of c.mediciones) {
      if (existentes.has(m.id)) continue;
      if (!autores.has(m.autor_id)) {
        await this.db.ejecutar("INSERT INTO usuario (id, nombre, rol, creado_en) VALUES ($1, 'Autor externo', 'contribuidor', $2) ON CONFLICT DO NOTHING", [m.autor_id, ahoraISO()]);
        autores.add(m.autor_id);
      }
      await this.db.ejecutar(
        `INSERT INTO medicion (id, material_id, lote_id, metodo_id, fuente_id, parametro, valor, incertidumbre, n, autor_id, estado, privada, sustituye_a, notas, creado_en)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'aceptada',0,$11,$12,$13)`,
        [m.id, m.material_id, null, m.metodo_id ?? null, m.fuente_id, m.parametro, m.valor, m.incertidumbre ?? null, m.n ?? null, m.autor_id, m.sustituye_a ?? null, m.notas ?? null, m.creado_en]);
      nuevas++;
    }
    const pares = new Set(c.mediciones.map((m) => `${m.material_id}|${m.parametro}`));
    for (const p of pares) { const [mat, par] = p.split('|'); await this.recalcular(mat, par); }
    await this.db.ejecutar("INSERT INTO version_biblioteca (numero, sha256, origen, creado_en) VALUES ($1,$2,'descargada',$3) ON CONFLICT DO NOTHING",
      [c.version, i.sha256, ahoraISO()]);
    return { nuevas };
  }

  async versionBiblioteca(): Promise<VersionBiblioteca | null> {
    const r = await this.db.consultar<VersionBiblioteca>('SELECT * FROM version_biblioteca ORDER BY numero DESC LIMIT 1');
    return r[0] ?? null;
  }

  /* Copia coherente aunque la base esté abierta (VACUUM INTO, SQLite ≥ 3.27). El destino no debe existir. */
  async copiaSeguridad(rutaDestino: string): Promise<void> {
    await this.db.ejecutar('VACUUM INTO $1', [rutaDestino]);
  }

  /* Guarda el estado con un nombre; si ya existe un proyecto con ese nombre, lo sobrescribe. */
  async guardarProyecto(nombre: string, estado: string, versionMotor: string): Promise<Proyecto> {
    const autor = await this.usuarioLocal();
    const ahora = ahoraISO();
    const previo = await this.db.consultar<{ id: string; creado_en: string }>('SELECT id, creado_en FROM proyecto WHERE autor_id = $1 AND nombre = $2', [autor, nombre]);
    const id = previo[0]?.id ?? uuidv7();
    const creado = previo[0]?.creado_en ?? ahora;
    await this.db.ejecutar(
      `INSERT INTO proyecto (id, nombre, autor_id, estado, version_motor, creado_en, actualizado_en) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET estado = excluded.estado, version_motor = excluded.version_motor, actualizado_en = excluded.actualizado_en`,
      [id, nombre, autor, estado, versionMotor, creado, ahora]);
    return { id, nombre, estado, version_motor: versionMotor, creado_en: creado, actualizado_en: ahora };
  }

  async listarProyectos(): Promise<Omit<Proyecto, 'estado'>[]> {
    return this.db.consultar('SELECT id, nombre, version_motor, creado_en, actualizado_en FROM proyecto ORDER BY actualizado_en DESC');
  }

  async cargarProyecto(id: string): Promise<Proyecto | null> {
    return (await this.db.consultar<Proyecto>('SELECT id, nombre, estado, version_motor, creado_en, actualizado_en FROM proyecto WHERE id = $1', [id]))[0] ?? null;
  }

  async borrarProyecto(id: string): Promise<void> {
    await this.db.ejecutar('DELETE FROM proyecto WHERE id = $1', [id]);
  }
}
