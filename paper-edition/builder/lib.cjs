// Shared helpers for the WPA Desk paper packets (docx-js).
const D = require("docx");
const {
  Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  AlignmentType, PageBreak, HeadingLevel, LevelFormat, Footer, PageNumber, TabStopType,
} = D;

const FONT = "Georgia";
const HFONT = "Arial";
const W = 9360; // content width, Letter with 1" margins
const BOX = "☐"; // ☐
const INK = "222222";
const GREY = "666666";
const RULE = "9A9A9A";
const SHADE = "E8E8E8";
const LIGHT = "F4F4F4";

/** Parses **bold** and _italic_ into runs. */
function runs(text, base = {}) {
  const out = [];
  const parts = String(text).split(/(\*\*[^*]+\*\*|__[^_]+__)/);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("**")) out.push(new TextRun({ text: part.slice(2, -2), bold: true, ...base }));
    else if (part.startsWith("__")) out.push(new TextRun({ text: part.slice(2, -2), italics: true, ...base }));
    else out.push(new TextRun({ text: part, ...base }));
  }
  return out;
}

function P(text, o = {}) {
  const base = {};
  if (o.size) base.size = o.size;
  if (o.italic) base.italics = true;
  if (o.bold) base.bold = true;
  if (o.color) base.color = o.color;
  if (o.font) base.font = o.font;
  return new Paragraph({
    children: Array.isArray(text) ? text : runs(text, base),
    spacing: { before: o.before ?? 0, after: o.after ?? 120, line: o.line },
    alignment: o.align,
    indent: o.indent,
    keepNext: o.keepNext,
    keepLines: o.keepLines,
    border: o.border,
    tabStops: o.tabStops,
    pageBreakBefore: o.pageBreakBefore,
  });
}

const H1 = (t, o = {}) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)], pageBreakBefore: o.pageBreakBefore });
const H2 = (t, o = {}) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)], pageBreakBefore: o.pageBreakBefore });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const Kicker = (t, o = {}) => P(t.toUpperCase(), { size: 17, color: GREY, font: HFONT, after: 40, keepNext: true, pageBreakBefore: o.page });

let listInstance = 0;
function Bullets(items, o = {}) {
  const instance = o.numbered ? ++listInstance : undefined;
  return items.map((t) => new Paragraph({
    children: runs(t, o.size ? { size: o.size } : {}),
    numbering: { reference: o.numbered ? "numbers" : "bullets", level: 0, instance },
    spacing: { after: o.after ?? 60 },
    keepLines: true,
  }));
}

const Break = () => new Paragraph({ children: [new PageBreak()] });

/** Ruled lines for handwriting: a borderless table with a rule under each row.
 * (Adjacent paragraphs with the same border merge into one box in Word.) */
function Ruled(n, o = {}) {
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const rule = { style: BorderStyle.SINGLE, size: 4, color: RULE };
  const width = o.width ?? W;
  const rows = [];
  for (let i = 0; i < n; i++) rows.push(new TableRow({
    height: { value: o.line ?? 420, rule: "exact" },
    children: [new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: { top: i === 0 ? none : rule, bottom: rule, left: none, right: none },
      margins: { left: 40, right: 40 },
      children: [new Paragraph({ children: [], spacing: { before: 0, after: 0 } })],
    })],
  }));
  return [new Table({ width: { size: width, type: WidthType.DXA }, columnWidths: [width], rows })];
}

/** A row of boxes to cross off, e.g. admin hours. */
function Boxes(n, perRow = 20, label) {
  const rows = [];
  for (let i = 0; i < n; i += perRow) {
    const count = Math.min(perRow, n - i);
    rows.push(P(`${label && i === 0 ? label + "  " : label ? " ".repeat(0) : ""}${Array(count).fill(BOX).join(" ")}`,
      { size: 22, after: 20, font: "Segoe UI Symbol" }));
  }
  return rows;
}

const border = (size = 4, color = "888888") => ({ style: BorderStyle.SINGLE, size, color });
const allBorders = (size, color) => ({ top: border(size, color), bottom: border(size, color), left: border(size, color), right: border(size, color) });
const noBorders = () => ({
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
});

function cellChildren(c, o) {
  if (c instanceof Paragraph || c instanceof Table) return [c];
  if (Array.isArray(c)) return c.flatMap((x) => cellChildren(x, o));
  return [P(String(c ?? ""), { size: o.size ?? 19, after: 40, bold: o.bold, font: o.font, align: o.align })];
}

/**
 * A simple table. widths in DXA must sum to the table width.
 * rows: arrays of cell contents (string, Paragraph, or arrays of them).
 */
