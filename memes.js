// Meme stickers for the TV. They look for empty space on whatever screen is showing, so they never cover the game.
const memes = (() => {
  const CAP = { lion: 'How bro felt after saying that', doctor: 'Diagnosis: skill issue', guinea: 'Tick tock', clockcat: 'Time dekho', watchcat: 'Time nahi hai' };
  const MOVE = { guinea: 'tap', clockcat: 'tap', watchcat: 'tap', doctor: 'nod', lion: 'puff', tired: 'droop', smirk: 'lean', laughpoint: 'laugh', laughcry: 'laugh', cackle: 'laugh', crying: 'sob', eh: 'nod', shush: 'lean', stare: 'creep', monocle: 'nod', chad: 'puff' };
  const layer = document.createElement('div'); layer.id = 'memes'; layer.setAttribute('aria-hidden', 'true');
  const on = new Map(); let t0 = 0, key = '', timer, cat = null;
  const load = () => { document.body.append(layer); for (const k in MOVE) new Image().src = `memes/${k}.png`; setInterval(() => { if (S && S.phase === 'q') place(); }, 1000); addEventListener('resize', soon); };
  const pick = (list, n) => list[((n % list.length) + list.length) % list.length];
  // What each screen's spare space is for
  function cast() {
    const no = S.no, sec = (Date.now() - t0) / 1000, turn = Math.floor(sec / 8), late = S.phase === 'q' && deadline - Date.now() < S.total * .4;
    switch (S.phase) {
      case 'lobby': return [pick(['clockcat', 'guinea', 'watchcat'], S.players.length), pick(['smirk', 'eh', 'chad'], S.players.length)];
      case 'intro': return ['smirk', 'guinea'];
      case 'q': return late ? [pick(['clockcat', 'guinea', 'watchcat'], no), 'stare'] : [pick(['monocle', 'shush', 'eh', 'smirk'], no + turn), pick(['guinea', 'watchcat', 'clockcat'], no + turn)];
      case 'vote': return ['monocle', 'eh', 'shush'];
      case 'reveal': return S.res.some(r => r.pts >= 90) ? ['lion'] : S.res.every(r => !r.pts) ? ['doctor', 'crying'] : [pick(['smirk', 'chad'], no)];
      case 'roast': return ['cackle', 'crying', 'laughpoint'];
      case 'board': return ['tired', 'smirk'];
      case 'final': return ['lion', 'crying', 'chad'];
      case 'dare': return ['laughcry', 'stare', 'cackle'];
    }
    return [];
  }
  const mood = r => !r.pts ? pick(['laughpoint', 'crying', 'cackle', 'laughcry'], r.i + S.no) : r.pts >= 90 ? 'lion' : r.pts >= 50 ? pick(['chad', 'smirk'], r.i) : r.dup ? 'eh' : 'tired';
  // Every piece of text and every box on the page
  const words = root => { const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), r = document.createRange(); for (let n; (n = w.nextNode());) if (n.data.trim()) { r.selectNodeContents(n); out.push(...r.getClientRects()); } return out; };
  const BOX = 'button,input,.nt,figure,.flip,.logo,.qr,.fuse,.stamp,#snd,form,.champ svg';
  function room(extra) {
    const C = 16, W = Math.ceil(innerWidth / C), H = Math.ceil(innerHeight / C), g = new Uint8Array(W * H), em = parseFloat(getComputedStyle(document.body).fontSize);
    const block = (r, pad = .35 * em) => { for (let y = Math.max(0, Math.floor((r.top - pad) / C)); y < Math.min(H, Math.ceil((r.bottom + pad) / C)); y++) for (let x = Math.max(0, Math.floor((r.left - pad) / C)); x < Math.min(W, Math.ceil((r.right + pad) / C)); x++) g[y * W + x] = 1; };
    app.querySelectorAll(BOX).forEach(e => block(e.getBoundingClientRect())); words(app).forEach(r => block(r)); extra.forEach(r => block(r));
    if (S.phase === 'q') block({ left: innerWidth - 17.6 * em, right: innerWidth, top: 9.4 * em, bottom: 20.8 * em }); // where the clips pop up
    block({ left: 0, right: 1, top: 0, bottom: innerHeight }, 0); block({ left: innerWidth - .8 * em, right: innerWidth, top: 0, bottom: innerHeight }, 0);
    // The roomiest free spot of this size, with a little luck so it isn't always the same corner
    const find = (w, h, seed) => {
      const a = Math.ceil(w / C), b = Math.ceil(h / C); if (a > W || b > H) return null; const sum = new Int32Array((W + 1) * (H + 1));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sum[(y + 1) * (W + 1) + x + 1] = g[y * W + x] + sum[y * (W + 1) + x + 1] + sum[(y + 1) * (W + 1) + x] - sum[y * (W + 1) + x];
      let best = null, top = -1;
      for (let y = 0; y + b <= H; y++) for (let x = 0; x + a <= W; x++) if (!(sum[(y + b) * (W + 1) + x + a] - sum[y * (W + 1) + x + a] - sum[(y + b) * (W + 1) + x] + sum[y * (W + 1) + x])) { const v = (y / H) * .6 + Math.abs(x + a / 2 - W / 2) / W + ((x * 7 + y * 13 + seed * 31) % 17) / 90; if (v > top) { top = v; best = { left: x * C, top: y * C, width: w, height: h, right: x * C + w, bottom: y * C + h }; } }
      return best;
    };
    return { block, find, em };
  }
  function put(id, img, r, cap) {
    let e = on.get(id); if (e && e.dataset.img !== img) { e.classList.add('bye'); const old = e; setTimeout(() => old.remove(), 260); e = null; }
    if (!e) { e = document.createElement('div'); e.className = 'meme'; e.dataset.img = img; e.innerHTML = `<img class="mv-${MOVE[img]}" src="memes/${img}.png" alt="" style="animation-delay:-${(Math.random() * 1.5).toFixed(2)}s">${cap ? `<b>${CAP[img]}</b>` : ''}`; layer.append(e); on.set(id, e); }
    e.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  }
  function place() {
    const k = S ? S.no + S.phase : ''; if (k !== key) { key = k; t0 = Date.now(); }
    const used = new Set(), quiet = !S || S.paused || panel || !over.hidden || document.getElementById('intro') || document.querySelector('.net');
    if (!quiet) {
      const R = room([...document.querySelectorAll('.clip.on')].map(e => e.getBoundingClientRect())), em = R.em;
      // Reactions inside the player cards, where there is room beside the words
      const beside = (id, img, box, text, right) => { const h = Math.min(box.height * .84, 4.6 * em), x = Math.max(...text.map(r => r.right)), w = h * 1.12; if (h < 26 || right - x < w + 1.1 * em) return; used.add(id); put(id, img, { left: right - w - .3 * em, top: box.top + (box.height - h) / 2, width: w, height: h }); };
      if (S.phase === 'q') document.querySelectorAll('.tiles>div').forEach(d => { const i = +d.dataset.i, x = S.sub[i] || {}, b = d.getBoundingClientRect(); if (x.in || x.miss) beside('t' + i, x.in ? x.ask ? 'eh' : pick(['chad', 'smirk'], i) : pick(['laughpoint', 'crying', 'laughcry', 'cackle'], i + x.miss + S.no), b, words(d), b.right - .9 * em); });
      if (S.phase === 'reveal') document.querySelectorAll('.res>div').forEach((d, j) => { const r = S.res[j], b = d.getBoundingClientRect(), st = d.querySelector('.stamp'), left = [...d.children].filter(c => /^(B|SPAN)$/.test(c.tagName)).flatMap(words); beside('r' + r.i, mood(r), b, left, (st || d.querySelector('strong')).getBoundingClientRect().left - .6 * em); });
      // The dancing kitten on the scoreboard, in whatever gap is big enough
      if (cat && /board|final/.test(S.phase)) { let spot; for (const h of [14, 12, 10.5, 9.7]) if ((spot = R.find(h * 1.5 * em, h * em, S.no))) break; cat(spot); if (spot) R.block(spot); }
      const seen = new Set([...used].map(id => on.get(id).dataset.img));
      cast().forEach((img, n) => {
        if (seen.has(img) && S.phase !== 'reveal') return; if (S.phase === 'reveal' && seen.has(img) && !CAP[img]) return;
        for (const s of [12, 9.5, 7.5, 6]) { const cap = CAP[img] && s > 7, r = R.find(s * 1.1 * em, (s + (cap ? 2.2 : 0)) * em, S.no + n); if (r) { const id = 'f' + n; used.add(id); put(id, img, r, cap); R.block(r); break; } }
      });
    }
    for (const [id, e] of on) if (!used.has(id)) { on.delete(id); e.classList.add('bye'); setTimeout(() => e.remove(), 260); }
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => { place(); timer = setTimeout(place, 900); }, 120); };
  return { load, soon, place, layer, MOVE, dancer: f => { cat = f; } };
})();
