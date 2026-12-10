import { PrismaClient } from "@prisma/client";

// Lazy singleton: created on first use, so modules that never touch the database have no side effects.
let client: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  if (!client) client = new PrismaClient();
  return client;
}

// Options for every interactive `$transaction` that writes (S3-06 #88, NFR-PERF-01). A write holds one pooled
// connection while it waits for its row locks; under many simultaneous writes to the same account the queue outlasted
// Prisma's defaults (maxWait 2 s for a connection, timeout 5 s per transaction) and the waiting requests failed with
// 500 (P2028). These limits let them queue and then succeed or get their real 400 instead.
export const WRITE_TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 30_000 } as const;
