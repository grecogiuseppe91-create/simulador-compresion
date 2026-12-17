/* Puente asíncrono entre el simulador (ficheros de public/, sin modificar) y la base SQLite local.
   - Siembra la base con la biblioteca del motor la primera vez y mantiene la caché que aplica escritorio-previo.js.
   - Guarda los informes (Word, Excel) con el diálogo «Guardar como» del sistema.
   - Añade a la cabecera el botón «Proyectos»: guardar y abrir formulaciones con nombre. */
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import { abrirBaseLocal } from './db/ejecutorTauri';
import { RepositorioLocal } from './db/repositorio';
import { sembrar } from './db/semilla';

const CLAVE_ESTADO = 'simcomp-v1';          // clave con la que ui.js guarda el estado de la interfaz
const CLAVE_CACHE = 'simcomp-biblioteca-cache';
const VERSION_MOTOR = '1797002544-aba1';

declare global {
  interface Window {
    SimData: { LIB: Record<string, Record<string, unknown>> };
    __LIB_ORIGINAL: Record<string, Record<string, unknown>> | null;
    __escritorioResolver: (api: { guardar(nombre: string, datos: Blob): Promise<{ status: string }> }) => void;
  }
}

async function guardarArchivo(nombre: string, datos: Blob): Promise<{ status: string }> {
  const ext = nombre.split('.').pop() ?? '';
  const ruta = await save({ defaultPath: nombre, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (!ruta) throw Object.assign(new Error('cancelada'), { code: 'declined' });
  await writeFile(ruta, new Uint8Array(await datos.arrayBuffer()));
  return { status: 'saved' };
}

/* Mantiene la caché de la biblioteca. Si la base difiere de lo que el simulador cargó, actualiza la caché
   y recarga una vez para que el simulador arranque con los valores de la base. */
async function sincronizarBiblioteca(repo: RepositorioLocal): Promise<void> {
  const lib = await repo.bibliotecaParaMotor();
  const actual = window.SimData.LIB;
  const distinto = Object.entries(lib).some(([nom, vals]) =>
    !actual[nom] || Object.entries(vals).some(([k, v]) => actual[nom][k] !== v));
  localStorage.setItem(CLAVE_CACHE, JSON.stringify(lib));
  if (distinto && !sessionStorage.getItem('simcomp-recargado')) {
    sessionStorage.setItem('simcomp-recargado', '1');
    location.reload();
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...hijos);
  return e;
}

function panelProyectos(repo: RepositorioLocal) {
  const dlg = el('dialog', { className: 'proyectos' });
  dlg.style.cssText = 'min-width:460px;max-width:640px;border:1px solid var(--line,#ccc);border-radius:10px;padding:16px 20px;font:inherit;color:inherit;background:var(--bg,#fff)';
  const lista = el('ul');
  lista.style.cssText = 'list-style:none;padding:0;margin:8px 0 16px;max-height:50vh;overflow:auto';
  const nombre = el('input', { placeholder: 'Nombre del proyecto', required: true });
  nombre.style.cssText = 'flex:1;padding:6px 8px;font:inherit';
  const msg = el('p', { role: 'status' });
  msg.style.cssText = 'margin:8px 0 0;font-size:12px;opacity:.75';

  async function pintar() {
    lista.replaceChildren();
    const ps = await repo.listarProyectos();
    if (!ps.length) lista.append(el('li', {}, 'Todavía no hay proyectos guardados.'));
    for (const p of ps) {
      const abrir = el('button', { className: 'btn', type: 'button' }, 'Abrir');
      abrir.onclick = async () => {
        const pr = await repo.cargarProyecto(p.id); if (!pr) return;
        localStorage.setItem(CLAVE_ESTADO, pr.estado);
        location.reload();
      };
      const borrar = el('button', { className: 'btn ghost', type: 'button' }, 'Borrar');
      borrar.onclick = async () => {
        if (borrar.dataset.confirmar !== '1') { borrar.dataset.confirmar = '1'; borrar.textContent = '¿Seguro?'; return; }
        await repo.borrarProyecto(p.id); await pintar();
      };
      const fecha = new Date(p.actualizado_en).toLocaleString('es-ES');
      const li = el('li', {}, el('strong', {}, p.nombre), el('span', {}, ` · ${fecha} `), abrir, borrar);
      li.style.cssText = 'display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#eee)';
      lista.append(li);
    }
  }

  const guardar = el('button', { className: 'btn', type: 'submit' }, 'Guardar el estado actual');
  const form = el('form', {}, nombre, guardar);
  form.style.cssText = 'display:flex;gap:8px';
  form.onsubmit = async (e) => {
    e.preventDefault();
    const estado = localStorage.getItem(CLAVE_ESTADO);
    if (!estado) { msg.textContent = 'No hay estado que guardar: modifique algún dato primero.'; return; }
    await repo.guardarProyecto(nombre.value.trim(), estado, VERSION_MOTOR);
    msg.textContent = `Proyecto «${nombre.value.trim()}» guardado en la base local.`;
    nombre.value = '';
    await pintar();
  };
  const cerrar = el('button', { className: 'btn ghost', type: 'button' }, 'Cerrar');
  cerrar.onclick = () => dlg.close();
  const cab = el('div', {}, el('h2', {}, 'Proyectos'), cerrar);
  cab.style.cssText = 'display:flex;justify-content:space-between;align-items:center';
  dlg.append(cab, lista, form, msg);
  document.body.append(dlg);

  const boton = el('button', { className: 'btn ghost', type: 'button' }, 'Proyectos');
  boton.onclick = async () => { msg.textContent = ''; await pintar(); dlg.showModal(); };
  document.querySelector('header .ctl')?.prepend(boton);
}

async function iniciar() {
  window.__escritorioResolver({ guardar: guardarArchivo });
  const repo = new RepositorioLocal(await abrirBaseLocal());
  await repo.inicializar();
  const ej = (repo as unknown as { db: { consultar(s: string): Promise<unknown[]>; ejecutar(s: string, p?: unknown[]): Promise<void> } }).db;
  if (!(await ej.consultar("SELECT valor FROM ajuste WHERE clave = 'semilla'")).length && window.__LIB_ORIGINAL) {
    await sembrar(repo, window.__LIB_ORIGINAL as never);
    await ej.ejecutar("INSERT INTO ajuste (clave, valor) VALUES ('semilla', $1)", [new Date().toISOString()]);
  }
  panelProyectos(repo);
  await sincronizarBiblioteca(repo);
}

iniciar().catch((e) => console.error('Base local no disponible:', e));
