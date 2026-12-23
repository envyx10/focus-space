# Despliegue con Docker (Coolify)

> ¿Solo quieres tu propia copia? Con el `docker-compose.yml` de la raíz basta (ver «Autoalojar» en el README). Usa la
> imagen `ghcr.io/envyx10/focus-space`, que `.github/workflows/docker.yml` publica con cada tag `vX.Y.Z` para
> `linux/amd64` y `linux/arm64`, con las etiquetas `X.Y.Z`, `X.Y` y `latest`. Este documento cuenta el despliegue
> propio, que construye la imagen desde el repo.

Focus/Space se publica como **un solo contenedor**: un servidor Bun pequeño (`server/`) que sirve la app
compilada (`dist/`), el endpoint de la encuesta de ideas y las **cuentas** (better-auth), con todo en **SQLite**
dentro de un volumen. Las cuentas se configuran en [SETUP.md](SETUP.md).
Es el mismo esquema que mitad y Pixela en el servidor Coolify propio (**ARM64**); la ficha del servidor está en
el repo `infra`, que es privado.

focuspace.es es este servidor. Netlify (`netlify.toml`) sigue publicando una copia sin cuentas ni encuesta en su propia
dirección, para quien ya guardaba allí sus tareas (viven en el navegador, por dirección), y la landing.

## Qué hace el servidor

| Ruta | Respuesta |
|---|---|
| `POST /api/feedback` | Solo con `SURVEY=1` (si no, 404). Guarda una idea. 403 si el `Origin` no es la propia app, 413 si pasa de 16 000 bytes, 429 si una IP manda más de 10 en 10 minutos, 400 si la idea está vacía o el JSON no vale. El honeypot `website` responde 200 sin guardar. |
| `GET /api/account/config` | `{ accounts, providers }`: si hay cuentas (hay `BETTER_AUTH_SECRET`) y qué proveedores tienen claves. |
| `/api/auth/*` | better-auth: alta, entrada y salida con email y contraseña, OAuth de GitHub y Google. Límite de 30 peticiones por minuto e IP (`X-Real-Ip`), más estricto en altas y entradas. |
| `GET/PUT/PATCH/DELETE /api/account/tasks[/:id]`, `GET/PUT /api/account/prefs` | Los datos de la cuenta de la cookie de sesión (401 sin sesión, 403 si el `Origin` no es la app al escribir). Tareas de hasta 128 000 bytes y 5000 por cuenta; ajustes de hasta 32 000 bytes. `PATCH` cambia solo los campos que recibe. |
| `GET /api/account/media`, `GET/PUT /api/account/media/{image,board}/:id` | Las imágenes y pizarras de la cuenta. Hasta 10 MB cada una y 50 MB por cuenta, 15 MB durante su primera semana (413 y 507 si se pasa). Solo entran PNG, JPEG, WebP y pizarras. `X-Rev` es la versión de la que parte quien escribe: si otra llegó antes, 409, y la app junta las dos. Lo que ninguna tarea usa se borra a los 7 días. |
| `GET /api/account/export`, `DELETE /api/account/me` | Copia de todo lo que guarda la cuenta, y borrado de la cuenta con todo (el cuerpo lleva su email para confirmarlo). |
| `GET/POST /api/account/claim` | Si al entrar con Google o GitHub la cuenta se reclamó a un registro con contraseña sin verificar que ya tenía datos: `GET` dice si queda la pregunta pendiente (`{ pending }`) y `POST { discard }` la responde; descartar borra solo las tareas y ajustes que la cuenta tenía al reclamarla. Hasta responder, el navegador no sincroniza con la cuenta. |
| `GET /api/health` | 200 mientras SQLite responde (lo usa el `HEALTHCHECK`). |
| `GET /` | La app; con `LANDING_HOME=1`, la landing. Entonces los enlaces a la app que se compartieron cuando estaba ahí (`/?mix=`, `/?tab=`, `/?survey`) van a `/app`, `/conoce` lleva aquí, y una app instalada que aún abra `/` pasa a `/app` (`landing/public/entry.js`). |
| `GET /app` | La app, siempre: es su dirección (la de instalarla, la vuelta de Google y GitHub, los accesos directos). |
| `GET /conoce` | La landing (`landing/`), que `build:server` compila en `dist/conoce`. Con `LANDING_HOME=1` redirige a `/`. |
| `GET /descargar/<instalador>` | Los instaladores de la app de escritorio que haya en `DOWNLOADS_DIR`: `focus-space-setup.exe`, `focus-space.AppImage` y `focus-space.deb` (404 si no está). Admite `Range`, para seguir una descarga cortada. `/descargar/windows` lleva al `.exe`; `/descargar` y `/descargar/linux`, a la sección de la landing. |
| cualquier otra | El archivo de `dist/` si existe; si no, `index.html` (SPA). `/assets/*` con caché de un año, el resto `no-cache` (así `version.json` y `sw.js` siempre llegan frescos). Cada archivo lleva un `ETag` de su contenido: si el navegador ya lo tiene, la respuesta es un 304 sin cuerpo (los sonidos no se vuelven a descargar). |

