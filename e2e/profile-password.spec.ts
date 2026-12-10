import { expect, test } from "@playwright/test";
import { DEMO_PASSWORD, loginAs } from "./helpers.js";
import { resetE2eDatabase } from "./db.js";

// F-14 §7 T-PROF-E2E-01 (docs/sprints/sprint-3/F-14-password-change.md, AC-PROF-06):
// Resets the DB before and after so shared demo passwords are never left modified.
test.describe("F-14 self-service password change", () => {
  test.beforeAll(resetE2eDatabase);
  test.afterAll(resetE2eDatabase);

  test("T-PROF-E2E-01: alice changes password on /profile, logs out, and logs in with the new password", async ({
    page,
  }) => {
    await loginAs(page, "alice");

    await page.getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await expect(page.getByText(/Signed in at/i)).toBeVisible();

    const newPassword = "NewDemoPass2026!";
    await page.getByLabel("Current password").fill(DEMO_PASSWORD);
    await page.getByLabel("New password", { exact: true }).fill(newPassword);
    await page.getByLabel("Confirm new password").fill(newPassword);
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Password changed. Other devices have been signed out.")).toBeVisible();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel("Username").fill("alice");
    await page.getByLabel("Password").fill(newPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
