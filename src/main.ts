import { appConfigDir, join } from '@tauri-apps/api/path';
import { abrirBaseLocal } from './db/ejecutorTauri';
import { RepositorioLocal, type InstantaneaFirmada } from './db/repositorio';
import { sembrar } from './db/semilla';
import { LIB_ORIGINAL, SimData, SimEngine, aplicarBiblioteca } from './motor/adaptador';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const fmt = (x: unknown, d = 3) => (typeof x === 'number' && Number.isFinite(x) ? x.toLocaleString('es-ES', { maximumSignificantDigits: d + 1 }) : '—');
function celda(tr: HTMLTableRowElement, texto: string) { const td = tr.insertCell(); td.textContent = texto; }
function opcion(sel: HTMLSelectElement, valor: string, texto: string) { const o = document.createElement('option'); o.value = valor; o.textContent = texto; sel.append(o); }

let repo: RepositorioLocal;

async function pintarBiblioteca() {
  const mats = new Map((await repo.listarMateriales()).map((m) => [m.id, m.nombre]));
  const tb = $<HTMLTableSectionElement>('#tabla-biblioteca'); tb.replaceChildren();
  for (const v of await repo.valoresBiblioteca()) {
    const tr = tb.insertRow();
    celda(tr, mats.get(v.material_id) ?? v.material_id); celda(tr, v.parametro); celda(tr, fmt(v.valor));
    celda(tr, v.ic95_inf == null ? '—' : `${fmt(v.ic95_inf)} – ${fmt(v.ic95_sup)}`); celda(tr, v.metodo_agreg); celda(tr, String(v.mediciones.length));
  }
  aplicarBiblioteca(await repo.bibliotecaParaMotor());
}

async function pintarFormulario() {
  const f = $<HTMLFormElement>('#form-medicion');
  const sm = f.elements.namedItem('material_id') as HTMLSelectElement; sm.replaceChildren();
  for (const m of await repo.listarMateriales()) opcion(sm, m.id, m.nombre);
  const sf = f.elements.namedItem('fuente_id') as HTMLSelectElement; sf.replaceChildren();
  opcion(sf, '', '(usar la nueva fuente)');
  for (const x of await repo.listarFuentes()) opcion(sf, x.id, x.cita.slice(0, 90));
  sf.required = false;
  const sp = f.elements.namedItem('parametro') as HTMLSelectElement; sp.replaceChildren();
  for (const p of await (repo as any).db.consultar('SELECT clave, descripcion, unidad FROM parametro ORDER BY clave') as { clave: string; descripcion: string; unidad: string }[])
    opcion(sp, p.clave, `${p.clave}: ${p.descripcion} (${p.unidad})`);
}

async function guardarMedicion(e: Event) {
  e.preventDefault();
  const f = new FormData(e.target as HTMLFormElement);
  const msg = $('#msg-medicion');
  try {
    let fuente = String(f.get('fuente_id') || '');
    const cita = String(f.get('cita') || '').trim();
    if (!fuente) {
      if (!cita) throw new Error('indique una fuente existente o la cita de una nueva');
      fuente = (await repo.crearFuente({ tipo: 'ensayo_propio', cita })).id;
    }
    const num = (k: string) => (f.get(k) === '' || f.get(k) == null ? null : Number(f.get(k)));
    const m = await repo.guardarMedicion({
      material_id: String(f.get('material_id')), parametro: String(f.get('parametro')), valor: Number(f.get('valor')),
      incertidumbre: num('incertidumbre'), n: num('n'), fuente_id: fuente, notas: String(f.get('notas') || '') || null,
    });
    if (f.get('aceptar')) await repo.revisar(m.id, 'aceptada', 'Aceptada por el usuario local');
    msg.textContent = 'Medición guardada.';
    await pintarBiblioteca(); await pintarFormulario();
  } catch (err) { msg.textContent = `No se guardó: ${(err as Error).message}`; }
}

