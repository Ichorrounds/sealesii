// Moves what Sealesii has learned between devices with a code you copy and paste.
// Each device keeps its own counts and a copy of the others', so adding the same code twice changes nothing.
const Transfer = {
  // One view of every device's habits. A song you told it to forget stays forgotten unless there is something newer.
  join(maps, forgot = {}) {
    const out = {};
    for (const m of maps) for (const id in m) {
      const h = m[id], o = out[id];
      if (h[2] <= (forgot[id] || 0)) continue;
      if (!o) { out[id] = [...h]; continue; }
      const t = Math.max(o[2], h[2]), a = Habits.fade(o, t), b = Habits.fade(h, t);
      out[id] = [a[0] + b[0], a[1] + b[1], t, o[3] + h[3], o[4] + h[4]];
    }
    return out;
  },

  // me: what this device has stored. them: a cleaned code. Returns what to store.
  merge(me, them) {
    const others = { ...me.others }, forgot = { ...me.forgot }, habits = { ...me.habits };
    for (const d in them.habits) if (d !== me.device && them.habits[d].at > (others[d]?.at || 0)) others[d] = them.habits[d];
    for (const id in them.forgot) forgot[id] = Math.max(forgot[id] || 0, them.forgot[id]);
    for (const id in habits) if (habits[id][2] <= (forgot[id] || 0)) delete habits[id];
    const naps = new Map(), mixes = new Map(), binned = [...new Set([...me.binned, ...them.binned])].slice(-200);
    for (const n of [...me.naps, ...them.naps]) if (!naps.has(n.id) || (n.at || 0) > (naps.get(n.id).at || 0)) naps.set(n.id, n);
    for (const m of [...me.made, ...them.made]) if (!binned.includes(m.list)) mixes.set(m.list, { ...m, seen: !!(m.seen || mixes.get(m.list)?.seen) });
    return {
      habits, others, forgot, binned, naps: [...naps.values()], made: [...mixes.values()].sort((a, b) => b.at - a.at).slice(0, 30),
      takeout: them.takeout.last > me.takeout.last ? them.takeout : me.takeout, client: me.client || them.client, set: me.set || them.set,
    };
  },

  small: map => Object.fromEntries(Object.entries(map).map(([id, h]) => [id, [+h[0].toFixed(2), +h[1].toFixed(2), Math.floor(h[2] / 6e4), h[3], h[4]]])),
  mins: map => Object.fromEntries(Object.entries(map).map(([id, t]) => [id, Math.ceil(t / 6e4)])),

  bundle(me, now = Date.now()) {
    const habits = { [me.device]: [now, Transfer.small(me.habits)] };
    for (const d in me.others) habits[d] = [me.others[d].at, Transfer.small(me.others[d].map)];
    return { v: 1, client: me.client, habits, forgot: Transfer.mins(me.forgot), takeout: [me.takeout.last, Transfer.small(me.takeout.map)], naps: me.naps, made: me.made, binned: me.binned, set: me.set };
  },

  // Rebuilds everything from scratch, keeping only values of the right kind, since a code could come from anywhere.
  clean(x) {
    if (x?.v !== 1) return null;
    const num = (n, hi = 1e14) => typeof n === 'number' && n >= 0 && n <= hi, song = id => typeof id === 'string' && /^[\w-]{11}$/.test(id), words = s => String(s ?? '').slice(0, 200);
    const list = a => (Array.isArray(a) ? a : []), ids = a => list(a).filter(song).slice(0, 200), when = (n, d = 0) => (num(n) ? n : d);
    const map = m => { const o = {}; for (const [id, h] of Object.entries(m || {})) if (song(id) && Array.isArray(h) && h.length === 5 && h.every(n => num(n, 1e9))) o[id] = [h[0], h[1], h[2] * 6e4, h[3], h[4]]; return o; };
    const habits = {}, forgot = {}, picks = {}, s = x.set;
    for (const [d, v] of Object.entries(x.habits || {})) if (/^[a-z0-9]{8}$/.test(d) && Array.isArray(v) && num(v[0])) habits[d] = { at: v[0], map: map(v[1]) };
    for (const [id, t] of Object.entries(x.forgot || {})) if (song(id) && num(t, 1e9)) forgot[id] = t * 6e4;
    if (s && typeof s === 'object') for (const [id, w] of Object.entries(s.picks || {})) if (/^[\w-]{2,64}$/.test(id) && num(w, 10) && w >= 1) picks[id] = w;
    return {
      habits, forgot, client: /^[\w-]+\.apps\.googleusercontent\.com$/.test(x.client) ? x.client : null,
      takeout: { last: when(x.takeout?.[0]), map: map(x.takeout?.[1]) }, binned: list(x.binned).filter(b => /^[\w-]{2,64}$/.test(b)),
      naps: list(x.naps).filter(n => song(n?.id) && num(n.until)).map(n => ({ id: n.id, name: words(n.name), artist: words(n.artist), until: n.until, at: when(n.at) })),
      made: list(x.made).filter(m => /^[\w-]{2,64}$/.test(m?.list) && ids(m.ids).length).map(m => ({ list: m.list, name: words(m.name), ids: ids(m.ids), at: when(m.at), seen: !!m.seen })),
      set: s && typeof s === 'object' ? {
        picks, minutes: num(s.minutes, 240) && s.minutes >= 10 ? s.minutes : 45, seed: when(s.seed, 7), name: words(s.name).slice(0, 80),
        learn: s.learn !== false, fresh: s.fresh !== false, short: s.short !== false, spread: s.spread !== false, not: ids(s.not), extra: ids(s.extra), mix: ids(s.mix),
      } : null,
    };
  },

  async pack(data) {
    let bytes = new TextEncoder().encode(JSON.stringify(data)), kind = 0;
    try { bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); kind = 1; } catch {}
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return `SEAL${kind}.${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
  },
  // Returns null for anything that isn't a whole code. Messaging apps may add spaces or line breaks.
  async unpack(text) {
    const m = /SEAL([01])\.([\w-]+)/.exec(String(text).replace(/\s+/g, ''));
    if (!m) return null;
    try {
      const raw = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const out = m[1] === '1' ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(raw);
      return Transfer.clean(JSON.parse(out));
    } catch { return null; }
  },
};
if (typeof module !== 'undefined') module.exports = Transfer;
