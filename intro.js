// Opening animation: sticky notes with questions land on a beat, then part to reveal the name.
// Every move is quantized: nothing changes between beats, poses snap when a beat hits.
const NOTES = ["Name a pizza topping", "Name a superhero", "Name a Bollywood song", "Name a country ending in stan", "Name an excuse for being late", "Name a cocktail", "Name a movie villain", "Name a cricketer", "Name a spice", "Name something Indian mums say", "Name a horror movie", "Name a type of pasta", "Name a flower", "Name a fear people have", "Name a video game", "Name a capital city", "Name a word that rhymes with cat", "Name a reason to dance", "Name a TV show", "Name a dog breed", "Name a fairy tale", "Name an island", "Name a singer", "Name something you always lose", "Name a type of cheese", "Name a board game", "Name a fruit", "Name a cartoon character"];
const PAPER = [['#cdea79', '#9cc23c'], ['#f5c3dc', '#e07fb1'], ['#fbd05a', '#dc9f1f'], ['#9fd3f7', '#4f9fdb'], ['#ff935a', '#d95f22'], ['#c3adf7', '#8c6ae0']].map(p => [...p, '#1d1713']);
let introRunning = null;

function playIntro(short) {
  if (introRunning) introRunning();
  return new Promise(done => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, W = innerWidth, H = innerHeight, wide = W > H;
    const el = document.createElement('div'); el.id = 'intro'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Trivia Trials');
    const s = wide ? H * .25 : Math.min(W * .4, H * .2), cols = Math.round(W / s + .1), rows = Math.round(H / s), n = cols * rows;
    const pick = a => a[Math.random() * a.length | 0], jit = k => (Math.random() * 2 - 1) * k;
    const order = NOTES.map(q => [Math.random(), q]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const halfW = wide ? H * .66 : W * .5, halfH = wide ? H * .27 : W * .23;
    const notes = Array.from({ length: n }, (_, i) => {
      const c = i % cols, r = i / cols | 0, x = (c + .5) * W / cols + jit(s * .06), y = (r + .5) * H / rows + jit(s * .05);
      const p = PAPER[(c + r * 2) % PAPER.length], d = document.createElement('div'); d.className = 'note';
      d.style.cssText = `width:${s}px;height:${s}px;--c:${p[0]};--f:${p[1]};color:${p[2]};font-size:${s * .118}px`;
      const t = document.createElement('span'); t.textContent = order[i % order.length]; d.append(t); el.append(d);
      // where it goes when the name appears: straight up or down, clear of the words
      const dx = x - W / 2, dy = y - H / 2, block = Math.abs(dx) < halfW + s * .45, side = dy < 0 || (dy === 0 && c % 2) ? -1 : 1;
      const out = block ? H / 2 + side * Math.max(Math.abs(dy) + s * .1, halfH + s * .52 + Math.random() * s * .2) : y;
      return { d, x, y, out, rot: pick([-18, -12, -8, -4, 5, 9, 14, 20]), on: false };
    });
    const h = document.createElement('div'); h.className = 'name'; h.style.fontSize = (wide ? H * .25 : W * .2) + 'px'; h.innerHTML = '<b>Trivia</b><b>Trials</b>'; el.append(h);
    document.body.append(el);
    const pose = (o, open, k = 1) => { o.d.style.transform = `translate(${o.x - s / 2}px,${(open ? o.out : o.y) - s / 2}px) rotate(${o.rot}deg) scale(${k})`; };
    notes.forEach(o => { pose(o, false, 1.7); });
    let timer, over_ = false;
    const end = () => {
      if (over_) return; over_ = true; introRunning = null; clearInterval(timer); removeEventListener('keydown', skip, true);
      el.classList.add('bye'); setTimeout(() => el.remove(), 420); done();
    };
    const skip = e => { e.preventDefault(); e.stopPropagation(); end(); };
    el.addEventListener('click', skip); addEventListener('keydown', skip, true); introRunning = end;
    if (calm) { notes.forEach(o => { o.d.classList.add('on'); pose(o, true); }); h.className = 'name one two'; setTimeout(end, 2200); return; }

    const beat = short ? 125 : 250, land = 14, open = land + 3, last = short ? open + 16 : open + 15, seq = notes.slice().sort(() => Math.random() - .5);
    let b = 0, t0 = performance.now();
    const step = () => {
      if (b < land) { // notes land
        const upto = Math.ceil(n * (b + 1) / land); seq.slice(0, upto).forEach(o => { if (!o.on) { o.on = true; o.d.classList.add('on'); pose(o, false); } });
        fx.play.note(b);
      }
      if (b === open) { notes.forEach(o => { o.rot += pick([-10, 10]); pose(o, true); }); h.classList.add('one'); fx.play.stamp(0); }
      else if (b === open + 2) { h.classList.add('two'); fx.play.stamp(1); }
      else if (b > 1) { // a third of the notes snap to a new angle on each beat
        const k = b > open; notes.forEach((o, i) => { if (o.on && (i + b) % 3 === 0) { o.rot += (Math.floor(b / 3) + i) % 2 ? 7 : -7; pose(o, k); } });
      }
      if (b >= last) end();
      b++;
    };
    // start on the beat once the lettering has loaded, or after a second regardless
    const fonts = document.fonts ? Promise.all([document.fonts.load('900 40px Archivo', 'Trivia'), document.fonts.load('700 20px Archivo', 'Who?')]) : 0;
    Promise.race([fonts, new Promise(r => setTimeout(r, 1000))]).catch(() => {}).then(() => {
      if (over_) return;
      t0 = performance.now(); timer = setInterval(() => { if (performance.now() >= t0 + b * beat) step(); }, 15);
    });
  });
}
