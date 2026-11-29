// 1.12.0 (2026-11-29 #19 「頭を狙うのが基本だが、例外の敵を作る」): three bodies the head shot does not answer. Each one is told by its look
// (colour, shape, movement) before it is close, and the first time one is in sight the doctor says one line about what is seen - never how to
// fight it (the 1.10.0 rule: no explanations of attacks). The 記録 after an ending tells the rest (js/ext/profiles.js TRAITS).
//   headless - 首のない体: no head to shoot. A swollen lump on the chest beats like a heart (a pale-red glow, pulsing); the chest gives out
//              quickly, the rest of the body takes a long time. It walks the headless walk, arms out.
//   legs     - 防具の体: a riot helmet with its visor and a vest (the old armour rule: light weapons glance off), a runner's speed - and bare
//              legs. A leg taken, the other gives too: it falls and drags itself, slowly. Killing it outright takes long.
//   redhead  - 赤い頭: the head swollen and dark red, twitching. Broken, it bursts (the spatter hurts and sickens close by) and the body,
//              headless, goes wild: faster, harder, tougher. It is stopped by the chest, or kept away from with the legs.
import * as THREE from 'three';

const FIRST = {
  headless: '……首が、ない。それでも歩いてる。胸の、あの膨らみが脈を打ってる。',
  legs: '頭も胴も、防具で固めてる。……脚だけが、むき出しだ。',
  redhead: '頭が、赤く腫れ上がってる……。あれは、割っちゃいけない気がする。',
};
const AFTER = { redhead: '……割ったら、ひどくなった。', legs: '……もう、追ってこられない。' };

