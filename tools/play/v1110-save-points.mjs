#!/usr/bin/env node
// 1.11.0 (2026-11-28 #15 「セーブから再開した時は全ての進捗やアイテムの取得情報や手持ちアイテムなどもセーブ時と同じに」): the save round trip at
// many points of the route, not one. At each point: write the 当直日誌, take a print of everything (tasks, flags, doors, pickups, loot,
// the case and the weapon in the hand, the hp, the dead and the living, the people and the runaways, the revenge, the holes), change all of
// it (a task, a killing, a pickup, the hp, the weapon, a door, a flag), die, press 再開 and take the print again: it must be the same. The
// log carries its version tag (v 2 and the game's version).
//   node tools/play/v1110-save-points.mjs [--phone] [--shots D:/yakinake-stages/1110/save-points]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, tp, frames, log, p } = T;
const PRINT = `(() => {
  const W = g.world, srt = (a) => [...a].sort();
  return {
    tasks: srt(g.state.tasks), inv: srt(g.state.inv), docs: srt(g.state.docsRead || []),
    flags: srt(Object.keys(y.flags).filter((k) => y.flags[k]).map((k) => k + '=' + y.flags[k])),
    doorsOpen: srt([...W.doors].filter(([, d]) => d.mesh && !d.barrier && d.isOpen).map(([id]) => id)),
    doorsState: srt(g.state.doors),
    taken: srt(g.takenPickups()),
    loot: srt(W.group.children.filter((o) => /^loot:/.test(o.name) && o.parent).map((o) => o.name)),
    caseItems: srt(y.case.items.map((i) => i.id + ':' + i.n + '@' + i.x + ',' + i.y + (i.loaded != null ? ':L' + i.loaded : ''))),
    store: srt(y.case.store.map((i) => i.id + ':' + i.n)),
    bag: y.case.bag, held: (y.held().it || { id: 'hands' }).id,
    hp: Math.round(y.hp),
    killed: srt(y.killed),
    people: srt([...y.people].map(([id, q]) => id + ':' + q.mode + (q.hidden ? ':hid' : '') + (q.ok ? ':ok' : ''))),
    dead: srt(Object.keys(y.flags).filter((k) => /^dead:/.test(k) && y.flags[k])),
    holes: y.impactStats().holes,
    level: g.prog.level && g.prog.level.id,
  };
})()`;
const writeLog = () => G("(() => { const c = y.ctx.camera.position; g.checkpoint = { x: c.x, z: c.z, yaw: g.fp.yaw, floor: g.floor || 0 }; y.writeLog(); return 1; })()");
const dieAndBack = async () => {
  await G("(y.hurt(999, { reason: 'bitten' }), 1)"); await sleep(1500);
  await p.waitFor("[...document.querySelectorAll('button')].some((b) => b.offsetParent && b.textContent.trim() === '再開')", 15000);
  await p.eval("[...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.trim() === '再開').click()");
  await sleep(1500); await T.blockGo(); await p.waitFor('__game.state.started', 30000); await sleep(1500);
};
// the points: a stage, the tasks done before it, where the log is written, what is changed after it
const POINTS = [
  { id: 'hospital', stage: 'L2', done: ['T_CART', 'T_TOOLBOX', 'T_POWER'], at: [5.2, 3.9], next: 'T_CHISATO', slay: 'genzo' },
  { id: 'street', stage: 'L4', done: ['T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'], at: [56, 6.4], next: 'T_GONDO', slay: 'nishina' },
  { id: 'mart-after', stage: 'L4', done: ['T_GONDO'], at: [56, 6.4], pre: "y.slay('gondo')", next: 'T_MARTLOCK', slay: 'taeko' },
  { id: 'police', stage: 'L5', done: ['T_MARTLOCK', 'T_CULT', 'T_ROPE'], at: [121.7, 11.0], next: 'T_KATA', slay: 'katagiri' },
  { id: 'tower', stage: 'L7', done: ['T_KATA', 'T_GEN', 'T_TSU', 'T_TAPE', 'T_SHIRYO', 'T_BUKI', 'T_RACK'], at: [140, 10], next: null, slay: 'noguchi' },
];
try {
  await T.start(false);   // not ?qa: the death card waits for 再開 as it does for a player
  for (const P of POINTS) {
    await T.toStage(P.stage, P.done);
    await sleep(1200); await T.blockGo(); await sleep(1800); await T.dismiss();
    if (P.pre) { await G(`(${P.pre}, 1)`); await sleep(2600); await T.dismiss(); }
    await tp(P.at[0], P.at[1], 0); await frames(4);
    await G("(y.hp = 73, y.hud && y.hud(), 1)");
    await writeLog(); await sleep(300);
    const tag = await G("(() => { const l = y.logSave(); return l ? { v: l.v, game: l.game, want: y.manifest.version } : null; })()");
    expect(tag && tag.v === 2 && tag.game === tag.want, `${P.id}: the log carries its version tag (${JSON.stringify(tag)})`);
    const before = await G(PRINT);
    await shot(`${P.id}_at_the_save`);
    // ---- after the save: change everything
    await G(`(() => {
      if (${JSON.stringify(P.next)}) g.completeTask(${JSON.stringify(P.next)}, { quiet: true, noSave: true });
      y.slay(${JSON.stringify(P.slay)});
      y.hp = 21;
      y.case.add('bandage', 2); y.case.add('nails', 7);
      const w = y.case.items.find((i) => i.uid !== y.equip && ['pipe', 'scalpel', 'crowbar', 'pistol', 'bat'].includes(i.id)); if (w) y.equipUid(w.uid, { quiet: true }); else y.equip = null;
      const d = [...g.world.doors.values()].find((d) => d.mesh && !d.barrier && !d.isOpen && !d.locked); if (d && d.open()) { g.state.doors.push(d.id); d.snap && d.snap(); }
      y.liveZombies().filter((L) => L.alive).slice(0, 2).forEach((L) => L.z.kill());
      y.flags['test:after:${P.id}'] = true;
      return 1;
    })()`);
    await G("(() => { const m = g.world.group.children.find((o) => /^loot:/.test(o.name) && o.parent); if (m) g.useInteract(m.userData.interact); return 1; })()");
    await T.dismiss(); await sleep(900);
    const after = await G(PRINT);
    const changed = Object.keys(before).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    expect(changed.length >= 5, `${P.id}: the world changed after the save (${changed.join(', ')})`);
    await dieAndBack();
    const back = await G(PRINT);
    // the body is whole again after a death (the one thing that is not as it was: a low hp kept would start a run of deaths)
    expect(back.hp === 100, `${P.id}: back from a death the body is whole (hp ${back.hp})`);
    const diff = Object.keys(before).filter((k) => k !== 'hp' && JSON.stringify(before[k]) !== JSON.stringify(back[k]));
    expect(!diff.length, `${P.id}: back at the save, everything as it was${diff.length ? ` - differs: ${diff.map((k) => `${k} (save ${JSON.stringify(before[k]).slice(0, 140)} / now ${JSON.stringify(back[k]).slice(0, 140)})`).join('; ')}` : ''}`);
    await T.dismiss(); await shot(`${P.id}_back`);
    log(P.id, 'ok', JSON.stringify({ tasks: back.tasks.length, flags: back.flags.length, hp: back.hp, held: back.held, dead: back.dead }));
  }
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
