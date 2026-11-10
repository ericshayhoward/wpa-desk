# Paper edition builder (sample)

These scripts made the Year 1 sample packets in `paper-edition/`. They read
the game's own YAML (`src/content/`) for scenario text, costs, replies, and
debriefs, and convert trust changes to the paper 1–5 scale (`data.cjs`).

They need the `docx` (v9) and `qrcode` npm packages, which aren't
dependencies of the app:

```bash
npm install --no-save docx@9 qrcode@1.5.4
node paper-edition/builder/make.cjs paper-edition
```

## QR codes

The ledger page, each in-tray sheet, and every reply, sealed, and report card
carry a QR code (`qr.cjs`) that opens a page of the web app: the office's
digital ledger, the scenario's in-tray, or the card. The addresses are defined
in `src/app/paperRoute.ts` and the card codes in `src/training/paper.ts`
(`paperKit`); the printed codes must match them, since a printed packet can't
be updated. The edition's scenarios and codes are in
`src/content/paper/year-1.yaml`.

Codes point at the public site by default. To print codes for another copy of
the app (a local dev server, say), set `WPA_DESK_URL`:

```bash
WPA_DESK_URL=http://localhost:5173/ node paper-edition/builder/make.cjs /tmp/packets
```

The PDFs were saved from Microsoft Word; after rebuilding the .docx files,
save the PDFs again. This is a hand-made sample, not the planned packet
builder under Teach.
