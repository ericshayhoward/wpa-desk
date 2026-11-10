import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { MIDLAND_STATE } from "../model";
import { ARCS, SCENARIOS, paperEditionById } from "../content";
import {
  cardByCode,
  createPaperLedgerFile,
  displayCardCode,
  paperKit,
  paperLevelWord,
  replayPaperLedger,
  termLabel,
  type PaperKit,
  type PaperLedger,
  type PaperLedgerFile,
} from "../training";
import { Brand, Colophon, HomeButton, ThemeToggle } from "./Frame";
import { PaperCardView } from "./PaperCardView";
import { PaperScenarioView } from "./PaperScenarioView";
import { paperHash, type PaperRoute } from "./paperRoute";
import { downloadPaperLedger, importPaperLedger, readPaperLedger, writePaperLedger } from "./storage";
import { signed, stakeholderName, usd } from "./format";
import { CardTitle, ConfirmButton, Icon } from "./ui";

interface Props {
  route: PaperRoute;
  onNavigate: (route: PaperRoute) => void;
  onHome: () => void;
}

/** What every paper page needs: the edition's cards, the office's entries, and a way to change them. */
export interface PaperPageProps {
  kit: PaperKit;
  file: PaperLedgerFile;
  ledger: PaperLedger;
  onChange: (file: PaperLedgerFile) => void;
  onNavigate: (route: PaperRoute) => void;
}

/**
 * The paper edition's pages, opened from the start screen or a packet's QR
 * codes. The office's printed ledger is the one that counts; this copy does
 * the arithmetic from the cards it's given.
 */
export function PaperDesk({ route, onNavigate, onHome }: Props) {
  const edition = paperEditionById(route.edition);
  const arc = edition && ARCS.find((a) => a.id === edition.arc);
  const kit = useMemo(() => (edition && arc ? paperKit(edition, SCENARIOS, arc, MIDLAND_STATE) : null), [edition, arc]);

  const [loaded] = useState(() => readPaperLedger(route.edition));
  const [file, setFile] = useState<PaperLedgerFile>(() =>
    loaded.ok ? loaded.file : createPaperLedgerFile(route.edition, "", []),
  );
  const [storageError, setStorageError] = useState<string | null>("error" in loaded ? loaded.error : null);
  const ledger = useMemo(() => (kit ? replayPaperLedger(kit, file.entries) : null), [kit, file]);

  const onChange = (next: PaperLedgerFile) => {
    setFile(next);
    setStorageError(writePaperLedger(next));
  };

  let body: ReactNode;
  if (!kit || !ledger) {
    body = (
      <section className="card">
        <h2>That paper edition isn't here</h2>
        <p>
          The link names a paper edition (“{route.edition}”) that this version of WPA Desk doesn't have. Check the
          address, or ask your professor for the right packet.
        </p>
      </section>
    );
  } else {
    const page = { kit, file, ledger, onChange, onNavigate };
    body =
      route.view === "card" ? (
        <PaperCardView key={route.code} {...page} code={route.code} />
      ) : route.view === "scenario" ? (
        <PaperScenarioView key={route.scenario} {...page} scenarioId={route.scenario} />
      ) : (
        <PaperLedgerView {...page} />
      );
  }

  return (
    <div className="app">
      <header className="masthead no-print">
        <div className="masthead-inner">
          <div className="masthead-row">
            <Brand sub={edition ? `Paper edition · ${edition.title}` : "Paper edition"} />
            <div className="masthead-actions">
              <HomeButton onHome={onHome} />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>
      <main className="page view paper">
        {storageError && (
          <p className="banner bad small" role="alert">
            {storageError}
          </p>
        )}
        {body}
      </main>
      <Colophon />
    </div>
  );
}

/** An in-app link that still has a real address, so it can be opened in a new tab or copied. */
export function PaperLink({
  route,
  onNavigate,
  children,
  className,
}: {
  route: PaperRoute;
  onNavigate: (route: PaperRoute) => void;
  children: ReactNode;
  className?: string;
}) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };
  return (
    <a href={paperHash(route)} onClick={go} className={className}>
      {children}
    </a>
  );
}

export function BackToLedger({ kit, onNavigate }: { kit: PaperKit; onNavigate: (route: PaperRoute) => void }) {
  return (
    <PaperLink route={{ view: "ledger", edition: kit.edition.id }} onNavigate={onNavigate} className="link back-link">
      <Icon name="back" size={16} />
      Your ledger
    </PaperLink>
  );
}

