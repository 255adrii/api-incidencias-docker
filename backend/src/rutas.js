// Rutas de la API REST de incidencias: /api/incidencias, /api/incidencias/:id
// y /api/incidencias/:id/comentarios.

import { Router } from "express";
import * as almacen from "./almacen.js";
import { requiereToken } from "./auth.js";

export const ESTADOS = ["abierta", "en curso", "resuelta"];
export const PRIORIDADES = ["baja", "media", "alta"];
const CAMPOS = ["titulo", "descripcion", "estado", "prioridad"];

const rutas = Router();

// ---------------------------------------------------------------- utilidades

// Responde a OPTIONS con la lista de métodos y a cualquier otro método no previsto con 405.
function metodos(permitidos) {
  return (req, res) => {
    res.set("Allow", permitidos);
    if (req.method === "OPTIONS") return res.sendStatus(204);
    res.status(405).json({ error: `Método ${req.method} no permitido en ${req.originalUrl}` });
  };
}

// Las peticiones con cuerpo deben enviar JSON.
function soloJson(req, res, next) {
  if (!req.is("application/json")) {
    return res.status(415).json({ error: "El cuerpo debe ser JSON (Content-Type: application/json)" });
  }
  next();
}

// Comprueba el id de la URL y carga la incidencia en req.incidencia.
async function cargar(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: "El id debe ser un número entero positivo" });
  }
  const incidencia = await almacen.obtener(id);
  if (!incidencia) {
    return res.status(404).json({ error: `No existe la incidencia ${id}` });
  }
  req.incidencia = incidencia;
  next();
}

// Valida los campos recibidos; obligatorios = campos que deben venir (todos en PUT).
function validar(datos, obligatorios) {
  if (typeof datos !== "object" || datos === null || Array.isArray(datos)) return "El cuerpo debe ser un objeto JSON";
  for (const campo of Object.keys(datos)) {
    if (!CAMPOS.includes(campo)) return `Campo no permitido: ${campo}`;
  }
  for (const campo of obligatorios) {
    if (datos[campo] === undefined) return `Falta el campo obligatorio: ${campo}`;
  }
  if (datos.titulo !== undefined && (typeof datos.titulo !== "string" || datos.titulo.trim() === "")) {
    return "El título no puede estar vacío";
  }
  if (datos.descripcion !== undefined && typeof datos.descripcion !== "string") return "La descripción debe ser texto";
  if (datos.estado !== undefined && !ESTADOS.includes(datos.estado)) return `Estado no válido. Valores: ${ESTADOS.join(", ")}`;
  if (datos.prioridad !== undefined && !PRIORIDADES.includes(datos.prioridad)) return `Prioridad no válida. Valores: ${PRIORIDADES.join(", ")}`;
  return null;
}

function aCsv(lista) {
  const celda = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const filas = lista.map((i) => ["id", "titulo", "estado", "prioridad", "creada"].map((c) => celda(i[c])).join(","));
  return ["id,titulo,estado,prioridad,creada", ...filas].join("\n") + "\n";
}

// ---------------------------------------------------------------- /api/incidencias

rutas.route("/incidencias")
  .get(async (req, res) => {
    const { estado, prioridad } = req.query;
    if (estado && !ESTADOS.includes(estado)) return res.status(400).json({ error: `Estado no válido. Valores: ${ESTADOS.join(", ")}` });
    if (prioridad && !PRIORIDADES.includes(prioridad)) return res.status(400).json({ error: `Prioridad no válida. Valores: ${PRIORIDADES.join(", ")}` });
    const lista = await almacen.listar({ estado, prioridad });
    res.set("Cache-Control", "no-cache");
    // Negociación de contenido: JSON (por defecto) o CSV según la cabecera Accept
    res.format({
      "application/json": () => res.json(lista),
      "text/csv": () => res.type("text/csv").send(aCsv(lista)),
      default: () => res.status(406).json({ error: "Formatos disponibles: application/json, text/csv" }),
    });
  })
  .post(requiereToken(), soloJson, async (req, res) => {
    const error = validar(req.body, ["titulo", "prioridad"]);
    if (error) return res.status(400).json({ error });
    const nueva = await almacen.crear({
      titulo: req.body.titulo.trim(),
      descripcion: req.body.descripcion ?? "",
      estado: req.body.estado ?? "abierta",
      prioridad: req.body.prioridad,
    });
    res.status(201).location(`/api/incidencias/${nueva.id}`).json(nueva);
  })
  .all(metodos("GET, HEAD, POST, OPTIONS"));

// ---------------------------------------------------------------- /api/incidencias/:id

rutas.route("/incidencias/:id")
  .get(cargar, (req, res) => {
    res.set("Cache-Control", "no-cache");
    res.json(req.incidencia);
  })
  .put(requiereToken(), soloJson, cargar, async (req, res) => {
    const error = validar(req.body, CAMPOS);
    if (error) return res.status(400).json({ error });
    res.json(await almacen.reemplazar(req.incidencia.id, req.body));
  })
  .patch(requiereToken(), soloJson, cargar, async (req, res) => {
    const error = validar(req.body, []);
    if (error) return res.status(400).json({ error });
    if (Object.keys(req.body).length === 0) return res.status(400).json({ error: "No hay ningún campo que cambiar" });
    res.json(await almacen.actualizar(req.incidencia.id, req.body));
  })
  .delete(requiereToken("admin"), cargar, async (req, res) => {
    await almacen.borrar(req.incidencia.id);
    res.sendStatus(204);
  })
  .all(metodos("GET, HEAD, PUT, PATCH, DELETE, OPTIONS"));

// ---------------------------------------------------------------- /api/incidencias/:id/comentarios

rutas.route("/incidencias/:id/comentarios")
  .get(cargar, async (req, res) => {
    res.json(await almacen.listarComentarios(req.incidencia.id));
  })
  .post(requiereToken(), soloJson, cargar, async (req, res) => {
    const texto = req.body?.texto;
    if (typeof texto !== "string" || texto.trim() === "") return res.status(400).json({ error: "Falta el campo texto" });
    res.status(201).json(await almacen.crearComentario(req.incidencia.id, req.usuario, texto.trim()));
  })
  .all(metodos("GET, HEAD, POST, OPTIONS"));

export default rutas;
