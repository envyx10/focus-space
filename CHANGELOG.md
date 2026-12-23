# Changelog

What changes for the people who use Focus/Space or run their own copy. Versions follow [semver](https://semver.org).

## Unreleased

- Closing the app with the timer on: the block under way counts and its break runs, but the next block waits until you are back.
- Opening a task that starts with a picture no longer leaves it selected, where the first key typed replaced it.
- Whiteboards and pasted images travel with the account, up to 50 MB. Drawing the same board on two devices keeps both drawings, and what is drawn offline is sent later. They are also in the copy of your data and go away with the account. If you run your own copy: they are kept in `media.db`, next to the database (see `docs/DEPLOY.md`).
- The Santa hat no longer covers the Reset button; small buttons are easier to hit and greys easier to read.
- The page at `/conoce` is redrawn: the rhythm as a time line with real hours, the shortcuts on a keyboard you can press, questions and answers side by side, and a look at the desktop app on its way.
- Pressing next twice quickly no longer stops the radio.
- The page that tells what Focus/Space is, also in English: in the browser's language, or the one picked there or in the app.
- The app's address is now `/app`. If you run your own copy, it is still at `/` too; with `LANDING_HOME=1`, `/` shows the page that tells what Focus/Space is.

## 1.2.1 · 2026-12-22

- New license: from this version the code is under PolyForm Strict 1.0.0. It stays public and you may run your own copy for noncommercial use, but not sell, change or distribute it. Up to 1.2.0, each version keeps the license it came with.
- The project no longer takes code from outside. Bugs and ideas are welcome in the issues.

## 1.2.0 · 2026-12-22

**New**
- A whiteboard for each task, with Excalidraw (<kbd>D</kbd>).
- Accounts on the self-hosted server: tasks, settings and mixes on every device, with email, Google or GitHub. From **Account → Manage account** people download their data, change the password, sign out everywhere or delete the account.
- Guided breathing with five techniques, sessions and guided practices; sixteen more sounds; mixes shared by link.
- A published Docker image, `ghcr.io/envyx10/focus-space`, with a `docker-compose.yml`.
- A page that tells what Focus/Space is, at `/conoce`.

**Safer with what you write**
- A change stays in the browser until the server has it, and only what changed is sent, so devices and tabs do not overwrite each other.
- The server keeps a daily copy of its database for a week.

**Privacy**
- Opening the app asks nothing of third parties: YouTube loads when you press play, the typefaces come with the app, and the weather is off until you turn it on in Settings (also for those who had it on).

**Fixed**
- Black screens after signing in, or when a new version came out with the app open.
- Time with the computer asleep no longer counts as focus.

**If you run your own copy**
- The code of this version is under the AGPL-3.0. Earlier versions keep the license they came with.
- Supabase is gone: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` do nothing. Accounts are set up with `BETTER_AUTH_SECRET` (see `docs/SETUP.md`).
- New variables: `SURVEY` (off unless it is `1`), `BACKUP_DAYS` and `TRUST_PROXY` (see `docs/DEPLOY.md`).

## 1.1.0 and 1.0.0

Published before this file existed: the Pomodoro, tasks, the mixer, the radio, the sphere and the Christmas decorations.
