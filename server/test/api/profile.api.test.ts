import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_MS } from "../../src/session.js";
import { DEMO_PASSWORD } from "../../prisma/seedData.js";
import { resetDb } from "../helpers/db.js";

// F-14 Self-service password change — docs/sprints/sprint-3/F-14-password-change.md §6, §7.
const prisma = getPrisma();

beforeEach(async () => {
  await resetDb();
});

function sidCookieValue(res: request.Response): string | undefined {
  const raw = res.headers["set-cookie"] as unknown;
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  const header = list.find(
    (c): c is string => typeof c === "string" && c.startsWith(`${SESSION_COOKIE_NAME}=`),
  );
  return header?.slice(`${SESSION_COOKIE_NAME}=`.length).split(";")[0];
}

async function sessionCountForUser(userId: number): Promise<number> {
  const rows = await prisma.session.findMany();
  return rows.filter((r) => (r.sess as { userId?: number }).userId === userId).length;
}

describe("POST /api/auth/change-password & session info (F-14)", () => {
  it("T-PROF-API-01: rotates current session cookie, keeps user signed in, accepts new password and rejects old password", async () => {
    const app = createApp();
    const alice = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
    const agentA = request.agent(app);

    const loginRes = await agentA
      .post("/api/auth/login")
      .send({ username: "alice", password: DEMO_PASSWORD })
      .expect(200);
    const oldCookie = sidCookieValue(loginRes);
    expect(oldCookie).toBeDefined();

    const newPassword = "NewPassword123!";
    const changeRes = await agentA
      .post("/api/auth/change-password")
      .send({ currentPassword: DEMO_PASSWORD, newPassword });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body).toEqual({
      id: alice.id,
      username: "alice",
      role: "USER",
    });

    const newCookie = sidCookieValue(changeRes);
    expect(newCookie).toBeDefined();
    expect(newCookie).not.toBe(oldCookie);

    await agentA.get("/api/auth/me").expect(200);

    // New password logs in; old password is rejected.
    await request(app).post("/api/auth/login").send({ username: "alice", password: newPassword }).expect(200);
    const oldLogin = await request(app)
      .post("/api/auth/login")
      .send({ username: "alice", password: DEMO_PASSWORD });
    expect(oldLogin.status).toBe(401);
    expect(oldLogin.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("T-PROF-API-02: revokes all other sessions of the user while leaving bob's sessions untouched", async () => {
    const app = createApp();
    const alice = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
    const bob = await prisma.user.findUniqueOrThrow({ where: { username: "bob" } });

    const agentA = request.agent(app);
    const agentB = request.agent(app);
    const agentC = request.agent(app);

    await agentA.post("/api/auth/login").send({ username: "alice", password: DEMO_PASSWORD }).expect(200);
    await agentB.post("/api/auth/login").send({ username: "alice", password: DEMO_PASSWORD }).expect(200);
    await agentC.post("/api/auth/login").send({ username: "bob", password: DEMO_PASSWORD }).expect(200);

    expect(await sessionCountForUser(alice.id)).toBe(2);
    expect(await sessionCountForUser(bob.id)).toBe(1);

    await agentA
      .post("/api/auth/change-password")
      .send({ currentPassword: DEMO_PASSWORD, newPassword: "AliceNewPass2026!" })
      .expect(200);

    const bMe = await agentB.get("/api/auth/me");
    expect(bMe.status).toBe(401);
    expect(bMe.body.error.code).toBe("UNAUTHENTICATED");

    const cMe = await agentC.get("/api/auth/me");
    expect(cMe.status).toBe(200);
    expect(cMe.body.username).toBe("bob");

    expect(await sessionCountForUser(alice.id)).toBe(1);
    expect(await sessionCountForUser(bob.id)).toBe(1);
  });

  it.each([
    [
      "wrong current password",
      { currentPassword: "wrong-password", newPassword: "ValidNewPassword1" },
      "INVALID_CURRENT_PASSWORD",
    ],
    [
      "new password under 8 chars",
      { currentPassword: DEMO_PASSWORD, newPassword: "short" },
      "VALIDATION_ERROR",
    ],
    [
      "new password over 128 chars",
      { currentPassword: DEMO_PASSWORD, newPassword: "a".repeat(129) },
      "VALIDATION_ERROR",
    ],
    [
      "new password of spaces only",
      { currentPassword: DEMO_PASSWORD, newPassword: "        " },
      "VALIDATION_ERROR",
    ],
    ["missing newPassword", { currentPassword: DEMO_PASSWORD }, "VALIDATION_ERROR"],
    ["missing currentPassword", { newPassword: "ValidNewPassword1" }, "VALIDATION_ERROR"],
    [
      "new password equal to current",
      { currentPassword: DEMO_PASSWORD, newPassword: DEMO_PASSWORD },
      "VALIDATION_ERROR",
    ],
  ])(
    "T-PROF-API-03: rejects %s with 400 %s and leaves passwordHash and sessions unchanged",
    async (_label, body, expectedCode) => {
      const app = createApp();
      const aliceBefore = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
      const agentA = request.agent(app);
      const agentB = request.agent(app);

      await agentA.post("/api/auth/login").send({ username: "alice", password: DEMO_PASSWORD }).expect(200);
      await agentB.post("/api/auth/login").send({ username: "alice", password: DEMO_PASSWORD }).expect(200);
      expect(await prisma.session.count()).toBe(2);

      const res = await agentA.post("/api/auth/change-password").send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(expectedCode);

      const aliceAfter = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
      expect(aliceAfter.passwordHash).toBe(aliceBefore.passwordHash);
      expect(await prisma.session.count()).toBe(2);
    },
  );

  it("T-PROF-API-04: rejects anonymous with 401, lets ADMIN change own password, and ignores extra target username", async () => {
    const app = createApp();
    const bobBefore = await prisma.user.findUniqueOrThrow({ where: { username: "bob" } });

    const anonRes = await request(app)
      .post("/api/auth/change-password")
      .send({ currentPassword: DEMO_PASSWORD, newPassword: "NewPassword123!" });
    expect(anonRes.status).toBe(401);
    expect(anonRes.body.error.code).toBe("UNAUTHENTICATED");

    // ADMIN can change their own password.
    const adminAgent = request.agent(app);
    await adminAgent.post("/api/auth/login").send({ username: "admin", password: DEMO_PASSWORD }).expect(200);
    const adminNewPassword = "AdminNewPass2026!";
    const adminChange = await adminAgent
      .post("/api/auth/change-password")
      .send({ currentPassword: DEMO_PASSWORD, newPassword: adminNewPassword });
    expect(adminChange.status).toBe(200);
    expect(adminChange.body.role).toBe("ADMIN");

    await request(app)
      .post("/api/auth/login")
      .send({ username: "admin", password: adminNewPassword })
      .expect(200);
    await request(app)
      .post("/api/auth/login")
      .send({ username: "admin", password: DEMO_PASSWORD })
      .expect(401);

    // Extra `username: "bob"` does not touch bob's passwordHash.
    const aliceAgent = request.agent(app);
    await aliceAgent.post("/api/auth/login").send({ username: "alice", password: DEMO_PASSWORD }).expect(200);
    await aliceAgent
      .post("/api/auth/change-password")
      .send({
        currentPassword: DEMO_PASSWORD,
        newPassword: "AliceOwnPass2026!",
        username: "bob",
        userId: bobBefore.id,
      })
      .expect(200);

    const bobAfter = await prisma.user.findUniqueOrThrow({ where: { username: "bob" } });
    expect(bobAfter.passwordHash).toBe(bobBefore.passwordHash);
  });

  it("T-PROF-SEC-01: never leaks passwords in response bodies or logs, and stores cost-10 bcrypt hash", async () => {
    const app = createApp();
    const aliceAgent = request.agent(app);
    await aliceAgent.post("/api/auth/login").send({ username: "alice", password: DEMO_PASSWORD }).expect(200);

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    const secretNew = "SuperSecretNewPass2026!";
    const secretWrong = "SuperWrongPass2026!";

    try {
      const badCurrent = await aliceAgent
        .post("/api/auth/change-password")
        .send({ currentPassword: secretWrong, newPassword: secretNew });
      const badSame = await aliceAgent
        .post("/api/auth/change-password")
        .send({ currentPassword: DEMO_PASSWORD, newPassword: DEMO_PASSWORD });
      const goodRes = await aliceAgent
        .post("/api/auth/change-password")
        .send({ currentPassword: DEMO_PASSWORD, newPassword: secretNew });

      const combinedBodies = [badCurrent.text, badSame.text, goodRes.text].join("\n");
      const combinedLogs = [logSpy, errSpy, warnSpy, infoSpy]
        .flatMap((s) => s.mock.calls.map((args) => args.map(String).join(" ")))
        .join("\n");

      for (const secret of [DEMO_PASSWORD, secretNew, secretWrong]) {
        expect(combinedBodies).not.toContain(secret);
        expect(combinedLogs).not.toContain(secret);
      }

      const aliceAfter = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
      expect(aliceAfter.passwordHash).toMatch(/^\$2[aby]\$10\$.{53}$/);
    } finally {
      logSpy.mockRestore();
      errSpy.mockRestore();
      warnSpy.mockRestore();
      infoSpy.mockRestore();
    }
  });

  it("T-PROF-API-05: /api/auth/me exposes 24h sessionStartedAt/sessionExpiresAt and preserves them across password change", async () => {
    const app = createApp();
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ username: "alice", password: DEMO_PASSWORD }).expect(200);

    const meBefore = await agent.get("/api/auth/me").expect(200);
    expect(typeof meBefore.body.sessionStartedAt).toBe("string");
    expect(typeof meBefore.body.sessionExpiresAt).toBe("string");

    const startedMs = Date.parse(meBefore.body.sessionStartedAt);
    const expiresMs = Date.parse(meBefore.body.sessionExpiresAt);
    expect(Number.isNaN(startedMs)).toBe(false);
    expect(expiresMs - startedMs).toBe(SESSION_MAX_AGE_MS);

    await agent
      .post("/api/auth/change-password")
      .send({ currentPassword: DEMO_PASSWORD, newPassword: "NewPassword123!" })
      .expect(200);

    const meAfter = await agent.get("/api/auth/me").expect(200);
    expect(meAfter.body.sessionStartedAt).toBe(meBefore.body.sessionStartedAt);
    expect(meAfter.body.sessionExpiresAt).toBe(meBefore.body.sessionExpiresAt);
  });
});
