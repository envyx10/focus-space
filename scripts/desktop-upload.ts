/**
 * Puts the desktop app's installers on focuspace.es: `bun run desktop:upload <folder>`, with the ones its CI built
 * anywhere inside. They go into the app's volume (/data/downloads), so they outlive every deploy, and show at once.
 *
 * Over SSH, with the same two values in `.env.local` as scripts/feedback.ts (see docs/DEPLOY.md).
 */
import { readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Installer } from '../server/downloads'

const SSH = process.env.FOCUS_SPACE_SSH ?? ''
const APP_UUID = process.env.FOCUS_SPACE_APP_UUID ?? ''
const KINDS: [RegExp, Installer][] = [
  [/setup\.exe$/i, 'focus-space-setup.exe'],
  [/\.AppImage$/i, 'focus-space.AppImage'],
  [/\.deb$/i, 'focus-space.deb'],
]

const fail = (why: string): never => {
  console.error(why)
  process.exit(1)
}

const folder = process.argv[2] ?? fail('Usage: bun run desktop:upload <folder with the installers>')
// No leading "-": ssh would read it as an option.
if (!/^[\w.@][\w.@-]*$/.test(SSH) || !/^[a-z0-9]+$/.test(APP_UUID)) fail('Set FOCUS_SPACE_SSH and FOCUS_SPACE_APP_UUID in .env.local (see docs/DEPLOY.md).')

const inside = await readdir(folder, { recursive: true }).catch(() => fail(`There is no folder ${folder}`))
const found = KINDS.flatMap(([pattern, name]) => {
  const matches = inside.filter((f) => pattern.test(f))
  if (matches.length > 1) fail(`More than one ${name} in ${folder}: ${matches.join(', ')}`)
  return matches.map((f) => ({ from: join(folder, f), name }))
})
if (!found.length) fail(`No installers in ${folder}`)

for (const { from, name } of found) {
  const file = Bun.file(from)
  console.log(`${basename(from)} → /descargar/${name} (${(file.size / 1e6).toFixed(0)} MB)`)
  // Evaluated by the server's shell. Written aside, checked and then moved over: nobody downloads half a file.
  const inContainer = `mkdir -p /data/downloads && cd /data/downloads && cat > .${name} && [ "$(wc -c < .${name})" -eq ${file.size} ] && mv .${name} ${name}`
  const remote = `c=$(docker ps -q --filter name=^${APP_UUID}- | head -n1); [ -n "$c" ] || { echo "No running container for ${APP_UUID}" >&2; exit 1; }; docker exec -i "$c" sh -c '${inContainer}'`
  const code = await Bun.spawn(['ssh', SSH, remote], { stdin: file, stdout: 'inherit', stderr: 'inherit' }).exited
  if (code !== 0) fail(`${name} was not uploaded; the one before, if any, is still there.`)
}
