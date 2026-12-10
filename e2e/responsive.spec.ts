import { expect, test, type Page } from "@playwright/test";
import { loginAs, recordTransaction } from "./helpers.js";
import { resetE2eDatabase } from "./db.js";

// NFR-COMP-02 T-E2E-RESPONSIVE-01 (S3-06 #88): every page works at 360 px and 1920 px wide without the page
// scrolling sideways. Wide tables may scroll inside their own box (`.table-responsive`); the page itself may not.
const WIDTHS = [360, 1920];

async function assertNoSidewaysScroll(page: Page, path: string, width: number) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect
    .soft(scrollWidth, `${path} at ${width}px: page is ${scrollWidth}px wide`)
    .toBeLessThanOrEqual(innerWidth);
}

test.describe("NFR-COMP-02 responsive pages", () => {
  test.beforeAll(resetE2eDatabase);

  test("T-E2E-RESPONSIVE-01: user and admin pages have no sideways scroll at 360 px and 1920 px", async ({
    page,
  }) => {
    await loginAs(page, "alice");
    // One long split transaction so History, detail and edit pages show real rows.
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
      note: "A long note that should wrap instead of widening the page on a small phone screen",
      lines: [
        ["Dining", "900"],
        ["Groceries", "600"],
      ],
    });
    const txPath = new URL(page.url()).pathname; // /transactions/:id of the card purchase
    const bankId = await page.evaluate(async () => {
      const res = await fetch("/api/accounts");
      const body = (await res.json()) as { accounts: { id: number; name: string }[] };
      return body.accounts.find((a) => a.name === "Bank")!.id;
    });

    const userPages = [
      "/dashboard",
      "/accounts",
      "/accounts/new",
      `/accounts/${bankId}/opening-balance`,
      "/transactions",
      "/transactions/new?kind=PAYMENT",
      txPath,
      `${txPath}/edit`,
      "/transfers/new",
      "/loans",
      "/reports",
      "/profile",
    ];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of userPages) await assertNoSidewaysScroll(page, path, width);
    }

    await page.getByRole("button", { name: "Log out" }).click();
    await loginAs(page, "admin", "/admin/users");
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/admin/users", "/profile"]) await assertNoSidewaysScroll(page, path, width);
    }
  });
});
