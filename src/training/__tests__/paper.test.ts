import { describe, expect, it } from "vitest";
import { MIDLAND_STATE } from "../../model";
import { ARCS, PAPER_EDITIONS, SCENARIOS, STANDARD_ARC, paperEditionById } from "../../content";
import {
  createPaperLedgerFile,
  displayCardCode,
  normalizeCardCode,
  paperKit,
  paperLevel,
  paperProgramFor,
  paperScenarioText,
  paperSteps,
  parsePaperEdition,
  parsePaperLedgerFile,
  previewPaperCard,
  replayPaperLedger,
  type PaperLedgerEntry,
} from "..";

const KIT = paperKit(paperEditionById("year-1")!, SCENARIOS, STANDARD_ARC, MIDLAND_STATE);
const entries = (...codes: string[]): PaperLedgerEntry[] => codes.map((code) => ({ code, addedAt: "2026-11-09T12:00:00Z" }));
const result = (codes: string[], code: string) => replayPaperLedger(KIT, entries(...codes)).results.find((r) => r.card.code === code)!;

describe("paper trust", () => {
  it("bands game trust into five levels", () => {
    expect([0, 24, 25, 40, 44, 45, 55, 60, 62, 64, 65, 84, 85, 100].map(paperLevel)).toEqual([1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 5, 5]);
  });

  it("drops changes of 1–2 points, and counts 3–9 as one step and 10+ as two", () => {
    expect([1, 2, 3, 9, 10, 15, -2, -3, -12].map(paperSteps)).toEqual([0, 0, 1, 1, 2, 2, 0, -1, -2]);
  });
});

describe("the Year 1 edition", () => {
  it("loads from content", () => {
    expect(PAPER_EDITIONS.map((e) => e.id)).toContain("year-1");
    expect(KIT.edition.scenarios.map((s) => s.code)).toEqual(["CM", "SH", "LH", "GA"]);
  });

  it("has a reply card for every option, two for persuasion, and the report", () => {
    const replies = KIT.cards.filter((c) => c.kind === "reply").map((c) => c.code);
    expect(replies.filter((c) => c.startsWith("CM"))).toEqual(["CM-A", "CM-B+", "CM-B-", "CM-C", "CM-D"]);
    expect(replies.filter((c) => c.startsWith("LH"))).toEqual(["LH-A+", "LH-A-", "LH-B", "LH-C", "LH-D", "LH-E"]);
    expect(KIT.cards.find((c) => c.code === "AR")?.kind).toBe("report");
  });

  it("gives each unannounced later consequence a sealed card that opens in Fall, Year 2", () => {
    const sealed = KIT.cards.filter((c) => c.kind === "sealed");
    expect(sealed.map((c) => c.code)).toContain("CM-A.Y2");
    expect(sealed.map((c) => c.code)).toContain("CM-B+.Y2");
    // Caps announced for spring are on the reply card, not sealed.
    expect(sealed.some((c) => c.code === "CM-D.Y2")).toBe(false);
    expect(new Set(sealed.map((c) => c.term))).toEqual(new Set([3]));
    expect(new Set(KIT.cards.map((c) => c.code)).size).toBe(KIT.cards.length);
  });

  it("names the field when the YAML is wrong", () => {
    const base = { id: "x", title: "X", arc: "standard", terms: [1], people: ["dean"], scenarios: [{ scenario: "cap-memo", code: "CM", term: 1 }] };
    expect(() => parsePaperEdition({ ...base, arc: "nope" }, SCENARIOS, ARCS)).toThrow(/arc "nope"/);
    expect(() => parsePaperEdition({ ...base, scenarios: [{ scenario: "cap-memo", code: "cm", term: 1 }] }, SCENARIOS, ARCS)).toThrow(
      /scenarios\[0\] code/,
    );
    expect(() => parsePaperEdition({ ...base, scenarios: [{ scenario: "cap-memo", code: "CM", term: 2 }] }, SCENARIOS, ARCS)).toThrow(
      /term: 2 isn't one of/,
    );
  });
});

