#!/usr/bin/env node
// 1.12.1 (director 1.12.0: 「敵が別の開いた戸から回り込む動きは全体では見ていない」): a shut door with another way round. The bodies are not
// made to try their moves here: woken and after the player, they find their own way. Where the map has a loop (the mart: its front, the
// food court, the storeroom, the arcade, the back room - five doors, 36 m round), one door is shut and the rest stand open; the player waits
// inside, the bodies start on the other side of the shut door. Every room a body passes into must be joined to the last one by an open
// door (never the shut one), no blow lands while it is not in reach, and it does come round (the door is a wall, not a hiding place
// that ends the hunt). Both ways round the mart's front, and the back-room door.
//   node tools/play/v1121-around.mjs [--phone] [--sec 45] [--shots D:/yakinake-stages/1121/around]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const SEC = Number(arg('--sec', 120));
const root = path.join(import.meta.dirname, '..', '..');
const plan = JSON.parse(fs.readFileSync(path.join(root, 'data/plan.json'), 'utf8'));
const LOOP = ['D_MART_F', 'D_MFOOD_O', 'D_MSTOCK', 'D_MART_K', 'D_MART_B', 'D_MBACK'];
const S_DONE = ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'];
// [the shut door, the player's room and place, where the bodies start]
const CASES = [
  { shut: 'D_MART_F', player: ['S_MART', 62, 7.6], start: ['S_ODORI', 62, 3.8] },
  { shut: 'D_MART_F', player: ['S_ODORI', 62, 3.4], start: ['S_MART', 62, 8.0] },
  { shut: 'D_MBACK', player: ['S_MBACK', null, null], start: ['S_MART', null, null] },
];
const T = await open({ phone: args.includes('--phone'), shots: arg('--shots', null) });
const { G, expect, shot, tp, lookAt, frames, log } = T;
try {
  await T.start(true);
  await T.toStage('L4', S_DONE); await T.blockGo(); await T.dismiss();
  // past the mart's talk (権藤 no longer holds the back way shut) and its lock: the loop stands as the player later finds it
  await G("(y.flags['mart:open'] = true, y.flags['dead:gondo'] = true, y.flags['dead:nishina'] = true, 1)");   // the mart left (its people would shut their doors from inside: js/ext/story.js yk-shelter)   // the back way opens once the mart is settled with
  for (const t of ['T_GONDO', 'T_MARTLOCK']) { await G(`(g.completeTask(${JSON.stringify(t)}, { quiet: true, noSave: true }), 1)`); await T.dismiss(); }
  await G("(y.onHurt = [], y.on('hurt', (e) => y.onHurt.push(e)), y.trail = {}, 1)");
  // the mart's people stay out of it (they would fight the bodies)
  await G("(() => { for (const id of ['gondo', 'nishina']) if (y.person(id)) y.showPerson(id, false); return 1; })()");
  // (D_KAIDAN: the hospital's stair hall - the flight fills it and is taken with [E] at its foot; no body walks it)
  // every doorway is clear: what stands in a door's gap or just before it (a station's box, a prop) leaves a way a body (0.56 m) gets through, with 0.2 m to spare
  const blocked = await G(`(() => { const out = []; for (const d of g.data.plan.doors) { if (d.x == null || d.kind === 'stairs' || d.id === 'D_KAIDAN') continue; const R = g.data.plan.rooms.find((r) => r.id === d.a); if (!R) continue;
    const onX = Math.abs(d.x - R.x) < 0.05 || Math.abs(d.x - (R.x + R.w)) < 0.05, half = (d.width || 1.4) / 2, y0 = g.world.floorY((R.floor) || 0);
    const c0 = onX ? d.z : d.x, dep = onX ? d.x : d.z, cuts = [], who = [];
    for (const c of g.world.colliders) { if (c.off || !c.box || c.door || c.box.min.y > y0 + 1.6 || c.box.max.y < y0 + 0.2) continue; const b = c.box;
      if (Math.min(b.max.x - b.min.x, b.max.z - b.min.z) < 0.25 && !c.station) continue;   // a wall, a frame, a pane
      const l0 = onX ? b.min.z : b.min.x, l1 = onX ? b.max.z : b.max.x, d0 = onX ? b.min.x : b.min.z, d1 = onX ? b.max.x : b.max.z;
      if (d1 < dep - 0.8 || d0 > dep + 0.8 || l1 < c0 - half || l0 > c0 + half) continue;
      cuts.push([l0 - 0.28, l1 + 0.28]); who.push((c.station || c.name || (c.mesh && c.mesh.name) || (c.obj && c.obj.name) || Object.keys(c).join('/')) + '[' + [b.min.x, b.min.z, b.max.x, b.max.z].map((v) => v.toFixed(2)).join(',') + ']'); }
    if (!cuts.length) continue;
    // where a body's middle (0.28 m round) can pass: the gap less a body's half on each side, less each thing grown by the same
    cuts.sort((a, b) => a[0] - b[0]); const g0 = c0 - half + 0.28, g1 = c0 + half - 0.28; let at = g0, best = 0; for (const [a, b] of cuts) { best = Math.max(best, Math.min(a, g1) - at); at = Math.max(at, b); } best = Math.max(best, g1 - at);
    if (best < 0.2) out.push(d.id + ':' + who.join('+') + ' free ' + Math.max(0, best + 0.56).toFixed(2) + ' m'); }
    return out; })()`);
  expect(!blocked.length, `no doorway is shut by a thing standing in it (${blocked.join(' ') || 'none'})`);
  const doorPos = (id) => plan.doors.find((d) => d.id === id);
  let n = 0;
  for (const C of (args.includes('--check-only') ? [] : CASES)) {
    const D = doorPos(C.shut);
    const roomC = (id) => { const r = plan.rooms.find((q) => q.id === id); return [r.x + r.w / 2, r.z + r.d / 2]; };
    const pl = C.player[1] != null ? [C.player[1], C.player[2]] : ((c) => [c[0] + Math.sign(c[0] - D.x) * 0.0 + (c[0] - D.x) * 0.5, c[1] + (c[1] - D.z) * 0.5])(roomC(C.player[0]));
    const st = C.start[1] != null ? [C.start[1], C.start[2]] : ((c) => [D.x + (c[0] - D.x) * 0.35, D.z + (c[1] - D.z) * 0.35])(roomC(C.start[0]));
    // the loop: this door shut, the others open (a lock set aside for the test)
    await G(`(() => { for (const id of ${JSON.stringify(LOOP)}) { const d = g.world.doors.get(id); if (!d) continue; const shut = id === ${JSON.stringify(C.shut)};
      if (shut && d.isOpen) d.close(); if (!shut && !d.isOpen) { const l = d.locked; d.locked = () => false; d.open(); d.locked = l; }
      const i = g.state.doors.indexOf(id); if (shut && i >= 0) g.state.doors.splice(i, 1); if (!shut && i < 0) g.state.doors.push(id); d.snap && d.snap(); }
      y.liveZombies().forEach((L) => L.alive && L.z.kill()); return 1; })()`);
    await tp(pl[0], pl[1], 0, 0); await lookAt(D.x, 1.2, D.z);
    const kinds = await G("(() => { const L = y.loadedPatterns(), pick = (a) => a.find((q) => L.includes(q)); return [pick(['runner', 'jogger', 'schoolboy']) || L[0], pick(['salaryman', 'office-woman', 'clerk']) || L[0]]; })()");
    const ids = kinds.map(() => `AR${++n}`);
    for (let i = 0; i < ids.length; i++) await G(`(y.extraZombie({ id: ${JSON.stringify(ids[i])}, p: ${JSON.stringify(kinds[i])}, room: ${JSON.stringify(C.start[0])}, floor: 0, x: ${st[0] + i * 0.5}, z: ${st[1]}, yaw: 0 }), 1)`);
    await G(`(y.onHurt.length = 0, y.hp = 100, y.trail = Object.fromEntries(${JSON.stringify(ids)}.map((id) => [id, []])), 1)`);
    const t0 = Date.now(); let arrived = null;
    while (Date.now() - t0 < SEC * 1000) {
      const s = await G(`(() => { const out = {}; for (const id of ${JSON.stringify(ids)}) { const L = y.liveZombies().find((q) => q.def.id === id); if (!L || !L.alive) continue; L.alert = 30; const t = y.trail[id]; if (t[t.length - 1] !== L.room) t.push(L.room); out[id] = L.room; } y.hp = 100; y.dead = false; return out; })()`);
      if (!arrived && Object.values(s).includes(C.player[0])) { arrived = Math.round((Date.now() - t0) / 100) / 10; await frames(3); await shot(`around_${C.shut}_${C.player[0]}_arrived`); }
      if (arrived && Date.now() - t0 > arrived * 1000 + 3000) break;
      await sleep(200);
    }
    const r = await G(`({ trail: y.trail, hurt: y.onHurt.filter((e) => e.by), open: ${JSON.stringify(LOOP)}.filter((id) => g.world.doors.get(id) && g.world.doors.get(id).isOpen) })`);
    // every step from room to room went through an open door of the loop, never the shut one
    const joined = (a, b) => plan.doors.filter((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
    const bad = [];
    for (const [id, t] of Object.entries(r.trail)) for (let i = 1; i < t.length; i++) { const ds = joined(t[i - 1], t[i]); if (!ds.length || ds.every((d) => d.id === C.shut || (LOOP.includes(d.id) && !r.open.includes(d.id)))) bad.push(`${id} ${t[i - 1]}->${t[i]}`); }
    log(C.shut, C.start[0], '->', C.player[0], JSON.stringify(r.trail), 'arrived', arrived);
    expect(!bad.length, `${C.shut} shut, ${C.start[0]} -> ${C.player[0]}: every step through an open door (${bad.join(' ') || 'ok'})`);
    expect(!!arrived, `${C.shut} shut: they came round the other way (${arrived} s; ${JSON.stringify(r.trail)})`);
    const early = r.hurt.filter((e) => !arrived);
    expect(!early.length, `${C.shut} shut: no blow before they came round (${early.length})`);
    await G('(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)');
  }
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
