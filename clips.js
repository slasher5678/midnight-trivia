// The right, wrong and loser sounds, played on the TV through YouTube's own player.
// If YouTube can't load, the built-in crowd sounds in fx.js take over.
const clips = (() => {
  const IDS = { wow: 'Xp2ROiFUZ6w', boo: 'kpwNjdEPz7E', loser: 'Tat5x-f-sKI' }, P = {};
  const CATS = { spin: 'ZHgyQGoeaB0', dance: '1jvqMJ379rc', newyear: 'iH1pVJiHiu0' };
  // YouTube adds automatic captions to videos that start muted; take them off again
  const mum = p => { try { p.unloadModule('captions'); p.setOption('captions', 'track', {}); } catch (e) {} }, hush = p => [0, 400, 1200, 2500].forEach(t => setTimeout(mum, t, p));
  /* The two green-screen cats share one player */
  const cat = { ok: false, live: false };
  function makeCat() {
    cat.p = new YT.Player('yt-cat', { width: '100%', height: '100%', videoId: CATS.dance, host: 'https://www.youtube-nocookie.com', playerVars: { controls: 0, playsinline: 1, rel: 0, disablekb: 1 },
      events: { onReady: () => { document.querySelector('#cat iframe').tabIndex = -1; cat.ok = true; }, onError: () => cat.stop(),
        onStateChange: e => {
          if (e.data === 1) { if (!cat.live) return cat.p.pauseVideo(); cat.begun = true; hush(cat.p); document.getElementById('cat').classList.add('on'); memes.soon(); }
          if (e.data === 0) { if (cat.loops > 1) { cat.loops--; cat.p.seekTo(0, true); cat.p.playVideo(); } else cat.stop(); }
        } } });
  }
  cat.play = (k, loops = 1, quiet) => { if (!cat.ok) return false; cat.live = k; cat.loops = loops; cat.begun = false; cat.at = Date.now(); quiet ? cat.p.mute() : cat.p.unMute(); cat.p.setVolume(100); const b = document.getElementById('cat'); b.classList.remove('on'); b.dataset.k = k; b.style.cssText = ''; cat.p.loadVideoById(CATS[k]); return true; };
  cat.stop = () => { if (!cat.live) return; cat.live = false; const b = document.getElementById('cat'); b.classList.remove('on', 'full'); if (cat.p) cat.p.pauseVideo(); memes.soon(); };
  // Give the kitten a gap on the scoreboard; if there is none, it sits this one out
  memes.dancer(r => { const b = document.getElementById('cat'); if (cat.live !== 'dance' || b.classList.contains('full')) return; if (!r) { if (cat.begun) cat.stop(); return; } b.style.cssText = `width:${r.width}px;height:${r.height}px;left:${r.left}px;top:${r.top}px;right:auto`; });
  function load() {
    const box = document.createElement('div'); box.id = 'clips'; box.innerHTML = Object.keys(IDS).map(k => `<div class="clip" id="clip-${k}"><div id="yt-${k}"></div></div>`).join('') + '<div id="cat"><div id="yt-cat"></div></div>'; document.body.append(box);
    window.onYouTubeIframeAPIReady = () => { for (const k in IDS) P[k] = make(k); makeCat(); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
  }
  function make(k) {
    const c = { ok: false, warm: true, at: 0, live: false };
    const show = on => { c.live = on; document.getElementById('clip-' + k).classList.toggle('on', on); };
    c.stop = () => { show(false); c.p.pauseVideo(); };
    c.play = () => { c.at = Date.now(); c.begun = false; show(true); c.p.seekTo(0, true); c.p.playVideo(); };
    c.p = new YT.Player('yt-' + k, {
      width: '100%', height: '100%', videoId: IDS[k], host: 'https://www.youtube-nocookie.com', playerVars: { controls: 0, playsinline: 1, rel: 0, disablekb: 1 },
      events: {
        // Play once silently, so the first real answer doesn't wait for loading
        onReady: () => { document.querySelector('#clip-' + k + ' iframe').tabIndex = -1; c.p.mute(); c.p.playVideo(); },
        onError: () => { c.ok = false; show(false); },
        onStateChange: e => {
          if (e.data === 1) { if (c.warm) { c.warm = false; c.p.pauseVideo(); c.p.seekTo(0, true); c.p.unMute(); c.p.setVolume(100); c.ok = true; } else { c.begun = true; c.lag = Date.now() - c.at; if (!c.live) c.p.pauseVideo(); } }
          if (e.data === 0) show(false);
        }
      }
    });
    return c;
  }
  // False means "use the backup sound"
  function play(k) {
    const c = P[k]; if (!c || !c.ok) return false;
    if (c.live && Date.now() - c.at < 900) return true; // answers landing together share one clip
    c.play(); const at = c.at;
    setTimeout(() => { if (c.at === at && !c.begun) { c.ok = false; c.stop(); fx.backup[k](); } }, 2000);
    return true;
  }
  // Off the question screen the clip gets out of the way of the results
  setInterval(() => { for (const k in P) if (P[k].live && (k === 'loser' ? !/roast|dare/.test(document.body.dataset.phase) : document.body.dataset.phase !== 'q' && Date.now() - P[k].at > 2000)) P[k].stop(); if (cat.live && !document.getElementById('cat').classList.contains('full') && (cat.live === 'spin' ? document.body.dataset.phase !== 'q' : !/board|final/.test(document.body.dataset.phase))) cat.stop(); }, 200);
  return { load, play, P, cat };
})();
