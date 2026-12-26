// Pure mix-building logic: no page or network access, so it can be tested alone.
const Mix = {
  shuffle(list, rnd = Math.random) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  // Weighted shuffle: a song with twice the weight tends to come up twice as early.
  order(list, weight, rnd = Math.random) {
    return list.map(t => [Math.log(1 - rnd()) / weight(t), t]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  },

  // Puts chosen songs in a random order, so favourites don't all come first, with the same artist kept apart.
  arrange(list, spread = true, rnd = Math.random) {
    let best = null, least = Infinity;
    for (let go = 0; go < 20 && least; go++) {
      const rest = Mix.shuffle(list, rnd), out = [];
      let bad = 0;
      while (rest.length) {
        const near = spread ? out.slice(-3).map(t => t.artist) : [];
        let i = rest.findIndex(t => !near.includes(t.artist));
        if (i < 0) { i = 0; bad++; }
        out.push(rest.splice(i, 1)[0]);
      }
      if (bad < least) { best = out; least = bad; }
    }
    return best;
  },

  // The same recording often exists under several IDs (single, album, deluxe).
  key: t => (t.name + '|' + t.artist).toLowerCase().replace(/\s*[-(\[].*?(remaster|version|edit|mono|stereo).*?(?=\||$)/g, ''),

  // sources: [{tracks, weight}]; skip: Set of uris; minutes: target length.
  build({ sources, minutes, skip = new Set(), spread = true, max = 100, weight = () => 1, rnd = Math.random }) {
    const pools = sources.filter(s => s.weight > 0).map(s => ({
      weight: s.weight, taken: 0,
      left: Mix.order(s.tracks.filter(t => t.uri && t.ms > 0 && !skip.has(t.uri)), weight, rnd),
    }));
    const out = [], used = new Set();
    let left = minutes * 60000;
    const free = p => (p.left = p.left.filter(t => !used.has(Mix.key(t)))).length;
    const clash = t => spread && out.slice(-3).some(o => o.artist === t.artist);
    const take = (p, t) => { used.add(Mix.key(t)); out.push(t); p.taken += t.ms; left -= t.ms; };

    while (left > 0 && out.length < max) {
      const live = pools.filter(free);
      if (!live.length) break;
      // Whichever tape is furthest behind its share of the time goes next.
      live.sort((a, b) => a.taken / a.weight - b.taken / b.weight);
      if (left < 6 * 60000) {
        // Last song: the one that lands closest to the end, clashing artists last.
        const all = live.flatMap(p => p.left.map(t => ({ p, t, off: Math.abs(left - t.ms) })));
        const dull = x => weight(x.t) < 0.5;
        all.sort((a, b) => dull(a) - dull(b) || clash(a.t) - clash(b.t) || a.off - b.off);
        const best = all[0].off <= 45000 ? all[0] : all.sort((a, b) => a.off - b.off)[0];
        if (best.off < left) take(best.p, best.t);
        break;
      }
      const p = live[0];
      take(p, p.left.find(t => !clash(t)) || p.left[0]);
    }
    return Mix.arrange(out, spread, rnd);
  },

  total: list => list.reduce((s, t) => s + t.ms, 0),
};
if (typeof module !== 'undefined') module.exports = Mix;
