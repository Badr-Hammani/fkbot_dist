/* "Add entries from file": a file made from a chat (e.g. Dad's WhatsApp) only
   ever ADDS to the wallet. It must never replace or delete, must match people
   already saved (also under another name), and opening it twice is harmless.
   Guessed amounts land in a "To check" list until confirmed or edited. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { boot, baseState, expense } = require("../harness");

const addFile = {
  weekendWalletAdd: 1,
  people: [
    { id: "p-dad", name: "Papa", aliases: ["Dad", "King"], log: [
      { id: "a1", ts: new Date("2026-08-17T10:00:00").getTime(), amt: 300, dir: "b", note: "Dad sent" },
      { id: "a2", ts: new Date("2026-08-17T11:00:00").getTime(), amt: 50, dir: "b", note: "Funding: Inwi" } ] },
    { id: "p-reda", name: "Reda", log: [
      { id: "a3", ts: new Date("2026-08-17T12:00:00").getTime(), amt: 100, dir: "r", note: "mixer share" } ] }
  ],
  expenses: [
    { id: "e1", ts: 1, amount: 0, cat: "other", note: "Not noted yet", date: "2026-08-17", est: true },
    { id: "e2", ts: 2, amount: 50, cat: "bills", note: "Inwi", date: "2026-08-17",
      fundingType: "person", fundingPersonId: "p-dad", fundingPersonName: "Papa", fundingAmount: 50, fundingLogId: "a2" }
  ],
  commitments: [{ id: "c1", name: "Motorcycle", kind: "loan", amount: 1000, remaining: 5000 }]
};

function writeTmp(obj) {
  const f = path.join(os.tmpdir(), "ww-add-" + process.pid + "-" + Math.random().toString(36).slice(2) + ".json");
  fs.writeFileSync(f, JSON.stringify(obj));
  return f;
}
const king = () => ({ id: "d1", name: "King", balance: 1000, log: [
  { id: "l0", ts: new Date("2026-08-01T10:00:00").getTime(), amt: 1000, dir: "b", note: "old" } ] });

exports.name = "add file · adds only, never replaces";
exports.run = async function (t, env) {
  const browser = await env.getBrowser();
  const file = writeTmp(addFile);

  {
    const app = await boot(browser, baseState({
      salary: 9000, payday: 1,
      expenses: [expense({ id: "old1", amount: 12, note: "Coffee", cat: "food", date: "2026-08-16" })],
      debts: [king()]
    }), { now: "2026-08-18T12:00:00" });
    await app.tab("settings");
    await app.page.setInputFiles("#s-add-file", file);
    await app.page.waitForTimeout(500);
    let s = await app.stored();
    t.ok("the expense that was already there is kept", s.expenses.some(e => e.id === "old1"));
    t.eq("both new expenses were added", s.expenses.length, 3);
    t.eq("Dad is matched through his alias, not added twice", s.debts.filter(d => /king|papa|dad/i.test(d.name)).length, 1);
    t.near("his loan grows by what the file adds", s.debts.find(d => d.name === "King").balance, 1350, 0.01);
    t.near("Reda owes 100", s.debts.find(d => d.name === "Reda").balance, -100, 0.01);
    t.eq("the funded bill points at Dad on this phone", s.expenses.find(e => e.id === "e2").fundingPersonId, "d1");
    t.eq("the motorcycle loan was added", s.commitments.length, 1);

    await app.page.setInputFiles("#s-add-file", file);
    await app.page.waitForTimeout(500);
    const again = await app.stored();
    t.eq("opening the same file again changes nothing", JSON.stringify(again.expenses.length) + JSON.stringify(again.debts), JSON.stringify(s.expenses.length) + JSON.stringify(s.debts));

    await app.page.setInputFiles("#s-import-file", file);
    await app.page.waitForTimeout(500);
    const afterRestore = await app.stored();
    t.eq("Restore refuses an add file instead of wiping the wallet", afterRestore.expenses.length, 3);

    await app.tab("home");
    const home = await app.shellText();
    t.ok("Home lists the guess under To check", /To check \(1\)/.test(home), home.slice(0, 200));
    await app.page.click('.review-panel [data-exp="e1"]');
    await app.page.waitForTimeout(300);
    await app.page.click("#d-keep");
    await app.page.waitForTimeout(300);
    s = await app.stored();
    t.eq("keeping it clears the guess flag", s.expenses.find(e => e.id === "e1").est, false);
    t.no("no page errors", app.errors.length, app.errors.join(" | "));
    await app.close();
  }

  {
    const app = await boot(browser, baseState({ salary: 9000, payday: 1, expenses: [] }), { now: "2026-08-18T12:00:00" });
    await app.tab("settings");
    await app.page.setInputFiles("#s-add-file", writeTmp({ expenses: [] }));
    await app.page.waitForTimeout(400);
    t.ok("a normal backup is refused by the add button", /isn't a Weekend Wallet add file/.test(await app.toast()), await app.toast());
    await app.close();
  }
};
