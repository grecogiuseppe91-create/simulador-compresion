# Arquitectura de datos

Documento completo: https://claude.ai/artifact/9aHJ4CavnSgbcwVCSfzN1A

## Decisiones de la fase 1 que preparan la fase 2

1. **Claves UUID** (v7 para datos nuevos, v8 determinista para la biblioteca inicial): las filas creadas en equipos distintos no colisionan y la biblioteca inicial tiene los mismos identificadores en todas las instalaciones.
2. **Esquema portable**: tipos comunes a SQLite y PostgreSQL, fechas ISO 8601, `ON CONFLICT`, parámetros `$1`. Los disparadores (rango físico, inmutabilidad) están escritos para SQLite; en la fase 2 se reescriben en PL/pgSQL con la misma lógica.
3. **Campos multiusuario desde el principio**: `autor_id`, `estado`, `privada`, `sustituye_a`, tabla `revision` y `cola_envio`.
4. **Mediciones inmutables**: se corrigen con una fila nueva (`sustituye_a`); no se editan ni se borran (ALCOA+).
5. **Repositorio con adaptadores**: la interfaz no ejecuta SQL; en la fase 2 se añade un adaptador remoto.

## Valor de biblioteca

Derivado de las mediciones aceptadas no sustituidas: valor único, media (IC con t de Student), media ponderada por la inversa de la varianza o efectos aleatorios de DerSimonian y Laird (1986) si hay heterogeneidad.

## Pendiente

- Para actualizar el simulador: copiar los ficheros nuevos del artefacto a `public/`, actualizar `docs/simulador-sha256.txt` y `VERSION_MOTOR` en `src/main.ts`, y regenerar `tests/ref.json`.
- Elegir carpeta de copias (por ejemplo, una carpeta sincronizada); la base en uso no debe estar dentro de ella.
- Pantalla de biblioteca dentro del simulador y cambio de terminología («datos de caracterización del material»), pendientes de aprobación.
- Ampliar la biblioteca con materiales reales y referencias.
