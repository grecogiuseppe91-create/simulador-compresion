-- Esquema inicial. Portable entre SQLite (fase 1) y PostgreSQL (fase 2):
-- claves UUID en texto, fechas ISO 8601 en texto, JSON en texto, coherencia física con CHECK.
-- Las mediciones son inmutables: una corrección es una fila nueva con sustituye_a.

CREATE TABLE usuario (
  id            TEXT PRIMARY KEY,
  nombre        TEXT NOT NULL,
  organizacion  TEXT,
  rol           TEXT NOT NULL DEFAULT 'curador' CHECK (rol IN ('lector', 'contribuidor', 'curador')),
  creado_en     TEXT NOT NULL
);

CREATE TABLE material (
  id         TEXT PRIMARY KEY,
  nombre     TEXT NOT NULL UNIQUE,
  grado      TEXT,
  proveedor  TEXT,
  cas        TEXT,
  rol        TEXT NOT NULL CHECK (rol IN ('dil', 'fun', 'api', 'lub')),
  lubricante INTEGER NOT NULL DEFAULT 0 CHECK (lubricante IN (0, 1)),
  fijo       INTEGER NOT NULL DEFAULT 0 CHECK (fijo IN (0, 1)),
  creado_en  TEXT NOT NULL
);

CREATE TABLE lote (
  id            TEXT PRIMARY KEY,
  material_id   TEXT NOT NULL REFERENCES material(id),
  numero        TEXT NOT NULL,
  humedad_pct   REAL CHECK (humedad_pct IS NULL OR (humedad_pct >= 0 AND humedad_pct <= 100)),
  d50_um        REAL CHECK (d50_um IS NULL OR d50_um > 0),
  creado_en     TEXT NOT NULL
);

CREATE TABLE fuente (
  id         TEXT PRIMARY KEY,
  tipo       TEXT NOT NULL CHECK (tipo IN ('articulo', 'tesis', 'libro', 'norma', 'ensayo_propio', 'valor_orientativo')),
  cita       TEXT NOT NULL,
  doi        TEXT,
  url        TEXT,
  ubicacion  TEXT,          -- tabla o figura de origen
  licencia   TEXT,
  creado_en  TEXT NOT NULL
);

CREATE TABLE metodo (
  id                TEXT PRIMARY KEY,
  descripcion       TEXT NOT NULL,
  equipo            TEXT,
  velocidad_mm_s    REAL CHECK (velocidad_mm_s IS NULL OR velocidad_mm_s > 0),
  diametro_mm       REAL CHECK (diametro_mm IS NULL OR diametro_mm > 0),
  en_matriz         INTEGER CHECK (en_matriz IS NULL OR en_matriz IN (0, 1)),
  lubricacion_ext   INTEGER CHECK (lubricacion_ext IS NULL OR lubricacion_ext IN (0, 1)),
  creado_en         TEXT NOT NULL
);

-- Parámetros admitidos y sus límites físicos. La comprobación de rango se hace con
-- disparador para que el catálogo pueda crecer sin alterar la tabla medicion.
CREATE TABLE parametro (
  clave        TEXT PRIMARY KEY,
  descripcion  TEXT NOT NULL,
  unidad       TEXT NOT NULL,
  minimo       REAL,
  maximo       REAL
);

CREATE TABLE medicion (
  id              TEXT PRIMARY KEY,
  material_id     TEXT NOT NULL REFERENCES material(id),
  lote_id         TEXT REFERENCES lote(id),
  metodo_id       TEXT REFERENCES metodo(id),
  fuente_id       TEXT NOT NULL REFERENCES fuente(id),
  parametro       TEXT NOT NULL REFERENCES parametro(clave),
  valor           REAL NOT NULL,
  incertidumbre   REAL CHECK (incertidumbre IS NULL OR incertidumbre >= 0),  -- incertidumbre típica u (GUM)
  n               INTEGER CHECK (n IS NULL OR n >= 1),
  autor_id        TEXT NOT NULL REFERENCES usuario(id),
  estado          TEXT NOT NULL DEFAULT 'enviada' CHECK (estado IN ('enviada', 'aceptada', 'rechazada')),
  privada         INTEGER NOT NULL DEFAULT 1 CHECK (privada IN (0, 1)),
  sustituye_a     TEXT REFERENCES medicion(id),
  notas           TEXT,
  creado_en       TEXT NOT NULL
);
CREATE INDEX medicion_material_parametro ON medicion (material_id, parametro);

CREATE TRIGGER medicion_rango BEFORE INSERT ON medicion
BEGIN
  SELECT RAISE(ABORT, 'valor fuera del intervalo físico del parámetro')
  WHERE EXISTS (
    SELECT 1 FROM parametro p WHERE p.clave = NEW.parametro
      AND ((p.minimo IS NOT NULL AND NEW.valor < p.minimo) OR (p.maximo IS NOT NULL AND NEW.valor > p.maximo))
  );
