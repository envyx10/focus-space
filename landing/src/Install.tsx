import { useSyncExternalStore } from 'react'
import { APP_URL, DESKTOP } from '~/config'
import { LANG, tr } from '~/i18n'
import { watchInstall } from '~/installPrompt'

/** The landing: /conoce/ in the server's build, which is / where the landing is the home page. */
const HOME = import.meta.env.BASE_URL

/** Windows' own words, so the drawing reads like what will be on screen. */
const WIN = {
  title: tr('Windows protegió su PC', 'Windows protected your PC'),
  text: tr(
    'SmartScreen de Microsoft Defender impidió el inicio de una aplicación desconocida. Si ejecutas esta aplicación, podrías poner en riesgo el PC.',
    'Microsoft Defender SmartScreen prevented an unrecognized app from starting. Running this app might put your PC at risk.',
  ),
  more: tr('Más información', 'More info'),
  app: tr('Aplicación', 'App'),
  publisher: tr('Editor', 'Publisher'),
  unknown: tr('Editor desconocido', 'Unknown publisher'),
  run: tr('Ejecutar de todas formas', 'Run anyway'),
  dont: tr('No ejecutar', "Don't run"),
}

/** Windows' warning, drawn: first as it opens, then after "More info". `press` is the thing to press in each. */
function Warning({ step }: { step: 1 | 2 }) {
  return (
    <div className="warn" aria-hidden="true">
      <p className="warn__title">{WIN.title}</p>
      <p className="warn__text">{WIN.text}</p>
      {step === 1 ? (
        <p className="warn__more warn__press">{WIN.more}</p>
      ) : (
        <p className="warn__who">
          {WIN.app}: focus-space-setup.exe
          <br />
          {WIN.publisher}: {WIN.unknown}
        </p>
      )}
      <div className="warn__btns">
        {step === 2 && <span className="warn__btn warn__press">{WIN.run}</span>}
        <span className="warn__btn">{WIN.dont}</span>
      </div>
    </div>
  )
}

/** The browser's own words, as far as they are the same in Chrome and Edge. */
const BROWSER = { install: tr('Instalar', 'Install'), cancel: tr('Cancelar', 'Cancel') }

/** A screen with an arrow into it: the install icon of the address bar. */
function InstallIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3M8 20h8M12 16v4M17 3v6M14.5 6.5 17 9l2.5-2.5" />
    </svg>
  )
}

/** The browser, drawn: first the address bar with its install icon, then the dialog that asks. */
function Browser({ step }: { step: 1 | 2 }) {
  return (
    <div className="brow" aria-hidden="true">
      <div className="brow__bar">
        <span className="brow__url">focuspace.es/app</span>
        <span className={step === 1 ? 'brow__icon warn__press' : 'brow__icon'}>
          <InstallIcon />
        </span>
      </div>
      {step === 2 && (
        <div className="brow__ask">
          <p className="brow__name">
            <img src={`${HOME}favicon.svg`} alt="" width="28" height="28" />
            <span>
              Focus/Space
              <br />
              <small>focuspace.es</small>
            </span>
          </p>
          <div className="brow__btns">
            <span className="brow__btn brow__btn--main warn__press">{BROWSER.install}</span>
            <span className="brow__btn">{BROWSER.cancel}</span>
          </div>
        </div>
      )}
    </div>
  )
}