function simular() {
  const S = SimData.DEFAULTS(); S.mode = ($('#modo') as HTMLSelectElement).value;
  const R = SimEngine.compute(S);
  const dl = $('#resultado'); dl.replaceChildren();
  for (const [k, v] of [['Masa total (mg)', R.massTotal], ['Espesor (mm)', R.thick], ['Fracción sólida fuera de matriz', R.SFout], ['Fuerza de rotura (N)', R.Fbreak]] as [string, number][]) {
    const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = fmt(v, 3); dl.append(dt, dd);
  }
  const ul = $('#avisos'); ul.replaceChildren();
  for (const w of R.warns as string[]) { const li = document.createElement('li'); li.textContent = w; ul.append(li); }
}

function descargar(nombre: string, texto: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' })); a.download = nombre; a.click();
}

async function pintarVersion() {
  const v = await repo.versionBiblioteca();
  $('#version').textContent = v ? `Versión de biblioteca ${v.numero} (${v.origen}), SHA-256 ${v.sha256.slice(0, 12)}…` : 'Biblioteca inicial, sin versiones exportadas.';
}

async function importar(i: InstantaneaFirmada) {
  const r = await repo.importarInstantanea(i);
  $('#msg-datos').textContent = `Importadas ${r.nuevas} mediciones nuevas.`;
  await pintarBiblioteca(); await pintarVersion();
}

async function iniciar() {
  repo = new RepositorioLocal(await abrirBaseLocal());
  await repo.inicializar();
  const sembrada = await (repo as any).db.consultar("SELECT valor FROM ajuste WHERE clave = 'semilla'");
  if (!sembrada.length) {
    await sembrar(repo, LIB_ORIGINAL as any);
    await (repo as any).db.ejecutar("INSERT INTO ajuste (clave, valor) VALUES ('semilla', $1)", [new Date().toISOString()]);
  }
  const url = await (repo as any).db.consultar("SELECT valor FROM ajuste WHERE clave = 'url_biblioteca'");
  ($('#url') as HTMLInputElement).value = url[0]?.valor ?? '';
  $('#estado').textContent = `Base local en ${await appConfigDir()}`;
  await pintarBiblioteca(); await pintarFormulario(); await pintarVersion();
}

window.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('activa', x === b));
    document.querySelectorAll<HTMLElement>('main section').forEach((s) => { s.hidden = s.id !== b.dataset.vista; });
  }));
  $('#form-medicion').addEventListener('submit', guardarMedicion);
  $('#simular').addEventListener('click', simular);
  $('#exportar').addEventListener('click', async () => {
    const i = await repo.exportarInstantanea();
    descargar(`biblioteca-v${i.contenido.version}.json`, JSON.stringify(i, null, 1));
    await pintarVersion();
  });
  $('#importar').addEventListener('change', async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    try { await importar(JSON.parse(await f.text())); } catch (err) { $('#msg-datos').textContent = `No se importó: ${(err as Error).message}`; }
  });
  $('#actualizar').addEventListener('click', async () => {
    const url = ($('#url') as HTMLInputElement).value.trim();
    try {
      if (!url.startsWith('https://')) throw new Error('la URL debe empezar por https://');
      await (repo as any).db.ejecutar("INSERT INTO ajuste (clave, valor) VALUES ('url_biblioteca', $1) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", [url]);
      const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await importar(await r.json());
    } catch (err) { $('#msg-datos').textContent = `Sin actualización: ${(err as Error).message}`; }
  });
  $('#copia').addEventListener('click', async () => {
    const destino = await join(await appConfigDir(), `copia-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
    try { await repo.copiaSeguridad(destino); $('#msg-datos').textContent = `Copia guardada en ${destino}`; }
    catch (err) { $('#msg-datos').textContent = `No se hizo la copia: ${(err as Error).message}`; }
  });
  iniciar().catch((err) => { $('#estado').textContent = `Error al abrir la base: ${(err as Error).message}`; });
});
