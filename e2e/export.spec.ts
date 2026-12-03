import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { loginAs, recordTransaction } from "./helpers.js";
import { resetE2eDatabase } from "./db.js";

// F-13 §7 T-EXP-E2E-01 (docs/sprints/sprint-3/F-13-export.md, AC-EXP-05):
// After the demo journey, alice downloads the CSV from History and receives header + 4 line rows.
test.describe("F-13 data export (CSV and JSON)", () => {
  test.beforeAll(resetE2eDatabase);

  test("T-EXP-E2E-01: alice downloads the CSV after the demo journey and gets 5 lines (header + 4 rows)", async ({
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
      total: "1,500",
      lines: [["Credit Card", "1,500"]],
    });

    await page.goto("/transactions");
    await expect(page.getByRole("table")).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Export CSV" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("ymom-transactions-all.csv");
    const filePath = await download.path();
    const raw = fs.readFileSync(filePath!, "utf8");
    expect(raw.startsWith("\uFEFF")).toBe(true);
    const lines = raw
      .slice(1)
      .split("\r\n")
      .filter((line) => line.length > 0);
    expect(lines).toHaveLength(5);
  });
});
