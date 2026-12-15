/* Puente entre la interfaz v2 (public/interfaz.js, sin dependencias) y la app de escritorio.
   - Guarda informes y proyectos con el diálogo «Guardar como» del sistema.
   - Añade a la cabecera el botón «Proyectos»: guardar y abrir proyectos con nombre en la base SQLite local.
   No siembra ningún valor: la biblioteca es la hoja de CMAs con su fuente por fila (public/datos-excipientes.js). */
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import { abrirBaseLocal } from './db/ejecutorTauri';
import { RepositorioLocal } from './db/repositorio';

const VERSION_MOTOR = 'v2';

declare global {
  interface Window {
    guardarArchivoEscritorio?: (nombre: string, contenido: string) => Promise<void>;
    guardarArchivoEscritorioBinario?: (nombre: string, datos: Uint8Array) => Promise<void>;
    extrasCabecera?: (() => HTMLElement)[];
    SimcompV2?: { exportar(): string; importar(txt: string): void; nombre(): string; render(): void };
  }
}

window.guardarArchivoEscritorio = async (nombre, contenido) => {
  const ext = nombre.split('.').pop() ?? '';
  const ruta = await save({ defaultPath: nombre, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (!ruta) return;
  await writeFile(ruta, new TextEncoder().encode(contenido));
};

window.guardarArchivoEscritorioBinario = async (nombre, datos) => {
  const ext = nombre.split('.').pop() ?? '';
  const ruta = await save({ defaultPath: nombre, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (!ruta) return;
  await writeFile(ruta, datos);
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...hijos);
  return e;
}

function panelProyectos(repo: RepositorioLocal): HTMLDialogElement {
  const dlg = el('dialog', { className: 'tarjeta' });
  dlg.style.cssText = 'min-width:min(36rem,90vw);max-width:48rem;padding:1.25rem 1.5rem';
  const lista = el('ul');
  lista.style.cssText = 'list-style:none;padding:0;margin:.5rem 0 1rem;max-height:50vh;overflow:auto';
  const nombre = el('input', { placeholder: 'Nombre del proyecto', required: true });
  nombre.style.flex = '1';
  const msg = el('p', { role: 'status', className: 'sub' });

  async function pintar() {
    lista.replaceChildren();
    const ps = await repo.listarProyectos();
    if (!ps.length) lista.append(el('li', {}, 'Todavía no hay proyectos guardados.'));
    for (const p of ps) {
      const abrir = el('button', { type: 'button', className: 'prim' }, 'Abrir');
      abrir.onclick = async () => {
        const pr = await repo.cargarProyecto(p.id); if (!pr) return;
        window.SimcompV2?.importar(pr.estado); dlg.close();
      };
      const borrar = el('button', { type: 'button' }, 'Borrar');
      borrar.onclick = async () => {
        if (borrar.dataset.confirmar !== '1') { borrar.dataset.confirmar = '1'; borrar.textContent = '¿Seguro?'; return; }
        await repo.borrarProyecto(p.id); await pintar();
      };
      const li = el('li', {}, el('strong', {}, p.nombre), el('span', { className: 'sub' }, ` ${new Date(p.actualizado_en).toLocaleString('es-ES')} `), abrir, borrar);
      li.style.cssText = 'display:flex;gap:.5rem;align-items:center;padding:.4rem 0;border-bottom:1px solid #ddd';
      lista.append(li);
    }
  }

  const form = el('form', {}, nombre, el('button', { type: 'submit', className: 'prim' }, 'Guardar el proyecto actual'));
  form.style.cssText = 'display:flex;gap:.5rem';
  form.onsubmit = async (e) => {
    e.preventDefault();
    const estado = window.SimcompV2?.exportar();
    if (!estado) { msg.textContent = 'La interfaz no está cargada.'; return; }
    await repo.guardarProyecto(nombre.value.trim(), estado, VERSION_MOTOR);
    msg.textContent = `Proyecto «${nombre.value.trim()}» guardado en la base local.`;
    await pintar();
  };
  const cerrar = el('button', { type: 'button' }, 'Cerrar');
  cerrar.onclick = () => dlg.close();
  const cab = el('div', {}, el('h2', {}, 'Proyectos guardados'), cerrar);
  cab.style.cssText = 'display:flex;justify-content:space-between;align-items:center';
  dlg.append(cab, lista, form, msg);
  document.body.append(dlg);
  dlg.addEventListener('close', () => { msg.textContent = ''; });
  (dlg as HTMLDialogElement & { pintar: () => Promise<void>; nombre: HTMLInputElement }).pintar = pintar;
  (dlg as unknown as { nombre: HTMLInputElement }).nombre = nombre;
  return dlg;
}

async function iniciar() {
  const repo = new RepositorioLocal(await abrirBaseLocal());
  await repo.inicializar();
  const dlg = panelProyectos(repo) as HTMLDialogElement & { pintar: () => Promise<void>; nombre: HTMLInputElement };
  window.extrasCabecera = [() => {
    const b = el('button', { type: 'button' }, 'Proyectos');
    b.onclick = async () => { dlg.nombre.value = window.SimcompV2?.nombre() ?? ''; await dlg.pintar(); dlg.showModal(); };
    return b;
  }];
  window.SimcompV2?.render();
}

iniciar().catch((e) => console.error('Base local no disponible:', e));
