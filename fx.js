// Fireworks and sound
const fx = (() => {
  const cv = document.getElementById('fw'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cols = ['#e23d5a', '#2469dd', '#f0b91f', '#7b3ff2', '#2fb584', '#ee7fcb'];
  let ps = [], run = false, ac;
  const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
  addEventListener('resize', size); size();
  function burst(x = Math.random(), y = Math.random() * .5 + .1) {
    if (calm) return;
    const c = cols[Math.random() * cols.length | 0], n = 46, v = Math.min(innerWidth, innerHeight) / 95;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, s = v * (.55 + Math.random() * .6); ps.push({ x: x * cv.width, y: y * cv.height, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c }); }
    if (ps.length > 900) ps.splice(0, ps.length - 900);
    if (!run) { run = true; requestAnimationFrame(step); }
  }
  function step() {
    g.clearRect(0, 0, cv.width, cv.height); g.lineCap = 'round'; g.lineWidth = Math.max(2, innerHeight / 260);
    ps = ps.filter(p => p.l > 0);
    for (const p of ps) {
      g.globalAlpha = p.l; g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); g.stroke();
      p.x += p.vx; p.y += p.vy; p.vx *= .975; p.vy = p.vy * .975 + .05; p.l -= .014;
    }
    g.globalAlpha = 1;
    if (ps.length) requestAnimationFrame(step); else run = false;
  }
  let showTimer;
  const clear = () => { clearInterval(showTimer); ps = []; g.clearRect(0, 0, cv.width, cv.height); };
  function show(sec) { clearInterval(showTimer); const end = Date.now() + sec * 1000; showTimer = setInterval(() => { burst(); if (Date.now() > end) clearInterval(showTimer); }, 420); burst(); }
  function tone(f, t, d, type = 'triangle', v = .16) {
    if (!ac || ac.state !== 'running') return;
    const o = ac.createOscillator(), a = ac.createGain(), s = ac.currentTime + t;
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(.001, s + d);
    o.connect(a).connect(ac.destination); o.start(s); o.stop(s + d);
  }
  const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  const play = {
    tick: () => tone(900, 0, .06, 'square', .05),
    note: i => { tone([262, 330, 392, 523, 440, 392, 330][i % 7], 0, .12); tone(120, 0, .07, 'sine', .2); },
    stamp: i => { tone(i ? 523 : 392, 0, .5); tone(i ? 784 : 587, 0, .5); tone(80, 0, .2, 'sine', .3); },
    turn: () => { tone(440, 0, .15); tone(660, .13, .25); },
    lock: () => tone(300, 0, .18),
    right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .35)),
    wrong: () => { tone(220, 0, .3, 'sawtooth', .09); tone(165, .2, .5, 'sawtooth', .09); },
    win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => tone(f, i * .15, .5)),
  };
  return { burst, show, clear, play };
})();
