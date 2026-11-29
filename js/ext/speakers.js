// 1.11.0 (2026-11-28 #11 「殺した後に鍵を開けたりすると殺した人間が喋る場合があります。全ての味方との会話にフラグを設置して死んだ場合は喋らせないように」):
// every line a person speaks passes one gate. A person who is dead (flags dead:<id>, kept by the save like every flag) or gone (佐竹 once
// he has turned) says nothing more:
//   - a talk (ctx.talk) drops their lines; a talk with no living speaker left is not shown at all, or, when it carried what the player needs
//     to know next, the protagonist's own line in its place (ALT)
//   - a choice asked by them (ctx.choose who) is asked without a speaker
//   - a toast or a thought that quotes them (「名前「…」」「名前：」「名前が叫んだ」) is dropped
// What was muted is listed in G.mutedLines; G.spoken lists every speaker line that did pass (with the speaker's id), so a test can check
// that no dead person's line ever got through (tools/play/v1110-dead.mjs, the dead-* routes of tools/play-routes.mjs).
import { PEOPLE } from './people.js';

// the protagonist's line when every speaker of an informative talk is gone (what they would have said is still needed)
const ALT = {
  safe_done: [{ who: '私', text: 'カードが出た。……宮下さんは、もういない。署の人に会えたら、戸川さんのことを伝えよう。' }],
  gen_done: [{ who: '私', text: '電気が来た。……奥で、留置場の電気の錠が外れる音がした。ロビーへ戻ろう。' }],
  noguchi_done: [{ who: '私', text: '机の上に、エレベーターの鍵と走り書き。「屋上の鍵は4階の会長室の秘密箱」「扉の電気錠は2階のサーバー室の冷却で戻る」。' }],
  heli_hold: [{ who: '私', text: '下から、鎖を外された群れが来る。扉を押さえていれば、ヘリは待てる。押さえていれば、私は乗れない。' }],
  knock_mart: [{ who: '私', text: '叩いても、誰も答えない。……戸は、開いていた。' }],
  knock_cult: [{ who: '私', text: '公民館の戸を叩いた。答える声は、もうない。' }],
  knock_khan: [{ who: '私', text: '戸の向こうは、静かだ。' }],
};

export function installSpeakers(ext, G) {
  const byName = new Map(PEOPLE.map((p) => [p.name, p]));
  // dead, gone (佐竹 turned), or run off to take revenge and not met yet (js/ext/revenge.js: he is not here to speak)
  const gone = (p) => !!(p && ((G.isDead && G.isDead(p.id)) || (p.goneFlag && G.flags && G.flags[p.goneFlag]) || (G.flags && G.flags[`revenge:${p.id}`] === 'wait')));
  const personOf = (who) => byName.get(String(who || '').replace(/さん$/, '').trim()) || null;
  // a person quoted in a free line: 名前「 / 名前さん「 / 名前： / 名前が叫んだ / 名前の声
  const quoted = (text) => {
    const m = String(text || '').replace(/<[^>]+>/g, '').match(/^\s*([^\s「：:、。が]{1,4}?)(?:さん)?(?:「|：|:|が叫んだ|の声)/);
    return m ? personOf(m[1]) : null;
  };
  G.speakerGone = (who) => gone(personOf(who));
  G.mutedLines = []; G.spoken = [];
  const mute = (kind, who, text, src) => { G.mutedLines.push({ kind, who, text: String(text || '').slice(0, 60), src }); };
  const pass = (kind, who, text) => { const p = personOf(who); if (p) G.spoken.push({ kind, id: p.id, who, dead: gone(p), text: String(text || '').slice(0, 60) }); };

  ext.on('game:ready', (c) => {
    // talks
    const talk0 = c.talk;
    c.talk = (src, o = {}) => {
      const name = typeof src === 'string' ? src : 'lines';
      const lines = typeof src === 'string' ? (c.data.talk && c.data.talk[src]) || [] : src || [];
      const kept = lines.filter((L) => { if (gone(personOf(L.who))) { mute('talk', L.who, L.text, name); return false; } return true; });
      if (kept.length === lines.length) { for (const L of kept) pass('talk', L.who, L.text); return talk0(src, o); }
      const speakers = lines.filter((L) => personOf(L.who)), alive = kept.filter((L) => personOf(L.who));
      // every speaker gone: the talk is not held (the protagonist answering no one makes no sense) - its ALT line if it carried news
      if (speakers.length && !alive.length) { const alt = ALT[name]; return alt ? talk0(alt, o) : Promise.resolve(true); }
      for (const L of kept) pass('talk', L.who, L.text);
      return kept.length ? talk0(kept, o) : Promise.resolve(true);
    };
    // choices: asked without the speaker
    const choose0 = c.choose;
    c.choose = (q) => {
      if (q && gone(personOf(q.who))) { mute('choose', q.who, q.text, 'choose'); q = { ...q, who: '' }; } else if (q) pass('choose', q.who, q.text);
      return choose0(q);
    };
    // toasts and thoughts that quote a person
    for (const k of ['toast', 'say']) {
      const f0 = c.ui[k] && c.ui[k].bind(c.ui); if (!f0) continue;
      const f = (text, ...rest) => { const p = quoted(text); if (p && gone(p)) { mute(k, p.name, text, k); return undefined; } if (p) pass(k, p.name, text); return f0(text, ...rest); };
      for (const key of Object.keys(c.ui[k])) f[key] = c.ui[k][key];   // ui.say.remember and the like stay
      c.ui[k] = f;
    }
  });
}
