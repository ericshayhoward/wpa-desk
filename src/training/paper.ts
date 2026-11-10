/**
 * The paper edition: WPA Desk played on printed packets. Students decide and
 * write on paper; the professor hands back reply cards written in advance
 * from the scenarios' own consequences. A QR code on each card opens it in
 * the browser, where the office can add it to a digital copy of its ledger.
 *
 * Paper keeps its own, simpler ledger: trust is a level from 1 to 5, and the
 * digital ledger follows the same rules as the printed one, so the two never
 * disagree. The program itself (caps, staffing, budget) runs on the model,
 * so the planning tools can show an office's program as its cards left it.
 *
 * Only the entered card codes are stored; everything else is replayed.
 */
import {
  DEFAULT_ASSUMPTIONS,
  analyzeTerm,
  applyChanges,
  type Program,
  type ProgramChange,
  type Rank,
  type StakeholderId,
} from "../model";
import {
  DEFAULT_ADMIN_HOURS_PER_TERM,
  PERSUASION_CAPITAL,
  describeProgramChanges,
  isNoop,
  resolveAmounts,
  resolveChanges,
} from "./session";
import { fillVars, templateVars } from "./template";
import { termOf, yearOf } from "./terms";
import type { Arc, Consequence, Reply, Scenario, ScenarioOption, YearEndSpec } from "./types";

// ---------------------------------------------------------------------------
// Trust on paper
// ---------------------------------------------------------------------------

/**
 * Paper trust levels from game trust (0–100), chosen so the game's reply
 * tones (warm at 70, cool below 40) and persuasion bars land close to a level.
 */
export const PAPER_TRUST_LEVELS = [
  { level: 1, from: 0, word: "Strained" },
  { level: 2, from: 25, word: "Wary" },
  { level: 3, from: 45, word: "Working" },
  { level: 4, from: 65, word: "Good" },
  { level: 5, from: 85, word: "Strong" },
] as const;

export const PAPER_MIN_LEVEL = 1;
export const PAPER_MAX_LEVEL = 5;

/** Replies read warm at this level and above, cool at `coolAtMost` and below (as printed on the cards). */
export const PAPER_REPLY_TONE = { warmAt: 4, coolAtMost: 2 } as const;

/** The level containing a game trust value: 60 and 62 both become 3. */
export function paperLevel(trust: number): number {
  let level: number = PAPER_MIN_LEVEL;
  for (const b of PAPER_TRUST_LEVELS) if (trust >= b.from) level = b.level;
  return level;
}

export function paperLevelWord(level: number): string {
  return PAPER_TRUST_LEVELS.find((b) => b.level === level)?.word ?? "";
}

/** A game trust change in paper steps: 1–2 points are too small to show, 3–9 is one step, 10 or more is two. */
export function paperSteps(delta: number): number {
  const a = Math.abs(delta);
  const s = a >= 10 ? 2 : a >= 3 ? 1 : 0;
  return s === 0 ? 0 : delta < 0 ? -s : s;
}

// ---------------------------------------------------------------------------
// Editions (authored as YAML in src/content/paper)
// ---------------------------------------------------------------------------

/** A printed set of packets: which scenarios, in which terms, under which codes. */
export interface PaperEdition {
  id: string;
  title: string;
  /** The arc whose year-end report and calendar the packets follow. */
  arc: string;
  /** Terms played on paper (1 = fall of year 1). Sealed cards may open after the last. */
  terms: number[];
  /** Who has a row on the ledger, in order. */
  people: StakeholderId[];
  scenarios: PaperScenario[];
  /** The year-end report's card, if the edition includes one. */
  report: { code: string; term: number } | null;
}

export interface PaperScenario {
  scenario: string;
  /** Two or three capital letters, printed on every card: "CM". */
  code: string;
  term: number;
  /** Handed out separately because whether it arrives is a consequence. */
  handout: boolean;
  /** The worksheet a persuasion option's memo needs attached, in words. */
  evidence: string | null;
}

