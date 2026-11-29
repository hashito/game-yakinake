#!/usr/bin/env node
// 1.11.0 (2026-11-28 #16 「重たいので軽くなる施策を考えて実装」): the lighter frame keeps the game as it was.
//   - still things are frozen, and one that code moves after it was frozen is drawn where it now is in that same frame (a frozen box is
//     moved: its world matrix follows before the draw; no frozen thing is ever out of its place)
//   - the automatic quality goes down when frames are slow (CPU 6x on the street) and each level sets what it says (draw distance, fog
//     factor, the flashlight's shadow), and back up when they are fast again; ?q=2 pins a level
//   - the zombies of a new stage are built a few a frame, the nearest first; all are there within two seconds
//   node tools/play/v1110-quality.mjs [--phone] [--shots D:/yakinake-stages/1110/quality]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, tp, log, p } = T;
const STREET = ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'];
try {
  await T.start(true);
  await sleep(3500);
  // ---- the freeze
  const st = await G('y.perfStats()');
  log('frozen', JSON.stringify(st));
  expect(st.frozenNow > 500, `still things are frozen (${st.frozenNow})`);
  const moved = await G(`(() => { let o = null; g.world.group.traverse((x) => { if (!o && x.isMesh && x.userData.ykFrozen && x.visible) o = x; }); if (!o) return null;
    const before = o.matrixWorld.elements[12]; o.position.x += 0.5; return { uuid: o.uuid, name: o.name || o.type, before }; })()`);
  await T.frames(2);
  const after = await G(`(() => { const o = g.scene.getObjectByProperty('uuid', ${JSON.stringify((moved && moved.uuid) || '')}); return o ? { auto: o.matrixAutoUpdate, x: o.matrixWorld.elements[12] } : null; })()`);
  log('moved', JSON.stringify(moved), JSON.stringify(after));
  expect(moved && after && after.auto === true && Math.abs(after.x - moved.before - 0.5) < 0.6, 'a frozen thing moved by code is woken and drawn where it is');
  expect(await G('y.freezeCheck()') === 0, 'no frozen thing is out of its place');
  // ---- the zombies of a new stage, a few a frame
  await T.toStage('L4', STREET);
  await sleep(1200); await T.blockGo(); await sleep(2500); await T.dismiss();
  expect(await G('y.zombiesPending()') === 0, `the street's zombies are all built (${await G('y.zombiesPending()')} left)`);
  await tp(69, 1, Math.PI / 2); await sleep(800);
  // ---- the automatic quality: slow frames -> down
  const L0 = await G("(() => { let sh = null; g.scene.traverse((o) => { if (o.isLight && o.castShadow) sh = (o.userData.ykShadow && o.userData.ykShadow.size) || o.shadow.mapSize.x; }); return { level: y.autoQuality.level, far: g.camera.far, fog: g.scene.fog && g.scene.fog.density, sh }; })()");
  log('before', JSON.stringify(L0));
  await G('(y.autoQuality.set(0, "test"), 1)');
  await p.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  for (let i = 0; i < 20 && (await G('y.autoQuality.level')) === 0; i++) await sleep(1000);
  await p.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const L1 = await G('({ level: y.autoQuality.level, avg: y.autoQuality.avg, log: y.autoQuality.log.slice(-2) })');
  log('slow', JSON.stringify(L1));
  expect(L1.level >= 1, `slow frames take the quality down (level ${L1.level}, ${L1.avg} ms)`);
  // each level sets what it says
  for (const lv of [2, 1, 0]) {
    await G(`(y.autoQuality.set(${lv}, 'test'), 1)`); await T.frames(3);
    const q = await G("(() => { let sh = null; g.scene.traverse((o) => { if (o.isLight && o.castShadow) sh = o.shadow.mapSize.x; }); return { far: g.camera.far, fog: g.scene.fog && +g.scene.fog.density.toFixed(4), sh }; })()");
    log(`level ${lv}`, JSON.stringify(q));
    const want = [{ far: 60, sh: 2048 }, { far: 46, sh: 1024 }, { far: 34, sh: 512 }][lv];
    want.sh = Math.min(want.sh, L0.sh || want.sh);   // a phone's tier starts at 1024
    expect(q.far === want.far && q.sh === want.sh, `level ${lv}: draw distance ${q.far} m, shadow ${q.sh}`);
    if (lv === 0) expect(Math.abs(q.fog - L0.fog / [1, 1.25, 1.6][L0.level]) < 1e-3, `level 0: the stage's own fog again (${q.fog})`);
    await shot(`street_q${lv}`);
  }
  // fast frames again -> up (12 s under 14 ms)
  await G('(y.autoQuality.set(1, "test"), 1)');
  for (let i = 0; i < 40 && (await G('y.autoQuality.level')) > 0; i++) await sleep(1000);
  const up = await G('({ level: y.autoQuality.level, avg: y.autoQuality.avg })');
  log('fast', JSON.stringify(up));
  expect(up.level === 0 || up.avg >= 14, `fast frames bring the quality back (level ${up.level}, ${up.avg} ms)`);
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