describe("card codes", () => {
  it("reads codes as printed or typed", () => {
    expect(normalizeCardCode(" cm-b (persuaded) ")).toBe("CM-B+");
    expect(normalizeCardCode("CM-B (not persuaded)")).toBe("CM-B-");
    expect(normalizeCardCode("CM-B−")).toBe("CM-B-");
    expect(normalizeCardCode("CM-B+ (persuaded)")).toBe("CM-B+");
    expect(normalizeCardCode("CM-B− (not persuaded)")).toBe("CM-B-");
    expect(normalizeCardCode("cm-a·y2")).toBe("CM-A.Y2");
    expect(normalizeCardCode("CM-A Y2")).toBe("CM-A.Y2");
    expect(normalizeCardCode("cm-b+y2")).toBe("CM-B+.Y2");
    expect(normalizeCardCode("ar")).toBe("AR");
  });

  it("prints them with a real minus sign and a middle dot", () => {
    expect(displayCardCode("CM-B-")).toBe("CM-B−");
    expect(displayCardCode("CM-B-.Y2")).toBe("CM-B−·Y2");
    expect(displayCardCode("CM-A")).toBe("CM-A");
  });
});

describe("the digital ledger", () => {
  it("starts where the printed ledger does", () => {
    const l = replayPaperLedger(KIT, []);
    expect(l.trust).toEqual({
      dean: 3,
      chair: 3,
      fyw_director: 3,
      provost_office: 3,
      gta_cohort: 3,
      adjunct_faculty: 2,
      students: 3,
      accreditor: 3,
    });
    expect(l.capital).toBe(20);
    expect(l.termIndex).toBe(1);
    expect(l.terms[0]).toMatchObject({ caps: { ENGL101: 24, ENGL102: 24 }, budgetBalance: -8600, hoursLeft: 60 });
  });

  it("applies The Cap Memo A as its card says", () => {
    const r = result(["CM-A"], "CM-A");
    expect(r.hours).toBe(1);
    expect(r.capital).toEqual({ before: 20, after: 24 });
    expect(r.trust).toEqual([
      { stakeholder: "dean", before: 3, after: 4 },
      { stakeholder: "adjunct_faculty", before: 2, after: 1 },
      { stakeholder: "students", before: 3, after: 2 },
    ]);
    expect(r.small).toEqual([{ kind: "trust", stakeholder: "fyw_director", up: false }]);
    expect(r.announced).toHaveLength(1);
    expect(r.announced[0]!.term).toBe(2);
    expect(r.announced[0]!.note).toMatch(/spring schedule/);
    expect(r.sealed).toEqual(["CM-A.Y2"]);
    // The dean's warm reply needs trust 4 going in; the dean was at 3.
    expect(r.reply?.tone).toBe("default");
  });

  it("covers the deficit when the dean is persuaded, and pays back 2 capital", () => {
    const l = replayPaperLedger(KIT, entries("CM-B+"));
    expect(l.capital).toBe(20 - 5 + 2);
    expect(l.terms[0]!.budgetBalance).toBe(0);
  });

  it("closes the fall when a spring card arrives, and opens spring with the announced caps", () => {
    const l = replayPaperLedger(KIT, entries("CM-A", "SH-A", "GA-A"));
    expect(l.termIndex).toBe(2);
    expect(l.terms.map((t) => t.closed)).toEqual([true, false]);
    expect(l.terms[1]!.caps).toMatchObject({ ENGL101: 27, ENGL102: 27 });
    const sh = KIT.scenarios.find((s) => s.id === "syllabus-holdout")!.options[0]!.cost.adminHours;
    expect(l.dissertationHours).toBe(60 - 1 - sh);
  });

  it("puts cards in term order even when they're added out of order", () => {
    const a = replayPaperLedger(KIT, entries("GA-A", "CM-A"));
    const b = replayPaperLedger(KIT, entries("CM-A", "GA-A"));
    expect(a.trust).toEqual(b.trust);
    expect(a.results.map((r) => r.card.code)).toEqual(["CM-A", "GA-A"]);
  });

  it("shows The Late Hire's gap at the office's spring caps", () => {
    const gap = (codes: string[]) => paperScenarioText(KIT, entries(...codes), "late-hire")("{{unstaffed_sections}}");
    expect(gap(["CM-B+"])).toBe("3 sections");
    expect(gap(["CM-C"])).toBe("2 sections");
    expect(gap(["CM-A"])).toBe("0 sections");
    expect(paperProgramFor(KIT, entries("CM-C"), "late-hire").policies.caps.ENGL102).toBe(25);
  });

  it("flags The Late Hire on a ledger whose spring has no gap", () => {
    expect(result(["CM-A", "LH-E"], "LH-E").problems.join(" ")).toMatch(/only comes to offices with uncovered sections/);
    expect(result(["CM-B+", "LH-E"], "LH-E").problems).toEqual([]);
  });

  it("flags an option the ledger's trust doesn't allow", () => {
    // Escalating to the chair costs the chair's trust a step; borrowing colleagues needs it at 3.
    expect(result(["CM-B+", "SH-C", "LH-B"], "LH-B").problems.join(" ")).toMatch(/needs trust at 3 or higher; the ledger shows 2/);
  });

  it("flags a second card for the same scenario", () => {
    expect(result(["CM-A", "CM-C"], "CM-C").problems.join(" ")).toMatch(/already has CM-A/);
  });

  it("opens a sealed card only after the card that hands it out", () => {
    expect(result(["CM-A.Y2"], "CM-A.Y2").problems.join(" ")).toMatch(/Add CM-A first/);
    const r = result(["CM-A", "CM-A.Y2"], "CM-A.Y2");
    expect(r.problems).toEqual([]);
    expect(r.program.join(" ")).toMatch(/[Aa]djunct/);
    const l = replayPaperLedger(KIT, entries("CM-A", "CM-A.Y2"));
    expect(l.sealedOwed).toEqual([]);
    expect(l.termIndex).toBe(3);
  });

  it("lists sealed cards still owed", () => {
    expect(replayPaperLedger(KIT, entries("CM-A")).sealedOwed).toEqual([{ code: "CM-A.Y2", term: 3 }]);
  });

  it("charges the report's hours", () => {
    expect(result(["AR"], "AR").hours).toBe(6);
    expect(result(["AR"], "AR").reply?.from).toBe("fyw_director");
  });

  it("previews a card without adding it, and keeps unknown codes aside", () => {
    expect(previewPaperCard(KIT, entries("CM-A"), "sh-a")?.card.code).toBe("SH-A");
    expect(previewPaperCard(KIT, [], "ZZ-A")).toBeNull();
    expect(replayPaperLedger(KIT, entries("ZZ-A")).unknown).toEqual(["ZZ-A"]);
  });
});

describe("the ledger file", () => {
  it("round-trips", () => {
    const file = createPaperLedgerFile("year-1", "Lee and Patel", entries("CM-A"));
    expect(parsePaperLedgerFile(JSON.parse(JSON.stringify(file)))).toEqual(file);
  });

  it("explains what's wrong with a bad file", () => {
    expect(() => parsePaperLedgerFile({})).toThrow(/isn't a WPA Desk paper ledger/);
    expect(() => parsePaperLedgerFile({ format: "wpa-desk-paper-ledger", version: 99, edition: "year-1", entries: [] })).toThrow(/newer version/);
    expect(() => parsePaperLedgerFile({ format: "wpa-desk-paper-ledger", version: 1, edition: "year-1", entries: [{}] })).toThrow(
      /Card 1/,
    );
  });
});
