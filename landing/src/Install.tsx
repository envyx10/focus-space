import { APP_URL, DESKTOP } from '~/config'
import { LANG, tr } from '~/i18n'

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

/**
 * What comes between "Download for Windows" and the installer: the warning Windows will show, why, how to go on, and
 * the web app for whoever would rather not. Served at /descargar/windows (server/app.ts).
 */
export default function Install() {
  const file = DESKTOP?.windows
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
            'Es normal y tiene explicación. Aquí tienes qué vas a ver, por qué sale y cómo seguir. Y si no te convence, la web tiene la misma sala sin instalar nada.',
            'It is expected, and there is a reason. Here is what you will see, why it shows and how to go on. And if you would rather not, the web has the same room with nothing to install.',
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
              <b>{tr('No ha detectado ningún virus', 'It has not found a virus')}</b>
            </h3>
            <p className="body">
              {tr(
                'Windows no ha encontrado nada malo. Avisa así de cualquier programa nuevo que no lleve la firma de un editor que ya conozca.',
                'Windows has found nothing wrong. It warns like this about any new program that does not carry the signature of a publisher it already knows.',
              )}
            </p>
          </li>
          <li>
            <h3 className="lbl">
              <b>{tr('Aún no está firmada', 'It is not signed yet')}</b>
            </h3>
            <p className="body">
              {tr(
                'Focus/Space es un proyecto personal y la app de escritorio está en beta. Esa firma es un certificado de pago que todavía no tiene.',
                'Focus/Space is a personal project and the desktop app is in beta. That signature is a paid certificate it does not have yet.',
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

      <section className="install__choose" aria-labelledby="choose">
        <h2 id="choose" className="h-s">
          {tr('Tú decides', 'Your call')}
        </h2>
        <div className="install__two">
          <div>
            {file ? (
              <a className="box box--solid" href={file.url}>
                {tr('Descargar el instalador', 'Download the installer')} · {file.size}
              </a>
            ) : (
              <p className="box" aria-disabled="true">
                {tr('Todavía no se puede descargar', 'It cannot be downloaded yet')}
              </p>
            )}
            <p className="body">{tr('La sala en una ventana propia, con el temporizador flotante, un atajo desde cualquier programa y la bandeja.', 'The room in a window of its own, with the floating timer, a shortcut from any program and the tray.')}</p>
          </div>
          <div>
            <a className="box" href={APP_URL}>
              {tr('Mejor uso la web', 'I would rather use the web')}
            </a>
            <p className="body">{tr('La misma sala en una pestaña: temporizador, tareas, sonidos y radio. Sin instalar nada y sin ningún aviso.', 'The same room in a tab: timer, tasks, sounds and radio. Nothing to install, and no warning.')}</p>
          </div>
        </div>
      </section>
    </main>
  )
}
