<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hero-dark.svg">
  <img alt="NOTtEodo: Curate your everyday. The ribbon N drawn on a 24-hour dial." src=".github/readme/hero-light.svg" width="100%">
</picture>

<br>

<a href="#i--one-day-dawn-to-dawn"><img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-7A1F2B?style=flat-square&labelColor=1A1614"></a>
<a href="#i--one-day-dawn-to-dawn"><img alt="React 19" src="https://img.shields.io/badge/React-19-7A1F2B?style=flat-square&labelColor=1A1614"></a>
<a href="#iv--whats-inside"><img alt="Three.js" src="https://img.shields.io/badge/Three.js-R3F-7A1F2B?style=flat-square&labelColor=1A1614"></a>
<a href="#ix--database"><img alt="Supabase" src="https://img.shields.io/badge/Supabase-RLS-7A1F2B?style=flat-square&labelColor=1A1614"></a>
<a href="#vi--quick-start"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-7A1F2B?style=flat-square&labelColor=1A1614"></a>
<a href="#vi--quick-start"><img alt="pnpm workspace" src="https://img.shields.io/badge/pnpm-workspace-7A1F2B?style=flat-square&labelColor=1A1614"></a>

<br><br>

**The website, 3D story, in-browser simulator, admin portal and backend for _NOTtEodo_,**<br>
**a calm, private Android app for notes, tasks, plans, habits, money, wardrobe, travel and journal.**

<sub>

