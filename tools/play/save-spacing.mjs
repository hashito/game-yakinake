#!/usr/bin/env node
// 1.11.0 (2026-11-28 #14 「マートのあたりでもセーブポイントを設置して定期的にセーブは行えるように」): a 当直日誌 (save point) is never far.
// Every required task's place (its station, else its room's middle) must have a save point in the same block within REACH metres
// (straight line), and the tasks that change everything (out of the hospital, the street, into the tower, onto the roof: the save nudge
// of 1.10.0) must have one within NEAR metres. Each save point must stand in a room of the plan. No browser.
//   node tools/play/save-spacing.mjs
import fs from 'node:fs';
import path from 'node:path';
import { SAFE } from '../../js/ext/safe-rooms.js';

const root = path.join(import.meta.dirname, '..', '..');
const plan = JSON.parse(fs.readFileSync(path.join(root, 'data/plan.json'), 'utf8'));
const tasks = JSON.parse(fs.readFileSync(path.join(root, 'data/tasks.json'), 'utf8'));
const REACH = 40, NEAR = 30, BIG = ['T_SHUTTER', 'T_ROPE', 'T_ODOOR', 'T_FORCE'];
const blockOf = (room) => { const r = String(room || ''); if (r === 'O_PLAZA') return 'P'; if (r === 'O_ROOF') return 'R'; return { H: 'H', S: 'S', P: 'P', O: 'O' }[r.charAt(0)] || 'H'; };
const roomOf = (id) => plan.rooms.find((r) => r.id === id);
let bad = 0;
const fail = (m) => { bad++; console.log('FAIL', m); };
for (const s of SAFE) { const R = roomOf(s.room); if (!R) fail(`save point ${s.name}: no room ${s.room}`); else if (s.x < R.x || s.x > R.x + R.w || s.z < R.z || s.z > R.z + R.d) fail(`save point ${s.name} (${s.x}, ${s.z}) is outside its room ${s.room}`); }
const rows = [];
for (const t of tasks) {
  if (t.optional || t.stage === 'L8') continue;   // the roof is its own (a death there starts the hold over)
  const st = (plan.stations || []).find((q) => q.id === t.station), R = roomOf(t.room);
  const at = st ? (st.at || st.pos || [st.x, st.z]) : R ? [R.x + R.w / 2, R.z + R.d / 2] : null;
  if (!at) continue;
  const blk = blockOf(t.room);
  const near = SAFE.filter((s) => blockOf(s.room) === blk).map((s) => ({ s, d: Math.hypot(s.x - at[0], s.z - at[1]) })).sort((a, b) => a.d - b.d)[0];
  const lim = BIG.includes(t.id) ? NEAR : REACH;
  rows.push(`${t.id.padEnd(14)} ${blk} ${near ? `${near.s.name} ${near.d.toFixed(1)} m` : 'none'}${near && near.d > lim ? '  <- too far' : ''}`);
  if (!near) fail(`${t.id}: no save point in block ${blk}`);
  else if (near.d > lim) fail(`${t.id}: the nearest save point (${near.s.name}) is ${near.d.toFixed(1)} m away (limit ${lim})`);
}
console.log(rows.join('\n'));
// the street block around the mart: the user's case - at least two save points between the hospital and the rope
const street = SAFE.filter((s) => blockOf(s.room) === 'S');
if (street.length < 3) fail(`the street has ${street.length} save points (want 3 or more around the mart)`);
console.log(bad ? `save-spacing: ${bad} failure(s)` : `save-spacing: ok (${SAFE.length} save points)`);
process.exit(bad ? 1 : 0);
