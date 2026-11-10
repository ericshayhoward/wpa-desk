// Paper versions of the cap/cost calculator and the staffing planner.
// The arithmetic reproduces src/model/analyze.ts on MIDLAND_STATE exactly
// (checked against analyzeTerm for caps 24, 25, 27 and the Late Hire paths).
const L = require("./lib.cjs");
const { P, H1, H2, H3, Kicker, Bullets, Ruled, T, Note, BOX, GREY } = L;

const blank = "";

function capWorksheet(key) {
  // key: when true, fill in every answer (instructor's answer key)
  const v = (ans) => (key ? ans : blank);
  return [
    Kicker("Fall, Year 1 · Worksheet 1 · Evidence for The Cap Memo", { page: true }),
    H1(key ? "Answer key: Caps and costs" : "Worksheet 1: Caps and costs"),
    P("The dean wants caps of 27 in ENGL 101 and 102, starting in the spring. Work out what that does, and what a compromise of 25 would do. The column for caps of 24 is done for you. Attach this sheet to a memo as evidence.", { size: 19 }),
    H3("1. Sections the spring schedule needs"),
    P("Sections = seats ÷ cap, rounded up. ENGL 101S (with studio) keeps its cap of 18.", { size: 18, color: GREY }),
    T([3360, 1500, 1500, 1500, 1500], [
      ["Course", "Spring seats", "Caps of 24", "Caps of 25", "Caps of 27"],
      ["ENGL 101  Composition I", "240", "10", v("10"), v("9")],
      ["ENGL 101S  with Studio (cap 18)", "36", "2", "2", "2"],
      ["ENGL 102  Composition II", "1,152", "48", v("47"), v("43")],
      ["**Total sections**", "", "**60**", v("**59**"), v("**54**")],
    ], { header: true, size: 18, pad: 25, align: [undefined, "center", "center", "center", "center"] }),
    H3("2. Who teaches them, and the budget"),
    P("Regular instructors teach 24 sections a term: 3 by tenure-line faculty, 6 by the two lecturers, and 15 by graduate TAs. Adjuncts teach the rest, at $3,600 a section.", { size: 18, color: GREY }),
    T([3360, 2000, 2000, 2000], [
      ["", "Caps of 24", "Caps of 25", "Caps of 27"],
      ["Adjunct sections (total − 24)", "36", v("35"), v("30")],
      ["Budget balance = $121,000 − $3,600 × adjunct sections", "−$8,600", v("−$5,000"), v("+$13,000")],
    ], { header: true, size: 18, pad: 25, align: [undefined, "center", "center", "center"] }),
    P("Where $121,000 comes from: the $295,000 instruction budget, minus $39,000 for the lecturers (6 sections × $6,500) and $135,000 for graduate TAs (15 × $9,000). The department pays for tenure-line sections, so they don't count here. A minus sign means a deficit.", { size: 15, color: GREY, before: 40, after: 60 }),
    H3("3. Projected D/F/W in ENGL 102"),
    P("D/F/W is 12% at today's average section size of 24. Each student over 24 adds 0.2 to 1.2 percentage points (best guess 0.6): 12% + students over 24 \u00d7 each rate. Report the range, not one number.", { size: 18, color: GREY }),
    T([3360, 2000, 2000, 2000], [
      ["", "Caps of 24", "Caps of 25", "Caps of 27"],
      ["Average section size (1,152 \u00f7 ENGL 102 sections)", "24.0", v("24.5"), v("26.8")],
      ["Students over 24", "0", v("0.5"), v("2.8")],
      ["D/F/W: low (\u00d7 0.2) \u00b7 best guess (\u00d7 0.6) \u00b7 high (\u00d7 1.2)", "12.0 \u00b7 12.0 \u00b7 12.0%", v("12.1 \u00b7 12.3 \u00b7 12.6%"), v("12.6 \u00b7 13.7 \u00b7 15.3%")],
    ], { header: true, size: 18, pad: 25, align: [undefined, "center", "center", "center"] }),
    H3("4. One adjunct's term"),
    P("An adjunct teaching three ENGL 102 sections. Feedback takes about 100 minutes per student a term (60 to 160).", { size: 18, color: GREY }),
    T([3360, 2000, 2000, 2000], [
      ["", "Caps of 24", "Caps of 25", "Caps of 27"],
      ["Students (3 \u00d7 average size)", "72", v("74"), v("80")],
      ["Feedback hours a term (students \u00d7 100 \u00f7 60)", "120 (72\u2013192)", v("123 (74\u2013196)"), v("134 (80\u2013214)")],
    ], { header: true, size: 18, pad: 25, align: [undefined, "center", "center", "center"] }),
    H3("5. What it means"),
    P(`Adjunct sections lost at caps of 27: ${key ? "**6** ($21,600 of adjuncts' pay this spring)" : "______  (each one is $3,600 of someone's pay)"}`, { size: 19, after: 60 }),
    P("Caps don't change back on their own. Next fall, the same cap applies to ENGL 101's 1,152 seats, where D/F/W starts at 18%: the same arithmetic, in the course nearly every first-year student takes.", { size: 18, after: 60 }),
    ...(key ? [P("Strong memos usually pair the budget line with the D/F/W range, since retention is a number the provost watches. There's no single right answer.", { size: 17, italic: true })] : []),
    P("Sources and assumptions: CCCC's Principles for the Postsecondary Teaching of Writing (2015) recommend no more than 20 students in a writing course, ideally 15. The D/F/W rate per student and the feedback minutes are the game's illustrative placeholders, not findings. The web version's planning tools use the same numbers; its workload figure averages across all courses, so it reads a little lower.", { size: 14, color: GREY, before: 60, after: 0 }),
  ];
}

