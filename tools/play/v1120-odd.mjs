#!/usr/bin/env node
// 1.12.0 (2026-11-29 #19 「頭を狙うのが基本だが、例外の敵を作る」): the three exceptions (js/ext/oddities.js).
//   - each stands where the route passes, is told by its look (the lump, the armour, the red head: meshes on it), and the first time it is in
//     sight a one-line thought names what is seen (never how to fight it);
//   - 首なし: no head to aim at; the chest stops it in a few pistol rounds, the rest of the body takes far more;
//   - 脚: pistol rounds glance off the helmet and the vest; a leg taken, the other gives too, and it drags itself, slowly;
//   - 赤い頭: the head broken swells first (1.12.1: it stops, shrieks, grows - time to step back), then bursts - close by it hurts and
//     sickens - and the body goes on, faster and harder; the chest ends it;
//   - the 記録 tells each one's trait.
//   node tools/play/v1120-odd.mjs [--phone] [--shots D:/yakinake-stages/1120/odd]
import { open, sleep } from './lib.mjs';

const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const phone = args.includes('--phone');
const T = await open({ phone, shots: arg('--shots', null) });
const { G, expect, shot, tp, lookAt, frames, log, p } = T;
const S_DONE = ['T_CART', 'T_TOOLBOX', 'T_POWER', 'T_CHISATO', 'T_RADIO', 'T_SAFE', 'T_INSULIN', 'T_GENZO', 'T_REI', 'T_CASE', 'T_SHUTTER', 'T_SATAKE', 'T_SATAKE_BOX'];
const P_DONE = ['T_GONDO', 'T_MARTLOCK', 'T_CULT', 'T_ROPE'];
const L5_DONE = ['T_KATA', 'T_GEN', 'T_TSU', 'T_TAPE', 'T_SHIRYO', 'T_BUKI', 'T_RACK', 'T_SHOKO'];   // -> L6 (署の裏)
const L6_DONE = ['T_ODOOR'];   // -> L7 (the tower)
const hitN = (id, part, dmg, weapon) => G(`(() => { const t = y.zombieTargets().find((q) => q.id === ${JSON.stringify(id)}); if (!t) return { gone: true }; const r = t.hit(${JSON.stringify(part)}, ${dmg}, { weapon: ${JSON.stringify(weapon)} }); const L = y.liveZombies().find((q) => q.def.id === ${JSON.stringify(id)}); return { part: r && r.part, armor: !!(r && r.armor), severed: !!(r && r.severed), dead: !L || !L.alive || L.z.dead }; })()`);
const state = (id) => G(`(() => { const L = y.liveZombies().find((q) => q.def.id === ${JSON.stringify(id)}); if (!L) return null; const z = L.z; return { alive: L.alive && !z.dead, st: z.state, walk: z.stats.walk, run: z.stats.run, dmg: z.stats.damage, missing: [...z.missing], burst: !!(L.odd && L.odd.burst), down: !!(L.odd && L.odd.down), looks: (() => { let n = 0; z.root.traverse((o) => { if (/^zombie-odd|^zombie-armor/.test(o.name)) n++; }); return n; })(), aims: ((t) => (t ? t.aimPoints().length : -1))(y.zombieTargets().find((q) => q.id === ${JSON.stringify(id)})), x: z.pos[0], z: z.pos[2] }; })()`);
const said = () => G("((g.ui.sayLine && g.ui.sayLine.log) || []).map((e) => (typeof e === 'string' ? e : e.text || e.html || '')).join(' ') + ' ' + ((document.getElementById('say') || {}).textContent || '')");
const sight = async (id, kind, from, look, re) => {
  await tp(from[0], from[1], from[2] || 0, from[3] || 0); const fy = await G(`g.world.floorY(${from[3] || 0})`); await lookAt(look[0], fy + 1.3, look[1]);
  let ok = false; for (let i = 0; i < 20 && !ok; i++) { await sleep(150); ok = await G(`!!y.flags['odd:seen:${kind}']`); }
  expect(ok, `${kind}: the first sight is noticed`);
  const txt = await said(); expect(re.test(txt), `${kind}: one line of thought about what is seen, no how-to (${txt.slice(0, 80)})`);
  await frames(4); await shot(`${kind}_first_sight`);
};
const spawnAt = (def) => G(`(y.liveZombies().forEach((L) => L.alive && L.def.id === ${JSON.stringify(def.id)} && L.z.kill()), !!y.extraZombie(${JSON.stringify(def)}))`);
try {
  await T.start(true);
  await G("(y.onHurt = [], y.on('hurt', (e) => y.onHurt.push(e)), y.odd = [], y.on('odd:burst', (e) => y.odd.push('burst:' + e.id)), y.on('odd:down', (e) => y.odd.push('down:' + e.id)), 1)");
  // ---- 首なし, in the arcade
  await T.toStage('L4', S_DONE); await sleep(1200); await T.blockGo(); await sleep(2500); await T.dismiss();
  let s = await state('Z_KUBI');
  expect(s && s.alive && s.missing.includes('head'), `首なし stands in the arcade with no head (${JSON.stringify(s)})`);
  await G("(y.liveZombies().forEach((L) => { if (L.def.id !== 'Z_KUBI' && L.alive && L.room === 'S_SHOTEN') L.z.kill(); }), 1)");
  await sight('Z_KUBI', 'headless', [63.6, 19.4, -Math.PI / 2], [68.5, 19.6], /首が、ない/);
  s = await state('Z_KUBI');
  expect(s && s.looks >= 3 && s.aims === 1, `首なし: the lump on the chest is there, only the chest to aim at (${s && s.looks} pieces, ${s && s.aims} aim points)`);
  let n = 0; for (; n < 12; n++) { const r = await hitN('Z_KUBI', 'chest', 38, 'pistol'); if (r.dead) { n++; break; } }
  expect(n <= 4, `首なし: the chest stops it (${n} pistol rounds)`);
  await spawnAt({ id: 'Z_KUBI_T', room: 'S_SHOTEN', x: 66, z: 19.4, p: 'worker', yaw: -1.57, odd: 'headless', missing: ['head'] });
  let m = 0; const LIMBS = ['pelvis', 'upperArmL', 'upperArmR', 'thighL', 'foreArmL', 'foreArmR'];
  for (let i = 0; i < 24; i++) { const r = await hitN('Z_KUBI_T', LIMBS[i % LIMBS.length], 38, 'pistol'); if (r.part) m++; if (r.dead) break; }
  s = await state('Z_KUBI_T');
  expect(m >= n * 2 || (s && s.alive), `首なし: the rest of the body takes far longer (${m} rounds, ${s && s.alive ? 'still up' : 'down'} vs ${n} to the chest)`);
  await G("(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)");
  // ---- 脚, behind the station
  await T.toStage('L5', P_DONE); await sleep(1200); await T.blockGo(); await sleep(2500); await T.dismiss();
  await T.toStage('L6', L5_DONE); await sleep(1500); await T.blockGo(); await sleep(1500); await T.dismiss();
  await G('(y.syncZombies(), 1)'); await sleep(500);
  await G("(y.liveZombies().forEach((L) => L.alive && L.def.id !== 'Z_KIDO' && L.z.kill()), 1)");
  expect(!!(await state('Z_KIDO')), '脚 stands in the car park behind the station at 署の裏');
  await G("(() => { const L = y.liveZombies().find((q) => q.def.id === 'Z_KIDO'); L.alert = 0; L.z.state = 'idle'; return 1; })()");
  s = await state('Z_KIDO');
  expect(s && s.alive && s.looks >= 2 && s.run >= 2.5, `脚: in its armour, a runner (${JSON.stringify(s)})`);
  await sight('Z_KIDO', 'legs', [124, 6.8, 0], [123.2, 12.4], /脚だけ/);
  const g1 = await hitN('Z_KIDO', 'head', 38, 'pistol'), g2 = await hitN('Z_KIDO', 'chest', 38, 'pistol');
  expect(g1.armor && g2.armor, `脚: a pistol round glances off the helmet and the vest (${JSON.stringify([g1, g2])})`);
  let legHits = 0; for (; legHits < 6; legHits++) { const r = await hitN('Z_KIDO', 'thighL', 38, 'pistol'); if (r.severed || !r.part) { legHits++; break; } }
  await sleep(900); s = await state('Z_KIDO');
  expect(s && s.alive && s.down && s.missing.filter((q) => /thigh|shin/.test(q)).length >= 2 && s.walk < 0.5, `脚: ${legHits} rounds to a thigh, the other leg gives too, it drags itself (${JSON.stringify(s)})`);
  await frames(6); await shot('legs_down');
  await G("(y.liveZombies().forEach((L) => L.alive && L.z.kill()), 1)");
  // ---- 赤い頭, in the tower's office
  await T.toStage('L7', L6_DONE); await sleep(1200); await T.blockGo(); await sleep(2500); await T.dismiss(); await G('(y.syncZombies(), 1)'); await sleep(500);
  await G("(y.liveZombies().forEach((L) => { if (L.def.id !== 'Z_AKA' && L.alive && L.floor === 1) L.z.kill(); }), 1)");
  s = await state('Z_AKA');
  expect(!!s, '赤い頭 stands in the 2F office of the tower');
  await G("(() => { const L = y.liveZombies().find((q) => q.def.id === 'Z_AKA'); L.alert = 0; L.z.state = 'idle'; return 1; })()");
  await sight('Z_AKA', 'redhead', [131.5, 10.4, -Math.PI / 2, 1], [136.5, 10.4], /赤く腫れ/);
  s = await state('Z_AKA');
  expect(s && s.alive && s.looks >= 4 && s.aims === 1, `赤い頭: the red head is there; the aim help leaves the head alone (${JSON.stringify(s)})`);
  const before = await state('Z_AKA');
  await tp(before.x - 1.8, before.z, -Math.PI / 2, 1); await lookAt(before.x, (await G('g.world.floorY(1)')) + 1.6, before.z);
  await G('(y.onHurt.length = 0, y.hp = 100, 1)');
  await G("(y.on('odd:swell', (e) => y.odd.push('swell:' + e.id)), 1)");
  let hh = 0; for (; hh < 8; hh++) { await hitN('Z_AKA', 'head', 38, 'pistol'); if (await G("y.odd.includes('swell:Z_AKA') || y.odd.includes('burst:Z_AKA')")) { hh++; break; } }
  // 1.12.1: broken, it swells first (stops, shrieks, the head grows and glows) - 1.3 s to step back
  s = await state('Z_AKA');
  expect(await G("y.odd.includes('swell:Z_AKA') && !y.odd.includes('burst:Z_AKA')"), `赤い頭: the head broken (${hh} rounds), it swells before it bursts`);
  expect(s && s.walk === 0 && s.dmg === 0, `赤い頭: swelling, it stands still and does not strike (${JSON.stringify(s)})`);
  await frames(8); await shot('redhead_swell');
  await tp(before.x - 4.2, before.z, -Math.PI / 2, 1); await lookAt(before.x, (await G('g.world.floorY(1)')) + 1.6, before.z);
  for (let i = 0; i < 20 && !(await G("y.odd.includes('burst:Z_AKA')")); i++) await sleep(150);
  await sleep(300); s = await state('Z_AKA');
  const hurt = await G("y.onHurt.filter((e) => e.reason === 'burst').length");
  expect(s && s.alive && s.burst, `赤い頭: then it bursts and does not fall (${JSON.stringify(s)})`);
  expect(hurt === 0, `赤い頭: stepped back in time, the spatter does not reach (${hurt})`);
  expect(s && s.walk > before.walk * 1.5 && s.dmg > before.dmg, `赤い頭: after it, faster and harder (walk ${before.walk} -> ${s && s.walk}, damage ${before.dmg} -> ${s && s.dmg})`);
  await frames(4); await shot('redhead_burst');
  let c = 0; for (; c < 16; c++) { const r = await hitN('Z_AKA', 'chest', 38, 'pistol'); if (r.dead) { c++; break; } }
  expect(!(await state('Z_AKA')).alive, `赤い頭: the chest ends it (${c} rounds)`);
  // ---- the 記録 tells the traits
  const rec = await G("(() => { const P = window.__ykProfiles; return 1; })()");
  const html = await p.eval("import('/js/ext/profiles.js').then((m) => ['Z_KUBI', 'Z_KIDO', 'Z_AKA'].map((id) => { const P = m.PROFILES[id]; return P && P.odd && m.TRAITS[P.odd] ? m.TRAITS[P.odd].name : null; }))");
  expect(Array.isArray(html) && html.every(Boolean), `the 記録 has the three, with their traits (${JSON.stringify(html)}, ${rec})`);
} catch (e) { expect(false, `error: ${e.message}`); }
process.exit(await T.done() ? 1 : 0);
