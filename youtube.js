// Two music sources with the same methods: Live (your YouTube account) and Demo (made-up songs).
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('flipside-yt.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('flipside-yt.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem('flipside-yt.' + k); } catch {} },
};
const DAY = 864e5;

const Auth = {
  redirect: () => location.origin + location.pathname,
  start(client) {
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    store.set('client', client); store.set('pending', state);
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: client, redirect_uri: Auth.redirect(), response_type: 'token',
      scope: 'https://www.googleapis.com/auth/youtube', include_granted_scopes: 'true', state,
    }));
  },
  // Runs on load. Google puts the result after the # when it sends the person back.
  finish() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (!q.has('access_token') && !q.has('error')) return false;
    history.replaceState(null, '', Auth.redirect());
    const want = store.get('pending'); store.del('pending');
    if (q.has('error')) throw new Error(q.get('error') === 'access_denied' ? 'YouTube was not connected because the request was cancelled or not allowed.' : 'YouTube could not connect: ' + q.get('error'));
    if (!want || want !== q.get('state')) throw new Error('That login link was out of date. Try connecting again.');
    store.set('auth', { access: q.get('access_token'), exp: Date.now() + q.get('expires_in') * 1000 });
    return true;
  },
  ok: () => (store.get('auth')?.exp || 0) > Date.now() + 60000,
};

const Live = {
  demo: false,
  async call(method, path, query = {}, body) {
    if (!Auth.ok()) throw Object.assign(new Error('Signed out'), { signIn: true });
    const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams(query), {
      method, headers: { Authorization: 'Bearer ' + store.get('auth').access, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const d = await r.json().catch(() => null);
    if (r.ok) return d;
    if (r.status === 401) store.del('auth');
    throw Object.assign(new Error((d?.error?.message || 'YouTube error ' + r.status).replace(/<[^>]*>/g, '')), { status: r.status, reason: d?.error?.errors?.[0]?.reason, signIn: r.status === 401 });
  },
  async pages(path, query, cap = 20) {
    const out = []; let pageToken;
    for (let i = 0; i < cap; i++) {
      const d = await Live.call('GET', path, { ...query, maxResults: 50, ...(pageToken && { pageToken }) });
      out.push(...(d.items || [])); pageToken = d.nextPageToken;
      if (!pageToken) break;
    }
    return out;
  },

  ms(iso) { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || ''); return m ? (((+m[1] || 0) * 24 + (+m[2] || 0)) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0)) * 1000 : 0; },
  // Official tracks come from "Artist - Topic" channels; other uploads usually put the artist in the title.
  names(title, channel) {
    let artist = (channel || '').replace(/ - Topic$/, '').replace(/VEVO$/, ''), name = title;
    const cut = title.indexOf(' - ');
    if (!/ - Topic$/.test(channel) && cut > 0) { artist = title.slice(0, cut); name = title.slice(cut + 3); }
    name = name.replace(/\s*[([](official|lyric|lyrics|audio|visuali[sz]er|music video|hd|hq|4k)[^)\]]*[)\]]/gi, '').trim() || title;
    return { name, artist: artist.trim() };
  },
  song: v => ({ id: v.id, ms: Live.ms(v.contentDetails?.duration), ...Live.names(v.snippet.title, v.snippet.channelTitle) }),
  async videos(ids) {
    const out = [];
    for (let i = 0; i < ids.length; i += 50) out.push(...((await Live.call('GET', 'videos', { part: 'snippet,contentDetails', id: ids.slice(i, i + 50).join(',') })).items || []));
    return out.map(Live.song);
  },

  // Reads every playlist, then works out which songs have gone since last time.
  async sync(old, progress) {
    const songs = {}, lists = [], gone = [], now = Date.now();
    const was = id => old?.lists.find(l => l.id === id);
    const lose = (id, list) => {
      const before = old?.gone.find(g => g.id === id && g.list === list.id), s = old?.songs[id];
      if (before) gone.push(before); else if (s) gone.push({ id, name: s.name, artist: s.artist, list: list.id, from: list.name, seen: old.at, unread: true });
    };
    const meta = await Live.pages('playlists', { part: 'snippet,contentDetails', mine: true }, 4);
    progress(0, meta.length + 1);

    const likes = (await Live.pages('videos', { part: 'snippet,contentDetails', myRating: 'like' })).filter(v => v.snippet.categoryId === '10').map(Live.song);
    const liked = { id: 'liked', name: 'Liked songs', ids: likes.map(s => s.id), dead: 0 };
    for (const s of likes) songs[s.id] = s;
    // A song missing from your likes was either unliked or removed; only a removed one has no video any more.
    const left = (was('liked')?.ids || []).filter(id => !songs[id]);
    if (left.length) { const alive = new Set((await Live.videos(left)).map(s => s.id)); left.filter(id => !alive.has(id)).forEach(id => lose(id, liked)); }
    for (const g of old?.gone || []) if (g.list === 'liked' && !gone.includes(g)) gone.push(g);
    lists.push(liked);

    for (const [i, p] of meta.entries()) {
      progress(i + 1, meta.length + 1);
      const items = (await Live.pages('playlistItems', { part: 'contentDetails', playlistId: p.id })).map(x => x.contentDetails.videoId);
      const found = await Live.videos([...new Set(items)].filter(id => !songs[id]));
      for (const s of found) songs[s.id] = s;
      const list = { id: p.id, name: p.snippet.title, ids: items.filter(id => songs[id]), dead: 0 };
      const dead = [...new Set(items.filter(id => !songs[id]))], n = gone.length;
      dead.forEach(id => lose(id, list));
      list.dead = dead.length - (gone.length - n);
      lists.push(list);
    }
    return { at: now, lists, songs, gone: gone.filter(g => now - g.seen < 30 * DAY) };
  },

  async create(name) { return (await Live.call('POST', 'playlists', { part: 'snippet,status' }, { snippet: { title: name, description: 'Made with Sealesii' }, status: { privacyStatus: 'private' } })).id; },
  // One at a time, in order: YouTube rejects several additions at once.
  async add(list, id) {
    for (let go = 0; ; go++) {
      try { return await Live.call('POST', 'playlistItems', { part: 'snippet' }, { snippet: { playlistId: list, resourceId: { kind: 'youtube#video', videoId: id } } }); }
      catch (e) { if (go > 2 || !(e.status === 409 || e.status >= 500)) throw e; await new Promise(r => setTimeout(r, 600 * 2 ** go)); }
    }
  },
  restore: (list, id) => list === 'liked' ? Live.call('POST', 'videos/rate', { id, rating: 'like' }) : Live.add(list, id),
  remove: id => Live.call('DELETE', 'playlists', { id }),
  async search(q) {
    const d = await Live.call('GET', 'search', { part: 'id', type: 'video', videoCategoryId: 10, maxResults: 10, q });
    const ids = (d.items || []).map(x => x.id.videoId), found = await Live.videos(ids);
    return ids.map(id => found.find(s => s.id === id)).filter(s => s?.ms);
  },
};

