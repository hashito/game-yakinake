#!/usr/bin/env node
// 1.11.0 (2026-11-28 #10 「味方を殺した場合後半で復讐されるなどそういったイベントも増やしてください」): a killing comes back.
//   - kill 権藤 at the mart: 仁科 runs (a line), the flag revenge:nishina is 'wait'; at the police station's door a sign (the apron); in the
//     car park behind (P_URA) he is there and fights; the save keeps it (log, die, 再開: the same state)
//   - kill 宮下: at the station 片桐 does not offer 手を組む
//   - kill 片桐: 森 runs; a note on the tower's door; in the tower's lobby he shoots
//   - the ending's text names what came of it
//   node tools/play/v1110-revenge.mjs [--phone] [--shots D:/yakinake-stages/1110/revenge]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, lookAt, frames, tp, log, p } = T;
const said = () => p.eval("[...document.querySelectorAll('#say, .toast, .gf-toast, #toasts *')].map((e) => e.textContent).join(' | ')");
const through = async (n = 6) => { for (let i = 0; i < n; i++) { const hit = await p.eval("(() => { const b = [...document.querySelectorAll('.wm-win button, .gf-talk button, .win-foot button')].find((b) => !b.classList.contains('sg-btn') && b.getClientRects().length && /^(次へ|続ける|閉じる|わかった|OK)$/.test(b.textContent.trim())); if (!b) return 0; b.click(); return 1; })()"); if (!hit) return; await sleep(250); } };
const pState = (id) => G(`(() => { const q = y.person(${JSON.stringify(id)}); return q ? { mode: q.mode, hidden: !!q.hidden, room: q.room, x: +q.f.root.position.x.toFixed(1), z: +q.f.root.position.z.toFixed(1) } : null; })()`);
try {
  await T.start(false);
  // ---- the mart: 権藤 killed, 仁科 runs
  await T.toStage('L4', ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX']);
  await sleep(1200); await T.blockGo(); await sleep(1500); await T.dismiss();
  await G("(y.slay('chisato'), 1)");   // the hospital: 宮下 killed (片桐 will refuse)
  await tp(63, 9, 0); await sleep(500);
  await G("(y.slay('gondo'), 1)"); await sleep(2600);
  const run = await said();
  log('after the killing:', run.slice(0, 200));
  expect(await G("y.flags['revenge:nishina'] === 'wait'"), "仁科 runs to take revenge later (revenge:nishina = wait)");
  expect(/覚えてろ/.test(run) || (await G("y.revengeSeen.includes('run:nishina')")), 'his line is shown as he runs');
  expect((await pState('nishina')).hidden, '仁科 is gone from the mart');
  await through(8); await shot('mart_ran');

  // ---- the police station: the sign at the door, then 仁科 in the car park; 片桐 does not join
  await T.toStage('L5', ['T_GONDO', 'T_MARTLOCK', 'T_CULT', 'T_ROPE']);
  await sleep(1200); await T.blockGo(); await sleep(2000); await T.dismiss();
  expect(await G("y.loadedPeople().includes('nishina')"), '仁科 is loaded with the police block');
  await tp(100, 10, Math.PI); await sleep(900);
  expect(await G("!!y.flags['revenge:nishina:sign']"), 'the sign is seen at the station door (the apron)');
  await through(8); await shot('police_sign');
  // the alliance: 手を組む not offered
  // (the talk before the question is clicked through as a player does; the question itself is read and answered 断る)
  await p.eval(`(() => { const g = window.__game, o = g.choose; window.__kataAsk = null; g.choose = (c) => { if (c.who === '片桐' || /手を組む/.test(c.text)) { window.__kataAsk = { text: c.text, opts: c.options.map((x) => x.id + (x.disabled ? ':off' : '')) }; g.choose = o; return Promise.resolve('no'); } return o(c); }; g.ext.reg.task.get('T_KATA').run(g, g.data.tasks.find((t) => t.id === 'T_KATA')); return 1; })()`);
  for (let i = 0; i < 20 && !(await G('window.__kataAsk')); i++) { await through(4); await sleep(300); }
  const kata = await G('window.__kataAsk');
  await through(6);
  log('片桐 asks', JSON.stringify(kata));
  expect(kata && kata.opts.includes('join:off') && /宮下さん/.test(kata.text), '片桐 does not offer 手を組む to the one who killed 宮下');
  await T.dismiss();
  // the car park: he is there and fights
  await G("(y.hp = 100, 1)");
  await tp(124, 4, 0); await sleep(1600);
  const n1 = await pState('nishina');
  log('仁科 in the car park', JSON.stringify(n1));
  expect(await G("y.flags['revenge:nishina'] === 'met'") && n1 && !n1.hidden && n1.room === 'P_URA', '仁科 waits in the car park behind the station');
  await lookAt(125, 1.4, 15); await frames(3); await through(8); await shot('car_park_nishina');
  await sleep(1500);
  expect(['fight', 'shoot'].includes((await pState('nishina')).mode), `he fights (${(await pState('nishina')).mode})`);

  // ---- the save keeps it: write the log here, change, die, 再開
  await G("(() => { const c = y.ctx.camera.position; g.checkpoint = { x: c.x, z: c.z, yaw: g.fp.yaw, floor: 0 }; y.writeLog(); return 1; })()"); await sleep(300);
  const before = await G("({ r: y.flags['revenge:nishina'], sign: !!y.flags['revenge:nishina:sign'], ref: y.flags['refused:alliance'], dead: Object.keys(y.flags).filter((k) => k.startsWith('dead:')).sort() })");
  await G("(y.slay('nishina'), y.slay('katagiri'), 1)"); await sleep(800);
  await G("(y.hurt(999, { reason: 'bitten' }), 1)"); await sleep(1500);
  await p.waitFor("[...document.querySelectorAll('button')].some((b) => b.offsetParent && b.textContent.trim() === '再開')", 15000);
  await p.eval("[...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.trim() === '再開').click()");
  await sleep(1500); await T.blockGo(); await p.waitFor('__game.state.started', 30000); await sleep(1500);
  const back = await G("({ r: y.flags['revenge:nishina'], sign: !!y.flags['revenge:nishina:sign'], ref: y.flags['refused:alliance'], dead: Object.keys(y.flags).filter((k) => k.startsWith('dead:')).sort() })");
  expect(JSON.stringify(before) === JSON.stringify(back), `back at the log: the revenge state as it was (${JSON.stringify(before)} / ${JSON.stringify(back)})`);
  await T.dismiss();

  // ---- 片桐 killed: 森 runs, the tower's door, the lobby
  await G("(y.slay('nishina'), y.slay('katagiri'), 1)"); await sleep(2600);
  expect(await G("y.flags['revenge:mori'] === 'wait'"), '森 runs to take revenge later (revenge:mori = wait)');
  await T.toStage('L7', ['T_KATA', 'T_GEN', 'T_TSU', 'T_TAPE', 'T_SHIRYO', 'T_BUKI', 'T_RACK']);
  await sleep(1200); await T.blockGo(); await sleep(2000); await T.dismiss();
  await tp(140, 20, Math.PI); await sleep(900);
  expect(await G("!!y.flags['revenge:mori:sign']"), "the note on the tower's door is seen");
  await through(8); await shot('tower_note');
  await G("(y.hp = 100, 1)");
  await tp(133, 4, 0); await sleep(1600);
  expect(await G("y.flags['revenge:mori'] === 'met'"), '森 waits in the tower lobby');
  await lookAt(140, 1.4, 10); await frames(3); await through(8); await shot('lobby_mori');
  await sleep(1200);
  expect(['shoot', 'fight'].includes((await pState('mori')).mode), `森 shoots (${(await pState('mori')).mode})`);
  // a runaway says nothing until he is met (the speaker gate): no line of 森 between his running and the lobby
  const moriHeld = await G("y.mutedLines.filter((q) => q.who === '森').map((q) => q.src)");
  expect(moriHeld.includes('gen_done') && !(await G("y.spoken.some((q) => q.id === 'mori' && q.kind === 'talk' && /電気が来た/.test(q.text))")), `森's line at the generator is held while he is gone (${JSON.stringify(moriHeld)})`);
  // ---- the ending names it
  const ep = await G('y.revengeEpilogue()');
  log('epilogue', ep);
  expect(/仁科くん/.test(ep) && /森さん/.test(ep) && /片桐さん/.test(ep), 'the ending names what came of the killings');
  const endText = await G("g.data.endings[0].text");
  expect(endText.endsWith(ep.trim().split('\n').pop()), 'the ending text carries it');
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
