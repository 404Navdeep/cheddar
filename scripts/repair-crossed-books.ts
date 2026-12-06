/**
 * Repair any wedge with a crossed stored order book (or stale open IOC orders).
 *
 * Cancels conflicting open orders cleanly, returns all escrowed Latta/shares,
 * bumps book_version, requotes The Mouse on affected wheels, and runs audit(db).
 *
 * Usage:
 *   DATABASE_URL=... bun scripts/repair-crossed-books.ts [wedgeId]
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createNodePgDb, createPgliteDb, type AnyDb } from "@cheddar/db";
import { Exchange, audit, repairCrossedBooks, requoteWheel } from "@cheddar/exchange";

const wedgeId = process.argv[2]?.trim() || undefined;
const url = process.env.DATABASE_URL?.trim();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsFolder = path.join(root, "packages", "db", "drizzle");

let db: AnyDb;
let close: () => Promise<void>;

if (url) {
  const conn = await createNodePgDb(url, { max: 2, migrate: false });
  db = conn.db as unknown as AnyDb;
  close = () => conn.pool.end();
} else {
  const conn = await createPgliteDb(path.join(root, ".data", "pglite"), { migrationsFolder });
  db = conn.db as unknown as AnyDb;
  close = () => conn.client.close();
}

try {
  const result = await repairCrossedBooks(db, { actorId: null, wedgeId });
  console.log("[repair-crossed-books] repaired:", result);

  if (result.wheelIds.length) {
    const exchange = new Exchange(db);
    for (const wheelId of result.wheelIds) {
      const q = await requoteWheel(db, exchange, wheelId);
      console.log(`[repair-crossed-books] requoted wheel ${wheelId}:`, q);
    }
  }

  const problems = await audit(db);
  if (problems.length) {
    console.error("[repair-crossed-books] remaining audit problems:", problems);
    process.exitCode = 1;
  } else {
    console.log("[repair-crossed-books] audit clean");
  }
} finally {
  await close();
}
