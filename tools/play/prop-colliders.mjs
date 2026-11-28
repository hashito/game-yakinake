#!/usr/bin/env node
// 1.10.0 (2026-11-28 #5 「台車などモノの当たり判定がない場合がある」): every thing that stands on a floor with a body - furniture, the station
// parts (the crash cart, the toolbox, the safe...), the dressing of the rooms (carts, gurneys, boxes) - must stop the player: its footprint
// meets a collider (world.colliders, not switched off). Walks every block (each block's parts are built when it loads), lists what is
// solid-looking and has no collider under it, and fails on any. Small things (under 0.3 m across or under 0.35 m high), things on top of
// furniture, flat things (rugs, papers, decals), the pickups, doors, the zombies, the people and the effects are not asked.
//   node tools/play/prop-colliders.mjs [--json]
import { open, sleep } from './lib.mjs';

const T = await open({});
const { G, expect, log, p } = T;
const AUDIT = `(() => {
  const W = g.world, THREE = y.ctx.THREE, cam = g.camera.position;
  const cols = W.colliders.filter((c) => !c.off).map((c) => c.box);
  const skip = /^(loot|item|doc|door|zombie|person|yk-|gf-|mark|log:|station-mark|light|lamp|glint|sky|floor|ceiling|wall|rubble-glow|satake-sign|stairs:|ladder)/i;
  const out = [], seen = new Set(), bb = new THREE.Box3(), sz = new THREE.Vector3();
  const floors = new Set([0, 1, 2, 3, 4].map((f) => +W.floorY(f).toFixed(2)));
  const onFloor = (y) => [...floors].some((f) => Math.abs(y - f) < 0.12);
  const asked = (o) => {
    if (!o.visible || seen.has(o)) return false;
    for (let q = o; q; q = q.parent) { if (q.visible === false) return false; if (q.name && skip.test(q.name)) return false; if (q.userData && (q.userData.noCollide || q.userData.held || q.userData.fx)) return false; }
    return true;
  };
  // the units that carry a body: the dot parts and furniture groups (named), the meshes under them are one thing
  for (const o of W.group.children) {
    if (!(o.isGroup || o.isMesh) || !o.name || !asked(o)) continue;
    if (!/^(dot|prop|station|corpse)/i.test(o.name) || /^dot-wreck:/.test(o.name) || /^dot[:-](floor|wall|ceil|tile|edge|trim|base|skirting|stain|decal|paste|paper|poster|sign|light|lamp|shadow)/i.test(o.name)) continue;
    bb.makeEmpty(); o.traverse((m) => { if (m.isMesh && m.visible && m.material && m.material.visible !== false && !(m.material.transparent && m.material.opacity < 0.3)) bb.expandByObject(m); });
    if (bb.isEmpty()) continue; bb.getSize(sz);
    if (Math.max(sz.x, sz.z) < 0.3 || sz.y < 0.35 || !onFloor(bb.min.y) || Math.max(sz.x, sz.z) > 12) continue;
    o.traverse((m) => seen.add(m));
    // its footprint, shrunk a little: a collider must meet it at knee height
    const k = new THREE.Box3(new THREE.Vector3(bb.min.x + sz.x * 0.2, bb.min.y + 0.25, bb.min.z + sz.z * 0.2), new THREE.Vector3(bb.max.x - sz.x * 0.2, bb.min.y + 0.6, bb.max.z - sz.z * 0.2));
    const hit = cols.some((c) => c.intersectsBox(k));
    if (!hit) out.push({ name: o.name.slice(0, 60), x: +((bb.min.x + bb.max.x) / 2).toFixed(2), z: +((bb.min.z + bb.max.z) / 2).toFixed(2), w: +sz.x.toFixed(2), d: +sz.z.toFixed(2), h: +sz.y.toFixed(2), room: W.roomAt ? (W.roomAt((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, bb.min.y + 1) || {}).id : '' });
  }
  return out;
})()`;
const all = new Map();
try {
  await T.start();
  // each block in turn (its parts are dressed when it loads)
  const STAGES = [['L1', []], ['L4', ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER']], ['L5', ['T_SATAKE', 'T_SATAKE_BOX', 'T_GONDO', 'T_MARTLOCK', 'T_NISHINA', 'T_PACK', 'T_FUEL', 'T_AXE', 'T_CULT', 'T_ROPE', 'T_TAEKO', 'T_KDESK', 'T_MIYAKE']], ['L7', ['T_KATA', 'T_GEN', 'T_SHIRYO', 'T_BUKI', 'T_RACK', 'T_TSU', 'T_TAPE', 'T_SHOKO', 'T_ODOOR']]];
  for (const [lv, tasks] of STAGES) {
    if (tasks.length) await T.toStage(lv, tasks, true);
    await sleep(1500); await T.blockGo(); await sleep(2500); await T.dismiss();
    const miss = await G(AUDIT);
    log(lv, 'without a collider:', miss.length);
    for (const m of miss) all.set(`${m.name}@${m.x},${m.z}`, { ...m, lv });
  }
  const list = [...all.values()];
  if (process.argv.includes('--json')) console.log(JSON.stringify(list, null, 1));
  for (const m of list.slice(0, 60)) log('  ', m.lv, m.room, m.name, `${m.w}x${m.d}x${m.h}`, `at ${m.x},${m.z}`);
  expect(list.length === 0, `every thing that stands on a floor stops the player (${list.length} without a collider)`);
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
