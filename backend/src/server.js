// API REST de incidencias del departamento de informática.
//     node src/server.js      # escucha en el puerto PORT (3000 por defecto)

import express from "express";
import * as almacen from "./almacen.js";
import { login } from "./auth.js";
import rutas from "./rutas.js";

const PORT = process.env.PORT || 3000;
const ORIGEN_PERMITIDO = process.env.CORS_ORIGEN || "http://localhost:5500";

const app = express();
app.use(express.json());

// Registro de cada petición: IP que conecta, X-Forwarded-For (si viene de un proxy) y resultado
app.use((req, res, next) => {
  res.on("finish", () => {
    console.log(`${new Date().toISOString()} ip=${req.socket.remoteAddress} ` +
      `xff=${req.get("X-Forwarded-For") ?? "-"} ${req.method} ${req.originalUrl} -> ${res.statusCode}`);
  });
  next();
});

// CORS: solo se permite a una web de otro origen (CORS_ORIGEN) usar la API desde el navegador
app.use((req, res, next) => {
  if (req.get("Origin") === ORIGEN_PERMITIDO) {
    res.set("Access-Control-Allow-Origin", ORIGEN_PERMITIDO);
    res.set("Vary", "Origin");
    if (req.method === "OPTIONS" && req.get("Access-Control-Request-Method")) {
      res.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE");
      res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.set("Access-Control-Max-Age", "600");
      return res.sendStatus(204);
    }
  }
  next();
});

app.get("/api/salud", async (req, res) => {
  res.json({ estado: "ok", almacen: almacen.TIPO, incidencias: await almacen.contar() });
});

app.route("/api/login")
  .post(login)
  .all((req, res) => {
    res.set("Allow", "POST, OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    res.status(405).json({ error: "Usa POST para iniciar sesión" });
  });

app.use("/api", rutas);

app.use("/api", (req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.originalUrl}` }));

// Errores: JSON mal formado (400) y cualquier fallo inesperado (500)
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "JSON mal formado" });
  }
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor" });
});

await almacen.iniciar();
app.listen(PORT, () => console.log(`API de incidencias en el puerto ${PORT} (almacén: ${almacen.TIPO})`));