END;

-- Inmutabilidad: solo puede cambiar el estado (revisión); el valor y su procedencia no.
CREATE TRIGGER medicion_inmutable BEFORE UPDATE ON medicion
WHEN NEW.valor IS NOT OLD.valor OR NEW.parametro IS NOT OLD.parametro OR NEW.material_id IS NOT OLD.material_id
  OR NEW.fuente_id IS NOT OLD.fuente_id OR NEW.autor_id IS NOT OLD.autor_id OR NEW.creado_en IS NOT OLD.creado_en
  OR NEW.incertidumbre IS NOT OLD.incertidumbre OR NEW.metodo_id IS NOT OLD.metodo_id
BEGIN
  SELECT RAISE(ABORT, 'las mediciones son inmutables: registre una corrección como medición nueva');
END;

CREATE TRIGGER medicion_no_borrar BEFORE DELETE ON medicion
BEGIN
  SELECT RAISE(ABORT, 'las mediciones no se borran: márquelas como rechazadas');
END;

CREATE TABLE fichero (
  id           TEXT PRIMARY KEY,
  medicion_id  TEXT NOT NULL REFERENCES medicion(id),
  ruta         TEXT NOT NULL,
  sha256       TEXT NOT NULL,
  creado_en    TEXT NOT NULL
);

CREATE TABLE revision (
  id           TEXT PRIMARY KEY,
  medicion_id  TEXT NOT NULL REFERENCES medicion(id),
  curador_id   TEXT NOT NULL REFERENCES usuario(id),
  decision     TEXT NOT NULL CHECK (decision IN ('aceptada', 'rechazada')),
  motivo       TEXT,
  creado_en    TEXT NOT NULL
);

-- Valor que usa el motor: derivado de las mediciones aceptadas, nunca editado a mano.
CREATE TABLE valor_biblioteca (
  material_id     TEXT NOT NULL REFERENCES material(id),
  parametro       TEXT NOT NULL REFERENCES parametro(clave),
  valor           REAL NOT NULL,
  ic95_inf        REAL,
  ic95_sup        REAL,
  metodo_agreg    TEXT NOT NULL CHECK (metodo_agreg IN ('unico', 'media', 'inversa_varianza', 'dersimonian_laird')),
  mediciones      TEXT NOT NULL,   -- JSON: lista de id de medicion usadas
  actualizado_en  TEXT NOT NULL,
  PRIMARY KEY (material_id, parametro)
);

CREATE TABLE version_biblioteca (
  numero        INTEGER PRIMARY KEY,
  sha256        TEXT NOT NULL,
  origen        TEXT NOT NULL CHECK (origen IN ('local', 'descargada')),
  notas         TEXT,
  creado_en     TEXT NOT NULL
);

-- Cola de envíos para la fase 2 (vacía mientras no haya servidor).
CREATE TABLE cola_envio (
  medicion_id  TEXT PRIMARY KEY REFERENCES medicion(id),
  intentos     INTEGER NOT NULL DEFAULT 0,
  ultimo_error TEXT,
  creado_en    TEXT NOT NULL
);

CREATE TABLE ajuste (
  clave  TEXT PRIMARY KEY,
  valor  TEXT NOT NULL
);

INSERT INTO parametro (clave, descripcion, unidad, minimo, maximo) VALUES
  ('rho',  'Densidad verdadera', 'g/cm3', 0.5, 6),
  ('PyS',  'Presión de fluencia de Heckel a baja velocidad', 'MPa', 0.1, 5000),
  ('PyF',  'Presión de fluencia de Heckel a alta velocidad', 'MPa', 0.1, 5000),
  ('s0',   'Resistencia a la tracción extrapolada a porosidad nula (Ryshkewitch-Duckworth)', 'MPa', 0, 500),
  ('b',    'Constante de Ryshkewitch-Duckworth', '-', 0, 100),
  ('E0',   'Módulo de Young a porosidad nula', 'GPa', 0, 1000),
  ('nu',   'Coeficiente de Poisson a porosidad nula (ν0)', '-', 0, 0.5),
  ('cNu',  'Pendiente de ν = ν0·(1 − cNu·ε)', '-', 0, 20),
  ('Tm',   'Temperatura de fusión', '°C', -50, 1500),
  ('DA',   'Fracción sólida en la ordenada de Heckel (D_A)', '-', 0, 1),
  ('invb', 'Parámetro 1/b de Kawakita', 'MPa', 0, 1000),
  ('a',    'Parámetro a de Kawakita', '-', 0, 1);
