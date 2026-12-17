-- Proyectos del simulador: el estado completo de la interfaz (formulación, utillaje, máquina) con un nombre.
-- A diferencia de las mediciones, un proyecto es un documento de trabajo del usuario: se puede sobrescribir y borrar.
CREATE TABLE proyecto (
  id              TEXT PRIMARY KEY,
  nombre          TEXT NOT NULL,
  autor_id        TEXT NOT NULL REFERENCES usuario(id),
  estado          TEXT NOT NULL,   -- JSON del estado del simulador
  version_motor   TEXT NOT NULL,
  creado_en       TEXT NOT NULL,
  actualizado_en  TEXT NOT NULL
);
CREATE UNIQUE INDEX proyecto_autor_nombre ON proyecto (autor_id, nombre);
