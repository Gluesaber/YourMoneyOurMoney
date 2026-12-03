import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getPrisma } from "../../src/prisma.js";

// F-12 §4, T-VOID-DB-01: migration add_transaction_void_and_update on a copy of the schema holding Sprint 1/2 rows.
// Builds the pre-F-12 schema in a scratch Postgres schema inside one database transaction, inserts rows, applies the
// F-12 migration and checks the backfill, then rolls everything back so the test database is untouched.
const prisma = getPrisma();
const MIGRATIONS = join(import.meta.dirname, "../../prisma/migrations");
const F12 = "add_transaction_void_and_update";

// Migration files hold plain statements, each ending with ";" at the end of a line (no functions or DO blocks).
function statements(folder: string): string[] {
  const sql = readFileSync(join(MIGRATIONS, folder, "migration.sql"), "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");
  return sql
    .split(/;\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);
}

class Rollback extends Error {}

describe("T-VOID-DB-01: migration add_transaction_void_and_update", () => {
  it("keeps every existing transaction active (voidedAt null) and backfills updatedAt = createdAt", async () => {
    const folders = readdirSync(MIGRATIONS)
      .filter((f) => /^\d+_/.test(f))
      .sort();
    const f12 = folders.find((f) => f.endsWith(F12));
    expect(f12, `migration *_${F12} exists`).toBeDefined();
    const before = folders.filter((f) => f < f12!);

    let rows: { id: number; createdAt: Date; updatedAt: Date; voidedAt: Date | null }[] = [];
    let columns: { column_name: string; is_nullable: string }[] = [];
    await prisma
      .$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`CREATE SCHEMA "t_void_db_01"`);
        await tx.$executeRawUnsafe(`SET LOCAL search_path TO "t_void_db_01"`);
        for (const folder of before) for (const s of statements(folder)) await tx.$executeRawUnsafe(s);

        // Sprint 1/2 data: two transactions created at different times, one of them a favorite.
        await tx.$executeRawUnsafe(`INSERT INTO "User" ("username", "passwordHash") VALUES ('alice', 'x')`);
        await tx.$executeRawUnsafe(
          `INSERT INTO "Account" ("userId", "name", "type", "subtype") VALUES (1, 'Bank', 'CASH', 'BANK'), (1, 'Salary', 'INCOME', NULL)`,
        );
        await tx.$executeRawUnsafe(
          `INSERT INTO "Transaction" ("userId", "kind", "sourceAccountId", "date", "totalAmount", "isFavorite", "createdAt")
           VALUES (1, 'RECEIVE', 1, '2026-11-02', 3000000, false, '2026-11-02 08:00:00'),
                  (1, 'RECEIVE', 1, '2026-11-20', 100000, true, '2026-11-20 12:30:15.250')`,
        );
        await tx.$executeRawUnsafe(
          `INSERT INTO "TransactionLine" ("transactionId", "userId", "accountId", "amount") VALUES (1, 1, 2, 3000000), (2, 1, 2, 100000)`,
        );

        for (const s of statements(f12!)) await tx.$executeRawUnsafe(s);

        rows = await tx.$queryRawUnsafe(
          `SELECT "id", "createdAt", "updatedAt", "voidedAt" FROM "Transaction" ORDER BY "id"`,
        );
        columns = await tx.$queryRawUnsafe(
          `SELECT column_name, is_nullable FROM information_schema.columns
           WHERE table_schema = 't_void_db_01' AND table_name = 'Transaction' AND column_name IN ('voidedAt', 'updatedAt')
           ORDER BY column_name`,
        );
        throw new Rollback();
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e;
      });

    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r.voidedAt).toBeNull();
      expect(r.updatedAt).toEqual(r.createdAt);
    }
    expect(columns).toEqual([
      { column_name: "updatedAt", is_nullable: "NO" },
      { column_name: "voidedAt", is_nullable: "YES" },
    ]);
    // Rolled back: the scratch schema is gone.
    const left = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM information_schema.schemata WHERE schema_name = 't_void_db_01'`;
    expect(Number(left[0].n)).toBe(0);
  });
});
