#!/usr/bin/env node
// 1.11.0 (2026-11-28 #13 「マートでのクエストが分かりづらいのでわかりやすくしてください」): the mart, step by step, as a player meets it.
//   - 権藤's question names who asks and why, and each button says where it leads (trade: the back door / sneak: the food court and the
//     storeroom / fight: both of them)
//   - after the choice a thought names the next place; the STEP card (ctx.nextTask) and the map's 次 point at the same task - the back lock
//     when sneaking (T_CULT waits until the way through is open), 白坂 at once after the trade
//   - every step of the sneak shot (the food court, the storeroom, the padlock, out on the shopping street)
//   node tools/play/v1110-mart.mjs [--phone] [--shots D:/yakinake-stages/1110/mart]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, lookAt, frames, tp, log, p } = T;
const through = async (n = 8) => { for (let i = 0; i < n; i++) { const hit = await p.eval("(() => { const b = [...document.querySelectorAll('.wm-win button, .gf-talk button, .win-foot button')].find((b) => !b.classList.contains('sg-btn') && b.getClientRects().length && /^(次へ|続ける|閉じる|わかった|OK)$/.test(b.textContent.trim())); if (!b) return 0; b.click(); return 1; })()"); if (!hit) return; await sleep(260); } };
const next = () => G('(g.nextTask() || {}).id || null');
const card = () => p.eval("(document.getElementById('guide') || {}).textContent || ''");
const sayNow = () => p.eval("(document.getElementById('say') || {}).textContent || ''");
const BEFORE = ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'];
try {
  await T.start(false);
  await T.toStage('L4', BEFORE);
  await sleep(1200); await T.blockGo(); await sleep(2000); await T.dismiss(); await through();
  expect(await next() === 'T_GONDO', `the STEP card is on 権藤 first (${await next()})`);
  await tp(62, 11.2, 0); await lookAt(62, 1.5, 8.2); await frames(3); await shot('01_gondo');
  // the talk and the question (the real [E] path: startTask)
  await p.eval("(window.__game.startTask('T_GONDO'), 1)");
  let q = null;
  for (let i = 0; i < 30 && !q; i++) {
    q = await p.eval("(() => { const w = [...document.querySelectorAll('.wm-win')].find((w) => w.getClientRects().length && /薬を出すか/.test(w.textContent)); return w ? JSON.stringify({ text: w.textContent.slice(0, 400), btn: [...w.querySelectorAll('button')].map((b) => b.textContent.trim()) }) : ''; })()");
    if (!q) { await through(1); await sleep(250); }
  }
  q = q ? JSON.parse(q) : null;
  log('the question', JSON.stringify(q));
  expect(q && /奥の戸を通るしかない/.test(q.text), 'the question says why (the only way through is the back door of this shop)');
  expect(q && q.btn.some((b) => /抗生物質を渡す（/.test(b)) && q.btn.some((b) => /フードコート/.test(b) && /倉庫/.test(b)) && q.btn.some((b) => /戦う/.test(b)), 'each button says where it leads');
  await shot('02_question');
  await p.eval("(() => { const b = [...document.querySelectorAll('.wm-win button')].find((b) => /裏から忍び込む/.test(b.textContent)); b.click(); return 1; })()");
  await sleep(500); await through(); await sleep(900);
  // the thought band waits for the voice before it (kit 1.43.0): look for the line for up to 10 s, as a player would see it
  let s1 = '';
  for (let i = 0; i < 20 && !/南京錠/.test(s1); i++) { s1 = await sayNow(); if (!/南京錠/.test(s1)) { await through(1); await sleep(500); } }
  log('after the choice', s1);
  expect(/フードコート/.test(s1) && /倉庫/.test(s1) && /南京錠/.test(s1), 'a thought names the way: the food court, the storeroom, the padlock');
  await sleep(1200);
  expect(await next() === 'T_MARTLOCK', `the STEP card goes to the back lock, not past it to 白坂 (${await next()})`);
  expect(await G("g.canStart(g.data.tasks.find((t) => t.id === 'T_CULT'))") !== true, '白坂 waits until the way through is open');
  expect(await G("(g.prog.current() || {}).id") === 'T_MARTLOCK', `the goal line says the same as the STEP card (${await G("(g.prog.current() || {}).id")})`);
  await shot('03_after_choice');
  log('card', (await card()).slice(0, 120));
  // the steps of the sneak
  await tp(70.5, 8, Math.PI); await sleep(600); await shot('04_food_court');
  await tp(66.5, 14, Math.PI / 2); await sleep(600); await lookAt(68.5, 1.0, 15.3); await frames(3); await shot('05_storeroom_lock');
  const mk = await G("y.marks ? y.marks().length : -1");
  log('marks', mk);
  await G("(g.completeTask('T_MARTLOCK', { quiet: true }), 1)"); await sleep(800); await through();
  expect(await next() === 'T_CULT', `out through the back: the STEP card goes on to 白坂 (${await next()})`);
  await tp(72, 18, 0); await sleep(600); await shot('06_out_on_the_street');
  // the save points around the mart (#14): the security room's 当直日誌 is there and marked
  expect(await G("g.world.interactables.some((o) => o.name === 'log:S_MSEC') && g.world.interactables.some((o) => o.name === 'log:S_KMON') && g.world.interactables.some((o) => o.name === 'log:S_SNAKA')"), 'save points at 佐竹工務店, the mart security room and the hall reception');
  expect(await G("y.marks().some((m) => m.kind === 'log')"), 'a save point carries a mark');
  await tp(53.5, 8.5, 0); await lookAt(56, 0.9, 6.4); await frames(4); await shot('07_mart_save_point');
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
