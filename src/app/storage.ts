/**
 * Browser storage for saves. Every access is guarded: storage can be
 * unavailable (private windows, blocked site data) or full, and the app must
 * keep working without it.
 */
import { createProgramFile, parseProgramFile, type LocalAssumptions, type Program, type ProgramFile } from "../model";
import { ARCS, SCENARIOS } from "../content";
import {
  SAVE_FORMAT,
  createSave,
  parsePaperLedgerFile,
  parseSave,
  type PaperLedgerFile,
  type SaveFile,
  type TrainingSession,
} from "../training";

const PREFIX = "wpa-desk:";
export const AUTOSAVE = "autosave";
export const SLOTS = ["slot-1", "slot-2", "slot-3"] as const;
export type SlotId = typeof AUTOSAVE | (typeof SLOTS)[number];

export type ReadResult = { ok: true; save: SaveFile } | { ok: false; error: string } | { ok: false; empty: true };

export function readSlot(slot: SlotId): ReadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(PREFIX + slot);
  } catch {
    return { ok: false, error: "This browser isn't allowing saved data." };
  }
  if (raw === null) return { ok: false, empty: true };
  try {
    return { ok: true, save: parseSave(JSON.parse(raw), SCENARIOS, ARCS) };
  } catch (err) {
    return { ok: false, error: err instanceof SyntaxError ? "The saved data is damaged." : (err as Error).message };
  }
}

/** Returns an error message, or null on success. */
export function writeSlot(slot: SlotId, session: TrainingSession, label: string): string | null {
  try {
    localStorage.setItem(PREFIX + slot, JSON.stringify(createSave(session, label, new Date())));
    return null;
  } catch {
    return "Couldn't save: this browser's storage is unavailable or full. Try exporting to a file instead.";
  }
}

/**
 * Erases the autosave, every slot, the export reminder's mark, the program
 * entered in the planning tools, and paper edition ledgers, for a shared
 * computer: a real program's pay and budget figures are no less private than
 * a game. The theme and campus panel choice stay.
 */
export function clearBrowserSaves(): void {
  for (const slot of [AUTOSAVE, ...SLOTS] satisfies SlotId[]) deleteSlot(slot);
  writeBackup(null);
  deleteWorkingProgram();
  deletePaperLedgers();
}

// ---- Paper edition ledgers (one per edition) ------------------------------

const PAPER = PREFIX + "paper:";

export type PaperReadResult = { ok: true; file: PaperLedgerFile } | { ok: false; error: string } | { ok: false; empty: true };

export function readPaperLedger(edition: string): PaperReadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(PAPER + edition);
  } catch {
    return { ok: false, error: "This browser isn't allowing saved data, so the ledger won't be kept after you leave." };
  }
  if (raw === null) return { ok: false, empty: true };
  try {
    return { ok: true, file: parsePaperLedgerFile(JSON.parse(raw)) };
  } catch (err) {
    return { ok: false, error: err instanceof SyntaxError ? "The saved ledger is damaged." : (err as Error).message };
  }
}

/** Returns an error message, or null on success. */
export function writePaperLedger(file: PaperLedgerFile): string | null {
  try {
    localStorage.setItem(PAPER + file.edition, JSON.stringify(file));
    return null;
  } catch {
    return "Couldn't save in this browser: its storage is unavailable or full. Download a copy to keep your ledger.";
  }
}

export function deletePaperLedgers(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PAPER)) keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    // Nothing to do; the ledgers are unreachable either way.
  }
}

/** Downloads the office's ledger as a file and returns its name. */
export function downloadPaperLedger(file: PaperLedgerFile): string {
  const name = `wpa-desk-paper-${file.edition}-${new Date().toISOString().slice(0, 10)}.json`;
  download(name, JSON.stringify(file, null, 2));
  return name;
}

/** Parses an opened ledger file's text. Throws with a student-readable message. */
export function importPaperLedger(text: string): PaperLedgerFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a WPA Desk paper ledger (it isn't valid JSON).");
  }
  return parsePaperLedgerFile(raw);
}

export function deleteSlot(slot: SlotId): void {
  try {
    localStorage.removeItem(PREFIX + slot);
  } catch {
    // Nothing to do; the slot is unreachable either way.
  }
}

/** Serializes a session for download as a file. */
export function exportFile(session: TrainingSession, label: string): { name: string; text: string } {
  const save = createSave(session, label, new Date());
  const date = save.savedAt.slice(0, 10);
  const term = save.summary.term.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return { name: `wpa-desk-${term}-${date}.json`, text: JSON.stringify(save, null, 2) };
}

/** Downloads the session as a save file and returns the file's name. */
export function downloadSession(session: TrainingSession, label: string): string {
  const { name, text } = exportFile(session, label);
  download(name, text);
  return name;
}

/** Parses an imported file's text. Throws with a player-readable message. */
export function importFile(text: string): SaveFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a WPA Desk save (it isn't valid JSON).");
  }
  return parseSave(raw, SCENARIOS, ARCS);
}

// ---- The program entered in the planning tools ----------------------------

const PROGRAM = PREFIX + "program";

export type ProgramReadResult = { ok: true; file: ProgramFile } | { ok: false; error: string } | { ok: false; empty: true };

