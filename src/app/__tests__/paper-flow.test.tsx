// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../App";

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/");
});

/** Opens the app the way a QR code does: straight to an address. */
function openAt(hash: string) {
  history.replaceState(null, "", `/${hash}`);
  render(<App />);
}

const saved = () => JSON.parse(localStorage.getItem("wpa-desk:paper:year-1") ?? "null");

describe("the paper edition", () => {
  it("opens the ledger from the start screen, and Home goes back", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Year 1 at Midland State: your ledger" }));
    expect(screen.getByRole("heading", { name: "Your office's ledger" })).toBeTruthy();
    expect(window.location.hash).toBe("#/paper/year-1");
    await user.click(screen.getByRole("button", { name: "Home" }));
    expect(screen.getByRole("heading", { name: "Paper edition" })).toBeTruthy();
    expect(window.location.hash).toBe("");
  });

  it("adds a reply card from its QR address, and the ledger shows it", async () => {
    const user = userEvent.setup();
    openAt("#/paper/year-1/c/CM-C");
    expect(screen.getByRole("heading", { name: "The Cap Memo" })).toBeTruthy();
    expect(screen.getByText(/Propose a compromise at 25/)).toBeTruthy();
    expect(screen.getByText("Dean Alvarez: 3 → 4 (Good)")).toBeTruthy();
    expect(screen.getByText(/Announced for Spring, Year 1: Caps of 25/)).toBeTruthy();
    expect(saved()).toBeNull();

    await user.click(screen.getByRole("button", { name: "Add to my ledger" }));
    expect(screen.getByText("On your ledger")).toBeTruthy();
    expect(saved().entries.map((e: { code: string }) => e.code)).toEqual(["CM-C"]);
    // The debrief comes with the card, as it does on paper.
    expect(screen.getByText("Debrief: what experienced WPAs weigh")).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Your ledger" }));
    expect(screen.getByRole("link", { name: "CM-C" })).toBeTruthy();
    const dean = screen.getByRole("row", { name: /Dean Alvarez/ });
    expect(within(dean).getByText("+1")).toBeTruthy();
  });

  it("looks up a typed code, and replaces an earlier card for the same scenario", async () => {
    const user = userEvent.setup();
    openAt("#/paper/year-1/c/CM-A");
    await user.click(screen.getByRole("button", { name: "Add to my ledger" }));
    await user.click(screen.getByRole("link", { name: "Your ledger" }));

    await user.type(screen.getByRole("textbox", { name: "Card code" }), "zz-q");
    await user.click(screen.getByRole("button", { name: "Look up the card" }));
    expect(screen.getByRole("alert").textContent).toMatch(/No card in Year 1 at Midland State has the code “zz-q”/);

    await user.clear(screen.getByRole("textbox", { name: "Card code" }));
    await user.type(screen.getByRole("textbox", { name: "Card code" }), "cm-b (persuaded)");
    await user.click(screen.getByRole("button", { name: "Look up the card" }));
    expect(window.location.hash).toBe("#/paper/year-1/c/CM-B%2B");
    await user.click(screen.getByRole("button", { name: "Replace CM-A with this card" }));
    expect(saved().entries.map((e: { code: string }) => e.code)).toEqual(["CM-B+"]);
  });

  it("shows a scenario's in-tray with the office's own numbers", async () => {
    const user = userEvent.setup();
    openAt("#/paper/year-1/c/CM-C");
    await user.click(screen.getByRole("button", { name: "Add to my ledger" }));
    await user.click(screen.getByRole("link", { name: "Your ledger" }));
    await user.click(screen.getByRole("link", { name: "The Late Hire" }));
    // Caps of 25 leave two sections uncovered after three adjuncts withdraw.
    expect(screen.getByText(/no instructor for 2 sections of/)).toBeTruthy();
    expect(screen.getByText(/Needs Dr. Hale's trust at 3 or higher; your ledger shows 3/)).toBeTruthy();
    expect(screen.getByText("Open the staffing planner")).toBeTruthy();
  });

  it("keeps a sealed card sealed until it's opened, and asks for the card that hands it out", async () => {
    const user = userEvent.setup();
    openAt("#/paper/year-1/c/CM-A.Y2");
    expect(screen.getByRole("heading", { name: "Open at the start of Fall, Year 2" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Open the sealed card" }));
    expect(screen.getByRole("alert").textContent).toMatch(/Add CM-A first/);
  });

  it("explains an address that names no card or edition", () => {
    openAt("#/paper/year-1/c/XX-Z");
    expect(screen.getByRole("heading", { name: "No card has that code" })).toBeTruthy();
    cleanup();
    openAt("#/paper/year-9");
    expect(screen.getByRole("heading", { name: "That paper edition isn't here" })).toBeTruthy();
  });
});
