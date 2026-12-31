// The right, wrong and loser sounds, played on the TV through YouTube's own player.
// If YouTube can't load, the built-in crowd sounds in fx.js take over.
const clips = (() => {
  const IDS = { wow: 'Xp2ROiFUZ6w', boo: 'kpwNjdEPz7E', loser: 'Tat5x-f-sKI' }, P = {};
  function load() {
    const box = document.createElement('div'); box.id = 'clips'; box.innerHTML = Object.keys(IDS).map(k => `<div class="clip" id="clip-${k}"><div id="yt-${k}"></div></div>`).join(''); document.body.append(box);
    window.onYouTubeIframeAPIReady = () => { for (const k in IDS) P[k] = make(k); };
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
  setInterval(() => { for (const k in P) if (P[k].live && (k === 'loser' ? !/roast|dare/.test(document.body.dataset.phase) : document.body.dataset.phase !== 'q' && Date.now() - P[k].at > 2000)) P[k].stop(); }, 200);
  return { load, play, P };
})();
