# CLAUDE.md

WPA Desk: a training simulator for Writing Program Administrators, built on a
program model that should also serve a future working-WPA planning tool.
Design: `docs/DESIGN.md`.

## Commands

```bash
npm run dev        # Vite dev server
npm test           # Vitest (model tests)
npm run typecheck  # core (model + training, no DOM) + app
npm run build
```

## Architecture rules

- Layers: `src/model/` (program model) ← `src/training/` (scenarios,
  evidence, memos, session) ← `src/content/` (YAML loader) ← `src/app/` (React).
  Each imports only from layers to its left, via their `index.ts`.
- Don't give two files in a folder names that differ only in capitalization
  (e.g. `campus.ts` and `Campus.tsx`): macOS and Windows treat them as the
  same name, and imports resolve to the wrong file. Linux CI won't catch it.
- `src/model/` and `src/training/` are pure TypeScript: no React, no DOM.
  `tsconfig.core.json` compiles them with only the ES library to enforce this.
  The model must not assume training mode.
- Every numeric relationship lives in `src/model/assumptions.ts` with a
  range, a confidence label, and sources. Don't hide magic numbers in
  calculations.
- Projections report ranges (`Range`), never a lone number. Display text goes
  through `rangeLabel()`, which shows one value only when both ends print the
  same (D/F/W at a course's baseline section size).
- State changes go through `ProgramChange` + `applyChanges()` (immutable).
  Scenario effects and what-if tools share this vocabulary.
- D/F/W is calibrated to each course's observed `baselineDfw` at
  `baselineSectionSize`; only the change from baseline moves it.
- Scenarios are YAML in `src/content/scenarios/`, validated by
  `parseScenario()` on load (errors name the exact field). Delayed effects
  belong to a specific consequence, not to the option. A change that starts
  next term (next term's schedule, a cut "starting in spring") is a delayed
  effect with `announced: true`, and its text names the term through
  `{{next_term}}` when the scenario can be decided in either term.
- Persuasion is decided mechanically by attached evidence kinds plus the
  reader's trust against their persuasion profile (`src/content/cast/`),
  never by grading memo prose. Pass `CAST` to `resolveScenario`; without it
  the default profile applies.
- `src/app/__tests__/` has jsdom playthrough tests; add one per scenario.
- Scenario prose states the program's numbers through `{{placeholders}}`
  (see `src/training/template.ts`), never as fixed values, so text stays true
  under varied starting conditions (planned class settings; see "Class
  settings and variation" in DESIGN.md). Fixed numbers are fine only for a
  scenario's own parameters that match its changes.
- Changes follow the same rule: when an effect depends on the program (cover
  "the gap", pay "the adjunct rate"), name the value instead of a number:
  `delta: { of: deficit, term: fall }`, `costPerSection: { of: pay, rank: adjunct }`
  (`AmountRef` in `src/training/types.ts`). Amounts are worked out when the
  player decides and frozen, so a delayed revert (`times: -1`) undoes exactly
  what was given.
- A YAML error makes every test file that imports content fail to load, so
  check the "Test Files" line, not just "Tests". Quote YAML strings that
  contain ": ".
- Saves: `src/training/save.ts` defines a versioned format (`SAVE_VERSION`)
  and validates untrusted input with player-readable errors. If you change
  the shape of `TrainingSession` or `Program`, bump the version and add a
  migration in `parseSave`. Browser storage lives in `src/app/storage.ts`
  (all access guarded; autosave + 3 slots + file export/import). Browsers
  can clear storage (Safari after ~7 days away), so the file is the real
  copy: `needsBackup()` drives the desk's export reminder from a
  `wpa-desk:backup` mark (set on export/import, or "Not now" until next
  term), and `requestPersistence()` runs once after the first decision.
  Until the first decision, the desk says saves stay in this browser; the
  Saves tab's `clearBrowserSaves()` erases autosave, slots, the mark, paper ledgers, and
  the planning tools' program (not the theme or campus choice) for shared
  computers, and the Saves panel says so.
- Screens: `App.tsx` routes between the start screen (`StartScreen.tsx`:
  Play, Plan, Teach), the game (`Game.tsx`), the planning tools
  (`Planner.tsx`), instructor review, and the paper edition's pages. Leaving one never changes
  another's state; only the game reads or writes the autosave. Chrome every
  screen shares (theme toggle, Home, `Colophon`) is in `Frame.tsx`.
- The planning tools are the game's own tool components with `planning`
  set, outside any session, on `MIDLAND_STATE` or on "Your program". A new
  tool or chart goes in both places unless it only makes sense in one. Tools
  take `assumptions` as a prop (the game leaves it at `DEFAULT_ASSUMPTIONS`);
  never read `DEFAULT_ASSUMPTIONS` directly inside a tool.
- Your program: `src/model/program-file.ts` has `checkProgram()` (every
  problem, each with a `path` and a field name in words, for the form) and
  `parseProgram()` (throws the first), local assumptions
  (`checkLocalAssumptions`, `withLocalAssumptions`, which marks overrides
  "local-data"; low must stay below high so projections keep a range), and
  the program file (`PROGRAM_FORMAT`, `PROGRAM_VERSION`, separate from game
  saves: bump the version and migrate in `parseProgramFile` if its shape
  changes). Only what the tools use is required; game-only fields default.
  The form (`ProgramData.tsx`) edits a `ProgramDraft` (`programDraft.ts`:
  NaN for empty numbers, caps beside each course) and the Planner saves
  each complete version under `wpa-desk:program`; the tools keep using the
  last complete one while fields need fixing. The game never reads it.
- The masthead (every screen's header) follows the theme through the
  `--mast-*` tokens in `styles.css`; don't hard-code white-on-dark colors
  in it.
- Charts (`StaffingCharts.tsx`) give every value in text or a table beside
  the bars, never color alone. Rank colors are `--seg-*` in `styles.css`,
  checked with a palette validator for both themes; re-check if you change
  them.
- UI tests reach the game through `playGame(user)` in
  `src/app/__tests__/helpers.ts`, which clicks Resume (or New game) on the
  start screen.
- UI tests must `localStorage.clear()` in `beforeEach` (autosave persists
  across renders). `src/test-setup.ts` restores jsdom's localStorage, which
  Node 25's built-in stub otherwise shadows.
- Instructor review (opened from the start screen; `src/app/ReviewMode.tsx`, summaries in
  `src/training/review.ts`) opens student saves read-only and in memory; it
  must never call the game's session setters or write storage. `Dossier`
  is read-only when given no edit handlers.
- The guide for instructors lives in the website repo
  (`src/pages/projects/wpa-desk/teaching.astro`, served at
  `/projects/wpa-desk/teaching/`), and the review screen links to it. It lists
  the arc's calendar, maps scenarios to seminar topics, and states play times
  measured from the words on every screen. When scenarios are added, moved,
  or lengthened, or review mode changes, update it too.
- `src/test-fixtures/` holds reusable student sessions for tests.
- The campus map (`src/app/Campus.tsx`, drawing in `CampusScene.tsx`,
  mappings in `campusView.ts`; see "The campus map" in DESIGN.md) only reads
  the session; it changes views through App callbacks. Every stakeholder
  needs a building in `BUILDINGS`. It starts closed (UI tests open it with
  the "Show the campus" button); open, it floats over the page and never
  moves the layout. Keep the button's name from matching other tests'
  queries (`/advance/i`, term labels). Its open/closed choice
  (`wpa-desk:campus`) is a viewer preference, kept by
  `clearBrowserSaves()` like the theme.
  The stat tiles size by the masthead's width (a container query in
  `styles.css`): check narrow widths with and without the Unstaffed tile.
- Paper edition (see "The paper edition" in DESIGN.md): rules in
  `src/training/paper.ts`, editions in `src/content/paper/*.yaml`, pages in
  `PaperDesk.tsx`, `PaperCardView.tsx`, `PaperScenarioView.tsx`. These are
  the only screens with addresses (`src/app/paperRoute.ts`), because QR
  codes in printed packets open them: never change an address or a card
  code without reading the old form. The digital ledger stores only card
  codes (`wpa-desk:paper:<edition>`) and replays them; it must follow the
  printed rules exactly. The packet scripts in `paper-edition/builder`
  print the same codes; rebuild the packets (and re-save the PDFs from
  Word) when scenarios in an edition change.
- Long-term goal: a hosted multi-user version; see `docs/ROADMAP.md` before
  making choices that would only work local-only.
- Arcs (`src/content/arcs/*.yaml`, parsed by `parseArc()`) set a
  playthrough's length, role changes, and scenario calendar. The app plays
  `STANDARD_ARC`; pass the session's arc to `advanceTerm` (it checks). A
  session without an arc is free play: triggers only, no calendar. New
  scenarios must be added to the arc's calendar or they never arrive.
- The player's supervisor, Dr. Nora Cherry, is stakeholder `fyw_director`.
- Character pronouns: Dean Alvarez he/him; Dr. Cherry she/her. Don't
  guess others; write around pronouns until they're confirmed.
- In the standard arc a year-end report is due every spring, and uncovered
  sections need a staffing decision (`routineStaffing`); both block the
  term. Engine tests use `closeOutTerm` (`src/test-fixtures/reports.ts`),
  which hires for gaps and submits due reports; UI tests use
  `resolveUrgent` and `submitYearEndReport` (`src/app/__tests__/helpers.ts`).
- Urgent scenarios block the term: The Grade Appeal Escalation and The Late
  Hire (if triggered) in Spring Y1, The Accreditation Ask in Fall Y2, The
  Cap Review in Spring Y2 (only after a Cap Memo compromise or reprieve),
  The Writing Center Budget Swap in Fall Y3.
  Engine tests pass only the scenarios they cover; UI playthroughs call
  `resolveUrgent` from the helpers (add new urgent scenarios to its list)
  and advance with `getByRole("button", { name: /advance/i })`, since
  non-urgent items left waiting change the button's label.
  Submitting the Spring Y3 capstone sets `session.ending` and ends play.
- Scenarios interact (e.g., holding caps at 24 makes The Late Hire arrive in
  Spring Y1; raising them to 27 drives adjuncts away so it arrives in Spring
  Y2). Multi-term tests must resolve urgent scenarios before advancing, or
  pass only the scenarios they need.

## Environment notes

- Remote: `origin` is the public GitHub repo `ericshayhoward/wpa-desk` (public since 2026-10-03).
- Deploy: pushing to `main` runs `.github/workflows/deploy.yml` (tests, build,
  GitHub Pages). The site is served at `ericshayhoward.com/wpa-desk/`, so the
  build uses `base: "/wpa-desk/"`; reference assets through Vite, not
  root-absolute paths. Storage keys share the origin with the website and
  must keep the `wpa-desk:` prefix.
- Licenses: code AGPL-3.0-only, `src/content/` CC BY-NC-SA 4.0 (see
  `NOTICE.md`). The `Colophon` in `Frame.tsx` is the required attribution;
  keep it on every screen, including new top-level views.
- The desktop app's preview server can't access Google Drive folders
  (EPERM on cwd), so browser previews of this repo fail there. Verify UI
  with the jsdom playthrough tests instead.
