// QR codes for the packets. Each one opens a page of the web app: the
// office's ledger, a scenario's in-tray, or a card (src/app/paperRoute.ts
// defines the addresses; keep them in step).
//
// Set WPA_DESK_URL to print codes for another copy of the app, such as a
// local dev server (the codes are printed, so the default is the public site).
const path = require("path");
const zlib = require("zlib");
const REPO = path.resolve(__dirname, "../..");
const QRCode = require(path.join(REPO, "node_modules/qrcode"));
const { D } = require("./lib.cjs");

const BASE = (process.env.WPA_DESK_URL || "https://ericshayhoward.com/wpa-desk/").replace(/\/?$/, "/");
const EDITION = "year-1";

const url = {
  ledger: () => `${BASE}#/paper/${EDITION}`,
  scenario: (id) => `${BASE}#/paper/${EDITION}/s/${encodeURIComponent(id)}`,
  // Printed codes use a real minus and a middle dot; addresses use ASCII.
  card: (code) => `${BASE}#/paper/${EDITION}/c/${encodeURIComponent(code.replace("−", "-").replace("·", "."))}`,
};

/** A QR code as a black-and-white PNG (8-bit grayscale), with the standard 4-module quiet zone. */
function png(text, scale = 6) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const quiet = 4;
  const n = modules.size + quiet * 2;
  const side = n * scale;
  const raw = Buffer.alloc((side + 1) * side, 255);
  for (let y = 0; y < side; y++) {
    raw[y * (side + 1)] = 0; // filter: none
    const my = Math.floor(y / scale) - quiet;
    for (let x = 0; x < side; x++) {
      const mx = Math.floor(x / scale) - quiet;
      const dark = my >= 0 && mx >= 0 && my < modules.size && mx < modules.size && modules.get(my, mx);
      if (dark) raw[y * (side + 1) + 1 + x] = 0;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(side, 0);
  ihdr.writeUInt32BE(side, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** An inline image run, `inches` wide. */
function image(text, inches = 0.85) {
  const px = Math.round(inches * 96);
  return new D.ImageRun({ type: "png", data: png(text), transformation: { width: px, height: px }, altText: { name: "QR code", description: text, title: "QR code" } });
}

/** A QR code with a caption under it, for the corner of a page or card. */
function block(text, caption, o = {}) {
  return [
    new D.Paragraph({ children: [image(text, o.inches)], alignment: o.align ?? D.AlignmentType.RIGHT, spacing: { before: 0, after: 0 } }),
    new D.Paragraph({
      children: [new D.TextRun({ text: caption, size: 14, color: "666666", font: "Arial" })],
      alignment: o.align ?? D.AlignmentType.RIGHT,
      spacing: { before: 0, after: o.after ?? 60 },
    }),
  ];
}

module.exports = { url, png, image, block, BASE };