/** The three ways to have the room, with what each one gives and what it does not: ours included. */
const WAYS = [tr('La web, en una pestaña', 'The web, in a tab'), tr('La web, instalada como app', 'The web, installed as an app'), tr('La app de escritorio', 'The desktop app')]
const NO = tr('No', 'No')
const YES = tr('Sí', 'Yes')
const COMPARE: [what: string, tab: string, webApp: string, desktop: string][] = [
  [
    tr('Para tenerla', 'To get it'),
    tr('Nada: se abre y ya está', 'Nothing: open it and that is all'),
    tr('Dos pulsaciones en el navegador. Sin archivo y sin aviso', 'Two presses in the browser. No file, no warning'),
    tr('Descargar un instalador, con el aviso de Windows', 'Download an installer, with Windows’ warning'),
  ],
  [tr('Ventana e icono propios', 'A window and an icon of its own'), tr('No: es una pestaña más', 'No: one more tab'), YES, YES],
  [tr('Temporizador flotante, sobre las demás ventanas', 'Floating timer, over the other windows'), NO, NO, YES],
  [tr('Atajo desde cualquier programa (Ctrl+Alt+P)', 'Shortcut from any program (Ctrl+Alt+P)'), NO, NO, YES],
  [
    tr('Al cerrar la ventana', 'When you close the window'),
    tr('Se paran el temporizador y los sonidos', 'The timer and the sounds stop'),
    tr('Se paran el temporizador y los sonidos', 'The timer and the sounds stop'),
    tr('Siguen: la app se queda en la bandeja', 'They go on: the app stays in the tray'),
  ],
  [
    tr('Tus tareas', 'Your tasks'),
    tr('En el navegador. Si borras los datos del sitio, se van', 'In the browser. Clear the site’s data and they are gone'),
    tr('En el navegador con el que la instalaste. En Chrome y Edge, las mismas que en la pestaña', 'In the browser you installed it with. In Chrome and Edge, the same ones as in the tab'),
    tr('En tu equipo, aparte de las de la web', 'On your computer, apart from the web’s'),
  ],
  [
    tr('Cuenta para sincronizar entre dispositivos', 'Account to sync between devices'),
    tr('Opcional', 'Optional'),
    tr('Opcional', 'Optional'),
    tr('No tiene, de momento', 'It has none, for now'),
  ],
  [
    tr('Versiones nuevas', 'New versions'),
    tr('Siempre tienes la última', 'You always have the latest'),
    tr('Siempre tienes la última', 'You always have the latest'),
    tr('No se actualiza sola: hay que volver a descargarla', 'It does not update itself: you download it again'),
  ],
  [
    tr('Sin conexión', 'Offline'),
    tr('Se abre a partir de la segunda visita con conexión; de los sonidos grabados, solo los que ya hayas escuchado', 'It opens from your second visit online; of the recorded sounds, only the ones you have already played'),
    tr('Igual que la pestaña', 'Same as the tab'),
    tr('Se abre siempre, con todos los sonidos', 'It always opens, with every sound'),
  ],
]

/** What the browser says about installing the web app; in the app's own window, it is installed. */
// Installed from the button here, the browser moves this page into the app's new window: it goes on to the app, which
// is what that window is for, instead of staying on "Before you install".
const install = watchInstall(window, matchMedia('(display-mode: standalone)').matches, () => location.assign(APP_URL))

/**
 * What comes between "Download for Windows" and the installer: the warning Windows will show, why, how to go on, and
 * the two ways of having the web instead (installed as an app, or in a tab) with what each gives. Served at /descargar/windows (server/app.ts).
 */
