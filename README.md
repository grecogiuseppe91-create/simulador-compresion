# Simulador de compresión

Aplicación de escritorio (Tauri + SQLite) del simulador de compactación de comprimidos: monocapa, bicapa, tricapa y tablet-in-tablet.

La interfaz es el simulador completo publicado (versión 1797002544-aba1), con sus ficheros sin modificar en `public/` (sumas SHA-256 en `docs/simulador-sha256.txt`). La aplicación añade por debajo una base SQLite local, el botón «Proyectos» para guardar y abrir formulaciones con nombre, y el diálogo «Guardar como» para los informes Word y Excel. Funciona sin conexión: JSZip y la tipografía van incluidos.

Fase 1: un usuario, sin servidor. Los datos (biblioteca de materiales, mediciones, fuentes) se guardan en una base SQLite local y la biblioteca se actualiza importando instantáneas versionadas con SHA-256. El diseño está preparado para la fase 2 (multiusuario con PostgreSQL); véase [docs/arquitectura.md](docs/arquitectura.md).

## Desarrollo

```sh
npm install
npm test            # pruebas de la base y del motor (Node 22, node:sqlite)
npm run tauri dev   # aplicación en modo desarrollo
npm run tauri build # instaladores
```

Requisitos: Node 22, Rust estable y los [requisitos de Tauri](https://tauri.app/start/prerequisites/) de cada sistema.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `src/db/migraciones/` | Esquema SQL portable SQLite–PostgreSQL |
| `src/db/repositorio.ts` | Capa de repositorio: única vía de acceso a los datos |
| `src/db/agregacion.ts` | Síntesis de mediciones (inversa de la varianza, DerSimonian-Laird) |
| `src/db/semilla.ts` | Biblioteca inicial con la procedencia de cada valor |
| `public/` | Simulador completo (14 ficheros del artefacto) y `escritorio-previo.js`, el puente síncrono |
| `src/main.ts` | Puente con la base: siembra, caché de biblioteca, proyectos y guardado de archivos |
| `src/motor/adaptador.ts` | Acceso al motor desde las pruebas |
| `tests/` | Pruebas; `ref.json` son los resultados de referencia del motor |
