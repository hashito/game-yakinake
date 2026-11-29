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

let haloTex = null;
const haloMat = (color) => {
  if (!haloTex && typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); haloTex = new THREE.CanvasTexture(cv); haloTex.colorSpace = THREE.SRGBColorSpace; }
  const m = new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); m.name = 'yk-odd-halo'; return m;
};

export function makeOdd(L, { G, ctx, fx }) {
  const kind = L.def.odd; if (!kind || !FIRST[kind]) return null;
  const z = L.z, b = z.bones, parts = z.parts, mats = [];
  const mesh = (geo, mat, bone, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.name = `zombie-odd:${kind}`; if (b[bone]) b[bone].add(m); return m; };
  const lump = (color, emissive) => { const m = new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: 0.9 }); m.name = `yk-odd-${kind}`; mats.push(m); return m; };
  const O = { kind, t: L.r() * 6, seen: false, burst: false, noHeadAim: kind === 'redhead', pulse: [] };
  const life = (k) => { z.life = Math.round(z.life * k); z.maxLife = Math.round(z.maxLife * k); };
  if (kind === 'headless') {
    // 1.12.1 (director 1.12.0: 「箱の重なりに見える」): the lump is round - a heap of swellings (spheres, squashed), wet dark-red at the rim,
    // pale and glowing at the top, veins running out over the chest - and a soft halo round it that is seen from far (additive, no fog), so
    // the place to hit reads from across a street. The neck is a dark stump.
    const m = lump(0xa8443c, 0x5a0d0a), hi = lump(0xf0a088, 0xb0402a), vein = lump(0x3a0c0a, 0x120202), stump = lump(0x4a1210, 0x140303);
    const core = new THREE.Group(); core.name = 'zombie-odd:headless'; core.position.set(0, 0.16, 0.14); if (b.chest) b.chest.add(core);
    const ball = (r, sx, sy, sz, x, y, zz, mat, seg = 10) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), mat); q.scale.set(sx, sy, sz); q.position.set(x, y, zz); q.name = 'zombie-odd:headless'; core.add(q); return q; };
    ball(0.1, 1.05, 0.9, 0.62, 0, 0, 0, m); ball(0.06, 1, 0.9, 0.8, 0.045, 0.045, 0.035, hi); ball(0.05, 1.1, 0.85, 0.75, -0.06, -0.035, 0.03, m); ball(0.035, 1, 1, 0.8, -0.025, 0.06, 0.045, hi, 8); ball(0.028, 1, 1, 0.8, 0.07, -0.05, 0.04, hi, 8);
    for (const [len, x, y, rz] of [[0.16, 0.11, -0.06, 0.5], [0.14, -0.12, 0.03, -1.3], [0.12, -0.05, 0.11, 0.25], [0.13, 0.09, 0.08, -0.7]]) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, len, 5), vein); v.position.set(x, y, -0.015); v.rotation.z = rz; v.name = 'zombie-odd:headless'; core.add(v); }
    const halo = new THREE.Sprite(haloMat(0xff6a48)); halo.scale.setScalar(0.8); halo.position.set(0, 0, 0.06); halo.name = 'zombie-odd:headless-halo'; core.add(halo); O.halo = halo;
    if (b.head) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.06, 8), stump); st.position.set(0, -0.02, 0); st.name = 'zombie-odd:headless'; b.head.parent && b.head.parent.add(st); st.position.copy(b.head.position); st.position.y += 0.01; }
    O.pulse.push({ o: core, k: 0.18, f: 5.2 });
    if (parts.chest) { parts.chest.max = Math.round(parts.chest.max * 0.55); parts.chest.hp = Math.min(parts.chest.hp, parts.chest.max); parts.chest.armor = 1; }
    for (const [p, P] of Object.entries(parts)) if (p !== 'chest') P.mult = (P.mult ?? 1) * 0.5;
    life(1.6);
  } else if (kind === 'legs') {
    // the armour is the old rule's (def.armor helmet + vest, the riot helmet); the legs bare, and weak
    // 1.12.1 (director 1.12.0: 「脚そのものの見た目が他と同じ」): the legs are bare - pale skin against the black armour, torn trouser rags at
    // the hip, white bandages (faintly lit, so they read in the dark) and red gashes - the eye goes to them before it goes to the head
    const skin = lump(0xe8c4a8, 0x7a5440), band = lump(0xf4f0e4, 0x9a968a), gash = lump(0x9a1810, 0x4a0604), rag = lump(0x3a3e46, 0x0a0a0c);
    for (const s2 of ['L', 'R']) for (const [bone, child, w] of [[`thigh${s2}`, `shin${s2}`, 0.16], [`shin${s2}`, `foot${s2}`, 0.14]]) {
      const B = b[bone], C = b[child]; if (!B || !C) continue;
      B.updateWorldMatrix(true, false); C.updateWorldMatrix(true, false); const v = B.worldToLocal(C.getWorldPosition(new THREE.Vector3())), len = v.length(); if (len < 0.05) continue;   // the child bone is not always under this one: its place, seen from this bone
      const g = new THREE.Group(); g.name = 'zombie-odd:legs'; g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); B.add(g);
      const box = (bw, bh, bd, y, mat, x = 0, zz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); q.position.set(x, y, zz); q.name = 'zombie-odd:legs'; g.add(q); return q; };
      box(w, len * 0.86, w, len * 0.5, skin);
      box(w + 0.014, 0.035, w + 0.014, len * (bone.startsWith('thigh') ? 0.62 : 0.4), band); box(w + 0.014, 0.025, w + 0.014, len * (bone.startsWith('thigh') ? 0.7 : 0.48), band);
      box(0.012, len * 0.3, 0.02, len * 0.35, gash, w * 0.3, w / 2 + 0.004);
      if (bone.startsWith('thigh')) box(w + 0.02, 0.06, w + 0.02, len * 0.1, rag);
    }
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
    if (kind === 'redhead' && !O.burst && !O.swell && parts.head) {
      if (parts.head.hp <= 0) swell();
      else if (!O.strain && parts.head.hp < parts.head.max * 0.6) { O.strain = true; G.sfx3d('z-spit', z.root.position); }   // cracked: it swells a little and hisses
    }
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
    if (O.keep) { z.stats.walk = O.keep.walk; z.stats.run = O.keep.run; z.stats.damage = O.keep.damage; O.keep = null; }
    z.stats.walk = Math.min(1.25, (z.stats.walk || 0.6) * 1.9); z.stats.run = 2.6; z.role = 'runner';
    z.stats.damage = Math.round((z.stats.damage || 15) * 1.45); z.stats.knockImmune = true;
    z.life = Math.max(z.life, Math.round(z.maxLife * 0.9)); if (parts.chest) parts.chest.hp = parts.chest.max;
    L.alert = 30; L.moves = [...new Set([...(L.moves || []), 'frenzy'])];
    G.emit('odd:burst', { id: L.def.id });
    if (!G.flags['odd:after:redhead']) { G.flags['odd:after:redhead'] = true; setTimeout(() => ctx.ui.say(AFTER.redhead, 4, { urgent: true }), 700); }
  };
  // 1.12.1 (director 1.12.0: 「至近距離で割ると厳しい」): broken, the head does not burst at once - it stops where it stands, the head swells
  // and glows, it shrieks, and 1.3 s later it bursts: time to step back out of the spatter (2.4 m)
  const SWELL = 1.3;
  const swell = () => {
    O.swell = SWELL; O.keep = { walk: z.stats.walk, run: z.stats.run, damage: z.stats.damage };
    z.stats.walk = 0; z.stats.run = 0; z.stats.damage = 0;
    G.sfx3d('z-scream', z.root.position); G.emit('odd:swell', { id: L.def.id });
  };
  O.forceBurst = () => { if (!O.burst && !z.dead) { if (parts.head) parts.head.hp = 0; if (O.swell) { O.swell = 0; burst(); } else burst(); } };
  O.forceSwell = () => { if (!O.burst && !O.swell && !z.dead) { if (parts.head) parts.head.hp = 0; swell(); } };
  // every frame: the beat of the lump, the twitch of the red head, the first sight
  const fwd = new THREE.Vector3(), to = new THREE.Vector3();
  O.tick = (dt) => {
    O.t += dt;
    for (const q of O.pulse) { if (q.o === O.shell && O.strain) continue; const s = 1 + Math.max(0, Math.sin(O.t * q.f)) ** 3 * q.k * (z.dead ? 0 : 1); q.o.scale.setScalar(s); }
    if (O.halo) { O.halo.visible = !z.dead; O.halo.material.opacity = 0.4 + Math.max(0, Math.sin(O.t * 5.2)) ** 3 * 0.5; }
    if (O.swell > 0) {
      O.swell -= dt; const k = 1 - Math.max(0, O.swell) / SWELL;
      if (O.shell) { O.shell.scale.setScalar(1.15 + k * 0.55 + Math.sin(O.t * 40) * 0.04 * k); O.shell.rotation.z = Math.sin(O.t * 31) * 0.1; }
      for (const m of mats) m.emissiveIntensity = 1 + k * 2.5;
      if (z.dead) O.swell = 0; else if (O.swell <= 0) { O.swell = 0; burst(); }
      return;
    }
    if (O.strain && O.shell && !O.burst) O.shell.scale.setScalar(1.12 + Math.max(0, Math.sin(O.t * 6)) * 0.05);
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
