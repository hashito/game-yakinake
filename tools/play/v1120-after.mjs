#!/usr/bin/env node
// 1.12.0: the two points of the director critique of 1.11.0.
//   - 「倉庫の南京錠が暗く見落としやすい」: in the storeroom the loading door shows its bar and a brass padlock under a bulb (a warm pool on the
//     wall), seen from the storeroom's door; opened (T_MARTLOCK), the padlock hangs open and the bar leans on the wall. The [E] line on the
//     shut door says the lock is on the inside (it said 外から).
//   - 「報復を倒した後の余韻が短い」: 仁科 comes back for 権藤 in the car park behind the station; when he falls, two thoughts a little apart,
//     and on his body something of his ([E], marked): a paper in its own window, a thought after it in 手帳, and the ending names it. Back from
//     a death before it was read, it is still there.
//   node tools/play/v1120-after.mjs [--phone] [--shots D:/yakinake-stages/1120/after]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, lookAt, frames, tp, log, p } = T;
const sayLog = () => G("((g.ui.sayLine && g.ui.sayLine.log) || []).map((e) => (typeof e === 'string' ? e : e.text || e.html || '')).join(' ') + ' ' + ((document.getElementById('say') || {}).textContent || '')");
const through = async (n = 8) => { for (let i = 0; i < n; i++) { const hit = await p.eval("(() => { const b = [...document.querySelectorAll('.wm-win button, .gf-talk button, .win-foot button')].find((b) => !b.classList.contains('sg-btn') && b.getClientRects().length && /^(次へ|続ける|閉じる|わかった|OK)$/.test(b.textContent.trim())); if (!b) return 0; b.click(); return 1; })()"); if (!hit) return; await sleep(300); } };
const S_DONE = ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'];
try {
  await T.start(false);   // not ?qa: the death card waits for 再開 as it does for a player
  // ---- the padlock
  await T.toStage('L4', S_DONE); await sleep(1200); await T.blockGo(); await sleep(2000); await T.dismiss();
  expect(JSON.stringify(await G('y.padlock()')) === JSON.stringify({ shut: true, open: false }), 'the storeroom door: bar and padlock on it');
  const prompt = await G("(() => { const d = g.world.doors.get('D_MART_K'); return g.ext && d ? (g.world.doors.get('D_MART_K').locked() ? 'locked' : 'open') : null; })()");
  log('D_MART_K', prompt);
  await G("(y.liveZombies().forEach((L) => L.alive && /^S_M/.test(L.room) && L.z.kill()), 1)");
  for (let i = 0; i < 4; i++) { await through(); await T.dismiss(); await sleep(500); }
  await tp(67.6, 13.5, 0); await lookAt(68.6, 1.0, 16); await frames(6); await T.dismiss();
  await shot('storeroom_padlock_from_the_door');
  // 1.12.1: the bulb is a real light near the door, and never quite out far from it (a light going to 0 and back rebuilt every shader: the
  // phone's street stalled for seconds)
  const near = await G('y.padlockLight()'); await tp(40, 3.6, 0); await frames(4); const far = await G('y.padlockLight()');
  expect(near > 1.5 && far > 0 && far < 0.01, `the storeroom bulb lights for real near (${near}), stays barely on far (${far})`);
  await tp(67.6, 13.5, 0);
  await G("(g.completeTask('T_MARTLOCK', { quiet: true, noSave: true }), 1)"); await sleep(1200); await T.dismiss();
  expect(JSON.stringify(await G('y.padlock()')) === JSON.stringify({ shut: false, open: true }), 'opened: the padlock hangs open, the bar leans on the wall');
  await through(); await T.dismiss(); await frames(4); await shot('storeroom_padlock_open');
  // ---- the aftermath: 権藤 killed at the mart, 仁科 comes back behind the station and falls
  await G("(y.slay('gondo'), 1)"); await sleep(2800); await T.dismiss();
  expect(await G("y.flags['revenge:nishina'] === 'wait'"), '仁科 runs (revenge:nishina = wait)');
  await T.toStage('L5', ['T_CULT', 'T_ROPE']); await sleep(1200); await T.blockGo(); await sleep(2500); await T.dismiss();
  await G("(y.liveZombies().forEach((L) => L.alive && L.z.kill()), y.hp = 100, 1)");
  await tp(124, 8, 0); await sleep(500); await G("(y.revengeMeet('nishina'), 1)"); await sleep(1500);
  await G("(y.killedN = 0, y.on('person:killed', (e) => { if (e.id === 'nishina') y.killedN++; }), y.hp = 100, y.slay('nishina'), 1)");
  const t0 = Date.now(); let first = false, second = false;
  while (Date.now() - t0 < 26000 && !(first && second)) { await sleep(500); const s = await sayLog(); first = first || /エプロンの紐/.test(s); second = second || /店長の仇。それだけ/.test(s); await G('(y.hp = 100, 1)'); await through(); await T.dismiss(); }
  expect((await G('y.killedN')) === 1, `he is killed once (person:killed ${await G('y.killedN')})`);
  if (!(first && second)) log('say log', (await sayLog()).slice(-400), JSON.stringify(await G('({ held: (g.sayHold || []).map((f) => { try { return !!f(); } catch (e) { return "err"; } }), wm: !!(g.wm && g.wm.isOpen), ui: !!(g.ui && g.ui.open) })')));
  expect(first && second, `two thoughts after he falls (${first}, ${second})`);
  const k = await G("(() => { const b = y.keepsakeOf('nishina'); return b ? { x: b.position.x, z: b.position.z, marked: !!b.parent } : null; })()");
  expect(!!k, `something of his on the body to look at (${JSON.stringify(k)})`);
  if (k) {
    await through(); await tp(k.x - 1.4, k.z, Math.PI / 2); await lookAt(k.x, 0.3, k.z); await frames(6);
    await shot('nishina_keepsake_marked');
    // back from a death before it is read: still there
    await G("(() => { const c = y.ctx.camera.position; g.checkpoint = { x: c.x, z: c.z, yaw: g.fp.yaw, floor: 0 }; y.writeLog(); return 1; })()");
    await G("(y.hurt(999, { reason: 'bitten' }), 1)"); await sleep(1800);
    await p.waitFor("[...document.querySelectorAll('button')].some((b) => b.offsetParent && /再開/.test(b.textContent))", 15000);
    await p.eval("[...document.querySelectorAll('button')].find((b) => b.offsetParent && /再開/.test(b.textContent)).click()");
    await sleep(1500); await T.blockGo(); await p.waitFor('__game.state.started', 30000); await sleep(2500); await T.dismiss();
    expect(await G("!!y.keepsakeOf('nishina')"), 'back from a death, the keepsake is still on him');
    await G("(() => { const b = y.keepsakeOf('nishina'); g.useInteract(b.userData.interact); return 1; })()"); await sleep(900);
    const win = await p.eval("(() => { const w = document.querySelector('.wm-win'); return w ? w.textContent : ''; })()");
    expect(/シフト表/.test(win) && /権藤/.test(win), `[E]: his paper opens in its own window (${win.slice(0, 60)})`);
    await shot('nishina_keepsake_read');
    await p.eval("(() => { const b = document.querySelector('.gf-doc-read'); if (b) b.click(); return 1; })()"); await sleep(1600);
    let after = ''; for (let i = 0; i < 16 && !/親子みたい/.test(after); i++) { await sleep(500); await through(); after = await sayLog(); }
    if (!/親子みたい/.test(after)) log('after read', after.slice(-300), JSON.stringify(await G('({ wm: !!(g.wm && g.wm.isOpen), journal: (g.state.journal || g.state.notes || []).slice(-2) })')));
    expect(/親子みたい/.test(after), 'after it, a thought (kept in 手帳)');
    expect(await G("!y.keepsakeOf('nishina') && y.flags['revenge:nishina:kept'] === true"), 'read: gone from the body, remembered');
    const end = await G("y.revengeEpilogue()");
    expect(/シフト表/.test(end), `the ending names it (${end.trim().slice(0, 80)})`);
  }
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
