/**
 * Addresses for the paper edition's pages. QR codes on the printed packets
 * open these, so they must keep working once printed: change them only with
 * a way to read the old form.
 *
 *   #/paper/year-1               the office's digital ledger
 *   #/paper/year-1/s/cap-memo    a scenario's in-tray page
 *   #/paper/year-1/c/CM-B%2B     a reply, sealed, or report card
 *
 * The app is a static site, so the address after # never reaches a server.
 */
export type PaperRoute =
  | { view: "ledger"; edition: string }
  | { view: "scenario"; edition: string; scenario: string }
  | { view: "card"; edition: string; code: string };

export function parsePaperHash(hash: string): PaperRoute | null {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] !== "paper" || !parts[1]) return null;
  const edition = decode(parts[1]);
  if (parts[2] === "s" && parts[3]) return { view: "scenario", edition, scenario: decode(parts[3]) };
  if (parts[2] === "c" && parts[3]) return { view: "card", edition, code: decode(parts[3]) };
  return { view: "ledger", edition };
}

export function paperHash(route: PaperRoute): string {
  const base = `#/paper/${encodeURIComponent(route.edition)}`;
  if (route.view === "scenario") return `${base}/s/${encodeURIComponent(route.scenario)}`;
  if (route.view === "card") return `${base}/c/${encodeURIComponent(route.code)}`;
  return base;
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
