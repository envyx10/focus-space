# syntax=docker/dockerfile:1
#
# Focus/Space autoalojada (en Coolify, o la imagen que publica .github/workflows/docker.yml): un solo contenedor que
# sirve la SPA, las cuentas y la encuesta (POST /api/feedback), con todo en SQLite dentro de un volumen. Netlify no usa
# este archivo.
#
# - Se construye con Bun y se ejecuta con Bun (server/index.ts usa bun:sqlite): las dos etapas son la misma
#   imagen, Debian 13 (trixie), así que nada de lo compilado en la primera choca con la glibc de la segunda.
# - La versión de Bun va clavada (1.5.0) y la imagen, fijada por
#   digest: un tag se puede volver a publicar con otro contenido. Es el digest del índice multi-arquitectura,
#   así que sirve igual en el servidor (ARM64) que en un PC x86.
# - Sin variables de build que pasar: --mode server lee .env.server, que activa las cuentas (sin Supabase, la
#   app va en modo solo local). La encuesta de ideas viene apagada: se enciende con SURVEY=1 al arrancar.
# - La primera etapa corre en la arquitectura de quien construye ($BUILDPLATFORM): lo que produce es JavaScript, igual
#   para todas, y así la imagen ARM64 no compila bajo emulación. La segunda no ejecuta nada, solo copia.
# - Las cuentas (better-auth) y los datos de cada cuenta van en el mismo SQLite. Se activan con BETTER_AUTH_SECRET
#   (y BETTER_AUTH_URL, GITHUB_*/GOOGLE_*) en las variables de entorno de Coolify: ver docs/DEPLOY.md. Sin ellas, la
#   app arranca igual que antes, en modo solo local.
# - Las ideas viven en /data/feedback.db. En Coolify, /data es un «Volume Mount» (no un bind mount: el
#   volumen nuevo hereda de la imagen que /data es del usuario `bun`, y un directorio del host sería de root).

FROM --platform=$BUILDPLATFORM oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d AS build
WORKDIR /app

# Solo el manifiesto y el lockfile: la capa de dependencias se reaprovecha mientras no cambien.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
# --mode server (.env.server) turns accounts on: this image is where their backend lives.
RUN bun run build:server
# El servidor, con better-auth dentro, en un solo archivo: la imagen final no necesita node_modules.
RUN bun build ./server/index.ts --target=bun --outfile=/app/server-bundle/index.js
# Se copia abajo como /data con dueño bun: la etapa final no ejecuta nada, así arm64 no necesita emulación.
RUN mkdir /app/empty


FROM oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d
WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080 \
    DIST_DIR=/app/dist \
    DATABASE_PATH=/data/feedback.db

# La imagen trae el usuario sin privilegios `bun` (uid 1000). Solo /data es suyo: el código y dist/ se quedan
# de root, de solo lectura para el proceso.
COPY --from=build --chown=bun:bun /app/empty /data

# El servidor empaquetado y la app compilada. El código de server/ va también para `bun server/list.ts` (las
# respuestas de la encuesta), que no tiene dependencias.
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/server-bundle/index.js ./server.js

USER bun
EXPOSE 8080

# La imagen no trae curl ni wget: se usa el fetch de Bun. /api/health también comprueba que SQLite responde.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["bun", "server.js"]
