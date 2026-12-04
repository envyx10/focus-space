# syntax=docker/dockerfile:1
#
# Focus/Space en Coolify: un solo contenedor que sirve la SPA y el endpoint de la encuesta
# (POST /api/feedback), con las ideas en SQLite dentro de un volumen. Netlify no usa este archivo.
#
# - Se construye con Bun y se ejecuta con Bun (server/index.ts usa bun:sqlite): las dos etapas son la misma
#   imagen, Debian 13 (trixie), así que nada de lo compilado en la primera choca con la glibc de la segunda.
# - La versión de Bun va clavada (1.4.4, la de desarrollo) y la imagen, fijada por
#   digest: un tag se puede volver a publicar con otro contenido. Es el digest del índice multi-arquitectura,
#   así que sirve igual en el servidor (ARM64) que en un PC x86.
# - Sin variables de build que pasar: --mode server lee .env.server, que activa la encuesta (sin Supabase, la
#   app va en modo solo local).
# - Las ideas viven en /data/feedback.db. En Coolify, /data es un «Volume Mount» (no un bind mount: el
#   volumen nuevo hereda de la imagen que /data es del usuario `bun`, y un directorio del host sería de root).

FROM oven/bun:1.4.5-slim@sha256:b780593f3e10918cbdaec3d5a08d52224b9198069a65eb47812085c2ec007643 AS build
WORKDIR /app

# Solo el manifiesto y el lockfile: la capa de dependencias se reaprovecha mientras no cambien.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
# --mode server (.env.server) turns the ideas survey on: this image is where its backend lives.
RUN bun run build:server


FROM oven/bun:1.4.5-slim@sha256:b780593f3e10918cbdaec3d5a08d52224b9198069a65eb47812085c2ec007643
WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080 \
    DIST_DIR=/app/dist \
    DATABASE_PATH=/data/feedback.db

# La imagen trae el usuario sin privilegios `bun` (uid 1000). Solo /data es suyo: el código y dist/ se quedan
# de root, de solo lectura para el proceso.
RUN mkdir -p /data && chown bun:bun /data

# El servidor no tiene dependencias (solo bun:sqlite y node:*): basta con su código y la app compilada.
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server

USER bun
EXPOSE 8080

# La imagen no trae curl ni wget: se usa el fetch de Bun. /api/health también comprueba que SQLite responde.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["bun", "server/index.ts"]
