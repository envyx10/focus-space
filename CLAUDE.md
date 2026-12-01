# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is Bun (use `bun`, not npm). Run the repo's own Vite, not a global one (`bun run dev`, not `npx vite`).

| Command | What it does |
|---|---|
| `bun run dev` | Vite dev server (the update check is off in dev: no `version.json`) |
| `bun run build` | `tsc -b` + Vite build to `dist/` (survey hidden: the Netlify build) |
| `bun run build:server` | Same with `--mode server`: the self-hosted build with the ideas survey on |
| `bun run dev:server` | Build in server mode and serve it with `server/` on :8080 |
| `bun run test` | `vitest run` + `bun test ./server/store.bun.test.ts` (SQLite store needs Bun's runner) |
| `bun run lint` | oxlint |
| `bun run dev:landing` / `build:landing` | The marketing site in `landing/` (separate Vite config and tsconfig) |

Single test: `bunx vitest run src/features/lofi/LofiBlock.test.tsx` (add `-t "name"` to filter). Files named `*.bun.test.ts` are excluded from Vitest and only run with `bun test`.

Note: `tsc -b` currently reports pre-existing `TS2488` iterator errors on DOM collections (Sheet, docx export, useDragSort…); don't mistake them for your own.

## Architecture

Single-page React 19 + TypeScript app, path alias `@/` → `src/`. No backend is needed: everything (tasks, prefs, mixes) lives in the browser's localStorage. The tests use jsdom and the UI strings are **Spanish by default** in tests (e.g. `getByRole('button', { name: /navidad/i })`).

- **One state, two shells.** `src/app/App.tsx` calls `useAppState` once (`app/hooks/useAppState.ts`: prefs, ambient audio, timer, tasks, radio, 3D levels) and renders either `DesktopApp` or the lazy-loaded `MobileApp` depending on a media query (breakpoint 1024 px, `app/mobile/tabs.ts`). Any feature must be wired into both shells; the mobile shell has its own views and styles under `app/mobile/`.
- **Features** live in `src/features/<name>/` (audio, lofi radio, podcast, tasks, timer, visual, prefs, notices, settings, auth, break, weather, stats). Styles are plain CSS files next to the components; `src/styles/tokens.css` + `app.css` hold the global tokens and the desktop grid (`region-*`). The accent colour is the `--accent` / `--on-accent` CSS variables set from `themeStyle`.
- **Audio** (`features/audio`): `engine.ts`/`synth.ts` drive Web Audio (recorded CC0 loops in `public/sounds/` plus sounds synthesised in the browser); `channels.ts` is the catalogue; `levels.ts`/`pulse.ts` produce per-channel levels that feed the 3D sphere.
- **Radio** (`features/lofi`): YouTube IFrame API with a hidden, offscreen player (`useYouTubeLofi.ts`). `STATIONS` is an ordered list; **the saved station is an index in prefs, so only append stations, never reorder or insert**. Stations must be live and embeddable (check `isLiveNow`/`playableInEmbed`); a stream that errors makes the player skip to the next one. Stations flagged `xmas` form the Christmas group (`FIRST_XMAS`).
- **Visual** (`features/visual`): `Scene3D` is a lazy Three.js/GLSL GPU particle sphere driven by `getLevels`; `Grain` is a still noise layer; both are skipped in calm mode (`prefs.calm`).
- **Tasks** (`features/tasks`): repository pattern in `data/`: `localRepo` (what runs by default) and `supabaseRepo` (only for self-hosters; sign-in is disabled by `SIGN_IN_ON = false` in `features/auth/flags.ts`). `schema.sql` in `supabase/` must stay idempotent. Descriptions use a TipTap editor (lazy chunk, `tasks/editor`); export formats in `tasks/export`.
- **i18n**: `src/i18n/locales/{es,en}/*.ts` are split by area and registered in `translate.ts`; add every user-visible string to both languages.
- **Self-hosted server** (`server/`, Bun + SQLite, `Dockerfile`): serves `dist/` and the ideas-survey endpoint; configured by `PORT`, `DATABASE_PATH`, `DIST_DIR`. `notices/` holds the new-version pill (polls `/version.json`, emitted by `versionPlugin` in `vite.config.ts`) and the survey (`__BUILD_ID__` and the survey flag are baked in at build time).
- **Licensing hygiene** (from CONTRIBUTING): new sounds must be CC0 and listed in `public/sounds/CREDITS.md`; new dependencies go in `THIRD_PARTY_LICENSES.md`; contributors sign off commits (`git commit -s`).

## Repo conventions

- Code, comments, commits and PRs are in English. Branch names like `feat/<name>`.
- Never add `Co-Authored-By`, "Generated with Claude Code" or any mention of Claude/Anthropic to commits, PR text or tracked files, and never use `claude/` branch names. `.claude/` is git-excluded; don't commit it.
- Worktrees (`.claude/worktrees/`, sibling folders) hold copies of the app; Vitest excludes `.claude/**`.
