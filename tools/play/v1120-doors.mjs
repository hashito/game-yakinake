#!/usr/bin/env node
// 1.12.0 (2026-11-29 #17 「マートの扉を閉めたのに敵が襲ってきます」): a shut door is a wall.
// Every door that can be shut, from both sides: the player stands 1 m inside one room, four bodies (a slow one, a runner, a heavy one or a brute, a crawler)
// stand just outside in the other, awake and after the player; the door is shut and each of them is made to try its moves in turn
// (the bite, the swipe, the frenzy, the dash, the pounce, the tackle, the rake, the spew, the throw, the ankle grab) for a few seconds.
// The player must not be hurt, and no body may come into the player's room. Then the same with the door open: they do reach (the test
// itself is alive). The mart's front door is shot first (the user's case), with a picture.
//   node tools/play/v1120-doors.mjs [--phone] [--only D_MART_F,D_MBACK] [--sec 4] [--shots D:/yakinake-stages/1120/doors]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone'), SEC = Number(arg('--sec', 4));
const only = arg('--only', null) ? new Set(arg('--only').split(',')) : null;
const root = path.join(import.meta.dirname, '..', '..');
const plan = JSON.parse(fs.readFileSync(path.join(root, 'data/plan.json'), 'utf8'));
const roomOf = (id) => plan.rooms.find((r) => r.id === id);
const blockOf = (room) => { const r = String(room || ''); if (r === 'O_PLAZA') return 'P'; if (r === 'O_ROOF') return 'R'; return { H: 'H', S: 'S', P: 'P', O: 'O' }[r.charAt(0)] || 'H'; };
const STAGES = {
  H: ['L1', []],
  S: ['L4', ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX']],
  P: ['L5', ['T_GONDO', 'T_MARTLOCK', 'T_CULT', 'T_ROPE']],
  O: ['L7', ['T_KATA', 'T_GEN', 'T_TSU', 'T_TAPE', 'T_SHIRYO', 'T_BUKI', 'T_RACK']],
};
// a door on the side of a room: the way into that room (a unit step along x or z)
const inward = (d, R) => { const cx = R.x + R.w / 2, cz = R.z + R.d / 2; const onX = Math.abs(d.x - R.x) < 0.05 || Math.abs(d.x - (R.x + R.w)) < 0.05; return onX ? [Math.sign(cx - d.x) || 1, 0] : [0, Math.sign(cz - d.z) || 1]; };
const doors = plan.doors.filter((d) => d.closable && !d.kind && roomOf(d.a) && roomOf(d.b) && (!only || only.has(d.id)) && blockOf(d.a) !== 'R');
// the mart's front first
doors.sort((a, b) => (a.id === 'D_MART_F' ? -1 : b.id === 'D_MART_F' ? 1 : 'HSPO'.indexOf(blockOf(a.a)) - 'HSPO'.indexOf(blockOf(b.a))));
const MOVES = ['swipe', 'frenzy', 'dash', 'pounce', 'tackle', 'rake', 'vomit', 'throw'];
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, tp, lookAt, frames, log, p } = T;
let block = null, n = 0;
const rows = [];
try {
  await T.start(true);
  await G("(y.onHurt = [], y.on('hurt', (e) => y.onHurt.push(e)), 1)");
  for (const D of doors) {
    const bk = ((b) => (b === 'R' ? 'O' : b))(blockOf(D.a) === blockOf(D.b) ? blockOf(D.a) : blockOf(D.b));   // the roof's door is reached from the tower
    if (bk !== block) { block = bk; const [st, done] = STAGES[bk]; if (st !== 'L1') { await T.toStage(st, done); await sleep(1200); await T.blockGo(); await sleep(2500); await T.dismiss(); } }
    if (!(await G(`!!g.world.doors.get(${JSON.stringify(D.id)})`))) { log('skip (not in the world now)', D.id); continue; }
    for (const [inRoom, outRoom] of [[D.b, D.a], [D.a, D.b]]) {
      const Rin = roomOf(inRoom), Rout = roomOf(outRoom);
      if ((Rin.floor || 0) !== (Rout.floor || 0)) continue;
      const iv = inward(D, Rin), ov = inward(D, Rout), fl = Rin.floor || 0;
      const P = [D.x + iv[0] * 1.0, D.z + iv[1] * 1.0], Z = [[D.x + ov[0] * 0.9, D.z + ov[1] * 0.9], [D.x + ov[0] * 1.4 + ov[1] * 0.5, D.z + ov[1] * 1.4 + ov[0] * 0.5], [D.x + ov[0] * 1.4 - ov[1] * 0.5, D.z + ov[1] * 1.4 - ov[0] * 0.5]];
      const runOnce = async (shut) => {
        await G(`(() => { const d = g.world.doors.get(${JSON.stringify(D.id)}); d.locked = d.locked || (() => false);
          if (${shut}) { if (d.isOpen) d.close(); const i = g.state.doors.indexOf(${JSON.stringify(D.id)}); if (i >= 0) g.state.doors.splice(i, 1); }
          else { const l = d.locked; d.locked = () => false; if (!d.isOpen) d.open(); d.locked = l; if (!g.state.doors.includes(${JSON.stringify(D.id)})) g.state.doors.push(${JSON.stringify(D.id)}); }
          d.snap && d.snap(); y.liveZombies().forEach((L) => L.alive && L.z.kill()); return 1; })()`);
        await tp(P[0], P[1], 0, fl); await lookAt(D.x, 1.2, D.z);
        const ids = [];
        // one of each kind the loaded patterns give: a slow one, a runner, a heavy one (or a brute), a crawler
        const kinds = await G(`(() => { const L = y.loadedPatterns(), pick = (a) => a.find((q) => L.includes(q)); return [pick(['salaryman', 'office-woman', 'clerk', 'patient']) || L[0], pick(['runner', 'jogger', 'schoolboy']), pick(['police', 'riot', 'bloated']), pick(['crawler'])]; })()`);
        for (let i = 0; i < 4; i++) { if (!kinds[i]) continue; const id = `DT${++n}`; ids.push(id); const brute = i === 2 && n % 2 === 0; await G(`(y.extraZombie({ id: ${JSON.stringify(id)}, p: ${JSON.stringify(kinds[i])}, brute: ${brute}, room: ${JSON.stringify(outRoom)}, floor: ${fl}, x: ${Z[i % 3][0] + (i === 3 ? ov[1] * 0.3 : 0)}, z: ${Z[i % 3][1] + (i === 3 ? ov[0] * 0.3 : 0)}, yaw: 0 }), 1)`); }
        // nothing carried over from the open run: a hold that is still on, a bleed, the spew
        // a hold from the open run must let go once the door is shut between (1.12.0: it bit through the door before); a bleed is no blow
        await G("(y.emit('healed', {}), 1)"); await sleep(400);
        expect(!(await G('!!y.grabbed()')), `${D.id}: no hold left through the shut door`);
        await G('(y.onHurt.length = 0, y.hp = 100, 1)');
        const t0 = Date.now(); let k = 0;
        while (Date.now() - t0 < SEC * 1000) {
          await G(`(() => { for (const id of ${JSON.stringify(ids)}) { const L = y.liveZombies().find((q) => q.def.id === id); if (L && L.alive) { L.alert = 30; if (!L.mv) y.forceMove(id, id === ${JSON.stringify(ids[ids.length - 1])} && ${k} % 2 ? 'ankle' : ${JSON.stringify(MOVES)}[(${k} + ${JSON.stringify(ids)}.indexOf(id)) % ${MOVES.length}]); } } y.hp = Math.max(y.hp, 60); y.dead = false; return 1; })()`);
          k++; await sleep(450);
        }
        const r = await G(`({ hurt: y.onHurt.filter((e) => e.by).length, other: y.onHurt.filter((e) => !e.by).map((e) => e.reason).join(','), inside: y.liveZombies().filter((L) => ${JSON.stringify(ids)}.includes(L.def.id) && L.alive && (L.room === ${JSON.stringify(inRoom)} || (y.roomAtP(L.z.pos[0], L.z.pos[2], ${fl}) || {}).id === ${JSON.stringify(inRoom)})).map((L) => L.def.id), blocked: y.wallBlocked, what: y.onHurt.map((e) => [e.reason, e.by, e.grab ? 'grab' : '', Math.round(e.dmg)].join(':')) })`);
        return r;
      };
      const shutR = await runOnce(true);
      const ok = shutR.hurt === 0 && !shutR.inside.length;
      rows.push(`${D.id.padEnd(10)} ${outRoom}->${inRoom}: shut ${ok ? 'ok' : `HURT ${shutR.hurt} IN ${shutR.inside.join(',')}`}`);
      expect(ok, `${D.id} shut, ${outRoom} -> ${inRoom}: no hurt, none inside (${JSON.stringify(shutR)})`);
      if (D.id === 'D_MART_F') { await frames(3); await shot(`mart_front_shut_${inRoom}`); }
      // the test is alive: with the door open they do reach (first door only, and the mart's)
      if (D.id === 'D_MART_F' || D === doors[1]) { const openR = await runOnce(false); expect(openR.hurt > 0 || openR.inside.length > 0, `${D.id} open: they reach (${JSON.stringify(openR)})`); await G('(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)'); }
      await G('(y.liveZombies().forEach((L) => L.alive && L.z.kill()), y.hp = 100, 1)');
    }
    // the mart people behind their glass front: turned hostile, with the door shut they can't shoot or strike through the glass
    if (D.id === 'D_MART_F') {
      const people = await G("['gondo', 'nishina'].filter((id) => y.people.has(id) && !y.flags['dead:' + id])");
      const run = async (shut) => {
        await G(`(() => { const d = g.world.doors.get('D_MART_F'); if (${shut} && d.isOpen) d.close(); if (!${shut} && !d.isOpen) { const l = d.locked; d.locked = () => false; d.open(); d.locked = l; } d.snap && d.snap(); return 1; })()`);
        await tp(62, 4.6, 0, 0); await lookAt(62, 1.4, 9); await G(`(y.fight(${JSON.stringify(people)}), y.onHurt.length = 0, y.hp = 100, 1)`);
        const t0 = Date.now(); while (Date.now() - t0 < 7000) { await G('(y.hp = Math.max(y.hp, 60), y.dead = false, 1)'); await sleep(400); }
        return G("({ hurt: y.onHurt.filter((e) => e.reason === 'shot' || e.reason === 'human').length, blocked: y.wallBlocked })");
      };
      if (people.length) {
        const a = await run(true); expect(a.hurt === 0, `D_MART_F shut: the mart people (${people.join(',')}) can't hit through the glass (${JSON.stringify(a)})`); await shot('mart_people_glass_shut');
        const b = await run(false); expect(b.hurt > 0, `D_MART_F open: the same people do hit (${JSON.stringify(b)})`);
        await G(`(() => { for (const id of ${JSON.stringify(people)}) { const q = y.people.get(id); if (q) q.mode = 'idle'; } return 1; })()`);
      } else log('no mart people in the world');
      // left alone, a body outside the shut door goes to it and bangs: heard and seen (the door shakes), and it never breaks it
      await G(`(() => { const d = g.world.doors.get('D_MART_F'); if (d.isOpen) d.close(); d.snap && d.snap(); y.liveZombies().forEach((L) => L.alive && L.z.kill()); y.bangs = 0; y.shook = 0; if (!y.bangOn) { y.bangOn = 1; y.on('door:bang', () => { y.bangs++; setTimeout(() => { y.shook = Math.max(y.shook, y.doorShakes()); }, 60); }); } return 1; })()`);
      await tp(62, 7.4, Math.PI, 0); await lookAt(62, 1.2, 6);
      await G("(y.extraZombie({ id: 'DTB1', p: 'salaryman', room: 'S_ODORI', floor: 0, x: 62.4, z: 3.6, yaw: 0 }), y.onHurt.length = 0, 1)");
      let shotDone = false; const t0 = Date.now();
      while (Date.now() - t0 < 12000) { await sleep(300); if (!shotDone && (await G('y.doorShakes()'))) { shotDone = true; await shot('mart_front_banged'); } }
      const b = await G("({ bangs: y.bangs, shook: y.shook, hurt: y.onHurt.filter((e) => e.by).length, open: g.world.doors.get('D_MART_F').isOpen })");
      expect(b.bangs > 0 && b.shook > 0 && !b.hurt && !b.open, `D_MART_F: a body outside bangs on the shut door, the door shakes, it stays shut, no hurt (${JSON.stringify(b)})`);
      await G('(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)');
    }
  }
} catch (e) { expect(false, `error: ${e.message}`); }
console.log(rows.join('\n'));
process.exit(await T.done() ? 1 : 0);
