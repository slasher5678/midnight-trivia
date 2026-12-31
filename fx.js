// Fireworks and sound
const fx = (() => {
  const cv = document.getElementById('fw'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let bold = false; const LOUD = ['#ffffff', '#ffe14d', '#ff2f6d', '#7b3ff2', '#1d1713', '#ff7a1a'];
  const cols = ['#e23d5a', '#2469dd', '#f0b91f', '#7b3ff2', '#2fb584', '#ee7fcb'];
  let ps = [], run = false, ac;
  const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
  addEventListener('resize', size); size();
  function burst(x = Math.random(), y = Math.random() * .5 + .1) {
    if (calm) return;
    const pal = bold ? LOUD : cols, c = pal[Math.random() * pal.length | 0], n = 46, v = Math.min(innerWidth, innerHeight) / 95;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, s = v * (.55 + Math.random() * .6); ps.push({ x: x * cv.width, y: y * cv.height, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c }); }
    if (ps.length > 900) ps.splice(0, ps.length - 900);
    if (!run) { run = true; requestAnimationFrame(step); }
  }
  function step() {
    g.clearRect(0, 0, cv.width, cv.height); g.lineCap = 'round'; g.lineWidth = Math.max(2, innerHeight / (bold ? 105 : 260));
    ps = ps.filter(p => p.l > 0);
    for (const p of ps) {
      g.globalAlpha = bold ? Math.min(1, p.l * 1.8) : p.l; g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); g.stroke();
      p.x += p.vx; p.y += p.vy; p.vx *= .975; p.vy = p.vy * .975 + .05; p.l -= .014;
    }
    g.globalAlpha = 1;
    if (ps.length) requestAnimationFrame(step); else run = false;
  }
  let showTimer;
  const clear = () => { clearInterval(showTimer); ps = []; g.clearRect(0, 0, cv.width, cv.height); };
  let crackAt = 0;
  function crack() { // a firecracker: a whistle up, then a burst of pops
    if (!ac || ac.state !== 'running' || Date.now() < crackAt) return; crackAt = Date.now() + 4500; const t = ac.currentTime, o = ac.createOscillator(), w = ac.createGain(); o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(2300, t + .5); w.gain.setValueAtTime(.015, t); w.gain.linearRampToValueAtTime(.0001, t + .5); o.connect(w).connect(ac.destination); o.start(t); o.stop(t + .5);
    for (let i = 0; i < 16; i++) { const at = t + .5 + (i ? Math.random() * .8 : 0), n = ac.createBuffer(1, 1800, ac.sampleRate), x = n.getChannelData(0); for (let j = 0; j < 1800; j++) x[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / 1800, 3); const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = n; v.gain.value = i ? .05 : .16; s.connect(v).connect(ac.destination); s.start(at); }
  }
  function show(sec, loud) { clearInterval(showTimer); bold = !!loud; const end = Date.now() + sec * 1000; showTimer = setInterval(() => { loud ? burst(Math.random() * .24 + (Math.random() < .5 ? 0 : .76)) : burst(); if (loud) crack(); if (Date.now() > end) clearInterval(showTimer); }, 420); burst(); }
  function tone(f, t, d, type = 'triangle', v = .16) {
    if (!ac || ac.state !== 'running') return;
    const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + t;
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(.001, s + d);
    o.connect(a).connect(ac.destination); o.start(s); o.stop(s + d);
  }
  const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  // Crowd voices: buzzing notes pushed through mouth shapes. shape = [time, first formant, second formant, pitch]
  function crowd(c, dest, at, n, len, shape, vol) {
    const out = c.createGain(), end = at + len; out.connect(dest);
    out.gain.setValueAtTime(.0001, at); out.gain.exponentialRampToValueAtTime(vol, at + .07); out.gain.setValueAtTime(vol, at + len * .6); out.gain.exponentialRampToValueAtTime(.0001, end);
    const f = [1, 2].map(k => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = k === 1 ? 4 : 7; shape.forEach((p, i) => b.frequency[i ? 'linearRampToValueAtTime' : 'setValueAtTime'](p[k], at + p[0] * len)); b.connect(out); return b; });
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), by = 1 + (i - (n - 1) / 2) * .045 + Math.random() * .03, late = Math.random() * .05;
      o.type = 'sawtooth'; shape.forEach((p, j) => o.frequency[j ? 'linearRampToValueAtTime' : 'setValueAtTime'](p[3] * by * (i % 3 === 2 ? 1.5 : 1), at + late + p[0] * len));
      g.gain.value = 1 / Math.sqrt(n); o.connect(g); f.forEach(b => g.connect(b)); o.start(at + late); o.stop(end + .05);
    }
  }
  const WOW = [[0, 300, 620, 170], [.3, 760, 1180, 330], [.55, 700, 1050, 300], [1, 320, 640, 150]], BOO = [[0, 250, 700, 150], [.15, 330, 800, 142], [1, 300, 720, 112]];
  let lastBoo = 0, lastWow = 0;
  const voice = (n, len, sh, v) => { if (ac && ac.state === 'running') crowd(ac, ac.destination, ac.currentTime, n, len, sh, v); };
  const backup = {
    wow: () => { const t = Date.now(); if (t - lastWow < 250) return; lastWow = t; voice(5, .95, WOW, .75); },
    boo: () => { const t = Date.now(); if (t - lastBoo < 650) return; lastBoo = t; voice(8, .75, BOO, .75); },
    loser: () => [392, 370, 349, 330].forEach((f, i) => tone(f, i * .32, i === 3 ? 1.1 : .3, 'sawtooth', .12))
  };
  const play = {
    wow: () => { if (!clips.play('wow')) backup.wow(); },
    boo: () => { if (!clips.play('boo')) backup.boo(); },
    loser: () => { if (!clips.play('loser')) backup.loser(); },
    genius: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .09, .4)),
    reveal: () => [523, 659, 784].forEach((f, i) => tone(f, i * .08, .3)),
    panic: hot => { tone(hot ? 1250 : 820, 0, .05, 'square', hot ? .09 : .05); if (hot) tone(70, 0, .12, 'sine', .3); },
    tick: () => tone(900, 0, .06, 'square', .05),
    note: i => { tone([262, 330, 392, 523, 440, 392, 330][i % 7], 0, .12); tone(120, 0, .07, 'sine', .2); },
    stamp: i => { tone(i ? 523 : 392, 0, .5); tone(i ? 784 : 587, 0, .5); tone(80, 0, .2, 'sine', .3); },
    lock: () => tone(300, 0, .18),
    right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .35)),
    wrong: () => { tone(220, 0, .3, 'sawtooth', .09); tone(165, .2, .5, 'sawtooth', .09); },
    win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => tone(f, i * .15, .5)),
  };
  return { burst, show, clear, play, backup, ctx: () => ac, on: () => !!ac && ac.state === 'running', crowd, WOW, BOO };
})();
