// A two-second jingle for each category, made on the spot so it starts instantly.
const jingles = (() => {
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  // One note: midi number, start, length, wave, volume, and an optional slide from another pitch
  function note(c, out, at, n, t, d, wave = 'triangle', v = .3, from) {
    const o = c.createOscillator(), g = c.createGain(), s = at + t; o.type = wave;
    if (from) { o.frequency.setValueAtTime(hz(from), s); o.frequency.exponentialRampToValueAtTime(hz(n), s + Math.min(.09, d / 2)); } else o.frequency.setValueAtTime(hz(n), s);
    g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(v, s + .012); g.gain.exponentialRampToValueAtTime(.001, s + d); o.connect(g).connect(out); o.start(s); o.stop(s + d + .02);
  }
  function hiss(c, out, at, t, d, f, v = .3, q = 1, swell) { // drums, claps, crowd, sizzle
    const n = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), p = c.createBiquadFilter(), g = c.createGain(), a = at + t; s.buffer = b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q;
    g.gain.setValueAtTime(swell ? .001 : v, a); if (swell) g.gain.linearRampToValueAtTime(v, a + d * .5); g.gain.linearRampToValueAtTime(.0001, a + d); s.connect(p).connect(g).connect(out); s.start(a);
  }
  const T = {
    'General knowledge': (N) => { [60, 64, 67, 72, 67, 72].forEach((n, i) => N(n, i * .17, .2)); [76, 84].forEach(n => N(n, 1.1, .8, 'sine', .3)); },
    'Movies & TV': (N, H) => { [[55, 0, .16], [55, .18, .16], [55, .36, .16], [60, .54, .5], [59, 1.0, .16], [60, 1.18, .16], [67, 1.36, .75]].forEach(([n, t, d]) => { N(n, t, d, 'sawtooth', .13); N(n + 7, t, d, 'sawtooth', .07); N(n - 12, t, d, 'triangle', .25); }); [0, .09, .18, .27, .36, .45].forEach(t => H(t, .08, 220, .35)); H(1.36, .7, 6000, .12); },
    'Music': (N, H) => { [[52, 0], [55, .25], [57, .5], [52, .85], [55, 1.05], [58, 1.25], [57, 1.4]].forEach(([n, t]) => { N(n, t, .3, 'square', .1); N(n + 7, t, .3, 'sawtooth', .08); }); [0, .5, 1, 1.5].forEach(t => N(34, t, .16, 'sine', .7, 50)); [.25, .75, 1.25, 1.75].forEach(t => H(t, .13, 1900, .45)); },
    'Sport': (N, H) => { for (let i = 0; i < 12; i++) N(i % 2 ? 98 : 97, i * .035, .05, 'square', .09); N(98, .5, .3, 'square', .09); H(.3, 1.7, 900, .4, .6, true); [.9, 1.15, 1.4, 1.52, 1.64].forEach(t => H(t, .09, 1500, .7)); },
    'Science & nature': (N) => { [[72, 60], [79, 67], [76, 64], [86, 70], [81, 69], [91, 74]].forEach(([n, f], i) => N(n, i * .15, .15, 'sine', .4, f)); N(48, 1.0, .7, 'sawtooth', .1, 84); [96, 100, 103].forEach((n, i) => N(n, 1.35 + i * .09, .4, 'sine', .16)); },
    'History': (N, H) => { [[62, 0, .3], [69, .32, .3], [67, .64, .14], [65, .8, .14], [64, .96, .14], [62, 1.12, .8]].forEach(([n, t, d]) => { N(n, t, d, 'sawtooth', .13); N(n - 5, t, d, 'sawtooth', .07); }); [0, .32, .64, 1.12].forEach(t => { N(38, t, .22, 'sine', .7, 46); H(t, .06, 400, .3); }); },
    'Geography': (N) => { [[67, 0], [72, .3], [76, .6]].forEach(([n, t]) => { N(n, t, .9, 'sine', .4); N(n + 12, t, .5, 'sine', .12); }); [60, 64, 67, 69, 72].forEach((n, i) => N(n, 1.05 + i * .13, .2, 'triangle', .32)); },
    'Food & drink': (N, H) => { [0, .13, .26, .39].forEach(t => { N(98, t, .28, 'sine', .22); N(103, t, .22, 'sine', .12); }); H(.55, 1.4, 5200, .22, .8, true); [60, 64, 62, 67].forEach((n, i) => N(n, .75 + i * .22, .2, 'triangle', .32)); },
    'Arts & books': (N) => { [[72, 0], [76, .17], [79, .34], [77, .51], [76, .68], [74, .85], [76, 1.02], [74, 1.11], [72, 1.2]].forEach(([n, t]) => { N(n, t, .3, 'sawtooth', .09); N(n + 12, t, .16, 'square', .04); }); [[48, 0], [55, .34], [47, .68], [48, 1.2]].forEach(([n, t]) => N(n, t, .5, 'triangle', .35)); },
    'Bollywood & India': (N, H) => { [[62, 0, 61], [63, .2, 62], [66, .4, 63], [67, .6, 66], [69, .8, 67], [70, .95, 69], [69, 1.1, 70], [66, 1.3, 69], [62, 1.5, 63]].forEach(([n, t, f]) => { N(n, t, .42, 'sawtooth', .13, f); N(n + 12, t, .25, 'square', .03, f + 12); }); N(50, 0, 2, 'sawtooth', .05); N(57, 0, 2, 'sawtooth', .04); [0, .4, .6, .95, 1.3, 1.5].forEach((t, i) => { if (i % 2) H(t, .07, 1300, .5, 3); else N(38, t, .22, 'sine', .7, 45); }); },
    'New Year': (N, H) => { [[60, 0, .22], [65, .24, .34], [65, .6, .12], [65, .74, .24], [69, 1.0, .24], [67, 1.25, .3], [65, 1.55, .5]].forEach(([n, t, d]) => { N(n, t, d, 'triangle', .35); N(n + 12, t, d, 'square', .05); }); H(0, .05, 700, .9); H(1.5, .5, 5000, .3, .7); }
  };
  function draw(c, dest, at, topic) { const out = c.createGain(); out.gain.value = .8; out.connect(dest); (T[topic] || T['General knowledge'])((...a) => note(c, out, at, ...a), (...a) => hiss(c, out, at, ...a)); return out; }
  let last; // moving on early cuts the old jingle short
  function play(topic) { const c = fx.ctx(); if (!c || c.state !== 'running') return; if (last) last.disconnect(); last = draw(c, c.destination, c.currentTime + .02, topic); }
  return { play, draw, T };
})();
