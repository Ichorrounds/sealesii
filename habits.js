// Remembers skips and full listens. No page or network access, so it can be tested alone.
// A habit is [skips, listens, when] with both counts fading by half every 90 days, plus the plain totals to show.
const Habits = {
  HALF: 90 * 864e5,
  fade(h, now) { const k = 0.5 ** (Math.max(0, now - h[2]) / Habits.HALF); return [h[0] * k, h[1] * k]; },

  // part: how much of the song was heard, 0 to 1. Between half and 80% says nothing either way.
  note(all, id, part, now = Date.now(), n = 1) {
    const skip = part < 0.5, full = part >= 0.8;
    if (!skip && !full) return null;
    const old = all[id] || [0, 0, now, 0, 0], when = Math.max(old[2], now), k = Habits.fade(old, when), own = 0.5 ** ((when - now) / Habits.HALF) * n;
    all[id] = [k[0] + (skip ? own : 0), k[1] + (full ? own : 0), when, old[3] + (skip ? n : 0), old[4] + (full ? n : 0)];
    return skip ? 'skip' : 'full';
  },

  // 1 for a song with no history, up to about 4 for favourites, down to 0.04 for constant skips. Never 0.
  weight(all, id, now = Date.now()) {
    if (!all[id]) return 1;
    const [s, f] = Habits.fade(all[id], now), r = (f + 1) / (f + s + 2);
    return Math.max(0.04, 4 * r * r);
  },

  // rows: a Google Takeout watch history. length: id -> song length, or 0 when it isn't in the library.
  // A song was skipped if the next thing started before half of it could have played.
  fromHistory(all, rows, length, since = 0, mine = []) {
    const plays = rows.map(r => ({ id: /[?&]v=([\w-]{11})/.exec(r?.titleUrl || '')?.[1], t: Date.parse(r?.time) }))
      .filter(p => p.id && p.t).sort((a, b) => a.t - b.t);
    const out = { skip: 0, full: 0, last: since };
    for (let i = 0; i < plays.length - 1; i++) {
      const { id, t } = plays[i], ms = length(id), gap = plays[i + 1].t - t;
      if (t <= since) continue;
      out.last = t;
      if (!ms || gap > ms * 1.5 + 6e5) continue;                                  // not a song you keep, or the end of a session
      if (mine.some(m => m[0] === id && Math.abs(m[1] - t) < ms + 6e5)) continue; // already counted when played in Sealesii
      const got = Habits.note(all, id, gap / ms, t);
      if (got) out[got]++;
    }
    return out;
  },

  // Takeout arrives as a zip. This finds the history inside it without a library.
  async read(file) {
    const buf = await file.arrayBuffer(), v = new DataView(buf), text = b => new TextDecoder().decode(b);
    const history = s => { try { const j = JSON.parse(s); return Array.isArray(j) && j.some(r => /watch\?v=/.test(r?.titleUrl || '')) ? j : null; } catch { return null; } };
    if (buf.byteLength < 4 || v.getUint32(0, true) !== 0x04034b50) return history(text(buf));
    let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) return null;
    for (let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); n--;) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      const name = text(new Uint8Array(buf, p + 46, nl));
      if (/\.json$/i.test(name)) {
        const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Uint8Array(buf, from, size);
        const got = history(how ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : text(raw));
        if (got) return got;
      }
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return null;
  },
};
if (typeof module !== 'undefined') module.exports = Habits;
