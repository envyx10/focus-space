<div align="center">

<img src="docs/media/logo.svg" alt="" width="72" height="72" />

# Focus/Space

<img src="docs/media/demo-en.webp" alt="A 12-second session with sample tasks and a Pomodoro counting down: the particle sphere rests, breaks into waves as rain, fire and keyboard sounds are turned up in the mixer, and then focus mode fills the screen with the clock" width="100%" />

### A quiet room for deep work, in a browser tab.

Tasks with rich notes, a Pomodoro timer, an ambient sound mixer, a radio and a particle sphere that moves with your ambient sounds.<br />
All on one screen. No account, no setup.

<br />

[![License: AGPL-3.0](https://img.shields.io/badge/code-AGPL--3.0-ff4b1f?style=flat-square)](#credits-and-licenses)
[![Sounds: CC0](https://img.shields.io/badge/sounds-CC0-ff4b1f?style=flat-square)](public/sounds/CREDITS.md)
[![React 19 · Three.js](https://img.shields.io/badge/React%2019%20%C2%B7%20Three.js-0b0b0b?style=flat-square&logo=threedotjs&logoColor=white)](#tech-stack)
[![Docker image on GHCR](https://img.shields.io/badge/docker-ghcr.io%2Fenvyx10%2Ffocus--space-ff4b1f?style=flat-square&logo=docker&logoColor=white)](https://github.com/envyx10/focus-space/pkgs/container/focus-space)
[![English and Spanish](https://img.shields.io/badge/EN%20%C2%B7%20ES-bilingual-0b0b0b?style=flat-square)](#the-details)

<a href="https://focuspace.es"><img src="https://img.shields.io/badge/Try_it_now-focuspace.es-a78bfa?style=for-the-badge" alt="Try it now at focuspace.es" /></a>

<sub>Free, in your browser, nothing to install.</sub>

**English** · [Español](README.es.md)

<sub>[The idea](#the-idea) · [Features](#features) · [Alternatives](#alternatives) · [Self-hosting](#self-hosting) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Contributing](#contributing)</sub>

<br />

<img src="docs/media/hero-en.webp" alt="Focus/Space on a desktop: a task list with one high-priority task marked as now, a Pomodoro running at 24:39 over the particle sphere, and a mix of rain, fire and keyboard sounds next to the lofi radio" width="100%" />

<sub>A session in progress: tasks on the left, clock and sphere in the middle, mixer and radio along the bottom.</sub>

</div>

<br />

## The idea

Most focus apps are either a bare timer or a dashboard full of settings. Focus/Space sits in between. It puts **everything you need to start a session on one screen**, and it's calm enough to leave open all day on a second monitor.

You open the tab, pick what you're working on, start the clock and turn up some rain. That's the whole routine.

<table>
  <tr>
    <td width="33%" valign="top">
      <b>One screen</b><br />
      <sub>Timer, tasks, sound and radio share a single view. No menus to dig through to begin.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Nothing to sign up for</b><br />
      <sub>Works straight away and saves to your browser. No account, no email, no password.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Built to stay open</b><br />
      <sub>Dark, quiet and exact: the timer survives a reload and keeps time in background tabs.</sub>
    </td>
  </tr>
</table>

<br />

<a id="features"></a>

<sub>01 — TIMER</sub>

## Three ways to keep time

A large clock is the centre of the screen. Switch it between three modes with one click.

| Mode | What it does |
|---|---|
| **Clock** | Shows the local time, big and readable from across the room. |
| **Pomodoro** | 25 / 5 with a long break every 4. Presets for 50 / 10 and 90 / 20, or set your own durations. |
| **Free** | A plain countdown from 1 to 240 minutes. |

- **You stay in control.** Add 5 minutes, skip a phase, or stop the next phase from starting by itself.
- **Reload-proof.** The running phase is saved with its end time, so closing the tab doesn't lose it.
- **Alerts that suit you.** A countdown in the tab title, an optional browser notification and a chime with its own volume, down to *off*.
- **Stats.** Focus time today and over the last 7 days, plus your current streak.

<div align="center">
<img src="docs/media/calm-en.webp" alt="The Clock view showing the local time in the Swiss typeface, with calm mode on: no sphere and no grain behind the digits" width="100%" />
<br /><sub><b>Clock view with calm mode on.</b> The sphere and film grain step aside for an even quieter screen.</sub>
</div>

<br />

<sub>02 — TASKS</sub>

## A short list, always in sight

<div align="center">
<img src="docs/media/tasks-en.webp" alt="A task open full screen: the task list on the left and, on the right, its description with a heading, a checklist, a quote and a code block, plus priority buttons and the mark as done action" width="100%" />
<br /><sub>Clicking a task opens it full screen with its description.</sub>
</div>

<br />

<p>Write down what you're about to do, then mark one task as <b>active</b>. It follows you under the clock, so you always know what this session is for.</p>
<ul>
  <li>Add, rename (<kbd>✎</kbd>), complete and delete. Give tasks a <b>priority</b> (high, medium, low) and sort by it.</li>
  <li><b>Click a task to open it</b> full screen, with its <b>description</b>: a small document you write in place, Notion-style. Select text to format it, type <kbd>/</kbd> for headings, checklists, quotes, code or a divider, and paste or drop <b>images</b>. Fold the list away to give it the whole screen.</li>
  <li><b>Undo</b> a deletion with the button or <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Z</kbd>.</li>
  <li><kbd>Backspace</kbd> in the empty new-task box removes the last task.</li>
  <li>Clear completed tasks, <b>export</b> them as Word, a web page or JSON, and <b>import</b> those or a plain list (one per line; <code>- [x]</code> checkboxes work too).</li>
  <li>Everything, pasted images included, stays in your browser.</li>
</ul>

<div align="center">
<img src="docs/media/board-en.webp" alt="A task's whiteboard full screen: three hand-drawn boxes joined by arrows, Landing, Live demo and Sign-up, a dashed arrow with a question, the drawing tools on top and the running clock in the header" width="100%" />
<br /><sub><b>A whiteboard for each task.</b> Press <kbd>D</kbd> or open it from the task: draw, add shapes, arrows and text with <a href="https://excalidraw.com">Excalidraw</a>, export it as PNG or SVG, or add a picture of it to the task's description. The clock and the sound stay in sight. It is saved in this browser only: it doesn't sync with an account, and exported tasks don't include it.</sub>
</div>

<br />

<sub>03 — SOUND</sub>

## Your own background, mixed by hand

Five squares you can layer, each holding the channel you pick from 20 (nature, places, city, objects, noise, frequencies, meditation and more), most with several real recordings. Click a channel name to swap it. Next to them, a radio with its own volume.

<div align="center">
<img src="docs/media/mixer-en.webp" alt="The full screen with the mixer channel picker open over the first square: rain, fire, café, wind, keyboard, water, night, birds, thunder, noise, travel, drone, paper, ASMR, migraine, frequencies and spatial" width="100%" />
</div>

<br />

<table>
  <tr>
    <td width="50%" valign="top">
      <b>Ambient mixer</b>
      <ul>
        <li><b>Rain</b> (soft, window, storm, tent, metal roof), <b>fire</b> (campfire, fireplace), <b>café</b> (coffee shop, library, office, coworking, terrace), <b>wind</b> (soft, forest) and <b>keyboard</b> typing recorded on Cherry MX Blue, Brown and Red switches.</li>
        <li><b>Generated in the browser</b>: soft, dark sounds for headaches (deep noise, slow swell, warm hum), <b>frequencies</b> (alpha, theta, delta and beta binaural beats, 432 and 528 Hz) and <b>spatial</b> sounds that move around your head (orbit, chimes, sway). Binaural and spatial sounds need headphones. They are for comfort, not a medical treatment.</li>
        <li><b>Out and about</b>: a waterfall, owls and frogs, a car, a ship or the subway, the <b>city</b> at night, and <b>objects</b> such as a wall clock, a fan, a washing machine or a typewriter.</li>
        <li><b>Meditation</b>: a recorded Tibetan bowl, plus a gong, tingsha and small bells generated in the browser, struck now and then with silence in between.</li>
        <li>Mix with a click, a drag, the mouse wheel or the arrow keys.</li>
        <li><b>Save mixes</b> by name and switch between them from the star beside the mixer, or <b>share one with a link</b>: whoever opens it can apply it or save it.</li>
        <li><b>Mute everything</b> with <kbd>M</kbd>. The header shows when sound is off.</li>
        <li><b>Sleep timer</b>: after 15 to 90 minutes, the ambient sounds and the radio fade to silence. Your mix stays as it was.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <b>Radio</b>
      <ul>
        <li><b>Sixteen live stations</b>: late-night study beats, jazzy coffee-shop lofi, rainy café, gaming lofi, Disney piano, 80s city pop, chill R&amp;B, synthwave, rap and zen music for meditation and yoga.</li>
        <li>Its own volume, separate from the ambient mix.</li>
        <li>If a stream goes down, the radio skips to the next station by itself.</li>
      </ul>
    </td>
  </tr>
</table>

<br />

<sub>04 — FOCUS MODE</sub>

## Everything else disappears

Press <kbd>F</kbd> and the interface steps back. The clock grows to fill the screen, the browser goes fullscreen, and your task list stays beside it as a quiet, read-only column. <kbd>Esc</kbd> brings everything back.

<div align="center">
<img src="docs/media/focus-en.webp" alt="Focus mode: a huge 24:39 countdown fills the screen with the particle sphere behind it and a read-only list of four pending tasks on the right" width="100%" />
</div>

**The sphere.** Behind the clock, a Three.js sphere of 65,536 particles (32,400 on touch devices and on computers with 4 cores or fewer) is simulated entirely on the GPU. It follows the live level of each ambient channel, so the screen breathes with the sounds you mix. The radio plays inside a YouTube player whose audio can't be analysed, so it doesn't drive the sphere. Run the pointer (or a finger) over it and the particles part around it like water, lit in your accent colour, then settle back.

<br />

<sub>05 — CUSTOMIZATION</sub>

## Make the room yours

<div align="center">
<img src="docs/media/accents-en.webp" alt="The same session in four accent colours: violet with Syne, orange with Grotesk, teal with Swiss and amber with Unbounded" width="100%" />
<br /><sub><b>Any accent colour.</b> Seven quick picks or any colour you like. Text on the accent switches between dark and light to stay readable.</sub>
</div>

<br />

<div align="center">
<img src="docs/media/typefaces.webp" alt="The same clock in the five typefaces: Swiss, Grotesk, Syne, Mono and Unbounded" width="100%" />
<br /><sub><b>Five typefaces for the clock.</b> Swiss, Grotesk, Syne, Mono and Unbounded, each tuned so the digits keep the same width.</sub>
</div>

<br />

<div align="center">
<img src="docs/media/settings-en.webp" alt="The settings panel open beside the running timer: Pomodoro rhythm and durations, alerts, display options with language, calm mode, text size and accent colour, and sound" width="100%" />
<br /><sub>The settings panel opens beside the clock, without leaving the session.</sub>
</div>

<br />

<b>Settings, all in one panel</b> <kbd>?</kbd>
<ul>
  <li><b>Pomodoro rhythm</b>: presets or your own focus, break and long-break lengths.</li>
  <li><b>Alerts</b>: chime volume and browser notifications.</li>
  <li><b>Display</b>: language, calm mode, the weather, three text sizes and the accent colour.</li>
  <li><b>Sound</b>: mute everything and manage your saved mixes.</li>
  <li><b>Statistics</b>: today, the last 7 days and your streak.</li>
  <li><b>Shortcuts</b>: a reminder of every key, and a switch to turn the single-key ones off.</li>
</ul>
<sub>Everything is remembered in your browser.</sub>

<br />

<sub>06 — MOBILE</sub>

## On your phone too

Below 1024&nbsp;px the app becomes four tabs (focus, tasks, sounds and settings), with full-width controls and touch-sized targets. It ships a web app manifest, so you can add it to your home screen.

<div align="center">
<img src="docs/media/phones-en.webp" alt="Focus/Space on a phone in three screens: the running Pomodoro over the sphere, the task list, and the sounds tab with the lofi radio and the mixer" width="100%" />
</div>

<br />

<a id="the-details"></a>

## The details

**Breathe.** Guided breathing for a break or on its own: five techniques, sessions with an end, a tone to follow with your eyes closed, and guided practices in Spanish and English.

**Your link.** Paste a YouTube, Spotify or Apple Podcasts link and it plays on the same screen.

**English and Spanish.** Choose the language in Settings. It starts in your browser's language and is remembered.

**Always the latest version.** The app stays open for days, so it checks for a new deploy now and then. When there is one, a small **New version** pill appears in the header (a strip above the tab bar on phones): one press reloads, and your tasks and settings stay.

**Tell us what to build.** Where the server has the survey on (`SURVEY=1`), the app asks once what you would like to see next (right after the update if you already used the app, after a day of use if you are new); later the form lives in Settings. Answers are anonymous: only what you type is stored.

**Accessible by design.** Every control has a real role and label, sliders work with the keyboard, and the timer is readable by screen readers.

**Keyboard shortcuts.** They never fire while you type, with a modifier held, or on a focused button or slider.

| Key | Action |
|---|---|
| <kbd>Space</kbd> | Start / pause the timer |
| <kbd>N</kbd> | New task |
| <kbd>D</kbd> | Whiteboard of the open task, or the current one |
| <kbd>M</kbd> | Mute everything |
| <kbd>C</kbd> | Calm mode |
| <kbd>F</kbd> | Focus mode (<kbd>Esc</kbd> to leave) |
| <kbd>?</kbd> | Open / close settings |

<br />

## Alternatives

Looking for a Noisli, Moodist or Flocus alternative? They are good at different things, and one of them may suit you better.

| | Focus/Space | [Noisli](https://www.noisli.com) | [Moodist](https://moodist.mvze.net) | [Flocus](https://flocus.com) |
|---|---|---|---|---|
| **Price** | Free | Free plan (1.5 hours a day) and paid plans | Free | Free plan and a paid one |
| **Code** | Open source (AGPL-3.0), can be self-hosted | – | Open source (MIT), can be self-hosted | – |
| **Ambient sounds** | 20 channels, most with several sounds | 28 (16 on the free plan) | 84 | Yes, a few on the free plan |
| **Timer** | Pomodoro and countdown | Yes | Pomodoro and countdown | Pomodoro, countdown and stopwatch |
| **Tasks** | Yes, with rich notes | Text editor only | To-do list and notepad | Yes, up to 3 at a time on the free plan |
| **Music** | Live lofi radio, or your own YouTube, Spotify or Apple Podcasts link | Noise playlists | – | Playlists; your own services on the paid plan |
| **Beyond the browser tab** | Installable web app | Chrome extension, iOS and Android apps | Installable web app, works offline | – |

- **Pick Moodist** for the largest free sound library, or if you need a permissive licence.
- **Pick Noisli** for phone apps or a browser extension.
- **Pick Flocus** for a dashboard you decorate with themes.
- **Pick Focus/Space** to have the timer, the tasks, the mix and the radio on one quiet screen.

<sub>Taken from each product's own site in December 2026; "–" means the site doesn't mention it. Out of date? [Open an issue](https://github.com/envyx10/focus-space/issues).</sub>

<br />

---

<br />

<div align="center">

### For developers

<sub>Run it locally, add sync, or look under the hood.</sub>

</div>

## Self-hosting

With Docker, on amd64 or arm64:

```bash
curl -O https://raw.githubusercontent.com/envyx10/focus-space/main/docker-compose.yml
docker compose up -d
```

Open <http://localhost:8080>. Tasks and settings live in each browser; to sync them between devices, turn accounts on by setting `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` ([docs/SETUP.md](docs/SETUP.md)). What the server stores is in the `focus-space-data` volume, so it survives an update: `docker compose pull && docker compose up -d`.

Every variable, and building the image yourself: [docs/DEPLOY.md](docs/DEPLOY.md) (in Spanish).

## Quick start

You need a recent version of [Bun](https://bun.sh).

```bash
git clone https://github.com/envyx10/focus-space.git
cd focus-space
bun install
bun run dev
```

Open <http://localhost:5173>. That's it: tasks and preferences live in your browser.

> **Tip:** browsers block audio until you interact with the page. Click anywhere once and your saved mix will start.

### Accounts and sync (optional)

Accounts live on the self-hosted server (`server/`, Bun + SQLite, [better-auth](https://www.better-auth.com)): email and password, plus GitHub and Google once their keys are set. Tasks, settings and saved mixes sync between devices; what someone already has in the browser is saved to their account when they sign up or sign in. Without an account everything stays in the browser, as before.

1. Create a `.env` (git-ignored; Bun loads it) with a secret:

   ```env
   BETTER_AUTH_SECRET=<openssl rand -base64 32>
   BETTER_AUTH_URL=http://localhost:8080
   ```

2. `bun run dev:server` and open <http://localhost:8080>. The **Sign in** menu is there.

The Netlify build (`bun run build`) has no server, so it never shows accounts. GitHub and Google sign-in, and the production variables: [docs/SETUP.md](docs/SETUP.md). Self-hosting with Docker (Coolify): [docs/DEPLOY.md](docs/DEPLOY.md).

## Scripts

| Command | What it does |
|---|---|
| `bun run dev` | Dev server with hot reload |
| `bun run build` | Type-check and build to `dist/` (no accounts: the Netlify build) |
| `bun run build:server` | Same, with accounts available: the self-hosted build (`Dockerfile`) |
| `bun run preview` | Serve the production build locally |
| `bun run test` | Run the test suite (Vitest + Testing Library, plus `bun test` for the SQLite store) |
| `bun run lint` | Lint with oxlint |
| `bun run dev:server` | Build and serve the app with its server (`server/`) on :8080, survey included |
| `bun run feedback:local` / `feedback` | Print the ideas survey answers, local or from production |

## How it works

```
src/
├── app/            Composition: picks the layout and wires the shared state
│   ├── hooks/      useAppState (one state for both layouts), clock, immersive mode
│   ├── desktop/    The desktop grid and its header
│   └── mobile/     The phone shell: tabs, views, sheets and touch components
├── features/       One folder per domain, each with its components, hooks and logic
│   ├── timer/      Pomodoro and free timer: pure state machine, persistence, alerts
│   ├── tasks/      Task list: local and server repos, ordering, import and export, the description editor
│   ├── board/      Each task's whiteboard: Excalidraw in a lazy chunk, stored in IndexedDB
│   ├── notices/    New version notice and the ideas survey
│   ├── audio/      Web Audio engine, mixer, channels and level analysis
│   ├── lofi/       YouTube radio player with station fallback
│   ├── visual/     Three.js particle sphere, GLSL shaders, typefaces, film grain
│   ├── break/      Breathing invite and game for the breaks
│   ├── settings/   Settings panel, its options and controls
│   ├── stats/      Focus time per day and streaks
│   ├── auth/       Account session, sign-in actions and account menu
│   ├── prefs/      Volumes, mixes, accent colour and display options, persisted in the browser
│   └── weather/    Local weather for the header
├── shared/         Code with no domain: UI primitives, hooks and formatting helpers
├── i18n/           Dictionaries (es, en) split by area, provider and language detection
└── styles/         Design tokens and the global stylesheet
server/             The self-hosted server (Bun + SQLite): serves the app, keeps the accounts and their data, and stores survey answers
```

Imports go through the `@/` alias (`@/features/tasks/...`); only files in the same folder use relative paths.

- **The timer** keeps the wall-clock end time instead of counting ticks, so it stays exact in background tabs, and the whole state is saved so it survives a reload.
- **The sphere** reads levels from a Web Audio `AnalyserNode` on each ambient channel. YouTube's iframe can't be analysed, so the radio doesn't drive it: with only the radio on, the sphere keeps its slow idle breathing.
- **Three.js is lazy-loaded** after the first paint, so the clock and tasks show up instantly. So is the description editor, when a task is opened.
- **Descriptions are Markdown** under a [TipTap](https://tiptap.dev) editor, so sync, import and export read them as before. Pasted images are shrunk and kept in the browser's IndexedDB; the description only holds a reference to them.
- **Tasks are local-first.** On sign-in your browser's tasks are merged into your account (its copy wins conflicts; true duplicates are dropped). A change the server can't take is kept in the browser and sent again, and only what changed is sent, so two devices don't overwrite each other.
- **Translations are plain objects.** `src/i18n/locales/es/` is the source; `locales/en/` must have every key (the compiler and a test enforce it).

## Tech stack

[React 19](https://react.dev) · [TypeScript](https://www.typescriptlang.org) · [Vite](https://vite.dev) · [Three.js](https://threejs.org) + GLSL · Web Audio API · [TipTap](https://tiptap.dev) · [Excalidraw](https://excalidraw.com) · [better-auth](https://www.better-auth.com) · [Vitest](https://vitest.dev) + [Testing Library](https://testing-library.com) · [oxlint](https://oxc.rs) · [Bun](https://bun.sh) (+ SQLite on the server) · Docker on [Coolify](https://coolify.io) · [Netlify](https://netlify.com)

## Privacy

The public instance's policy is at [focuspace.es/privacy](https://focuspace.es/privacy) (`public/privacy.html`).

The app does no tracking across sites and sets no cookies of its own, except the session cookie of an account once you sign in. The public instance counts visits anonymously at its hosting, to know how many people use it (country, browser and page, never shared with anyone); this code collects none, so a self-hosted copy keeps no visit statistics. Everything else stays in your browser, pasted images included, unless you create an account on a server that has them: then your email, your tasks, settings and saved mixes are kept on that server, and each session records the IP address and browser it was opened from (better-auth uses them for sign-in limits). The ideas survey, if you answer it, stores only what you type: no account, no IP. Someone with an account can download or delete everything in it from **Account → Manage account**. Opening the app asks nothing of third parties. Only what you use does: the radio loads an official **YouTube** player the first time you press play, with YouTube's cookies; a link you paste plays in that service's own player (**YouTube**, **Spotify** or **Apple Podcasts**), with its cookies too; the guided practices in Breathe come from **SoundCloud** or **UCLA Mindful** when you pick one; and the weather, off until you turn it on, sends your location rounded to about 1 km to **Open-Meteo**.

## Contributing

It's a small project and contributions are welcome: ambient sounds, typefaces, translations or bug fixes.

1. Fork the repo and create a branch: `git checkout -b feat/my-idea`
2. Make your change and keep `bun run test` and `bun run lint` green.
3. Open a pull request explaining what it changes and why.

Adding a language means copying `src/i18n/locales/en/`, translating it and registering it in `src/i18n/translate.ts`. New sounds must be **CC0** (or otherwise free to redistribute) and listed in [public/sounds/CREDITS.md](public/sounds/CREDITS.md).

By opening a pull request you agree to the terms in [CONTRIBUTING.md](CONTRIBUTING.md): your code is released under AGPL-3.0, the author may relicense it, and your commits are signed off (`git commit -s`).

Ideas or bugs? [Open an issue](https://github.com/envyx10/focus-space/issues).

## Credits and licenses

Everything in this repository is free to read and use, but not everything is under the same license. Here is the whole picture.

| What | License | Details |
|---|---|---|
| **Source code** | [AGPL-3.0](LICENSE), © 2026 Pablo Gil Diaz (envyx10) | Use it, modify it, self-host it and even sell it. If you distribute it, or let people use your modified version over a network, you must offer them its source under the same license. Earlier versions keep the license they came with (see below). |
| **Logo and icons** | **All rights reserved**, not under the AGPL | `docs/media/logo.svg`, `public/favicon.svg` and `public/icon-512.png`, plus the link cards that show them (`public/og.png` and `docs/media/social-preview.png`). See [TRADEMARK.md](TRADEMARK.md). Replace them in your fork. |
| **Ambient and keyboard sounds**, chime | **CC0 1.0** (public domain) | Real recordings by [Freesound](https://freesound.org) authors. No attribution is required, but every file and author is listed in [public/sounds/CREDITS.md](public/sounds/CREDITS.md). The keyboard clips are trimmed, looped and level-matched. |
| **Screenshots** (`docs/media`) | AGPL-3.0, like the code | Captures of this app, taken for this README. |
| **Clock typefaces** | [SIL Open Font License 1.1](https://openfontlicense.org) | Inter Tight, Space Grotesk, Syne, JetBrains Mono and Unbounded, as [Fontsource](https://fontsource.org) packages served by the app. The whiteboard has its own: see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). |
| **Dependencies** | MIT (182), SIL OFL 1.1 (5), Apache-2.0 (2), ISC, BSD-3-Clause, 0BSD, CC0-1.0 and MIT with Zlib (1 each) in the shipped bundle | React, Three.js, TipTap, Excalidraw and the Markdown renderer, among others. Their full license texts are served at `/licenses.txt`. Full list with versions in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). |
| **Lofi radio** | Not part of this repository | An official YouTube embed. The streams belong to their owners and YouTube's terms apply. Focus/Space does not download, record or redistribute them. |

**Name and branding.** The name *Focus/Space*, its logo and its visual identity are not licensed. You may fork the code under the license above, but not present your fork as the original or reuse the name or logo. The rules, with examples, are in [TRADEMARK.md](TRADEMARK.md).

### Licensing questions

**Can I use it, self-host it or change it?** Yes, for yourself, your team or your company, commercially or not. If you only use it, or change it for yourself, you owe nothing.

**What do I have to share?** If you give a copy to someone, or run a modified version that other people use over a network, you must offer those people the source of your version under AGPL-3.0. Running it unmodified needs nothing more, as long as the source link in Settings stays where people can find it.

**Can I fork it and publish it?** Yes. Keep the license and copyright notices, use your own name and logo, and offer the source of your version: change the link in Settings (`REPO_URL` in `src/features/settings/options.ts`) and in `licenses-plugin.ts` so they lead to it.

**Can I sell it or offer it as a paid service?** Yes, under the same terms: whoever uses your version can get its source. If you need to keep your changes closed, write to me about a separate licence.

**What about someone who rebuilds it without using this code?** The license covers the code, not the idea or how it looks. That is why the name, the logo and the visual identity are protected separately.

**What license do earlier versions have?** The one they were published with. Before the commit "Relicense future versions from MIT to FSL-1.1-MIT" (3 November 2026) it is MIT. From that commit until the change to AGPL-3.0 (December 2026) it is FSL-1.1-MIT, and each of those versions also becomes MIT two years after its date. Those grants cannot be withdrawn.

This section is a summary to help you read the license. If they differ, the [LICENSE](LICENSE) text prevails. It is not legal advice.

**Trademarks.** *Cherry MX* is a trademark of Cherry GmbH and is used here only to describe the keyboard switches that were recorded. *Pomodoro Technique* is a registered trademark of Francesco Cirillo. React, Three.js, Vite, TypeScript, YouTube and the other names and logos in the badges belong to their owners. Focus/Space is an independent project, not affiliated with or endorsed by any of them.

<br />

<div align="center">
<img src="docs/media/logo.svg" alt="" width="32" height="32" />
<br />
<sub>Made for long focus sessions. If it helps you, a ⭐ helps others find it, and you can <a href="https://github.com/sponsors/envyx10">support the project</a> on GitHub Sponsors.</sub>
</div>
