import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "../src/auth/AuthContext.js";
import { alice, mockApi, renderAt } from "./renderApp.js";

// F-14 §5 & §7 (T-PROF-UI-01) — Profile page, session info and change-password form.
afterEach(() => vi.unstubAllGlobals());

const admin: CurrentUser = { id: 3, username: "admin", role: "ADMIN" };

const ME_ALICE = {
  id: 1,
  username: "alice",
  role: "USER" as const,
  sessionStartedAt: "2026-12-03T07:00:00.000Z",
  sessionExpiresAt: "2026-12-04T07:00:00.000Z",
};

describe("T-PROF-UI-01: ProfilePage and Change Password form", () => {
  it("shows username, role, session start/expiry times and validates password rules before saving", async () => {
    const calls = mockApi({
      "GET /api/auth/me": { body: ME_ALICE },
      "POST /api/auth/change-password": {
        body: { id: 1, username: "alice", role: "USER" },
      },
    });
    const user = userEvent.setup();
    renderAt("/profile", alice);

    expect(await screen.findByRole("heading", { level: 1, name: "Profile" })).toBeInTheDocument();
    expect(await screen.findByText(/Signed in at/i)).toHaveTextContent(/session ends at/i);
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");

    const currentInput = screen.getByLabelText("Current password");
    const newInput = screen.getByLabelText("New password");
    const confirmInput = screen.getByLabelText("Confirm new password");
    const saveButton = screen.getByRole("button", { name: "Save" });

    expect(saveButton).toBeDisabled();

    // Short new password keeps Save disabled.
    await user.type(currentInput, "demo-password-123");
    await user.type(newInput, "short");
    await user.type(confirmInput, "short");
    expect(saveButton).toBeDisabled();

    // Mismatched confirmation shows inline message and keeps Save disabled.
    await user.clear(newInput);
    await user.clear(confirmInput);
    await user.type(newInput, "ValidPass123!");
    await user.type(confirmInput, "DifferentPass!");
    expect(screen.getByText(/do not match/i)).toBeInTheDocument();
    expect(saveButton).toBeDisabled();

    // Matching valid passwords enables Save; submit sends { currentPassword, newPassword }, shows success and clears fields.
    await user.clear(confirmInput);
    await user.type(confirmInput, "ValidPass123!");
    expect(saveButton).toBeEnabled();

    await user.click(saveButton);

    expect(
      await screen.findByText("Password changed. Other devices have been signed out."),
    ).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST" && c.path === "/api/auth/change-password")?.body).toEqual({
      currentPassword: "demo-password-123",
      newPassword: "ValidPass123!",
    });
    expect(currentInput).toHaveValue("");
    expect(newInput).toHaveValue("");
    expect(confirmInput).toHaveValue("");
  });

  it("shows server error alert and clears password fields on 400 INVALID_CURRENT_PASSWORD", async () => {
    mockApi({
      "GET /api/auth/me": { body: ME_ALICE },
      "POST /api/auth/change-password": {
        status: 400,
        body: { error: { code: "INVALID_CURRENT_PASSWORD", message: "Current password is incorrect." } },
      },
    });
    const user = userEvent.setup();
    renderAt("/profile", alice);

    const currentInput = await screen.findByLabelText("Current password");
    const newInput = screen.getByLabelText("New password");
    const confirmInput = screen.getByLabelText("Confirm new password");

    await user.type(currentInput, "wrong-password");
    await user.type(newInput, "ValidPass123!");
    await user.type(confirmInput, "ValidPass123!");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Current password is incorrect.");
    expect(currentInput).toHaveValue("");
    expect(newInput).toHaveValue("");
    expect(confirmInput).toHaveValue("");
  });

  it("allows ADMIN on /profile with link back to /admin/users", async () => {
    mockApi({
      "GET /api/auth/me": {
        body: { ...ME_ALICE, id: 3, username: "admin", role: "ADMIN" },
      },
    });
    renderAt("/profile", admin);
    expect(await screen.findByRole("heading", { level: 1, name: "Profile" })).toBeInTheDocument();
    expect(await screen.findByText("ADMIN")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to users" })).toHaveAttribute("href", "/admin/users");
  });

  it("redirects anonymous visitors on /profile to /login", async () => {
    renderAt("/profile", null);
    expect(await screen.findByRole("heading", { level: 1, name: "Log in" })).toBeInTheDocument();
  });
});
