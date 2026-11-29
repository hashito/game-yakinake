// 1.11.0 (2026-11-28 #10 「味方を殺した場合後半で復讐されるなどそういったイベントも増やしてください」): a killing comes back later.
//   - 仁科 / 権藤: kill one of the mart's two and the other runs (「……覚えてろ」); an apron with blood lies at the police station's door,
//     and in the car park behind the station (P_URA) he is waiting and fights to the end
//   - 森: kill 片桐 and 森 gets away; a note on the tower's door (「先生へ。片桐さんの分だ。——森」), and in the tower's lobby he shoots
//     from cover
//   - 片桐's group will not join a doctor who killed 宮下 or 戸川 (she was to pick 宮下 up in the patrol car): 手を組む is not offered
//   - the ending says what came of it (one line each)
// Each is told first (a line at the killing, a sign before the place), so cause and effect can be joined. The state is flags
// (revenge:<id> = 'wait' -> 'met'; refused:alliance), kept by the save and the log save like every flag (#15).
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
  });
  // the sign before the place, then the meeting
  let lastRoom = null;
  ext.registerSystem('yk-revenge', {
    update() {
      if (!ctx || !ctx.state.started || ctx.state.ended) return;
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
    for (const [who, A] of Object.entries(AVENGE)) if (G.flags[`revenge:${who}`] === 'met') out.push(A.end + (G.isDead(who) ? '私は、その人も殺した。' : ''));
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
