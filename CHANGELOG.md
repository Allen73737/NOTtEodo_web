# Changelog (website)

## 22 Dec 2026: v1.1.0, OpenStreetMap place search & Play policy alignment
Brings the app's changes from 13–22 Dec (including release `1.1.0+3`) to the site:
- **App version synced (`app.json`)**: updated from `1.0.0+1` to `1.1.0+3` via `pnpm sync:all`.
- **Places updates** (`/features/places`, homepage Places act, FAQ): updated for searching named places and nearby spots by category via OpenStreetMap (`photon.komoot.io` and `overpass-api.de`), saving pins directly from shared or pasted Google Maps links, Cards/Editorial view parity, location-off warnings, and automatic re-arming with arrival catch-up when location returns.
- **Sync & reminders accuracy** (`/features/sync-backup`): reflects mid-sync edit preservation so active edits are never skipped or overwritten during sync.
- **Privacy policy 1.2 & Data safety 1.2**: updated for OpenStreetMap place search (~1 km rounded area, query only), Google Maps link parsing, explicit in-app location disclosure before permission prompts, removal of `USE_EXACT_ALARM` and `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, and single-contact `ACTION_PICK` clarification.
- **Play Console checklist**: marked `USE_EXACT_ALARM` and `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` removals complete and updated location disclosure and OpenStreetMap search notes.

## 12 Dec 2026: places, automations, and the policies to match
Brings the app's changes from 8–12 Dec to the site:
- **New act IX, "Places" (18:10)**: a lacquered 3D map pin drops out of the phone onto a paper map while geofence rings pulse, and an interactive map runs a little day: leave home, arrive at the office, stay ten minutes at the gym or church (the habit ticks itself), arrive at the market (the list is read aloud). Each fires the notification and spoken line the phone would show. Later acts renumbered X–XIV.
- **Automations** in the Plan act: carry-over, tasks from notes, planned free time and restock switch themselves on, then a rule of your own.
- **New feature pages**: /features/places and /features/automations, with illustrations recreated from the app.
- Notes (Ask AI makes tasks or a summary note), Tasks (drafts are kept; finished tasks leave Home after a day) and Reminders updated. Store listing gains a Places and automations paragraph.
- **Privacy policy 1.1 and data safety 1.1**: place reminders (location, also in the background, used on the phone only; address search through the phone's geocoding service), crash reports (what they contain, who reads them), new permissions, providers and retention. Play Console checklist updated, including the background-location declaration the next release needs.
- FAQ: why NOTtEodo asks for location, and what automations do.
- Database: the app's new announcements migration is synced, and a website migration keeps the announcement link allowlist and forced row-level security whichever migration created the table.

## Unreleased (4 Dec 2026): a sun that keeps the story's time, and truer 3D
- **The story's sun**: the 3D key light follows the homepage's clock as you scroll. It rises low and warm at dawn, stands high and white at noon and sets warm at dusk, then gives way to a dim moon. A matching sun glow travels the same arc behind the page.
- **Pointer lamp**: a small warm light follows the pointer (or the phone's tilt), so highlights slide across the metal as you move.
- **A 3D thermal receipt** prints up out of the phone's top edge during the Ceremonies act. It feeds in stepper steps, arcs back over the phone and flutters; the paper is printed on one side only.
- **Phone realism**: brushed (anisotropic) aluminium band, antenna breaks, USB-C port with tongue, speaker and mic holes, SIM tray seam, and camera lenses built as layered stacks with a frosted flash.
- **Wax seal realism**: wax with sheen, a wet clear-coat and a faint inner glow; an ebony and brass signet with a brushed die.
- Softer, more physical contact shadow under the phone.

## 4 Dec 2026: the app's rituals, on the web
Brings the app's changes from 27 Nov – 3 Dec to the site:
- **Daily Edition masthead** in the hero: issue number, volume and Dawn → Nocturne edition from the visitor's own clock; tap to unfold. Card in Cards, kicker and italic date over a rule in Editorial.
- **New act IX, "Ceremonies" (19:45)**: six of the app's ceremonies on one stage, with the app's timings and curves: the thermal receipt printer (stepped feed, print-head line, cutter bounce, split settlement and QR), Share dispatch, ledger coin, passport stamp, vault wax seal with brass signet, atelier hang-tag, and on-device bill scan. Each has a Cards face and an Editorial face. The 3D phone has a keyframe for it; later acts renumbered X–XIII.
- **Monogram wax seal** on the evening check-in: wax pools while you hold, then the signet strikes (1.14 → 0.90 → elastic 1.0, thud at 44%).
- **Oxblood luminescence**: a running Focus session dims the act, nav and rail to a quarter while the dial breathes on a 4-second halo.
- **Pinch to flatten**: pinch (touch or trackpad) on the view pad to melt Cards into Editorial; spread to lift them back.
- **Double-tap to edit** in the task demo.
- **Editorial marginalia**: act numerals hang in the left gutter on wide screens.
- Six new soft sound cues ported from the app's synthesiser (print, send, scan, coin, stamp, seal), all short, event-only and user-triggered.
- Palette: tan removed from the site-wide glow, the passport stamp and the maintenance dot, as in the app. Bronze stays only for Travel and 3D metal.
- Expenses copy updated for bill scanning, squads, net balances, currency, SMS paste, pace alerts and printed receipts.

## 0.1.0 (21 Nov 2026)
First complete build of the NOTtEodo website:
- Homepage film (17 chapters), WebGL ink field, persistent 3D world, three rendering paths
- Design system from the app's tokens; Cards/Editorial and Ivory/OLED across the site
- Motion library ported from the app; Poster Studio (69 posters)
- Google Play compliance pack; account deletion on the web
- Download page with live releases, APK pipeline, changelog + RSS, status, App Links
- Accounts, support, Admin Portal (13 tabs), App Simulator
- Supabase platform migration with RLS tests; app hand-off package
