# Simulador de compresión

Aplicación de escritorio (Tauri + SQLite) del simulador de compactación de comprimidos: monocapa, bicapa, tricapa y tablet-in-tablet.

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
| `src/motor/` | Motor de cálculo (`engine.js`, `defaults.js`) y su adaptador a la base |
| `tests/` | Pruebas; `ref.json` son los resultados de referencia del motor |
