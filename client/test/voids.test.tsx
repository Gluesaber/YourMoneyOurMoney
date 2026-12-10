import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach } from "vitest";
import { AppRoutes } from "../src/App.js";
import { AuthContext, type AuthState } from "../src/auth/AuthContext.js";
import { SEEDED_ACCOUNTS, alice, mockApi, renderAt } from "./renderApp.js";

// F-12 §5 Edit and void — docs/sprints/sprint-3/F-12-edit-void.md, T-VOID-UI-01 (AC-VOID-06).
afterEach(() => vi.unstubAllGlobals());

const CARD_TX = {
  id: 12,
  kind: "PAYMENT",
  date: "2026-11-03",
  totalAmount: 150_000,
  note: "dinner and food",
  isFavorite: false,
  voidedAt: null,
  updatedAt: "2026-11-03T10:00:00.000Z",
  source: { id: 2, name: "Credit Card" },
  lines: [
    { accountId: 5, name: "Dining", amount: 90_000 },
    { accountId: 6, name: "Groceries", amount: 60_000 },
  ],
};

const VOIDED_TX = { ...CARD_TX, voidedAt: "2026-12-02T10:15:00.000Z" };

const selectedText = (label: string) => {
  const select = screen.getByLabelText(label) as HTMLSelectElement;
  return select.options[select.selectedIndex]?.textContent;
};

describe("T-VOID-UI-01: edit mode of the transaction form", () => {
  it("is pre-filled with heading 'Edit transaction #12', keeps the kind, and saves with PUT", async () => {
    let current: object = CARD_TX;
    const calls = mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions/12": () => ({ body: { transaction: current } }),
      "PUT /api/transactions/12": (body) => {
        current = { ...CARD_TX, note: "dinner only", totalAmount: 160_000 };
        return { body: { transaction: current, received: body } };
      },
    });
    const user = userEvent.setup();
    renderAt("/transactions/12/edit");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Edit transaction #12" }),
    ).toBeInTheDocument();
    // Kind stays a payment: the payment labels are used and there is no way to switch.
    expect(selectedText("Paid from")).toBe("Credit Card");
    expect(screen.queryByLabelText("Received into")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Date")).toHaveValue("2026-11-03");
    expect(screen.getByLabelText("Total (THB)")).toHaveValue("1,500.00");
    expect(screen.getByLabelText("Note (optional)")).toHaveValue("dinner and food");
    expect(selectedText("Account for line 1")).toBe("Dining");
    expect(screen.getByLabelText("Amount for line 1")).toHaveValue("900.00");
    expect(selectedText("Account for line 2")).toBe("Groceries");

    await user.clear(screen.getByLabelText("Note (optional)"));
    await user.type(screen.getByLabelText("Note (optional)"), "dinner only");
    await user.clear(screen.getByLabelText("Total (THB)"));
    await user.type(screen.getByLabelText("Total (THB)"), "1,600");
    await user.clear(screen.getByLabelText("Amount for line 1"));
    await user.type(screen.getByLabelText("Amount for line 1"), "1,000");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const put = calls.find((c) => c.method === "PUT");
    expect(put).toEqual({
      method: "PUT",
      path: "/api/transactions/12",
      body: {
        kind: "PAYMENT",
        sourceAccountId: 2,
        date: "2026-11-03",
        totalAmount: 160_000,
        note: "dinner only",
        lines: [
          { accountId: 5, amount: 100_000 },
          { accountId: 6, amount: 60_000 },
        ],
      },
    });
    expect(calls.some((c) => c.method === "POST")).toBe(false);
    // Back on the detail page.
    expect(await screen.findByText("dinner only")).toBeInTheDocument();
  });

  it("shows a server INSUFFICIENT_FUNDS error and keeps the edited values", async () => {
    mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions/12": { body: { transaction: CARD_TX } },
      "PUT /api/transactions/12": {
        status: 400,
        body: { error: { code: "INSUFFICIENT_FUNDS", message: "This would overdraw Bank." } },
      },
    });
    const user = userEvent.setup();
    renderAt("/transactions/12/edit");

    await user.clear(await screen.findByLabelText("Note (optional)"));
    await user.type(screen.getByLabelText("Note (optional)"), "kept");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This would overdraw Bank.");
    expect(screen.getByRole("heading", { level: 1, name: "Edit transaction #12" })).toBeInTheDocument();
    expect(screen.getByLabelText("Note (optional)")).toHaveValue("kept");
  });
});

