{
const $ = s => document.querySelector(s), all = s => document.querySelectorAll(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = ms => { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const at = ms => new Date(Date.now() + ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const day = t => new Date(t).toLocaleDateString([], { month: 'long', day: 'numeric' });
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const icon = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  play: icon('<path class="f" d="M7 4.5v15l12-7.5z"/>'), moon: icon('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>'),
  swap: icon('<path d="M4 9h14l-4-4M20 15H6l4 4"/>'), x: icon('<path d="M6 6l12 12M18 6L6 18"/>'), tick: icon('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  find: icon('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>'), back: icon('<path d="M15 5l-7 7 7 7"/>'),
  pause: icon('<path class="f" d="M7 5h3v14H7zM14 5h3v14h-3z"/>'), next: icon('<path class="f" d="M5 5v14l10-7z"/><path d="M19 5v14"/>'), prev: icon('<path class="f" d="M19 5v14L9 12z"/><path d="M5 5v14"/>'),
  habits: icon('<path d="M4 20V11M10 20V5M16 20v-7M21 20H3"/>'),
  dots: icon('<path d="M12 6v.01M12 12v.01M12 18v.01" stroke-width="3.5"/>'), pen: icon('<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/>'),
  mixup: icon('<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>'), save: icon('<path d="M4 6h12M4 12h8M4 18h8M18 12v8M14 16h8"/>'),
  gear: icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.7"/><circle cx="8" cy="17" r="2.7"/>'),
  less: icon('<path d="M5 9l7 7 7-7"/>'), more: icon('<path d="M5 15l7-7 7 7"/>'), again: icon('<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>'), out: icon('<path d="M10 4H5v16h5M14 8l5 4-5 4M19 12H9"/>'),
  lost: icon('<path d="M9 18V6l10-2v6"/><circle cx="6.5" cy="18" r="2.5"/><path d="M15.5 14.5a2.2 2.2 0 1 1 3 2c-.8.4-1 .8-1 1.5M17.5 21v.01"/>'),
};
const colours = ['#ff6a45', '#5b84ff', '#f2c230', '#e8639a', '#2fb8a3', '#f1e4dc', '#7a2140', '#24336f'];
const moods = [['#ff6a45', '#ffc7ad'], ['#6c91ff', '#b5e4ff'], ['#f2c230', '#fff0b8'], ['#f0719f', '#ffd0e0'], ['#36c2ac', '#c9f2e4']];
const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// A page inside a frame, such as a preview, cannot reach YouTube.
const boxed = window.self !== window.top || 'claude' in window;
let api = Demo, lib = null, mix = [], view = null, tab = 'mix', busy = false;
const base = () => ({ picks: api.demo ? { liked: 3, bus: 2 } : { liked: 3 }, minutes: 45, learn: true, fresh: true, short: true, spread: true, seed: 7, not: [], extra: [], name: '' });
let set = base();
const key = k => (api.demo ? 'demo-' : '') + k;
const keep = () => store.set(key('set'), set);
const art = s => /^[\w-]{11}$/.test(s.id) && !api.demo ? `<img class="art" src="https://i.ytimg.com/vi/${s.id}/mqdefault.jpg" alt="" loading="lazy">`
  : (h => `<svg class="art" viewBox="0 0 46 46" aria-hidden="true"><rect width="46" height="46" fill="${colours[h % 8]}"/><circle cx="${12 + h % 22}" cy="${14 + h % 17}" r="${9 + h % 9}" fill="${colours[(h + 1 + h % 5) % 8]}"/><path d="M0 ${30 + h % 8}h46v16H0z" fill="${colours[(h + 7) % 8]}"/></svg>`)(hash(s.artist));
const four = ids => `<span class="four">${[0, 0.3, 0.55, 0.8].map(k => ids[Math.floor(k * ids.length)]).filter((id, i, l) => id && l.indexOf(id) === i).map(id => art(lib.songs[id])).join('')}</span>`;
const music = (id, list) => `https://music.youtube.com/watch?v=${encodeURIComponent(id)}${list ? '&list=' + encodeURIComponent(list) : ''}`;

const allNaps = () => store.get(key('naps'), []), naps = () => allNaps().filter(n => n.until > Date.now());
const putNap = n => store.set(key('naps'), [...allNaps().filter(x => x.id !== n.id && (x.until > Date.now() || (x.at || 0) > Date.now() - 30 * DAY)), n]);
const takeout = () => store.get('takeout') || { last: store.get('history', 0), map: {} };
// What this device has seen itself. habits() adds your YouTube history and your other devices.
const own = () => store.get(key('habits')) || (api.demo ? Demo.habits() : {});
const habits = () => api.demo ? own() : Transfer.join([own(), takeout().map, ...Object.values(store.get('others', {})).map(o => o.map)], store.get('forgot', {}));
const here = () => {
  let device = store.get('device');
  if (!device) { device = [...crypto.getRandomValues(new Uint8Array(8))].map(b => (b % 36).toString(36)).join(''); store.set('device', device); }
  return { device, habits: store.get('habits', {}), others: store.get('others', {}), forgot: store.get('forgot', {}), takeout: takeout(), naps: store.get('naps', []), made: store.get('made', []), binned: store.get('binned', []), client: store.get('client'), set: store.get('set') };
};
const mine = () => store.get(key('played'), []);
function learn(id, part, n) { const h = own(), got = Habits.note(h, id, part, Date.now(), n); if (got) store.set(key('habits'), h); return got; }
const weigh = () => { if (!set.learn) return () => 1; const h = habits(), now = Date.now(); return s => Habits.weight(h, s.id, now); };
const times = n => (n === 1 ? 'once' : n + ' times');
const said = h => [h[3] && 'skipped ' + times(h[3]), h[4] && 'heard to the end ' + times(h[4])].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase());
const made = () => store.get(key('made'), []);

let hush;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(hush); hush = setTimeout(() => t.classList.remove('show'), 4500); }
function say(e) {
  if (e.signIn) { banner(); return 'Google signs apps out after an hour. Tap Sign in at the top, then try again.'; }
  if (/quota/i.test(e.reason || '')) return "That's YouTube's limit for today. It resets at midnight Pacific time.";
  if (e.reason === 'accessNotConfigured') return 'Switch on “YouTube Data API v3” for your Google project, then try again.';
  if (e instanceof TypeError) return 'Could not reach YouTube. Check your connection.';
  return e.message;
}
function banner() {
  const out = !api.demo && !Auth.ok();
  document.body.classList.toggle('demo', api.demo);
  $('#note').textContent = api.demo ? 'Demo' : ''; $('#link').hidden = !api.demo && !out;
  $('#link').textContent = out ? 'Sign in' : 'Connect YouTube';
}
// Colours follow the song that is playing, or the mix.
const nowOn = () => deck ? deck.list[deck.i] : null;
const seed = () => hash(nowOn()?.id ?? 'mix' + set.seed);
const mood = () => moods[seed() % moods.length];
function paint() { const [a, b] = mood(); document.body.style.setProperty('--a', a); document.body.style.setProperty('--b', b); }

/* mix */
const seeded = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const track = id => { const s = lib.songs[id]; return s && { ...s, uri: s.id }; };
const songsOf = id => [...new Set(lib.lists.find(l => l.id === id)?.ids || [])].map(track).filter(Boolean);
const chosen = () => lib.lists.map((p, i) => ({ ...p, i })).filter(p => p.id in set.picks);
const mixName = () => set.name || 'Mix for ' + day(Date.now());
const usable = () => {
  const skip = new Set([...naps().map(n => n.id), ...set.not]);
  if (set.fresh) made().slice(0, 3).forEach(m => m.ids.forEach(id => skip.add(id)));
  return s => !skip.has(s.id) && s.ms > 0 && !(set.short && s.ms > 6e5);
};
let thin = false;
function build() {
  const ok = usable(), extra = set.extra.map(track).filter(Boolean), have = new Set(extra.map(Mix.key));
  const sources = chosen().map(p => ({ weight: set.picks[p.id], tracks: songsOf(p.id).filter(s => ok(s) && !have.has(Mix.key(s))) }));
  const left = set.minutes - Mix.total(extra) / 6e4;
  mix = [...extra, ...(left > 1 ? Mix.build({ sources, minutes: left, spread: set.spread, max: 100 - extra.length, weight: weigh(), rnd: seeded(set.seed) }) : [])];
  thin = set.minutes * 6e4 - Mix.total(mix) > 12e4;
  $('#done').hidden = true; keep(); drawMix();
}
function drawMix() {
  set.mix = mix.map(s => s.id); keep();
  const ms = Mix.total(mix);
  $('#title').textContent = mixName();
  $('#sum').textContent = !mix.length ? 'No songs yet' : `${many(mix.length, 'song')}, ${thin ? Math.round(ms / 6e4) + ' min. Add a playlist to fill it' : 'ends around ' + at(ms)}`;
  $('#mins').textContent = set.minutes + ' min'; $('#len').value = set.minutes; $('#len').style.setProperty('--p', (set.minutes - 10) / 230 * 100 + '%');
  $('#save').disabled = !mix.length || busy;
  drawSongs(); paint();
}
function drawSongs() {
  const list = deck ? deck.list : mix, on = nowOn();
  $('#songs').innerHTML = list.length ? list.map(s => row(s, s === on)).join('') : '<li class="msg">Pick a playlist with some songs in it, or switch something off under Leave out.</li>';
}
const row = (s, on) => `<li${on ? ' class="now"' : ''}><button class="row" data-act="song" data-id="${esc(s.id)}">${art(s)}<span><b>${esc(s.name)}</b><small>${esc(s.artist)}</small></span><span class="n">${clock(s.ms)}</span>${I.dots}</button></li>`;
function drawSources() {
  $('#sources').innerHTML = lib.lists.map(p => { const on = p.id in set.picks; return `<div class="pick${on ? ' on' : ''}"><button class="row" data-act="pick" data-id="${esc(p.id)}" aria-pressed="${on}">${four(p.ids)}<span><b>${esc(p.name)}</b><small>${many(p.ids.length, 'song')}</small></span><span class="dot">${I.tick}</span></button>${on && chosen().length > 1 ? `<label><input type="range" min="1" max="10" value="${set.picks[p.id]}" data-w="${esc(p.id)}" aria-label="How much of ${esc(p.name)}"><output></output></label>` : ''}</div>`; }).join('');
  const words = { learn: 'Songs I usually skip', fresh: 'Songs from my last three mixes', short: 'Anything over 10 minutes', spread: 'The same artist close together' };
  all('[data-act=opt]').forEach(b => { b.setAttribute('aria-pressed', set[b.dataset.k]); b.innerHTML = `${words[b.dataset.k]}<span class="lamp"></span>`; });
  drawShare();
}
function drawShare() {
  const sum = chosen().reduce((n, p) => n + set.picks[p.id], 0);
  all('#sources label').forEach(e => { const i = e.querySelector('input'), w = set.picks[i.dataset.w]; e.querySelector('output').textContent = Math.round(w / sum * 100) + '%'; i.style.setProperty('--p', (w - 1) / 9 * 100 + '%'); });
}
async function save(part) {
  const job = part || { name: mixName(), ids: mix.map(s => s.id), list: null, n: 0 }, b = $('#save'), src = api;
  busy = true; b.disabled = true; $('#done').hidden = true;
  try {
    job.list ??= await src.create(job.name);
    for (; job.n < job.ids.length; job.n++) { b.textContent = `Saving ${job.n + 1} of ${job.ids.length}`; await src.add(job.list, job.ids[job.n]); }
    store.set(key('made'), [{ list: job.list, name: job.name, ids: job.ids, at: Date.now() }, ...made()].slice(0, 30)); drawHabits();
    done(`“${job.name}” is on YouTube Music.`, job); drawMade();
  } catch (e) {
    const why = say(e);
    if (!job.list) toast(why);
    else { pending = job; const d = $('#done'); d.hidden = false; d.innerHTML = `<p>Saved ${job.n} of ${job.ids.length} songs, then stopped. ${esc(why)}</p><button class="pill main" data-act="resume">Save the rest</button>`; }
  } finally { busy = false; b.textContent = 'Save to YouTube Music'; b.disabled = !mix.length; }
}
let pending = null;
function done(text, job) {
  const d = $('#done'); d.hidden = false;
  d.innerHTML = api.demo ? `<p>${esc(`“${job.name}” would now be a playlist in YouTube Music, ready to play.`)}</p>` : `<p>${esc(text)}</p><a class="pill main" href="${esc(music(job.ids[0], job.list))}" target="_blank" rel="noopener">${I.play}Play it</a>`;
}

/* music */
let hunt = 0, lookup = null;
function drawMusic() {
  const el = $('#found'), q = $('#q').value.trim(); hunt++;
  $('#madebox').hidden = !!(q || view); $('#musich').textContent = q ? 'Search' : view ? lib.lists.find(l => l.id === view)?.name : 'Your music';
  if (q) {
    const w = q.toLowerCase(), hits = Object.values(lib.songs).filter(s => (s.name + ' ' + s.artist).toLowerCase().includes(w)).slice(0, 40);
    el.innerHTML = `${hits.length ? `<ol class="rows">${hits.map(s => row(s)).join('')}</ol>` : '<p class="msg">Not in your playlists.</p>'}<div class="two"><button class="pill" data-act="web">Search all of YouTube</button></div><div id="web"></div>`;
    return;
  }
  if (!view) { el.innerHTML = lib.lists.map(p => `<button class="row" style="width:100%" data-act="view" data-id="${esc(p.id)}">${four(p.ids)}<span><b>${esc(p.name)}</b><small>${many(p.ids.length, 'song')}</small></span></button>`).join(''); return; }
  const list = songsOf(view), max = drawMusic.max || 100;
  el.innerHTML = `<div class="two" style="margin:0 0 10px"><button class="pill" data-act="back">${I.back}All</button><button class="pill main" data-act="only">Mix just this</button></div><ol class="rows">${list.slice(0, max).map(s => row(s)).join('') || '<li class="msg">No songs here.</li>'}</ol>${list.length > max ? '<div class="two"><button class="pill" data-act="more">Show more</button></div>' : ''}`;
}

/* lost */
function drawLost() {
  const g = lib.gone, dead = lib.lists.reduce((n, l) => n + l.dead, 0);
  $('#gone').innerHTML = (g.length ? g.map((s, i) => `<div class="card"><div class="row">${art({ id: '', artist: s.artist })}<span><b>${esc(s.name)}</b><small>${esc(s.artist)}, was in ${esc(s.from)}</small></span></div><div class="two"><button class="pill main" data-act="hunt" data-i="${i}">Find another</button><button class="pill" data-act="forget" data-i="${i}">Dismiss</button></div></div>`).join('') : '<p class="msg">Nothing has gone missing.</p>')
    + (dead ? `<p class="soft">${many(dead, 'more song')} had already gone before Sealesii first looked, and YouTube doesn't say what they were.</p>` : '');
  nav();
}
function drawNaps() {
  const n = naps();
  $('#naps').innerHTML = n.length ? `<ol class="rows">${n.map(s => `<li>${art(s)}<span class="row"><span><b>${esc(s.name)}</b><small>Back ${day(s.until)}</small></span></span><button class="pill" data-act="wake" data-id="${esc(s.id)}">Wake</button></li>`).join('')}</ol>` : '<p class="msg">Tap any song to snooze it for 30 days.</p>';
}
function drawMade() {
  const m = made();
  $('#made').innerHTML = m.length ? `<ol class="rows">${m.map((x, i) => `<li><span class="row">${four(x.ids.filter(id => lib.songs[id]))}<span><b>${esc(x.name)}</b><small>${many(x.ids.length, 'song')}, ${day(x.at)}</small></span></span>${api.demo ? '' : `<a class="ic" href="${esc(music(x.ids[0], x.list))}" target="_blank" rel="noopener" aria-label="Play ${esc(x.name)}">${I.play}</a>`}<button class="ic" data-act="bin" data-i="${i}" aria-label="Delete ${esc(x.name)}">${I.x}</button></li>`).join('')}</ol>` : '<p class="msg">None yet.</p>';
}
/* habits */
const meter = w => { const lit = w < 0.15 ? 1 : w < 0.8 ? 2 : w < 2 ? 4 : 5; return `<span class="meter" aria-hidden="true">${[8, 14, 26, 18, 10].map((h, i) => `<i style="height:${h}px"${i < lit ? ' class="lit"' : ''}></i>`).join('')}</span>`; };
function drawHabits() {
  const h = habits(), now = Date.now(), known = Object.keys(h).filter(id => lib.songs[id]).map(id => ({ s: lib.songs[id], h: h[id], w: Habits.weight(h, id, now) }));
  const list = (el, rows, none) => { $(el).innerHTML = rows.length ? `<ol class="rows">${rows.slice(0, 6).map(x => `<li><button class="row" data-act="song" data-id="${esc(x.s.id)}">${art(x.s)}<span><b>${esc(x.s.name)}</b><small>${said(x.h)}</small></span>${meter(x.w)}</button></li>`).join('')}</ol>` : `<p class="msg">${none}</p>`; };
  list('#less', known.filter(x => x.w < 0.8).sort((a, b) => a.w - b.w), 'Nothing yet. Skip a few songs and they show up here.');
  list('#more', known.filter(x => x.w > 1.2).sort((a, b) => b.w - a.w), 'Nothing yet. Songs you hear to the end show up here.');
  const m = made().find(x => !x.seen && x.ids.some(id => lib.songs[id]));
  $('#review').innerHTML = m ? `<div class="card"><h2>How did “${esc(m.name)}” go?</h2><p class="soft">Played it in YouTube Music? Tap the songs you skipped.</p><div class="chips">${m.ids.filter(id => lib.songs[id]).map(id => `<button class="pill" data-act="mark" data-id="${esc(id)}" aria-pressed="false">${esc(lib.songs[id].name)}</button>`).join('')}</div><button class="tog" data-act="rest" id="rest" aria-pressed="true">I heard the rest to the end<span class="lamp"></span></button><div class="two" style="margin:0"><button class="pill main" data-act="reviewed" data-at="${m.at}">Remember this</button><button class="pill" data-act="noreview" data-at="${m.at}">Not now</button></div></div>` : '';
}
const reviewed = b => store.set(key('made'), made().map(x => x.at === +b.dataset.at ? { ...x, seen: true } : x));

/* playing here */
let deck = null, awake = null;
function drawPlayer() {
  $('#player').hidden = !deck; document.body.classList.toggle('playing', !!deck); paint(); if (lib) drawSongs();
  if (!deck) return;
  const s = deck.list[deck.i], h = habits()[s.id];
  $('#pname').textContent = s.name; $('#pinfo').textContent = s.artist + (h && said(h) ? '. ' + said(h) : '');
  const b = $('[data-act=ptoggle]'); b.innerHTML = deck.on ? I.pause : I.play; b.setAttribute('aria-label', deck.on ? 'Pause' : 'Play');
}
async function move(by) {
  const d = deck; if (!d) return;
  if (d.i + by >= d.list.length) { stopHere(); build(); drawHabits(); return toast('That was the whole mix'); }
  d.i = Math.max(0, d.i + by); d.began = false; d.eng?.load(d.list[d.i]); drawPlayer();
}
const heard = part => { const s = deck.list[deck.i], got = learn(s.id, part); if (got) store.set(key('played'), [...mine(), [s.id, Date.now() - Math.round(part * s.ms)]].slice(-400)); return got; };
function stopHere() { deck?.eng?.stop(); deck = null; awake?.release?.().catch(() => {}); awake = null; drawPlayer(); }
async function playHere() {
  stopHere();
  const d = deck = { list: [...mix], i: 0, on: false, bad: 0, eng: null }, live = f => (...a) => { if (deck === d) f(...a); };
  const on = {
    state: live(v => { d.on = v; if (v) { d.bad = 0; d.began = true; } drawPlayer(); }),
    end: live(() => { heard(1); move(1); }),
    // Some owners only allow their songs on YouTube itself. That isn't a skip.
    fail: live(() => { if (++d.bad > 4) { stopHere(); return toast("These songs won't play outside YouTube. Save the mix and play it there."); } toast(`“${d.list[d.i].name}” only plays on YouTube, so I moved on`); move(1); }),
  };
  drawPlayer(); if (api.demo) toast('This is the demo, so there is no sound');
  try { const eng = api.demo ? Players.demo(on) : await Players.youtube(on, $('#screen')); if (deck !== d) return eng.stop(); d.eng = eng; eng.load(d.list[0]); }
  catch (e) { if (deck === d) stopHere(); throw e; }
  navigator.wakeLock?.request('screen').then(w => { if (deck === d) awake = w; else w.release(); }).catch(() => {});
}
setInterval(() => { if (!deck?.eng || document.hidden) return; const t = deck.eng.time(), n = deck.eng.length(); $('#pt0').textContent = clock(t); $('#pt1').textContent = clock(n); $('#pbar').style.width = (n ? t / n * 100 : 0) + '%'; }, 500);

function sheet(html) { const d = $('#sheet'); d.innerHTML = html; if (!d.open) d.showModal(); }
const head = s => `<div class="row">${art(s)}<span><b>${esc(s.name)}</b><small>${esc(s.artist)}</small></span></div>`;
const shut = '<div class="two"><button class="pill" data-act="close">Close</button></div>';
const go = (a, i, text, id = '', x = '') => `<button class="do" data-act="${a}" data-id="${esc(id)}" ${x}>${i}${text}</button>`;

/* loading */
function drawAll() {
  // Keep the mix as it was left, unless some of its songs have gone.
  const last = (set.mix || []).map(track); drawSources(); if (last.length && last.every(Boolean)) { mix = last; drawMix(); } else build();
  drawMusic(); drawLost(); drawNaps(); drawMade(); drawHabits(); banner(); }
async function refresh() {
  const src = api, el = $('#sources'), first = !lib;
  if (first) el.innerHTML = '<p class="msg" id="prog">Reading your playlists…</p>';
  else if (!src.demo) toast('Checking your playlists for changes');
  try {
    const next = await src.sync(lib, (i, n) => { const p = $('#prog'); if (p) p.textContent = `Reading your playlists, ${i} of ${n}`; });
    if (src !== api) return;
    lib = next;
    if (!src.demo && !store.set('lib', lib)) toast("Your library is too big to remember here, so lost songs can't be tracked");
    for (const k of Object.keys(set.picks)) if (!lib.lists.some(l => l.id === k)) delete set.picks[k];
    drawAll();
    const n = lib.gone.filter(g => g.unread).length;
    if (n) toast(`${many(n, 'song')} disappeared since last time. See Lost songs.`);
  } catch (e) { if (src !== api) return; const m = say(e); toast(m); if (first) el.innerHTML = `<p class="msg">${esc(m)}</p><button class="pill" data-act="refresh">Try again</button>`; }
}
async function open(source) {
  stopHere();
  api = source; view = null; lib = null; mix = []; pending = null;
  set = Object.assign(base(), store.get(key('set'), {}));
  if (!api.demo) {
    const saved = store.get('lib');
    if (saved && Date.now() - saved.at < 30 * DAY) { lib = saved; drawAll(); }
  }
  banner(); nav();
  if (!lib || (Auth.ok() && Date.now() - lib.at > 6 * 36e5)) await refresh();
}
function nav() {
  const n = lib?.gone.length || 0;
  document.body.dataset.tab = tab;
  $('#nav').innerHTML = [['mix', 'Mix', 'mixup'], ['music', 'Music', 'find'], ['habits', 'Habits', 'habits'], ['lost', 'Lost', 'lost']].map(([id, w, i]) => `<button data-act="tab" data-k="${id}"${id === tab ? ' aria-current="page"' : ''}>${I[i]}${w}${id === 'lost' && n ? `<em>${n}</em>` : ''}</button>`).join('');
}
function pane(k) { $('#tab-mix').dataset.pane = k; all('#panes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); }
function show(k) { tab = k; for (const t of ['mix', 'music', 'habits', 'lost']) $('#tab-' + t).hidden = t !== k; nav(); $('main').scrollTop = 0; }

// Adds a code from another device. Returns whether it worked.
async function take(text, complain) {
  const them = await Transfer.unpack(text);
  if (!them) return complain('That code is not complete. Copy the whole thing again, starting with SEAL.');
  const me = here(), next = Transfer.merge(me, them);
  for (const k in next) if (next[k] != null && !store.set(k, next[k])) return complain('There is no room left in this browser to save that.');
  const n = Object.keys(Transfer.join([...Object.values(them.habits).map(h => h.map), them.takeout.map], next.forgot)).length;
  all('dialog').forEach(d => d.open && d.close());
  if (api.demo) { act.setup(); return toast('Added. Now tap Connect to sign in'); }
  if (!me.set && next.set) set = Object.assign(base(), next.set);
  drawAll(); toast(n ? `Added habits for ${many(n, 'song')}` : 'Added. There were no habits in it yet');
}

// Chrome and Edge can install the page themselves. Other Windows browsers, such as Opera GX, get a small program to download.
let installer = null;
if (/^\?app\b/.test(location.search)) try { sessionStorage.setItem('flipside-yt.app', 1); } catch {}
const asApp = (() => { try { return !!sessionStorage.getItem('flipside-yt.app'); } catch { return false; } })() || matchMedia('(display-mode: standalone)').matches;
const windows = !boxed && !asApp && /Windows NT/.test(navigator.userAgent);
const getApp = () => !asApp && (installer ? 'Install app' : windows ? 'Download app' : '');
const canInstall = e => { installer = e; $('#install').hidden = !getApp(); $('#install').textContent = getApp(); };
canInstall(null);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); canInstall(e); });
addEventListener('appinstalled', () => { canInstall(null); toast('Sealesii is installed'); });

const act = {
  install: async () => {
    const e = installer;
    if (e) { if ($('#sheet').open) $('#sheet').close(); canInstall(null); return e.prompt(); }
    const a = Object.assign(document.createElement('a'), { href: 'Sealesii.exe', download: 'Sealesii.exe' });
    document.body.append(a); a.click(); a.remove();
    sheet(`<h1>Downloading Sealesii</h1><ol class="steps"><li>Open <b>Sealesii.exe</b> from your downloads.</li><li>Windows may say it protected your PC, because it doesn't know this app. Click <b>More info</b>, then <b>Run anyway</b>.</li><li>Sealesii opens in its own window. Drag the file to your desktop to keep it handy.</li></ol><p class="soft">It uses Microsoft Edge behind the scenes, so connect YouTube there rather than here. It installs nothing else and always opens the newest version.</p>${shut}`);
  },
  tab: b => { const k = b.dataset.k; show(k); $(`nav [data-k=${k}]`).focus(); if (k === 'lost' && lib?.gone.some(g => g.unread)) { lib.gone.forEach(g => delete g.unread); if (!api.demo) store.set('lib', lib); } },
  here: () => { if (!mix.length) return toast('Pick a playlist with some songs first.'); return playHere(); },
  pprev: () => move(-1), ptoggle: () => deck?.eng?.toggle(), pstop: () => { stopHere(); build(); drawHabits(); },
  pskip: () => { if (!deck?.eng) return; const s = deck.list[deck.i], got = deck.began && heard(deck.eng.part()); if (got === 'skip') toast(`Noted. You'll hear “${s.name}” less often`); return move(1); },
  less: b => { learn(b.dataset.id, 0, 3); $('#sheet').close(); drawHabits(); toast("You'll hear it less often"); },
  more2: b => { learn(b.dataset.id, 1, 3); $('#sheet').close(); drawHabits(); toast("You'll hear it more often"); },
  unlearn: b => { const h = own(), id = b.dataset.id; delete h[id]; store.set(key('habits'), h); if (!api.demo) store.set('forgot', { ...store.get('forgot', {}), [id]: Date.now() }); $('#sheet').close(); drawHabits(); toast('Forgotten. It has a clean slate'); },
  mark: b => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'), rest: b => act.mark(b),
  reviewed: b => { const rest = $('#rest').getAttribute('aria-pressed') === 'true'; let n = 0; all('#review [data-act=mark]').forEach(x => { const skip = x.getAttribute('aria-pressed') === 'true'; if (skip || rest) { learn(x.dataset.id, skip ? 0 : 1); n++; } }); reviewed(b); drawHabits(); toast(n ? 'Got it. Your next mix will use this' : 'Nothing to remember'); },
  noreview: b => { reviewed(b); drawHabits(); },
  shuffle: () => { set.seed = Math.floor(Math.random() * 2 ** 31); set.not = []; build(); },
  pane: b => pane(b.dataset.k),
  viz: () => { Viz.style = Viz.style === 'bars' ? 'waves' : 'bars'; store.set('viz', Viz.style); },
  style: b => { Viz.style = b.dataset.k; store.set('viz', Viz.style); act.settings(); },
  settings: () => sheet(`<h1>Settings</h1><p class="soft" style="margin:0">Visualizer</p><div class="seg" style="background:var(--bg)">${[['bars', 'Bars'], ['waves', 'Waves']].map(([k, w]) => `<button data-act="style" data-k="${k}" aria-pressed="${Viz.style === k}">${w}</button>`).join('')}</div>${getApp() ? go('install', I.save, installer ? 'Install Sealesii on this device' : 'Download Sealesii for Windows') : ''}${api.demo ? '' : go('refresh', I.again, 'Check for lost songs') + go('send', I.save, 'Copy my habits to another device')}${boxed ? '' : go('receive', I.less, 'Paste habits from another device')}${api.demo ? '' : go('signout', I.out, 'Disconnect YouTube')}<p class="foot">Sealesii uses YouTube API Services. See the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube terms</a> and <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google privacy policy</a>. Your library is kept only in this browser.</p>${shut}`),
  send: async () => {
    const code = await Transfer.pack(Transfer.bundle(here()));
    sheet(`<h1>Copy to another device</h1><p>Send yourself this code. On the other device, open Sealesii, then Settings, and choose “Paste habits from another device”.</p><textarea class="text code" id="code" readonly rows="4" aria-label="Your code"></textarea><div class="two"><button class="pill main" data-act="copycode">Copy code</button>${navigator.share ? '<button class="pill" data-act="sendcode">Send</button>' : ''}<button class="pill" data-act="close">Close</button></div><p class="foot">It holds your habits, snoozed songs, saved mixes, settings and Client ID. It doesn't include your sign-in.</p>`);
    $('#code').value = code;
  },
  copycode: async () => { try { await navigator.clipboard.writeText($('#code').value); toast('Copied'); $('#sheet').close(); } catch { $('#code').select(); toast('Press and hold the code to copy it'); } },
  sendcode: async () => { try { await navigator.share({ title: 'Sealesii code', text: $('#code').value }); } catch (e) { if (e.name !== 'AbortError') toast('That did not send. Try Copy code instead.'); } },
  receive: () => { if ($('#setup').open) $('#setup').close(); sheet(`<h1><label for="code">Paste from another device</label></h1><p>On your other device, go to Settings and choose “Copy my habits to another device”. Paste the code here. Doing it again later is fine, because nothing gets counted twice.</p><textarea class="text code" id="code" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><p class="warn" id="codemsg" role="alert" hidden></p><div class="two"><button class="pill main" data-act="addcode">Add</button><button class="pill" data-act="close">Close</button></div>`); },
  addcode: () => take($('#code').value, m => { $('#codemsg').hidden = false; $('#codemsg').textContent = m; }),
  rename: () => { sheet(`<h1><label for="name">Name this mix</label></h1><input class="text" id="name" maxlength="80" autocomplete="off"><div class="two"><button class="pill main" data-act="named">Done</button></div>`); $('#name').value = mixName(); $('#name').select(); },
  named: () => { set.name = $('#name').value.trim(); keep(); $('#sheet').close(); drawMix(); },
  save: () => save(), resume: () => pending && save(pending),
  pick: b => { const id = b.dataset.id; if (id in set.picks) delete set.picks[id]; else set.picks[id] = 3; drawSources(); [...all('#sources [data-act=pick]')].find(x => x.dataset.id === id).focus({ preventScroll: true }); build(); },
  opt: b => { set[b.dataset.k] = !set[b.dataset.k]; b.setAttribute('aria-pressed', set[b.dataset.k]); build(); },
  drop: b => { const i = mix.findIndex(m => m.id === b.dataset.id); $('#sheet').close(); if (i < 0) return; const [s] = mix.splice(i, 1); set.not.push(s.id); set.extra = set.extra.filter(x => x !== s.id); $('#done').hidden = true; drawMix(); },
  swap: b => {
    const i = mix.findIndex(m => m.id === b.dataset.id); $('#sheet').close(); if (i < 0) return;
    const old = mix[i], used = new Set(mix.map(Mix.key)), ok = usable(), near = [mix[i - 1]?.artist, mix[i + 1]?.artist];
    const pool = Mix.order(chosen().flatMap(p => songsOf(p.id)).filter(s => ok(s) && !used.has(Mix.key(s))), weigh()).sort((a, c) => near.includes(a.artist) - near.includes(c.artist));
    const s = pool.slice(0, 8).sort((a, c) => Math.abs(a.ms - old.ms) - Math.abs(c.ms - old.ms))[0];
    if (!s) return toast('Every song in those playlists is already in the mix.');
    set.not.push(old.id); set.extra = set.extra.filter(x => x !== old.id); mix[i] = s; $('#done').hidden = true; drawMix(); toast(`Swapped for “${s.name}”`);
  },
  jumpto: b => { $('#sheet').close(); const i = deck?.list.findIndex(s => s.id === b.dataset.id); if (i >= 0) return move(i - deck.i); },
  song: b => {
    const s = lib.songs[b.dataset.id] || lookup?.find(x => x.id === b.dataset.id); if (!s) return;
    const id = s.id, h = habits()[id], inMix = mix.some(m => m.id === id), queued = deck?.list.some(m => m.id === id);
    sheet(head(s) + (h && said(h) ? `<p class="soft">${said(h)}</p>` : '') + (queued ? go('jumpto', I.play, 'Play now', id) : '')
      + (api.demo ? '' : `<a class="do" href="${esc(music(id))}" target="_blank" rel="noopener">${I.out}Open in YouTube Music</a>`)
      + (deck ? '' : inMix ? go('swap', I.swap, 'Swap for another song', id) + go('drop', I.x, 'Remove from this mix', id) : go('addmix', I.save, 'Add to this mix', id))
      + go('less', I.less, 'Play this less', id) + go('more2', I.more, 'Play this more', id) + go('nap', I.moon, 'Snooze for 30 days', id) + (h ? go('unlearn', I.again, 'Forget my skips and listens', id) : '') + shut);
  },
  addmix: b => { const id = b.dataset.id, s = lib.songs[id] || lookup?.find(x => x.id === id); if (!lib.songs[id]) { lib.songs[id] = s; if (!api.demo) store.set('lib', lib); } set.extra.push(id); set.not = set.not.filter(x => x !== id); build(); $('#sheet').close(); toast(`Added “${s.name}” to your mix`); },
  nap: b => { const s = lib.songs[b.dataset.id] || lookup?.find(x => x.id === b.dataset.id); putNap({ id: s.id, name: s.name, artist: s.artist, until: Date.now() + 30 * DAY, at: Date.now() }); set.extra = set.extra.filter(x => x !== s.id); $('#sheet').close(); build(); drawNaps(); toast(`“${s.name}” is left out of your mixes for 30 days`); },
  wake: b => { putNap({ ...naps().find(n => n.id === b.dataset.id), until: 0, at: Date.now() }); drawNaps(); build(); },
  view: b => { view = b.dataset.id; drawMusic.max = 100; drawMusic(); $('main').scrollTop = 0; },
  back: () => { view = null; drawMusic(); }, more: () => { drawMusic.max += 200; drawMusic(); },
  only: () => { set.picks = { [view]: 3 }; set.extra = []; set.not = []; set.seed++; drawSources(); build(); show('mix'); },
  web: async () => { const mine = hunt, el = $('#web'); el.innerHTML = '<p class="msg">Searching…</p>'; try { const r = await api.search($('#q').value.trim()); if (mine !== hunt) return; lookup = r; el.innerHTML = r.length ? `<ol class="rows">${r.map(s => row(s)).join('')}</ol>` : '<p class="msg">Nothing found.</p>'; } catch (e) { if (mine === hunt) el.innerHTML = `<p class="msg">${esc(say(e))}</p>`; } },
  hunt: async b => {
    const g = lib.gone[b.dataset.i], r = await api.search(g.name + ' ' + g.artist); lookup = r;
    sheet(`<h1>${esc(g.name)}</h1><p class="soft">${r.length ? `Pick one to put back in ${esc(g.from)}.` : 'No other version turned up on YouTube.'}</p><ol class="rows">${r.slice(0, 6).map(s => `<li>${art(s)}<span class="row"><span><b>${esc(s.name)}</b><small>${esc(s.artist)}, ${clock(s.ms)}</small></span></span>${api.demo ? '' : `<a class="ic" href="${esc(music(s.id))}" target="_blank" rel="noopener" aria-label="Listen to ${esc(s.name)}">${I.play}</a>`}<button class="pill" data-act="putback" data-id="${esc(s.id)}" data-gone="${esc(g.id)}" data-list="${esc(g.list)}">Use</button></li>`).join('')}</ol>${shut}`);
  },
  putback: async b => {
    const { id, gone, list } = b.dataset, s = lookup.find(x => x.id === id); await api.restore(list, id);
    lib.songs[id] = s; lib.lists.find(l => l.id === list)?.ids.push(id); lib.gone = lib.gone.filter(g => !(g.id === gone && g.list === list)); lib.lists.forEach(l => { if (l.id === list && list !== 'liked') l.dead++; });
    if (!api.demo) store.set('lib', lib); else lib.lists.forEach(l => { if (l.id === list) l.dead--; });
    $('#sheet').close(); drawLost(); drawSources(); drawMusic(); toast(`“${s.name}” is in your playlist`);
  },
  forget: b => { const g = lib.gone[b.dataset.i]; lib.gone.splice(+b.dataset.i, 1); if (!api.demo) { const l = lib.lists.find(x => x.id === g.list); if (l && l.id !== 'liked') l.dead++; store.set('lib', lib); } drawLost(); },
  bin: b => { const m = made()[b.dataset.i]; sheet(`<h1>Delete this mix?</h1><p>“${esc(m.name)}” will be deleted from your YouTube playlists too.</p><div class="two"><button class="pill main" data-act="binyes" data-i="${+b.dataset.i}">Delete</button><button class="pill" data-act="close">Keep it</button></div>`); },
  binyes: async b => { const m = made()[b.dataset.i]; try { await api.remove(m.list); } catch (e) { if (e.status !== 404) throw e; } store.set(key('made'), made().filter(x => x.at !== m.at)); if (!api.demo) store.set('binned', [...store.get('binned', []), m.list].slice(-200)); $('#sheet').close(); drawMade(); build(); toast('Mix deleted'); },
  refresh: () => { $('#sheet').close(); return refresh(); }, setup: () => {
    const c = store.get('client'); if (!boxed && !api.demo && c) return Auth.start(c);
    $('#cant').hidden = !boxed; $('#can').hidden = $('#conn').hidden = boxed; $('#redir').textContent = Auth.redirect(); if (!/apps\.googleusercontent\.com$/.test($('#cid').value)) $('#cid').value = c || $('#cid').value; $('#setup').showModal();
  },
  close: b => b.closest('dialog').close(),
  copy: async () => { try { await navigator.clipboard.writeText(Auth.redirect()); toast('Copied'); } catch { getSelection().selectAllChildren($('#redir')); toast('Press and hold the address to copy it'); } },
  connect: () => { const id = $('#cid').value.trim(), m = $('#cidmsg'); if (/^SEAL[01]\./.test(id)) return take(id, t => { m.hidden = false; m.textContent = t; }); m.hidden = /^[\w-]+\.apps\.googleusercontent\.com$/.test(id); if (!m.hidden) { m.textContent = 'That doesn\'t look like a client ID. It should end in .apps.googleusercontent.com'; return; } Auth.start(id); },
  signout: async () => { store.del('auth'); for (const k of ['lib', 'habits', 'played', 'history', 'takeout', 'others', 'forgot', 'device']) store.del(k); $('#sheet').close(); show('mix'); await open(Demo); toast('YouTube is disconnected and your library is cleared from this browser'); },
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.dataset.busy) return;
  b.dataset.busy = 1;
  try { await act[b.dataset.act](b); } catch (err) { console.warn(err); toast(say(err)); } finally { delete b.dataset.busy; }
});
$('#sheet').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'name') { e.preventDefault(); act.named(); } });
all('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
$('#len').addEventListener('input', e => { if (!lib) return; set.minutes = +e.target.value; build(); });
$('#sources').addEventListener('input', e => { if (e.target.dataset.w) { set.picks[e.target.dataset.w] = +e.target.value; drawShare(); build(); } });
$('#hist').addEventListener('change', async e => {
  const f = e.target.files[0], m = $('#histmsg'); e.target.value = ''; if (!f) return;
  if (api.demo) return void (m.textContent = 'Connect YouTube first, so Sealesii knows which songs are yours.');
  m.textContent = 'Reading your history…';
  try {
    const rows = await Habits.read(f);
    if (!rows) return void (m.textContent = "That file has no YouTube history in JSON. If Google sent web pages (HTML), make the export again with history set to JSON.");
    const t = takeout(), r = Habits.fromHistory(t.map, rows, id => lib.songs[id]?.ms || 0, t.last, mine());
    if (!store.set('takeout', { last: r.last, map: t.map })) return void (m.textContent = 'There is no room left in this browser to remember that.');
    drawHabits(); build();
    m.textContent = r.skip + r.full ? `Found ${many(r.skip, 'skip')} and ${many(r.full, 'full listen')} of songs in your playlists.` : 'Nothing new in there for the songs in your playlists.';
  } catch (err) { console.warn(err); m.textContent = 'That file could not be read. Try downloading it again.'; }
});
$('#q').addEventListener('input', () => lib && drawMusic());

const put = { pprev: 'prev', pskip: 'next', pstop: 'x', here: 'play', shuffle: 'mixup', rename: 'pen', settings: 'gear' };
for (const k in put) $(`[data-act=${k}]`).innerHTML = I[put[k]];
$('#findi').innerHTML = I.find; pane('songs'); Viz.style = store.get('viz') === 'waves' ? 'waves' : 'bars';
const look = () => ({ seed: seed(), playing: !!deck?.on, colours: mood() });
Viz.run($('#viz0'), look); Viz.run($('#viz1'), look);
(async () => {
  let fresh = false;
  if (!boxed) try { fresh = Auth.finish(); } catch (e) { toast(e.message); }
  await open(!boxed && (Auth.ok() || store.get('lib')) ? Live : Demo);
  if (fresh && lib) toast('Signed in to YouTube');
})().catch(e => { console.warn(e); toast(say(e)); });
}
