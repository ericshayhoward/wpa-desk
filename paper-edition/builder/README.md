# Paper edition builder (sample)

These scripts made the Year 1 sample packets in `paper-edition/`. They read
the game's own YAML (`src/content/`) for scenario text, costs, replies, and
debriefs, and convert trust changes to the paper 1–5 scale (`data.cjs`).

They need the `docx` npm package (v9), which isn't a dependency of the app:

```bash
npm install --no-save docx@9
node paper-edition/builder/make.cjs paper-edition
```

The PDFs were saved from Microsoft Word. This is a hand-made sample, not the
planned packet builder under Teach.
