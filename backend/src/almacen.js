// Almacén de incidencias en PostgreSQL.
//
// Toda la aplicación guarda y lee los datos solo a través de estas funciones, y
// siempre con await. La interfaz es idéntica a la versión en memoria: si cambia
// el esquema, este es el único fichero de la API que debería cambiar.
//
// La conexión usa las variables de entorno PGHOST, PGPORT, PGUSER, PGPASSWORD y
// PGDATABASE, que define docker-compose.yml a partir del fichero .env.
// Todos los valores llegan a SQL como parámetros ($1, $2, ...), nunca concatenados.

import pg from "pg";

export const TIPO = "postgresql";

const { Pool } = pg;
const pool = new Pool();

// Campos escribibles de una incidencia (la API ya los valida antes de llegar aquí).
const CAMPOS = ["titulo", "descripcion", "estado", "prioridad"];

// Esquema: se crea si no existe. La tabla inicializacion guarda la marca de que
// los datos de ejemplo ya se insertaron, para no duplicarlos al reiniciar.
const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS inicializacion (
    clave TEXT PRIMARY KEY
  );

  CREATE TABLE IF NOT EXISTS incidencias (
    id SERIAL PRIMARY KEY,
    titulo TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    estado TEXT NOT NULL DEFAULT 'abierta',
    prioridad TEXT NOT NULL,
    creada TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS comentarios (
    id SERIAL PRIMARY KEY,
    incidencia INTEGER NOT NULL REFERENCES incidencias(id) ON DELETE CASCADE,
    autor TEXT NOT NULL,
    texto TEXT NOT NULL,
    fecha TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;

// Mismos datos de ejemplo que tenía la versión en memoria.
const INCIDENCIAS_EJEMPLO = [
  { id: 1, titulo: "El proyector del aula 12 no enciende", descripcion: "Parpadea el piloto naranja y no da imagen.",
    estado: "abierta", prioridad: "alta", creada: "2026-12-01T08:15:00.000Z" },
  { id: 2, titulo: "Sin conexión a la wifi en la biblioteca", descripcion: "Los portátiles ven la red pero no obtienen IP.",
    estado: "en curso", prioridad: "media", creada: "2026-12-02T10:40:00.000Z" },
  { id: 3, titulo: "Cambiar el tóner de la impresora de secretaría", descripcion: "",
    estado: "resuelta", prioridad: "baja", creada: "2026-12-03T12:05:00.000Z" },
];

const COMENTARIOS_EJEMPLO = [
  { id: 1, incidencia: 1, autor: "tecnico", texto: "Pedida lámpara de repuesto.", fecha: "2026-12-01T09:00:00.000Z" },
  { id: 2, incidencia: 2, autor: "tecnico", texto: "El servidor DHCP se ha quedado sin direcciones.", fecha: "2026-12-02T11:10:00.000Z" },
];

// PostgreSQL devuelve las fechas como objetos Date; las pasamos a texto ISO,
// el mismo formato que usaba la versión en memoria, para que JSON y CSV salgan
// exactamente igual que antes.
function aIso(fila) {
  if (!fila) return fila;
  for (const campo of ["creada", "fecha"]) {
    if (fila[campo] instanceof Date) fila[campo] = fila[campo].toISOString();
  }
  return fila;
}

// Se llama una vez al arrancar, antes de aceptar peticiones:
// crea las tablas y, solo la primera vez, inserta los datos de ejemplo.
export async function iniciar() {
  await pool.query(ESQUEMA);

  const { rows } = await pool.query("SELECT 1 FROM inicializacion WHERE clave = $1", ["semilla"]);
  if (rows.length > 0) return;

  for (const i of INCIDENCIAS_EJEMPLO) {
    await pool.query(
      "INSERT INTO incidencias (id, titulo, descripcion, estado, prioridad, creada) VALUES ($1, $2, $3, $4, $5, $6)",
      [i.id, i.titulo, i.descripcion, i.estado, i.prioridad, i.creada]);
  }
  for (const c of COMENTARIOS_EJEMPLO) {
    await pool.query(
      "INSERT INTO comentarios (id, incidencia, autor, texto, fecha) VALUES ($1, $2, $3, $4, $5)",
      [c.id, c.incidencia, c.autor, c.texto, c.fecha]);
  }
  await pool.query("INSERT INTO inicializacion (clave) VALUES ($1)", ["semilla"]);

  // Insertar ids fijos no mueve la secuencia SERIAL: la situamos en el último id
  // para que la siguiente incidencia reciba el 4 y el siguiente comentario el 3.
  await pool.query("SELECT setval(pg_get_serial_sequence('incidencias', 'id'), (SELECT MAX(id) FROM incidencias))");
  await pool.query("SELECT setval(pg_get_serial_sequence('comentarios', 'id'), (SELECT MAX(id) FROM comentarios))");
}

export async function listar(filtro = {}) {
  const { rows } = await pool.query(
    `SELECT * FROM incidencias
     WHERE ($1::text IS NULL OR estado = $1)
       AND ($2::text IS NULL OR prioridad = $2)
     ORDER BY id`,
    [filtro.estado ?? null, filtro.prioridad ?? null]);
  return rows.map(aIso);
}

export async function obtener(id) {
  const { rows } = await pool.query("SELECT * FROM incidencias WHERE id = $1", [id]);
  return aIso(rows[0] ?? null);
}

export async function crear(datos) {
  const { rows } = await pool.query(
    `INSERT INTO incidencias (titulo, descripcion, estado, prioridad)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [datos.titulo, datos.descripcion, datos.estado, datos.prioridad]);
  return aIso(rows[0]);
}

// Sustituye la incidencia completa (PUT). Devuelve null si no existe.
// La fecha de creación no se toca.
export async function reemplazar(id, datos) {
  const { rows } = await pool.query(
    `UPDATE incidencias
     SET titulo = $1, descripcion = $2, estado = $3, prioridad = $4
     WHERE id = $5 RETURNING *`,
    [datos.titulo, datos.descripcion, datos.estado, datos.prioridad, id]);
  return aIso(rows[0] ?? null);
}

// Cambia solo los campos recibidos (PATCH). Devuelve null si no existe.
// Los nombres de columna salen de la lista blanca CAMPOS; los valores van en $n.
export async function actualizar(id, cambios) {
  const campos = Object.keys(cambios).filter((c) => CAMPOS.includes(c));
  if (campos.length === 0) return obtener(id);
  const sets = campos.map((c, i) => `${c} = $${i + 1}`).join(", ");
  const { rows } = await pool.query(
    `UPDATE incidencias SET ${sets} WHERE id = $${campos.length + 1} RETURNING *`,
    [...campos.map((c) => cambios[c]), id]);
  return aIso(rows[0] ?? null);
}

// Borra la incidencia y sus comentarios (en cascada). Devuelve false si no existía.
export async function borrar(id) {
  const { rowCount } = await pool.query("DELETE FROM incidencias WHERE id = $1", [id]);
  return rowCount > 0;
}

export async function listarComentarios(id) {
  const { rows } = await pool.query(
    "SELECT * FROM comentarios WHERE incidencia = $1 ORDER BY id",
    [id]);
  return rows.map(aIso);
}

export async function crearComentario(id, autor, texto) {
  const { rows } = await pool.query(
    "INSERT INTO comentarios (incidencia, autor, texto) VALUES ($1, $2, $3) RETURNING *",
    [id, autor, texto]);
  return aIso(rows[0]);
}

export async function contar() {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM incidencias");
  return rows[0].n;
}
