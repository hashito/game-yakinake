// 1.11.0 (2026-11-28 #16 「重たいので軽くなる施策を考えて実装」): what made a frame heavy, and the automatic quality.
// Measured with tools/perf-route.mjs (CPU 4x, a weak laptop or a mid phone: 8-22 fps on the street, the hall, the plaza). A CPU profile
// put a third of the frame in three.js matrix updates of things that never move (6,000 objects, 3,100 recomputed every frame), a tenth in
// the kit's HUD layout (woken by the HUD written every frame: js/ext/combat.js now writes only changes, kit 1.43.2 throttles the layout)
// and the marks' sight rays (js/ext/marks.js caches them).
//
// 1. still things are frozen: an object of the scene that has not moved for 2 s stops recomputing its matrix (matrixAutoUpdate off).
//    Every frame, just before the draw, each frozen object is compared with where it was frozen (a few compares, ~0.1 ms for 3,000); one
//    that code has moved since is woken at once (its matrix is brought up to date before that same draw) and never frozen again. Nothing
//    can be drawn where it no longer is. Doors, bones, skinned and instanced meshes, cameras and lights are never frozen.
// 2. the automatic quality (G.autoQuality): the frame time of play (not behind a window, a loading card or a held frame) is averaged over
//    3 s. Over 26 ms (under ~38 fps) the quality goes one level down; under 14 ms for 12 s it goes one up again (never above the start).
//      level 0  as made
//      level 1  draw distance 46 m (was 60), fog 1.25x, the flashlight's shadow 1024 and 14 m
//      level 2  draw distance 34 m, fog 1.6x, shadow 512 and 10 m, the dead far away (over 22 m) stop being drawn
//    The fog is thicker as the distance is shorter, so the edge stays in the dark. ?q=0|1|2 pins a level (tests, a player's own choice
//    in the 画質 of the settings is kept: auto only when it is 自動).
export function installPerf(ext, G) {
  let ctx = null;
  const frozen = [];   // { o, p, q, s }
  const never = new WeakSet();
  const still = new Map();   // object -> { p, q, s, t }
  const keep = (o) => o.isCamera || o.isLight || o.isBone || o.isSkinnedMesh || o.isInstancedMesh || o.isPoints || o.isSprite || never.has(o) || (o.userData && (o.userData.moves || o.userData.noFreeze));
  const stat = { frozen: 0, woken: 0 };
  G.perfStats = () => ({ ...stat, frozenNow: frozen.length });
  let scanT = 0, lookT = 0;
  // a door swings, a person walks: what is under them never freezes
  const markNever = () => {
    const W = ctx.world;
    if (W.doors) for (const d of W.doors.values()) for (const k of [d.mesh, d.look, d.pivot, d.group, d.obj]) if (k && k.traverse) k.traverse((x) => never.add(x));
    if (G.people) for (const [, q] of G.people) if (q.f && q.f.root) q.f.root.traverse((x) => never.add(x));
  };
  const scan = () => {
    markNever();
    const now = performance.now();
    ctx.scene.traverse((o) => {
      if (!o.matrixAutoUpdate || keep(o)) return;
      // a parent that moves (a zombie, a person, the viewmodel): its children move with it, they need not be frozen
      const s = still.get(o);
      if (!s) { still.set(o, { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), t: now }); return; }
      if (!s.p.equals(o.position) || !s.q.equals(o.quaternion) || !s.s.equals(o.scale)) { s.p.copy(o.position); s.q.copy(o.quaternion); s.s.copy(o.scale); s.t = now; return; }
      if (now - s.t < 2000) return;
      o.updateMatrix(); o.matrixAutoUpdate = false; o.userData.ykFrozen = true; frozen.push({ o, p: s.p, q: s.q, s: s.s }); still.delete(o); stat.frozen++;
    });
  };
  const guard = () => {
    for (let i = frozen.length - 1; i >= 0; i--) {
      const F = frozen[i], o = F.o;
      if (!o.parent) { frozen.splice(i, 1); continue; }
      if (F.p.equals(o.position) && F.q.equals(o.quaternion) && F.s.equals(o.scale)) continue;
      // moved by code since it was frozen: awake, and in its place before this draw
      o.matrixAutoUpdate = true; o.userData.ykFrozen = false; never.add(o); frozen.splice(i, 1); stat.woken++;
      o.updateMatrixWorld(true);
    }
  };
  G.freezeCheck = () => { let bad = 0; for (const F of frozen) if (!F.p.equals(F.o.position) || !F.q.equals(F.o.quaternion) || !F.s.equals(F.o.scale)) bad++; return bad; };

  // ---- the automatic quality
  const LEVELS = [
    { far: 60, fog: 1, shadow: 2048, shadowFar: 0, deadFar: 0 },
    { far: 46, fog: 1.25, shadow: 1024, shadowFar: 14, deadFar: 0 },
    { far: 34, fog: 1.6, shadow: 512, shadowFar: 10, deadFar: 22 },
  ];
  const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const ours = new Set();
  const pinned = ['0', '1', '2'].includes(Q.get('q')) ? Number(Q.get('q')) : null;
  const A = G.autoQuality = { level: pinned ?? 0, pinned: pinned != null, log: [], set: null };
  let base = null, fogBase = null, acc = 0, n = 0, winT = 0, goodT = 0, coolT = 0;
  const apply = () => {
    const L = LEVELS[A.level], cam = ctx.camera, sc = ctx.scene;
    if (!base) base = { far: cam.far };
    const far = Math.min(base.far, L.far);
    if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); }
    // the stage's look sets its own fog; ours is that times the level's factor
    if (sc.fog && sc.fog.density != null) {
      if (fogBase == null || !ours.has(sc.fog.density)) fogBase = sc.fog.density;   // a value we did not write: the stage's own
      const v = fogBase * L.fog; if (sc.fog.density !== v) { sc.fog.density = v; ours.add(v); }
    }
    sc.traverse((o) => {
      if (!o.isLight || !o.castShadow || !o.shadow) return;
      if (!o.userData.ykShadow) o.userData.ykShadow = { size: o.shadow.mapSize.x, far: o.shadow.camera.far };
      const want = Math.min(o.userData.ykShadow.size, L.shadow);
      if (o.shadow.mapSize.x !== want) { o.shadow.mapSize.set(want, want); if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } }
      const sf = L.shadowFar ? Math.min(o.userData.ykShadow.far, L.shadowFar) : o.userData.ykShadow.far;
      if (o.shadow.camera.far !== sf) { o.shadow.camera.far = sf; o.shadow.camera.updateProjectionMatrix(); }
    });
  };
  A.set = (lv, why = 'set') => { lv = Math.max(0, Math.min(LEVELS.length - 1, lv)); if (lv === A.level) return; A.log.push({ t: Math.round(performance.now()), from: A.level, to: lv, why }); A.level = lv; if (ctx) apply(); G.emit && G.emit('quality', { level: lv, why }); };
  const deadFar = () => {
    const d = LEVELS[A.level].deadFar; if (!G.liveZombies) return;
    const c = ctx.camera.position;
    for (const L of G.liveZombies()) {
      const r = L.z && L.z.root; if (!r) continue;
      const lying = !L.alive || (L.z.state === 'lie');
      const hide = !!d && lying && Math.hypot(L.z.pos[0] - c.x, L.z.pos[2] - c.z) > d;
      if (hide) { if (r.visible) { r.visible = false; r.userData.ykFar = true; } } else if (r.userData.ykFar) { r.visible = true; r.userData.ykFar = false; }
    }
  };
  const calm = () => { A.lastT = 0; acc = 0; n = 0; winT = -3; };
  const userChoice = () => { const q = ctx.look && ctx.look.quality; return q && q.choice && q.choice !== 'auto' ? q.choice : null; };

  ext.registerSystem('yk-perf', {
    update(dt = 0.016, c, active) {
      if (!ctx) return;
      if ((scanT -= dt) <= 0) { scanT = 1; scan(); }
      if (A.level > 0 && (lookT -= dt) <= 0) { lookT = 0.5; deadFar(); apply(); }
      if (A.pinned || userChoice() || !active || (ctx.holdFrames && ctx.holdFrames())) { acc = 0; n = 0; return; }
      // the real time between frames (dt is capped at 0.1 s)
      const now = performance.now(); if (A.lastT) { acc += now - A.lastT; n++; } A.lastT = now;
      winT += dt; coolT = Math.max(0, coolT - dt);
      if (winT < 0) { acc = 0; n = 0; return; }
      if (winT < 3) return;
      const avg = n ? acc / n : 0; winT = 0; acc = 0; n = 0;
      A.avg = +avg.toFixed(1);
      if (avg > 26 && A.level < LEVELS.length - 1 && !coolT) { A.set(A.level + 1, `avg ${avg.toFixed(1)} ms`); coolT = 6; goodT = 0; return; }
      if (avg < 14 && A.level > 0) { goodT += 3; if (goodT >= 12 && !coolT) { A.set(A.level - 1, `avg ${avg.toFixed(1)} ms for 12 s`); goodT = 0; coolT = 20; } } else goodT = 0;
    },
  });
  ext.on('game:ready', (c) => {
    ctx = c;
    if (A.level) apply();
    // the guard runs after the matrices are updated and before anything is drawn
    const prev = c.scene.onBeforeRender;
    c.scene.onBeforeRender = function (...a) { guard(); if (prev) prev.apply(this, a); };
    // a stage's look (and a new block) sets the fog and the far again: ours again on top
    // a block just loaded, a game just started: its first seconds are not counted (they build, they upload)
    c.bus.on('block:loaded', () => { calm(); if (A.level) apply(); });
    c.bus.on('stage:up', calm);
    c.bus.on('task:done', () => { if (A.level) apply(); });
  });
  ext.on('game:start', () => { calm(); if (ctx && A.level) apply(); });
}
