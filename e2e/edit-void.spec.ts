import { expect, test } from "@playwright/test";
import { dashboardRow, loginAs, recordTransaction } from "./helpers.js";
import { resetE2eDatabase } from "./db.js";

// F-12 §7 T-VOID-E2E-01 (docs/sprints/sprint-3/F-12-edit-void.md, AC-VOID-06): alice edits the note and amount of the
// card purchase and voids a lunch payment after confirming; the dashboard reflects both.
test.describe("F-12 edit and void transactions", () => {
  test.beforeAll(resetE2eDatabase);

  test("T-VOID-E2E-01: alice edits the card purchase and voids the lunch; the dashboard matches", async ({
    page,
  }) => {
    await loginAs(page, "alice");
    await recordTransaction(page, "RECEIVE", {
      source: "Bank",
      date: "2026-11-02",
      total: "30,000",
      lines: [["Salary", "30,000"]],
    });
    await recordTransaction(page, "PAYMENT", {
      source: "Credit Card",
      date: "2026-11-03",
      total: "1,500",
      note: "Dinner and groceries",
      lines: [
        ["Dining", "900"],
        ["Groceries", "600"],
      ],
    });
    await recordTransaction(page, "PAYMENT", {
      source: "Bank",
      date: "2026-11-04",
      total: "200",
      note: "Lunch",
      lines: [["Dining", "200"]],
    });

    // 1. Edit the card purchase: new note, Dining 900 → 1,000 (total 1,600).
    await page.goto("/transactions");
    await page
      .getByRole("row", { name: /2026-11-03/ })
      .getByRole("link", { name: "Details" })
      .click();
    await page.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Edit transaction #\d+/ })).toBeVisible();
    await page.getByLabel("Note (optional)").fill("Dinner (corrected)");
    await page.getByLabel("Total (THB)").fill("1,600");
    await page.getByLabel("Amount for line 1").fill("1,000");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(/\/transactions\/\d+$/);
    await expect(page.getByText("Dinner (corrected)")).toBeVisible();

    // 2. Void the lunch after confirming.
    await page.goto("/transactions");
    await page
      .getByRole("row", { name: /2026-11-04/ })
      .getByRole("link", { name: "Details" })
      .click();
    await page.getByRole("button", { name: "Void" }).click();
    await expect(page.getByText("This removes it from all balances. This cannot be undone.")).toBeVisible();
    await page.getByRole("button", { name: "Confirm void" }).click();
    await expect(page.getByText(/Voided on/)).toBeVisible();

    // 3. Dashboard reflects both: lunch gone from Bank and Dining, card purchase at its new values.
    await page.goto("/dashboard");
    await expect(dashboardRow(page, "Bank")).toContainText("30,000.00");
    await expect(dashboardRow(page, "Credit Card")).toContainText("1,600.00");
    await expect(page.getByRole("row", { name: /^Dining\b/ })).toContainText("1,000.00");
    await expect(page.getByRole("row", { name: /^Groceries\b/ })).toContainText("600.00");
    await expect(dashboardRow(page, "Total expense")).toContainText("1,600.00");

    // 4. History hides the voided lunch unless "Show voided" is ticked.
    await page.goto("/transactions");
    await expect(page.getByRole("row", { name: /2026-11-04/ })).toHaveCount(0);
    // click(), not check(): the box follows the URL, so it is ticked only after the re-render (as in T-FAV-E2E).
    await page.getByLabel("Show voided").click();
    await expect(page.getByLabel("Show voided")).toBeChecked();
    await expect(page).toHaveURL(/includeVoided=true/);
    await expect(page.getByRole("row", { name: /2026-11-04/ })).toContainText("Voided");
  });
});
