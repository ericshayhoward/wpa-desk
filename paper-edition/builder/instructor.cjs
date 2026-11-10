const L = require("./lib.cjs");
const { P, H1, H2, H3, Kicker, Bullets, Ruled, T, Card, Note, BOX, GREY, HFONT, W } = L;
const Dd = require("./data.cjs");
const PT = require("./parts.cjs");
const WS = require("./worksheets.cjs");
const S = require("./student.cjs");
const QR = require("./qr.cjs");
const { LETTERS } = PT;

const NEW = () => new L.D.Paragraph({ children: [], pageBreakBefore: true });

// Which term a delayed effect lands in, from the scenario's own term.
const LANDS = { fall: { 1: "Spring, Year 1", 2: "Fall, Year 2" }, spring: { 1: "Fall, Year 2", 2: "Spring, Year 2" } };

const SC = [
  { id: "cap-memo", code: "CM", term: "fall", vars: PT.VARS_FALL, evidence: "Cap & cost worksheet (Worksheet 1)" },
  { id: "syllabus-holdout", code: "SH", term: "fall", vars: PT.VARS_FALL },
  { id: "late-hire", code: "LH", term: "spring", vars: PT.VARS_SPRING, evidence: "Spring staffing worksheet (Worksheet 2)" },
  { id: "grade-appeal", code: "GA", term: "spring", vars: PT.VARS_SPRING },
].map((s) => ({ ...s, sc: Dd.scenario(s.id) }));

const sealed = []; // collected while building reply cards

function replyBlock(resp, vars) {
  if (!resp) return [];
  const who = Dd.FROM[resp.from];
  const out = [P(`**Reply from ${who}**`, { size: 19, before: 60, after: 40, keepNext: true })];
  if (resp.warm || resp.cool) {
    out.push(P(`Read the one that matches ${who}'s trust on the office's ledger before this decision.`, { size: 16, italic: true, color: GREY, after: 40, keepNext: true }));
    const mid = resp.warm && resp.cool ? "Trust 3" : resp.warm ? "Trust 1\u20133" : "Trust 3\u20135";
    out.push(P(`__${mid}:__`, { size: 17, after: 20, keepNext: true }));
  }
  out.push(...PT.bodyParas(resp.body, vars, { size: 19 }));
  if (resp.warm) out.push(P("__Trust 4\u20135:__", { size: 17, after: 20, keepNext: true }), ...PT.bodyParas(resp.warm, vars, { size: 19 }));
  if (resp.cool) out.push(P("__Trust 1\u20132:__", { size: 17, after: 20, keepNext: true }), ...PT.bodyParas(resp.cool, vars, { size: 19 }));
  return out;
}

