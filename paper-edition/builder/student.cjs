const L = require("./lib.cjs");
const { P, H1, H2, H3, Kicker, Bullets, Ruled, Boxes, T, Card, Note, BOX, GREY, HFONT, W } = L;
const Dd = require("./data.cjs");
const PT = require("./parts.cjs");
const WS = require("./worksheets.cjs");
const QR = require("./qr.cjs");

const LICENSE = [
  P("**WPA Desk by Eric Shay Howard** · ericshayhoward.com/projects/wpa-desk/", { size: 17, after: 40 }),
  P("The scenarios, characters, and this packet are licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0): creativecommons.org/licenses/by-nc-sa/4.0/. You may copy and adapt them, for example for a course you teach, if you credit “WPA Desk by Eric Shay Howard” with the link above, don't use them commercially, and share your adaptations under the same license.", { size: 16, color: GREY, after: 40 }),
  P("Midland State University, its people, and its events are fictional. The writing you do in this packet is your own.", { size: 16, color: GREY }),
];

function cover(subtitle, intro, contents) {
  return [
    P("", { after: 1400 }),
    P("WPA DESK", { font: HFONT, size: 22, color: GREY, after: 60 }),
    P("Paper Edition", { font: HFONT, size: 56, bold: true, after: 60 }),
    P("Year 1 at Midland State", { font: HFONT, size: 36, after: 400 }),
    P(subtitle, { font: HFONT, size: 24, bold: true, after: 300 }),
    ...intro,
    ...(contents ? [H3("In this packet"), ...Bullets(contents, { size: 19, after: 30 })] : []),
    P("", { after: 600 }),
    ...LICENSE,
  ];
}

function howToPlay() {
  return [
    H1("How to play", { pageBreakBefore: true }),
    P("You are the assistant director of first-year writing at Midland State University, a regional public university of about 9,000 undergraduates. You're a PhD student in rhetoric and composition, in your second year, and you work under Dr. Nora Cherry, the Director of First-Year Writing. The two of you in this office share the job: you decide together, keep one ledger, and write one memo for each decision that needs one.", { size: 20 }),
    P("Your professor plays everyone who writes back: the dean, Dr. Cherry, the chair, and the associate provost. Replies come on cards written in advance, so the same choice gets the same answer in every office.", { size: 20 }),
    H2("A term, step by step"),
    ...Bullets([
      "**Open the term.** Your professor says when a term begins and hands out anything that arrives with it.",
      "**Read the in-tray.** Each sheet is the documents as they reached you: emails and memos, in their writers' words.",
      "**Decide as an office.** Talk it over, then choose one option. Pay its cost on your ledger at once: cross off its hours and subtract its political capital.",
      "**Write the memo,** if your option has one. Some options require a memo; for others it's optional. Attach a worksheet if your reader will want the numbers.",
      "**Hand it in.** Give your professor the in-tray sheet with your decision marked, plus the memo and anything attached.",
      "**Read the reply card,** and change your ledger exactly as it says. Keep the card with your packet. (You can also scan its QR code to add it to your digital ledger.)",
      "**Close the term.** Hours you didn't spend go to your dissertation. Record the term's caps and budget balance.",
    ], { numbered: true, size: 19 }),
    H2("The rules"),
    T([2200, 7160], [
      ["Admin hours", "60 a term. Each option costs hours; cross off one box per hour. You can't choose an option you don't have the hours for. Hours left at the end of a term go to your dissertation, which you need to finish (or nearly) by the end of Year 3: about 40 a term finishes it, and 30 a term keeps you on track."],
      ["Political capital", "Starts at 20. Some options spend it, and a few earn it. A memo that persuades its reader earns 2 back. It can't go below 0: an option you can't pay for is closed."],
      ["Trust", "Each person or group has a trust level from 1 to 5: 1 Strained, 2 Wary, 3 Working, 4 Good, 5 Strong. It never goes below 1 or above 5. Reply cards change it. Some options need a level of trust before you can choose them, and trust colors how people reply."],
      ["Persuasion", "When a memo asks a reader to change their mind, two things decide it: whether the memo carries the evidence that reader needs, and how much they trust you. With the evidence, a working relationship is usually enough. Without it, only strong trust carries the day. Your professor checks the evidence mechanically (is the worksheet attached, and does the memo use its numbers?), never by how well the memo is written."],
      ["Your writing", "How well you write doesn't change what happens in the game, just as in the web version. It's still the point: your professor reads every memo as your writing for the course."],
      ["Later consequences", "Some choices come back later. Your professor may hand you a sealed card marked with a term. Don't open it until that term begins."],
      ["Scores", "There are no right answers here. Experienced WPAs disagree about every one of these decisions, and the debrief sheet after each one says what they weigh."],
    ], { size: 18, firstColShade: true }),
    H2("On your phone (optional)"),
    P("The QR codes in this packet and on the reply cards open pages of WPA Desk in a web browser (ericshayhoward.com/wpa-desk/). Nothing to install, and nothing you enter leaves your browser.", { size: 19 }),
    ...Bullets([
      "**Your digital ledger** (the code on the ledger page). Scan each reply card as it comes back, and the ledger works out trust, capital, hours, caps, and the budget by the same rules as this page. It also says if a card doesn't fit the rules, so you can check with your professor.",
      "**The in-tray online** (the code on each in-tray sheet): the documents, and the staffing planner and cap calculator set to your office's program as your cards have left it, so you can check your worksheet's math.",
    ], { size: 19 }),
    P("Your printed ledger, decisions, and memos are the ones that count, and the memos are yours to write.", { size: 19 }),
  ];
}

