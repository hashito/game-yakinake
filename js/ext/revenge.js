// 1.11.0 (2026-11-28 #10 「味方を殺した場合後半で復讐されるなどそういったイベントも増やしてください」): a killing comes back later.
//   - 仁科 / 権藤: kill one of the mart's two and the other runs (「……覚えてろ」); an apron with blood lies at the police station's door,
//     and in the car park behind the station (P_URA) he is waiting and fights to the end
//   - 森: kill 片桐 and 森 gets away; a note on the tower's door (「先生へ。片桐さんの分だ。——森」), and in the tower's lobby he shoots
//     from cover
//   - 片桐's group will not join a doctor who killed 宮下 or 戸川 (she was to pick 宮下 up in the patrol car): 手を組む is not offered
//   - the ending says what came of it (one line each)
// Each is told first (a line at the killing, a sign before the place), so cause and effect can be joined. The state is flags
// (revenge:<id> = 'wait' -> 'met'; refused:alliance), kept by the save and the log save like every flag (#15).
// 1.12.0 (director critique of 1.11.0: 「報復を倒した後の余韻が短い」): the one who came back for the other falls - then two thoughts, a
// little apart (what is seen on the body, what it meant), and something of theirs on the body to look at ([E], marked): a paper that says
// who they were to each other, read in its own window; the thought after it stays in 手帳, and the ending names it.
import * as THREE from 'three';
import { renderDocWindow } from '../kit/paper-doc.js';

const AFTER = {
  nishina: { lines: ['……仁科くんの手に、店のエプロンの紐が巻きついている。', '店長の仇。それだけを抱えて、ここまで走ってきたんだ。'],
    label: '仁科くんのポケット', title: '丸福マートのシフト表',
    text: '十一月の、遅番のシフト表。\n「仁科　22:00〜6:00」の横に、太いペンの書き込み。\n「無理するな。腹が減ったら廃棄の弁当を食え。――権藤」',
    feeling: '……あの二人は、本当に、親子みたいだったんだ。', end: '仁科くんのポケットには、店長の書き込みのあるシフト表が入っていた。' },
  gondo: { lines: ['……権藤さんの胸ポケットから、折りたたんだ紙がのぞいている。', '仁科くんのことを、最後まで「うちの子」と呼んでいた。'],
    label: '権藤さんの胸ポケット', title: '仁科の履歴書（写し）',
    text: '「志望の動機：家から近いから」\nその下に、赤いペンの字。\n「近いからでいい。来てくれて助かる。――店長」\n角が何度も折られて、柔らかくなっている。',
    feeling: '私が、あの店の二人を、二人とも終わらせた。', end: '権藤さんの胸ポケットには、仁科くんの履歴書の写しが入っていた。' },
  mori: { lines: ['……森さんの銃は、撃ち尽くしていた。', '片桐さんの分。最後まで、それだけを言っていた。'],
    label: '森さんの手帳', title: '森の手帳',
    text: '「片桐さんに言われたこと」\n・夜は、無線を切らない\n・弾は、数えて撃つ\n・病院の宮下さんを、パトカーで迎えに行く\n最後の行に、二本の横線が引いてある。',
    feeling: '迎えに行くはずだった人たちを、私は……。', end: '森さんの手帳には、片桐さんに言われたことが書き留めてあった。' },
};
const AVENGE = {
  nishina: { for: 'gondo', block: 'P', room: 'P_URA', at: [125, 15, Math.PI], sign: 'P_LOBBY', fight: 'melee',
    run: '仁科が、裏口から走って出ていった。「……店長を。覚えてろ」',
    signLine: '署の入口に、丸福マートのエプロンが捨ててある。血がついている。……仁科くんのだ。',
    meet: '仁科「店長の仇だ。……先生でも、許さない」',
    end: '丸福マートの仁科くんは、店長の仇を討ちに、署の裏まで追ってきた。' },
  gondo: { for: 'nishina', block: 'P', room: 'P_URA', at: [125, 15, Math.PI], sign: 'P_LOBBY', fight: 'melee',
    run: '権藤が、店の奥へ消えた。「……仁科を。お前の顔は、忘れない」',
    signLine: '署の入口に、丸福マートの名札が落ちている。「権藤」。血で汚れている。',
    meet: '権藤「仁科は、うちの子みたいなもんだった。……来い」',
    end: '丸福マートの権藤さんは、仁科くんの仇を討ちに、署の裏まで追ってきた。' },
  mori: { for: 'katagiri', block: 'O', room: 'O_LOBBY', at: [140, 10, -Math.PI / 2], sign: 'O_PLAZA', fight: 'gun',
    run: '森が、署の奥へ走った。「片桐さんを……！ 許さない」',
    signLine: 'ビルの戸に、走り書きが貼ってある。「先生へ。片桐さんの分だ。——森」',
    meet: '森「片桐さんの分だ！」',
    end: '署の森さんは、片桐さんの仇を討ちに、ビルのロビーで待っていた。' },
};
export const avengersOf = (flags, block) => Object.keys(AVENGE).filter((id) => AVENGE[id].block === block && flags[`revenge:${id}`] && !flags[`dead:${id}`]);

