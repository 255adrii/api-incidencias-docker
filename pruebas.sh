#!/bin/bash

# Apartado 2.1 - GET

curl -i http://localhost:8085/api/incidencias

curl -i "http://localhost:8085/api/incidencias?estado=abierta&prioridad=alta"

curl -i http://localhost:8085/api/incidencias/2

curl -i "http://localhost:8085/api/incidencias?estado=en%20curso"

# Apartado 2.2 - HEAD

curl -I http://localhost:8085/api/incidencias/2

# Apartado 2.3 - OPTIONS

curl -i -X OPTIONS http://localhost:8085/api/incidencias

curl -i -X OPTIONS http://localhost:8085/api/incidencias/1

# Apartado 2.4 - POST

curl -i -X POST http://localhost:8085/api/incidencias \
-H "Content-Type: application/json" \
-d '{"titulo":"Ordenador averiado","prioridad":"alta"}'

TOKEN=$(curl -s -X POST http://localhost:8085/api/login \
-H "Content-Type: application/json" \
-d '{"usuario":"tecnico","clave":"tecnico123"}' | jq -r .token)

curl -i -X POST http://localhost:8085/api/incidencias \
-H "Content-Type: application/json" \
-H "Authorization: Bearer $TOKEN" \
-d '{"titulo":"Ordenador averiado","prioridad":"alta"}'

curl -i http://localhost:8085/api/incidencias/4

# Apartado 2.5 - PUT y PATCH

curl -i -X PUT http://localhost:8085/api/incidencias/4 \
-H "Authorization: Bearer $TOKEN" \
-H "Content-Type: application/json" \
-d '{"titulo":"Ordenador reparado"}'

curl -i -X PUT http://localhost:8085/api/incidencias/4 \
-H "Authorization: Bearer $TOKEN" \
-H "Content-Type: application/json" \
-d '{"titulo":"Ordenador averiado","descripcion":"El ordenador no enciende","estado":"abierta","prioridad":"media"}'

curl -i -X PATCH http://localhost:8085/api/incidencias/4 \
-H "Authorization: Bearer $TOKEN" \
-H "Content-Type: application/json" \
-d '{"estado":"en curso"}'

# Apartado 2.6 - Comentarios

curl -i -X POST http://localhost:8085/api/incidencias/4/comentarios \
-H "Authorization: Bearer $TOKEN" \
-H "Content-Type: application/json" \
-d '{"texto":"Se está revisando el ordenador"}'

curl -i http://localhost:8085/api/incidencias/4/comentarios

# Apartado 2.7 - DELETE

curl -i -X DELETE http://localhost:8085/api/incidencias/4 \
-H "Authorization: Bearer $TOKEN"

TOKEN_ADMIN=$(curl -s -X POST http://localhost:8085/api/login \
-H "Content-Type: application/json" \
-d '{"usuario":"admin","clave":"admin123"}' | jq -r .token)

curl -i -X DELETE http://localhost:8085/api/incidencias/4 \
-H "Authorization: Bearer $TOKEN_ADMIN"

curl -i -X DELETE http://localhost:8085/api/incidencias/4 \
-H "Authorization: Bearer $TOKEN_ADMIN"

# Apartado 3 - Codigos de estado y errores

# 400
curl -i http://localhost:8085/api/incidencias/abc
curl -i "http://localhost:8085/api/incidencias?estado=pendiente"

# 401
curl -i -X POST http://localhost:8085/api/incidencias \
-H "Content-Type: application/json" \
-d '{"titulo":"Prueba","prioridad":"alta"}'

curl -i -X POST http://localhost:8085/api/incidencias \
-H "Content-Type: application/json" \
-H "Authorization: Bearer tokeninventado" \
-d '{"titulo":"Prueba","prioridad":"alta"}'

# 403
curl -i -X DELETE http://localhost:8085/api/incidencias/1 \
-H "Authorization: Bearer $TOKEN"

# 404
curl -i http://localhost:8085/api/incidencias/999
curl -i http://localhost:8085/api/no-existe

# 405
curl -i -X PUT http://localhost:8085/api/incidencias
curl -i -X POST http://localhost:8085/api/incidencias/1

# 406
curl -i http://localhost:8085/api/incidencias \
-H "Accept: application/xml"

# 415
curl -i -X POST http://localhost:8085/api/incidencias \
-H "Authorization: Bearer $TOKEN" \
-d "titulo=Hola"

# Comprobacion de rutas
curl -i http://localhost:8085/no-existe
curl -i http://localhost:8085/api/no-existe

# 502
docker compose stop backend
curl -i http://localhost:8085/api/incidencias
docker compose start backend

# Esperar a que el backend vuelva a estar disponible
until curl -fs http://localhost:3000/api/salud > /dev/null
do
    sleep 1
done

# Obtener de nuevo el token
TOKEN=$(curl -s -X POST http://localhost:8085/api/login \
-H "Content-Type: application/json" \
-d '{"usuario":"tecnico","clave":"tecnico123"}' | jq -r .token)

# Apartado 4.1 - Cabeceras

curl -i http://localhost:3000/api/incidencias

curl -i http://localhost:8085/api/incidencias

# Apartado 4.2 - Cache

ETAG=$(curl -s -D - -o /dev/null http://localhost:8085/api/incidencias/1 \
| grep -i etag | tr -d '\r' | cut -d' ' -f2)

curl -i -H "If-None-Match: $ETAG" http://localhost:8085/api/incidencias/1

TOKEN=$(curl -s -X POST http://localhost:8085/api/login \
-H "Content-Type: application/json" \
-d '{"usuario":"tecnico","clave":"tecnico123"}' | jq -r .token)

curl -i -X PATCH http://localhost:8085/api/incidencias/1 \
-H "Authorization: Bearer $TOKEN" \
-H "Content-Type: application/json" \
-d '{"estado":"en curso"}'

curl -i -H "If-None-Match: $ETAG" http://localhost:8085/api/incidencias/1

# Apartado 4.3 - Negociacion de contenido

curl -i http://localhost:8085/api/incidencias \
-H "Accept: text/csv"

curl -i http://localhost:8085/api/incidencias \
-H "Accept: application/xml"

# Apartado 4.4 - Compresion

curl -s -D - -o /dev/null -w "\nTamaño: %{size_download} bytes\n" \
http://localhost:8085/api/incidencias

curl -s -D - -o /dev/null -w "\nTamaño: %{size_download} bytes\n" \
-H "Accept-Encoding: gzip" \
http://localhost:8085/api/incidencias

# Apartado 4.5 - CORS

curl -i -X OPTIONS http://localhost:8085/api/incidencias \
-H "Origin: http://localhost:5500" \
-H "Access-Control-Request-Method: POST"

curl -i -X OPTIONS http://localhost:8085/api/incidencias \
-H "Origin: http://localhost:9999" \
-H "Access-Control-Request-Method: POST"
