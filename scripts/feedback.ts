/**
 * Prints the survey answers stored in production: `bun run feedback` (add `-- --json` for raw rows).
 *
 * Runs server/list.ts inside the app's container on the server, over SSH. Where that is lives outside the repo,
 * in `.env.local` (git-ignored; Bun loads it):
 *   FOCUS_SPACE_SSH       an alias from ~/.ssh/config, or user@host
 *   FOCUS_SPACE_APP_UUID  the Coolify app uuid. Coolify names the container `<uuid>-<timestamp>` and the
 *                         timestamp changes on every deploy, so it is found by the uuid.
 */
const SSH = process.env.FOCUS_SPACE_SSH ?? ''
const APP_UUID = process.env.FOCUS_SPACE_APP_UUID ?? ''

// No leading "-": ssh would read it as an option.
if (!/^[\w.@][\w.@-]*$/.test(SSH) || !/^[a-z0-9]+$/.test(APP_UUID)) {
  console.error('Set FOCUS_SPACE_SSH and FOCUS_SPACE_APP_UUID in .env.local (see docs/DEPLOY.md).')
  process.exit(1)
}

const args = process.argv.includes('--json') ? ' --json' : ''
// Evaluated by the server's shell, not this one.
const remote = `c=$(docker ps -q --filter name=^${APP_UUID}- | head -n1); [ -n "$c" ] || { echo "No running container for ${APP_UUID}" >&2; exit 1; }; docker exec "$c" bun server/list.ts${args}`

const proc = Bun.spawn(['ssh', SSH, remote], { stdio: ['inherit', 'inherit', 'inherit'] })
process.exit(await proc.exited)