export function installRevenge(ext, G) {
  let ctx = null;
  const flag = (k, v = true) => { G.flags[k] = v; G.emit('flag', { k, v }); };
  G.avengersOf = (block) => avengersOf(G.flags || {}, block);
  G.revengeSeen = [];
  G.avengerFor = (who) => { const A = AVENGE[who]; return A && !G.flags[`revenge:${who}`] ? A.for : null; };   // whom he would avenge (js/ext/factions.js: he does not shout, he runs)
  // the killing: the other one runs, and says so
  G.on('person:killed', ({ id }) => {
    for (const [who, A] of Object.entries(AVENGE)) {
      if (A.for !== id || G.isDead(who) || G.flags[`revenge:${who}`]) continue;
      flag(`revenge:${who}`, 'wait');
      const p = G.person(who); if (p) { G.flee && G.flee(who); setTimeout(() => G.showPerson && G.showPerson(who, false), 2600); }
      setTimeout(() => { if (ctx && !ctx.state.ended) ctx.ui.toast(A.run); }, 1800);
      G.revengeSeen.push(`run:${who}`);
    }
    if ((id === 'chisato' || id === 'genzo') && !G.flags['refused:alliance']) flag('refused:alliance', id);
    // the one who came back falls: the aftermath (after the 「……を、殺した。」 of js/ext/factions.js at 1.2 s)
    if (AFTER[id] && G.flags[`revenge:${id}`] === 'met') {
      const A = AFTER[id];
      setTimeout(() => { if (ctx && !ctx.state.ended) ctx.ui.say(A.lines[0], 5.5); }, 4200);
      setTimeout(() => { if (ctx && !ctx.state.ended) ctx.ui.say(A.lines[1], 5.5); }, 10500);
      setTimeout(() => keepsake(id), 2600);
      G.revengeSeen.push(`after:${id}`);
    }
  });
  // the keepsake on the body: a box over it to [E], marked (js/ext/marks.js 'keepsake'), gone once read
  const keeps = new Map();
  function keepsake(who) {
    if (!ctx || keeps.has(who) || G.flags[`revenge:${who}:kept`] || !AFTER[who]) return;
    const p = G.person(who); if (!p || !p.f || !p.f.root) return;
    const o = p.f.root.position, y = ctx.world.floorY(p.floor || 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.5), new THREE.MeshBasicMaterial({ visible: false }));
    b.position.set(o.x, y + 0.2, o.z); b.name = `keepsake:${who}`;
    b.userData.interact = { kind: 'keepsake', id: who, label: AFTER[who].label };
    ctx.world.group.add(b); ctx.world.interactables.push(b); keeps.set(who, b);
  }
  const unkeep = (who) => { const b = keeps.get(who); if (!b) return; b.removeFromParent(); const i = ctx.world.interactables.indexOf(b); if (i >= 0) ctx.world.interactables.splice(i, 1); keeps.delete(who); };
  ext.registerInteract('keepsake', {
    prompt: (o) => `[E] 調べる：${(AFTER[o.id] || {}).label || ''}`,
    run: (o) => {
      const A = AFTER[o.id]; if (!A) return;
      flag(`revenge:${o.id}:kept`); unkeep(o.id); G.sfx && G.sfx('paper');
      ctx.wm.open('doc', { title: A.title, size: 'm', render: (el) => renderDocWindow(el, { title: A.title, text: A.text }, { paper: true, onDone: () => ctx.wm.close() }) });
      const after = () => { if (ctx.wm.isOpen) { setTimeout(after, 300); return; } ctx.monologue(A.feeling, 5); };
      setTimeout(after, 400);
      G.revengeSeen.push(`kept:${o.id}`); ctx.save && ctx.save();
    },
  });
  G.keepsakeOf = (who) => keeps.get(who) || null;
  // the sign before the place, then the meeting
  let lastRoom = null;
  ext.registerSystem('yk-revenge', {
    update() {
      if (!ctx || !ctx.state.started || ctx.state.ended) return;
      // back from a save or a death: the keepsake of one who lies here is still there until read
      for (const who of Object.keys(AFTER)) if (!keeps.has(who) && G.flags[`revenge:${who}`] === 'met' && G.isDead(who) && !G.flags[`revenge:${who}:kept`] && G.person(who)) keepsake(who);
      const room = ctx.state.room; if (room === lastRoom) return; lastRoom = room;
      for (const [who, A] of Object.entries(AVENGE)) {
        const st = G.flags[`revenge:${who}`]; if (!st || G.isDead(who)) continue;
        if (room === A.sign && !G.flags[`revenge:${who}:sign`]) { flag(`revenge:${who}:sign`); ctx.ui.say(A.signLine, 6); G.revengeSeen.push(`sign:${who}`); }
        if (room === A.room && st === 'wait') meet(who, A);
      }
    },
  });
  function meet(who, A) {
    const p = G.person(who); if (!p) return;
    flag(`revenge:${who}`, 'met');
    if (!G.flags[`revenge:${who}:sign`]) flag(`revenge:${who}:sign`);
    G.placePerson(who, A.room, A.at[0], A.at[1], A.at[2]);
    p.ok = true; p.okDown = true;   // no question before striking back (#9) and none at one who has given up
    ctx.ui.toast(A.meet);
    setTimeout(() => { if (A.fight === 'gun') G.shootAt && G.shootAt([who]); else G.fight && G.fight([who]); }, 900);
    G.revengeSeen.push(`meet:${who}`);
    ctx.save && ctx.save();
  }
  G.revengeMeet = (who) => { const A = AVENGE[who]; if (A) meet(who, A); };
  // 片桐 will not join (story.js T_KATA asks G.allianceRefused())
  G.allianceRefused = () => {
    const id = G.flags['refused:alliance']; if (!id) return null;
    const name = id === 'chisato' ? '宮下さん' : '戸川さん';
    return `${name}を殺したのは、あなたね。無線で聞いた。……迎えに行く約束だったのに。手は組めない。`;
  };
  // the ending says what came of it
  const epilogue = () => {
    const out = [];
    for (const [who, A] of Object.entries(AVENGE)) if (G.flags[`revenge:${who}`] === 'met') out.push(A.end + (G.isDead(who) ? '私は、その人も殺した。' : '') + (G.flags[`revenge:${who}:kept`] ? AFTER[who].end : ''));
    if (G.flags['refused:alliance']) out.push('署の片桐さんは、病院でのことを知って、私と手を組まなかった。');
    return out.length ? `\n\n${out.join('\n')}` : '';
  };
  G.revengeEpilogue = epilogue;
  ext.on('game:ready', (c) => {
    ctx = c;
    for (const e of c.data.endings || []) {
      if (e.__ykRevenge) continue;
      const base = e.text; e.__ykRevenge = true;
      Object.defineProperty(e, 'text', { configurable: true, enumerable: true, get: () => (typeof base === 'string' ? base + epilogue() : base) });
    }
  });
}