/** A card's title: "The Cap Memo, B (persuaded)", "Year 1 annual report". */
export function cardTitle(kit: PaperKit, code: string): string {
  const card = cardByCode(kit, code);
  if (!card) return displayCardCode(code);
  if (card.kind === "report") return `${termLabel(card.term).split(", ")[1]} annual report`;
  const scenario = SCENARIOS.find((s) => s.id === card.scenarioId);
  const outcome = card.outcome === "persuaded" ? " (persuaded)" : card.outcome === "unpersuaded" ? " (not persuaded)" : "";
  return `${scenario?.title ?? card.scenarioId}, ${card.letter}${outcome}${card.kind === "sealed" ? ", later" : ""}`;
}

// ---------------------------------------------------------------------------
// The ledger page
// ---------------------------------------------------------------------------

function PaperLedgerView({ kit, file, ledger, onChange, onNavigate }: PaperPageProps) {
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [fileNote, setFileNote] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const edition = kit.edition;

  const lookUp = () => {
    const card = cardByCode(kit, code);
    if (!card) {
      setCodeError(code.trim() ? `No card in ${edition.title} has the code “${code.trim()}”.` : "Type the code printed at the top of the card.");
      return;
    }
    setCodeError(null);
    onNavigate({ view: "card", edition: edition.id, code: card.code });
  };

  const open = async (f: File) => {
    try {
      const opened = importPaperLedger(await f.text());
      if (opened.edition !== edition.id) throw new Error(`That ledger is for a different paper edition (“${opened.edition}”).`);
      onChange(opened);
      setFileNote({ ok: true, text: `Opened ${f.name}.` });
    } catch (err) {
      setFileNote({ ok: false, text: (err as Error).message });
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const problems = ledger.results.filter((r) => r.problems.length);
  const columns = ledger.results.filter((r) => r.card.kind !== "report");

  return (
    <div className="paper-ledger">
      <h2 className="scenario-title">Your office's ledger</h2>
      <p className="lede">
        Add each card your professor hands back: scan its QR code, or type its code below. This copy does the
        arithmetic; keep your printed ledger up to date too, since that's the one your professor reads.
      </p>

      <section className="card">
        <label className="field">
          <span>Your office</span>
          <input
            value={file.office}
            placeholder="The names on your printed ledger"
            onChange={(e) => onChange({ ...file, office: e.target.value })}
          />
        </label>
        <form
          className="code-form"
          onSubmit={(e) => {
            e.preventDefault();
            lookUp();
          }}
        >
          <label className="field">
            <span>Card code</span>
            <input value={code} placeholder="CM-B+" autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
          </label>
          <button className="primary" type="submit">
            Look up the card
          </button>
        </form>
        {codeError && (
          <p className="field-error" role="alert">
            {codeError}
          </p>
        )}
        <p className="small muted">
          Codes are the scenario's initials and your option's letter, like CM-C. Cards for memos that had to persuade end
          in + (persuaded) or − (not persuaded). Sealed cards end in the year they open, like CM-A·Y2.
        </p>
      </section>

      {problems.length > 0 && (
        <section className="banner bad" role="alert" aria-label="Check with your professor">
          <Icon name="alert" size={18} />
          <div>
            <p>
              <strong>Check with your professor.</strong> Some cards don't match the rules on this ledger:
            </p>
            <ul>
              {problems.map((r) => (
                <li key={r.card.code}>
                  <PaperLink route={{ view: "card", edition: edition.id, code: r.card.code }} onNavigate={onNavigate}>
                    {displayCardCode(r.card.code)}
                  </PaperLink>
                  : {r.problems.join(" ")}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {ledger.sealedOwed.length > 0 && (
        <section className="banner note">
          <Icon name="mail" size={18} />
          <div>
            <p>
              <strong>Sealed cards your office should have:</strong>{" "}
              {ledger.sealedOwed.map((s, i) => (
                <span key={s.code}>
                  {i > 0 && ", "}
                  {displayCardCode(s.code)} (open at the start of {termLabel(s.term)})
                </span>
              ))}
              . Don't open them until your professor opens that term.
            </p>
          </div>
        </section>
      )}

      <section className="card">
        <CardTitle icon="users" level={3}>
          Trust and political capital
        </CardTitle>
        <p className="small muted">
          Trust levels: 1 Strained · 2 Wary · 3 Working · 4 Good · 5 Strong. Each column is the ledger after that card;
          a change is shown beside the level.
        </p>
        <div className="table-scroll">
          <table className="compare paper-table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="visually-hidden">Who</span>
                </th>
                <th scope="col">Start</th>
                {columns.map((r) => (
                  <th scope="col" key={r.card.code}>
                    <PaperLink route={{ view: "card", edition: edition.id, code: r.card.code }} onNavigate={onNavigate}>
                      {displayCardCode(r.card.code)}
                    </PaperLink>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {edition.people.map((id) => (
                <tr key={id}>
                  <th scope="row">{stakeholderName(kit.start, id)}</th>
                  <td>
                    <Level value={ledger.start.trust[id] ?? 0} />
                  </td>
                  {columns.map((r) => {
                    const t = r.trust.find((x) => x.stakeholder === id);
                    return (
                      <td key={r.card.code}>
                        <Level value={r.levels[id] ?? 0} change={t ? t.after - t.before : 0} />
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <th scope="row">Political capital</th>
                <td>{ledger.start.capital}</td>
                {columns.map((r) => (
                  <td key={r.card.code}>
                    {r.capital.after}
                    {r.capital.after !== r.capital.before && <span className="delta">{signed(r.capital.after - r.capital.before)}</span>}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {columns.length === 0 && <p className="small muted">No cards yet. The first ones come back after the fall decisions.</p>}
      </section>

      <section className="card">
        <CardTitle icon="calendar" level={3}>
          The program, term by term
        </CardTitle>
        <div className="table-scroll">
          <table className="compare paper-table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="visually-hidden">Measure</span>
                </th>
                {ledger.terms.map((t) => (
                  <th scope="col" key={t.termIndex}>
                    {termLabel(t.termIndex)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Caps (ENGL 101 / 102)</th>
                {ledger.terms.map((t) => (
                  <td key={t.termIndex}>
                    {t.caps.ENGL101} / {t.caps.ENGL102}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Sections offered</th>
                {ledger.terms.map((t) => (
                  <td key={t.termIndex}>{t.sectionsOffered}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Sections cancelled</th>
                {ledger.terms.map((t) => (
                  <td key={t.termIndex}>{t.sectionsCancelled}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Sections with no instructor</th>
                {ledger.terms.map((t) => (
                  <td key={t.termIndex}>{t.unstaffed}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Budget balance</th>
                {ledger.terms.map((t) => (
                  <td key={t.termIndex}>{usd(t.budgetBalance)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Admin hours spent (of 60)</th>
                {ledger.terms.map((t) => (
                  <td key={t.termIndex}>{t.hoursSpent}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Hours left → dissertation</th>
                {ledger.terms.map((t) => (
                  <td key={t.termIndex}>{t.closed ? t.hoursLeft : `${t.hoursLeft} so far`}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="small muted">
          Dissertation hours from closed terms: <strong>{ledger.dissertationHours}</strong>. A term closes when a card from
          the next term goes on the ledger.
        </p>
      </section>

      <section className="card">
        <CardTitle icon="mail" level={3}>
          The in-tray
        </CardTitle>
        <p className="small muted">The documents for each scenario, with the planning tools set to your office's program.</p>
        {edition.terms.map((term) => (
          <div key={term}>
            <h4>{termLabel(term)}</h4>
            <ul className="paper-links">
              {edition.scenarios
                .filter((s) => s.term === term)
                .map((s) => {
                  const scenario = SCENARIOS.find((x) => x.id === s.scenario)!;
                  const decided = ledger.results.find((r) => r.card.kind === "reply" && r.card.scenarioId === s.scenario);
                  return (
                    <li key={s.scenario}>
                      <PaperLink route={{ view: "scenario", edition: edition.id, scenario: s.scenario }} onNavigate={onNavigate}>
                        {scenario.title}
                      </PaperLink>
                      <span className="muted small">
                        {" "}
                        · {s.code}
                        {s.handout ? " · handout, if it comes" : ""}
                        {decided ? ` · decided: ${displayCardCode(decided.card.code)}` : ""}
                      </span>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </section>

      <section className="card">
        <CardTitle icon="save" level={3}>
          Keep a copy
        </CardTitle>
        <p className="small muted">
          This ledger is kept in this browser only, and browsers can clear it. Download a copy now and then, or to send to
          your professor.
        </p>
        <div className="row-start">
          <button className="secondary" onClick={() => setFileNote({ ok: true, text: `Downloaded ${downloadPaperLedger(file)}.` })}>
            Download the ledger
          </button>
          <label className="secondary file-button">
            Open a copy
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void open(f);
              }}
            />
          </label>
          {file.entries.length > 0 && (
            <ConfirmButton
              label="Start over"
              confirm="Take every card off this ledger?"
              onConfirm={() => onChange({ ...file, entries: [] })}
            />
          )}
        </div>
        {fileNote && (
          <p className={`banner small ${fileNote.ok ? "good" : "bad"}`} role={fileNote.ok ? "status" : "alert"}>
            {fileNote.text}
          </p>
        )}
      </section>
    </div>
  );
}

function Level({ value, change = 0 }: { value: number; change?: number }) {
  return (
    <span title={paperLevelWord(value)}>
      {value}
      {change !== 0 && <span className="delta">{signed(change)}</span>}
    </span>
  );
}
