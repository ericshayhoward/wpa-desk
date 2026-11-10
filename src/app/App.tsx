import { useEffect, useState } from "react";
import { MIDLAND_STATE } from "../model";
import { SCENARIOS, STANDARD_ARC } from "../content";
import { startSession, type TrainingSession } from "../training";
import { Brand, Colophon, HomeButton, ThemeToggle } from "./Frame";
import { Game } from "./Game";
import { PaperDesk } from "./PaperDesk";
import { paperHash, parsePaperHash, type PaperRoute } from "./paperRoute";
import { Planner } from "./Planner";
import { ReviewMode } from "./ReviewMode";
import { StartScreen } from "./StartScreen";
import { backupMark, writeBackup } from "./storage";

/**
 * Top-level screens. The game, the planning tools, and instructor review are
 * separate: leaving one for another never changes the others' state.
 */
type Screen =
  | { kind: "home" }
  | { kind: "game"; session: TrainingSession; note: string | null }
  | { kind: "plan" }
  | { kind: "review" }
  | { kind: "paper"; route: PaperRoute };

/** Only the paper edition has addresses of its own (QR codes open them); every other screen starts from Home. */
function screenFromHash(): Screen {
  const route = typeof window === "undefined" ? null : parsePaperHash(window.location.hash);
  return route ? { kind: "paper", route } : { kind: "home" };
}

export function App() {
  const [screen, setScreen] = useState<Screen>(screenFromHash);
  const home = () => {
    if (window.location.hash) history.pushState(null, "", window.location.pathname + window.location.search);
    setScreen({ kind: "home" });
  };
  const openPaper = (route: PaperRoute) => {
    const hash = paperHash(route);
    if (window.location.hash !== hash) history.pushState(null, "", hash);
    setScreen({ kind: "paper", route });
  };

  // Back and Forward move between paper pages, and out to Home.
  useEffect(() => {
    const onNavigate = () => {
      const next = screenFromHash();
      setScreen((s) => (next.kind === "paper" || s.kind === "paper" ? next : s));
    };
    window.addEventListener("popstate", onNavigate);
    window.addEventListener("hashchange", onNavigate);
    return () => {
      window.removeEventListener("popstate", onNavigate);
      window.removeEventListener("hashchange", onNavigate);
    };
  }, []);

  const paperPage = screen.kind === "paper" ? paperHash(screen.route) : "";
  useEffect(() => {
    document.scrollingElement?.scrollTo?.({ top: 0 });
  }, [screen.kind, paperPage]);

  if (screen.kind === "paper") {
    return <PaperDesk route={screen.route} onNavigate={openPaper} onHome={home} />;
  }

  if (screen.kind === "game") {
    return <Game initial={screen.session} initialNote={screen.note} onHome={home} />;
  }

  if (screen.kind === "plan") {
    return <Planner onHome={home} />;
  }

  if (screen.kind === "review") {
    return (
      <div className="app">
        <header className="masthead no-print">
          <div className="masthead-inner">
            <div className="masthead-row">
              <Brand sub="Instructor review" />
              <div className="masthead-actions">
                <HomeButton onHome={home} />
                <ThemeToggle />
              </div>
            </div>
          </div>
        </header>
        <main className="page view">
          <ReviewMode />
        </main>
        <Colophon />
      </div>
    );
  }

  return (
    <div className="app">
      <StartScreen
        onResume={(session) => setScreen({ kind: "game", session, note: null })}
        onNewGame={() => {
          // A new game has no copy outside the browser yet.
          writeBackup(null);
          setScreen({ kind: "game", session: startSession(MIDLAND_STATE, SCENARIOS, STANDARD_ARC), note: null });
        }}
        onOpenFile={(session, note) => {
          // A session from a file already has a copy outside the browser.
          writeBackup(backupMark(session, new Date()));
          setScreen({ kind: "game", session, note });
        }}
        onPlan={() => setScreen({ kind: "plan" })}
        onReview={() => setScreen({ kind: "review" })}
        onPaper={(edition) => openPaper({ view: "ledger", edition })}
      />
      <Colophon />
    </div>
  );
}