Todas las respuestas llevan las cabeceras de seguridad de `server/headers.ts`: las mismas que `netlify.toml`
(`server/headers.test.ts` falla si se separan).

La tabla se crea al arrancar (`server/store.ts`): `feedback(id, created_at, idea, uses, lang)`. Sin cuentas ni
IP: solo lo que la persona escribe. El límite por IP vive en memoria y no se guarda.

Las cuentas, en el mismo archivo: las tablas de better-auth (`user`, `session`, `account`, `verification`, creadas
o ampliadas al arrancar) y `user_task(user_id, id, data)` y `user_prefs(user_id, data)` (`server/userData.ts`).

Las imágenes y pizarras van aparte, en `media.db`, al lado (`server/media.ts`): pesan mucho más y tienen su propio tope,
1 GB entre todas las cuentas. Si se llena, no entran más, pero las tareas y los ajustes siguen guardándose; desde
el 80 % lo avisa en el log. Lo que ninguna tarea usa se busca y se borra cada 6 horas.

## Imagen

`Dockerfile` en la raíz: dos etapas sobre `oven/bun:1.5.0-slim` (Debian trixie) fijada por digest. La primera
hace `bun install --frozen-lockfile`, `bun run build:server` y empaqueta el servidor (con better-auth dentro) en
un solo `server.js` con `bun build`; la segunda copia `dist/`, `server.js` y `server/` (para `bun server/list.ts`),
sin `node_modules`, y corre como el usuario `bun`.

| | |
|---|---|
| Puerto | `8080` |
| Volumen | `/data` (los archivos son `/data/feedback.db` y `/data/media.db`, más `-wal` y `-shm`) |
| Healthcheck | `GET /api/health` con el `fetch` de Bun (la imagen no trae curl ni wget) |
| Arquitecturas | `linux/arm64` y `linux/amd64` |

### Variables de entorno (todas opcionales)