function whosWho() {
  const C = Dd.CAST;
  const row = (c) => [`**${c.name}**`, c.title, c.responds];
  return [
    H1("Who's who at Midland State", { pageBreakBefore: true }),
    T([2000, 2860, 4500], [
      ["Name", "Role", "What moves them"],
      ...C.map(row),
      ["**Graduate TAs**", "15 graduate students who each teach one section a term", "Teaching preparation, stipends, and time to finish their degrees."],
      ["**Adjuncts**", "14 part-time instructors, up to three sections a term", "Pay per section, course security, and being told about decisions before the schedule changes."],
      ["**Students**", "About 1,400 a term in first-year writing", "Small classes, fair grading, and clear expectations."],
    ], { header: true, size: 18 }),
    P("Pronouns: Dean Alvarez uses he/him and Dr. Cherry uses she/her.", { size: 16, color: GREY, before: 60 }),
    H2("The program at a glance"),
    P("Two-course first-year sequence plus a co-requisite studio option. Placement by standardized test scores. No program-wide assessment in three years, and an accreditation visit next year.", { size: 19 }),
    T([3160, 1500, 1500, 1600, 1600], [
      ["Course", "Fall seats", "Spring seats", "Cap", "D/F/W today"],
      ["ENGL 101  Composition I", "1,152", "240", "24", "18%"],
      ["ENGL 101S  Composition I with Studio", "180", "36", "18", "22%"],
      ["ENGL 102  Composition II", "48", "1,152", "24", "12%"],
    ], { header: true, size: 18, align: [undefined, "center", "center", "center", "center"] }),
    P("", { after: 80 }),
    T([2360, 1100, 1500, 1700, 2700], [
      ["Who teaches", "People", "Sections each a term", "Pay per section", "Notes"],
      ["Tenure-line faculty", "3", "1", "$19,500 (department pays)", "The rest of their load is literature and graduate courses."],
      ["Lecturers (full-time)", "2", "3", "$6,500", "Contracts allow one overload a term if they agree, paid at the adjunct rate."],
      ["Graduate TAs", "15", "1", "$9,000", "Contracts limit them to one section to protect time to degree."],
      ["Adjuncts", "14", "up to 3", "$3,600", "The university caps them at three, below the hours that would make them eligible for benefits."],
    ], { header: true, size: 17 }),
    P("**Budget.** The program's instruction budget is $295,000 a term. At caps of 24, the 60 sections a term cost the program $303,600, so it runs **$8,600 over** each term.", { size: 19, before: 120 }),
  ];
}

function ledgerPage() {
  const cols = ["Start", "Cap Memo", "Syllabus Holdout", "Late Hire", "Grade Appeal", "Year 2"];
  const people = Dd.PEOPLE.map((p) => [p.name, String(Dd.levelOf(p.trust)), "", "", "", "", ""]);
  return [
    Kicker("Keep this page up to date after every reply card", { page: true }),
    ...L.WithQr([H1("Program Ledger"), P("Scan the code to keep a digital copy as well. This page still counts.", { size: 17, color: GREY, after: 60 })], QR.block(QR.url.ledger(), "Your digital ledger")),
    P("Office of ______________________________  and  ______________________________", { size: 19, after: 120 }),
    H3("Admin hours (cross off one box per hour)"),
    P("**Fall, Year 1**", { size: 18, after: 20 }),
    ...Boxes(60, 30),
    P("**Spring, Year 1**", { size: 18, after: 20, before: 60 }),
    ...Boxes(60, 30),
    H3("Trust (1 Strained · 2 Wary · 3 Working · 4 Good · 5 Strong) and political capital"),
    P("Write the new level after each decision. Leave a column blank if nothing changed, or if the scenario never reached you.", { size: 16, color: GREY, after: 60 }),
    T([2460, 900, 1200, 1200, 1200, 1200, 1200], [
      ["", ...cols],
      ...people,
      ["**Political capital**", "20", "", "", "", "", ""],
    ], { header: true, size: 18, align: [undefined, "center", "center", "center", "center", "center", "center"], rowHeight: 330 }),
    H3("The program, term by term"),
    T([3360, 2000, 2000, 2000], [
      ["", "Start of year", "Fall, Year 1", "Spring, Year 1"],
      ["Caps (ENGL 101 / 102)", "24 / 24", "24 / 24", ""],
      ["Budget balance (Worksheet 1)", "−$8,600", "", ""],
      ["Sections cancelled or unstaffed", "0", "", ""],
      ["Hours left → dissertation", "", "", ""],
      ["Dissertation hours, running total", "0", "", ""],
    ], { header: true, size: 18, align: [undefined, "center", "center", "center"], rowHeight: 330 }),
  ];
}

