<div align="center">

<img src="docs/media/logo.svg" alt="" width="72" height="72" />

# Focus/Space

<img src="docs/media/demo-es.webp" alt="Una sesión de 12 segundos con tareas de ejemplo y un Pomodoro en marcha: la esfera de partículas está en reposo, se deshace en ondas al subir la lluvia, el fuego y el teclado en el mezclador, y después el modo focus llena la pantalla con el reloj" width="100%" />

### Una sala tranquila para concentrarte, en una pestaña del navegador.

Tareas con notas enriquecidas, temporizador Pomodoro, un mezclador de sonidos ambientales, una radio y una esfera de partículas que se mueve con tus sonidos ambientales.<br />
Todo en una sola pantalla. Sin cuenta, sin configurar nada.

<br />

[![Licencia: AGPL-3.0](https://img.shields.io/badge/c%C3%B3digo-AGPL--3.0-ff4b1f?style=flat-square)](#créditos-y-licencias)
[![Sonidos: CC0](https://img.shields.io/badge/sonidos-CC0-ff4b1f?style=flat-square)](public/sounds/CREDITS.md)
[![React 19 · Three.js](https://img.shields.io/badge/React%2019%20%C2%B7%20Three.js-0b0b0b?style=flat-square&logo=threedotjs&logoColor=white)](#tecnologías)
[![Imagen Docker en GHCR](https://img.shields.io/badge/docker-ghcr.io%2Fenvyx10%2Ffocus--space-ff4b1f?style=flat-square&logo=docker&logoColor=white)](https://github.com/envyx10/focus-space/pkgs/container/focus-space)
[![Español e inglés](https://img.shields.io/badge/ES%20%C2%B7%20EN-biling%C3%BCe-0b0b0b?style=flat-square)](#los-detalles)

<a href="https://focuspace.es"><img src="https://img.shields.io/badge/Pru%C3%A9balo_ya-focuspace.es-a78bfa?style=for-the-badge" alt="Pruébalo ya en focuspace.es" /></a>

<sub>Gratis, en tu navegador, sin instalar nada.</sub>

[English](README.md) · **Español**

<sub>[La idea](#la-idea) · [Funciones](#funciones) · [Alternativas](#alternativas) · [Autoalojar](#autoalojar) · [Inicio rápido](#inicio-rápido) · [Cómo funciona](#cómo-funciona) · [Contribuir](#contribuir)</sub>

<br />

<img src="docs/media/hero-es.webp" alt="Focus/Space en escritorio: una lista de tareas con una de prioridad alta marcada como ahora, un Pomodoro en marcha a 24:39 sobre la esfera de partículas y una mezcla de lluvia, fuego y teclado junto a la radio lofi" width="100%" />

<sub>Una sesión en marcha: tareas a la izquierda, reloj y esfera en el centro, mezclador y radio abajo.</sub>

</div>

<br />

## La idea

La mayoría de apps de concentración son un simple temporizador o un panel lleno de ajustes. Focus/Space está en medio. Pone **todo lo que necesitas para empezar una sesión en una sola pantalla**, y es lo bastante tranquila para dejarla abierta todo el día en un segundo monitor.

Abres la pestaña, eliges en qué vas a trabajar, arrancas el reloj y subes un poco la lluvia. Esa es toda la rutina.

<table>
  <tr>
    <td width="33%" valign="top">
      <b>Una sola pantalla</b><br />
      <sub>Temporizador, tareas, sonido y radio comparten una vista. Nada de menús antes de empezar.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Sin registrarte</b><br />
      <sub>Funciona al momento y guarda en tu navegador. Sin cuenta, sin correo, sin contraseña.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Hecha para quedarse abierta</b><br />
      <sub>Oscura, silenciosa y exacta: el temporizador sobrevive a una recarga y no se desfasa en segundo plano.</sub>
    </td>
  </tr>
</table>

<br />

<a id="funciones"></a>

<sub>01 — TEMPORIZADOR</sub>

## Tres formas de medir el tiempo

Un reloj grande ocupa el centro de la pantalla. Cambia entre sus tres modos con un clic.

| Modo | Qué hace |
|---|---|
| **Hora** | Muestra la hora local, grande y legible desde el otro lado de la habitación. |
| **Pomodoro** | 25 / 5 con un descanso largo cada 4. Ritmos de 50 / 10 y 90 / 20, o tus propias duraciones. |
| **Libre** | Una cuenta atrás sencilla de 1 a 240 minutos. |

- **Tú mandas.** Añade 5 minutos, salta una fase o evita que la siguiente empiece sola.
- **A prueba de recargas.** La fase en marcha se guarda con su hora de fin, así que cerrar la pestaña no la pierde.
- **Avisos a tu medida.** Cuenta atrás en el título de la pestaña, notificación del navegador opcional y un sonido con volumen propio, hasta *apagado*.
- **Estadísticas.** Tiempo de foco hoy y en los últimos 7 días, y tu racha actual.

<div align="center">
<img src="docs/media/calm-es.webp" alt="La vista Hora con la hora local en la tipografía Suiza y el modo calma activado: sin esfera ni grano detrás de los dígitos" width="100%" />
<br /><sub><b>Vista Hora con el modo calma activado.</b> La esfera y el grano de película se apartan para una pantalla aún más tranquila.</sub>
</div>

<br />

<sub>02 — TAREAS</sub>

## Una lista corta, siempre a la vista

<div align="center">
<img src="docs/media/tasks-es.webp" alt="Una tarea abierta a pantalla completa: la lista a la izquierda y, a la derecha, su descripción con un título, una checklist, una cita y un bloque de código, más los botones de prioridad y la acción de marcar como hecha" width="100%" />
<br /><sub>Al pulsar una tarea se abre a pantalla completa con su descripción.</sub>
</div>

<br />

<p>Apunta lo que vas a hacer y marca una tarea como <b>activa</b>. Te acompaña bajo el reloj, para que sepas siempre para qué es esta sesión.</p>
<ul>
  <li>Añade, renombra (<kbd>✎</kbd>), completa y borra. Ponles <b>prioridad</b> (alta, media, baja) y ordénalas por ella.</li>
  <li><b>Pulsa una tarea para abrirla</b> a pantalla completa, con su <b>descripción</b>: un pequeño documento que escribes sobre la marcha, al estilo Notion. Selecciona texto para darle formato, escribe <kbd>/</kbd> para títulos, listas de tareas, citas, código o un separador, y pega o arrastra <b>imágenes</b>. Pliega la lista para que ocupe toda la pantalla.</li>
  <li><b>Deshaz</b> un borrado con el botón o con <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Z</kbd>.</li>
  <li><kbd>Retroceso</kbd> en la caja vacía de nueva tarea borra la última.</li>
  <li>Limpia las completadas, <b>exporta</b> a Word, página web o JSON, e <b>importa</b> esos formatos o una lista de texto (una por línea; sirven los <code>- [x]</code>).</li>
  <li>Todo, también las imágenes pegadas, se queda en tu navegador.</li>
</ul>

<div align="center">
<img src="docs/media/board-es.webp" alt="La pizarra de una tarea a pantalla completa: tres cajas dibujadas a mano unidas con flechas, Portada, Demo en vivo y Registro, una flecha discontinua con una pregunta, las herramientas de dibujo arriba y el reloj en marcha en la cabecera" width="100%" />
<br /><sub><b>Una pizarra por tarea.</b> Pulsa <kbd>D</kbd> o ábrela desde la tarea: dibuja, pon formas, flechas y texto con <a href="https://excalidraw.com">Excalidraw</a>, expórtala en PNG o SVG, o añade una imagen suya a la descripción de la tarea. El reloj y el sonido siguen a la vista. Se guarda solo en este navegador: no se sincroniza con la cuenta y no va en las tareas exportadas.</sub>
</div>

<br />

<sub>03 — SONIDO</sub>

## Tu propio fondo, mezclado a mano

Cinco cuadrados que puedes superponer, cada uno con el canal que elijas entre 20 (naturaleza, lugares, ciudad, objetos, ruido, frecuencias, meditación y más), casi todos con varias grabaciones reales. Pulsa el nombre de un canal para cambiarlo. A su lado, una radio con volumen propio.

<div align="center">
<img src="docs/media/mixer-es.webp" alt="La pantalla completa con el selector de canales del mezclador abierto sobre el primer cuadrado: lluvia, fuego, café, viento, teclado, agua, noche, pájaros, truenos, ruido, viaje, drone, papel, ASMR, migraña, frecuencias y espacial" width="100%" />
</div>

<br />

<table>
  <tr>
    <td width="50%" valign="top">
      <b>Mezclador de ambientes</b>
      <ul>
        <li><b>Lluvia</b> (suave, ventana, tormenta, tienda, tejado de chapa), <b>fuego</b> (hoguera, chimenea), <b>café</b> (cafetería, biblioteca, oficina, cowork, terraza), <b>viento</b> (suave, bosque) y <b>teclado</b> grabado con interruptores Cherry MX Blue, Brown y Red.</li>
        <li><b>Generados en el navegador</b>: sonidos suaves y oscuros para la migraña (ruido profundo, oleaje lento, zumbido cálido), <b>frecuencias</b> (binaurales alfa, theta, delta y beta, 432 y 528 Hz) y sonidos <b>espaciales</b> que se mueven a tu alrededor (órbita, campanas, vaivén). Los binaurales y los espaciales necesitan auriculares. Son para estar más cómodo, no un tratamiento médico.</li>
        <li><b>De un sitio a otro</b>: una cascada, búhos y ranas, el coche, el barco o el metro, la <b>ciudad</b> de noche y <b>objetos</b> como un reloj de pared, un ventilador, una lavadora o una máquina de escribir.</li>
        <li><b>Meditación</b>: un cuenco tibetano grabado, y gong, tingsha y campanitas generados en el navegador, que suenan de vez en cuando con silencio entre golpes.</li>
        <li>Mezcla con un clic, arrastrando, con la rueda del ratón o con las flechas.</li>
        <li><b>Guarda mezclas</b> con nombre y cambia entre ellas desde la estrella junto al mezclador, o <b>comparte una con un enlace</b>: quien lo abra puede aplicarla o guardarla.</li>
        <li><b>Silencia todo</b> con <kbd>M</kbd>. La cabecera indica cuándo el sonido está apagado.</li>
        <li><b>Temporizador de apagado</b>: pasados entre 15 y 90 minutos, el ambiente y la radio bajan hasta el silencio. Tu mezcla no cambia.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <b>Radio</b>
      <ul>
        <li><b>Dieciséis emisoras en directo</b>: beats para estudiar de madrugada, lofi jazz de cafetería, café con lluvia, lofi gamer, piano Disney, city pop de los 80, R&amp;B tranquilo, synthwave, rap y música zen para meditar y hacer yoga.</li>
        <li>Volumen propio, independiente de la mezcla ambiental.</li>
        <li>Si un directo se cae, la radio salta sola a la siguiente emisora.</li>
      </ul>
    </td>
  </tr>
</table>

<br />

<sub>04 — MODO FOCUS</sub>

## Todo lo demás desaparece

Pulsa <kbd>F</kbd> y la interfaz se retira. El reloj crece hasta llenar la pantalla, el navegador pasa a pantalla completa y tu lista de tareas se queda a un lado como una columna discreta de solo lectura. <kbd>Esc</kbd> lo devuelve todo.

<div align="center">
<img src="docs/media/focus-es.webp" alt="Modo focus: una cuenta atrás enorme a 24:39 llena la pantalla con la esfera de partículas detrás y una lista de solo lectura con cuatro tareas pendientes a la derecha" width="100%" />
</div>

**La esfera.** Detrás del reloj, una esfera de Three.js con 65.536 partículas (32.400 en dispositivos táctiles y en ordenadores con 4 núcleos o menos) se simula por completo en la GPU. Sigue en directo el nivel de cada canal ambiental, así que la pantalla respira con los sonidos que mezclas. La radio suena dentro de un reproductor de YouTube cuyo audio no se puede analizar, así que no mueve la esfera. Pasa el ratón (o el dedo) por encima y las partículas se apartan como el agua, iluminadas con tu color de acento, y luego vuelven a su sitio.

<br />

<sub>05 — PERSONALIZACIÓN</sub>

## Haz tuya la sala

<div align="center">
<img src="docs/media/accents-es.webp" alt="La misma sesión con cuatro colores de resalte: violeta con Syne, naranja con Grotesk, turquesa con Suiza y ámbar con Unbounded" width="100%" />
<br /><sub><b>Cualquier color de resalte.</b> Siete opciones rápidas o el color que quieras. El texto sobre el resalte cambia entre oscuro y claro para seguir siendo legible.</sub>
</div>

<br />

<div align="center">
<img src="docs/media/typefaces.webp" alt="El mismo reloj en las cinco tipografías: Swiss, Grotesk, Syne, Mono y Unbounded" width="100%" />
<br /><sub><b>Cinco tipografías para el reloj.</b> Swiss, Grotesk, Syne, Mono y Unbounded, cada una ajustada para que los dígitos ocupen el mismo ancho.</sub>
</div>

<br />

<div align="center">
<img src="docs/media/settings-es.webp" alt="El panel de ajustes abierto junto al temporizador en marcha: ritmo y duraciones del Pomodoro, avisos, opciones de pantalla con idioma, modo calma, tamaño de texto y color de resalte, y sonido" width="100%" />
<br /><sub>El panel de ajustes se abre junto al reloj, sin salir de la sesión.</sub>
</div>

<br />

<b>Ajustes, todo en un panel</b> <kbd>?</kbd>
<ul>
  <li><b>Ritmo del Pomodoro</b>: ritmos predefinidos o tus propias duraciones de foco, descanso y descanso largo.</li>
  <li><b>Avisos</b>: volumen del sonido y notificaciones del navegador.</li>
  <li><b>Pantalla</b>: idioma, modo calma, el tiempo, tres tamaños de texto y el color de resalte.</li>
  <li><b>Sonido</b>: silenciar todo y gestionar tus mezclas guardadas.</li>
  <li><b>Estadísticas</b>: hoy, los últimos 7 días y tu racha.</li>
  <li><b>Atajos</b>: un recordatorio de cada tecla, y un interruptor para apagar los de una sola tecla.</li>
</ul>
<sub>Todo se recuerda en tu navegador.</sub>

<br />

<sub>06 — MÓVIL</sub>

## También en el móvil

Por debajo de 1024&nbsp;px la app se organiza en cuatro pestañas (foco, tareas, sonidos y ajustes), con controles a todo el ancho y zonas táctiles cómodas. Incluye un manifiesto de app web, así que puedes añadirla a tu pantalla de inicio.

<div align="center">
<img src="docs/media/phones-es.webp" alt="Focus/Space en un móvil en tres pantallas: el Pomodoro en marcha sobre la esfera, la lista de tareas, y la pestaña de sonidos con la radio lofi y el mezclador" width="100%" />
</div>

<br />

<a id="los-detalles"></a>

## Los detalles

**Respirar.** Respiración guiada para un descanso o por su cuenta: cinco técnicas, sesiones con final, un tono para seguirla con los ojos cerrados y prácticas guiadas en español e inglés.

**Tu enlace.** Pega un enlace de YouTube, Spotify o Apple Podcasts y suena en la misma pantalla.

**Español e inglés.** Elige el idioma en Ajustes. Empieza con el de tu navegador y se recuerda.

**Siempre la última versión.** La app se queda abierta días, así que comprueba de vez en cuando si hay un despliegue nuevo. Si lo hay, aparece un aviso **Nueva versión** en la cabecera (una franja sobre las pestañas en el móvil): una pulsación recarga, y tus tareas y ajustes se quedan.

**Dinos qué construir.** Si el servidor tiene la encuesta activada (`SURVEY=1`), la app pregunta una vez qué te gustaría ver (justo tras la actualización si ya usabas la app, tras un día de uso si eres nuevo); después el formulario está en Ajustes. Las respuestas son anónimas: solo se guarda lo que escribes.

**Accesible desde el diseño.** Cada control tiene rol y etiqueta reales, los deslizadores funcionan con teclado y el temporizador es legible por lectores de pantalla.

**Atajos de teclado.** Nunca se activan mientras escribes, con un modificador pulsado ni sobre un botón o deslizador enfocado.

| Tecla | Acción |
|---|---|
| <kbd>Espacio</kbd> | Iniciar / pausar el temporizador |
| <kbd>N</kbd> | Nueva tarea |
| <kbd>D</kbd> | Pizarra de la tarea abierta, o de la actual |
| <kbd>M</kbd> | Silenciar todo |
| <kbd>C</kbd> | Modo calma |
| <kbd>F</kbd> | Modo focus (<kbd>Esc</kbd> para salir) |
| <kbd>?</kbd> | Abrir / cerrar ajustes |

<br />

## Alternativas

¿Buscas una alternativa a Noisli, Moodist o Flocus? Cada una es buena en algo distinto, y puede que otra te encaje mejor.

| | Focus/Space | [Noisli](https://www.noisli.com) | [Moodist](https://moodist.mvze.net) | [Flocus](https://flocus.com) |
|---|---|---|---|---|
| **Precio** | Gratis | Plan gratuito (1,5 horas al día) y planes de pago | Gratis | Plan gratuito y uno de pago |
| **Código** | Código abierto (AGPL-3.0), se puede alojar | – | Código abierto (MIT), se puede alojar | – |
| **Sonidos ambientales** | 20 canales, la mayoría con varios sonidos | 28 (16 en el plan gratuito) | 84 | Sí, unos pocos en el plan gratuito |
| **Temporizador** | Pomodoro y cuenta atrás | Sí | Pomodoro y cuenta atrás | Pomodoro, cuenta atrás y cronómetro |
| **Tareas** | Sí, con notas enriquecidas | Solo editor de texto | Lista de tareas y bloc de notas | Sí, hasta 3 a la vez en el plan gratuito |
| **Música** | Radio lofi en directo, o tu enlace de YouTube, Spotify o Apple Podcasts | Listas de ruidos | – | Listas; tus propios servicios en el plan de pago |
| **Fuera de la pestaña** | Web instalable | Extensión de Chrome, apps para iOS y Android | Web instalable, funciona sin conexión | – |

- **Elige Moodist** por la mayor biblioteca de sonidos gratuita, o si necesitas una licencia permisiva.
- **Elige Noisli** por sus apps de móvil o su extensión de navegador.
- **Elige Flocus** por un panel que decoras con temas.
- **Elige Focus/Space** para tener el temporizador, las tareas, la mezcla y la radio en una sola pantalla tranquila.

<sub>Datos de la web de cada producto en diciembre de 2026; «–» significa que su web no lo menciona. ¿Algo ha cambiado? [Abre una issue](https://github.com/envyx10/focus-space/issues).</sub>

<br />

---

<br />

<div align="center">

### Para desarrolladores

<sub>Ejecútala en local, añade sincronización o mira cómo está hecha.</sub>

</div>

## Autoalojar

Con Docker, en amd64 o arm64:

```bash
curl -O https://raw.githubusercontent.com/envyx10/focus-space/main/docker-compose.yml
docker compose up -d
```

Abre <http://localhost:8080>. Las tareas y los ajustes viven en cada navegador; para sincronizarlos entre dispositivos, activa las cuentas con `BETTER_AUTH_SECRET` y `BETTER_AUTH_URL` ([docs/SETUP.md](docs/SETUP.md)). Lo que guarda el servidor está en el volumen `focus-space-data`, así que sobrevive a una actualización: `docker compose pull && docker compose up -d`.

Todas las variables, y cómo construir tú la imagen: [docs/DEPLOY.md](docs/DEPLOY.md).

## Inicio rápido

Necesitas una versión reciente de [Bun](https://bun.sh).

```bash
git clone https://github.com/envyx10/focus-space.git
cd focus-space
bun install
bun run dev
```

Abre <http://localhost:5173>. Eso es todo: tareas y preferencias viven en tu navegador.

> **Consejo:** los navegadores bloquean el audio hasta que interactúas con la página. Haz clic en cualquier sitio una vez y empezará tu mezcla guardada.

### Cuentas y sincronización (opcional)

Las cuentas viven en el servidor propio (`server/`, Bun + SQLite, [better-auth](https://www.better-auth.com)): email y contraseña, y GitHub y Google en cuanto tienen sus claves. Las tareas, los ajustes y las mezclas guardadas se sincronizan entre dispositivos; lo que alguien ya tiene en el navegador se guarda en su cuenta al crearla o al entrar. Sin cuenta todo sigue en el navegador, como antes.

1. Crea un `.env` (ignorado por git; Bun lo carga solo) con un secreto:

   ```env
   BETTER_AUTH_SECRET=<openssl rand -base64 32>
   BETTER_AUTH_URL=http://localhost:8080
   ```

2. `bun run dev:server` y abre <http://localhost:8080>. Ya aparece el menú **Entrar**.

El build de Netlify (`bun run build`) no tiene servidor, así que nunca muestra cuentas. Entrar con GitHub y Google, y las variables de producción: [docs/SETUP.md](docs/SETUP.md). Autoalojada con Docker (Coolify): [docs/DEPLOY.md](docs/DEPLOY.md).

## Scripts

| Comando | Qué hace |
|---|---|
| `bun run dev` | Servidor de desarrollo con recarga en caliente |
| `bun run build` | Comprueba tipos y compila a `dist/` (sin cuentas: el build de Netlify) |
| `bun run build:server` | Igual, con las cuentas disponibles: el build autoalojado (`Dockerfile`) |
| `bun run preview` | Sirve la compilación de producción en local |
| `bun run test` | Ejecuta las pruebas (Vitest + Testing Library, y `bun test` para el almacén SQLite) |
| `bun run lint` | Analiza con oxlint |
| `bun run dev:server` | Compila y sirve la app con su servidor (`server/`) en :8080, encuesta incluida |
| `bun run feedback:local` / `feedback` | Muestra las respuestas de la encuesta de ideas, en local o de producción |

## Cómo funciona

```
src/
├── app/            Composición: elige el diseño y conecta el estado compartido
│   ├── hooks/      useAppState (un estado para los dos diseños), reloj, modo inmersivo
│   ├── desktop/    La rejilla de escritorio y su cabecera
│   └── mobile/     La app de móvil: pestañas, vistas, hojas y componentes táctiles
├── features/       Una carpeta por dominio, cada una con sus componentes, hooks y lógica
│   ├── timer/      Pomodoro y temporizador libre: máquina de estados pura, persistencia, avisos
│   ├── tasks/      Lista de tareas: repos local y del servidor, orden, importar y exportar, el editor de descripciones
│   ├── board/      La pizarra de cada tarea: Excalidraw en un trozo diferido, guardada en IndexedDB
│   ├── notices/    Aviso de versión nueva y la encuesta de ideas
│   ├── audio/      Motor Web Audio, mezclador, canales y análisis de niveles
│   ├── lofi/       Reproductor de radio de YouTube con cambio de emisora
│   ├── visual/     Esfera de partículas Three.js, shaders GLSL, tipografías, grano
│   ├── break/      Invitación y juego de respiración para los descansos
│   ├── settings/   Panel de ajustes, sus opciones y controles
│   ├── stats/      Tiempo de foco por día y rachas
│   ├── auth/       Sesión de la cuenta, acciones de acceso y menú de cuenta
│   ├── prefs/      Volúmenes, mezclas, color de resalte y opciones de pantalla, guardados en el navegador
│   └── weather/    El tiempo local para la cabecera
├── shared/         Código sin dominio: primitivas de UI, hooks y utilidades de formato
├── i18n/           Diccionarios (es, en) divididos por áreas, proveedor y detección de idioma
└── styles/         Tokens de diseño y la hoja de estilos global
server/             El servidor autoalojado (Bun + SQLite): sirve la app, guarda las cuentas y sus datos, y las respuestas de la encuesta
```

Los imports usan el alias `@/` (`@/features/tasks/...`); solo los archivos de la misma carpeta usan rutas relativas.

- **El temporizador** guarda la hora de fin en lugar de contar ticks, así que es exacto en pestañas en segundo plano, y todo su estado se guarda para sobrevivir a una recarga.
- **La esfera** lee niveles de un `AnalyserNode` de Web Audio en cada canal ambiental. El iframe de YouTube no se puede analizar, así que la radio no mueve la esfera: con ella sola, la esfera mantiene su respiración lenta.
- **Three.js se carga en diferido** tras el primer pintado, para que el reloj y las tareas aparezcan al instante. Lo mismo el editor de descripciones, al abrir una tarea.
- **Las descripciones son Markdown** bajo un editor [TipTap](https://tiptap.dev), así que la sincronización, la importación y la exportación las leen como antes. Las imágenes pegadas se reducen y se guardan en el IndexedDB del navegador; la descripción solo guarda una referencia.
- **Las tareas son primero locales.** Al iniciar sesión, las tareas del navegador se fusionan con tu cuenta (en un conflicto gana la de la cuenta y los duplicados de verdad se descartan). Un cambio que el servidor no puede guardar se queda en el navegador y se reenvía, y solo se envía lo que ha cambiado, así que dos dispositivos no se pisan.
- **Las traducciones son objetos simples.** `src/i18n/locales/es/` es la fuente; `locales/en/` debe tener todas las claves (lo exigen el compilador y una prueba).

## Tecnologías

[React 19](https://react.dev) · [TypeScript](https://www.typescriptlang.org) · [Vite](https://vite.dev) · [Three.js](https://threejs.org) + GLSL · Web Audio API · [TipTap](https://tiptap.dev) · [Excalidraw](https://excalidraw.com) · [better-auth](https://www.better-auth.com) · [Vitest](https://vitest.dev) + [Testing Library](https://testing-library.com) · [oxlint](https://oxc.rs) · [Bun](https://bun.sh) (+ SQLite en el servidor) · Docker en [Coolify](https://coolify.io) · [Netlify](https://netlify.com)

## Privacidad

La política de la instancia pública está en [focuspace.es/privacy](https://focuspace.es/privacy) (`public/privacy.html`).

La app no te sigue entre webs ni pone cookies propias, salvo la cookie de sesión de una cuenta cuando entras. La instancia pública cuenta las visitas de forma anónima en su alojamiento, para saber cuánta gente la usa (país, navegador y página, sin compartirlas con nadie); este código no recoge ninguna, así que una copia alojada por tu cuenta no guarda estadísticas de visitas. Todo lo demás se queda en tu navegador, también las imágenes pegadas, salvo que crees una cuenta en un servidor que las tenga: entonces tu email, tus tareas, ajustes y mezclas guardadas se guardan en ese servidor, y cada sesión anota la IP y el navegador desde los que se abrió (better-auth los usa para limitar intentos). La encuesta de ideas, si la respondes, guarda solo lo que escribes: sin cuenta y sin IP. Quien tiene cuenta puede descargar o borrar todo lo que hay en ella desde **Cuenta → Gestionar cuenta**. Al abrir la app no se pide nada a terceros. Solo lo que usas: la radio carga un reproductor oficial de **YouTube** la primera vez que le das al play, con las cookies de YouTube; un enlace que pegues suena en el reproductor de ese servicio (**YouTube**, **Spotify** o **Apple Podcasts**), también con sus cookies; las prácticas guiadas de Respirar llegan de **SoundCloud** o **UCLA Mindful** cuando eliges una; y el tiempo, apagado hasta que lo activas, envía tu ubicación redondeada a 1 km a **Open-Meteo**.

## Contribuir

Es un proyecto pequeño y las contribuciones son bienvenidas: sonidos ambientales, tipografías, traducciones o correcciones.

1. Haz un fork y crea una rama: `git checkout -b feat/mi-idea`
2. Haz tu cambio y mantén `bun run test` y `bun run lint` en verde.
3. Abre una pull request explicando qué cambia y por qué.

Añadir un idioma consiste en copiar `src/i18n/locales/en/`, traducirlo y registrarlo en `src/i18n/translate.ts`. Los sonidos nuevos deben ser **CC0** (o libres de redistribuir) y constar en [public/sounds/CREDITS.md](public/sounds/CREDITS.md).

Al abrir una pull request aceptas las condiciones de [CONTRIBUTING.md](CONTRIBUTING.md): tu código se publica bajo AGPL-3.0, el autor puede relicenciarlo y tus commits van firmados (`git commit -s`).

¿Ideas o errores? [Abre una issue](https://github.com/envyx10/focus-space/issues).

## Créditos y licencias

Todo lo que hay en este repositorio es libre de leer y usar, pero no todo tiene la misma licencia. Esta es la imagen completa.

| Qué | Licencia | Detalles |
|---|---|---|
| **Código fuente** | [AGPL-3.0](LICENSE), © 2026 Pablo Gil Diaz (envyx10) | Úsalo, modifícalo, alójalo e incluso véndelo. Si lo distribuyes, o dejas que otros usen por red tu versión modificada, tienes que ofrecerles su código con la misma licencia. Las versiones anteriores conservan la suya (ver abajo). |
| **Logo e iconos** | **Todos los derechos reservados**, fuera de la AGPL | `docs/media/logo.svg`, `public/favicon.svg` y `public/icon-512.png`, y las tarjetas de enlace que los muestran (`public/og.png` y `docs/media/social-preview.png`). Ver [TRADEMARK.md](TRADEMARK.md). Sustitúyelos en tu fork. |
| **Sonidos ambientales y de teclado**, campanilla | **CC0 1.0** (dominio público) | Grabaciones reales de autores de [Freesound](https://freesound.org). No exigen atribución, pero cada archivo y autor figura en [public/sounds/CREDITS.md](public/sounds/CREDITS.md). Los clips de teclado están recortados, en bucle y con el volumen igualado. |
| **Capturas** (`docs/media`) | AGPL-3.0, como el código | Capturas de esta app, hechas para este README. |
| **Tipografías del reloj** | [SIL Open Font License 1.1](https://openfontlicense.org) | Inter Tight, Space Grotesk, Syne, JetBrains Mono y Unbounded, como paquetes de [Fontsource](https://fontsource.org) que sirve la propia app. La pizarra tiene las suyas: ver [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). |
| **Dependencias** | MIT (182), SIL OFL 1.1 (5), Apache-2.0 (2), ISC, BSD-3-Clause, 0BSD, CC0-1.0 y MIT con Zlib (1 de cada) en el paquete que se publica | React, Three.js, TipTap, Excalidraw y el renderizador de Markdown, entre otras. Sus textos de licencia completos se sirven en `/licenses.txt`. Lista completa con versiones en [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). |
| **Radio lofi** | No forma parte de este repositorio | Un embed oficial de YouTube. Los directos pertenecen a sus dueños y se aplican las condiciones de YouTube. Focus/Space no los descarga, graba ni redistribuye. |

**Nombre e imagen.** El nombre *Focus/Space*, su logotipo y su identidad visual no están licenciados. Puedes hacer un fork del código con la licencia de arriba, pero no presentarlo como el original ni reutilizar el nombre o el logo. Las reglas, con ejemplos, están en [TRADEMARK.md](TRADEMARK.md).

### Preguntas sobre la licencia

**¿Puedo usarla, alojarla yo mismo o modificarla?** Sí, para ti, tu equipo o tu empresa, con o sin fines comerciales. Si solo la usas, o la cambias para ti, no tienes que hacer nada más.

**¿Qué tengo que compartir?** Si le das una copia a alguien, o tienes en marcha una versión modificada que otras personas usan por red, tienes que ofrecerles el código de tu versión bajo AGPL-3.0. Alojarla sin cambios no exige nada más, siempre que el enlace al código que hay en Ajustes siga a la vista.

**¿Puedo hacer un fork y publicarlo?** Sí. Mantén la licencia y los avisos de copyright, usa tu propio nombre y logo, y ofrece el código de tu versión: cambia el enlace de Ajustes (`REPO_URL` en `src/features/settings/options.ts`) y el de `licenses-plugin.ts` para que lleven a él.

**¿Puedo venderla u ofrecerla como servicio de pago?** Sí, con las mismas condiciones: quien use tu versión puede obtener su código. Si necesitas mantener cerrados tus cambios, escríbeme para una licencia aparte.

**¿Y si alguien la rehace sin usar este código?** La licencia cubre el código, no la idea ni el aspecto. Por eso el nombre, el logo y la identidad visual se protegen aparte.

**¿Qué licencia tienen las versiones anteriores?** La que tenían al publicarse. Antes del commit «Relicense future versions from MIT to FSL-1.1-MIT» (3 de noviembre de 2026) es MIT. Desde ese commit hasta el cambio a AGPL-3.0 (diciembre de 2026) es FSL-1.1-MIT, y cada una de esas versiones pasa además a MIT a los dos años de su fecha. Esas concesiones no se pueden retirar.

Esta sección es un resumen para entender la licencia. Si difiere, prevalece el texto de [LICENSE](LICENSE). No es asesoramiento legal.

**Marcas.** *Cherry MX* es una marca de Cherry GmbH y aquí solo describe los interruptores de teclado que se grabaron. *Pomodoro Technique* es una marca registrada de Francesco Cirillo. React, Three.js, Vite, TypeScript, YouTube y el resto de nombres y logotipos de las insignias pertenecen a sus propietarios. Focus/Space es un proyecto independiente, sin afiliación ni respaldo de ninguno de ellos.

<br />

<div align="center">
<img src="docs/media/logo.svg" alt="" width="32" height="32" />
<br />
<sub>Hecha para sesiones largas de concentración. Si te ayuda, una ⭐ ayuda a que otros la encuentren, y puedes <a href="https://github.com/sponsors/envyx10">apoyar el proyecto</a> en GitHub Sponsors.</sub>
</div>
