#!/usr/bin/env node
// 夜勤明けの街 1.12.0 (2026-11-29 #18 「回復アイテムをもう少し置く」): the healing the world gives against the hurt the route is likely to
// cost, block by block, and where it lies against the hard places. Every heal of js/ext/loot.js (LOOT and the task boxes, with its heal
// points from js/ext/case-data.js) is set against an estimate of the hurt: each body of js/ext/spawns.js costs, by its kind (js/ext/profiles.js),
// the hits a careful player still takes from one (the slow 5, the brisk 7, the runner and the heavy 9, the crawler 6, a brute 20), the
// fights with people cost what their blows and shots land (the mart 30, the cult 30), the roof's waves 3 a body. The hard places are the
// brutes and the exceptions (1.12.0 #19), three or more bodies within 6 m of each other, the fights with people and the roof.
// The rules (exit 1 when one fails):
//   - up to the end of each block the healing given covers at least 70 % of the hurt so far (carried forward: a heal not used is kept);
//   - every hard place has a heal within 14 m (on its floor), before it or after it;
//   - along the route (the rooms in the order the tasks take them) no stretch of more than 28 m without a heal (a leg over 50 m is a jump).
// 1.12.1 (director 1.12.0: 「回復の距離は直線（壁を数えない）」): every distance is the walk - inside a room a straight line (the rooms are
// rectangles), between rooms through the doors of data/plan.json (shortest way over the door graph, on one floor); a heal behind a wall with
// no door near counts as far as the walk round it. "On the way" is a heal that costs at most an 8 m detour from the leg.
// The 1.6.0 cut (play test 2 #5 「回復物が過剰にありすぎます」) stays the ceiling: the healing never covers more than 130 % of the hurt.
//   node tools/heal-budget.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { SPAWNS } = await imp('js/ext/spawns.js');
const { LOOT, BOXES } = await imp('js/ext/loot.js');
const { CATALOG } = await imp('js/ext/case-data.js');
const { profileOf } = await imp('js/ext/profiles.js');
const plan = JSON.parse(fs.readFileSync(path.join(root, 'data/plan.json'), 'utf8'));
const tasksJ = JSON.parse(fs.readFileSync(path.join(root, 'data/tasks.json'), 'utf8'));
const TASKS = Array.isArray(tasksJ) ? tasksJ : tasksJ.tasks;
const room = new Map(plan.rooms.map((r) => [r.id, { ...r, floor: r.floor || 0 }]));
const centre = (id) => { const r = room.get(id); return r ? [r.x + r.w / 2, r.z + r.d / 2, r.floor] : null; };
const blockOf = (rid) => (rid === 'O_ROOF' ? 'ROOF' : rid === 'O_PLAZA' ? 'P' : rid.charAt(0));
const ORDER = ['H', 'S', 'P', 'O', 'ROOF'], NAME = { H: '病院', S: '街', P: '警察署・裏', O: 'ビル', ROOF: '屋上' };
const COST = { slow: 5, brisk: 7, runner: 9, heavy: 9, crawler: 6, brute: 20, kept: 4 };
const FIGHTS = [{ id: 'mart fight', room: 'S_MART', cost: 30 }, { id: 'cult fight', room: 'S_KOMIN', cost: 30 }];
const src = fs.readFileSync(path.join(root, 'js/ext/story.js'), 'utf8');
const waveN = [...src.matchAll(/\{ from: \d+, to: \d+, every: [\d.]+, n: (\d+)/g)].reduce((a, m) => a + +m[1], 0);

// the walk: the door graph of one floor (a door is a node in the two rooms it joins)
const doors = (plan.doors || []).filter((d) => room.has(d.a) && room.has(d.b));
const doorsOf = new Map(); for (const d of doors) for (const r of [d.a, d.b]) { if (!doorsOf.has(r)) doorsOf.set(r, []); doorsOf.get(r).push(d); }
const roomAtXZ = (x, z, f) => { for (const r of room.values()) if (r.floor === f && x >= r.x - 0.01 && x <= r.x + r.w + 0.01 && z >= r.z - 0.01 && z <= r.z + r.d + 0.01) return r.id; return null; };
const walkCache = new Map();
/** the walking distance from (ax, az) in room ra to (bx, bz) in room rb (one floor); Infinity when no way */
const walk = (ax, az, ra, bx, bz, rb) => {
  if (!ra || !rb) return Math.hypot(bx - ax, bz - az);
  if (ra === rb) return Math.hypot(bx - ax, bz - az);
  const key = `${ax.toFixed(1)},${az.toFixed(1)},${ra}>${bx.toFixed(1)},${bz.toFixed(1)},${rb}`; if (walkCache.has(key)) return walkCache.get(key);
  // Dijkstra over the doors; the start reaches its room's doors, the end is reached from its room's doors
  const dist = new Map(), done = new Set(), q = [];
  for (const d of doorsOf.get(ra) || []) { const v = Math.hypot(d.x - ax, d.z - az); if (v < (dist.get(d) ?? Infinity)) { dist.set(d, v); q.push(d); } }
  let best = Infinity;
  while (q.length) {
    q.sort((a, b) => dist.get(a) - dist.get(b)); const d = q.shift(); if (done.has(d)) continue; done.add(d);
    const dv = dist.get(d); if (dv >= best) break;
    for (const r of [d.a, d.b]) {
      if (r === rb) best = Math.min(best, dv + Math.hypot(bx - d.x, bz - d.z));
      for (const e of doorsOf.get(r) || []) { if (done.has(e)) continue; const v = dv + Math.hypot(e.x - d.x, e.z - d.z); if (v < (dist.get(e) ?? Infinity)) { dist.set(e, v); q.push(e); } }
    }
  }
  walkCache.set(key, best); return best;
};
const walkP = (a, b) => (a.floor !== b.floor ? Infinity : walk(a.x, a.z, a.room || roomAtXZ(a.x, a.z, a.floor), b.x, b.z, b.room || roomAtXZ(b.x, b.z, b.floor)));

// the heals: where they lie and what they give
const heals = [];
for (const l of LOOT) { const c = CATALOG[l.item]; if (c && c.heal && room.has(l.room)) heals.push({ id: l.id, item: l.item, heal: c.heal * (l.n || 1), x: l.x, z: l.z, floor: room.get(l.room).floor, room: l.room, block: blockOf(l.room) }); }
for (const [t, list] of Object.entries(BOXES)) {
  const T = TASKS.find((q) => q.id === t); if (!T || !room.has(T.room)) continue;
  for (const [id, n] of list) { const c = CATALOG[id]; if (c && c.heal) { const [x, z, f] = centre(T.room); heals.push({ id: `${t}:box`, item: id, heal: c.heal * n, x, z, floor: f, room: T.room, block: blockOf(T.room) }); } }
}
// the hurt
const hurt = Object.fromEntries(ORDER.map((b) => [b, 0]));
const bodies = SPAWNS.filter((s) => s.state !== 'corpse' && room.has(s.room)).map((s) => { const P = profileOf(s); return { ...s, kind: P.kind, floor: room.get(s.room).floor, block: blockOf(s.room) }; });
for (const s of bodies) hurt[s.block] += COST[s.kind] ?? 5;
for (const f of FIGHTS) hurt[blockOf(f.room)] += f.cost;
hurt.ROOF += waveN * 3;
// the hard places
const hard = [];
for (const s of bodies) if (s.kind === 'brute' || s.odd) hard.push({ id: `${s.odd ? 'odd ' + s.odd : 'brute'} ${s.id}`, x: s.x, z: s.z, floor: s.floor, room: s.room, block: s.block });
const seen = new Set();
for (const s of bodies) {
  if (seen.has(s.id)) continue;
  const near = bodies.filter((q) => q.floor === s.floor && Math.hypot(q.x - s.x, q.z - s.z) < 6);
  if (near.length >= 3) { near.forEach((q) => seen.add(q.id)); const x = near.reduce((a, q) => a + q.x, 0) / near.length, z = near.reduce((a, q) => a + q.z, 0) / near.length; hard.push({ id: `pack of ${near.length} (${near.map((q) => q.id).join(',')})`, x, z, floor: s.floor, room: roomAtXZ(x, z, s.floor) || s.room, block: s.block }); }
}
for (const f of FIGHTS) { const [x, z, fl] = centre(f.room); hard.push({ id: f.id, x, z, floor: fl, room: f.room, block: blockOf(f.room) }); }
{ const [x, z, fl] = centre('O_ROOF'); hard.push({ id: 'roof waves', x, z, floor: fl, room: 'O_ROOF', block: 'ROOF' }); }

const out = { blocks: [], hard: [], gaps: [], errors: [], heals: heals.length };
let given = 0, cost = 0;
for (const b of ORDER) {
  const g = heals.filter((h) => h.block === b).reduce((a, h) => a + h.heal, 0); given += g; cost += hurt[b];
  const row = { block: b, name: NAME[b], heals: heals.filter((h) => h.block === b).map((h) => `${h.item}@${h.room}`), give: g, hurt: hurt[b], carriedRatio: +(given / cost).toFixed(2) };
  out.blocks.push(row);
  if (given < cost * 0.7) out.errors.push(`${NAME[b]}: the healing up to here (${given}) covers ${Math.round((given / cost) * 100)} % of the hurt (${cost}); want 70 %`);
}
if (given > cost * 1.3) out.errors.push(`the whole route gives ${given} healing for ${cost} hurt (${Math.round((given / cost) * 100)} %): over the 130 % ceiling of the 1.6.0 cut`);
for (const h of hard) {
  const best = heals.filter((q) => q.floor === h.floor).map((q) => ({ q, d: walkP(h, q), line: Math.hypot(q.x - h.x, q.z - h.z) })).sort((a, b) => a.d - b.d)[0];
  const row = { id: h.id, block: h.block, at: [+h.x.toFixed(1), +h.z.toFixed(1)], nearest: best && isFinite(best.d) ? `${best.q.item}@${best.q.room} ${best.d.toFixed(1)} m walk (${best.line.toFixed(1)} m line)` : 'none' };
  out.hard.push(row);
  if (!best || best.d > 14) out.errors.push(`${row.id} (${NAME[h.block]}, ${row.at}): no heal within 14 m (nearest ${row.nearest})`);
}
// along the route: the task rooms in order, the walk between their centres, a heal "on the way" when it lies within 6 m of the leg
const legs = []; let prevRoom = plan.start && plan.start.room ? plan.start.room : TASKS[0].room, prev = centre(prevRoom);
// a leg over 50 m in a straight line is a jump to another part of the map (a block load, a far door: 佐竹's house), not a walk: not counted
for (const T of TASKS) {
  const c = centre(T.room); if (!c || !prev) { prev = c; prevRoom = T.room; continue; }
  if (c[2] === prev[2] && Math.hypot(c[0] - prev[0], c[1] - prev[1]) <= 50) {
    const len = walk(prev[0], prev[1], prevRoom, c[0], c[1], T.room);
    if (isFinite(len)) legs.push({ to: T.id, a: { x: prev[0], z: prev[1], floor: prev[2], room: prevRoom }, b: { x: c[0], z: c[1], floor: c[2], room: T.room }, len });
  }
  prev = c; prevRoom = T.room;
}
// on the way: the detour through the heal is at most 8 m; where along the leg: the walk to it over the walk through it
const onLeg = (h, L) => { if (h.floor !== L.a.floor) return null; const da = walkP(L.a, h), db = walkP(h, L.b); return isFinite(da) && isFinite(db) && da + db - L.len <= 8 ? da / Math.max(1e-6, da + db) : null; };
let since = 0, lastHeal = 'start';
for (const L of legs) {
  const len = L.len;
  const on = heals.map((h) => ({ h, t: onLeg(h, L) })).filter((q) => q.t != null).sort((a, b) => a.t - b.t);
  if (!on.length) { since += len; } else { since += len * on[0].t; if (since > 28) out.gaps.push(`${since.toFixed(0)} m from ${lastHeal} to ${on[0].h.item}@${on[0].h.room}`); since = len * (1 - on[on.length - 1].t); lastHeal = `${on[on.length - 1].h.item}@${on[on.length - 1].h.room}`; }
  if (since > 28) { out.gaps.push(`${since.toFixed(0)} m without a heal, from ${lastHeal} to the task ${L.to}`); out.errors.push(`no heal for ${since.toFixed(0)} m walked along the route (from ${lastHeal} to ${L.to})`); since = 0; lastHeal = `(${L.to})`; }
}
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else {
  for (const r of out.blocks) console.log(`${r.name.padEnd(6, '　')} heal ${String(r.give).padStart(3)}  hurt ${String(r.hurt).padStart(3)}  so far ${Math.round(r.carriedRatio * 100)} %  ${r.heals.join(' ')}`);
  for (const h of out.hard) console.log(`  hard: ${h.id} [${h.at}] nearest ${h.nearest}`);
  for (const e of out.errors) console.log('  ERROR', e);
  console.log(out.errors.length ? `=> ${out.errors.length} error(s)` : `=> ok (${given} healing for ${cost} hurt, ${Math.round((given / cost) * 100)} %)`);
}
process.exit(out.errors.length ? 1 : 0);