[The story](#i--one-day-dawn-to-dawn) &nbsp;·&nbsp; [Two views](#ii--two-views-of-every-screen) &nbsp;·&nbsp; [Ceremonies](#iii--every-entry-a-small-ceremony) &nbsp;·&nbsp; [Inside](#iv--whats-inside) &nbsp;·&nbsp; [Architecture](#v--architecture) &nbsp;·&nbsp; [Quick start](#vi--quick-start) &nbsp;·&nbsp; [Scripts](#viii--scripts) &nbsp;·&nbsp; [Docs](#xi--the-library)

</sub>

</div>

> [!NOTE]
> **The app is the single source of truth.** The Android app (`com.notteodo.notteodo`) decides the design language, motion physics, colour tokens, typography, screenshots and help content. Sync scripts pull them from the app and `pnpm check:drift` fails CI the moment the two disagree.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg">
  <img alt="" src=".github/readme/rule-light.svg" width="100%">
</picture>

## I · One day, dawn to dawn

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/day-dark.svg">
  <img alt="A timeline of the homepage's fourteen acts from 06:00 to 06:00 the next day, with a sun crossing the sky and a moon at night." src=".github/readme/day-light.svg" width="100%">
</picture>

The homepage is not a page of sections. It is **one day in fourteen pinned acts**, from 06:00 to the next dawn. A single persistent 3D stage travels with the reader: the ribbon **N** turns in ink at dawn, settles into the back of a phone, and the phone carries the story from act to act.

- **A sun that keeps the story's time.** The 3D key light follows the story clock as you scroll. It rises low and warm at dawn, stands high and white at noon and sets warm at dusk, then a dim moon takes over. A matching glow travels the same arc behind the page.
- **A jeweller's lamp** follows your pointer, or the phone's tilt, so highlights slide along the brushed aluminium band, across the lenses and over the polished N.
- **Real screenshots under real glass.** Each act's screen is the app's own screenshot, changed with the app's transitions (push, tap, zoom) under a glass layer that catches the light.

<details>
<summary><b>The fourteen acts</b></summary>
<br>

| | Time | Act | What happens |
|---|---|---|---|
| — | 06:00 | **Dawn** | The ribbon N turns in ink; tap it and it spins |
| I | 06:30 | **One app** | The phone rises with its back to you; the N seats into it |
| II | 07:05 | **Capture** | One line becomes a task, a note, an expense, an event |
| III | 08:00 | **Two views** | The phone melts from Cards to Editorial as you scroll |
| IV | 09:00 | **The tour** | Eleven worlds of the app, one screen at a time |
| V | 09:30 | **Every part** | Fourteen modules in orbit around a smaller phone |
| VI | 10:15 | **Plan** | Tick a task and an ink line strikes through it |
| VII | 11:30 | **Focus** | A watchmaker's dial; a session dims the world to oxblood |
| VIII | 13:20 | **Money** | A ledger of the week rises behind the phone |
| IX | 19:45 | **Ceremonies** | A thermal receipt prints out of the phone, in 3D |
| X | 21:30 | **Ritual** | Hold, wax pools, the monogram signet strikes |
| XI | 22:00 | **Nodo** | Memories orbit, and are forgotten on request |
| XII | 23:00 | **Privacy** | The phone steps back into the dark |
| XIII | 06:00 | **Tomorrow** | One slow turn, and the N lifts out again |

</details>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg">
  <img alt="" src=".github/readme/rule-light.svg" width="100%">
</picture>

## II · Two views of every screen

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/views-dark.svg">
  <img alt="Three cards pinched together flatten into an editorial list of tasks, then lift back into cards." src=".github/readme/views-light.svg" width="100%">
</picture>

Like the app, the whole site has two faces. **Cards** is tactile and alive: rounded pods, soft depth, chips. **Editorial** is words on paper: no boxes, no shadows, hairlines and typography only, with roman numerals hanging in the margin. Pinch the cards and they melt flat; spread the page and they lift back. Every page, every ceremony and the 3D phone's own screen follow the switch. Each face also has an **Ivory** day theme and a true **OLED black** night theme.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg">
  <img alt="" src=".github/readme/rule-light.svg" width="100%">
</picture>

## III · Every entry, a small ceremony

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rituals-dark.svg">
  <img alt="Three animated ceremonies: a thermal receipt printing, a brass signet pressing an oxblood wax seal, and a passport stamp slamming down." src=".github/readme/rituals-light.svg" width="100%">
</picture>

The app marks moments with small physical rituals, and the site lets you perform them, with the app's own timings, curves and synthesised sounds:

| Ceremony | In the app | On the site |
|---|---|---|
| **The receipt** | Split a bill | A thermal printer feeds the slip line by line (stepper pauses, print-head glow, cutter bounce), then *Share* sends it off |
| **The ledger** | Log an expense | A coin flips, drops and bounces into the ledger slot |
| **The stamp** | Start a trip | A customs stamp slams down; ink splatters and fades |
| **The seal** | Seal a private page | Molten wax pools and a brass signet presses the N |
| **The tag** | Curate a find | A hang-tag drops and swings to rest on a damped pendulum |
| **The scanner** | Scan a bill | A beam reads the bill on-device and pulls out the total |

Sound is **off until you turn it on**, and even then it is restraint itself: short, soft, low cues on real events only. No loops, no drones and nothing on hover.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg">
  <img alt="" src=".github/readme/rule-light.svg" width="100%">
</picture>

## IV · What's inside

<table>
<tr>
<td width="50%" valign="top">

### ◐ The 3D stage
One persistent **Three.js / React Three Fiber** canvas behind the whole story, with a hand-built phone: a brushed anisotropic band, antenna breaks, USB-C, speaker grille, SIM tray and layered camera lenses. It is lit by a procedural studio environment, the story sun and the pointer lamp. Pixel density follows the frame rate; GPU tiering (`detect-gpu`) picks a **full**, **lite** or **reduced** path; everything sleeps off-screen.

</td>
<td width="50%" valign="top">

### ◑ The simulator · `/try`
A zero-install, in-browser recreation of the app: its gestures, typography and card transitions, guided tours and quick presets, playable with a mouse, a finger or a keyboard.

</td>
</tr>
<tr>
<td valign="top">

### ◒ The admin portal · `/admin`
Thirteen operational tabs: **Releases** (APK uploads, SHA-256, rollout, changelogs), **Feedback**, **CMS & Legal**, **Database & Cloud**, **Users & AI** and more. Every request is gated by Supabase SSR auth and the PostgreSQL `public.is_app_admin()` function.

</td>
<td valign="top">

### ◓ Zero drift
`frontend/scripts/` reads colour tokens, motion curves, help content, screenshots and the logo straight from the app. `pnpm check:drift` fails when the site falls behind; `pnpm lint:colors` rejects any colour that is not a brand token.

</td>
</tr>
<tr>
<td valign="top">

### ◔ Offline first
Without Supabase credentials the site still runs, on build-time data and graceful offline states, with no uncaught errors.

</td>
<td valign="top">

### ◕ Accessible by default
No-JavaScript fallbacks, `prefers-reduced-motion` honoured everywhere (even in the animations on this page), keyboard paths through every demo, and axe-core checks in Playwright.

</td>
</tr>
</table>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg">
  <img alt="" src=".github/readme/rule-light.svg" width="100%">
</picture>

## V · Architecture

```
NOTtEodo_Web/
├── frontend/                        Next.js 16 (App Router, Turbopack)
│   ├── src/
│   │   ├── app/
│   │   │   ├── (site)/              The film (/), features, simulator (/try), guides, help,
│   │   │   │                        download, brand, legal…
│   │   │   ├── admin/               13-tab admin portal, gated by is_app_admin()
│   │   │   ├── api/                 Download telemetry, feedback, health, revalidation
│   │   │   └── .well-known/         Android App Links verification
│   │   ├── components/film/         The story's acts, demos and ceremonies
│   │   ├── three/                   The 3D journey (timeline, objects, lights) and the ink field
│   │   ├── motion/                  Motion primitives ported from the app's physics
│   │   ├── simulator/               The in-browser app simulator
│   │   ├── lib/                     Supabase SSR clients, platform data, sound, search
│   │   └── styles/                  Tokens, editorial typography, film, rituals
│   ├── poster-studio/               Headless renderer for 69 marketing posters
│   ├── scripts/                     Token / content / screenshot sync, drift checks, README art
│   └── tests/                       Vitest, Playwright E2E, PGlite RLS tests
├── backend/supabase/                Migrations and in-memory database fixtures
├── docs/                            Audit, creative direction, motion, contracts, runbooks
├── app-handoff/                     Dart / Kotlin patches handed back to the app
└── .github/readme/                  The animated art on this page (generated)
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg">
  <img alt="" src=".github/readme/rule-light.svg" width="100%">
</picture>

## VI · Quick start

**You need:** Node.js `>= 22`, pnpm `>= 10`. Python 3 with `fonttools` and `brotli` is optional, and only for rebuilding font subsets.

```bash
git clone https://github.com/Allen73737/NOTtEodo_web.git
cd NOTtEodo_web
pnpm install
cp frontend/.env.example frontend/.env.local   # leave it empty for Offline Preview Mode
pnpm dev                                       # http://localhost:3000
```

## VII · Configuration

<details>
<summary><b>Environment variables</b></summary>
<br>

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical URL of the website |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project API endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anonymous client key |
| `NEXT_PUBLIC_PLAY_STORE_URL` | Public | Google Play listing URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Elevated key for server-side operations |
| `SUPPORT_EMAIL` | Server | Where support messages are routed |
| `REVALIDATE_SECRET` | Server | Bearer token for on-demand ISR revalidation |
| `DOWNLOAD_HASH_SALT` | Server | Salt for private APK download telemetry |
| `RESEND_API_KEY` | Server | Resend key for transactional email |
| `RESEND_FROM` | Server | Verified sender address |
| `ANDROID_CERT_SHA256_APP_SIGNING` | Server | App signing certificate fingerprint for App Links |
| `ANDROID_CERT_SHA256_UPLOAD` | Server | Upload key certificate fingerprint for App Links |

</details>

## VIII · Scripts

Run from the root or from `frontend/`.

| Script | What it does |
|---|---|
| `pnpm dev` | Development server (Turbopack) |
| `pnpm build` · `pnpm start` | Production build (runs `sync:all` first) and server |
| `pnpm typecheck` | Strict TypeScript across the workspace |
| `pnpm lint` | ESLint plus `lint:colors`, which rejects any non-token colour |
| `pnpm test` | Vitest unit tests and in-memory PGlite RLS tests |
| `pnpm test:e2e` | Playwright: accessibility, admin gating, simulator, themes |
| `pnpm sync:all` | Pull tokens, content, screenshots and theme hashes from the app |
| `pnpm check:drift` | Fail if anything generated no longer matches the app |
| `pnpm posters` | Render the poster studio |
| `pnpm readme:art` | Regenerate the animated SVGs on this page from the brand sources |
| `pnpm check:server-only` | Make sure server secrets never reach client code |

## IX · Database

`backend/supabase/migrations/`:

- **`20261121000000_website_platform.sql`**: `platform_config` (flags, maintenance, minimum versions), `releases` (APKs, notes, download stats), `announcements`, and `admin_users` with `public.is_app_admin()` for RLS.
- **`20261122000000_page_feedback.sql`**: `page_feedback` ("Was this helpful?", ratings, comments) with scheduled pruning.

The tests run the real migrations and RLS policies inside Vitest with [`@electric-sql/pglite`](https://github.com/electric-sql/pglite), with no Docker and no network. To apply to a live project: `supabase db push`.

## X · Quality

```bash
pnpm typecheck && pnpm lint    # types, lint, brand colours
pnpm test                      # unit + database RLS
pnpm test:e2e                  # no-JS fallbacks, axe, keyboard paths, admin gating, themes
```

## XI · The library

| | |
|---|---|
| [APP_AUDIT.md](docs/APP_AUDIT.md) | The app, audited: tokens, motion curves, data flows, constraints |
| [CREATIVE_DIRECTION.md](docs/CREATIVE_DIRECTION.md) | The visual narrative, the storyboard, the aesthetic pillars |
| [MOTION_SYSTEM.md](docs/MOTION_SYSTEM.md) | Springs, timings and gesture mechanics |
| [PLATFORM_CONTRACT.md](docs/PLATFORM_CONTRACT.md) | Shared APIs, schemas and deep links |
| [POSTER_STUDIO.md](docs/POSTER_STUDIO.md) | The programmatic poster pipeline |
| [RUNBOOKS.md](docs/RUNBOOKS.md) | Operations, incidents, releases and database care |
| [CHANGELOG.md](CHANGELOG.md) | What changed, and when |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/rule-dark.svg">
  <img alt="" src=".github/readme/rule-light.svg" width="100%">
</picture>

<div align="center">

### Colophon

<img alt="Oxblood #7A1F2B" src="https://img.shields.io/badge/Oxblood-7A1F2B-7A1F2B?style=flat-square&labelColor=7A1F2B">
<img alt="Blush #D0485A" src="https://img.shields.io/badge/Blush-D0485A-D0485A?style=flat-square&labelColor=D0485A">
<img alt="Rosewood #B5505E" src="https://img.shields.io/badge/Rosewood-B5505E-B5505E?style=flat-square&labelColor=B5505E">
<img alt="Ivory #F7F3EE" src="https://img.shields.io/badge/Ivory-F7F3EE-F7F3EE?style=flat-square&labelColor=1A1614">
<img alt="Obsidian #1A1614" src="https://img.shields.io/badge/Obsidian-1A1614-1A1614?style=flat-square&labelColor=1A1614">
<img alt="OLED #000000" src="https://img.shields.io/badge/OLED-000000-000000?style=flat-square&labelColor=000000">

<sub>Set in <b>Bodoni Moda</b> and <b>DM Sans</b>, with <b>Space Grotesk</b> for figures. No blue, teal, green, gold or neon, anywhere.<br>
The art on this page is generated from the brand's own sources by <code>pnpm readme:art</code>, plays in light and dark,<br>and holds still for anyone who prefers reduced motion.</sub>

<br><br>

<sub>All rights reserved. Proprietary software of NOTtEodo.</sub>

</div>
