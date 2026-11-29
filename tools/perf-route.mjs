#!/usr/bin/env node
// 1.11.0 (2026-11-28 #16 「重たいので軽くなる施策を考えて実装」): the frame rate along the route, measured where a player stands.
// For each point (every block, its busiest places) it stands for SEC seconds looking along the way and reports: fps, p50 / p95 frame
// ms, the CPU ms of the update (every system by name) and of the draw call, draw calls, triangles, lights, visible meshes, the pixel
// ratio and the quality tier. With --check it fails a point whose fps is under the floor (PC 40, phone 30 on this machine's GPU) or whose
// p95 frame is over 2.5x its p50 (a stutter), or whose work a frame (mesh ray tests, layout reads, matrices recomputed: counted, the same on
// any machine) is over its budget, so a change that makes the game heavier is caught.
//   node tools/perf-route.mjs [--phone] [--sec 4] [--check] [--json out.json] [--tier low|mid|high]
import fs from 'node:fs';
import { open, sleep } from './play/lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone'), SEC = Number(arg('--sec', 4)), CHECK = args.includes('--check');
const CPU = Number(arg('--cpu', 1));   // CPU slowdown (Emulation.setCPUThrottlingRate): 4 = a weak laptop or a mid phone
const WORK = { meshRays: 600, layoutReads: 15, autoMatrices: 1600 };
const FLOOR = Number(arg('--floor', CPU > 1 ? 24 : phone ? 30 : 40));   // a lenient floor: this machine runs other work too; the work budgets below are the exact gate
const T = await open({ phone, query: arg('--tier', null) ? `tier=${arg('--tier')}` : '' });
const { G, tp, log, p } = T;
// a stage, the tasks done before it, the points (x, z, yaw)
const ROUTE = [
  { stage: 'L1', done: [], pts: [['ward', 5.5, 8, 0], ['hall', 20, 6, Math.PI / 2]] },
  { stage: 'L4', done: ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'], pts: [['street', 69, 1, Math.PI / 2], ['mart', 62, 11, 0], ['shopping', 72, 18, 0]] },
  { stage: 'L5', done: ['T_GONDO', 'T_MARTLOCK', 'T_CULT', 'T_ROPE'], pts: [['police-front', 100, 10, Math.PI], ['car-park', 124, 4, 0]] },
  { stage: 'L7', done: ['T_KATA', 'T_GEN', 'T_TSU', 'T_TAPE', 'T_SHIRYO', 'T_BUKI', 'T_RACK'], pts: [['plaza', 140, 20, Math.PI], ['lobby', 133, 4, 0]] },
];
const MEASURE = (sec) => `(async () => {
  const g = window.__game, y = window.__yk, r = g.renderer || (g.look && g.look.renderer);
  const hurt = y.hurt; y.hurt = () => false;
  const sys = {}; const wrap = [];
  for (const s of g.systems) { const f = s.def.update; const id = s.id; sys[id] = 0; s.def.update = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { sys[id] += performance.now() - t; } }; wrap.push([s, f]); }
  let drawMs = 0; const lr = g.look.render; g.look.render = function (...a) { const t = performance.now(); try { return lr.apply(this, a); } finally { drawMs += performance.now() - t; } };
  // the work a frame does, counted (the same on any machine): layout reads, mesh ray tests, zombie updates, matrices recomputed
  const W = { rect: 0, ray: 0, zu: 0 };
  const gbr = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { W.rect++; return gbr.call(this); };
  const gcs = window.getComputedStyle; window.getComputedStyle = function (...a) { W.rect++; return gcs.apply(this, a); };
  const mr = g.THREE.Mesh.prototype.raycast; g.THREE.Mesh.prototype.raycast = function (...a) { W.ray++; return mr.apply(this, a); };
  const zs = y.liveZombies().map((L) => L.z); const zu0 = zs.map((z) => z.update); zs.forEach((z, i) => { z.update = function (...a) { W.zu++; return zu0[i].apply(this, a); }; });
  const autoCount = () => { let n = 0; const walk = (o) => { if (o.matrixWorldAutoUpdate === false) return; if (o.matrixAutoUpdate) n++; for (const c of o.children) walk(c); }; walk(g.scene); return n; };
  const ar = r && r.info.autoReset; if (r) { r.info.autoReset = false; r.info.reset(); }   // the pixel style draws twice: count both passes
  const shaders = r && r.info.programs ? r.info.programs.length : -1;
  const fg = g.frameGuard; if (fg && fg.stats) fg.stats.reset(); const lt0 = fg && fg.long ? fg.long.length : 0;
  const times = []; let calls = 0, tris = 0, n = 0, last = performance.now(); const t0 = last;
  await new Promise((res) => { const f = (t) => { times.push(t - last); last = t; if (r && r.info) { calls += r.info.render.calls; tris += r.info.render.triangles; n++; r.info.reset(); } if (t - t0 < ${sec * 1000}) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  if (r) r.info.autoReset = ar;
  Element.prototype.getBoundingClientRect = gbr; window.getComputedStyle = gcs; g.THREE.Mesh.prototype.raycast = mr; zs.forEach((z, i) => { z.update = zu0[i]; });
  for (const [s, f] of wrap) s.def.update = f;
  const hitchLog = fg && fg.stats ? fg.stats.hitches.slice(-4).map((h) => h.ms + 'ms ' + Object.entries(h.tags || {}).map(([k, v]) => k + ':' + Math.round(v)).join(',') + (h.label ? ' ' + h.label : '')) : []; g.look.render = lr; y.hurt = hurt;
  times.shift(); const srt = [...times].sort((a, b) => a - b), q = (k) => srt[Math.min(srt.length - 1, Math.floor(k * srt.length))];
  let meshes = 0, lights = 0; g.scene.traverseVisible((o) => { if (o.isMesh || o.isInstancedMesh || o.isPoints) meshes++; if (o.isLight && o.intensity > 0) lights++; });
  const F = times.length;
  return { fps: +(1000 / (times.reduce((a, b) => a + b, 0) / F)).toFixed(1), p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), max: +srt[F - 1].toFixed(1),
    drawMs: +(drawMs / F).toFixed(2), sysMs: +(Object.values(sys).reduce((a, b) => a + b, 0) / F).toFixed(2),
    top: Object.entries(sys).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ' ' + (v / F).toFixed(2)),
    calls: n ? Math.round(calls / n) : -1, tris: n ? Math.round(tris / n) : -1, meshes, lights,
    dpr: +(r ? r.getPixelRatio() : 0).toFixed(2), work: { layoutReads: +(W.rect / F).toFixed(1), meshRays: +(W.ray / F).toFixed(1), zUpdates: +(W.zu / F).toFixed(1), autoMatrices: autoCount() }, programs: shaders, newPrograms: (r && r.info.programs ? r.info.programs.length : 0) - shaders, tier: g.look.tier || '', hitchLog, longTasks: fg && fg.long ? fg.long.length - lt0 : 0, auto: y.autoQuality ? y.autoQuality.level : -1, frozen: y.perfStats ? y.perfStats().frozenNow : -1, woken: y.perfStats ? y.perfStats().woken : -1, zombies: y.liveZombies().filter((L) => L.alive).length };
})()`;
const rows = [];
let bad = 0;
try {
  await T.start(true);
  if (CPU > 1) await p.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  for (const R of ROUTE) {
    if (R.done.length || R.stage !== 'L1') { await T.toStage(R.stage, R.done); await sleep(1200); await T.blockGo(); await sleep(2500); await T.dismiss(); }
    for (const [id, x, z, yaw] of R.pts) {
      await tp(x, z, yaw); await G('(g.fp.pitch = 0, 1)'); await sleep(1500);
      const m = JSON.parse(await p.eval(`${MEASURE(SEC)}.then(JSON.stringify)`));
      rows.push({ id, ...m });
      log(`${id.padEnd(13)} ${String(m.fps).padStart(5)} fps  p50 ${m.p50} p95 ${m.p95} max ${m.max}  draw ${m.drawMs} ms  systems ${m.sysMs} ms [${m.top.join(', ')}]  calls ${m.calls} tris ${m.tris} meshes ${m.meshes} lights ${m.lights} prog ${m.programs}+${m.newPrograms} dpr ${m.dpr} ${m.tier} q${m.auto} frozen ${m.frozen}/${m.woken} z ${m.zombies}  work/frame: layout ${m.work.layoutReads} rays ${m.work.meshRays} zupd ${m.work.zUpdates} matrices ${m.work.autoMatrices}${m.hitchLog.length ? '  hitches ' + m.hitchLog.join(' | ') : ''}`);
      if (CHECK && m.fps < FLOOR) { bad++; log('FAIL', `${id}: ${m.fps} fps is under ${FLOOR}`); }
      if (CHECK && m.p95 > Math.max(2.5 * m.p50, 25)) { bad++; log('FAIL', `${id}: p95 ${m.p95} ms is over 2.5x p50 ${m.p50} (stutter)`); }
      // the work of a frame (the same on any machine): 1.11.0 cut mesh rays from 2,300-14,700 to 90-300, layout reads from 32-84 to 2-6,
      // matrices recomputed from 1,700-2,600 to 300-1,200 - a change that brings one back fails here
      for (const [k, lim] of Object.entries(WORK)) if (CHECK && m.work[k] > lim) { bad++; log('FAIL', `${id}: ${k} ${m.work[k]} a frame is over ${lim}`); }
    }
  }
} catch (e) { bad++; log('FAIL', `error: ${e.message}`); }
if (arg('--json', null)) fs.writeFileSync(arg('--json'), JSON.stringify(rows, null, 1));
await T.done();
console.log(bad ? `perf-route: ${bad} failure(s)` : `perf-route: ok (${rows.length} points)`);
process.exit(bad ? 1 : 0);
