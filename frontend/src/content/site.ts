/**
 * Site content model. Every claim here was checked against the app source
 * (docs/APP_AUDIT.md). Help text itself comes from app_guide.json; this file adds the
 * marketing layer: headlines, benefits, ordering and which real screenshot to show.
 */
import type { Persona } from "@/lib/prefs";

export type ShotScreen =
  | "home"
  | "notes"
  | "tasks"
  | "planner"
  | "habits"
  | "expenses"
  | "expenses-nodo"
  | "focus"
  | "nodo"
  | "travel"
  | "journal"
  | "moodboard"
  | "quick-add";

export type Module = {
  slug: string;
  name: string;
  /** app_guide.json section id */
  guide: string;
  icon: string;
  /** Bodoni italic chapter line */
  line: string;
  summary: string;
  benefits: [string, string, string];
  shot?: ShotScreen;
  /** Recreated illustration shown when no real screenshot exists. */
  illustration?: "customization" | "widgets" | "vault" | "shopping" | "wardrobe" | "capture" | "rewards" | "notifications" | "sync" | "places" | "automations";
  related: string[];
  personas: Partial<Record<Persona, number>>;
  set: "workspace" | "life" | "system";
};

export const modules: Module[] = [
  {
    slug: "notes",
    name: "Notes",
    guide: "notes",
    icon: "NotebookPen",
    line: "Your thoughts, connected.",
    summary:
      "A notebook that links itself. Organise notes in launcher-style folders with mini previews and folder tabs, map your links, and ask your notes questions. Ask AI can turn them into tasks or a fresh summary note.",
    benefits: [
      "Launcher-style folders with 4-note previews, dedicated tabs, and group menus.",
      "Ask your notes, then make tasks from them or save a summary note, in one tap.",
      "Deleting a note tears it away like paper, and it waits in the Bin.",
    ],
    shot: "notes",
    related: ["tasks", "journal", "nodo"],
    personas: { students: 3, creatives: 2, professionals: 2 },
    set: "workspace",
  },
  {
    slug: "tasks",
    name: "Tasks",
    guide: "tasks",
    icon: "CircleCheck",
    line: "Cross it off. Feel it.",
    summary:
      "Write a task the way you'd say it: “call mom tomorrow 5pm”. NOTtEodo picks out the time. Normal, high or urgent; Today, Upcoming, Anytime and Done; and finishing one draws an ink line through it.",
    benefits: [
      "Plain-words entry understands dates and times, and a half-written task is kept as a draft.",
      "Finished tasks leave Home after a day; they stay in Done and your history.",
      "An ink strike for every finished task, and a seal when the day is done.",
    ],
    shot: "tasks",
    related: ["planner", "habits", "focus-dial"],
    personas: { students: 3, professionals: 3 },
    set: "workspace",
  },
  {
    slug: "planner",
    name: "Planner",
    guide: "planner",
    icon: "CalendarRange",
    line: "An open day, well planned.",
    summary:
      "Events and dated tasks on one calm timeline. Swipe through the week, add an event in a line, and bring calendars in or out with .ics files.",
    benefits: [
      "Events and tasks share one timeline.",
      "Import and export standard .ics calendar files.",
      "Reminders arrive at the minute you set.",
    ],
    shot: "planner",
    related: ["tasks", "notifications", "travel"],
    personas: { professionals: 3, students: 2 },
    set: "workspace",
  },
  {
    slug: "habits",
    name: "Habits",
    guide: "habits",
    icon: "Flame",
    line: "Small things, done often.",
    summary:
      "Start with one habit. A heatmap shows the days you kept it, streaks count up, and a daily check-in seals the day with a press of your thumb.",
    benefits: [
      "Heatmaps and streaks that read at a glance.",
      "Streak freezes for the days life gets in the way.",
      "A wax-seal check-in to close each day.",
    ],
    shot: "habits",
    related: ["rewards", "focus-dial", "journal"],
    personas: { students: 2, creatives: 2, professionals: 1 },
    set: "life",
  },
  {
    slug: "focus-dial",
    name: "Focus Dial",
    guide: "focus",
    icon: "Timer",
    line: "Time, well kept.",
    summary:
      "A watchmaker’s dial for deep work. Choose 15, 25, 45, 60 or 90 minutes, or set your own, add ambient sound, and start it from the dial, a launcher shortcut or the Quick Settings tile.",
    benefits: [
      "Breguet-style hands sweep the session.",
      "Ambient sound for the length of the session.",
      "Start from the Quick Settings tile without opening the app.",
    ],
    shot: "focus",
    related: ["tasks", "habits", "widgets"],
    personas: { students: 3, professionals: 2, creatives: 1 },
    set: "workspace",
  },
  {
    slug: "expenses",
    name: "Expenses",
    guide: "expenses",
    icon: "Wallet",
    line: "Every rupee, accounted for.",
    summary:
      "A monthly budget with a per-day allowance, category limits that work like envelopes, subscriptions and recurring costs, and pace alerts before you overspend. Scan a bill with the camera and it is read on your phone; split it with your squad and print a paper receipt with a UPI QR to settle up.",
    benefits: [
      "See what you can spend today, not just this month.",
      "Scan a bill on-device; paste a bank SMS; spend in any currency.",
      "Split with squads, see net balances, share a printed receipt.",
    ],
    shot: "expenses",
    related: ["shopping", "travel", "nodo"],
    personas: { students: 2, professionals: 2, travellers: 2 },
    set: "life",
  },
  {
    slug: "wardrobe",
    name: "Wardrobe",
    guide: "wardrobe",
    icon: "Shirt",
    line: "Dressed for the day.",
    summary:
      "Keep your garments with photos, season and fabric, build outfits from them, see today’s look on Home and put it on your home screen.",
    benefits: [
      "Garments with photos, season and fabric.",
      "An outfit-of-the-day widget.",
      "Nodo suggests looks from what you own.",
    ],
    illustration: "wardrobe",
    related: ["moodboard", "travel", "widgets"],
    personas: { creatives: 3, travellers: 1 },
    set: "workspace",
  },
  {
    slug: "travel",
    name: "Travel",
    guide: "travel",
    icon: "Plane",
    line: "Packed for the trip.",
    summary:
      "Each trip is a ticket-style card with a departure countdown, a packing checklist, shared spending with settlements, and an itinerary you can export as a PDF or HTML dossier.",
    benefits: ["A countdown on a ticket-style card.", "Packing lists by essentials, clothing, electronics and toiletries.", "Shared trip spending, settled fairly."],
    shot: "travel",
    related: ["planner", "expenses", "wardrobe"],
    personas: { travellers: 3 },
    set: "life",
  },
  {
    slug: "journal",
    name: "Journal",
    guide: "journal",
    icon: "BookOpen",
    line: "Keep what mattered.",
    summary:
      "Dated entries with a mood, text and voice recordings. A memo can become a note, task or expense. Private entries can live behind the Vault.",
    benefits: ["Entries with a mood.", "Voice memos you can turn into notes, tasks or expenses.", "An evening review and Zen mode for quieter days."],
    shot: "journal",
    related: ["vault", "habits", "notes"],
    personas: { creatives: 3, students: 1 },
    set: "life",
  },
  {
    slug: "moodboard",
    name: "Moodboard",
    guide: "moodboard",
    icon: "LayoutGrid",
    line: "Collect what moves you.",
    summary:
      "Polaroid-style cards that flip to show a handwritten note on the back. Organise pins into boards from the card menu or board tabs, and share photos in from any app.",
    benefits: ["Polaroid cards with a note on the back.", "Board tabs and one-tap board assignment in both views.", "Share photos or links in from any app."],
    shot: "moodboard",
    related: ["wardrobe", "journal", "capture"],
    personas: { creatives: 3, travellers: 1 },
    set: "life",
  },
  {
    slug: "shopping",
    name: "Shopping",
    guide: "shopping",
    icon: "ShoppingBag",
    line: "Nothing forgotten at the shop.",
    summary: "Lists you tick off as you buy, sorted in store order with aisle headers: produce, bakery, dairy.",
    benefits: ["Sorted in store order.", "Tick as you go.", "Add items from Capture."],
    illustration: "shopping",
    related: ["expenses", "capture", "planner"],
    personas: { students: 1, professionals: 1 },
    set: "life",
  },
  {
    slug: "vault",
    name: "Vault",
    guide: "vault",
    icon: "LockKeyhole",
    line: "Private, even from a borrowed glance.",
    summary:
      "Private notes and entries behind a PIN or your fingerprint, encrypted on the device. Forget the PIN and you can still get in with biometrics, your account or a backup.",
    benefits: ["PIN or biometric unlock.", "Encrypted on the device.", "Recovery that doesn't need us."],
    illustration: "vault",
    related: ["journal", "sync-backup", "notes"],
    personas: { professionals: 1, creatives: 1 },
    set: "system",
  },
  {
    slug: "widgets",
    name: "Home-screen widgets",
    guide: "widgets",
    icon: "LayoutDashboard",
    line: "Your day, before you open the app.",
    summary:
      "Design widgets in the Widget Studio: sticky memo, daily checklist, Polaroid pin, outfit of the day, budget meter, voice memo, boarding pass and focus clock.",
    benefits: ["Eight widget styles.", "Shows your level and the next badge.", "Tap a widget to open that part of the app."],
    illustration: "widgets",
    related: ["focus-dial", "wardrobe", "expenses"],
    personas: { creatives: 2, travellers: 2, students: 1 },
    set: "system",
  },
  {
    slug: "capture",
    name: "Quick capture",
    guide: "capture",
    icon: "Zap",
    line: "Say it once. It finds its place.",
    summary:
      "Type one line and it becomes a task, note, expense or event. Capture from the Home chip, the dock, the app-icon shortcuts, the Quick Settings tile, or share text, links and photos from any app.",
    benefits: ["One line, four destinations.", "A Quick Settings tile and launcher shortcuts.", "Share text, links and photos from any app."],
    shot: "quick-add",
    illustration: "capture",
    related: ["tasks", "notes", "expenses"],
    personas: { professionals: 3, students: 2, creatives: 2, travellers: 2 },
    set: "system",
  },
  {
    slug: "nodo",
    name: "Nodo",
    guide: "nodo",
    icon: "Sparkles",
    line: "A companion that forgets on request.",
    summary:
      "Nodo knows your tasks, notes, habits, budget and schedule, can add things for you, and remembers what you tell it. You can review and erase every memory. Without an account, Nodo answers on the device from your own items.",
    benefits: [
      "Adds tasks, notes and expenses when you ask.",
      "Memory you can read and erase.",
      "On-device answers when the cloud is off.",
    ],
    shot: "nodo",
    related: ["notes", "expenses", "travel"],
    personas: { professionals: 2, students: 2 },
    set: "system",
  },
  {
    slug: "notifications",
    name: "Reminders",
    guide: "notifications",
    icon: "BellRing",
    line: "On time, every time.",
    summary:
      "Reminders at the exact minute you set, daily nudges you can tune, and quiet hours. Reminders are set again after a restart or a timezone change, and place reminders find you when you arrive.",
    benefits: ["Reminders at the exact minute.", "Quiet hours, and a kill switch for everything.", "Set again after a restart, or when you reach a place."],
    illustration: "notifications",
    related: ["places", "tasks", "habits"],
    personas: { professionals: 2, students: 2 },
    set: "system",
  },
  {
    slug: "places",
    name: "Places",
    guide: "places",
    icon: "MapPin",
    line: "It remembers where you're going.",
    summary:
      "Search named places or nearby spots by kind, share a pin straight from Google Maps, or save from where you stand. When you arrive, leave or stay a while, NOTtEodo reminds you, reads it aloud in your phone's own voice, or ticks the task or habit off—and re-arms itself automatically when location returns. Follows Cards and Editorial views, and your location never leaves the phone.",
    benefits: [
      "Search nearby by kind, or save any spot straight from a Google Maps link.",
      "Arrive, leave, or stay ten minutes—and catch up if location returns later.",
      "Reads your shopping list aloud or ticks off the habit, in Cards or Editorial view.",
    ],
    illustration: "places",
    related: ["automations", "habits", "shopping"],
    personas: { professionals: 2, students: 2, travellers: 2 },
    set: "system",
  },
  {
    slug: "automations",
    name: "Automations",
    guide: "automations",
    icon: "Workflow",
    line: "It runs itself, quietly.",
    summary:
      "Unfinished tasks carry over, \"TODO\" lines in a note become tasks, free time is planned each morning, the shopping list restocks itself and new trips get a packing list. Write your own: when I add a task with \"urgent\", make it High.",
    benefits: [
      "Carry-over, tasks from notes and a planned morning, all switchable.",
      "Habits that tick themselves: write in the journal, and it counts.",
      "Your own rules: when this happens, then do that.",
    ],
    illustration: "automations",
    related: ["places", "tasks", "notes"],
    personas: { professionals: 3, students: 2 },
    set: "system",
  },
  {
    slug: "rewards",
    name: "Badges & streaks",
    guide: "badges",
    icon: "Award",
    line: "A small ritual, every day.",
    summary:
      "A daily goal, a day streak with freezes, badges with four finishes, levels, and a weekly recap. Share a milestone and the card shows the badge, never your data.",
    benefits: ["A streak calendar with freezes.", "Weekly recap: this week against the last.", "Milestone cards with nothing personal on them."],
    illustration: "rewards",
    related: ["habits", "tasks", "widgets"],
    personas: { students: 2, creatives: 1 },
    set: "system",
  },
  {
    slug: "sync-backup",
    name: "Sync & backup",
    guide: "backup",
    icon: "RefreshCcw",
    line: "Yours on every phone, or only this one.",
    summary:
      "Use NOTtEodo with no account and everything stays on your phone with automated 7-day local snapshots. Sign in with the native Google picker to sync (edits made mid-sync are preserved cleanly), add an E2EE passphrase, or export encrypted backups, CSV, Markdown, .ics and printable HTML/PDF dossiers.",
    benefits: ["No account needed, plus 7-day automatic local backup.", "Native Google account picker and optional E2EE passphrase.", "Export encrypted JSON, CSV, Markdown, .ics and printable dossiers."],
    illustration: "sync",
    related: ["vault", "nodo", "notes"],
    personas: { professionals: 2, travellers: 1 },
    set: "system",
  },
  {
    slug: "customization",
    name: "Settings & look & feel",
    guide: "views",
    icon: "Sliders",
    line: "Tuned to how you think.",
    summary:
      "Make NOTtEodo yours in Settings: Cards or Editorial views, 5 accent inks, 9 typefaces per module, 5 text scales, 31 opt-in craft animations, custom audio files, configurable dock & home screen cards, 4 Nodo personas, and granular security locks.",
    benefits: [
      "5 accents, 9 fonts per module, 5 text scales (0.95×–1.42×) and 3 densities.",
      "Custom bottom dock order, minimalist homescreen toggles and 31 craft animations.",
      "Custom notification, alarm & focus audio uploads, plus 4 haptic intensities.",
    ],
    illustration: "customization",
    related: ["widgets", "vault", "nodo"],
    personas: { creatives: 2, professionals: 2, students: 1, travellers: 1 },
    set: "system",
  },
];

