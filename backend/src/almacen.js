// Almacén de incidencias EN MEMORIA.
//
// Toda la aplicación guarda y lee los datos solo a través de estas funciones, y
// siempre con await. Si cambias dónde se guardan los datos (por ejemplo, a una
// base de datos), este es el único fichero de la API que debería cambiar.
//
// Problema: al reiniciar el contenedor se pierde todo lo creado.

export const TIPO = "memoria";

let siguienteId = 4;
let siguienteComentario = 3;

const incidencias = [
  { id: 1, titulo: "El proyector del aula 12 no enciende", descripcion: "Parpadea el piloto naranja y no da imagen.",
    estado: "abierta", prioridad: "alta", creada: "2026-12-01T08:15:00.000Z" },
  { id: 2, titulo: "Sin conexión a la wifi en la biblioteca", descripcion: "Los portátiles ven la red pero no obtienen IP.",
    estado: "en curso", prioridad: "media", creada: "2026-12-02T10:40:00.000Z" },
  { id: 3, titulo: "Cambiar el tóner de la impresora de secretaría", descripcion: "",
    estado: "resuelta", prioridad: "baja", creada: "2026-12-03T12:05:00.000Z" },
];

const comentarios = [
  { id: 1, incidencia: 1, autor: "tecnico", texto: "Pedida lámpara de repuesto.", fecha: "2026-12-01T09:00:00.000Z" },
  { id: 2, incidencia: 2, autor: "tecnico", texto: "El servidor DHCP se ha quedado sin direcciones.", fecha: "2026-12-02T11:10:00.000Z" },
];

// Se llama una vez al arrancar, antes de aceptar peticiones. En memoria no hay nada que preparar.
export async function iniciar() {}

export async function listar(filtro = {}) {
  return incidencias.filter((i) =>
    (!filtro.estado || i.estado === filtro.estado) &&
    (!filtro.prioridad || i.prioridad === filtro.prioridad));
}

export async function obtener(id) {
  return incidencias.find((i) => i.id === id) ?? null;
}

export async function crear(datos) {
  const nueva = { id: siguienteId++, ...datos, creada: new Date().toISOString() };
  incidencias.push(nueva);
  return nueva;
}

// Sustituye la incidencia completa (PUT). Devuelve null si no existe.
export async function reemplazar(id, datos) {
  const i = incidencias.findIndex((x) => x.id === id);
  if (i === -1) return null;
  incidencias[i] = { id, ...datos, creada: incidencias[i].creada };
  return incidencias[i];
}

// Cambia solo los campos recibidos (PATCH). Devuelve null si no existe.
export async function actualizar(id, cambios) {
  const actual = incidencias.find((x) => x.id === id);
  if (!actual) return null;
  Object.assign(actual, cambios);
  return actual;
}

// Borra la incidencia y sus comentarios. Devuelve false si no existía.
export async function borrar(id) {
  const i = incidencias.findIndex((x) => x.id === id);
  if (i === -1) return false;
  incidencias.splice(i, 1);
  for (let c = comentarios.length - 1; c >= 0; c--) {
    if (comentarios[c].incidencia === id) comentarios.splice(c, 1);
  }
  return true;
}

export async function listarComentarios(id) {
  return comentarios.filter((c) => c.incidencia === id);
}

export async function crearComentario(id, autor, texto) {
  const nuevo = { id: siguienteComentario++, incidencia: id, autor, texto, fecha: new Date().toISOString() };
  comentarios.push(nuevo);
  return nuevo;
}

export async function contar() {
  return incidencias.length;
}