const Demo = (() => {
  const names = {
    'Paper Kestrel': ['Porch light', 'Half a sandwich', 'Tall grass radio', 'Come back Tuesday'],
    'Marlow and June': ['Slow dishwasher', 'Your handwriting', 'Borrowed coat', 'Two spoons'],
    'Night Bus Choir': ['Last stop, sorry', 'Window seat', 'Rain on the 42', 'Everyone asleep but us'],
    'Cold Peach': ['Freezer burn', 'Juice', 'Pit', 'Orchard after dark'],
    'Okapi Radio': ['Stripes', 'Shortwave', 'Signal lost', 'Hello from the zoo'],
    'Lila Fennimore': ['Ceiling stars', 'Apology cake', 'Moth season', 'Good at leaving'],
    'Dune Buggies': ['Sand in everything', 'Flat tyre', 'Mirage', 'Four wheels down'],
    'The Slow Lifts': ['Mezzanine', 'Going up', 'Stuck with you', 'Ground floor'],
    'Kite Weather': ['String theory', 'Gusts', 'Let go', 'Caught in a tree'],
    'Hana Sole': ['Laundry day', 'Pocket money', 'Neon noodles', 'Sunday shoes'],
  };
  const all = Object.entries(names).flatMap(([artist, songs], a) => songs.map((name, s) => ({ id: `d${a}-${s}`, name, artist, ms: (142 + (a * 53 + s * 71) % 165) * 1000 })));
  all.push({ id: 'd-long', name: 'Rain on a tin roof, one hour', artist: 'Cosy Corner', ms: 36e5 });
  const pick = f => all.filter((s, i) => f(i)).map(s => s.id);
  const fresh = () => ({
    at: Date.now(), songs: Object.fromEntries(all.map(s => [s.id, s])),
    lists: [['liked', 'Liked songs', i => i % 3 !== 1], ['bus', 'Late bus home', i => i % 4 < 2], ['kitchen', 'Kitchen dancing', i => i % 5 > 1 && i < 40], ['study', 'Rainy study', i => i % 3 === 0 || i === 40], ['gym', 'Gym, reluctantly', i => i % 2 === 1], ['stolen', 'Stolen from friends', i => i % 7 < 3 && i < 40]]
      .map(([id, name, f]) => ({ id, name, ids: pick(f), dead: id === 'stolen' ? 2 : 0 })),
    gone: [{ id: 'g1', name: 'Bedroom demo', artist: 'Moss Avenue', list: 'bus', from: 'Late bus home', seen: Date.now() - 3 * DAY }, { id: 'g2', name: 'Live at the skate park', artist: 'Cold Peach', list: 'stolen', from: 'Stolen from friends', seen: Date.now() - 11 * DAY }],
  });
  return {
    habits: () => Object.fromEntries([['d4-1', 6, 0], ['d2-2', 4, 1], ['d7-3', 3, 0], ['d0-0', 0, 5], ['d9-2', 0, 4], ['d5-1', 1, 6]].map(([id, s, f]) => [id, [s, f, Date.now(), s, f]])),
    demo: true, sync: async old => old || fresh(),
    create: async () => 'demo', add: () => new Promise(r => setTimeout(r, 60)), restore: async () => {}, remove: async () => {},
    search: async q => q === 'Bedroom demo Moss Avenue' ? [{ id: 'r1', name: 'Bedroom demo', artist: 'Moss Avenue fan uploads', ms: 191000 }, { id: 'r2', name: 'Bedroom demo (acoustic)', artist: 'Moss Avenue', ms: 204000 }]
      : q === 'Live at the skate park Cold Peach' ? [{ id: 'r3', name: 'Live at the skate park, front row', artist: 'Tapes by Theo', ms: 228000 }]
      : all.filter(s => (s.name + ' ' + s.artist).toLowerCase().includes(q.toLowerCase())).slice(0, 10),
  };
})();
if (typeof module !== 'undefined') module.exports = { Live, Demo };
