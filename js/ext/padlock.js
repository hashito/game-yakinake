// 1.12.0 (director critique of 1.11.0: 「倉庫の南京錠が暗く見落としやすい」): the storeroom's loading door (D_MART_K) had no lock to see - only
// the station's mark on a plain door in a dark room. Now on its inside face: an iron bar across it in two brackets, a brass padlock through
// the hasp that catches the light (a slow glint), and a bare bulb over the door that still burns (a warm pool on the wall). Once the lock
// is open (T_MARTLOCK) the padlock hangs open on the hasp and the bar stands against the wall; the bulb stays.
import * as THREE from 'three';

const DOOR = 'D_MART_K';

export function installPadlock(ext, G) {
  let tick = null;
  ext.registerSystem('yk-padlock', { update(dt) { if (tick) tick(dt || 0.016); } });
  ext.on('game:ready', (ctx) => {
    const d = (ctx.data.plan.doors || []).find((q) => q.id === DOOR); if (!d) return;
    // 1.12.1 (v1121-around): the padlock's station (S_MARTLOCK) is the lock on the door, not a thing standing in front of it - its box stood 0.7 m before
    // the doorway and shut the gap (0.25 m each side): nothing came through the opened door. The [E] stays, the solid goes
    // The same for every station that stands in a doorway (the armoury's, the tower's stuck door, 早瀬's room): the door is the thing
    for (const col of ctx.world.colliders) {
      if (!col.station || !col.box) continue; const b = col.box;
      for (const q of ctx.data.plan.doors || []) {
        if (q.x == null) continue; const half = (q.width || 1.4) / 2 + 0.3;
        const nx = Math.max(b.min.x - q.x, 0, q.x - b.max.x), nz = Math.max(b.min.z - q.z, 0, q.z - b.max.z);
        if (Math.hypot(nx, nz) < 0.9 && (Math.abs((b.min.x + b.max.x) / 2 - q.x) < half || Math.abs((b.min.z + b.max.z) / 2 - q.z) < half)) { col.off = true; break; }
      }
    }
    const y0 = ctx.world.floorY(0), zf = d.z - 0.15;   // the storeroom side (the room is north of the door), clear of the frame (wall 0.16 + frame)
    const iron = new THREE.MeshLambertMaterial({ color: 0x8c9096, emissive: 0x1c1e22 }); iron.name = 'yk-padlock-iron';
    const brass = new THREE.MeshLambertMaterial({ color: 0xc9a043, emissive: 0x6a4a10, emissiveIntensity: 0.9 }); brass.name = 'yk-padlock-brass';
    const bulbM = new THREE.MeshBasicMaterial({ color: 0xffe2a0 }); bulbM.name = 'yk-padlock-bulb';
    const g = new THREE.Group(); g.name = 'yk-padlock'; ctx.scene.add(g);
    const box = (w, h, dd, x, y, z, m, parent = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); o.position.set(x, y, z); parent.add(o); return o; };
    const shut = new THREE.Group(); g.add(shut);
    box(1.7, 0.09, 0.05, d.x, y0 + 1.05, zf, iron, shut);                                   // the bar, over the frame on both sides
    for (const s of [-1, 1]) box(0.09, 0.18, 0.08, d.x + s * 0.8, y0 + 1.05, zf + 0.02, iron, shut);   // its brackets, on the wall
    box(0.05, 0.1, 0.04, d.x + 0.3, y0 + 1.05, zf - 0.04, iron, shut);                       // the hasp
    const lock = box(0.085, 0.09, 0.035, d.x + 0.3, y0 + 0.97, zf - 0.07, brass, shut);       // the padlock
    box(0.06, 0.05, 0.012, d.x + 0.3, y0 + 1.035, zf - 0.07, brass, shut);                    // its shackle
    const open = new THREE.Group(); open.visible = false; g.add(open);
    box(0.05, 0.1, 0.04, d.x + 0.3, y0 + 1.05, zf - 0.04, iron, open);
    box(0.085, 0.09, 0.035, d.x + 0.33, y0 + 0.9, zf - 0.07, brass, open).rotation.z = 0.5;   // hanging open
    box(0.09, 1.7, 0.05, d.x - 1.0, y0 + 0.85, zf + 0.02, iron, open);                         // the bar against the wall
    // the bulb over the door and its warm pool; 1.12.1 (director 1.12.0: 「本物の灯りではない」): and a real light - a small warm PointLight under
    // the bulb, short reach (5 m), always in the scene (the number of lights never changes: no shader is rebuilt), dark when the player is far
    box(0.07, 0.09, 0.07, d.x, y0 + 2.25, zf - 0.1, bulbM);
    box(0.02, 0.12, 0.02, d.x, y0 + 2.36, zf - 0.1, iron);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    { const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,214,140,0.9)'); gr.addColorStop(0.45, 'rgba(255,170,90,0.35)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }
    const bulbL = new THREE.PointLight(0xffc880, 1e-4, 5, 2); bulbL.name = 'yk-padlock-light'; bulbL.position.set(d.x, y0 + 2.12, zf - 0.35); g.add(bulbL);
    const BULB_I = 2.6;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const poolM = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); poolM.name = 'yk-padlock-pool';
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), poolM); pool.position.set(d.x, y0 + 1.4, zf + 0.035); pool.rotation.y = Math.PI; g.add(pool);
    const glintM = new THREE.SpriteMaterial({ map: tex, color: 0xffe6a8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); glintM.name = 'yk-padlock-glint';
    const glint = new THREE.Sprite(glintM); glint.scale.setScalar(0.32); glint.position.copy(lock.position).add(new THREE.Vector3(0, 0, -0.03)); shut.add(glint);
    let t = 0, chk = 0;
    G.padlock = () => ({ shut: shut.visible, open: open.visible });
    G.padlockLight = () => bulbL.intensity;
    tick = (dt) => {
      t += dt; chk -= dt;
      if (chk <= 0) { chk = 0.5; const done = ctx.state.tasks.includes('T_MARTLOCK'); shut.visible = !done; open.visible = done; }
      if (shut.visible) { const k = Math.max(0, Math.sin(t * 1.6)) ** 6; glintM.opacity = 0.15 + k * 0.75; brass.emissiveIntensity = 0.7 + k * 0.8; }
      const flick = Math.random() < 0.004 ? -0.3 : 0;   // a bulb on its last wire: now and then a flicker
      poolM.opacity = 0.75 + Math.sin(t * 7.3) * 0.03 + flick;
      const c = ctx.camera.position, near = (ctx.floor || 0) === 0 && Math.hypot(c.x - d.x, c.z - d.z) < 16;
      bulbL.intensity = near ? BULB_I * (1 + Math.sin(t * 7.3) * 0.04 + flick) : 1e-4;   // never 0 (a light at 0 and back rebuilt the shaders: perf phone street)
    };
  });
}