export default function Install() {
  const file = DESKTOP?.windows
  const canInstall = useSyncExternalStore(install.subscribe, install.get)
  return (
    <main className="install" lang={LANG}>
      <header className="install__top">
        <a className="install__mark" href={HOME}>
          Focus/Space
        </a>
        <a className="lbl link" href={`${HOME}#desktop`}>
          {tr('← Volver', '← Back')}
        </a>
      </header>

      <section className="install__head">
        <p className="lbl">{tr('App de escritorio · Windows 10 y 11 · Beta', 'Desktop app · Windows 10 and 11 · Beta')}</p>
        <h1 className="h-l">{tr(<>Antes de instalar: <em>Windows te va a avisar.</em></>, <>Before you install: <em>Windows will warn you.</em></>)}</h1>
        <p className="body">
          {tr(
            'Es normal y tiene explicación. Aquí tienes qué vas a ver, por qué sale y cómo seguir. Y si no te convence, hay otras dos maneras de tener la misma sala, sin instalador.',
            'It is expected, and there is a reason. Here is what you will see, why it shows and how to go on. And if you would rather not, there are two other ways to have the same room, with no installer.',
          )}
        </p>
      </section>

      <section className="install__part" aria-labelledby="see">
        <h2 id="see" className="h-s">
          {tr('Qué vas a ver', 'What you will see')}
        </h2>
        <ol className="steps">
          <li>
            <p className="lbl">
              <b>01</b> {tr('Al abrir el instalador', 'When you open the installer')}
            </p>
            <Warning step={1} />
            <p className="body">{tr(<>Una ventana de Windows que tapa la pantalla. Pulsa <b>«{WIN.more}»</b>.</>, <>A Windows panel over the screen. Press <b>“{WIN.more}”</b>.</>)}</p>
          </li>
          <li>
            <p className="lbl">
              <b>02</b> {tr('Después', 'Then')}
            </p>
            <Warning step={2} />
            <p className="body">{tr(<>Aparece el nombre del archivo y un botón nuevo. Pulsa <b>«{WIN.run}»</b>.</>, <>The file's name shows, with a new button. Press <b>“{WIN.run}”</b>.</>)}</p>
          </li>
        </ol>
        <p className="body install__aside">
          {tr(
            'Puede que antes tu navegador pregunte si quieres conservar el archivo, por el mismo motivo.',
            'Before that, your browser may ask whether you want to keep the file, for the same reason.',
          )}
        </p>
      </section>

      <section className="install__part" aria-labelledby="why">
        <h2 id="why" className="h-s">
          {tr('Por qué sale', 'Why it shows')}
        </h2>
        <ul className="why">
          <li>
            <h3 className="lbl">
              <b>{tr('No significa que haya un virus', 'It does not mean there is a virus')}</b>
            </h3>
            <p className="body">
              {tr(
                'El aviso no dice que Windows haya encontrado un virus: dice que todavía no reconoce a quien publica el programa. Sale con cualquier programa nuevo que no lleve la firma de un editor que ya conozca.',
                'The warning does not say Windows found a virus: it says it does not recognise the program’s publisher yet. It shows for any new program that does not carry the signature of a publisher it already knows.',
              )}
            </p>
          </li>
          <li>
            <h3 className="lbl">
              <b>{tr('Aún no está firmada', 'It is not signed yet')}</b>
            </h3>
            <p className="body">
              {tr(
                'Focus/Space es un proyecto personal de Pablo Gil Diaz, que es quien publica el instalador. La app de escritorio está en beta, y esa firma es un certificado de pago que todavía no tiene.',
                'Focus/Space is a personal project by Pablo Gil Diaz, who publishes the installer. The desktop app is in beta, and that signature is a paid certificate it does not have yet.',
              )}
            </p>
          </li>
          <li>
            <h3 className="lbl">
              <b>{tr('Qué hace el instalador', 'What the installer does')}</b>
            </h3>
            <p className="body">
              {tr(
                'Instala la app solo para tu usuario, sin pedir permisos de administrador. No hay cuenta: tus tareas se quedan en tu equipo. Se quita como cualquier otra, desde los ajustes de Windows.',
                'It installs the app for your user only, without asking for administrator rights. There is no account: your tasks stay on your computer. It is removed like any other, from Windows settings.',
              )}
            </p>
          </li>
        </ul>
      </section>

      <section className="install__part" id="web-app" aria-labelledby="web-app-title">
        <h2 id="web-app-title" className="h-s">
          {tr('Sin instalador: la web, instalada como app', 'No installer: the web, installed as an app')}
        </h2>
        <p className="body">
          {tr(
            'La web de Focus/Space se puede instalar desde el propio navegador. Es lo que se llama una PWA: una web que se comporta como una app. Queda con su ventana y su icono, como un programa más, pero no descargas ningún archivo y Windows no avisa de nada. Por dentro sigue siendo la misma web.',
            'The Focus/Space website can be installed from the browser itself. It is what is called a PWA: a website that behaves like an app. It gets its own window and icon, like any other program, but you download no file and Windows warns about nothing. Inside, it is still the same website.',
          )}
        </p>
        <ol className="steps">
          <li>
            <p className="lbl">
              <b>01</b> {tr('En Chrome o Edge, con la web abierta', 'In Chrome or Edge, with the web open')}
            </p>
            <Browser step={1} />
            <p className="body">{tr(<>A la derecha de la barra de direcciones hay un <b>icono de instalar</b>. Púlsalo.</>, <>At the right of the address bar there is an <b>install icon</b>. Press it.</>)}</p>
          </li>
          <li>
            <p className="lbl">
              <b>02</b> {tr('Después', 'Then')}
            </p>
            <Browser step={2} />
            <p className="body">{tr(<>El navegador pide confirmación. Pulsa <b>«{BROWSER.install}»</b> y la app se abre en su ventana.</>, <>The browser asks to confirm. Press <b>“{BROWSER.install}”</b> and the app opens in its own window.</>)}</p>
          </li>
        </ol>
        <dl className="others">
          <div>
            <dt className="lbl">
              <b>{tr('Si no ves el icono', 'If you do not see the icon')}</b>
            </dt>
            <dd className="body">
              {tr(
                <>Está también en el menú del navegador (los tres puntos de arriba a la derecha). En Chrome: <b>«Enviar, guardar y compartir»</b> y la opción de instalar, que se llama <b>«Instalar Focus/Space…»</b> o <b>«Instalar página como aplicación…»</b>. En Edge: <b>«Más herramientas»</b>, <b>«Aplicaciones»</b> e <b>«Instala este sitio como una aplicación»</b>. Si ya la tienes instalada, el icono es otro: el de abrirla.</>,
                <>It is also in the browser’s menu (the three dots at the top right). In Chrome: <b>“Cast, save, and share”</b>, then the install entry, named <b>“Install Focus/Space…”</b> or <b>“Install page as app…”</b>. In Edge: <b>“More tools”</b>, <b>“Apps”</b>, then <b>“Install this site as an app”</b>. If it is already installed, the icon is a different one: the one that opens it.</>,
              )}
            </dd>
          </div>
          <div>
            <dt className="lbl">
              <b>{tr('En otros navegadores', 'In other browsers')}</b>
            </dt>
            <dd className="body">
              {tr(
                <>Firefox para Windows (versión 143 o posterior; 150 si viene de Microsoft Store): con la web abierta, el botón de aplicaciones web de la barra de direcciones la pone en la barra de tareas. En Android, Chrome la instala desde su menú. En iPhone: Safari, <b>«Compartir»</b> y <b>«Añadir a pantalla de inicio»</b>.</>,
                <>Firefox for Windows (version 143 or later; 150 if it came from the Microsoft Store): with the web open, the web apps button in the address bar puts it on the taskbar. On Android, Chrome installs it from its menu. On iPhone: Safari, <b>“Share”</b>, then <b>“Add to Home Screen”</b>.</>,
              )}
            </dd>
          </div>
          <div>
            <dt className="lbl">
              <b>{tr('Para quitarla', 'To remove it')}</b>
            </dt>
            <dd className="body">
              {tr(
                'Se desinstala desde el menú de su propia ventana, cuando quieras. El navegador pregunta si borra también sus datos: si dices que no, tus tareas siguen ahí.',
                'You uninstall it from the menu of its own window, whenever you like. The browser asks whether to delete its data too: say no, and your tasks stay there.',
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className="install__part" aria-labelledby="compare">
        <h2 id="compare" className="h-s">
          {tr('Las tres maneras, con lo bueno y lo malo', 'The three ways, with the good and the bad')}
        </h2>
        <table className="compare">
          <thead>
            <tr>
              <td />
              {WAYS.map((way) => (
                <th key={way} scope="col" className="lbl">
                  <b>{way}</b>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARE.map(([what, ...cells]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                {cells.map((cell, i) => (
                  <td key={WAYS[i]} data-way={WAYS[i]}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="body install__aside">
          {tr(
            'En las tres, la radio necesita conexión: suena desde YouTube. Y la app de escritorio sigue en beta.',
            'In all three, the radio needs a connection: it plays from YouTube. And the desktop app is still in beta.',
          )}
        </p>
      </section>

      <section className="install__choose" aria-labelledby="choose">
        <h2 id="choose" className="h-s">
          {tr('Tú decides', 'Your call')}
        </h2>
        <div className="install__ways">
          <div>
            {file ? (
              <a className="box" href={file.url}>
                {tr('Descargar el instalador', 'Download the installer')} · {file.size}
              </a>
            ) : (
              <p className="box" aria-disabled="true">
                {tr('Todavía no se puede descargar', 'It cannot be downloaded yet')}
              </p>
            )}
            <p className="body">{tr('La app de escritorio: temporizador flotante, atajo desde cualquier programa y bandeja. Con el aviso de Windows, sin cuenta y sin actualizarse sola.', 'The desktop app: floating timer, a shortcut from any program and the tray. With Windows’ warning, no account, and no updates on its own.')}</p>
          </div>
          <div>
            {/* One element whatever the browser says: swapped for another, the keyboard's focus would be lost with it. */}
            <a
              className="box"
              href={canInstall === 'installed' ? APP_URL : '#web-app'}
              onClick={
                canInstall === 'ready'
                  ? (e) => {
                      e.preventDefault()
                      void install.ask()
                    }
                  : undefined
              }
            >
              {canInstall === 'installed'
                ? tr('Ya está instalada: abrirla', 'Already installed: open it')
                : canInstall === 'ready'
                  ? tr('Instalar la web como app', 'Install the web as an app')
                  : tr('Ver cómo instalar la web como app', 'See how to install the web as an app')}
            </a>
            <p className="body">
              {tr('Ventana e icono propios, sin archivo y sin aviso, siempre al día. Sin temporizador flotante, atajo global ni bandeja.', 'A window and an icon of its own, no file and no warning, always up to date. No floating timer, global shortcut or tray.')}
            </p>
          </div>
          <div>
            <a className="box" href={APP_URL}>
              {tr('Usar la web en una pestaña', 'Use the web in a tab')}
            </a>
            <p className="body">{tr('Nada que instalar: se abre y ya está. Lo mismo que la web instalada, entre tus otras pestañas.', 'Nothing to install: open it and that is all. The same as the installed web, among your other tabs.')}</p>
          </div>
        </div>
      </section>
    </main>
  )
}