Las de las cuentas (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GITHUB_*`, `GOOGLE_*`) están en
[SETUP.md](SETUP.md#variables). Sin `BETTER_AUTH_SECRET` el servidor arranca igual, sin cuentas.

| Variable | Por defecto en la imagen | Para qué |
|---|---|---|
| `PORT` | `8080` | Puerto de escucha. Si lo cambias, cambia también *Ports Exposes* en Coolify. |
| `DATABASE_PATH` | `/data/feedback.db` | Archivo SQLite (encuesta y cuentas). Tiene que quedar dentro del volumen. |
| `DIST_DIR` | `/app/dist` | La app compilada. No hace falta tocarla. |
| `DOWNLOADS_DIR` | `/data/downloads` | Carpeta con los instaladores de la app de escritorio. Vacía o sin crear, no se ofrece ninguna descarga. |
| `BACKUP_DAYS` | `7` | Cuántas copias diarias de la base de datos se conservan en `/data/backups`. `0`: ninguna. |
| `TRUST_PROXY` | `1` | La IP de quien llama sale de `X-Real-Ip`, que pone el proxy (Traefik). Sin proxy delante, `0`: si no, cualquiera la inventa y se salta los límites. |
| `SURVEY` | apagada | Con `1`, la app enseña la encuesta de ideas y el servidor guarda las respuestas. **focuspace.es la necesita**: sin ella, la encuesta desaparece. |
| `LANDING_HOME` | apagada | Con `1`, la portada es la landing y la app queda en `/app`. Apagada, la app está en las dos. Se puede encender y apagar cuando se quiera: las tareas viven en el navegador por dominio, no por ruta. |

No hay variables de build que pasar: `bun run build:server` compila en modo `server`, y `.env.server` (en el
repo) deja disponibles las cuentas, que el build de Netlify oculta porque allí no hay backend. La encuesta se decide al
arrancar, con `SURVEY`, para que la imagen publicada no la enseñe a quien no la ha pedido.

### Probarla en local

```bash
docker build -t focus-space .
docker run --rm -p 8080:8080 -e SURVEY=1 -v focus-space-data:/data focus-space
# http://localhost:8080/?survey abre la encuesta
docker exec <contenedor> bun server/list.ts   # las respuestas guardadas
```

Para la imagen del servidor desde un PC x86: `docker buildx build --platform linux/arm64 -t focus-space:arm64 --load .`

Sin Docker: `bun run dev:server` (compila y sirve en :8080, con la base en `data/feedback.db`, ignorada por git)
y `bun run feedback:local` para leerla.

## Alta en Coolify (una vez)

1. **Projects → + Add**: nombre `focus-space`. Usa el entorno `production`.
2. **+ New → Private Repository (with GitHub App)** → `envyx10/focus-space`, rama `main` (o una rama `coolify`
   que se adelante a `main`, como mitad, si quieres publicar aquí sin tocar Netlify).
   - **Build Pack:** `Dockerfile` · *Base Directory* `/` · *Dockerfile Location* `/Dockerfile`.
   - **Ports Exposes:** `8080`.
3. **General → Domains:** `https://focus.<ip-del-servidor>.sslip.io` mientras no haya dominio propio (Traefik saca
   el certificado de Let's Encrypt solo).
4. **Persistent Storage → + Add → Volume Mount**: *Name* `focus-space-data`, *Destination Path* `/data`.
   Un volumen, no un *Bind Mount*: el volumen nuevo hereda de la imagen que `/data` es del usuario `bun`; un
   directorio del host sería de root y SQLite no podría escribir.
5. **Environment Variables:** las de las cuentas ([SETUP.md](SETUP.md#variables)), como *secret*. Sin ellas la
   app funciona en modo solo local. Y `SURVEY=1` si quieres la encuesta de ideas.
6. **Healthcheck:** no hace falta activarlo en Coolify; usa el `HEALTHCHECK` de la imagen. Si lo activas:
   path `/api/health`, puerto `8080`.
7. **Advanced:** deja activada la compresión gzip (Traefik comprime; el servidor no).
8. **Deploy**. El build tarda unos minutos en el servidor.
9. Copia el uuid de la app (en la URL del panel) en `FOCUS_SPACE_APP_UUID` de tu `.env.local` (ver abajo).

### Comprobar

```bash
curl -s https://<dominio>/api/health      # {"ok":true}
curl -sI https://<dominio>/tasks | grep -i content-security-policy
```

Con `SURVEY=1`, en el navegador `/?survey`: enviar una idea y verla con `bun run feedback`.

## Leer las ideas

```bash
bun run feedback            # producción: ssh + docker exec … bun server/list.ts
bun run feedback -- --json  # filas en crudo
```

Necesita dos valores en `.env.local` (ignorado por git; Bun lo carga solo), que no van en el repo:

```env
FOCUS_SPACE_SSH=<alias de ~/.ssh/config o usuario@host del servidor>
FOCUS_SPACE_APP_UUID=<uuid de la app en Coolify>
```

El contenedor se busca por el uuid de la app, porque su nombre cambia en cada despliegue (`<uuid>-<timestamp>`).

## Subir los instaladores de la app de escritorio

La app de escritorio vive en otro repo, privado, cuyo CI deja los instaladores como artefactos. Con los dos valores de
`.env.local` de arriba:

```bash
gh run download <id> -R envyx10/focus-space-desktop -D instaladores
bun run desktop:upload instaladores
```

Los deja en `/data/downloads`, dentro del volumen, con nombres que no cambian de una versión a otra; aparecen al
momento, sin desplegar ni reiniciar. Mientras se sube uno, el anterior sigue disponible. Para retirar una descarga, basta con
borrar su archivo.

La landing se entera por una etiqueta que el servidor añade a su página,
`<meta name="focus-space-downloads" content="focus-space-setup.exe 28032028, …">`: qué instaladores hay y cuántos bytes ocupan. Con ella
enseña los botones de los que estén, con su tamaño; sin ninguno, dice que la app llegará pronto.

## Copias

Cada día, el servidor deja una copia completa (cuentas, tareas y encuesta) en `/data/backups/AAAA-MM-DD.db` y conserva
las últimas 7 (`BACKUP_DAYS`; con `0` no hace ninguna). Se hacen con `VACUUM INTO`: son archivos SQLite enteros, sin
parar la app. Están en el mismo volumen, así que protegen de un error o de un archivo dañado, no de perder el disco:
para eso está el backup diario del disco de Hetzner. Quien borra su cuenta desaparece de ellas en 7 días.

De `media.db` se guardan las 2 últimas, en `/data/backups-media`. En el peor caso, con todo lleno, el volumen ocuparía
unos 19 GB: 2 GB de cuentas más sus 7 copias, y 1 GB de imágenes y pizarras más sus 2 copias.

Para restaurar una, con la app **parada** en Coolify y desde el servidor:

```bash
V=$(docker volume ls -q | grep focus-space-data)
docker run --rm -v $V:/data oven/bun:1.5.0-slim sh -c \
  'cd /data && rm -f feedback.db-wal feedback.db-shm && cp backups/AAAA-MM-DD.db feedback.db && chown bun:bun feedback.db'
```

y arrancarla de nuevo. Para `media.db` es igual, con `backups-media/` y sus propios nombres. Para sacar una del servidor, `docker cp <contenedor>:/data/backups/AAAA-MM-DD.db .`

## Despliegues siguientes

Automáticos al hacer push a la rama elegida (si *Auto Deploy* está activado) o con **Deploy** en el panel. El
volumen se conserva entre despliegues; las tablas solo se crean si no existen. Las cuentas también viven en ese
volumen: su copia diaria es la del disco de Hetzner.
