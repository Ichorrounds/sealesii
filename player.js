// Plays songs on this page, either with YouTube's own player or, in the demo, with a silent clock.
const Players = {
  demo(on) {
    let ms = 0, base = 0, since = 0, going = false, timer;
    const time = () => Math.min(ms, base + (going ? Date.now() - since : 0));
    timer = setInterval(() => { if (going && ms && time() >= ms) { going = false; base = ms; on.end(); } }, 250);
    return {
      load(s) { ms = s.ms; base = 0; since = Date.now(); going = true; on.state(true); },
      toggle() { base = time(); since = Date.now(); going = !going; on.state(going); },
      part: () => (ms ? time() / ms : 0), time, length: () => ms, stop() { clearInterval(timer); going = false; },
    };
  },

  ready: null,
  async youtube(on, box) {
    Players.ready ??= new Promise((ok, no) => {
      window.onYouTubeIframeAPIReady = ok;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { Players.ready = null; no(new Error("YouTube's player did not load. Check your connection.")); };
      document.head.append(s);
    });
    await Players.ready;
    const el = document.createElement('div');
    box.replaceChildren(el);
    let yt, going = false;
    await new Promise(ok => {
      yt = new YT.Player(el, {
        width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: ok,
          onStateChange: e => { if (e.data === YT.PlayerState.ENDED) { going = false; on.end(); } else if (e.data === 1 || e.data === 2) { going = e.data === 1; on.state(going); } },
          onError: () => on.fail(),
        },
      });
    });
    const time = () => (yt.getCurrentTime?.() || 0) * 1000, length = () => (yt.getDuration?.() || 0) * 1000;
    return {
      load: s => yt.loadVideoById(s.id), toggle: () => (going ? yt.pauseVideo() : yt.playVideo()),
      part: () => (length() ? time() / length() : 0), time, length, stop() { yt.destroy(); box.replaceChildren(); },
    };
  },
};