export function makeOdd(L, { G, ctx, fx }) {
  const kind = L.def.odd; if (!kind || !FIRST[kind]) return null;
  const z = L.z, b = z.bones, parts = z.parts, mats = [];
  const mesh = (geo, mat, bone, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.name = `zombie-odd:${kind}`; if (b[bone]) b[bone].add(m); return m; };
  const lump = (color, emissive) => { const m = new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: 0.9 }); m.name = `yk-odd-${kind}`; mats.push(m); return m; };
  const O = { kind, t: L.r() * 6, seen: false, burst: false, noHeadAim: kind === 'redhead', pulse: [] };
  const life = (k) => { z.life = Math.round(z.life * k); z.maxLife = Math.round(z.maxLife * k); };
  if (kind === 'headless') {
    // the lump: a pale-red swelling in the middle of the chest, a few dots round it, beating
    // a heap of uneven swellings, dark at the rim and pale-red at the top, with dark veins running out over the chest
    const m = lump(0xa8443c, 0x5a0d0a), hi = lump(0xd27a68, 0x6a1a12), vein = lump(0x3a0c0a, 0x120202);
    const core = new THREE.Group(); core.name = 'zombie-odd:headless'; core.position.set(0, 0.16, 0.14); if (b.chest) b.chest.add(core);
    const add = (w, h, d, x, y, zz, mat) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); q.position.set(x, y, zz); q.name = 'zombie-odd:headless'; core.add(q); };
    add(0.15, 0.13, 0.08, 0, 0, 0, m); add(0.09, 0.08, 0.06, 0.04, 0.05, 0.03, hi); add(0.07, 0.06, 0.05, -0.06, -0.04, 0.02, m); add(0.05, 0.05, 0.04, -0.03, 0.06, 0.035, hi);
    add(0.02, 0.12, 0.012, 0.1, -0.05, -0.01, vein); add(0.12, 0.018, 0.012, -0.11, 0.03, -0.01, vein); add(0.018, 0.09, 0.012, -0.05, 0.1, -0.01, vein);
    O.pulse.push({ o: core, k: 0.18, f: 5.2 });
    if (parts.chest) { parts.chest.max = Math.round(parts.chest.max * 0.55); parts.chest.hp = Math.min(parts.chest.hp, parts.chest.max); parts.chest.armor = 1; }
    for (const [p, P] of Object.entries(parts)) if (p !== 'chest') P.mult = (P.mult ?? 1) * 0.5;
    life(1.6);
  } else if (kind === 'legs') {
    // the armour is the old rule's (def.armor helmet + vest, the riot helmet); the legs bare, and weak
    for (const p of ['thighL', 'thighR', 'shinL', 'shinR']) { if (parts[p]) { parts[p].armor = 1; parts[p].max = Math.round(parts[p].max * 0.6); parts[p].hp = Math.min(parts[p].hp, parts[p].max); } L.armor.delete(p); }
    life(1.5);
  } else if (kind === 'redhead') {
    // the head: swollen, dark red, a few blisters; it twitches. Not severable: broken, it bursts (below) instead of ending the body
    if (b.head) b.head.scale.setScalar(1.16);
    const m = lump(0x8e1d18, 0x3c0604), bl = lump(0xc44a3c, 0x601410);
    const grp = new THREE.Group(); grp.name = 'zombie-odd:redhead'; grp.position.set(0, 0.12, 0.005); if (b.head) b.head.add(grp);
    const add = (w, h, d, x, y, zz, mat) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); q.position.set(x, y, zz); q.name = 'zombie-odd:redhead'; grp.add(q); return q; };
    add(0.25, 0.25, 0.26, 0, 0, 0, m); add(0.06, 0.05, 0.05, 0.09, 0.08, 0.11, bl); add(0.05, 0.05, 0.05, -0.1, 0.03, 0.1, bl); add(0.05, 0.04, 0.04, 0.02, 0.13, -0.1, bl);
    O.shell = grp; O.pulse.push({ o: grp, k: 0.06, f: 3.1 });
    if (parts.head) { parts.head.severable = false; }
  }
  O.mats = mats;
  // after every hit the game passes it here (js/ext/zombies.js hitZombie)
  O.hit = (part, res) => {
    if (z.dead) return;
    if (kind === 'legs' && res && res.severed && /^(thigh|shin)/.test(part) && !O.down) {
      O.down = true; const other = /L$/.test(part) ? 'R' : 'L';
      for (const p of [`thigh${other}`, `shin${other}`]) if (parts[p] && !z.missing.has(p) && parts[p].hp > 0) { z.hit(p, parts[p].hp + 1); break; }
      z.stats.walk = (z.stats.walk || 0.6) * 0.5; z.stats.run = 0;
      G.emit('odd:down', { id: L.def.id, kind });
      if (!G.flags['odd:after:legs']) { G.flags['odd:after:legs'] = true; setTimeout(() => ctx.ui.say(AFTER.legs, 4), 500); }
    }
    if (kind === 'redhead' && !O.burst && parts.head && parts.head.hp <= 0) burst();
  };
  const burst = () => {
    O.burst = true;
    const p = b.head ? b.head.getWorldPosition(new THREE.Vector3()) : z.root.position.clone().setY(z.root.position.y + 1.6);
    if (O.shell) O.shell.visible = false;
    if (b.head) b.head.scale.setScalar(0.02);
    G.sfx3d('z-burst', z.root.position);
    if (fx) { fx.spray(p, [0, 1, 0], 3.2); fx.decal([p.x, ctx.world.floorY(L.floor), p.z], 0.5); }
    G.emit('zombie:burst', { point: p, floorY: ctx.world.floorY(L.floor), head: true });
    const c = ctx.camera.position;
    if (ctx.floor === L.floor && Math.hypot(c.x - p.x, c.z - p.z) < 2.4) { if (G.hurt(22, { reason: 'burst', from: { x: p.x, y: p.y, z: p.z }, fromId: L.def.id }) !== false && G.sicken) G.sicken(7); }
    // wild: faster, harder, tougher, and it no longer flinches
    z.stats.walk = Math.min(1.25, (z.stats.walk || 0.6) * 1.9); z.stats.run = 2.6; z.role = 'runner';
    z.stats.damage = Math.round((z.stats.damage || 15) * 1.45); z.stats.knockImmune = true;
    z.life = Math.max(z.life, Math.round(z.maxLife * 0.9)); if (parts.chest) parts.chest.hp = parts.chest.max;
    L.alert = 30; L.moves = [...new Set([...(L.moves || []), 'frenzy'])];
    G.emit('odd:burst', { id: L.def.id });
    if (!G.flags['odd:after:redhead']) { G.flags['odd:after:redhead'] = true; setTimeout(() => ctx.ui.say(AFTER.redhead, 4, { urgent: true }), 700); }
  };
  O.forceBurst = () => { if (!O.burst && !z.dead) { if (parts.head) parts.head.hp = 0; burst(); } };
  // every frame: the beat of the lump, the twitch of the red head, the first sight
  const fwd = new THREE.Vector3(), to = new THREE.Vector3();
  O.tick = (dt) => {
    O.t += dt;
    for (const q of O.pulse) { const s = 1 + Math.max(0, Math.sin(O.t * q.f)) ** 3 * q.k * (z.dead ? 0 : 1); q.o.scale.setScalar(s); }
    for (const m of mats) m.emissiveIntensity = z.dead ? 0.15 : 0.6 + Math.max(0, Math.sin(O.t * (kind === 'redhead' ? 3.1 : 5.2))) * 0.6;
    if (kind === 'redhead' && O.shell && !O.burst) { const k = z.dead ? 0 : Math.max(0, Math.sin(O.t * 1.7)); O.shell.rotation.z = Math.sin(O.t * 23) * k * 0.12; O.shell.rotation.x = Math.sin(O.t * 17 + 1) * k * 0.06; }
    if (!O.seen && L.alive && !z.dead && ctx.floor === L.floor && !G.flags[`odd:seen:${kind}`]) {
      const c = ctx.camera.position, d = Math.hypot(c.x - z.pos[0], c.z - z.pos[2]);
      if (d < 11) {
        ctx.camera.getWorldDirection(fwd); to.set(z.pos[0] - c.x, 0, z.pos[2] - c.z).normalize(); fwd.y = 0; fwd.normalize();
        if (fwd.dot(to) > 0.7 && G.clearLine({ x: z.pos[0], y: z.root.position.y + 1.2, z: z.pos[2] })) {
          O.seen = true; G.flags[`odd:seen:${kind}`] = true; ctx.ui.say(FIRST[kind], 6, { urgent: true }); G.emit('odd:seen', { id: L.def.id, kind });
        }
      }
    }
  };
  return O;
}
export const ODD_FIRST = FIRST;