describe("T-VOID-UI-01: void from the detail page", () => {
  it("asks for confirmation, sends nothing until confirmed, then shows the Voided badge without Edit or Void", async () => {
    const calls = mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions/12": { body: { transaction: CARD_TX } },
      "DELETE /api/transactions/12": { body: { transaction: VOIDED_TX } },
    });
    const user = userEvent.setup();
    renderAt("/transactions/12");

    expect(await screen.findByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/transactions/12/edit",
    );
    await user.click(screen.getByRole("button", { name: "Void" }));
    expect(screen.getByText("This removes it from all balances. This cannot be undone.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);

    // Cancel closes the confirmation without sending anything.
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/This cannot be undone/)).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);

    await user.click(screen.getByRole("button", { name: "Void" }));
    await user.click(screen.getByRole("button", { name: "Confirm void" }));
    expect(calls.filter((c) => c.method === "DELETE")).toHaveLength(1);

    expect(await screen.findByText(/Voided on/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Void" })).not.toBeInTheDocument();
  });

  it("shows a server INSUFFICIENT_FUNDS error in the alert and keeps the transaction active", async () => {
    mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions/12": { body: { transaction: CARD_TX } },
      "DELETE /api/transactions/12": {
        status: 400,
        body: { error: { code: "INSUFFICIENT_FUNDS", message: "This would overdraw Bank." } },
      },
    });
    const user = userEvent.setup();
    renderAt("/transactions/12");

    await user.click(await screen.findByRole("button", { name: "Void" }));
    await user.click(screen.getByRole("button", { name: "Confirm void" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This would overdraw Bank.");
    expect(screen.queryByText(/Voided on/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
  });

  it("a voided transaction opens with the badge and no Edit, Void or favorite star", async () => {
    mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions/12": { body: { transaction: VOIDED_TX } },
    });
    renderAt("/transactions/12");

    expect(await screen.findByText(/Voided on/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Void" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /favorite/i })).not.toBeInTheDocument();
    // Duplicate stays available (F-12 R3).
    expect(screen.getByRole("button", { name: "Duplicate" })).toBeInTheDocument();
  });
});

describe("T-VOID-UI-01: history 'Show voided' toggle", () => {
  it("requests includeVoided=true and marks voided rows", async () => {
    const calls = mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions": { body: { transactions: [], truncated: false } },
      "GET /api/transactions?includeVoided=true": { body: { transactions: [VOIDED_TX], truncated: false } },
    });
    const user = userEvent.setup();
    renderAt("/transactions");

    await user.click(await screen.findByLabelText("Show voided"));
    expect(calls.some((c) => c.path === "/api/transactions?includeVoided=true")).toBe(true);
    const row = (await screen.findByText("Voided")).closest("tr")!;
    expect(within(row).getByText("2026-11-03")).toBeInTheDocument();
  });
});

// PR #98 review (Jirawat): moving from one transaction to another keeps the detail page mounted, so its Void state
// must not carry over to the next transaction.
describe("T-VOID-UI-01 (#98 review): Void state does not carry over to another transaction", () => {
  const OTHER_TX = { ...CARD_TX, id: 13, note: "other transaction" };

  // Renders the app at /transactions/12 with a button that moves to /transactions/13 without unmounting the page.
  function renderWithMove() {
    function MoveTo13() {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate("/transactions/13")}>
          Go to 13
        </button>
      );
    }
    const auth: AuthState = { user: alice, loading: false, login: vi.fn(), logout: vi.fn() };
    render(
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={["/transactions/12"]}>
          <MoveTo13 />
          <AppRoutes />
        </MemoryRouter>
      </AuthContext.Provider>,
    );
  }

  it("an open confirmation on #12 is gone on #13", async () => {
    const calls = mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions/12": { body: { transaction: CARD_TX } },
      "GET /api/transactions/13": { body: { transaction: OTHER_TX } },
    });
    const user = userEvent.setup();
    renderWithMove();

    await user.click(await screen.findByRole("button", { name: "Void" }));
    expect(screen.getByRole("button", { name: "Confirm void" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Go to 13" }));
    expect(await screen.findByText("other transaction")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm void" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Void" })).toBeEnabled();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  });

  it("a void error on #12 is not shown on #13", async () => {
    mockApi({
      "GET /api/accounts": { body: { accounts: SEEDED_ACCOUNTS } },
      "GET /api/transactions/12": { body: { transaction: CARD_TX } },
      "GET /api/transactions/13": { body: { transaction: OTHER_TX } },
      "DELETE /api/transactions/12": {
        status: 400,
        body: { error: { code: "INSUFFICIENT_FUNDS", message: "This would overdraw Bank." } },
      },
    });
    const user = userEvent.setup();
    renderWithMove();

    await user.click(await screen.findByRole("button", { name: "Void" }));
    await user.click(screen.getByRole("button", { name: "Confirm void" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This would overdraw Bank.");

    await user.click(screen.getByRole("button", { name: "Go to 13" }));
    expect(await screen.findByText("other transaction")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm void" })).not.toBeInTheDocument();
  });
});

// PR #98 review (Jirawat): an archived account kept by an edit is labelled like in the History filter.
describe("T-VOID-UI-01 (#98 review): archived account kept by an edit", () => {
  it("is offered with an '(Archived)' label, while other archived accounts are not offered", async () => {
    const accounts = SEEDED_ACCOUNTS.map((a) =>
      a.name === "Groceries" || a.name === "Telecom" ? { ...a, archived: true } : { ...a, archived: false },
    );
    mockApi({
      "GET /api/accounts": { body: { accounts } },
      "GET /api/transactions/12": { body: { transaction: CARD_TX } },
    });
    renderAt("/transactions/12/edit");

    const line2 = await screen.findByLabelText("Account for line 2");
    expect(selectedText("Account for line 2")).toBe("Groceries (Archived)");
    const names = within(line2)
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(names).not.toContain("Telecom");
    expect(names).not.toContain("Telecom (Archived)");
    expect(names).toContain("Dining");
  });
});