/** The program entered in the planning tools, with its local assumptions. */
export function readWorkingProgram(): ProgramReadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(PROGRAM);
  } catch {
    return { ok: false, error: "This browser isn't allowing saved data." };
  }
  if (raw === null) return { ok: false, empty: true };
  try {
    return { ok: true, file: parseProgramFile(JSON.parse(raw)) };
  } catch (err) {
    return { ok: false, error: err instanceof SyntaxError ? "The saved program is damaged." : (err as Error).message };
  }
}

/** Returns an error message, or null on success. */
export function writeWorkingProgram(program: Program, assumptions: LocalAssumptions): string | null {
  try {
    localStorage.setItem(PROGRAM, JSON.stringify(createProgramFile(program, assumptions, new Date())));
    return null;
  } catch {
    return "Couldn't save in this browser: its storage is unavailable or full. Export a file to keep your program.";
  }
}

export function deleteWorkingProgram(): void {
  try {
    localStorage.removeItem(PROGRAM);
  } catch {
    // Nothing to do; it's unreachable either way.
  }
}

/** Serializes a program and its local assumptions for download as a file. */
export function exportProgramFile(program: Program, assumptions: LocalAssumptions): { name: string; text: string } {
  const file = createProgramFile(program, assumptions, new Date());
  const slug = program.institution.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "program";
  return { name: `wpa-desk-program-${slug}-${file.savedAt.slice(0, 10)}.json`, text: JSON.stringify(file, null, 2) };
}

/** Downloads a program file and returns its name. */
export function downloadProgram(program: Program, assumptions: LocalAssumptions): string {
  const { name, text } = exportProgramFile(program, assumptions);
  download(name, text);
  return name;
}

/** Parses an imported program file's text. Throws with a readable message. */
export function importProgramFile(text: string): ProgramFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a WPA Desk program file (it isn't valid JSON).");
  }
  if ((raw as { format?: unknown } | null)?.format === SAVE_FORMAT) {
    throw new Error("That's a game save, not a program file. Open it from Play on the start screen.");
  }
  return parseProgramFile(raw);
}

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export type Theme = "light" | "dark";

/** The viewer's chosen color theme, or null to follow the system setting. */
export function readTheme(): Theme | null {
  try {
    const t = localStorage.getItem(PREFIX + "theme");
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

export function writeTheme(theme: Theme): void {
  try {
    localStorage.setItem(PREFIX + "theme", theme);
  } catch {
    // The choice just won't persist past this page load.
  }
}

/**
 * Whether the campus panel is open: the viewer's last choice, else closed,
 * since open it floats over the page. A viewer preference like the theme, so
 * clearing saves keeps it.
 */
export function readCampusOpen(): boolean {
  try {
    return localStorage.getItem(PREFIX + "campus") === "open";
  } catch {
    return false;
  }
}

export function writeCampusOpen(open: boolean): void {
  try {
    localStorage.setItem(PREFIX + "campus", open ? "open" : "closed");
  } catch {
    // The choice just won't persist past this page load.
  }
}

/**
 * Where the session stood when the player last kept a copy outside this
 * browser (an export or an import), or chose "Not now" on the reminder.
 */
export interface BackupMark {
  at: string;
  term: number;
  decisions: number;
  /** "Not now" rather than a file: remind again next term, not after a week. */
  snoozed?: boolean;
}

const BACKUP = PREFIX + "backup";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function backupMark(session: TrainingSession, now: Date, snoozed = false): BackupMark {
  return { at: now.toISOString(), term: session.termIndex, decisions: session.decisions.length, ...(snoozed && { snoozed }) };
}

export function readBackup(): BackupMark | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(BACKUP) ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const m = raw as Partial<BackupMark>;
    if (typeof m.at !== "string" || typeof m.term !== "number" || typeof m.decisions !== "number") return null;
    return { at: m.at, term: m.term, decisions: m.decisions, ...(m.snoozed === true && { snoozed: true }) };
  } catch {
    return null;
  }
}

export function writeBackup(mark: BackupMark | null): void {
  try {
    if (mark) localStorage.setItem(BACKUP, JSON.stringify(mark));
    else localStorage.removeItem(BACKUP);
  } catch {
    // The reminder just comes back sooner.
  }
}

/**
 * Whether to remind the player to export: they've made decisions that exist
 * only in this browser, and either a term has passed since their last copy or
 * a week has (browsers such as Safari clear site data after about a week away).
 */
export function needsBackup(session: TrainingSession, mark: BackupMark | null, now: Date): boolean {
  if (session.decisions.length === 0 || session.ending) return false;
  if (!mark) return true;
  if (session.termIndex <= mark.term && session.decisions.length <= mark.decisions) return false;
  if (session.termIndex > mark.term) return true;
  return !mark.snoozed && now.getTime() - Date.parse(mark.at) >= WEEK_MS;
}

let persistenceRequested = false;

/**
 * Asks the browser to keep this site's data instead of clearing it when space
 * runs low. Browsers decide on their own; Firefox may ask the player, so this
 * runs once, after their first decision rather than on page load.
 */
export function requestPersistence(): void {
  if (persistenceRequested) return;
  persistenceRequested = true;
  try {
    const storage = navigator.storage;
    if (!storage?.persist || !storage.persisted) return;
    storage
      .persisted()
      .then((kept) => (kept ? undefined : storage.persist()))
      .catch(() => {});
  } catch {
    // Not available here; the export reminder still covers it.
  }
}