export const moduleBySlug = Object.fromEntries(modules.map((m) => [m.slug, m])) as Record<string, Module>;

export const personas: { slug: Persona; name: string; line: string; lede: string }[] = [
  {
    slug: "students",
    name: "Students",
    line: "Lectures, deadlines, a life.",
    lede: "Notes that answer questions, tasks that understand “submit lab report friday”, a focus dial for the hard hours and a budget that lasts to the end of the month.",
  },
  {
    slug: "creatives",
    name: "Creatives",
    line: "Room for the ideas.",
    lede: "Moodboards, a journal you can speak into, outfits and a map of notes that shows how one idea leads to the next.",
  },
  {
    slug: "professionals",
    name: "Professionals",
    line: "The day, held in one hand.",
    lede: "Capture from anywhere on the phone, a planner that keeps meetings and tasks together, reminders at the minute, and a companion that drafts the next step.",
  },
  {
    slug: "travellers",
    name: "Travellers",
    line: "Somewhere new, nothing lost.",
    lede: "Trips with flights and packing lists, shared costs split fairly, outfits for the weather, and a boarding-pass widget on your home screen.",
  },
];

export function modulesFor(persona: Persona | null): Module[] {
  if (!persona) return modules;
  return [...modules].sort((a, b) => (b.personas[persona] ?? 0) - (a.personas[persona] ?? 0));
}