function staffingWorksheet(key) {
  const v = (a) => (key ? a : blank);
  return [
    Kicker("Spring, Year 1 · Worksheet 2 · Evidence for The Late Hire", { page: true }),
    H1(key ? "Answer key: Spring staffing" : "Worksheet 2: Spring staffing"),
    P("Three adjuncts have withdrawn. Count the gap, then work out what each plan does. Attach this sheet to a memo as evidence.", { size: 19 }),
    H3("1. Who can teach this spring"),
    T([2860, 1300, 1500, 1700, 2000], [
      ["Group", "People", "Sections each", "Sections they can teach", "Paid by, per section"],
      ["Tenure-line faculty", "3", "1", "3", "Department"],
      ["Lecturers (full-time)", "2", "3", "6", "Program, $6,500"],
      ["Graduate TAs", "15", "1", "15", "Program, $9,000"],
      ["Adjuncts (14 − 3 withdrawn)", v("11"), "3", v("33"), "Program, $3,600"],
      ["**Total**", "", "", v("**57**"), ""],
    ], { header: true, size: 18, pad: 25, align: [undefined, "center", "center", "center"] }),
    H3("2. The gap"),
    T([5360, 4000], [
      ["Spring sections needed (Worksheet 1, at your spring caps)", key ? "60 at caps of 24 · 59 at caps of 25" : ""],
      ["Gap = sections needed − 57", key ? "3 at caps of 24 · 2 at caps of 25" : ""],
    ], { size: 18, pad: 25, firstColShade: true }),
    H3("3. What each plan does"),
    P("Balance = $121,000 − $3,600 × (adjunct sections + lecturer overloads), plus anything the dean added to the budget this year. Fill in the plans you're weighing.", { size: 18, color: GREY }),
    T([3160, 1500, 1300, 1600, 1800], [
      ["Plan", "Sections it adds", "Cancelled", "Adjunct + overload sections", "Spring balance"],
      ["A. Emergency hire (1 adjunct)", "+3", v("0"), v("36 · 35"), v("$0 · −$5,000")],
      ["B. Tenure-line faculty take 1 more each", "+3", v("0"), v("33 · 32"), v("+$10,800 · +$5,800")],
      ["C. Lecturer overloads, cancel the rest", "+2", v("1 · 0"), v("35 · 35"), v("+$3,600 · −$5,000")],
      ["D. Two more seats in each ENGL 102", "recount", v("0"), v("33 · 31"), v("+$10,800 · +$9,400")],
      ["E. Cancel the uncovered sections", "0", v("3 · 2"), v("33 · 33"), v("+$10,800 · +$2,200")],
    ], { header: true, size: 18, pad: 25, align: [undefined, "center", "center", "center", "center"] }),
    ...(key ? [P("Pairs of answers are for spring caps of 24 · 25. Caps of 24 means the dean held caps in The Cap Memo and added $8,600 a term, which is included. For plan D, ENGL 102 at 26 needs 45 sections (57 in all); at 27 it needs 43 (55 in all).", { size: 16, italic: true, before: 60 })]
      : [P("For plan D, recount ENGL 102 at your cap plus 2: 1,152 seats ÷ the new cap, rounded up.", { size: 16, color: GREY, before: 60 })]),
    H3("4. Who absorbs it"),
    P("For the plan you choose: who carries the cost (students, instructors, the department, the budget), and how much?", { size: 19, after: 0 }),
    ...(key ? [P("Cancellation puts it on students who registered late; bigger sections and overloads put it on instructors; borrowing puts it on the chair's goodwill; the hire puts it on the budget and the dean's trust.", { size: 18, italic: true })] : Ruled(3, { line: 400 })),
  ];
}

module.exports = { capWorksheet, staffingWorksheet };
