/**
 * What search results show for each /features/[slug] page: the words people search for in the title,
 * and a description short enough (about 155 characters) not to be cut. The page itself keeps its own line.
 */
export const featureSeo: Record<string, { title: string; description: string }> = {
  notes: { title: "Offline Notes App for Android", description: "Private, offline notes for Android with folders, linked notes and a note map. Ask your notes questions, or turn them into tasks. Free, with no ads." },
  tasks: { title: "To-Do List & Task App for Android", description: "Type “call mom tomorrow 5pm” and it becomes a task with a reminder. Priorities, Today and Upcoming lists, all offline. Free, with no ads." },
  planner: { title: "Daily Planner App for Android", description: "See events and dated tasks on one calm timeline. Swipe through the week, add events in a line, and import or export .ics calendars. Free and offline." },
  habits: { title: "Habit Tracker with Streaks & Heatmap", description: "Build habits on Android with streaks, a heatmap and a daily check-in. Start with one small habit and see every day you kept it. Free, with no ads." },
  "focus-dial": { title: "Focus Timer App for Android", description: "A focus timer shaped like a watch dial. Pick 15 to 90 minutes or set your own, add ambient sound, and start it from Quick Settings. Free, with no ads." },
  expenses: { title: "Expense Tracker & Budget App", description: "Track spending on Android with a monthly budget, category limits, subscriptions and bill scanning. Split bills and settle up with a UPI QR. Free." },
  wardrobe: { title: "Wardrobe & Outfit Planner App", description: "Keep your clothes with photos, season and fabric, build outfits from them, and see today’s look on your Android home screen. Free, with no ads." },
  travel: { title: "Trip Planner & Packing List App", description: "Plan trips on Android with a departure countdown, packing checklist, shared spending and an itinerary you can export as PDF. Free and offline." },
  journal: { title: "Private Journal App for Android", description: "A private, offline journal with moods, text and voice recordings. Keep entries behind a PIN or fingerprint. Free, with no ads or trackers." },
  moodboard: { title: "Moodboard App for Android", description: "Collect photos and ideas on Polaroid-style cards with a note on the back, and sort them into boards. Share photos in from any app. Free." },
  shopping: { title: "Shopping List App for Android", description: "Shopping lists sorted in store order, with aisle headers for produce, bakery and dairy. Tick items off as you buy. Free, offline, no ads." },
  vault: { title: "Private Vault: Locked Notes for Android", description: "Lock private notes and journal entries behind a PIN or fingerprint, encrypted on your phone, with a way back in if you forget the PIN. Free." },
  widgets: { title: "Android Home-Screen Widgets", description: "Design home-screen widgets for Android: sticky memo, daily checklist, photo pin, outfit of the day, budget meter, voice memo and focus clock." },
  capture: { title: "Quick Capture for Tasks & Notes", description: "Type one line and it becomes a task, note, expense or event. Capture from Home, app shortcuts, Quick Settings, or by sharing from any app." },
  nodo: { title: "Nodo, the AI Assistant in Your Planner", description: "Nodo knows your tasks, notes, habits and budget, and can add things for you. Review and erase its memories. Works on the device without an account." },
  notifications: { title: "Reminder App with Exact Alarms", description: "Reminders at the exact minute you set, daily nudges you can tune, and quiet hours. They are set again after a restart or a time-zone change." },
  places: { title: "Location-Based Reminders for Android", description: "Get reminded when you arrive at, leave or stay at a place. It can read your list aloud or tick off a habit. Your saved places stay on the phone." },
  automations: { title: "Task & Habit Automations", description: "Carry unfinished tasks over, turn TODO lines in notes into tasks, plan free time and restock shopping lists, or write your own rules. Free." },
  rewards: { title: "Badges, Streaks & Daily Goals", description: "A daily goal, a day streak with freezes, badges, levels and a weekly recap to keep you going. Share a milestone without sharing your data." },
  "sync-backup": { title: "Sync & Encrypted Backup", description: "Use NOTtEodo with no account, or sign in to sync. Automatic 7-day local backups, an optional encryption passphrase, and CSV or Markdown export." },
  customization: { title: "Themes, Fonts & Customisation", description: "Make your planner yours: Cards or Editorial view, 5 accent inks, 9 typefaces, 5 text sizes, a configurable dock, and light or pure black themes." },
};
