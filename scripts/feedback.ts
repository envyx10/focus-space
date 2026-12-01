/**
 * Prints the survey answers stored in production: `bun run feedback` (add `-- --json` for raw rows).
 *
 * Runs server/list.ts inside the app's container on the Hetzner server, over `ssh srv-coolify` (the alias from
 * the infra repo's README; port 22 only opens from the owner's IP). Coolify names the container
 * `<app uuid>-<timestamp>` and the timestamp changes on every deploy, so it is found by the uuid.
 */
// Coolify → focus-space / production / web. Not a secret (fill it in once the app exists); the env var overrides it.
const APP_UUID = process.env.FOCUS_SPACE_APP_UUID || ''

if (!/^[a-z0-9]+$/.test(APP_UUID)) {
  console.error('Set FOCUS_SPACE_APP_UUID (or APP_UUID in scripts/feedback.ts) to the Coolify app uuid.')
  process.exit(1)
}

const args = process.argv.includes('--json') ? ' --json' : ''
// Evaluated by the server's shell, not this one.
const remote = `c=$(docker ps -q --filter name=^${APP_UUID}- | head -n1); [ -n "$c" ] || { echo "No running container for ${APP_UUID}" >&2; exit 1; }; docker exec "$c" bun server/list.ts${args}`

const proc = Bun.spawn(['ssh', 'srv-coolify', remote], { stdio: ['inherit', 'inherit', 'inherit'] })
process.exit(await proc.exited)
