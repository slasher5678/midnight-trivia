// Quiet lift music, made on the spot: a soft bossa nova with nothing on screen.
// It sits far under the game and dips whenever any other sound plays.
const music = (() => {
  const LEVEL = .1, DIP = .12, BEAT = 60 / 116, hz = n => 440 * Math.pow(2, (n - 69) / 12);
  // One bar each: bass root, fifth, and the chord
  const C = { F: [41, 48, [57, 60, 64, 67]], Dm: [38, 45, [57, 60, 64, 65]], Gm: [43, 50, [58, 62, 65, 69]], C7: [36, 43, [58, 62, 64, 69]], Am: [45, 40, [55, 60, 64, 67]], D7: [38, 45, [54, 60, 64, 69]], Bb: [46, 41, [57, 62, 65, 69]], Eb7: [39, 46, [55, 61, 65, 67]] };
  const BARS = ['F', 'Dm', 'Gm', 'C7', 'F', 'Dm', 'Gm', 'C7', 'Bb', 'Eb7', 'Am', 'D7', 'Gm', 'C7', 'F', 'C7'];
  // Tunes as [beat, note, length], two bars at a time; each pass picks different ones
  const TUNE = {
    'F Dm': [[[0, 72, 1.5], [1.5, 76, .5], [2, 77, 1], [3.5, 76, .5], [4, 74, 2], [6.5, 72, .5], [7, 69, 1]], [[.5, 69, .5], [1, 72, .5], [1.5, 76, 1.5], [4, 77, .5], [4.5, 76, .5], [5, 72, 2]], []],
    'Gm C7': [[[0, 70, 1.5], [1.5, 74, .5], [2, 77, 1.5], [4, 76, 1], [5.5, 74, .5], [6, 70, 1.5]], [[.5, 74, .5], [1, 77, .5], [1.5, 81, 1], [3, 79, 1], [4.5, 76, .5], [5, 74, .5], [5.5, 72, 1.5]], []],
    'Bb Eb7': [[[0, 77, 2], [2.5, 74, .5], [3, 77, 1], [4, 79, 1.5], [5.5, 77, .5], [6, 73, 1.5]], []],
    'Am D7': [[[0, 76, 2], [2.5, 72, .5], [3, 76, 1], [4, 78, 1.5], [5.5, 76, .5], [6, 72, 1.5]], [[1, 72, .5], [1.5, 76, 1], [4, 74, 1], [5.5, 72, 1.5]]],
    'F C7': [[[0, 77, 1], [1.5, 76, .5], [2, 72, 1], [3.5, 69, .5], [4, 67, 2.5]], []]
  };
  const m = { off: false, level: 0, dipped: false }; let out, c, next = 0, bar = 0, quietTill = 0;
  function voice(c, out, n, t, d, v, wave, bright = 1400) {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = wave; o.frequency.value = hz(n); f.type = 'lowpass'; f.frequency.value = bright;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0008, t + d + .12); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + d + .15);
  }
  function brush(c, out, t, v) { const n = Math.ceil(c.sampleRate * .05), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = 5500; g.gain.value = v; s.connect(f).connect(g).connect(out); s.start(t); }
  function drawBar(c, out, t, i) {
    const name = BARS[i % 16], [root, fifth, ch] = C[name], at = b => t + b * BEAT;
    [[0, root, 1.3], [1.5, fifth, .4], [2, fifth, 1.3], [3.5, root, .4]].forEach(([b, n, d]) => voice(c, out, n, at(b), d * BEAT, .34, 'triangle', 500));
    (i % 2 ? [0, 1, 2.5] : [.5, 1.5, 3]).forEach(b => ch.forEach(n => voice(c, out, n, at(b), .55 * BEAT, .055, 'triangle')));
    for (let b = 0; b < 8; b++) brush(c, out, at(b / 2), b % 2 ? .07 : .035);
    if (i % 2 === 0) { const l = TUNE[name + ' ' + BARS[(i + 1) % 16]], p = l[Math.random() * l.length | 0]; p.forEach(([b, n, d]) => { voice(c, out, n, at(b), d * BEAT, .15, 'sine', 2500); voice(c, out, n + 12, at(b), .25, .03, 'sine', 4000); }); }
  }
  const dip = ms => { quietTill = Math.max(quietTill, Date.now() + ms); step(); };
  function step() {
    const a = fx.ctx(); if (!a || a.state !== 'running') return;
    if (!out) { c = a; out = c.createGain(); out.gain.value = 0; out.connect(c.destination); next = c.currentTime + .3; }
    const video = clips.cat.live || Object.values(clips.P).some(p => p.live), to = m.off || !over.hidden ? 0 : video || Date.now() < quietTill ? LEVEL * DIP : LEVEL;
    if (to !== m.level) { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(to, c.currentTime, to < m.level ? .04 : .6); m.level = to; } // down fast, back up gently
    if (next < c.currentTime) next = c.currentTime + .1;
    if (m.off) return;
    while (next < c.currentTime + 1.2) { drawBar(c, out, next, bar++); next += 4 * BEAT; }
  }
  // How long each game sound needs the room for itself. The ordinary clock tick is left out, or the music would pump.
  const LONG = { wow: 2500, boo: 2500, loser: 3500, genius: 1400, reveal: 1000, win: 2600, right: 900, wrong: 1200, stamp: 900, note: 500, lock: 400 };
  const cover = (o, k, ms) => { const f = o[k]; o[k] = (...a) => { const t = typeof ms === 'function' ? ms(...a) : ms; if (t) dip(t); return f(...a); }; };
  for (const k in LONG) cover(fx.play, k, LONG[k]);
  for (const k in fx.backup) cover(fx.backup, k, LONG[k]);
  cover(fx.play, 'panic', hot => hot ? 900 : 0); cover(jingles, 'play', 2300);
  m.load = () => setInterval(step, 150); m.dip = dip; m.step = step; m.drawBar = drawBar; m.LEVEL = LEVEL; m.gain = () => out ? out.gain.value : 0;
  return m;
})();
