# Cuentas: puesta en marcha

La app funciona sin nada de esto (modo solo local, todo en el navegador). Las cuentas solo existen en el build
autoalojado (`bun run build:server`, la imagen Docker de [DEPLOY.md](DEPLOY.md)): el servidor Bun guarda las
cuentas y sus datos en el mismo SQLite que la encuesta, con [better-auth](https://www.better-auth.com). El build
de Netlify no tiene servidor y no las muestra.

## Qué hace

- **Email y contraseña** (mínimo 8 caracteres). No hay verificación de email ni «olvidé mi contraseña»: haría
  falta un servicio de envío de correo (SMTP), que todavía no está conectado.
- **GitHub y Google**, cada uno en cuanto sus dos variables están puestas. Los botones salen solos: la página
  pregunta a `/api/account/config` al cargar, así que no hace falta recompilar.
- Al crear la cuenta o entrar, lo que ya había en el navegador **se sube a la cuenta**: las tareas se fusionan con
  las de la cuenta, y los ajustes y mezclas pasan tal cual si la cuenta no tenía; si ya tenía, mandan los de la
  cuenta, pero las mezclas guardadas de este navegador que le falten se añaden. Las imágenes pegadas en las
  descripciones siguen en el navegador donde se pegaron.
- Con sesión, cada cambio se guarda en el servidor. Lo que suena en ese momento (volúmenes, variantes, silencio)
  es de cada dispositivo y no se sincroniza.
- Entrar con GitHub/Google demuestra de quién es un email. Si ya había una cuenta con esa dirección sin demostrar
  (hecha con contraseña, por ejemplo), pasa a su dueño: se borran la contraseña y las sesiones que tuviera, y la app
  le pregunta si conserva lo que había dentro.
- Si GitHub/Google dice que el email **no** está verificado, no se entra: podría ser el de otra persona.
- No se guardan los tokens de GitHub/Google: solo hacen falta durante la entrada.
- Límites por cuenta: 5000 tareas y 8 MB. La base de datos entera no pasa de 2 GB (`MAX_DB_BYTES` en
  `server/userData.ts`): a partir de ahí se puede leer y borrar, pero no añadir.

## Variables

En Coolify (**Environment Variables** de la app, marcadas como *secret*) y, para probar en local, en un `.env` en
la raíz (ignorado por git; Bun lo carga solo). Nunca en el repo.

| Variable | Valor | Para qué |
|---|---|---|
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` | Firma las sesiones. **Sin ella no hay cuentas.** Si cambia, todos tienen que volver a entrar. |
| `BETTER_AUTH_URL` | `https://focuspace.es` (local: `http://localhost:8080`) | El origen público: las cookies, las URLs de vuelta de OAuth y la comprobación de `Origin` salen de aquí. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | de la OAuth App de GitHub | «Continuar con GitHub». |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | del cliente OAuth de Google Cloud | «Continuar con Google». |

Tras cambiarlas en Coolify, **Restart** (o **Redeploy**). Las tablas de better-auth (`user`, `session`, `account`,
`verification`) y las de los datos (`user_task`, `user_prefs`) se crean solas al arrancar.

## GitHub

GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**. Una sola OAuth App sirve para producción y
local: admite varias URL de vuelta (hasta 10).

| Campo | Valor |
|---|---|
| Application name | Focus/Space |
| Homepage URL | `https://focuspace.es` |
| Authorization callback URLs | `https://focuspace.es/api/auth/callback/github` y `http://localhost:8080/api/auth/callback/github` |

Copia el **Client ID** y genera un **Client secret** (solo se ve una vez) en las variables de arriba.

## Google

Google Cloud Console → un proyecto → **APIs y servicios**:

1. **Pantalla de consentimiento de OAuth** (Google Auth Platform → *Branding*): nombre Focus/Space, email de
   soporte, dominio autorizado `focuspace.es`. Ámbitos: solo `email`, `profile` y `openid` (no necesitan revisión).
2. **Clientes → Crear cliente**: tipo *Aplicación web*.
   - Orígenes de JavaScript autorizados: `https://focuspace.es` y `http://localhost:8080`.
   - URIs de redirección autorizados: `https://focuspace.es/api/auth/callback/google` y
     `http://localhost:8080/api/auth/callback/google`.
3. **Audiencia → Publicar la app** (*En producción*). Mientras esté *En pruebas*, solo los usuarios de prueba
   listados pueden entrar. Para publicar, *Branding* pide un enlace a la política de privacidad **en un dominio
   autorizado**: usa `https://focuspace.es/privacy` (la sirve `public/privacy.html`); un enlace a GitHub no vale.

Copia el **ID de cliente** y el **secreto** en las variables de arriba. Google solo enseña el secreto al crear el
cliente; si se pierde, crea otro secreto en el cliente.

## Probar en local

```bash
# .env con BETTER_AUTH_SECRET y BETTER_AUTH_URL=http://localhost:8080 (y las mismas claves de GitHub/Google)
bun run dev:server   # compila en modo server y sirve en http://localhost:8080
```

El menú **Entrar** (arriba a la derecha; en el móvil, el primer grupo de **Ajustes**) permite crear la cuenta.
`bun run dev` (Vite, :5173) no tiene servidor detrás y va en modo solo local.
