/* When all the salary goes to Dad and Dad pays for everything, Home must say
   how much margin is left (salary - spent - bills - people) and which way the
   loan is heading, instead of a cash figure the owner doesn't have. */
"use strict";
const { boot, baseState, expense } = require("../harness");

const dad = (over) => Object.assign({ id: "dad", name: "Dad", kind: "loan", amount: 0, due: 0, remaining: 18780, coverShortfall: true, paid: {}, draws: [] }, over || {});
const moto = { id: "moto", name: "Motorcycle", kind: "loan", amount: 1000, due: 28, remaining: 5000, paid: {}, draws: [] };

exports.name = "dad account · margin before the loan grows";
exports.run = async function (t, env) {
  const browser = await env.getBrowser();
  {
    const app = await boot(browser, baseState({
      salary: 5770, payday: 28, paydayEnd: 31, commitments: [dad(), moto],
      expenses: [expense({ id: "a", amount: 50, cat: "food", date: "2026-12-03" })]
    }), { now: "2026-12-04T09:00:00" });
    const card = await app.page.evaluate(() => { const c = document.querySelector(".dad-card"); return c ? c.innerText : ""; });
    t.ok("Home shows the Dad account card", /Dad account/.test(card), card);
    t.ok("salary, spending and bills are listed", /5,770/.test(card) && /50/.test(card) && /1,000/.test(card), card);
    t.ok("the margin is salary minus what was taken", /Margin left[\s\S]*4,720/.test(card), card);
    t.ok("and the loan is shown getting better", /18,780[\s\S]*14,060[\s\S]*better by/.test(card), card);
    t.no("no page errors", app.errors.length, app.errors.join(" | "));
    await app.close();
  }
  {
    const app = await boot(browser, baseState({
      salary: 1000, payday: 28, paydayEnd: 31, commitments: [dad()],
      expenses: [expense({ id: "a", amount: 1300, cat: "food", date: "2026-12-03" })]
    }), { now: "2026-12-04T09:00:00" });
    const card = await app.page.evaluate(() => { const c = document.querySelector(".dad-card"); return c ? c.innerText : ""; });
    t.ok("taking more than the salary shows the loan getting worse", /Over by[\s\S]*300[\s\S]*19,080[\s\S]*worse by/.test(card), card);
    await app.close();
  }
  {
    const app = await boot(browser, baseState({ salary: 5000, payday: 1, commitments: [moto] }), { now: "2026-12-04T09:00:00" });
    const has = await app.page.evaluate(() => !!document.querySelector(".dad-card"));
    t.no("no card when no loan covers spending", has);
    await app.close();
  }
};