export function parsePaperEdition(raw: unknown, scenarios: Scenario[], arcs: Arc[]): PaperEdition {
  const r = record(raw, "edition");
  const id = string(r, "id", "edition");
  const at = `paper edition "${id}"`;
  const title = string(r, "title", at);
  const arcId = string(r, "arc", at);
  const arc = arcs.find((a) => a.id === arcId);
  if (!arc) throw new Error(`${at}: arc "${arcId}" doesn't exist`);
  const terms = list(r, "terms", at).map((t, i) => wholeTerm(t, `${at} terms[${i}]`));
  if (!terms.length) throw new Error(`${at}: terms needs at least one term`);
  const people = list(r, "people", at).map((p, i) => {
    if (typeof p !== "string" || !p) throw new Error(`${at} people[${i}]: expected a stakeholder id`);
    return p as StakeholderId;
  });
  const codes = new Set<string>();
  const claim = (code: unknown, where: string): string => {
    if (typeof code !== "string" || !/^[A-Z]{2,3}$/.test(code)) {
      throw new Error(`${where} code: expected two or three capital letters, like "CM"`);
    }
    if (codes.has(code)) throw new Error(`${where} code: "${code}" is already used`);
    codes.add(code);
    return code;
  };
  const scenarioIds = new Set<string>();
  const items = list(r, "scenarios", at).map((s, i): PaperScenario => {
    const where = `${at} scenarios[${i}]`;
    const o = record(s, where);
    const scenario = string(o, "scenario", where);
    if (!scenarios.some((x) => x.id === scenario)) throw new Error(`${where} scenario: "${scenario}" doesn't exist`);
    if (scenarioIds.has(scenario)) throw new Error(`${where} scenario: "${scenario}" is listed twice`);
    scenarioIds.add(scenario);
    const term = wholeTerm(o.term, `${where} term`);
    if (!terms.includes(term)) throw new Error(`${where} term: ${term} isn't one of the edition's terms`);
    if (o.handout !== undefined && typeof o.handout !== "boolean") throw new Error(`${where} handout: expected true or false`);
    if (o.evidence !== undefined && typeof o.evidence !== "string") throw new Error(`${where} evidence: expected text`);
    return {
      scenario,
      code: claim(o.code, where),
      term,
      handout: o.handout === true,
      evidence: (o.evidence as string | undefined) ?? null,
    };
  });
  let report: PaperEdition["report"] = null;
  if (r.report !== undefined) {
    const where = `${at} report`;
    const o = record(r.report, where);
    const term = wholeTerm(o.term, `${where} term`);
    if (!arc.yearEnd.some((y) => y.term === term)) throw new Error(`${where} term: arc "${arc.id}" has no report due in term ${term}`);
    report = { code: claim(o.code, where), term };
  }
  return { id, title, arc: arcId, terms, people, scenarios: items, report };
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export type PaperOutcome = "persuaded" | "unpersuaded";

/**
 * A card the professor hands back. Codes are scenario code, option letter,
 * then + or - for a persuasion outcome ("CM-B+"); a sealed card adds the year
 * it opens ("CM-B+.Y2", printed "CM-B+·Y2"). The report's card is its code.
 */
export interface PaperCard {
  code: string;
  kind: "reply" | "sealed" | "report";
  /** The term the card belongs to: a reply's decision term, the term a sealed card opens. */
  term: number;
  scenarioId: string | null;
  optionId: string | null;
  letter: string | null;
  outcome: PaperOutcome | null;
  /** For a sealed card: the reply card that hands it out, and which of its delayed effects it is. */
  from: { code: string; delayed: number } | null;
}

export const OPTION_LETTERS = "ABCDEFGH";

/** Everything needed to work out an office's ledger, built once per edition. */
export interface PaperKit {
  edition: PaperEdition;
  scenarios: Scenario[];
  arc: Arc;
  /** The program every office starts from. */
  start: Program;
  cards: PaperCard[];
}

export function paperKit(edition: PaperEdition, scenarios: Scenario[], arc: Arc, start: Program): PaperKit {
  if (arc.id !== edition.arc) throw new Error(`Paper edition "${edition.id}" follows arc "${edition.arc}", not "${arc.id}"`);
  const cards: PaperCard[] = [];
  for (const ps of edition.scenarios) {
    const scenario = scenarioOf(scenarios, ps.scenario);
    scenario.options.forEach((option, i) => {
      const letter = OPTION_LETTERS.charAt(i);
      const outcomes: [PaperOutcome | null, Consequence][] = option.persuasion
        ? [
            ["persuaded", option.persuasion.persuaded],
            ["unpersuaded", option.persuasion.unpersuaded],
          ]
        : [[null, option.consequence!]];
      for (const [outcome, consequence] of outcomes) {
        const code = `${ps.code}-${letter}${outcome === "persuaded" ? "+" : outcome === "unpersuaded" ? "-" : ""}`;
        cards.push({ code, kind: "reply", term: ps.term, scenarioId: scenario.id, optionId: option.id, letter, outcome, from: null });
        consequence.delayed.forEach((d, k) => {
          if (d.announced) return;
          cards.push({
            code: sealedCode(code, ps.term + d.inTerms, consequence.delayed.slice(0, k).filter((x) => !x.announced).length),
            kind: "sealed",
            term: ps.term + d.inTerms,
            scenarioId: scenario.id,
            optionId: option.id,
            letter,
            outcome,
            from: { code, delayed: k },
          });
        });
      }
    });
  }
  if (edition.report) {
    cards.push({ code: edition.report.code, kind: "report", term: edition.report.term, scenarioId: null, optionId: null, letter: null, outcome: null, from: null });
  }
  return { edition, scenarios, arc, start, cards };
}

function sealedCode(reply: string, dueTerm: number, nth: number): string {
  return `${reply}.Y${yearOf(dueTerm)}${nth > 0 ? OPTION_LETTERS.charAt(nth).toLowerCase() : ""}`;
}

/**
 * Reads a code as a person might type it or as it's printed: "cm-b (persuaded)",
 * "CM-B−", "cm-a·y2", "CM-A Y2". Returns the canonical code; it may not exist.
 */
export function normalizeCardCode(input: string): string {
  let s = input.trim().toUpperCase().replace(/[−–—]/g, "-");
  s = s.replace(/[+-]?\s*\(\s*NOT PERSUADED\s*\)/, "-").replace(/[+-]?\s*\(\s*PERSUADED\s*\)/, "+");
  s = s.replace(/\s+/g, "").replace(/[·•]/g, ".");
  const m = /^([A-Z]{2,3}-[A-H][+-]?)\.?(Y\d+)([A-H]?)$/.exec(s);
  if (m) return `${m[1]}.${m[2]}${(m[3] ?? "").toLowerCase()}`;
  return s;
}

/** A code as printed: "CM-B−", "CM-A·Y2". */
export function displayCardCode(code: string): string {
  return code.replace(/^([A-Z]{2,3}-[A-H])-/, "$1−").replace(".", "·");
}

export function cardByCode(kit: PaperKit, input: string): PaperCard | undefined {
  const code = normalizeCardCode(input);
  return kit.cards.find((c) => c.code === code);
}

export function paperScenarioOf(kit: PaperKit, scenarioId: string): PaperScenario | undefined {
  return kit.edition.scenarios.find((s) => s.scenario === scenarioId);
}

// ---------------------------------------------------------------------------
// The ledger
// ---------------------------------------------------------------------------

export interface PaperLedgerEntry {
  code: string;
  /** ISO time the office added the card. */
  addedAt: string;
}

/** A change too small for the printed ledger, or one it doesn't track. */
export type PaperSmallChange =
  | { kind: "trust"; stakeholder: StakeholderId; up: boolean }
  | { kind: "morale"; rank: Rank; up: boolean };

export interface PaperTrustChange {
  stakeholder: StakeholderId;
  before: number;
  after: number;
}

/** What one card did to the ledger, in the order the office's year ran. */
export interface PaperCardResult {
  card: PaperCard;
  narrative: string;
  /** The reply as it reads, given the writer's trust going in. */
  reply: { from: StakeholderId; body: string; tone: "warm" | "cool" | "default"; level: number } | null;
  hours: number;
  capital: { before: number; after: number };
  trust: PaperTrustChange[];
  small: PaperSmallChange[];
  /** Program changes now, in words. */
  program: string[];
  /** Changes everyone knows are coming, with the term they land in. */
  announced: { term: number; note: string; changes: string[] }[];
  /** Sealed cards this card hands out. */
  sealed: string[];
  /** Things that don't match the rules, for the office to check with the professor. */
  problems: string[];
  /** Every ledger row's level after this card. */
  levels: Record<string, number>;
}

export interface PaperTermSummary {
  termIndex: number;
  caps: Record<string, number>;
  budgetBalance: number;
  sectionsOffered: number;
  sectionsCancelled: number;
  unstaffed: number;
  hoursSpent: number;
  hoursLeft: number;
  /** True once a later term has opened; unspent hours then go to the dissertation. */
  closed: boolean;
}

export interface PaperLedger {
  /** The latest term the office's cards reach. */
  termIndex: number;
  program: Program;
  trust: Record<string, number>;
  capital: number;
  start: { trust: Record<string, number>; capital: number };
  results: PaperCardResult[];
  terms: PaperTermSummary[];
  /** Sealed cards handed out and not yet added. */
  sealedOwed: { code: string; term: number }[];
  /** Hours left from closed terms. */
  dissertationHours: number;
  /** Entered codes that aren't cards in this edition. */
  unknown: string[];
}

type CardEffect = Omit<PaperCardResult, "levels">;

interface Pending {
  code: string | null;
  dueTerm: number;
  announced: boolean;
  note: string;
  changes: ProgramChange[];
}

interface ReplayState {
  termIndex: number;
  program: Program;
  trust: Record<string, number>;
  capital: number;
  hours: Record<number, number>;
  pending: Pending[];
  arrived: Set<string>;
  decided: Map<string, string>;
  closed: PaperTermSummary[];
  results: PaperCardResult[];
}

function startState(kit: PaperKit): ReplayState {
  const trust: Record<string, number> = {};
  for (const id of kit.edition.people) {
    const s = kit.start.stakeholders.find((x) => x.id === id);
    trust[id] = paperLevel(s?.trust ?? 50);
  }
  return {
    termIndex: kit.edition.terms[0] ?? 1,
    program: kit.start,
    trust,
    capital: kit.start.politicalCapital,
    hours: {},
    pending: [],
    arrived: new Set(),
    decided: new Map(),
    closed: [],
    results: [],
  };
}

function summarize(st: ReplayState, termIndex: number, closed: boolean): PaperTermSummary {
  const a = analyzeTerm(st.program, termOf(termIndex), DEFAULT_ASSUMPTIONS);
  const spent = st.hours[termIndex] ?? 0;
  return {
    termIndex,
    caps: { ...st.program.policies.caps },
    budgetBalance: a.budgetBalance,
    sectionsOffered: a.totalSections,
    sectionsCancelled: a.courses.reduce((n, c) => n + c.sectionsCancelled, 0),
    unstaffed: a.unstaffedSections,
    hoursSpent: spent,
    hoursLeft: Math.max(0, DEFAULT_ADMIN_HOURS_PER_TERM - spent),
    closed,
  };
}

/** Opens later terms: each closes the one before, and announced changes due then take effect. */
function advanceTo(st: ReplayState, termIndex: number): void {
  while (st.termIndex < termIndex) {
    st.closed.push(summarize(st, st.termIndex, true));
    st.termIndex += 1;
    const due = st.pending.filter((p) => p.announced && p.dueTerm === st.termIndex);
    st.pending = st.pending.filter((p) => !due.includes(p));
    for (const p of due) applyEffects(st, p.changes, []);
  }
}

/** Applies resolved changes: trust in paper steps, capital, and the program. */
function applyEffects(st: ReplayState, changes: ProgramChange[], small: PaperSmallChange[]): { trust: PaperTrustChange[]; program: string[] } {
  const trust: PaperTrustChange[] = [];
  const programChanges: ProgramChange[] = [];
  for (const c of changes) {
    if (c.kind === "adjustTrust") {
      const steps = paperSteps(c.delta);
      if (!(c.stakeholder in st.trust) || steps === 0) {
        small.push({ kind: "trust", stakeholder: c.stakeholder, up: c.delta > 0 });
        continue;
      }
      const before = st.trust[c.stakeholder]!;
      const after = Math.min(PAPER_MAX_LEVEL, Math.max(PAPER_MIN_LEVEL, before + steps));
      st.trust[c.stakeholder] = after;
      const prior = trust.find((t) => t.stakeholder === c.stakeholder);
      if (prior) prior.after = after;
      else trust.push({ stakeholder: c.stakeholder, before, after });
    } else if (c.kind === "adjustPoliticalCapital") {
      st.capital = Math.max(0, st.capital + c.delta);
    } else if (c.kind === "adjustMorale") {
      // The printed ledger has no morale; the program keeps it for the tools.
      small.push({ kind: "morale", rank: c.rank, up: c.delta > 0 });
      programChanges.push(c);
    } else {
      programChanges.push(c);
    }
  }
  const program = describeProgramChanges(st.program, programChanges.filter((c) => c.kind !== "adjustMorale"));
  st.program = applyChanges(st.program, programChanges);
  return { trust: trust.filter((t) => t.before !== t.after), program };
}

function chooseReply(r: Reply, level: number): NonNullable<PaperCardResult["reply"]> {
  if (level >= PAPER_REPLY_TONE.warmAt && r.warm) return { from: r.from, body: r.warm, tone: "warm", level };
  if (level <= PAPER_REPLY_TONE.coolAtMost && r.cool) return { from: r.from, body: r.cool, tone: "cool", level };
  return { from: r.from, body: r.body, tone: "default", level };
}

/** The reader's trust level, for people with no ledger row: the level their game trust starts in. */
function levelOf(st: ReplayState, kit: PaperKit, id: StakeholderId): number {
  return st.trust[id] ?? paperLevel(kit.start.stakeholders.find((s) => s.id === id)?.trust ?? 50);
}

/** Changes that happen when a scenario reaches the office, before any decision (instructors resign). */
function arrive(st: ReplayState, scenario: Scenario): string[] {
  if (st.arrived.has(scenario.id)) return [];
  st.arrived.add(scenario.id);
  st.program = applyChanges(st.program, scenario.arrival);
  const problems: string[] = [];
  if (scenario.trigger.requiresUnstaffed && analyzeTerm(st.program, termOf(st.termIndex), DEFAULT_ASSUMPTIONS).unstaffedSections === 0) {
    problems.push(`${scenario.title} only comes to offices with uncovered sections, and this ledger has none.`);
  }
  return problems;
}

function applyReply(st: ReplayState, kit: PaperKit, card: PaperCard): CardEffect {
  const scenario = scenarioOf(kit.scenarios, card.scenarioId!);
  const option = scenario.options.find((o) => o.id === card.optionId)!;
  const consequence = consequenceOf(option, card.outcome);
  const problems = arrive(st, scenario);

  const earlier = st.decided.get(scenario.id);
  if (earlier) problems.push(`This ledger already has ${displayCardCode(earlier)} for ${scenario.title}; an office decides each scenario once.`);
  st.decided.set(scenario.id, card.code);

  if (option.requires) {
    const needed = paperLevel(option.requires.minTrust);
    const has = levelOf(st, kit, option.requires.stakeholder);
    if (has < needed) problems.push(`This option needs trust at ${needed} or higher; the ledger shows ${has}.`);
  }
  const spent = st.hours[st.termIndex] ?? 0;
  if (spent + option.cost.adminHours > DEFAULT_ADMIN_HOURS_PER_TERM) {
    problems.push(`This option takes ${option.cost.adminHours} hours, and only ${DEFAULT_ADMIN_HOURS_PER_TERM - spent} are left this term.`);
  }
  if (st.capital < option.cost.politicalCapital) {
    problems.push(`This option costs ${option.cost.politicalCapital} political capital, and the ledger has ${st.capital}.`);
  }

  // Text and named amounts are worked out from the program as the office found it.
  const before = st.program;
  const term = termOf(st.termIndex);
  const vars = templateVars(before, st.termIndex);
  const reply = consequence.response ? chooseReply(consequence.response, levelOf(st, kit, consequence.response.from)) : null;

  st.hours[st.termIndex] = spent + option.cost.adminHours;
  const capitalBefore = st.capital;
  st.capital = Math.max(0, st.capital - option.cost.politicalCapital + (card.outcome === "persuaded" ? PERSUASION_CAPITAL : 0));
  const small: PaperSmallChange[] = [];
  const { trust, program } = applyEffects(st, resolveChanges(before, term, consequence.changes), small);

  const announced: PaperCardResult["announced"] = [];
  const sealed: string[] = [];
  consequence.delayed.forEach((d, k) => {
    const changes = d.changes.map((c) => (c.kind === "computed" ? resolveAmounts(before, term, c) : c)).filter((c) => !isNoop(c));
    const dueTerm = st.termIndex + d.inTerms;
    const note = fillVars(d.note, vars);
    if (d.announced) {
      st.pending.push({ code: null, dueTerm, announced: true, note, changes });
      announced.push({ term: dueTerm, note, changes: describeProgramChanges(st.program, changes) });
    } else {
      const code = kit.cards.find((c) => c.kind === "sealed" && c.from?.code === card.code && c.from.delayed === k)!.code;
      st.pending.push({ code, dueTerm, announced: false, note, changes });
      sealed.push(code);
    }
  });

  return {
    card,
    narrative: fillVars(consequence.narrative, vars),
    reply: reply && { ...reply, body: fillVars(reply.body, vars) },
    hours: option.cost.adminHours,
    capital: { before: capitalBefore, after: st.capital },
    trust,
    small,
    program,
    announced,
    sealed,
    problems,
  };
}

function applySealed(st: ReplayState, card: PaperCard): CardEffect {
  const pending = st.pending.find((p) => p.code === card.code);
  const capitalBefore = st.capital;
  if (!pending) {
    return {
      card,
      narrative: "",
      reply: null,
      hours: 0,
      capital: { before: capitalBefore, after: capitalBefore },
      trust: [],
      small: [],
      program: [],
      announced: [],
      sealed: [],
      problems: [`No card on this ledger hands out ${displayCardCode(card.code)}. Add ${displayCardCode(card.from!.code)} first, or check the code with your professor.`],
    };
  }
  st.pending = st.pending.filter((p) => p !== pending);
  const small: PaperSmallChange[] = [];
  const { trust, program } = applyEffects(st, pending.changes, small);
  return {
    card,
    narrative: pending.note,
    reply: null,
    hours: 0,
    capital: { before: capitalBefore, after: st.capital },
    trust,
    small,
    program,
    announced: [],
    sealed: [],
    problems: [],
  };
}

function applyReport(st: ReplayState, kit: PaperKit, card: PaperCard): CardEffect {
  const spec = reportSpec(kit, card.term);
  const spent = st.hours[st.termIndex] ?? 0;
  const problems: string[] = [];
  if (spent + spec.hours > DEFAULT_ADMIN_HOURS_PER_TERM) {
    problems.push(`The report takes ${spec.hours} hours, and only ${DEFAULT_ADMIN_HOURS_PER_TERM - spent} are left this term.`);
  }
  st.hours[st.termIndex] = spent + spec.hours;
  const reply = spec.reply ? chooseReply(spec.reply, levelOf(st, kit, spec.reply.from)) : null;
  return {
    card,
    narrative: "",
    reply,
    hours: spec.hours,
    capital: { before: st.capital, after: st.capital },
    trust: [],
    small: [],
    program: [],
    announced: [],
    sealed: [],
    problems,
  };
}

/**
 * Works out an office's ledger from the cards it has added. Cards are applied
 * in term order (in the order added within a term), so a card added late
 * still lands where it belongs.
 */
export function replayPaperLedger(kit: PaperKit, entries: PaperLedgerEntry[]): PaperLedger {
  const { st, start, unknown } = run(kit, entries);
  const terms = [...st.closed, summarize(st, st.termIndex, false)];
  return {
    termIndex: st.termIndex,
    program: st.program,
    trust: st.trust,
    capital: st.capital,
    start,
    results: st.results,
    terms,
    sealedOwed: st.pending.filter((p) => p.code).map((p) => ({ code: p.code!, term: p.dueTerm })),
    dissertationHours: st.closed.reduce((n, t) => n + t.hoursLeft, 0),
    unknown,
  };
}

function run(kit: PaperKit, entries: PaperLedgerEntry[]): { st: ReplayState; start: PaperLedger["start"]; unknown: string[] } {
  const st = startState(kit);
  const start = { trust: { ...st.trust }, capital: st.capital };
  const unknown: string[] = [];
  const seen = new Set<string>();
  const cards: PaperCard[] = [];
  for (const e of entries) {
    const card = cardByCode(kit, e.code);
    if (!card) unknown.push(e.code);
    else if (!seen.has(card.code)) {
      seen.add(card.code);
      cards.push(card);
    }
  }
  // Within a term, reply cards come before the sealed cards they hand out.
  const rank = (c: PaperCard) => (c.kind === "sealed" ? 1 : 0);
  const ordered = cards.map((c, i) => ({ c, i })).sort((a, b) => a.c.term - b.c.term || rank(a.c) - rank(b.c) || a.i - b.i);
  for (const { c } of ordered) {
    advanceTo(st, c.term);
    const effect = c.kind === "reply" ? applyReply(st, kit, c) : c.kind === "sealed" ? applySealed(st, c) : applyReport(st, kit, c);
    st.results.push({ ...effect, levels: { ...st.trust } });
  }
  return { st, start, unknown };
}

/** What a card would do if the office added it now (or what it did, if it's already on the ledger). */
export function previewPaperCard(kit: PaperKit, entries: PaperLedgerEntry[], code: string): PaperCardResult | null {
  const card = cardByCode(kit, code);
  if (!card) return null;
  const already = entries.some((e) => normalizeCardCode(e.code) === card.code);
  const withCard = already ? entries : [...entries, { code: card.code, addedAt: "" }];
  return replayPaperLedger(kit, withCard).results.find((r) => r.card.code === card.code) ?? null;
}

/**
 * The program as a scenario finds the office: every card from earlier terms
 * applied, the scenario's term opened, and its arrival changes made.
 */
export function paperProgramFor(kit: PaperKit, entries: PaperLedgerEntry[], scenarioId: string): Program {
  const ps = paperScenarioOf(kit, scenarioId);
  if (!ps) throw new Error(`Scenario "${scenarioId}" isn't in paper edition "${kit.edition.id}"`);
  const earlier = entries.filter((e) => {
    const card = cardByCode(kit, e.code);
    return card && card.term < ps.term;
  });
  const { st } = run(kit, earlier);
  advanceTo(st, ps.term);
  return applyChanges(st.program, scenarioOf(kit.scenarios, scenarioId).arrival);
}

/** The scenario text as a scenario finds the office, with its placeholders filled. */
export function paperScenarioText(kit: PaperKit, entries: PaperLedgerEntry[], scenarioId: string): (text: string) => string {
  const ps = paperScenarioOf(kit, scenarioId)!;
  const vars = templateVars(paperProgramFor(kit, entries, scenarioId), ps.term);
  return (text) => fillVars(text, vars);
}

/** The trust level an option's requirement needs on paper. */
export function paperRequirement(option: ScenarioOption): { stakeholder: StakeholderId; level: number } | null {
  return option.requires ? { stakeholder: option.requires.stakeholder, level: paperLevel(option.requires.minTrust) } : null;
}

export function reportSpec(kit: PaperKit, term: number): YearEndSpec {
  const spec = kit.arc.yearEnd.find((y) => y.term === term);
  if (!spec) throw new Error(`Arc "${kit.arc.id}" has no report due in term ${term}`);
  return spec;
}

/** Which consequence a card stands for. */
export function consequenceOf(option: ScenarioOption, outcome: PaperOutcome | null): Consequence {
  if (option.persuasion) {
    if (!outcome) throw new Error(`Option "${option.id}" depends on persuasion; its card needs an outcome`);
    return option.persuasion[outcome];
  }
  return option.consequence!;
}

// ---------------------------------------------------------------------------
// The office's file (browser storage, or a download)
// ---------------------------------------------------------------------------

export const PAPER_LEDGER_FORMAT = "wpa-desk-paper-ledger";
export const PAPER_LEDGER_VERSION = 1;

export interface PaperLedgerFile {
  format: typeof PAPER_LEDGER_FORMAT;
  version: number;
  edition: string;
  /** The office's names, as written on the printed ledger. */
  office: string;
  entries: PaperLedgerEntry[];
}

export function createPaperLedgerFile(edition: string, office: string, entries: PaperLedgerEntry[]): PaperLedgerFile {
  return { format: PAPER_LEDGER_FORMAT, version: PAPER_LEDGER_VERSION, edition, office, entries };
}

/** Validates an untrusted ledger file, with errors a student can act on. */
export function parsePaperLedgerFile(raw: unknown): PaperLedgerFile {
  if (typeof raw !== "object" || raw === null || (raw as { format?: unknown }).format !== PAPER_LEDGER_FORMAT) {
    throw new Error("This isn't a WPA Desk paper ledger.");
  }
  const r = raw as Record<string, unknown>;
  if (typeof r.version !== "number" || r.version > PAPER_LEDGER_VERSION) {
    throw new Error("This ledger was saved by a newer version of WPA Desk.");
  }
  if (typeof r.edition !== "string" || !r.edition) throw new Error("The ledger doesn't say which paper edition it's for.");
  if (!Array.isArray(r.entries)) throw new Error("The ledger's list of cards is missing.");
  const entries = r.entries.map((e, i): PaperLedgerEntry => {
    const o = e as Record<string, unknown> | null;
    if (!o || typeof o.code !== "string" || typeof o.addedAt !== "string") throw new Error(`Card ${i + 1} on the ledger is damaged.`);
    return { code: o.code, addedAt: o.addedAt };
  });
  return createPaperLedgerFile(r.edition, typeof r.office === "string" ? r.office : "", entries);
}

// ---------------------------------------------------------------------------

function scenarioOf(scenarios: Scenario[], id: string): Scenario {
  const s = scenarios.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown scenario: ${id}`);
  return s;
}

function record(v: unknown, at: string): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error(`${at}: expected a mapping`);
  return v as Record<string, unknown>;
}

function string(r: Record<string, unknown>, k: string, at: string): string {
  const v = r[k];
  if (typeof v !== "string" || !v.trim()) throw new Error(`${at} ${k}: expected text`);
  return v.trim();
}

function list(r: Record<string, unknown>, k: string, at: string): unknown[] {
  const v = r[k];
  if (!Array.isArray(v)) throw new Error(`${at} ${k}: expected a list`);
  return v;
}

function wholeTerm(v: unknown, at: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) throw new Error(`${at}: expected a term number (1 = fall of year 1)`);
  return v;
}
