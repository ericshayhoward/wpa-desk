# WPA Desk — Roadmap

Living list of what's next and what's further out. Design details live in
`DESIGN.md`.

## Near term

- **Planning tools (working mode)**: started. Done: the start screen
  (Play, Plan, Teach), the planning tools outside the game on the sample
  program, the staffing and workload charts, and your own program (a form
  for its data, local assumptions, browser autosave, and a versioned
  program file to export and import). Next: a class size explorer, a budget
  breakdown, and plan comparison with export; later, importing a section
  schedule (CSV) instead of typing seat demand. See "Working mode" in
  `DESIGN.md`.

- **Paper edition**: started. Done: Year 1 sample packets (Word, from
  `paper-edition/builder`), the paper rules in `src/training/paper.ts`, and
  the QR pages (digital ledger, card pages, scenario in-tray pages). Next: the
  packet builder under Teach (choose scenarios and starting conditions,
  generate packets with QR codes in the browser), more editions (Years 2–3),
  and collecting offices' ledgers for instructor review. See "The paper
  edition" in `DESIGN.md`.

- ~~**Instructor review mode**~~ — done: read-only review of student save
  files (class overview with CSV download, per-scenario choice summary,
  per-student case files). Follow-ups: sortable columns; remembering opened
  files between visits.
- ~~**The standard arc**~~ — done: 3 years with a calendar, the interim
  year, year-end reports, the dissertation meter, and three endings (see
  "Arcs" in `DESIGN.md`). Follow-ups: a more beautiful ending screen;
  recurring events; recalibrating hours and scoring as scenarios are added.
- **Class settings and variation** — instructor-made settings files
  (scenario selection, difficulty, starting-condition presets, seeded
  variation, scenario variants) so a class can't share a walkthrough; see
  `DESIGN.md`. Groundwork (placeholders, `session.settings`) is in place.
- **Instructor feedback round-trip** — comments on memos and reflections,
  saved as a feedback file the student imports and sees in their case files.
- **Memory** — characters quote the player's past memos and commitments back
  ("Last fall you told me caps above 25 would raise D/F/W…"). Commitments
  link to the memo they came from.
- ~~**More scenarios**~~ — done: the v1 set in `DESIGN.md` (plus The Cap
  Review and The Handoff) is in the standard arc. Follow-up: short minor
  items to fill each term's inbox (see "Inbox density" in `DESIGN.md`).
- **Named instructors** — a small cast of individual instructors alongside
  the aggregate pools.

## Later: a hosted application

Goal: run WPA Desk as a website with accounts for three kinds of users:

- **Students** (GTA practicum, WPA seminar) — play training scenarios,
  build case files, submit work, receive feedback.
- **Instructors** — create classes, assign scenarios, review submissions and
  drafting history, give feedback, see class-level summaries.
- **Working WPAs** — use the tools (cap calculator, staffing planner, and
  future assessment and reporting tools) on their own program's data, in
  working mode, with no training layer.

Things to think through before building it:

- **Accounts and roles** — student, instructor, WPA; classes and rosters;
  institutional sign-in (SSO) vs. email accounts.
- **Server storage** — saves, case files, and drafting history stored
  server-side. This also solves save-file authenticity, which local files
  can't guarantee.
- **Student privacy** — student work and drafting history are education
  records; review institutional and legal requirements (e.g., FERPA in the
  US) before storing them, and minimize what's collected.
- **Course platform integration** — LTI so the tool can launch from Canvas,
  Blackboard, Moodle, etc., and return grades.
- **Working-mode data** — importing a real program's schedule and staffing
  data; keeping it private to that WPA or institution. The program file
  (`parseProgramFile` in `src/model/`) is pure and versioned, so a server
  can store and validate the same format the browser exports.
- **Content authoring** — letting instructors add or adapt scenarios and
  casts (the YAML formats were designed with this in mind).
- **Keeping local-first working** — the offline, file-based version should
  keep working for individual use.

Architecture already chosen with this in mind:

- The program model and training layer are pure TypeScript with no DOM or
  UI dependencies, so they can run on a server as well as in the browser.
- Browser storage is isolated in `src/app/storage.ts`, so a server-backed
  storage adapter can replace it.
- Saves are versioned with validation and migrations, which a server can
  reuse for stored sessions.
- Content (scenarios, casts) is data, not code.
