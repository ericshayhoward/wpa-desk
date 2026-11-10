// Reads the game's own scenario, cast, and arc YAML, and converts what the
// paper edition needs: placeholders filled for Year 1, trust changes on the
// 1-5 scale, and program changes in words.
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "../..");
const YAML = require(path.join(REPO, "node_modules/yaml"));

const load = (rel) => YAML.parse(fs.readFileSync(path.join(REPO, rel), "utf8"));
const scenario = (id) => load(`src/content/scenarios/${id}.yaml`);
const CAST = load("src/content/cast/midland-state.yaml");
const ARC = load("src/content/arcs/standard.yaml");

// Who appears on the ledger, in order, with starting trust from MIDLAND_STATE
// (src/model/programs/midland-state.ts).
const PEOPLE = [
  { id: "dean", name: "Dean Alvarez", trust: 55 },
  { id: "chair", name: "Dr. Hale (chair)", trust: 60 },
  { id: "fyw_director", name: "Dr. Cherry (your director)", trust: 60 },
  { id: "provost_office", name: "Assoc. Provost Okafor", trust: 50 },
  { id: "gta_cohort", name: "Graduate TAs", trust: 50 },
  { id: "adjunct_faculty", name: "Adjuncts", trust: 40 },
  { id: "students", name: "Students", trust: 55 },
  { id: "accreditor", name: "Regional accreditor", trust: 50 },
];
const SHORT = {
  dean: "Dean Alvarez", chair: "Dr. Hale", fyw_director: "Dr. Cherry", provost_office: "Associate Provost Okafor",
  gta_cohort: "Graduate TAs", adjunct_faculty: "Adjuncts", students: "Students", accreditor: "Regional accreditor",
  writing_center: "Dr. Raman", faculty_senate: "Faculty Senate",
};
const FROM = {
  dean: "Dean Alvarez", chair: "Dr. Hale", fyw_director: "Dr. Cherry", provost_office: "Associate Provost Okafor",
};
const RANK = { adjunct: "Adjunct", gta: "Graduate TA", ntt: "Lecturer", tt: "Tenure-line faculty" };

// Paper trust levels from game trust (0-100). Chosen so the game's reply
// tones (warm at 70+, cool below 40) and persuasion bars land close to a level.
const BANDS = [
  { level: 1, from: 0, to: 24, word: "Strained" },
  { level: 2, from: 25, to: 44, word: "Wary" },
  { level: 3, from: 45, to: 64, word: "Working" },
  { level: 4, from: 65, to: 84, word: "Good" },
  { level: 5, from: 85, to: 100, word: "Strong" },
];
const levelOf = (t) => BANDS.find((b) => t >= b.from && t <= b.to).level;

// Game trust change -> paper steps. 1-2 points are too small to show; 3-9 is
// one step; 10 or more is two.
function steps(delta) {
  const a = Math.abs(delta);
  const s = a >= 10 ? 2 : a >= 3 ? 1 : 0;
  return delta < 0 ? -s : s;
}
const signed = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

function fill(text, vars) {
  return String(text).replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m)).trim();
}

const COURSE = { ENGL101: "ENGL 101", ENGL102: "ENGL 102", ENGL101S: "ENGL 101S" };

/** Ledger lines for a list of game changes, plus small shifts and notes. */
function ledger(changes = [], o = {}) {
  const trust = [];
  const small = [];
  const program = [];
  const caps = changes.filter((c) => c.kind === "setCap");
  if (caps.length) {
    const v = [...new Set(caps.map((c) => c.cap))];
    program.push(`Caps: ${caps.map((c) => COURSE[c.courseId]).join(" and ")} at ${v.join("/")}${o.capWhen ? ` ${o.capWhen}` : ""}. Write it in the ledger.`);
  }
  for (const c of changes) {
    switch (c.kind) {
      case "adjustTrust": {
        const s = steps(c.delta);
        const who = SHORT[c.stakeholder];
        if (s) trust.push(`${who} ${signed(s)}`);
        else small.push(`${who} ${c.delta > 0 ? "a little warmer" : "a little cooler"}`);
        break;
      }
      case "adjustPoliticalCapital": trust.push(`Political capital ${signed(c.delta)}`); break;
      case "adjustMorale": small.push(`${RANK[c.rank]} morale ${c.delta > 0 ? "up" : "down"}`); break;
      case "adjustHeadcount": program.push(`${RANK[c.rank]}s: ${signed(c.delta)} ${Math.abs(c.delta) === 1 ? "instructor" : "instructors"} (${signed(3 * c.delta)} sections a term). Show it on your staffing worksheet.`); break;
      case "adjustBudget":
        if (typeof c.delta === "object") program.push(c.delta.times === -1
          ? `Budget: the dean's $8,600 a term ends (${c.term}). The instruction budget is back to $295,000.`
          : `Budget: the dean adds $8,600 to the ${c.term} instruction budget.`);
        break;
      case "setSectionsPerTerm": program.push(c.sections > 1
        ? "Tenure-line faculty teach 2 writing sections each this spring: 3 more sections, paid by the department."
        : "Tenure-line faculty go back to 1 writing section each."); break;
      case "setOverload": program.push(c.maxPerPerson > 0
        ? "Lecturers: one overload section each at the adjunct rate ($3,600): 2 more sections."
        : "Lecturers: no more overloads."); break;
      case "cancelUnstaffed": program.push(`Cancel the ${COURSE[c.courseId]} sections that are still uncovered.`); break;
      case "cancelSections": if (c.sections === 0) program.push(`Cancelled ${COURSE[c.courseId]} sections are restored for the new term.`); break;
      case "adjustCap": program.push(`${COURSE[c.courseId]} cap ${signed(c.delta)} ${c.delta > 0 ? "this spring" : "for fall"}.`); break;
      case "setPolicy": if (c.policy === "commonSyllabus" && c.value === false) program.push("Policy: shared outcomes and a common portfolio replace the common syllabus next year."); break;
      case "setCap": break;
      default: program.push(`[${c.kind}]`);
    }
  }
  return { trust, small, program };
}

module.exports = { scenario, CAST, ARC, PEOPLE, SHORT, FROM, BANDS, levelOf, steps, signed, fill, ledger, COURSE };
