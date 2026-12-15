// Inicio de sesión y permisos con tokens Bearer.
//
// POST /api/login con {"usuario": "...", "clave": "..."} devuelve un token.
// Las peticiones que modifican datos deben enviarlo en la cabecera
//     Authorization: Bearer <token>
// Los tokens se guardan en memoria: al reiniciar el backend dejan de valer.

import crypto from "node:crypto";

// Usuarios de prueba (en una aplicación real estarían en la base de datos y cifrados)
const USUARIOS = {
  tecnico: { clave: "tecnico123", rol: "tecnico" },
  admin: { clave: "admin123", rol: "admin" },
};

const tokens = new Map(); // token -> { usuario, rol }

export function login(req, res) {
  const { usuario, clave } = req.body ?? {};
  const u = USUARIOS[usuario];
  if (!u || u.clave !== clave) {
    return res.status(401).json({ error: "Usuario o clave incorrectos" });
  }
  const token = crypto.randomBytes(16).toString("hex");
  tokens.set(token, { usuario, rol: u.rol });
  res.json({ token, usuario, rol: u.rol });
}

// Middleware: exige un token válido y, si se indica, un rol concreto.
export function requiereToken(rol) {
  return (req, res, next) => {
    const cabecera = req.get("Authorization") ?? "";
    const [tipo, token] = cabecera.split(" ");
    if (tipo !== "Bearer" || !token) {
      res.set("WWW-Authenticate", 'Bearer realm="incidencias"');
      return res.status(401).json({ error: "Falta el token. Inicia sesión en POST /api/login" });
    }
    const sesion = tokens.get(token);
    if (!sesion) {
      res.set("WWW-Authenticate", 'Bearer realm="incidencias", error="invalid_token"');
      return res.status(401).json({ error: "Token no válido o caducado" });
    }
    if (rol && sesion.rol !== rol) {
      return res.status(403).json({ error: `Necesitas el rol ${rol} (tienes ${sesion.rol})` });
    }
    req.usuario = sesion.usuario;
    next();
  };
}
