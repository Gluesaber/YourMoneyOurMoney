// T-PERF-BENCH-01 — NFR-PERF-01 API response latency (S3-06, #88).
// Usage (from server/, Docker database running): npx tsx test/perf/bench.ts
// Starts the real app on its own database (ymom_perf) with 1,000 transactions for alice, logs in through the real
// login, then sends each request type with 50 in flight at a time and reports p50 / p95 / p99 / max.
import { performance } from "node:perf_hooks";
import type { AddressInfo } from "node:net";
import { BULK_SQL, ms, percentile, preparePerfDatabase } from "./perfDb.js";

preparePerfDatabase();
const { resetDb } = await import("../helpers/db.js");
const { getPrisma } = await import("../../src/prisma.js");
const { createApp } = await import("../../src/app.js");
const { DEMO_PASSWORD } = await import("../../prisma/seedData.js");

// Requests in flight at a time: the SRS figure is 50; pass another number to see where the targets are met.
const CONCURRENCY = Number(process.argv[2] ?? 50);
const prisma = getPrisma();

await resetDb();
const alice = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
const acc = async (name: string) =>
  (await prisma.account.findUniqueOrThrow({ where: { userId_name: { userId: alice.id, name } } })).id;
const [bank, card, dining, salary] = await Promise.all(["Bank", "Credit Card", "Dining", "Salary"].map(acc));
await prisma.account.update({
  where: { id: bank },
  data: { openingBalance: 1_000_000_000, openingDate: new Date("2020-01-01") },
});
await prisma.$executeRawUnsafe(BULK_SQL, alice.id, card, dining, 1_000);

const server = createApp().listen(0);
const base = `http://localhost:${(server.address() as AddressInfo).port}`;

async function login(): Promise<{ status: number; cookie: string }> {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "alice", password: DEMO_PASSWORD }),
  });
  await res.arrayBuffer();
  return { status: res.status, cookie: res.headers.getSetCookie()[0]?.split(";")[0] ?? "" };
}

const { cookie } = await login();
const headers = { Cookie: cookie, "Content-Type": "application/json" };
const payment = JSON.stringify({
  kind: "PAYMENT",
  sourceAccountId: bank,
  date: "2026-11-20",
  totalAmount: 100,
  lines: [{ accountId: dining, amount: 100 }],
});
const receive = JSON.stringify({
  kind: "RECEIVE",
  sourceAccountId: bank,
  date: "2026-11-20",
  totalAmount: 100,
  lines: [{ accountId: salary, amount: 100 }],
});

interface Row {
  name: string;
  target: string;
  limit: number;
  total: number;
  errors: number;
  statuses: string;
  p50: number;
  p95: number;
  p99: number;
  max: number;
}
const rows: Row[] = [];

async function bench(
  name: string,
  target: string,
  limit: number,
  total: number,
  send: () => Promise<number>,
) {
  for (let i = 0; i < 20; i++) await send(); // warm-up, not measured
  const times: number[] = [];
  let started = 0;
  let errors = 0;
  const statuses = new Map<string, number>();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (started < total) {
        started++;
        const t0 = performance.now();
        const status = await send();
        times.push(performance.now() - t0);
        if (status >= 400) {
          errors++;
          statuses.set(String(status), (statuses.get(String(status)) ?? 0) + 1);
        }
      }
    }),
  );
  times.sort((a, b) => a - b);
  rows.push({
    name,
    target,
    limit,
    total,
    errors,
    statuses: [...statuses].map(([k, v]) => `${v}×${k}`).join(", "),
    p50: percentile(times, 50),
    p95: percentile(times, 95),
    p99: percentile(times, 99),
    max: times[times.length - 1],
  });
}

const get = (path: string) => async () => {
  const res = await fetch(base + path, { headers });
  await res.arrayBuffer();
  return res.status;
};
const errorBodies = new Set<string>();
const post = (body: string) => async () => {
  const res = await fetch(`${base}/api/transactions`, { method: "POST", headers, body });
  const text = await res.text();
  if (res.status >= 400) errorBodies.add(`${res.status} ${text.slice(0, 160)}`);
  return res.status;
};

await bench("GET /api/accounts", "p95 < 200 ms", 200, 1000, get("/api/accounts"));
await bench("GET /api/transactions", "p95 < 200 ms", 200, 1000, get("/api/transactions"));
await bench("GET /api/summary", "p95 < 200 ms", 200, 1000, get("/api/summary"));
await bench("POST /api/transactions (RECEIVE into Bank)", "p95 < 250 ms", 250, 500, post(receive));
await bench(
  "POST /api/transactions (PAYMENT from Bank, BR-14 check)",
  "p95 < 250 ms",
  250,
  500,
  post(payment),
);
await bench(
  "POST /api/auth/login",
  "200–500 ms (p95 ≤ 500 ms)",
  500,
  200,
  async () => (await login()).status,
);

server.close();
await prisma.$disconnect();

console.log(
  `\nT-PERF-BENCH-01 — ${new Date().toISOString()} — ${CONCURRENCY} requests in flight, ` +
    `alice with 1,000 transactions at start, Node ${process.version}, ${process.platform}\n`,
);
console.log("| Request | Target | Requests | Errors | p50 | p95 | p99 | max | Result |");
console.log("|---|---|---|---|---|---|---|---|---|");
for (const r of rows) {
  const ok = r.errors === 0 && r.p95 < r.limit;
  console.log(
    `| ${r.name} | ${r.target} | ${r.total} | ${r.errors}${r.statuses ? ` (${r.statuses})` : ""} | ${ms(r.p50)} | ${ms(r.p95)} | ${ms(r.p99)} | ${ms(r.max)} | ${ok ? "PASS" : "FAIL"} |`,
  );
}

for (const e of errorBodies) console.log(`error response: ${e}`);