function T(widths, rows, o = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const trs = rows.map((r, ri) => {
    const isHead = o.header && ri === 0;
    return new TableRow({
      tableHeader: isHead,
      cantSplit: o.cantSplit ?? true,
      height: o.rowHeight && !isHead ? { value: o.rowHeight, rule: "atLeast" } : undefined,
      children: r.map((c, ci) => new TableCell({
        width: { size: widths[ci], type: WidthType.DXA },
        shading: isHead ? { type: ShadingType.CLEAR, color: "auto", fill: SHADE } : (o.firstColShade && ci === 0 ? { type: ShadingType.CLEAR, color: "auto", fill: LIGHT } : undefined),
        margins: { top: o.pad ?? 60, bottom: o.pad ?? 60, left: 100, right: 100 },
        borders: o.borders ?? allBorders(4, "888888"),
        children: cellChildren(c, { size: o.size, bold: isHead, font: isHead ? HFONT : undefined, align: o.align?.[ci] }),
      })),
    });
  });
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: trs });
}

/**
 * A cut-out card: a bordered table with a shaded title bar. With `o.qr`
 * (paragraphs, e.g. from qr.block), the code sits at the right of the title bar.
 */
function Card(title, children, o = {}) {
  const QR_W = 1500;
  const widths = o.qr ? [W - QR_W, QR_W] : [W];
  const shade = { type: ShadingType.CLEAR, color: "auto", fill: o.fill ?? SHADE };
  const titleCells = [new TableCell({
    width: { size: widths[0], type: WidthType.DXA },
    shading: shade,
    margins: { top: 80, bottom: 80, left: 160, right: 160 },
    borders: allBorders(12, "444444"),
    verticalAlign: D.VerticalAlign.CENTER,
    children: [
      P(title, { bold: true, font: HFONT, size: 21, after: 0, keepNext: true }),
      ...(o.subtitle ? [P(o.subtitle, { font: HFONT, size: 17, color: "444444", after: 0, keepNext: true })] : []),
    ],
  })];
  if (o.qr) titleCells.push(new TableCell({
    width: { size: QR_W, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, color: "auto", fill: "FFFFFF" },
    margins: { top: 60, bottom: 40, left: 60, right: 60 },
    borders: allBorders(12, "444444"),
    children: o.qr,
  }));
  const rows = [
    new TableRow({ cantSplit: true, children: titleCells }),
    new TableRow({
      cantSplit: true,
      children: [new TableCell({
        width: { size: W, type: WidthType.DXA },
        columnSpan: widths.length,
        margins: { top: 100, bottom: 100, left: 160, right: 160 },
        borders: allBorders(12, "444444"),
        children: children.length ? children : [P("")],
      })],
    }),
  ];
  return [new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: widths, rows }), P("", { after: 200 })];
}

/** Text on the left, a QR code block on the right: for the top of a page. */
function WithQr(left, qr) {
  const QR_W = 1700;
  const none = noBorders();
  return [new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [W - QR_W, QR_W],
    rows: [new TableRow({ cantSplit: true, children: [
      new TableCell({ width: { size: W - QR_W, type: WidthType.DXA }, borders: none, margins: { left: 0, right: 200 }, children: left }),
      new TableCell({ width: { size: QR_W, type: WidthType.DXA }, borders: none, margins: { left: 0, right: 0 }, children: qr }),
    ] })],
  })];
}

/** A shaded note box. */
function Note(children) {
  return [new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [W],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: W, type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, color: "auto", fill: LIGHT },
      margins: { top: 100, bottom: 60, left: 160, right: 160 },
      borders: allBorders(4, "AAAAAA"),
      children,
    })] })],
  }), P("", { after: 120 })];
}

function footer(label) {
  return new Footer({
    children: [new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: W }],
      children: [
        new TextRun({ text: `WPA Desk by Eric Shay Howard · ${label} · CC BY-NC-SA 4.0`, size: 15, color: GREY, font: HFONT }),
        new TextRun({ children: ["\t", PageNumber.CURRENT], size: 15, color: GREY, font: HFONT }),
      ],
    })],
  });
}

function doc(label, children) {
  return new D.Document({
    creator: "Eric Shay Howard",
    title: `WPA Desk: Paper Edition (${label})`,
    styles: {
      default: { document: { run: { font: FONT, size: 21, color: INK } } },
      paragraphStyles: [
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { font: HFONT, size: 34, bold: true, color: "111111" }, paragraph: { spacing: { before: 0, after: 160 }, keepNext: true, outlineLevel: 0 } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { font: HFONT, size: 26, bold: true, color: "111111" }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
        { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
          run: { font: HFONT, size: 21, bold: true, color: "111111" }, paragraph: { spacing: { before: 180, after: 60 }, keepNext: true, outlineLevel: 2 } },
      ],
    },
    numbering: {
      config: [
        { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 260 } } } }] },
        { reference: "numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 300 } } } }] },
      ],
    },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1260, bottom: 1260, left: 1440, right: 1440, footer: 600 } } },
      footers: { default: footer(label) },
      children,
    }],
  });
}

module.exports = { D, P, H1, H2, H3, Kicker, Bullets, Break, Ruled, Boxes, T, Card, WithQr, Note, doc, runs, W, BOX, GREY, HFONT, noBorders, allBorders };
