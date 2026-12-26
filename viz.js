// Music lines. YouTube's player keeps its sound to itself, so these are made from each song's own
// beat pattern and follow play, pause and skip rather than the actual audio.
const Viz = {
  style: 'bars',
  still: matchMedia('(prefers-reduced-motion:reduce)'),

  // How loud one band is, 0 to 1. x runs from bass (0) to treble (1), t is seconds, seed is the song.
  band(x, t, seed) {
    const beat = t * (84 + seed % 60) / 60, f = n => n - Math.floor(n);
    const kick = Math.exp(-5 * f(beat)), snare = Math.exp(-6 * f(beat / 2 + 0.5)), hat = Math.exp(-8 * f(beat * 2));
    const swell = 0.75 + 0.25 * Math.sin(t * 0.7 + seed);
    const low = Math.exp(-x * 6) * (0.3 + 0.75 * kick);
    const mid = Math.exp(-(((x - 0.36) / 0.2) ** 2)) * (0.32 + 0.5 * snare) * swell;
    const high = Math.exp(-(((x - 0.78) / 0.22) ** 2)) * (0.14 + 0.36 * hat);
    const own = 0.62 + 0.38 * Math.sin(x * 43 + t * (3 + (Math.floor(x * 31) * (seed % 7 + 3)) % 5) + seed);
    return Math.min(1, (low + mid + high) * own);
  },

  // now(): {seed, playing, colours:[a, b]}
  run(canvas, now) {
    const g = canvas.getContext('2d');
    let level = 0, t = 40, last = performance.now(), drawn = '', cur = [];
    const paint = (w, h, s) => {
      const fill = g.createLinearGradient(0, 0, w, 0), mid = h / 2;
      fill.addColorStop(0, s.colours[1]); fill.addColorStop(0.5, s.colours[0]); fill.addColorStop(1, s.colours[1]);
      g.clearRect(0, 0, w, h); g.strokeStyle = fill; g.lineCap = 'round'; g.lineJoin = 'round';
      if (Viz.style === 'bars') {
        const n = Math.max(15, Math.min(81, Math.floor(w / 9))) | 1, gap = w / n;
        g.lineWidth = Math.min(5, gap * 0.52);
        for (let i = 0; i < n; i++) {
          const x = Math.abs(2 * i / (n - 1) - 1), want = Viz.band(x, t, s.seed) * level, v = cur[i] || 0;
          cur[i] = v + (want - v) * (want > v ? 0.55 : 0.14);
          const y = Math.max(1, cur[i] * (mid - 6));
          g.beginPath(); g.moveTo((i + 0.5) * gap, mid - y); g.lineTo((i + 0.5) * gap, mid + y); g.stroke();
        }
      } else {
        for (let k = 0; k < 6; k++) {
          const amp = (Viz.band(k / 6, t, s.seed) * 0.6 + 0.35) * level, v = cur[k] || 0;
          cur[k] = v + (amp - v) * 0.12;
          g.globalAlpha = 1 - k * 0.13; g.lineWidth = k ? 1.75 : 3; g.beginPath();
          for (let p = 0; p <= w; p += 4) {
            const x = p / w, edge = Math.sin(Math.PI * x) ** 1.6;
            const y = mid + Math.sin(x * (7 + k * 1.7) + t * (1.5 + k * 0.33) + k + s.seed) * Math.cos(x * 3.1 - t * 0.6 + k * 0.5) * edge * cur[k] * (mid - 6);
            p ? g.lineTo(p, y) : g.moveTo(p, y);
          }
          g.stroke();
        }
        g.globalAlpha = 1;
      }
    };
    const frame = at => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (document.hidden || !w || !h) { last = at; return void setTimeout(() => requestAnimationFrame(frame), 300); }
      const r = Math.min(2, devicePixelRatio || 1), s = now();
      if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); g.setTransform(r, 0, 0, r, 0, 0); drawn = ''; }
      if (Viz.still.matches) {
        const key = [w, h, s.seed, s.playing, Viz.style].join();
        if (key !== drawn) { drawn = key; level = 1; cur = []; for (let i = 0; i < 12; i++) paint(w, h, s); }
        return void setTimeout(() => requestAnimationFrame(frame), 300);
      }
      const dt = Math.min(0.05, (at - last) / 1000); last = at;
      level += ((s.playing ? 1 : 0.6) - level) * 0.06;
      t += dt * (s.playing ? 1 : 0.35);
      paint(w, h, s);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  },
};
