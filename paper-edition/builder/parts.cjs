// Pieces shared by the student packet, the instructor packet, and the Late Hire handout.
const L = require("./lib.cjs");
const { P, H1, H2, H3, Kicker, Bullets, Ruled, T, Card, Note, BOX, GREY, HFONT, W } = L;
const Dd = require("./data.cjs");
const QR = require("./qr.cjs");
const { FROM, SHORT, fill, PEOPLE } = Dd;

const VARS_FALL = { next_term: "spring", deficit: "$8,600", cap_ENGL101: "24" };
const VARS_SPRING = { next_term: "fall", unstaffed_sections: "____ sections" };

/** Body text from YAML block: paragraphs on blank lines; keep signature lines apart. */
function bodyParas(text, vars, o = {}) {
  const out = [];
  for (const block of fill(text, vars).split(/\n\s*\n/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    let cur = [];
    const flush = () => { if (cur.length) out.push(P(cur.join(" "), { size: o.size ?? 20, after: 100 })); cur = []; };
    for (const l of lines) {
      if (l === "---") { flush(); out.push(P("", { after: 100, border: { bottom: { style: L.D.BorderStyle.SINGLE, size: 4, color: "999999", space: 1 } } })); continue; }
      if (/^(—|To:)/.test(l)) { flush(); out.push(P(l, { size: o.size ?? 20, after: 40 })); continue; }
      cur.push(l);
    }
    flush();
  }
  return out;
}

function documentCard(d, vars) {
  const genre = d.genre === "memo" ? "MEMO" : "EMAIL";
  const from = d.from === "dean" ? "Dean Edwin Alvarez" : d.from === "fyw_director" ? "Dr. Nora Cherry" : d.from === "chair" ? "Dr. Marcus Hale" : d.from === "provost_office" ? "Associate Provost Grace Okafor" : d.from;
  return Card(`${genre}  ·  From: ${from}`, bodyParas(d.body, vars), { subtitle: `Subject: ${fill(d.subject, vars)}`, fill: "EFEFEF", cantSplit: false });
}

function memoCell(o) {
  if (!o.memo) return "None";
  return `${o.memo.required ? "**Required**" : "Optional"}, to ${SHORT[o.memo.audience]}`;
}

const LETTERS = "ABCDEFG";

/** Options table as students see it. */
function optionsTable(sc, o = {}) {
  const rows = [["", "Option", "Hours", "Capital", "Memo"]];
  sc.options.forEach((op, i) => {
    const req = op.requires ? [P(`Needs ${SHORT[op.requires.stakeholder]}'s trust at ${o.requireLevel?.[op.id] ?? 3} or higher on your ledger.`, { size: 18, italic: true, after: 0 })] : [];
    const ev = op.persuasion ? [P(`Evidence this reader needs: the ${o.evidence}.`, { size: 18, italic: true, after: 0 })] : [];
    rows.push([
      P(LETTERS[i], { bold: true, font: HFONT, size: 22, after: 0 }),
      [P(`**${op.label}**`, { size: 19, after: 30 }), P(fill(op.description, o.vars), { size: 18, after: 30 }), ...req, ...ev],
      String(op.cost?.adminHours ?? 0),
      op.cost?.politicalCapital ? `−${op.cost.politicalCapital}` : "0",
      memoCell(op),
    ]);
  });
  return T([500, 5560, 800, 900, 1600], rows, { header: true, size: 18, align: [undefined, undefined, "center", "center"] });
}

function decisionBox(sc, o = {}) {
  const letters = sc.options.map((_, i) => `${BOX} ${LETTERS[i]}`).join("   ");
  return L.Note([
    P(`**Our decision:**   ${letters}`, { size: 20, after: 80 }),
    P(`${BOX} Hours crossed off the ledger    ${BOX} Capital subtracted    ${BOX} Memo attached${o.evidence ? `    ${BOX} Worksheet attached` : ""}`, { size: 18, after: 80 }),
    P("Why we chose it (one or two sentences, for your own record):", { size: 18, after: 0 }),
    ...Ruled(3, { line: 400, width: W - 340 }),
    P("", { after: 40 }),
  ]);
}

function memoPage(sc, o = {}) {
  const prompts = sc.options.map((op, i) => op.memo ? `**If you chose ${LETTERS[i]}** (${op.memo.required ? "required" : "optional"}, to ${SHORT[op.memo.audience]}): ${fill(op.memo.prompt, o.vars).replace(/\s+/g, " ")}` : null).filter(Boolean);
  return [
    Kicker(o.kicker, { page: true }),
    H2(`Memo: ${sc.title}`),
    ...Bullets(prompts, { size: 18, after: 40 }),
    P("Write it here, or type it and attach the page. Either way, write it together and in your own words.", { size: 18, italic: true, color: GREY, before: 60, after: 120 }),
    T([1400, 7960], [
      ["To:", ""], ["From:", ""], ["Date:", ""], ["Re:", ""],
      ["Attached:", `${BOX} ${o.evidence ?? "Worksheet"}    ${BOX} Nothing attached`],
    ], { size: 19, firstColShade: true }),
    P("", { after: 60 }),
    ...Ruled(o.lines ?? 18),
    P("Continue on the back if you need to.", { size: 16, italic: true, color: GREY, before: 80, after: 0 }),
  ];
}

/** A whole in-tray sheet: documents; options and decision on their own page; then the memo page. */
function scenarioSheet(sc, o) {
  return [
    Kicker(o.kicker, { page: true }),
    ...L.WithQr([H1(sc.title), ...(o.intro ? [P(o.intro, { italic: true, size: 19, color: "444444" })] : [])], QR.block(QR.url.scenario(sc.id), "The in-tray online")),
    ...sc.documents.flatMap((d) => documentCard(d, o.vars)),
    Kicker(o.kicker, { page: true }),
    H2(`Your options: ${sc.title}`),
    ...(o.before ? [P(o.before, { size: 19 })] : []),
    optionsTable(sc, o),
    P("", { after: 160 }),
    ...decisionBox(sc, o),
    ...(sc.options.some((op) => op.memo) ? memoPage(sc, o) : []),
  ];
}

module.exports = { VARS_FALL, VARS_SPRING, bodyParas, documentCard, optionsTable, decisionBox, memoPage, scenarioSheet, LETTERS };
