# Registro de prompts de OpenCode

| Nº | Prompt (resumido) | Qué hizo el agente | Qué corregí yo |
|---|---|---|---|
| 1 | Analizar la arquitectura y explicar dónde se almacenan los datos. | Explicó los archivos, la comunicación entre contenedores y el almacenamiento en memoria. | Aclaré que el backend también publica el puerto 3000. |
| 2 | Elaborar un plan para migrar el almacenamiento a PostgreSQL. | Propuso incorporar PostgreSQL, modificar almacen.js y utilizar consultas parametrizadas. | Revisé el plan antes de pasar al modo Build. |
| 3 | Implementar el plan manteniendo la interfaz y la inicialización de los datos. | Modificó docker-compose.yml, almacen.js, package.json y .gitignore, y preparó .env. | Solicité que los datos iniciales solo se insertasen una vez y que los identificadores funcionasen correctamente. |
| 4 | Sin prompt adicional. Corrección manual del despliegue. | No intervino el agente. | Detecté mediante los logs un error de autenticación en PostgreSQL y actualicé la contraseña para que coincidiera con .env. |
