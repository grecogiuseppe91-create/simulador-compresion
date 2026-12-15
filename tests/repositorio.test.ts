import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ejecutorMemoria } from './ejecutorNode';
import { RepositorioLocal } from '../src/db/repositorio';

async function nuevo() {
  const db = ejecutorMemoria();
  const repo = new RepositorioLocal(db);
  await repo.inicializar();
  return { db, repo };
}

/* Siembra mínima para las pruebas de instantáneas: un material, una fuente publicada y una medición
   aceptada y pública. Valor real: densidad de partícula de Avicel PH-101, 1,558 g/cm³ (Schönfeld et al., 2022, tabla 1). */
async function sembrarPrueba(repo: RepositorioLocal) {
  const mat = await repo.crearMaterial({ nombre: 'Avicel PH-101', rol: 'dil', lubricante: false, fijo: false });
  const f = await repo.crearFuente({ tipo: 'articulo', cita: 'Schönfeld BV et al. Pharmaceutics 2022;14(5):913', doi: '10.3390/pharmaceutics14050913' });
  await repo.guardarMedicion({ material_id: mat.id, parametro: 'rho', valor: 1.558, fuente_id: f.id, privada: false }, { estado: 'aceptada' });
}

describe('esquema y migraciones', () => {
  it('se aplica una sola vez', async () => {
    const { db, repo } = await nuevo();
    await repo.inicializar();
    const v = await db.consultar<{ n: number }>('SELECT COUNT(*) AS n FROM esquema_version');
    expect(Number(v[0].n)).toBe(2);
  });
});

describe('mediciones', () => {
  let repo: RepositorioLocal; let mat: string; let fte: string;
  beforeEach(async () => {
    ({ repo } = await nuevo());
    mat = (await repo.crearMaterial({ nombre: 'MCC prueba', rol: 'dil', lubricante: false, fijo: false })).id;
    fte = (await repo.crearFuente({ tipo: 'ensayo_propio', cita: 'Ensayo de prueba' })).id;
  });

  it('rechaza valores fuera del intervalo físico', async () => {
    await expect(repo.guardarMedicion({ material_id: mat, parametro: 'DA', valor: 1.4, fuente_id: fte })).rejects.toThrow(/intervalo físico/);
  });

  it('son inmutables y no se borran', async () => {
    const m = await repo.guardarMedicion({ material_id: mat, parametro: 'DA', valor: 0.43, fuente_id: fte });
    const db = (repo as any).db;
    await expect(db.ejecutar('UPDATE medicion SET valor = 0.5 WHERE id = $1', [m.id])).rejects.toThrow(/inmutables/);
    await expect(db.ejecutar('DELETE FROM medicion WHERE id = $1', [m.id])).rejects.toThrow(/no se borran/);
  });

  it('solo las aceptadas entran en la biblioteca y una corrección sustituye a la original', async () => {
    const a = await repo.guardarMedicion({ material_id: mat, parametro: 'PyS', valor: 60, fuente_id: fte });
    expect(await repo.valoresBiblioteca(mat)).toHaveLength(0);
    await repo.revisar(a.id, 'aceptada');
    expect((await repo.valoresBiblioteca(mat))[0].valor).toBe(60);
    const c = await repo.guardarMedicion({ material_id: mat, parametro: 'PyS', valor: 65, fuente_id: fte, sustituye_a: a.id });
    await repo.revisar(c.id, 'aceptada');
    const v = (await repo.valoresBiblioteca(mat))[0];
    expect(v.valor).toBe(65);
    expect(v.mediciones).toEqual([c.id]);
  });

  it('sintetiza varias mediciones por inversa de la varianza', async () => {
    for (const [valor, u] of [[64, 2], [66, 2]]) {
      const m = await repo.guardarMedicion({ material_id: mat, parametro: 'PyS', valor, incertidumbre: u, fuente_id: fte });
      await repo.revisar(m.id, 'aceptada');
    }
    const v = (await repo.valoresBiblioteca(mat))[0];
    expect(v.metodo_agreg).toBe('inversa_varianza');
    expect(v.valor).toBeCloseTo(65, 10);
    expect(v.ic95_sup! - v.ic95_inf!).toBeCloseTo(2 * 1.96 * Math.sqrt(2), 6);
  });
});

describe('instantáneas y copias', () => {
  it('exporta, verifica el hash e importa sin duplicar', async () => {
    const a = await nuevo();
    await sembrarPrueba(a.repo);
    const inst = await a.repo.exportarInstantanea('prueba');
    const b = await nuevo();
    expect((await b.repo.importarInstantanea(inst)).nuevas).toBe(inst.contenido.mediciones.length);
    expect((await b.repo.importarInstantanea(inst)).nuevas).toBe(0);
    expect(await b.repo.bibliotecaParaMotor()).toEqual(await a.repo.bibliotecaParaMotor());
    const manipulada = structuredClone(inst); manipulada.contenido.mediciones[0].valor = 999;
    await expect(b.repo.importarInstantanea(manipulada)).rejects.toThrow(/hash/);
  });

  it('las mediciones privadas no salen en la instantánea', async () => {
    const { repo } = await nuevo();
    const mat = (await repo.crearMaterial({ nombre: 'X', rol: 'api', lubricante: false, fijo: true })).id;
    const f = (await repo.crearFuente({ tipo: 'ensayo_propio', cita: 'interno' })).id;
    await repo.guardarMedicion({ material_id: mat, parametro: 'rho', valor: 1.3, fuente_id: f }, { estado: 'aceptada' });
    expect((await repo.exportarInstantanea()).contenido.mediciones).toHaveLength(0);
  });

  it('hace una copia coherente con VACUUM INTO', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sim-'));
    const db = ejecutorMemoria(join(dir, 'base.db'));
    const repo = new RepositorioLocal(db);
    await repo.inicializar();
    await sembrarPrueba(repo);
    const destino = join(dir, 'copia.db');
    await repo.copiaSeguridad(destino);
    expect(existsSync(destino)).toBe(true);
    const copia = new RepositorioLocal(ejecutorMemoria(destino));
    expect((await copia.listarMediciones()).length).toBe((await repo.listarMediciones()).length);
  });
});

describe('proyectos', () => {
  it('guarda, sobrescribe por nombre, abre y borra', async () => {
    const { repo } = await nuevo();
    const a = await repo.guardarProyecto('Bicapa 500 mg', '{"mode":"bi"}', 'v1');
    const b = await repo.guardarProyecto('Bicapa 500 mg', '{"mode":"tri"}', 'v1');
    expect(b.id).toBe(a.id);
    expect(await repo.listarProyectos()).toHaveLength(1);
    expect((await repo.cargarProyecto(a.id))!.estado).toBe('{"mode":"tri"}');
    await repo.borrarProyecto(a.id);
    expect(await repo.listarProyectos()).toHaveLength(0);
  });
});