/** Top-level navigation. */
export const nav = [
  { href: "/features", label: "Features" },
  { href: "/try", label: "Try it" },
  { href: "/nodo", label: "Nodo" },
  { href: "/security", label: "Privacy" },
  { href: "/download", label: "Download" },
];

export const footerGroups: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "All features" },
      { href: "/customize", label: "Customization & Settings" },
      { href: "/try", label: "Try it in the browser" },
      { href: "/why", label: "Why NOTtEodo" },
      { href: "/download", label: "Download" },
      { href: "/changelog", label: "Changelog" },
      { href: "/roadmap", label: "Roadmap" },
    ],
  },
  {
    title: "Atelier",
    links: [
      { href: "/design", label: "Design language" },
      { href: "/craft", label: "Behind the craft" },
      { href: "/gallery", label: "Poster gallery" },
      { href: "/press", label: "Press kit" },
      { href: "/brand", label: "Brand guidelines" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/help", label: "Help centre" },
      { href: "/faq", label: "FAQ" },
      { href: "/guides", label: "Guides" },
      { href: "/support", label: "Contact & feedback" },
      { href: "/status", label: "Status" },
      { href: "/account", label: "Your account" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/security", label: "Security" },
      { href: "/data-safety", label: "Data safety" },
      { href: "/delete-account", label: "Delete your account" },
      { href: "/terms", label: "Terms" },
      { href: "/child-safety", label: "Child safety" },
      { href: "/cookies", label: "Cookies" },
      { href: "/accessibility", label: "Accessibility" },
      { href: "/licenses", label: "Licences" },
    ],
  },
];

export const GITHUB_URL = "https://github.com/Allen73737/NOTtEodo";
export const PACKAGE_NAME = "com.notteodo.notteodo";
