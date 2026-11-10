import { useState } from "react";
import { SCENARIOS } from "../content";
import {
  cardByCode,
  displayCardCode,
  normalizeCardCode,
  paperLevelWord,
  previewPaperCard,
  termLabel,
  type PaperSmallChange,
} from "../training";
import { BackToLedger, PaperLink, cardTitle, type PaperPageProps } from "./PaperDesk";
import { signed, stakeholderName } from "./format";
import { CardTitle, Icon, Prose } from "./ui";
import { RANK_LABELS } from "../model";

/**
 * A reply, sealed, or report card, as its QR code opens it: what happened,
 * the reply as it reads at the office's trust, and what changes on the
 * ledger. Nothing goes on the ledger until the office says so.
 */
export function PaperCardView({ kit, file, ledger, onChange, onNavigate, code }: PaperPageProps & { code: string }) {
  const card = cardByCode(kit, code);
  const onLedger = Boolean(card && file.entries.some((e) => normalizeCardCode(e.code) === card.code));
  const [unsealed, setUnsealed] = useState(onLedger);

  if (!card) {
    return (
      <div>
        <BackToLedger kit={kit} onNavigate={onNavigate} />
        <section className="card">
          <h2>No card has that code</h2>
          <p>
            {kit.edition.title} has no card “{code}”. Check the code printed on the card, or type it on your ledger page.
          </p>
        </section>
      </div>
    );
  }

  const scenario = SCENARIOS.find((s) => s.id === card.scenarioId);
  const option = scenario?.options.find((o) => o.id === card.optionId);
  // Another card for the same scenario already on the ledger: this one would replace it.
  const rival =
    card.kind === "reply"
      ? ledger.results.find((r) => r.card.kind === "reply" && r.card.scenarioId === card.scenarioId && r.card.code !== card.code)
      : undefined;
  const entriesWithout = (c: string) => file.entries.filter((e) => normalizeCardCode(e.code) !== c);
  const base = rival ? entriesWithout(rival.card.code) : file.entries;
  const result = previewPaperCard(kit, onLedger ? file.entries : base, card.code)!;

  const add = () => {
    const entries = [...base, { code: card.code, addedAt: new Date().toISOString() }];
    onChange({ ...file, entries });
  };
  const remove = () => onChange({ ...file, entries: entriesWithout(card.code) });
  const cardRoute = (c: string) => ({ view: "card" as const, edition: kit.edition.id, code: c });

  if (card.kind === "sealed" && !unsealed) {
    return (
      <div className="paper-card">
        <BackToLedger kit={kit} onNavigate={onNavigate} />
        <p className="scenario-kicker">Sealed card · {displayCardCode(card.code)}</p>
        <h2 className="scenario-title">Open at the start of {termLabel(card.term)}</h2>
        <section className="card">
          <p>
            This card is a later consequence of <strong>{cardTitle(kit, card.from!.code)}</strong>. Keep it sealed until
            your professor opens {termLabel(card.term)}.
          </p>
          <button className="primary" onClick={() => setUnsealed(true)}>
            Open the sealed card
          </button>
        </section>
      </div>
    );
  }

  const reader = result.reply ? stakeholderName(kit.start, result.reply.from) : "";

  return (
    <div className="paper-card">
      <BackToLedger kit={kit} onNavigate={onNavigate} />
      <p className="scenario-kicker">
        {card.kind === "sealed" ? "Sealed card" : card.kind === "report" ? "Report card" : "Reply card"} ·{" "}
        {displayCardCode(card.code)} · {termLabel(card.term)}
      </p>
      <h2 className="scenario-title">{scenario?.title ?? cardTitle(kit, card.code)}</h2>
      {option && (
        <p className="lede">
          <strong>
            {card.letter}: {option.label}
          </strong>
          {card.outcome === "persuaded" && " — the memo persuaded its reader"}
          {card.outcome === "unpersuaded" && " — the memo didn't persuade its reader"}
        </p>
      )}

      {result.problems.length > 0 && (
        <section className="banner bad" role="alert">
          <Icon name="alert" size={18} />
          <div>
            <p>
              <strong>Check with your professor.</strong> {result.problems.join(" ")}
            </p>
          </div>
        </section>
      )}

      {result.narrative && (
        <section className="card">
          <CardTitle icon="bulletin" level={3}>
            {card.kind === "sealed" ? "What came back" : "What happens"}
          </CardTitle>
          <Prose text={result.narrative} />
        </section>
      )}

      {result.reply && (
        <section className="card">
          <CardTitle icon="mail" level={3}>
            Reply from {reader}
          </CardTitle>
          <Prose text={result.reply.body} />
          <p className="small muted">
            {result.reply.tone === "warm"
              ? `The warm reply: ${reader}'s trust was ${result.reply.level} (${paperLevelWord(result.reply.level)}) going in.`
              : result.reply.tone === "cool"
                ? `The cool reply: ${reader}'s trust was ${result.reply.level} (${paperLevelWord(result.reply.level)}) going in.`
                : `${reader}'s trust was ${result.reply.level} (${paperLevelWord(result.reply.level)}) going in.`}
          </p>
        </section>
      )}

      <section className="card">
        <CardTitle icon="sliders" level={3}>
          {onLedger ? "What changed on your ledger" : "What changes on your ledger"}
        </CardTitle>
        <ul className="paper-changes">
          {result.hours > 0 && <li>Admin hours: {result.hours} crossed off for {termLabel(card.term)}</li>}
          {result.capital.after !== result.capital.before && (
            <li>
              Political capital: {result.capital.before} → {result.capital.after} ({signed(result.capital.after - result.capital.before)})
            </li>
          )}
          {result.trust.map((t) => (
            <li key={t.stakeholder}>
              {stakeholderName(kit.start, t.stakeholder)}: {t.before} → {t.after} ({paperLevelWord(t.after)})
            </li>
          ))}
          {result.program.map((p, i) => (
            <li key={`p${i}`}>{p}</li>
          ))}
          {result.announced.map((a, i) => (
            <li key={`a${i}`}>
              Announced for {termLabel(a.term)}: {a.note}
            </li>
          ))}
          {result.hours === 0 &&
            result.capital.after === result.capital.before &&
            !result.trust.length &&
            !result.program.length &&
            !result.announced.length && <li>No change on the ledger.</li>}
        </ul>
        {result.small.length > 0 && (
          <p className="small muted">Too small for the ledger: {result.small.map((s) => smallText(kit.start, s)).join("; ")}.</p>
        )}
        {result.sealed.length > 0 && (
          <p>
            <strong>Sealed cards this hands out:</strong>{" "}
            {result.sealed.map((c, i) => (
              <span key={c}>
                {i > 0 && ", "}
                <PaperLink route={cardRoute(c)} onNavigate={onNavigate}>
                  {displayCardCode(c)}
                </PaperLink>
              </span>
            ))}
            . Your professor gives them to you; open each one only when its term begins.
          </p>
        )}

        <div className="row-start">
          {onLedger ? (
            <>
              <p className="good small" role="status">
                <Icon name="check" size={14} /> On your ledger
              </p>
              <button className="link" onClick={remove}>
                Take it off the ledger
              </button>
            </>
          ) : (
            <button className="primary" onClick={add}>
              {rival ? `Replace ${displayCardCode(rival.card.code)} with this card` : "Add to my ledger"}
            </button>
          )}
        </div>
        {rival && !onLedger && (
          <p className="small muted">
            Your ledger has {displayCardCode(rival.card.code)} for this scenario. An office decides each scenario once.
          </p>
        )}
      </section>

      {onLedger && scenario && card.kind === "reply" && (
        <details className="card debrief">
          <summary>Debrief: what experienced WPAs weigh</summary>
          <ul>
            {scenario.debrief.weighs.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
          <h4>How others saw it</h4>
          {scenario.debrief.perspectives.map((p) => (
            <p key={p.stakeholder}>
              <strong>{stakeholderName(kit.start, p.stakeholder)}:</strong> “{p.view}”
            </p>
          ))}
          <h4>Readings</h4>
          <ul>
            {scenario.debrief.readings.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function smallText(program: PaperPageProps["kit"]["start"], s: PaperSmallChange): string {
  if (s.kind === "trust") return `${stakeholderName(program, s.stakeholder)} a little ${s.up ? "warmer" : "cooler"}`;
  return `${RANK_LABELS[s.rank]} morale ${s.up ? "up" : "down"}`;
}