function consequenceCard(s, op, i, cons, tag) {
  // Codes match the web app's (src/training/paper.ts): + persuaded, − not persuaded.
  const short = `${s.code}-${LETTERS[i]}${tag === "persuaded" ? "+" : tag === "not persuaded" ? "−" : ""}`;
  const code = `${short}${tag ? ` (${tag})` : ""}`;
  const sealedCode = () => `${short}·Y2`;
  const lines = Dd.ledger(cons.changes);
  const extra = [];
  if (tag === "persuaded") lines.trust.push("Political capital +2 (the memo persuaded)");
  // Announced delayed effects go on the card; surprises go in sealed cards.
  const cards = [];
  (cons.delayed || []).forEach((d, k) => {
    const when = LANDS[s.term][d.inTerms];
    if (d.announced) {
      const caps = d.changes.filter((c) => c.kind === "setCap");
      const v = caps.length ? caps[0].cap : null;
      extra.push(`Announced: ${Dd.fill(d.note, s.vars)}${v ? ` Write ${v} / ${v} for ENGL 101 / 102 in the ledger's Spring column.` : ""}`);
    } else {
      const c = sealedCode(k + 1);
      cards.push(`${c} (open at the start of ${when})`);
      sealed.push({ code: c, when, from: `${s.sc.title}, ${LETTERS[i]}: ${op.label}${tag ? ` (${tag})` : ""}`, note: Dd.fill(d.note, s.vars), ledger: Dd.ledger(d.changes) });
    }
  });
  const changeList = [...lines.trust, ...lines.program, ...extra];
  const body = [
    P(`**Hand back when** the office chose ${LETTERS[i]}${tag ? `, and the evidence check says ${tag}` : ""}.`, { size: 17, color: "444444", after: 80 }),
    P("**What happens**", { size: 19, after: 40, keepNext: true }),
    ...PT.bodyParas(cons.narrative, s.vars, { size: 19 }),
    ...replyBlock(cons.response, s.vars),
    P("**Change the ledger**", { size: 19, before: 60, after: 40, keepNext: true }),
    ...(changeList.length ? Bullets(changeList, { size: 18, after: 20 }) : [P("No change on the ledger.", { size: 18 })]),
    ...(lines.small.length ? [P(`__Too small for the ledger:__ ${lines.small.join("; ")}.`, { size: 16, color: GREY, before: 40 })] : []),
    ...(cards.length ? [P(`**Sealed cards to give this office:** ${cards.join("; ")}.`, { size: 18, before: 60 })] : []),
  ];
  return Card(`${code}  ·  ${s.sc.title}`, body, {
    subtitle: `${LETTERS[i]}: ${op.label}`,
    cantSplit: false,
    qr: QR.block(QR.url.card(short), "Scan to add to your ledger", { inches: 0.8 }),
  });
}

function replyCards(s) {
  const out = [Kicker(`Reply cards · ${s.term === "fall" ? "Fall" : "Spring"}, Year 1`, { page: true }), H1(`Reply cards: ${s.sc.title}`)];
  if (s.id === "late-hire") out.push(P("Only offices that received The Late Hire need these.", { size: 18, italic: true }));
  s.sc.options.forEach((op, i) => {
    if (op.persuasion) {
      out.push(...consequenceCard(s, op, i, op.persuasion.persuaded, "persuaded"));
      out.push(...consequenceCard(s, op, i, op.persuasion.unpersuaded, "not persuaded"));
    } else out.push(...consequenceCard(s, op, i, op.consequence));
  });
  return out;
}

function sealedCards() {
  const out = [Kicker("Sealed cards · Cut out, fold, and write the office's names on the outside", { page: true }), H1("Sealed cards: later consequences"),
    P("These are the game's unannounced delayed consequences: what came back later, which nobody saw coming. In this two-term sample they all land in Fall, Year 2, so they make the epilogue for the last session. The game has no announced-only cards here: changes announced at the time (like new caps for spring) are already on the reply cards.", { size: 18 })];
  for (const c of sealed) {
    const lines = [...c.ledger.trust, ...c.ledger.program];
    out.push(...Card(`${c.code}  ·  Open at the start of ${c.when}`, [
      P(`From ${c.from}`, { size: 16, color: GREY, after: 60 }),
      ...PT.bodyParas(c.note, {}, { size: 19 }),
      ...(lines.length ? [P("**Change the ledger** (Year 2 column)", { size: 18, after: 30 }), ...Bullets(lines, { size: 18, after: 20 })] : [P("No change on the ledger.", { size: 18, italic: true })]),
      ...(c.ledger.small.length ? [P(`__Too small for the ledger:__ ${c.ledger.small.join("; ")}.`, { size: 16, color: GREY })] : []),
    ], { qr: QR.block(QR.url.card(c.code), "Scan when you open it", { inches: 0.8 }) }));
  }
  return out;
}

function debriefs() {
  const out = [];
  for (const s of SC) {
    const d = s.sc.debrief;
    out.push(
      Kicker(`Debrief · hand back with the reply card · ${s.term === "fall" ? "Fall" : "Spring"}, Year 1`, { page: true }),
      H1(`Debrief: ${s.sc.title}`),
      P("No single answer is right. These are the things experienced WPAs weigh here, and how the people involved saw it.", { size: 18, italic: true }),
      H3("What experienced WPAs weigh"),
      ...Bullets(d.weighs.map((w) => { const [a, ...b] = w.split(". "); return `**${a}.** ${b.join(". ")}`; }), { size: 18 }),
      H3("How others saw it"),
      ...d.perspectives.map((p) => P(`**${Dd.SHORT[p.stakeholder]}:** “${p.view}”`, { size: 18, after: 80 })),
      H3("Readings"),
      ...Bullets(d.readings, { size: 17, after: 30 }),
    );
  }
  return out;
}

function runningIt() {
  return [
    H1("Running the year", { pageBreakBefore: true }),
    P("Your students share offices in pairs as assistant directors of first-year writing at Midland State. You play everyone who writes back: Dean Alvarez, Dr. Cherry, Dr. Hale, and Associate Provost Okafor. You don't write replies from scratch. Each option has a reply card written in advance, taken from the web game, so the same choice gets the same answer in every office. You're welcome to add a line in character.", { size: 19 }),
    P("The game decides what happens; you read the writing. A reply card never depends on how well a memo is written, so you can grade memos and reports as your course's writing without that grade changing the game, and the game's outcome is never a grade.", { size: 19 }),
    H2("Before the first session"),
    ...Bullets([
      "Print one student packet per office (or send the .docx, so students can type into it).",
      "Print this packet once. Cut out the reply cards and sealed cards, and sort them by code. Keep the debrief sheets to copy, one per office per scenario.",
      "Print or send The Late Hire handout (a separate file) for offices that will need it. Don't put it in the student packet: whether it comes is a consequence.",
      "Copy the class tracker. It's how you'll know which cards each office gets.",
    ], { size: 19 }),
    H2("The QR codes"),
    P("Every reply card, sealed card, and in-tray sheet has a QR code that opens a page of the web version on a phone or laptop. Nothing to install, and no accounts. Students use them three ways:", { size: 19 }),
    ...Bullets([
      "**A digital ledger.** Scanning a reply card shows it and offers to add it to the office's ledger, which works out trust, capital, hours, caps, and the budget from the cards, by the same rules as the printed one. It flags a card that breaks a rule (an option the ledger's trust doesn't allow, or The Late Hire on a ledger with no gap), which is worth a look before you hand back the next card.",
      "**The in-tray.** An in-tray sheet's code opens its documents, with the numbers as the office's own cards have left them (The Late Hire states its real gap), and the planning tools set to that office's program, for checking a worksheet.",
      "**The debrief.** Once a card is on the ledger, its page shows the debrief too.",
    ], { size: 18 }),
    P("The printed ledger is still the one that counts. The digital one lives in the student's browser only; students can download a copy to send you. Anyone who types a card's address can read it, just as anyone can play the web game ahead, so the codes are a convenience, not a lock.", { size: 18 }),
    H2("A five-session calendar"),
    P("Weeks are counted from the start of the unit. Five sessions, one a week, is a comfortable pace; it can be run in three by doing two steps a session.", { size: 18, color: GREY }),
    T([900, 3700, 2400, 2360], [
      ["Week", "In class", "Students hand in", "You hand back"],
      ["1", "Form offices. Read How to play, Who's who, and the ledger. Open **Fall, Year 1**: The Cap Memo and The Syllabus Holdout.", "By week 2: both decisions, with memos and Worksheet 1 if they use it.", ""],
      ["2", "Discuss The Cap Memo once replies are out. Students close the fall term on their ledgers.", "", "Reply cards and debriefs for both fall scenarios."],
      ["3", "Open **Spring, Year 1**. Check each office's spring caps on the tracker. Give The Late Hire to offices with spring caps of 24 or 25, with the gap written in. Everyone gets The Grade Appeal Escalation (in the packet).", "By week 4: the spring decisions and memos.", "The Late Hire, where it applies."],
      ["4", "Discuss who got The Late Hire and why. Assign the Year 1 annual report section.", "By week 5: the program data section.", "Spring reply cards and debriefs."],
      ["5", "Open **Fall, Year 2** as an epilogue: hand each office its sealed cards. Debrief the year. Students write Looking back on the year.", "Looking back on the year.", "Sealed cards; the annual report reply."],
    ], { header: true, size: 17 }),
    H2("Who gets The Late Hire"),
    P("In the game, The Late Hire arrives only if the departures leave spring sections uncovered, and that depends on The Cap Memo. Three adjuncts withdraw, leaving 11 adjuncts and room for 57 sections:", { size: 19 }),
    T([4360, 2000, 3000], [
      ["The office's spring caps", "Spring sections", "The Late Hire"],
      ["24 (the dean was persuaded, CM-B+)", "60", "Arrives: write “3 sections”"],
      ["25 (the compromise, CM-C)", "59", "Arrives: write “2 sections”"],
      ["27 (CM-A, CM-B−, CM-D)", "54", "Doesn't arrive"],
    ], { header: true, size: 18 }),
    P("Offices that raised caps to 27 have slack this spring, which is itself a consequence worth discussing. In the game, the bigger sections drive adjuncts away, and the crisis comes a year later instead.", { size: 18, before: 80 }),
    H2("Other ways to play"),
    ...Bullets([
      "**Each student alone:** every student keeps a ledger and writes every memo. The cards work the same; you'll answer more memos.",
      "**The seminar as one committee:** keep one ledger on the board. Small groups each draft the memo, and the class chooses which one goes to the dean.",
      "**The practice desk:** the web version's planning tools (Plan, on its start screen) run the same numbers as the worksheets. Playing the web game itself shows outcomes before students commit on paper; whether to allow that is your call.",
    ], { size: 18 }),
  ];
}

function deansDesk() {
  return [
    H1("Answering a memo", { pageBreakBefore: true }),
    ...Bullets([
      "Look at the decision the office marked. Find the reply card with that code (scenario initials plus the option's letter).",
      "If the option has two cards (persuaded and not persuaded), run the evidence check below.",
      "If the card offers replies by trust, use the reader's trust on the office's ledger **before** this decision.",
      "Hand back the card, the debrief sheet, and any sealed cards the card names. The office changes its own ledger (and can scan the card into its digital one); glance at it when you next collect.",
      "Note the choice on the class tracker.",
    ], { numbered: true, size: 19 }),
    H2("The evidence check"),
    P("Two options in Year 1 depend on persuasion, and both memos go to the dean: The Cap Memo B (Worksheet 1) and The Late Hire A (Worksheet 2). Check two things, not the quality of either:", { size: 19 }),
    ...L.Note([
      P(`${BOX}  The worksheet the option names is attached and filled in.`, { size: 20, after: 60 }),
      P(`${BOX}  The memo itself uses at least one number from that worksheet.`, { size: 20, after: 60 }),
      P("Both checked means the memo carries the evidence.", { size: 18, italic: true, after: 40 }),
    ]),
    T([3120, 3120, 3120], [
      ["Evidence?", "Dean Alvarez's trust before this decision", "Card"],
      ["Yes", "2, 3, 4, or 5", "persuaded"],
      ["Yes", "1", "not persuaded"],
      ["No", "5", "persuaded"],
      ["No", "1, 2, 3, or 4", "not persuaded"],
    ], { header: true, size: 19, align: ["center", "center", "center"] }),
    P("For your comments on the writing, not for the card: the dean will also notice whether a memo uses local numbers, names the budget gap and who covers it, and proposes a trade. Those are worth teaching; in the game they don't change the outcome.", { size: 18, before: 120 }),
    H2("How paper maps to the game"),
    P("The cards are the web game's own text and effects (Midland State, the standard arc), with trust moved to a 1–5 scale.", { size: 18 }),
    T([1400, 2200, 5760], [
      ["Paper level", "Game trust (0–100)", "What it means"],
      ...Dd.BANDS.map((b) => [`${b.level} ${b.word}`, `${b.from}–${b.to}`, b.level === 4 ? "Warm replies start here (the game: 70)." : b.level === 2 ? "Cool replies at 1–2 (the game: below 40). Adjuncts start here." : b.level === 5 ? "Without evidence, the dean needs this (the game: 90)." : b.level === 3 ? "Where most people start." : ""]),
    ], { header: true, size: 17 }),
    P("**Trust changes.** A game change of 1–2 points is too small to show and is listed as “too small for the ledger”; 3–9 points is one step; 10 or more is two. **Requirements** use the level that contains the game's number (Dr. Cherry 60 and Dr. Hale 62 both become 3). **Persuasion bars** for the cast, if you adapt more scenarios: Dean Alvarez 2 with evidence, 5 without; Dr. Hale 1 and 4; Dr. Cherry 1 and 3; Associate Provost Okafor 2 and 5; groups 2 and 4.", { size: 17, before: 80 }),
    P("**Left out of this sample:** instructor morale and turnover (shown as “too small for the ledger” lines), commitments made in memos, and routine staffing decisions. None of them change Year 1's cards.", { size: 17 }),
  ];
}

function tracker() {
  const rows = [["Office", "Cap Memo (letter, +/−)", "Spring caps", "Syllabus", "Late Hire (letter, +/−, or none)", "Grade Appeal", "Report in", "Sealed cards (Year 2)"]];
  for (let i = 0; i < 8; i++) rows.push(["", "", "", "", "", "", "", ""]);
  return [
    Kicker("Copy this page", { page: true }),
    H1("Class tracker"),
    P("One row per office. Write the card's code: + means persuaded, − not persuaded.", { size: 18, color: GREY }),
    T([1700, 1100, 800, 900, 1300, 1000, 800, 1760], rows, { header: true, size: 16, rowHeight: 900 }),
  ];
}

function arReply() {
  const y = Dd.ARC.yearEnd[0];
  return Card("AR  ·  Year 1 annual report", [
    P("**Hand back when** the office turns in its program data section (6 admin hours).", { size: 17, color: "444444", after: 80 }),
    P("**Reply from Dr. Cherry**", { size: 19, after: 40 }),
    ...PT.bodyParas(y.reply.body, {}, { size: 19 }),
    P("No change on the ledger. In the game, annual reports are reflective: kept in the case files for instructors, never scored.", { size: 17, color: GREY }),
  ], { subtitle: "Program data section, for the report to Dr. Hale and the dean", qr: QR.block(QR.url.card("AR"), "Scan to add to your ledger", { inches: 0.8 }) });
}

function build() {
  sealed.length = 0;
  const lh = SC[2];
  const cards = SC.flatMap(replyCards);
  return L.doc("Paper Edition, Year 1: Instructor packet", [
    ...S.cover("Instructor packet", [
      P("Everything you need to run two terms of WPA Desk on paper: a calendar, how to answer memos, a reply card for every option, sealed cards for later consequences, debrief sheets, answer keys, and a class tracker. You play the dean's desk; your students do the writing.", { size: 21 }),
    ], [
      "Running the year: preparation, a five-session calendar, who gets The Late Hire",
      "Answering a memo: the evidence check, and how paper maps to the game",
      "Class tracker",
      "Answer keys for Worksheets 1 and 2",
      "Reply cards: The Cap Memo, The Syllabus Holdout, The Late Hire, The Grade Appeal Escalation, the annual report",
      "Sealed cards (Year 2 epilogue) and debrief sheets",
      "The Late Hire copy master (also a separate file)",
    ]),
    ...runningIt(),
    ...deansDesk(),
    ...tracker(),
    ...WS.capWorksheet(true),
    ...WS.staffingWorksheet(true),
    ...cards,
    ...arReply(),
    ...sealedCards(),
    ...debriefs(),
    ...lateHireHandout(),
  ]);
}

function lateHireHandout() {
  return [
    ...PT.scenarioSheet(lh(), { lines: 13, kicker: "Spring, Year 1 · In-tray · Urgent: decide before the term can go on", vars: PT.VARS_SPRING,
      evidence: "Spring staffing worksheet (Worksheet 2)", requireLevel: { "borrow-colleagues": 3 },
      intro: "Your professor fills in the number of sections before handing this out.",
      before: "Worksheet 2, after the memo page, counts the gap and prices each plan." }),
    ...WS.staffingWorksheet(false),
  ];
}
const lh = () => Dd.scenario("late-hire");

function buildHandout() {
  return L.doc("Paper Edition, Year 1: The Late Hire", [
    ...lateHireHandout(),
    P("", { after: 400 }),
    ...S.LICENSE,
  ]);
}

module.exports = { build, buildHandout };
