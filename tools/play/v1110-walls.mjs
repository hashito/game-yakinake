#!/usr/bin/env node
// 1.11.0 (2026-11-28 #12 「壁貫通で攻撃してくるのは無しにしてください」): no blow, grab, spit, spew or thrown thing reaches the player through a wall,
// a shut door, a pane of glass or a tall solid thing. For each kind a body is put on the far side (about 1.2 m away, close enough to reach in
// open space) and made to strike, rake, spew and throw; the player must not be hurt. The same moves in the open must land (so the test is
// not passing because nothing lands at all).
//   node tools/play/v1110-walls.mjs [--phone] [--shots D:/yakinake-stages/1110/walls]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, lookAt, frames, tp, log } = T;

// a spot on each side of a thin collider: { px, pz } for the player, { zx, zz } for the body, both 0.6 m off its faces
const FIND = `(() => {
  const W = g.world, out = {}, C = W.colliders.filter((c) => !c.off && c.box);
  const across = (b, gap = 0.6) => {
    const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    return sx < sz ? { px: b.max.x + gap, pz: cz, zx: b.min.x - gap, zz: cz } : { px: cx, pz: b.max.z + gap, zx: cx, zz: b.min.z - gap };
  };
  const ground = (b) => Math.abs(b.min.y - W.floorY(0)) < 0.15;
  const free = (x, z) => !C.some((c) => x > c.box.min.x - 0.25 && x < c.box.max.x + 0.25 && z > c.box.min.z - 0.25 && z < c.box.max.z + 0.25 && c.box.max.y > 0.3 && c.box.min.y < 1.8);
  const ok = (s) => free(s.px, s.pz) && free(s.zx, s.zz) && y.roomAtP(s.px, s.pz, 0) && y.roomAtP(s.zx, s.zz, 0);
  // a plain wall: the nurse station's corridor wall
  { const c = C.find((c) => Math.abs(c.box.min.x - 10.7) < 0.01 && Math.abs(c.box.min.z - 4.92) < 0.01); if (c) out.wall = { ...across(c.box), x0: 12.3 }; if (out.wall) { out.wall.px = 12.3; out.wall.zx = 12.3; } }
  // a shut door
  { const d = W.doors.get('D_NS'); if (d && d.isOpen) { d.close(); d.snap && d.snap(); } if (d) out.door = across(d.col.box); }
  // glass: a shut door with a pane of glass in it (the panes of this game are in the doors; the smashed shop fronts are open). The panes
  // are found as js/ext/impacts.js finds them (see-through, under half opaque), then the door whose leaf they stand in
  { const panes = []; W.group.traverse((o) => { const m = o.material; if (o.isMesh && o.visible !== false && m && m.transparent && m.opacity < 0.5 && m.roughness != null) panes.push(new y.ctx.THREE.Box3().setFromObject(o).getCenter(new y.ctx.THREE.Vector3())); });
    out.panes = panes.length;
    for (const [id, d] of W.doors) {
      if (out.glass || id === 'D_NS' || !d.col || d.barrier || !ground(d.col.box)) continue;
      const bx = d.col.box.clone().expandByScalar(0.35);
      if (!panes.some((c) => bx.containsPoint(c))) continue;
      if (d.isOpen) { d.close(); d.snap && d.snap(); }
      const s = across(d.col.box); if (ok(s)) out.glass = { ...s, door: id };
    } }
  // a tall solid thing (a shelf, a locker): a collider taller than 1.5 m and under 1.3 m across both ways
  for (const c of C) {
    if (out.prop) break;
    const b = c.box; if (!ground(b) || b.max.y - b.min.y < 1.5 || b.max.x - b.min.x > 1.3 || b.max.z - b.min.z > 1.3 || b.max.x - b.min.x < 0.25 || b.max.z - b.min.z < 0.25) continue;
    const s = across(b, 0.55); if (ok(s)) out.prop = { ...s, size: [+(b.max.x - b.min.x).toFixed(2), +(b.max.y - b.min.y).toFixed(2), +(b.max.z - b.min.z).toFixed(2)] };
  }
  return out;
})()`;

try {
  await T.start();
  await G("y.ensurePatterns(['salaryman'])"); await sleep(400);
  const spots = await G(FIND);
  log('spots', JSON.stringify(spots));
  for (const k of ['wall', 'door', 'glass', 'prop']) expect(!!spots[k], `found a ${k} to test across`);
  // the open: the same distance with nothing between (the corridor)
  spots.open = { px: 12.3, pz: 6.9, zx: 12.3, zz: 5.7 };

  let n = 0;
  const trial = async (kind, s, move) => {
    const id = `TW_${kind}_${move}_${++n}`;
    const yaw = Math.atan2(s.px - s.zx, s.pz - s.zz);
    await G(`(() => { y.liveZombies().forEach((L) => L.alive && L.z.kill()); y.emit('healed', {}); y.hp = 100; y.extraZombie({ id: '${id}', p: 'salaryman', room: (y.roomAtP(${s.zx}, ${s.zz}, 0) || y.roomAtP(${s.px}, ${s.pz}, 0)).id, x: ${s.zx}, z: ${s.zz}, yaw: ${yaw} }); return 1; })()`);
    await tp(s.px, s.pz, yaw + Math.PI); await sleep(300);
    await lookAt(s.zx, 1.3, s.zz); await frames(2);
    const b0 = await G('y.wallBlocked || 0'), w0 = await G('y.wallStops || 0');
    await G("(window.__hurts = [], window.__hurtHook || (y.on('hurt', (e) => window.__hurts.push(e.reason + ':' + Math.round(e.dmg))), window.__hurtHook = 1), 1)");
    if (move === 'bite') await G(`(() => { const L = y.liveZombies().find((q) => q.def.id === '${id}'); y.hurt(18, { reason: 'bitten', by: L }); return 1; })()`);
    else await G(`y.forceMove('${id}', '${move}')`);
    await sleep(move === 'throw' ? 2800 : move === 'bite' ? 200 : 1900);
    const hp = await G('Math.round(y.hp)'), b1 = await G('y.wallBlocked || 0'), w1 = await G('y.wallStops || 0');
    if (kind !== 'open' && n % 5 === 1) await shot(`${kind}_${move}`);
    for (let i = 0; i < 8 && (await G('!!y.grabbed()')); i++) { await T.key('KeyV'); await sleep(120); await T.key('KeyV', 'keyup'); await sleep(150); }
    return { hp, blocked: b1 - b0, stopped: w1 - w0, hurts: (await G('window.__hurts.join()')) };
  };
  const MOVES = ['bite', 'swipe', 'rake', 'vomit', 'throw'];
  for (const kind of ['wall', 'door', 'glass', 'prop']) {
    const s = spots[kind]; if (!s) continue;
    for (const mv of MOVES) {
      const r = await trial(kind, mv === 'throw' ? { ...s, zx: s.zx + (s.zx - s.px) * 2.5, zz: s.zz + (s.zz - s.pz) * 2.5 } : s, mv);
      expect(r.hp === 100, `${kind}: ${mv} does not reach through (hp ${r.hp}, blocked ${r.blocked}, stopped in flight ${r.stopped}${r.hurts ? ', hurt by ' + r.hurts : ''})`);
    }
  }
  for (const mv of MOVES) {
    const s = spots.open, r = await trial('open', mv === 'throw' ? { px: 12.3, pz: 6.5, zx: 7.8, zz: 6.5 } : s, mv);
    expect(r.hp < 100, `open space: ${mv} lands (hp ${r.hp})`);
  }
  await G("(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)");
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