function closeFall() {
  return [
    Kicker("End of Fall, Year 1", { page: true }),
    H1("Closing the fall term"),
    ...Bullets([
      "Count the hours you didn't cross off. Write them under Fall in “Hours left → dissertation” and in the running total.",
      "Write the fall budget balance: −$8,600, unless a reply card said the dean added money this fall.",
      "Check your spring caps. If a reply card announced a change for the spring schedule, write the new caps in the Spring column now.",
      "Keep any sealed cards sealed until your professor opens the term they're marked for.",
    ], { numbered: true, size: 19 }),
    H2("Spring, Year 1"),
    P("When your professor opens the spring term, you start with 60 fresh hours. Your political capital and trust carry over. The spring brings The Grade Appeal Escalation to every office, and some offices will get something else as well. Whether it comes depends on what you've already decided.", { size: 19 }),
  ];
}

function annualReport() {
  const y = Dd.ARC.yearEnd[0];
  return [
    Kicker("Spring, Year 1 · Due before the year can end · 6 admin hours", { page: true }),
    H1("Year 1 annual report: program data"),
    ...PT.documentCard({ from: "fyw_director", genre: "email", subject: y.request.subject, body: y.request.body }, {}),
    P("Cross off 6 hours for the report. Fill in the table from your ledger and worksheets, then write the section: what the numbers are and what they mean, for a dean who reads it for budget and results. It isn't scored in the game. Your professor reads it as writing.", { size: 19 }),
    H3("The year's numbers"),
    T([3360, 3000, 3000], [
      ["", "Fall, Year 1", "Spring, Year 1"],
      ["Caps (ENGL 101 / 102)", "", ""],
      ["Sections offered", "", ""],
      ["Sections cancelled", "", ""],
      ["Taught by tenure-line / lecturers / GTAs / adjuncts", "", ""],
      ["Projected D/F/W, ENGL 101 or 102 (range)", "", ""],
      ["Budget balance", "", ""],
    ], { header: true, size: 18, rowHeight: 380 }),
    H3("Program data: what the numbers mean"),
    ...Ruled(22),
    P("Continue on the back or on another page.", { size: 16, italic: true, color: GREY, before: 80 }),
  ];
}

function endOfYear() {
  return [
    Kicker("End of Year 1", { page: true }),
    H1("Looking back on the year"),
    P("After each debrief, the web version asks: **What would you do differently, and what did you learn about the people involved?** Answer it here for the whole year, each of you in your own words. It doesn't change anything in the game.", { size: 19 }),
    H3("First writer"),
    ...Ruled(12),
    H3("Second writer"),
    ...Ruled(12),
  ];
}

function build() {
  const cap = Dd.scenario("cap-memo");
  const syl = Dd.scenario("syllabus-holdout");
  const ga = Dd.scenario("grade-appeal");
  return L.doc("Paper Edition, Year 1: Student packet", [
    ...cover("Student packet", [
      P("Two terms as assistant director of first-year writing at a fictional university: the memos, the budget, the staffing, and the people. You keep the ledger, you make the decisions, and you write the memos. Your professor answers.", { size: 21 }),
    ], [
      "How to play, and the rules",
      "Who's who, and the program at a glance",
      "The Program Ledger",
      "Fall, Year 1: The Cap Memo (with Worksheet 1: Caps and costs) and The Syllabus Holdout",
      "Spring, Year 1: The Grade Appeal Escalation, and the Year 1 annual report",
      "Looking back on the year",
    ]),
    ...howToPlay(),
    ...whosWho(),
    ...ledgerPage(),
    ...PT.scenarioSheet(cap, { lines: 16, kicker: "Fall, Year 1 · In-tray", vars: PT.VARS_FALL, evidence: "Cap & cost worksheet (Worksheet 1)",
      before: "Worksheet 1, after the memo page, runs the dean's numbers. Each option's costs are what you pay now; what happens next comes on the reply card." }),
    ...WS.capWorksheet(false),
    ...PT.scenarioSheet(syl, { lines: 16, kicker: "Fall, Year 1 · In-tray", vars: PT.VARS_FALL, requireLevel: { "common-outcomes": 3 } }),
    ...closeFall(),
    ...PT.scenarioSheet(ga, { lines: 19, kicker: "Spring, Year 1 · In-tray · Urgent: decide before the term can go on", vars: PT.VARS_SPRING }),
    ...annualReport(),
    ...endOfYear(),
  ]);
}

module.exports = { build, cover, LICENSE };
