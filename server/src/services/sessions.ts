import type { Prisma } from "@prisma/client";

// F-14 §2.1: deletes every other PostgreSQL session row for `userId`, keeping `keepSid`.
export async function revokeOtherSessions(
  tx: Prisma.TransactionClient,
  userId: number,
  keepSid: string,
): Promise<number> {
  const deleted = await tx.$executeRaw`
    DELETE FROM "session"
    WHERE sess->>'userId' = ${String(userId)}
      AND sid <> ${keepSid}
  `;
  return Number(deleted);
}
