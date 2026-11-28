#!/usr/bin/env node
// 1.10.0 (2026-11-28 #2-#8; #1 is tools/play/v1100-save.mjs, #5 tools/play/prop-colliders.mjs):
//   #2 the first sight of a move is a short alarm only; a body drops what it carried (marked, saved)
//   #3 the throw is three fast things, the spew three gouts that splash the view - both still told and dodged
//   #4 before going out (the shutter), a card: write the log first? - 「やめて、先に日誌に書く」 stops the task, 「このまま進む」 goes on
//   #6 a pickup opens the case where it went (glowing), what does not fit waits in a tray, これでいい closes it
//   #7 the medicine shelf shows pictures, what each is, what to do and 戻した n / 5
//   #8 a bag found in the world makes the case bigger; a smaller one is left
//   node tools/play/v1100.mjs [--phone] [--shots D:/yakinake-stages/1100]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, lookAt, frames, tp, log, p } = T;
const say = () => p.eval("(document.getElementById('say') || {}).textContent || ''");
const take = (id) => G(`(() => { const m = g.world.group.children.find((o) => o.name === 'loot:${id}'); if (!m) return 'none'; g.useInteract(m.userData.interact); return 1; })()`);
const click = (sel) => p.eval(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return 0; b.click(); return 1; })()`);
const btn = (text) => p.eval(`(() => { const b = [...document.querySelectorAll("button")].find((b) => b.getClientRects().length && !b.closest(".sg-card, .sg-btn") && !b.classList.contains("sg-btn") && b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return 0; b.click(); return 1; })()`);
try {
  await T.start(false);   // not ?qa: the cards and the choice wait for a button as they do for a player
  await T.toStage('L2', ['T_CART', 'T_TOOLBOX', 'T_POWER']); await T.talkThrough(); await T.dismiss();

  // ---- #6 a pickup: the case opens where it went
  await tp(4.8, 2.4, 0); await lookAt(4.6, 0.8, 1.6); await frames(4); await shot('loot_on_desk');
  await take('L_TOU_W'); await sleep(1400);
  expect((await G('g.wm.current')) === 'case' && (await G('y.case.fresh.size')) === 1, 'a pickup opens the case, the new thing glowing where it went');
  expect(await p.eval("!!document.querySelector('.yk-it.yk-new') && !!document.querySelector('[data-ok]')"), 'the new thing glows; これでいい is there');
  await shot('pick_open');
  // move it elsewhere by pressing it and a free cell
  await p.eval("document.querySelector('.yk-it.yk-new').click()"); await sleep(200);
  const cell = await p.eval("(() => { const g = document.querySelector('.yk-grid[data-which=bag]'), r = g.getBoundingClientRect(), cs = parseFloat(g.style.getPropertyValue('--cs')); return JSON.stringify({ x: r.left + cs * 4.5, y: r.top + cs * 1 }); })()").then(JSON.parse);
  if (phone) await p.tap(cell.x, cell.y); else await p.click(cell.x, cell.y);
  await sleep(300);
  const at = await G("(() => { const w = y.case.items.find((i) => i.id === 'water'); return w ? [w.x, w.y] : null; })()");
  expect(at && at[0] >= 3, `it can be put elsewhere (${JSON.stringify(at)})`);
  await click('[data-ok]'); await sleep(400);
  expect((await G('g.wm.isOpen')) === false, 'これでいい closes it');
  // full: what does not fit waits in the tray
  await G("(() => { for (let i = 0; i < 30; i++) y.case.add('water', 1); return 1; })()");
  await tp(13.2, 3.4, 0); await take('L_NS_B'); await sleep(1400);
  expect((await G('y.case.pending.map((i) => i.id).join()')) === 'bandage' && (await p.eval("!!document.querySelector('.yk-tray .yk-pend')")), 'a full case: the bandage waits in the tray (入らなかった物)');
  await shot('pick_full_tray');
  // make room (put a water down), put the bandage in
  await G("(() => { const w = y.case.items.filter((i) => i.id === 'water').pop(); y.case.sel = w; y.case.held = w; y.case.redraw(); return 1; })()");
  await click('[data-act=drop]'); await sleep(300);
  await click('.yk-pend'); await sleep(200);
  const spot = await p.eval("(() => { const g = document.querySelector('.yk-grid[data-which=bag]'), r = g.getBoundingClientRect(), cs = parseFloat(g.style.getPropertyValue('--cs')); const taken = new Set(); for (const b of g.querySelectorAll('.yk-it')) { const br = b.getBoundingClientRect(); for (let x = Math.round((br.left - r.left) / cs); x < Math.round((br.right - r.left) / cs); x++) for (let y = Math.round((br.top - r.top) / cs); y < Math.round((br.bottom - r.top) / cs); y++) taken.add(x + ',' + y); } for (let y = 0; y < Math.round(r.height / cs); y++) for (let x = 0; x < Math.round(r.width / cs); x++) if (!taken.has(x + ',' + y)) return JSON.stringify({ x: r.left + cs * (x + 0.5), y: r.top + cs * (y + 0.5) }); return 'null'; })()").then(JSON.parse);
  if (spot) { if (phone) await p.tap(spot.x, spot.y); else await p.click(spot.x, spot.y); }
  await sleep(300);
  expect((await G('y.case.pending.length')) === 0 && (await G("y.case.count('bandage')")) === 1, 'room made: the bandage goes in from the tray');
  await shot('pick_tray_placed');
  await click('[data-ok]'); await sleep(300);

  // ---- #8 the shoulder bag in the nurse station
  await tp(7.4, 2.0, 0); await lookAt(7.4, 0.3, 3.0); await frames(6); await shot('bag_on_floor');
  await take('L_NS_BAG'); await sleep(1400);
  expect((await G('y.case.bag')) === 'shoulder', `the shoulder bag makes the case 7x4 (${await G('y.case.bag')})`);
  await shot('bag_up');
  await click('[data-ok]'); await sleep(300);
  await G("(y.case.bag = 'frame', 1)");
  await G("(y.case.takeBag('bag_shoulder'), 1)"); await sleep(300);
  expect((await G('y.case.bag')) === 'frame', 'a smaller bag is left (the case stays as big as it is)');
  await T.dismiss(); await G("(y.case.bag = 'shoulder', 1)");

  // ---- #7 the medicine shelf
  await G("(g.state.tasks.includes('T_CHISATO') || g.completeTask('T_CHISATO', { quiet: true, noSave: true }), g.state.tasks.includes('T_RADIO') || g.completeTask('T_RADIO', { quiet: true, noSave: true }), 1)");
  await T.talkThrough(); await T.dismiss();
  await tp(17, 10, Math.PI); await G("(g.startTask('T_INSULIN'), 1)"); await sleep(1300);
  expect(await p.eval("document.querySelectorAll('.mgx-sort-item img.mgx-sort-pic').length === 5 && document.querySelectorAll('.mgx-sort-item small').length === 5"), 'the shelf: five medicines, each with a picture and what it is');
  expect(await p.eval("/戻した 0 \\/ 5/.test(document.querySelector('.mgx-sort-now').textContent) && document.querySelectorAll('.mgx-sort-bdesc').length === 3"), 'the shelf: what to do, 戻した 0 / 5, what each shelf holds');
  await shot('shelf');
  await click('[data-item=ins]'); await sleep(200);
  expect(/持っている/.test(await p.eval("document.querySelector('.mgx-sort-now').textContent")), 'the shelf: the one held is named');
  await click('[data-bin=cold]'); await sleep(300); await shot('shelf_one_in');
  for (const [i, b] of [['abx', 'room'], ['mor', 'lock'], ['vac', 'cold'], ['gauze', 'room']]) { await click(`[data-item=${i}]`); await sleep(120); await click(`[data-bin=${b}]`); await sleep(160); }
  await sleep(1200); await shot('shelf_done'); log('btns', await p.eval("[...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => b.textContent.trim().slice(0, 12) + '|' + b.className).join(' / ')"), await btn('次へ')); await sleep(800);
  // what the shelf gives goes through the pickup step (the case opens after the cards): これでいい
  for (let i = 0; i < 12; i++) { await T.talkThrough(2); if ((await G('g.wm.current')) === 'case') { await click('[data-ok]'); await sleep(300); break; } await sleep(400); }
  await T.dismiss();
  log('after shelf', JSON.stringify(await G("[g.state.tasks.includes('T_INSULIN'), g.wm.current, y.case.items.map((i) => i.id).join()]")));
  expect(await G("g.state.tasks.includes('T_INSULIN')"), 'the shelf put back: the insulin is had');

  // ---- #2 #3 the moves: a short alarm; the throw and the spew
  await G("y.ensurePatterns(['salaryman'])"); await sleep(400);
  await tp(10, 6.5, -Math.PI / 2); for (let i = 0; i < 8; i++) { await sleep(600); if (await T.talkThrough(3)) break; } await T.dismiss();   // the corridor's lesson (脚を撃つと…) first
  const fresh = async (id, dx) => {
    await G(`(() => { y.liveZombies().forEach((L) => L.alive && L.z.kill()); y.emit('healed', {}); y.hp = 100; y.extraZombie({ id: '${id}', p: 'salaryman', room: 'H_ROKA', x: ${10 + dx}, z: 6.5, yaw: -Math.PI / 2 }); return 1; })()`);
    await tp(10, 6.5, -Math.PI / 2); await sleep(400);
    await lookAt(10 + dx, 1.3, 6.5); await frames(2); await sleep(500);
    await T.talkThrough(3); await T.dismiss(); await lookAt(10 + dx, 1.3, 6.5); await frames(2);   // the first sight's lesson card
  };
  await fresh('TM_throw', 7); await G("y.forceMove('TM_throw', 'throw')"); await frames(3);
  const l1 = await say();
  expect(l1.length > 0 && l1.length <= 14 && !/よけ|横へ|下がる|撃つ/.test(l1), `the first throw: a short alarm only (${l1})`);
  await shot('throw_tell');
  await sleep(1250); await shot('throw_flying');
  await sleep(1500);
  const thrown = await G('y.thrownN || 0');
  expect(thrown >= 3, `the throw: three things, one after another (${thrown})`);
  expect((await G('Math.round(y.hp)')) < 100 && (await G('y.splashes || 0')) >= 1, `the throw lands on one who stands still, the view takes it (hp ${await G('Math.round(y.hp)')})`);
  await shot('throw_hit');
  // dodged: a step to the side when the arm comes over
  await G("(y.splashes = 0, 1)"); await fresh('TM_throw2', 7); await G("y.forceMove('TM_throw2', 'throw')"); await sleep(1050);
  await G('(g.camera.position.z += 1.9, 1)'); await sleep(1800);
  expect((await G('Math.round(y.hp)')) === 100, `the throw: a side step gets out of all three (hp ${await G('Math.round(y.hp)')})`);
  await fresh('TM_spew', 2.6); await G("(y.splashes = 0, 1)"); await G("y.forceMove('TM_spew', 'vomit')"); await sleep(1500);
  await shot('spew');
  await sleep(1000);
  const sp = await G('[y.splashes || 0, y.bleeding().sick, Math.round(y.hp)]');
  expect(sp[0] >= 2 && sp[1] > 0, `the spew: gouts that splash the view and sicken (${JSON.stringify(sp)})`);
  await G("(y.emit('healed', {}), y.hp = 100, 1)");

  // ---- #2 a body drops what it carried (the night doctor: a bandage)
  await G("(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)"); await sleep(400);
  await G("y.syncZombies()"); await sleep(400);
  const dz = await G("(() => { const L = y.liveZombies().find((q) => q.def.id === 'Z_ROKA2'); if (!L) return null; if (L.alive) L.z.kill(); return [L.z.pos[0], L.z.pos[2]]; })()");
  await sleep(2200);
  const drops = await G("g.world.group.children.filter((o) => /^loot:zd:/.test(o.name)).map((o) => o.name.slice(8) + '=' + o.userData.interact.label)");
  expect(drops.length >= 1, `the bodies drop what they carried (${drops.join(', ')})`);
  const saved = await G("(y.case && g.snapshot().ext['yk-case'].drops || []).filter((d) => /^zd:/.test(d.id)).length");
  expect(saved === drops.length, `what they dropped is in the save (${saved})`);
  if (dz) { await tp(dz[0] + 1.4, dz[1], 0); await lookAt(dz[0], 0.3, dz[1]); await frames(8); await shot('drop_by_body'); }

  // ---- #4 before going out: write the log first?
  await T.toStage('L3', ['T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE']); await T.talkThrough(); await T.dismiss();
  await tp(32, 5.2, Math.PI / 2); await G("(g.startTask('T_SHUTTER'), 1)"); await sleep(900);
  const card = await p.eval("(document.querySelector('.gf-talk-text') || {}).textContent || ''");
  expect(/外/.test(card) && /日誌/.test(card), `before the shutter: a card says what is ahead and to write the log (${card.slice(0, 50)})`);
  await shot('nudge_card');
  await btn('やめて'); await sleep(500);
  expect(!(await G("g.state.tasks.includes('T_SHUTTER')")) && !(await G('g.wm.isOpen')), 'やめて、先に日誌に書く: the shutter stays down');
  await G("(g.startTask('T_SHUTTER'), 1)"); await sleep(900);
  await btn('このまま進む'); await sleep(1200);
  expect(/シャッターの巻き上げ/.test(await p.eval("document.body.innerText")) || (await G("g.state.tasks.includes('T_SHUTTER')")), 'このまま進む: the crank (the mini game) comes up');
  await shot('nudge_go');
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
