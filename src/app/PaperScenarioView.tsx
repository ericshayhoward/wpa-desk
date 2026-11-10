import { useMemo } from "react";
import { SCENARIOS } from "../content";
import {
  OPTION_LETTERS,
  displayCardCode,
  paperProgramFor,
  paperRequirement,
  paperScenarioOf,
  paperScenarioText,
  termLabel,
  termOf,
} from "../training";
import { CapCalculator } from "./CapCalculator";
import { BackToLedger, PaperLink, type PaperPageProps } from "./PaperDesk";
import { StaffingPlanner } from "./StaffingPlanner";
import { stakeholderByline, stakeholderName } from "./format";
import { CardTitle, Icon, Prose } from "./ui";

const GENRE_LABELS = { memo: "Memo", email: "Email", report: "Report", note: "Note" } as const;

/**
 * A scenario's in-tray as a packet's QR code opens it: the documents with
 * the office's own numbers, the options, and the planning tools set to the
 * program as the office's cards have left it. Decisions stay on paper.
 */
export function PaperScenarioView({ kit, file, ledger, onNavigate, scenarioId }: PaperPageProps & { scenarioId: string }) {
  const ps = paperScenarioOf(kit, scenarioId);
  const scenario = SCENARIOS.find((s) => s.id === scenarioId);
  const program = useMemo(() => (ps ? paperProgramFor(kit, file.entries, scenarioId) : null), [kit, file.entries, ps, scenarioId]);
  const fill = useMemo(() => (ps ? paperScenarioText(kit, file.entries, scenarioId) : (t: string) => t), [kit, file.entries, ps, scenarioId]);

  if (!ps || !scenario || !program) {
    return (
      <div>
        <BackToLedger kit={kit} onNavigate={onNavigate} />
        <section className="card">
          <h2>That scenario isn't in this packet</h2>
          <p>{kit.edition.title} doesn't include “{scenarioId}”. Check the address, or go back to your ledger.</p>
        </section>
      </div>
    );
  }

  const decided = ledger.results.find((r) => r.card.kind === "reply" && r.card.scenarioId === scenarioId);
  const term = termOf(ps.term);

  return (
    <div className="scenario paper-scenario">
      <BackToLedger kit={kit} onNavigate={onNavigate} />
      <p className="scenario-kicker">
        {scenario.urgent && <span className="badge urgent">urgent</span>}
        {termLabel(ps.term)} · In-tray · {ps.code}
      </p>
      <h2 className="scenario-title">{scenario.title}</h2>

      <p className="banner note">
        <Icon name="pen" size={18} />
        <span>
          Decide and write on paper. When your professor hands back the reply card, scan its QR code to add it to your
          ledger.
          {decided && (
            <>
              {" "}
              Your office's card:{" "}
              <PaperLink route={{ view: "card", edition: kit.edition.id, code: decided.card.code }} onNavigate={onNavigate}>
                {displayCardCode(decided.card.code)}
              </PaperLink>
              .
            </>
          )}
        </span>
      </p>

      {scenario.documents.map((d, i) => (
        <article key={i} className={`document ${d.genre}`}>
          <span className="doc-genre" aria-hidden="true">
            {GENRE_LABELS[d.genre]}
          </span>
          <header>
            <div>
              <span className="muted small">From</span> {stakeholderByline(program, d.from)}
            </div>
            <div>
              <span className="muted small">Re</span> {fill(d.subject)}
            </div>
          </header>
          <Prose text={fill(d.body)} />
        </article>
      ))}

      <section className="card">
        <CardTitle icon="pen" level={3}>
          Your options
        </CardTitle>
        <ul className="options">
          {scenario.options.map((o, i) => {
            const req = paperRequirement(o);
            const has = req ? ledger.trust[req.stakeholder] : undefined;
            return (
              <li key={o.id}>
                <div className="option static">
                  <span className="option-key" aria-hidden="true">
                    {OPTION_LETTERS.charAt(i)}
                  </span>
                  <strong>
                    <span className="visually-hidden">{OPTION_LETTERS.charAt(i)}: </span>
                    {o.label}
                  </strong>
                  <span>{fill(o.description)}</span>
                  <span className="costs small">
                    <span className="cost-chip">
                      <Icon name="clock" size={12} /> {o.cost.adminHours} admin hr
                    </span>
                    {o.cost.politicalCapital > 0 && (
                      <span className="cost-chip capital">
                        <Icon name="capital" size={12} /> {o.cost.politicalCapital} political capital
                      </span>
                    )}
                    {o.memo && (
                      <span className="cost-chip memo">
                        <Icon name="pen" size={12} /> memo {o.memo.required ? "required" : "optional"}, to{" "}
                        {stakeholderName(program, o.memo.audience)}
                      </span>
                    )}
                  </span>
                  {req && (
                    <span className="small">
                      Needs {stakeholderName(program, req.stakeholder)}'s trust at {req.level} or higher
                      {has !== undefined && `; your ledger shows ${has}`}.
                    </span>
                  )}
                  {o.persuasion && ps.evidence && <span className="small">Evidence this reader needs: {ps.evidence}.</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {scenario.suggestedTools.includes("cap_calculator") && (
        <details className="tool-drawer">
          <summary>
            Open the class cap calculator
            <span className="muted small"> — check your worksheet's numbers</span>
          </summary>
          <CapCalculator program={program} planning />
        </details>
      )}
      {scenario.suggestedTools.includes("staffing_planner") && (
        <details className="tool-drawer">
          <summary>
            Open the staffing planner
            <span className="muted small"> — your office's {term} staffing, as your cards have left it</span>
          </summary>
          <StaffingPlanner program={program} initialTerm={term} planning />
        </details>
      )}
    </div>
  );
}
