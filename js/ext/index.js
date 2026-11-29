// 夜勤明けの街: the game's own code. One small shared state (G) and its events (G.on / G.emit); the parts in the order they need each other:
//   sound.js   the shots, strikes and the zombies' voices          case.js     the grid case, the storage box, loot, boxes
//   combat.js  weapons, aiming, the body, the HUD                  zombies.js  the dot zombies (spawns.js: where they are)
//   people.js  the people (dot figures) and the ones who fight     story.js    talks, choices, factions, saves, the roof, the endings
//   factions.js the groups (友好 / 警戒 / 敵対), attacks on people and what follows from them (1.4.0)
// The dot look of the world (furniture, cars, light) is js/dot/index.js.
import { installSound } from './sound.js';
import { installCase } from './case.js';
import { installCombat } from './combat.js';
import { installZombies } from './zombies.js';
import { installPeople } from './people.js';
import { installStory } from './story.js';
import { installFactions } from './factions.js';
import { installBlocks } from './blocks.js';
import { installShutter } from './shutter.js';
import { installMarks } from './marks.js';
import { installPadlock } from './padlock.js';
import { installImpacts } from './impacts.js';
import { installMoves } from './moves.js';
import { installBestiary } from './bestiary.js';
import { installPlaces } from './places.js';
import { installSpeakers } from './speakers.js';
import { installRevenge } from './revenge.js';
import { installPerf } from './perf.js';
import { LOOT } from './loot.js';

export default function (ext, env = {}) {
  const L = {};
  const G = {
    manifest: env.manifest || {},
    lootDefs: LOOT,
    on: (ev, fn) => { (L[ev] = L[ev] || []).push(fn); },
    emit: (ev, e) => { for (const fn of L[ev] || []) { try { fn(e); } catch (err) { console.error('[yakinake]', ev, err); } } },
  };
  installSpeakers(ext, G);   // 1.11.0 #11: first, so its gate is in place before any module speaks
  installSound(ext, G);
  installCase(ext, G);
  installCombat(ext, G);
  installZombies(ext, G);
  installPeople(ext, G);
  installStory(ext, G);
  installFactions(ext, G);
  installRevenge(ext, G);   // 1.11.0 #10: after the groups (a killing turns the group first, then the other one runs)
  installBlocks(ext, G);
  installShutter(ext, G);
  installMarks(ext, G);
  installPadlock(ext, G);   // 1.12.0: the storeroom's padlock, seen
  installImpacts(ext, G);
  installMoves(ext, G);
  installBestiary(ext, G);
  installPlaces(ext, G);
  installPerf(ext, G);   // 1.11.0 #16: still things frozen, the automatic quality
  G.targets = () => [...(G.zombieTargets ? G.zombieTargets() : []), ...(G.peopleTargets ? G.peopleTargets() : [])];
  // what stops a bullet: the walls, doors, floors and furniture of the world (not the pickups, the people or the marks)
  let solid = [], solidAt = -1e9;
  G.solidMeshes = () => {
    const now = performance.now();
    if (now - solidAt > 2000 && G.ctx) {
      solidAt = now; solid = [];
      G.ctx.world.group.traverse((o) => {
        if (!o.isMesh || o.visible === false || !o.material || o.material.visible === false) return;
        const n = String(o.name || ''), pn = String((o.parent && o.parent.name) || '');
        if (/^(station|item|doc|loot|log|person|zombie|stlook|lamp|warm)/.test(n) || /^(station|item|doc|loot|log|person|zombie)/.test(pn)) return;
        if (o.material.transparent && o.material.opacity < 0.5) return;
        solid.push(o);
      });
      spheres = null;
    }
    return solid;
  };
  // 1.11.0 (2026-11-28 #16 重たい): the solids a ray can meet - those whose bounding sphere comes within reach of the segment. A ray against
  // all of them cost three thousand mesh tests (the sight of every zombie spotted, the aim tag, the people's eyes: 1,500 a frame on the
  // shopping street). The spheres are taken when the list is (every 2 s); a thing that moves (a door) gets 0.8 m more.
  let spheres = null;
  G.solidAlong = (ray, far) => {
    const list = G.solidMeshes();
    if (!spheres) {
      const T = G.ctx.THREE;
      spheres = list.map((o) => { const g = o.geometry; if (!g) return null; if (!g.boundingSphere) g.computeBoundingSphere(); const S = g.boundingSphere.clone().applyMatrix4(o.matrixWorld); return { o, x: S.center.x, y: S.center.y, z: S.center.z, r: S.radius + (o.matrixAutoUpdate ? 0.8 : 0.05) }; }).filter(Boolean);
      void T;
    }
    const O = ray.origin, D = ray.direction, out = [];
    for (const s of spheres) {
      const cx = s.x - O.x, cy = s.y - O.y, cz = s.z - O.z;
      let t = cx * D.x + cy * D.y + cz * D.z; if (t < -s.r || t > far + s.r) continue; t = Math.max(0, Math.min(far, t));
      const ex = cx - D.x * t, ey = cy - D.y * t, ez = cz - D.z * t;
      if (ex * ex + ey * ey + ez * ez <= s.r * s.r) out.push(s.o);
    }
    return out;
  };
  ext.on('game:ready', (ctx) => { G.ctx = ctx; if (typeof window !== 'undefined') window.__yk = G; });
  // 1.6.0 (play test 2 #1 「机が小さすぎる」): the view was 72° high - on a wide screen everything looked small and far. 62° on a wide
  // screen (about 92° across at 16:9); a phone held upright keeps 72° (it is narrow already). The look-to of the first reveal zooms from this.
  const FOV_WIDE = 62, FOV_TALL = 72;
  const fitFov = () => { const c = G.ctx && G.ctx.camera; if (!c) return; const f = c.aspect < 1 ? FOV_TALL : FOV_WIDE; if (Math.abs((c.userData.ykFov || 0) - f) > 0.1) { c.fov = f; c.userData.ykFov = f; c.updateProjectionMatrix(); } };
  ext.on('game:ready', () => { fitFov(); if (typeof window !== 'undefined') addEventListener('resize', () => setTimeout(fitFov, 0)); });
  ext.on('player:dead', () => { G.deaths = (G.deaths || 0) + 1; });
  ext.on('bus:error', ({ name, error }) => console.error('[yakinake]', name, error && error.stack ? error.stack.split('\n').slice(0, 3).join(' ') : String(error)));
}
