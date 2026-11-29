import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import type { PGlite } from "@electric-sql/pglite";
import { createPgliteDb, eq, orders, positions, trades, type AnyDb } from "@cheddar/db";
import { Exchange, ExchangeError, approveSettlement, audit, proposeSettlement, undoTrade } from "../src/index";
import { balances, collateral, fund, makeUser, makeWheel } from "./helpers";

let db: AnyDb;
let client: PGlite;
let ex: Exchange;

beforeEach(async () => {
  const r = await createPgliteDb();
  db = r.db as unknown as AnyDb;
  client = r.client;
  ex = new Exchange(db);
});
afterEach(async () => {
  expect(await audit(db)).toEqual([]);
  await client.close();
});

const code = (p: Promise<unknown>) =>
  p.then(
    () => "OK",
    (e) => {
      if (e instanceof ExchangeError) return e.code;
      throw e;
    },
  );

async function tradeIdForOrder(takerOrderId: string): Promise<number> {
  const [row] = await db.select({ id: trades.id }).from(trades).where(eq(trades.takerOrderId, takerOrderId));
  if (!row) throw new Error(`no trade found for taker ${takerOrderId}`);
  return row.id;
}

describe("undoTrade", () => {
  it("reverses a mint trade, restores balances/shares, and reopens a filled resting maker order", async () => {
    const monger = await makeUser(db, "monger", { isCheesemonger: true });
    const alice = await makeUser(db, "alice");
    const bob = await makeUser(db, "bob");
    await fund(db, alice.id, 1_000);
    await fund(db, bob.id, 1_000);
    const { wheel, wedges: [w] } = await makeWheel(db, monger.id, ["Yes"]);

    // Alice rests YES BUY @ 60 (GTC); Bob fills completely with IOC NO BUY @ 40.
    const maker = await ex.placeOrder({ userId: alice.id, wedgeId: w!.id, outcome: "YES", side: "BUY", price: 60, qty: 5 });
    const taker = await ex.placeOrder({ userId: bob.id, wedgeId: w!.id, outcome: "NO", side: "BUY", price: 40, qty: 5, tif: "IOC" });
    const tradeId = await tradeIdForOrder(taker.orderId);

    expect(await collateral(db, w!.id)).toBe(500);

    const undone = await undoTrade(db, { tradeId, actorId: monger.id });
    expect(undone).toEqual({
      tradeId,
      wedgeId: w!.id,
      wheelId: wheel.id,
      users: [alice.id, bob.id],
    });

    // Resting maker order reopens; IOC taker remains cancelled rather than resting on the book.
    const [makerRow] = await db.select().from(orders).where(eq(orders.id, maker.orderId));
    const [takerRow] = await db.select().from(orders).where(eq(orders.id, taker.orderId));
    expect(makerRow!.status).toBe("open");
    expect(takerRow!.status).toBe("cancelled");
    expect(await balances(db, alice.id)).toEqual({ available: 700, locked: 300 });
    expect(await balances(db, bob.id)).toEqual({ available: 1_000, locked: 0 });
    expect(await collateral(db, w!.id)).toBe(0);

    const posRows = await db.select().from(positions).where(eq(positions.wedgeId, w!.id));
    expect(posRows.every((p) => p.yesShares === 0 && p.noShares === 0)).toBe(true);

    expect((await ex.depth(w!.id)).bids).toEqual([[60, 5]]);
  });

  it("keeps explicitly cancelled orders cancelled when undoing an earlier fill", async () => {
    const monger = await makeUser(db, "monger", { isCheesemonger: true });
    const alice = await makeUser(db, "alice");
    const bob = await makeUser(db, "bob");
    await fund(db, alice.id, 1_000);
    await fund(db, bob.id, 1_000);
    const { wedges: [w] } = await makeWheel(db, monger.id, ["Yes"]);

    const maker = await ex.placeOrder({ userId: alice.id, wedgeId: w!.id, outcome: "YES", side: "BUY", price: 50, qty: 10 });
    const taker = await ex.placeOrder({ userId: bob.id, wedgeId: w!.id, outcome: "NO", side: "BUY", price: 50, qty: 4, tif: "IOC" });
    await ex.cancelOrder(alice.id, maker.orderId);

    const tradeId = await tradeIdForOrder(taker.orderId);
    await undoTrade(db, { tradeId, actorId: monger.id });
    const [makerRow] = await db.select().from(orders).where(eq(orders.id, maker.orderId));
    expect(makerRow!.status).toBe("cancelled");
    expect(await balances(db, alice.id)).toEqual({ available: 1_000, locked: 0 });
    expect(await balances(db, bob.id)).toEqual({ available: 1_000, locked: 0 });
  });

  it("releases crossed orders across YES/NO outcomes after undo so the book stays uncrossed", async () => {
    const monger = await makeUser(db, "monger", { isCheesemonger: true });
    const alice = await makeUser(db, "alice");
    const bob = await makeUser(db, "bob");
    const carol = await makeUser(db, "carol");
    await fund(db, alice.id, 1_000);
    await fund(db, bob.id, 1_000);
    await fund(db, carol.id, 1_000);
    const { wedges: [w] } = await makeWheel(db, monger.id, ["Yes"]);

    // Alice rests YES BUY @ 60 -> Bob fills via IOC NO BUY @ 40.
    const maker = await ex.placeOrder({ userId: alice.id, wedgeId: w!.id, outcome: "YES", side: "BUY", price: 60, qty: 5 });
    const fill = await ex.placeOrder({ userId: bob.id, wedgeId: w!.id, outcome: "NO", side: "BUY", price: 40, qty: 5, tif: "IOC" });
    const tradeId = await tradeIdForOrder(fill.orderId);
    // Now Carol rests NO BUY @ 50 (equivalent to YES ASK @ 50), which crosses Alice's YES BUY @ 60 when reopened.
    const resting = await ex.placeOrder({ userId: carol.id, wedgeId: w!.id, outcome: "NO", side: "BUY", price: 50, qty: 5 });

    await undoTrade(db, { tradeId, actorId: monger.id });
    const [makerRow] = await db.select().from(orders).where(eq(orders.id, maker.orderId));
    const [restingRow] = await db.select().from(orders).where(eq(orders.id, resting.orderId));
    expect(makerRow!.status).toBe("cancelled");
    expect(restingRow!.status).toBe("cancelled");
    // Reloading book succeeds without throwing "stored book is crossed".
    expect(await ex.depth(w!.id)).toEqual({ bids: [], asks: [] });
  });

  it("refuses undo on a settled wheel or when the seller lacks cash to cover reversing a transfer", async () => {
    const monger = await makeUser(db, "monger", { isCheesemonger: true });
    const monger2 = await makeUser(db, "monger2", { isCheesemonger: true });
    const alice = await makeUser(db, "alice");
    const bob = await makeUser(db, "bob");
    await fund(db, alice.id, 1_000);
    await fund(db, bob.id, 1_000);
    const { wheel, wedges: [w] } = await makeWheel(db, monger.id, ["Yes"]);

    await ex.placeOrder({ userId: alice.id, wedgeId: w!.id, outcome: "YES", side: "BUY", price: 60, qty: 5 });
    const tMint = await ex.placeOrder({ userId: bob.id, wedgeId: w!.id, outcome: "NO", side: "BUY", price: 40, qty: 5, tif: "IOC" });
    const mintTradeId = await tradeIdForOrder(tMint.orderId);

    // Bob sells his 5 NO @ 40 to monger; Bob then locks all 1000 of his cash in another order.
    await fund(db, monger.id, 1_000);
    await ex.placeOrder({ userId: bob.id, wedgeId: w!.id, outcome: "NO", side: "SELL", price: 40, qty: 5 });
    const buyMonger = await ex.placeOrder({ userId: monger.id, wedgeId: w!.id, outcome: "NO", side: "BUY", price: 40, qty: 5, tif: "IOC" });
    const transferTradeId = await tradeIdForOrder(buyMonger.orderId);

    await ex.placeOrder({ userId: bob.id, wedgeId: w!.id, outcome: "NO", side: "BUY", price: 10, qty: 100 });
    expect((await balances(db, bob.id)).available).toBe(0);
    expect(await code(undoTrade(db, { tradeId: transferTradeId, actorId: monger2.id }))).toBe("INVALID");

    // Settle the wheel, then verify mint trade cannot be undone on a closed market.
    const s = await proposeSettlement(db, { wheelId: wheel.id, proposerId: monger.id, outcome: "all_no", evidence: "done" });
    await approveSettlement(db, { settlementId: s.id, reviewerId: monger2.id });
    expect(await code(undoTrade(db, { tradeId: mintTradeId, actorId: monger2.id }))).toBe("INVALID");
  });
});
