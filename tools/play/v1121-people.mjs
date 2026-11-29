#!/usr/bin/env node
// 1.12.1 (director 1.12.0: 「しゃがんだ人への上からの弾がほぼ頭判定になる」): the part a round hits on a person is where it passes the body's
// middle, not where it enters the box. 権藤, crouched in cover, shot from 1.6 m away at the belly: the chest. At the head: the head.
// And no one dies from standing: a blow far over the giving-up line leaves a person down (「やめて」), not dead; a round at one who is down
// (after the question) kills.
//   node tools/play/v1121-people.mjs [--phone] [--shots D:/yakinake-stages/1121/people]
import { open } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const T = await open({ phone: args.includes('--phone'), shots: arg('--shots', null) });
const { G, expect, shot, tp, lookAt, frames, p } = T;
const S_DONE = ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'];
try {
  await T.start(true);
  await T.toStage('L4', S_DONE); await T.blockGo(); await T.dismiss();
  await G("(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)");
  // the ray test, in the page: a round from the player's eye to a height on the person
  await p.eval("import('/vendor/three/build/three.module.min.js').then((m) => { window.__T3 = m; return 1; })");
  const partAt = (frac) => G(`(() => { const q = y.person('gondo'); const t = y.peopleTargets().find((x) => x.id === 'gondo'); if (!q || !t) return null;
    const o = q.f.root.position, c = g.camera.position, h = q.cover && q.cover.down ? q.P.h * 0.58 : q.P.h, aim = new window.__T3.Vector3(o.x, o.y + h * ${frac}, o.z);
    const r = new window.__T3.Ray(c.clone(), aim.clone().sub(c).normalize()); const res = t.raycast(r); return res ? res.part : 'miss'; })()`);
  const g0 = await G("(() => { const q = y.person('gondo'); if (!q) return null; q.ok = true; q.cover = { down: true }; const o = q.f.root.position; return [o.x, o.y, o.z]; })()");
  expect(!!g0, '権藤 is in the mart');
  if (g0) {
    await tp(g0[0] + 1.6, g0[2], -Math.PI / 2, 0); await lookAt(g0[0], g0[1] + 0.6, g0[2]); await frames(4);
    const belly = await partAt(0.45), low = await partAt(0.3), head = await partAt(0.92);
    expect(belly === 'chest' && low === 'chest', `crouched, shot from above at the belly: the chest (0.45 h ${belly}, 0.3 h ${low})`);
    expect(head === 'head', `crouched, at the head: the head (${head})`);
    await shot('gondo_crouched_from_above');
    // standing: the same
    await G("(y.person('gondo').cover = null, 1)");
    expect((await partAt(0.5)) === 'chest' && (await partAt(0.94)) === 'head', 'standing: the chest is the chest, the head the head');
    // a blow far over the line: down, not dead
    await G("(y.onKilled = [], y.on('person:killed', (e) => y.onKilled.push(e.id)), 1)");
    await G("(y.fight(['gondo']), 1)");   // fighting already (the first hit on one who is not turns him, and he starts whole)
    const r = await G("(() => { const t = y.peopleTargets().find((x) => x.id === 'gondo'); t.hit('head', 400); const q = y.person('gondo'); return { mode: q.mode, hp: q.hp, killed: y.onKilled.length }; })()");
    expect(r.mode === 'down' && r.hp > 0 && r.killed === 0, `one huge hit on 権藤 standing: he gives up, he does not die (${JSON.stringify(r)})`);
    await frames(6); await shot('gondo_down_not_dead');
    // at one who is down, after the question: dead
    const k = await G("(() => { const q = y.person('gondo'); q.okDown = true; const t = y.peopleTargets().find((x) => x.id === 'gondo'); t.hit('chest', 400); return { mode: q.mode, killed: y.onKilled.length }; })()");
    expect(k.killed === 1, `a round at him down (after the question) kills (${JSON.stringify(k)})`);
  }
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
