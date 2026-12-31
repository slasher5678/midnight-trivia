// Screens. ?tv = the big screen, ?room=CODE = a phone, nothing = choose.
const $ = s => document.querySelector(s), app = $('#app'), over = $('#over');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const args = new URLSearchParams(location.search), here = /^(localhost|127\.|\[::1\]|$)/.test(location.hostname) ? 'https://slasher5678.github.io/midnight-trivia/' : location.origin + location.pathname; // phones can't open this computer's own address
const here0 = location.pathname.replace(/[^/]*$/, '');
const LV = { e: 'Easy', m: 'Medium', h: 'Hard' }, DIFF = { ...LV, mix: 'Easy and medium' };
const NEWYEAR = new Date(2027, 0, 1).getTime();
let game, panel = false, celebrated = false;
let S = null, me = null, role = null, act = () => {}, deadline = 0, linked = true;

/* Redraw without losing what someone is typing */
let lastHTML = '', lastKey = null;
function paint(html) {
  if (html === lastHTML) return; lastHTML = html;
  const f = document.activeElement, fid = f && f.id, focusKey = f && f.dataset && f.dataset.do ? f.outerHTML : null;
  const keep = {}; app.querySelectorAll('input[id]').forEach(i => keep[i.id] = i.value);
  const y = scrollY, k = S ? (S.phase === 'lobby' ? 'lobby' + S.players.length : S.no + S.phase) : ''; app.className = (k !== lastKey ? 'fresh' : '') + (S ? ' p-' + S.phase : ''); lastKey = k; app.innerHTML = html;
  for (const k in keep) { const i = document.getElementById(k); if (i) i.value = keep[k]; }
  if (fid && document.getElementById(fid)) document.getElementById(fid).focus();
  else if (role === 'tv') { const go = (focusKey && [...app.querySelectorAll('[data-do]')].find(b => b.outerHTML === focusKey)) || app.querySelector('[data-go]'); if (go) go.focus({ preventScroll: true }); }
  showArmed(); scrollTo(0, y); ticks();
}
const btn = (label, m, cls = '', extra = '') => `<button class="${cls}" data-do="${esc(JSON.stringify(m))}" ${extra}>${label}</button>`;
// Buttons that ask "Sure?" remember the first press by what they do, so a redraw in between doesn't lose it
let armed = null, armedTill = 0;
const showArmed = () => app.querySelectorAll('[data-sure]').forEach(b => { const on = armed === b.dataset.do && Date.now() < armedTill; if (on && !b.dataset.was) { b.dataset.was = b.textContent; b.textContent = b.dataset.sure; } else if (!on && b.dataset.was) { b.textContent = b.dataset.was; delete b.dataset.was; } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  if (b.dataset.sure && !(armed === b.dataset.do && Date.now() < armedTill)) { armed = b.dataset.do; armedTill = Date.now() + 4000; showArmed(); setTimeout(showArmed, 4050); return; }
  armed = null; showArmed(); const m = JSON.parse(b.dataset.do);
  if (m.local) return local[m.local](m, b);
  act(m);
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, i = f.querySelector('input'), v = i.value.trim(); if (!v) return i.focus();
  if (f.id === 'codeform') location.search = '?room=' + encodeURIComponent(v.toUpperCase().replace(/[^A-Z]/g, ''));
  if (f.id === 'ansform') return answer(v);
  const bad = /^(guest|name)form$/.test(f.id) && badName(v); if (bad) { let e = f.querySelector('.bad'); if (!e) { e = document.createElement('p'); e.className = 'bad'; e.setAttribute('role', 'alert'); f.append(e); } e.textContent = bad; i.focus(); i.select(); return; }
  if (f.id === 'guestform') { act({ do: 'guest', name: v }); i.value = ''; }
  if (f.id === 'nameform') { name = v; joined = true; store.set('mt-name', name); store.set('mt-in', room); hello(); lastHTML = ''; phone(); }
});
let lock; const awake = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch (e) {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && role) { awake(); if (role === 'phone') hello(); } });

/* ---------- shared pieces ---------- */
const pname = id => (S.players.find(p => p.id === id) || {}).name || '';
const members = e => e.ids.map(pname).filter(Boolean).join(', ');
const PACE = { quick: 'Quick', normal: 'Normal', relaxed: 'Relaxed' }, LEVEL = { e: 'Easy', m: 'Medium', h: 'Hard' };
const teamMode = () => S.set.mode === 'teams';
const seg = (k, label, opts) => `<div class="set"><span>${label}</span><div class="seg">${opts.map(([v, t]) => btn(t, { do: 'set', k, v }, S.set[k] === v ? 'on' : '', `aria-pressed="${S.set[k] === v}"`)).join('')}</div></div>`;
function settings() {
  const t = S.set.topics;
  return seg('mode', 'Who plays', [['solo', 'Everyone solo'], ['teams', 'Teams']])
    + (teamMode() ? seg('size', 'People per team', [[2, '2'], [3, '3'], [4, '4']]) : '')
    + seg('diff', 'Difficulty', Object.entries(DIFF))
    + seg('rounds', 'Rounds', [5, 10, 15, 20].map(x => [x, x])) + seg('timer', 'Time to answer', Object.entries(PACE))
    + `<div class="set"><span>Topics</span><div class="chips">${btn('Everything', { do: 'set', k: 'topics', v: [] }, t.length ? '' : 'on')}${TOPICS.map(x => btn(esc(x), { do: 'set', k: 'topics', v: t.includes(x) ? t.filter(y => y !== x) : [...t, x] }, t.includes(x) ? 'on' : '')).join('')}</div></div>`;
}
const summary = () => [teamMode() ? `Teams of ${S.set.size}` : 'Everyone solo', DIFF[S.set.diff], S.set.rounds + ' rounds', PACE[S.set.timer] + ' timer', S.set.topics.length ? S.set.topics.join(', ') : 'All topics'].join(' · ');
function roster(edit) {
  const row = p => `<li ${fit(p.name)} class="${teamMode() ? '' : `nt c${S.players.indexOf(p) % 6} t${S.players.indexOf(p) % 5}`} ${p.on ? '' : 'off'}"><b>${esc(p.name)}</b>${p.id === S.host ? '<i>host</i>' : p.guest ? '<i>no phone</i>' : p.on ? '' : '<i>away</i>'}${edit ? (teamMode() ? btn('Move', { do: 'move', id: p.id }, 'mini') : '') + (p.id === me ? '' : btn('Remove', { do: 'kick', id: p.id }, 'mini', 'data-sure="Sure?"')) : ''}</li>`;
  if (!S.players.length) return `<ul class="people empty">${['You?', 'You?', 'And you?'].map((x, i) => `<li class="nt c${[2, 4, 5][i]} t${i}"><b>${x}</b></li>`).join('')}</ul>`;
  if (!teamMode()) return `<ul class="people ${S.players.length > 12 ? 'many' : S.players.length > 6 ? 'p12' : ''}">${S.players.map(row).join('')}</ul>`;
  return `<div class="teams ${S.teams > 6 ? 'tm' : ''}">${Array.from({ length: S.teams }, (_, t) => `<section class="nt c${t % 6} t${t % 5}"><h3>${TEAMS[t]}</h3><ul class="people">${S.players.filter(p => p.team === t).map(row).join('') || '<li class="off">Empty</li>'}</ul></section>`).join('')}</div>`;
}
function rockets() { // scores as tall sticky notes, best first
  const es = S.ents.map((e, i) => ({ ...e, i })).filter(e => !e.out).sort((a, b) => b.score - a.score), top = Math.max(1, ...es.map(e => e.score));
  return `<div class="sky ${es.length > 12 ? 'nmany' : ''}">${es.map((e, k) => `<div class="rk"><div class="fly nt c${e.i % 6}" style="height:${100 * e.score / top}%;animation-delay:${Math.min(k, 8) * .08}s"><strong>${e.score}</strong></div><span ${fit(e.name)}>${esc(e.name)}</span></div>`).join('')}</div>`;
}
const TOUR = () => S.tie ? 'Tie-breaker' : `Round ${S.round + 1} of ${S.set.rounds}`;
const stamp = r => r.pts ? `<i class="stamp s${r.t}">${TIERS[r.t]}</i>` : '';
const winners = () => { const es = S.ents.filter(e => !e.out), t = Math.max(...es.map(e => e.score)), w = es.filter(e => e.score === t); return w.map(e => esc(e.name)).join(' and ') + (w.length > 1 || teamMode() ? ' win' : ' wins'); };
const roasted = () => S.roast.es.map(i => S.ents[i].name).join(' and ');
const dared = () => S.dare.es.map(i => S.ents[i].name).join(' and ');
const fuse = '<div class="fuse" role="timer" aria-label="Time left"><i></i></div>';
const clock = () => flipClock('data-clock role="timer"', [2]);
// longest word decides the lettering size, so names never break in half
const fit = n => `style="--n:${Math.max(5, ...String(n).split(/\s+/).map(w => w.length))}"`;
const logo = '<div class="logo"><b>T<i>?</i></b><strong>Trivia Trials</strong></div>';
let nextTick = 0;
function ticks() { // timers and countdown
  const ms = S ? S.paused ? S.paused === 1 ? 0 : S.paused : Math.max(0, deadline - Date.now()) : 0, n = Math.ceil(ms / 1000), part = S ? Math.min(1, ms / S.total) : 0, asking = S && S.phase === 'q', hot = asking && ms > 0 && ms <= 4000 && !S.paused;
  document.querySelectorAll('.fuse').forEach(f => { f.firstChild.style.transform = `scaleX(${part})`; const c = 'fuse ' + (part < .3 ? 'red' : part < .6 ? 'mid' : ''); if (f.className !== c) f.className = c; });
  document.querySelectorAll('[data-clock]').forEach(c => {
    c.classList.toggle('hot', n <= 5);
    if (c.dataset.n !== String(n)) { c.dataset.n = n; setFlip(c, String(n).padStart(2, '0')); }
  });
  const snd = $('#snd'); if (snd) snd.hidden = fx.on();
  document.body.classList.toggle('panic', !!hot);
  // The ticking doubles, then doubles again, as time runs out
  if (role === 'tv' && asking && ms > 0 && !S.paused && Date.now() >= nextTick) { nextTick = Date.now() + (ms < 3000 ? 200 : ms < 5500 ? 400 : 1000); fx.play.panic(hot); }
  if (role === 'phone' && asking && ms < 450) autoSend();
  const d = NEWYEAR - Date.now(), el = $('#ny'), sec = Math.ceil(d / 1000), pad = x => String(x).padStart(2, '0');
  if (el) {
    const on = sec > 0 && sec < 86400; el.hidden = sec >= 86400;
    if (!on) el.textContent = 'Happy New Year 2027'; else if (el.querySelector('.flip')) setFlip(el, pad(Math.floor(sec / 3600)) + pad(Math.floor(sec / 60) % 60) + pad(sec % 60));
  }
  if (role === 'tv') midnight(preview ? preview - Date.now() : d);
}
setInterval(ticks, 100);

/* ---------- TV ---------- */
// The last ten seconds, then the New Year video fills the screen four times, with the cats dancing on top
let preview = 0; const rehearse = () => { celebrated = false; preview = Date.now() + 10400; }; // "See midnight" in the settings
const KIT = '<i class="kit"><img src="memes/kitten1.png" alt=""><img src="memes/kitten2.png" alt=""></i>';
const PARTY = () => `<div class="ny27"><h1><span>Happy</span><span>New</span><span>Year</span><strong>2027</strong></h1>${Array.from({ length: 22 }, (_, i) => `<i class="spark" style="left:${i % 2 ? (i * 37 + 5) % 24 : 74 + (i * 37 + 5) % 24}%;top:${(i * 53 + 9) % 92}%;animation-delay:-${(i * .37 % 2.2).toFixed(2)}s;font-size:${1.4 + i % 4 * .7}em"></i>`).join('')}${KIT}<div class="row27">${['guinea', 'laughcry', 'clockcat', 'chad', 'watchcat', 'cackle'].map((m, i) => `<img src="memes/${m}.png" alt="" class="mv-hop" style="animation-delay:-${i * .17}s">`).join('')}</div></div>`;
function midnight(d) {
  const cat = $('#cat');
  if (d <= 10000 && d > 0) {
    if (over.hidden) { if (!/lobby|final|dare/.test(game.S.phase)) game.pause(true); over.hidden = false; over.className = ''; clips.cat.stop(); for (const k in clips.P) if (clips.P[k].live) clips.P[k].stop(); memes.place(); }
    if (d < 6000 && cat && !cat.classList.contains('full') && clips.cat.play('newyear', 9, true)) cat.classList.add('full'); // warms up silently behind the countdown
    const n = Math.ceil(d / 1000); if (over.dataset.n !== String(n)) { over.dataset.n = n; if (!over.querySelector('.flip')) over.innerHTML = flipClock('', [2]); over.firstChild.classList.toggle('hot', n <= 5); setFlip(over, String(n).padStart(2, '0')); fx.play.tick(); }
  } else if (d <= 0 && d > -20000 && !celebrated) {
    celebrated = true; over.hidden = false; over.className = 'party'; over.innerHTML = PARTY(); over.dataset.n = '';
    const c = clips.cat; if (c.live) { c.loops = 4; c.p.seekTo(0, true); if (fx.on()) c.p.unMute(); c.p.setVolume(100); c.p.playVideo(); }
    fx.show(165, true);
    const t = Date.now(), iv = setInterval(() => { // until the fourth loop ends; 40 seconds of cats and fireworks if the video can't play
      over.classList.toggle('vid', !!(c.live && c.begun)); const el = Date.now() - t; if (el < 165000 && (c.live && c.begun || el < 40000 && !(c.begun && !c.live))) return;
      clearInterval(iv); over.hidden = true; over.className = ''; over.innerHTML = ''; c.stop(); fx.clear(); preview = 0; if (Date.now() < NEWYEAR) celebrated = false; drawTV();
    }, 200);
  }
}
const qr = text => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ scalable: true, margin: 2 }); };
const nyClock = () => `<div id="ny"><span>Midnight in</span>${flipClock('', [2, 2, 2])}</div>`;
const tools = () => `<div class="tools">${btn(S.paused ? 'Resume' : 'Pause', { do: 'pause' }, 'mini')}${btn('Restart', { do: 'again' }, 'mini', 'data-sure="Sure? Press again"')}${btn('End game', { do: 'end' }, 'mini', 'data-sure="Sure? Press again"')}</div>`;
const bar = () => `<header>${logo}${nyClock()}<span class="join">Join <b>${S.code}</b></span>
  ${!/final|dare/.test(S.phase) ? btn(S.paused ? 'Resume' : 'Pause', { do: 'pause' }, 'mini') + btn('Restart', { do: 'again' }, 'mini', 'data-sure="Sure? Press again"') + btn('End game', { do: 'end' }, 'mini', 'data-sure="Press again to end"') : btn('Full screen', { local: 'full' }, 'mini')}</header>`;
const burst = '<div class="wall" aria-hidden="true">' + [0, 5, 9, 17, 2, 11, 20, 14].map((q, i) => `<div class="nt c${[0, 2, 1, 4, 5, 3, 2, 1][i]}">${esc(NOTES[q])}</div>`).join('') + '</div>';
const tvScreens = {
  lobby() {
    const url = here + '?room=' + S.code;
    return `<div class="lobby"><section class="scan nt c2"><h1>Scan to play</h1><div class="qr">${qr(url)}</div>
      <p>or open <br><b>${esc(url.replace(/^https?:\/\//, '').replace(/\?.*/, ''))}</b><br>and type</p><span class="code">${S.code}</span></section>
      <section class="who"><div class="head">${logo}${nyClock()}</div><h2>${S.players.length ? S.players.length + (S.players.length === 1 ? ' player' : ' players') + ' in' : 'Waiting for players'}</h2>${roster(false)}
      <p class="sum">${esc(summary())}</p><div class="row">${btn('Start game', { do: 'start' }, 'big', S.players.length ? 'data-go' : 'disabled')}${btn('Game settings', { local: 'panel' }, 'ghost')}${btn('Full screen', { local: 'full' }, 'ghost')}</div>
      <p id="snd" hidden>Click this screen once to turn on the sound</p>${S.host ? '' : '<p class="soft">The first phone to join is the host.</p>'}</section></div>
      ${panel ? `<div class="panel"><div><h2>Game settings</h2>${settings()}<h2>Players</h2>${roster(true)}<form id="guestform"><input id="g" maxlength="16" placeholder="Add someone without a phone" aria-label="Name"><button>Add</button></form><div class="row">${btn('Done', { local: 'panel' }, 'big')}${teamMode() ? btn('Shuffle teams', { do: 'shuffle' }, 'ghost') : ''}${btn(music.off ? 'Lift music: off' : 'Lift music: on', { local: 'lift' }, 'ghost')}${btn('Play opening', { local: 'opening' }, 'ghost')}${btn('See midnight', { local: 'midnight' }, 'ghost')}${btn('New room', { local: 'newroom' }, 'ghost', 'data-sure="Clears everyone. Sure?"')}</div></div></div>` : ''}`;
  },
  intro() {
    return bar() + `<div class="call">${burst}<p>${TOUR()}</p><div class="card nt tape c${S.no % 6}" ${fit(S.q.t)}>${topicObj(S.q.t)}<h1>${esc(S.q.t)}</h1><p>${S.tie ? esc(S.tie.list.map(i => S.ents[i].name).join(' against ')) : 'Grab your phone'}</p></div></div>`;
  },
  q() {
    const list = S.ents.map((e, i) => i).filter(i => !S.ents[i].out && (!S.tie || S.tie.list.includes(i))), n = list.length;
    return `${fuse}<div class="quiz"><div class="top"><div><p>${TOUR()} · ${LEVEL[S.q.d]}, ${S.q.s} seconds</p></div>${tools()}${clock()}</div>
      <div class="ask"><h1 style="--l:${S.q.q.length}">${esc(S.q.q)}</h1><figure>${topicObj(S.q.t)}</figure></div>
      <div class="tiles ${n > 12 ? 'xs' : n > 6 ? 'sm' : ''}">${list.map(i => { const x = S.sub[i] || { miss: 0 }; return `<div data-i="${i}" class="nt c${i % 6} ${x.in ? 'in' : ''}"><b ${fit(S.ents[i].name)}>${esc(S.ents[i].name)}</b><span>${x.in ? (x.ask ? 'Wants a vote' : 'Woww!') : x.miss ? `Bruh! ${esc(x.last)}` : 'Typing…'}</span></div>`; }).join('')}</div></div>`;
  },
  vote() {
    const v = S.vote;
    return `${fuse}<div class="corner">${btn('Restart', { do: 'again' }, 'mini', 'data-sure="Sure? Press again"')}</div><div class="call vote"><p>${esc(S.q.q)}</p><div class="card nt tape c1" style="--l:${v.text.length};${fit(v.text).slice(7, -1)}"><h1>${esc(v.text)}</h1><p>says ${esc(v.es.map(i => S.ents[i].name).join(' and '))}</p></div><p>Does it count? Vote on your phone</p><div class="row">${btn(`Yes <b>${v.yes}</b>`, { do: 'vote', v: true, no: S.no }, 'big')}${btn(`No <b>${v.no}</b>`, { do: 'vote', v: false, no: S.no }, 'big nope')}</div></div>`;
  },
  reveal() {
    const n = S.res.length;
    return `${fuse}<div class="quiz"><div class="top"><div><h2 class="nt c2">${esc(S.q.q)}</h2></div>${btn('Restart', { do: 'again' }, 'mini', 'data-sure="Sure? Press again"')}${btn('Next', { do: 'next', no: S.no }, 'mini', 'data-go')}</div>
      <div class="res ${n > 12 ? 'xs' : n > 6 ? 'sm' : n < 4 ? 'xl' : ''}">${S.res.map((r, k) => `<div class="nt c${r.i % 6} ${r.pts ? '' : 'nil'}" style="animation-delay:${Math.min(k, 9) * .12}s"><b>${esc(S.ents[r.i].name)}</b><span style="--l:${Math.max(4, r.a.length)}">${r.pts ? esc(r.a) : r.a ? `<s>${esc(r.a)}</s>` : 'Nothing'}</span>${stamp(r)}<strong>${r.pts ? '+' + r.pts : 0}${r.dup ? '<small>same answer, half points</small>' : ''}</strong></div>`).join('')}</div>
      ${S.q.miss && S.q.miss.length ? `<p class="missed">Nobody said <b>${S.q.miss.map(esc).join(', ')}</b></p>` : ''}</div>`;
  },
  roast() { return `${fuse}<div class="corner">${btn('Restart', { do: 'again' }, 'mini', 'data-sure="Sure? Press again"')}</div><div class="call roast"><p>${esc(S.roast.why)}</p><div class="card nt tape c4" style="--l:${roasted().length};${fit(roasted()).slice(7, -1)}"><h1>${esc(roasted())}</h1></div><p>${S.roast.es.length > 1 ? 'are' : 'is'} heading for the dare</p></div>`; },
  board() { return bar() + `<div class="score"><h1>After round ${S.round}</h1>${rockets()}<div class="row">${btn('Keep going', { do: 'next', no: S.no }, 'big', 'data-go')}</div></div>`; },
  final() {
    const es = S.ents.filter(e => !e.out), top = Math.max(...es.map(e => e.score)), w = es.filter(e => e.score === top);
    return bar() + `<div class="score fin"><div class="champ">${TROPHY}<h1>${winners()}</h1>${teamMode() && w.length === 1 ? `<p>${esc(members(w[0]))}</p>` : ''}</div>${rockets()}<div class="row">${es.length > 1 ? btn('Who does the dare?', { do: 'next', no: S.no }, 'big', 'data-go') : btn('Play again', { do: 'again' }, 'big', 'data-go')}${es.length > 1 ? btn('Restart', { do: 'again' }, 'ghost', 'data-sure="Sure? Press again"') : ''}</div></div>`;
  },
  dare() {
    return bar() + `<div class="call dare"><figure>${topicObj('History')}</figure><p>Last place does a dare</p><div class="card nt tape c4" style="--l:${dared().length};${fit(dared()).slice(7, -1)}"><h1>${esc(dared())}</h1></div><h2 style="--l:${S.dare.text.length}">${esc(S.dare.text)}</h2><div class="row">${btn('Different dare', { do: 'dare' }, 'ghost')}${btn('Play again', { do: 'again' }, 'big', 'data-go')}</div></div>`;
  }
};
// Largest prompt lettering that fits above the players
function fitAsk() {
  const a = $('.tv .ask'); if (!a) return; const h = a.querySelector('h1');
  for (let k = 6; k >= 1.6; k -= .2) { h.style.fontSize = k + 'em'; if (h.offsetHeight <= a.clientHeight && h.scrollWidth <= h.clientWidth + 1) return; }
}
addEventListener('resize', fitAsk); if (document.fonts) document.fonts.ready.then(fitAsk);
const drawTV = () => { deadline = Date.now() + S.left; document.body.dataset.phase = S.phase; paint((linked ? '' : '<div class="net">Phones are disconnected. Check the internet. You can keep playing on this screen.</div>') + tvScreens[S.phase]() + (S.paused && !/final|dare/.test(S.phase) ? `<div class="paused"><h1>Paused</h1>${btn('Resume', { do: 'pause' }, 'big', 'data-go')}${btn('Restart', { do: 'again' }, 'ghost', 'data-sure="Sure? Press again"')}</div>` : '')); fitAsk(); memes.soon(); };
async function startTV() {
  role = 'tv'; document.body.className = 'tv'; clips.load(); memes.load(); music.load();
  let bank; try { bank = await (await fetch('prompts.json?v=19')).json(); } catch (e) { app.innerHTML = '<div class="home"><h1>Could not load the prompts</h1><p>Check the internet and reload this page.</p></div>'; return; }
  let net, link = () => { net && net.close(); net = openRoom(game.S.code, 'tv', m => { if (typeof m.from === 'string' && m.from !== 'tv') game.handle(m, m.from); }, ok => { if (ok !== linked || ok) { linked = ok; if (ok) net && net.send(game.view()); drawTV(); } }); };
  const upd = () => { S = game.view(); drawTV(); net && net.send(S); };
  game = new Game(bank, upd, ev => {
    if (ev === 'ask') { jingles.play(game.S.q.t); nextTick = Date.now() + 2100; } // the ticking waits for the jingle
    if (ev === 'rare' && !(fx.on() && clips.cat.play('spin'))) fx.play.wow(); // the spinning cat is for genius answers
    if (ev === 'board' || ev === 'win') { if (fx.on()) clips.cat.play('dance', ev === 'win' ? 2 : 1); }
    if (fx.play[ev]) fx.play[ev]();
    if (ev === 'genius') { fx.burst(.2, .3); fx.burst(.8, .25); } if (ev === 'win') fx.show(9); if (ev === 'turn' || ev === 'loser') fx.clear();
  });
  local.newroom = () => { panel = false; game.fresh(); link(); game.emit(); };
  act = m => game.handle(m, 'tv');
  S = game.view(); linked = true; link(); drawTV();
  if (S.phase === 'lobby') playIntro();
  setInterval(() => { game.S.seq = Math.max(game.S.seq + 1, Date.now()); net.send(game.view()); }, 5000);
  awake(); addEventListener('pointerdown', () => { if (!lock || lock.released) awake(); });
}

/* ---------- phone ---------- */
let room, name = store.get('mt-name') || '', joined = false, net, heard = 0, wasIn = false;
const hello = () => { if (joined && net) net.send({ do: 'hello', name, from: me }); };
function startPhone() {
  role = 'phone'; document.body.className = 'phone';
  me = store.get('mt-id') || uid(); store.set('mt-id', me); joined = store.get('mt-in') === room && !!name && !badName(name);
  act = m => net.send({ ...m, from: me });
  net = openRoom(room, 'phone', m => {
    if (m.code !== room || !Array.isArray(m.players)) return;
    const old = S; S = m; heard = Date.now(); deadline = Date.now() + m.left;
    const inn = S.players.some(p => p.id === me);
    if (inn) wasIn = true; else if (wasIn) { wasIn = joined = false; store.set('mt-in', null); }
    if (!inn && joined) hello();
    if (inn && old && old.no + old.phase !== S.no + S.phase) { if (S.phase === 'q' && navigator.vibrate) navigator.vibrate(120); }
    phone();
  }, ok => { linked = ok; if (ok) hello(); phone(); });
  if (!joined) playIntro(true);
  setInterval(hello, 9000); setInterval(phone, 3000); phone(); awake();
  addEventListener('pointerdown', () => { if (!lock || lock.released) awake(); });
}
function phone() {
  const net_ = !linked ? '<div class="net">Reconnecting…</div>' : heard && Date.now() - heard > 16000 ? '<div class="net">Lost the TV screen. Make sure it is still open.</div>' : '';
  if (!S) return paint(`<div class="home">${burst}<h1>Room ${esc(room)}</h1><p>Looking for the TV screen…</p><p class="soft">If this takes more than a few seconds, check the code matches the one on the TV.</p><a class="btn ghost" href="${here}">Change code</a></div>`);
  const mine = S.players.some(p => p.id === me), host = S.host === me, P = S.phase;
  document.body.dataset.phase = P;
  if (!mine && !joined && !watching) { paint(net_ + `<div class="home">${burst}${logo}<p>Room ${esc(room)}</p><form id="nameform"><input id="n" maxlength="16" autocomplete="given-name" placeholder="Your real first name" aria-label="Your real first name" value="${esc(name)}"><button class="big">Join game</button></form>${btn('Just watch', { local: 'watch' }, 'ghost')}</div>`); return; }
  let h = '';
  if (P === 'lobby') h = lobbyPhone(host, mine);
  else {
    h = gamePhone(host, mine);
  }
  paint(net_ + h); patch();
}
/* Which side this phone is typing for: its own, or (host only) someone without a phone */
function target() {
  if (S.phase !== 'q') return -1;
  const open = i => { const e = S.ents[i]; return !e.out && !(S.sub[i] || { in: 1 }).in && (!S.tie || S.tie.list.includes(i)); };
  const own = S.ents.findIndex(e => e.ids.includes(me)); if (own >= 0 && open(own)) return own;
  return S.host !== me ? -1 : S.ents.findIndex((e, i) => open(i) && !e.ids.some(id => { const p = S.players.find(p => p.id === id); return p && !p.guest && p.on; }));
}
let autoNo = 0, typing = '';
function answer(v) { const e = target(); if (e < 0 || S.paused) return; act({ do: 'ans', e, no: S.no, text: v }); const g = $('#msg'); if (g) { g.className = ''; g.textContent = 'Checking…'; } }
function autoSend() { const i = $('#a'); if (!i || autoNo === S.no || !i.value.trim() || S.paused) return; autoNo = S.no; answer(i.value.trim()); } // half-typed when the bar runs out still counts
// Updates around the text box without redrawing it, so the phone keyboard stays open
function patch() {
  const g = $('#msg'), i = $('#a'); if (!g || !i) return;
  const e = target(), x = S.sub[e]; if (!x) return; const k = S.no + ':' + e;
  if (g.dataset.k !== k) { g.dataset.k = k; g.dataset.m = 0; if (typing !== k) { typing = k; i.value = ''; i.focus({ preventScroll: true }); } }
  if (+g.dataset.m !== x.miss) {
    g.dataset.m = x.miss; g.className = 'boo'; g.textContent = `Bruh! "${x.last}" isn't on the list`;
    if (i.value.trim().slice(0, 40) === x.last) i.value = '';
    const b = $('#plead'); b.hidden = false; b.textContent = `Ask the room to accept "${x.last}"`; b.dataset.do = JSON.stringify({ do: 'plead', e, no: S.no, text: x.last });
    if (navigator.vibrate) navigator.vibrate(60);
  }
}
function gamePhone(host, mine) {
  const P = S.phase, my = S.ents.find(x => x.ids.includes(me)), mi = S.ents.indexOf(my), H = S.players.find(p => p.id === S.host);
  let h = `<header><strong>${my ? esc(my.name) : 'Watching'}</strong>${my ? `<span>${my.score} points</span>` : ''}</header>`;
  if (P === 'intro') h += `<div class="call"><p>${TOUR()}</p><div class="card nt tape c${S.no % 6}" ${fit(S.q.t)}>${topicObj(S.q.t)}<h1>${esc(S.q.t)}</h1></div><p>${S.tie && !S.tie.list.includes(mi) ? 'Watch the tie-breaker' : 'Get ready to type'}</p></div>`;
  else if (P === 'q') {
    const e = target(), x = S.sub[mi] || {}, own = e === mi && e >= 0;
    h = fuse + h + `<div class="quiz type">${e >= 0 ? `<h1>${esc(S.q.q)}</h1>${own ? '' : `<p class="soft">Type for ${esc(S.ents[e].name)}</p>`}<form id="ansform"><input id="a" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" aria-label="Your answer" placeholder="${own ? 'Type your answer' : esc(S.ents[e].name)}"><button class="big">Go</button></form><p id="msg">${teamMode() && own ? 'First good answer counts for your team' : 'The rarer the answer, the more points: 10 to 100'}</p><button id="plead" class="ghost" data-do="{}" hidden></button>`
      : `<div class="card nt tape c${Math.max(0, mi) % 6}" ${fit(x.in ? 'Locked' : 'Watching')}><h1>${x.in ? (x.ask ? 'Vote coming' : 'Woww!') : 'Watching'}</h1></div><p>${x.in ? (x.ask ? 'The room decides when time is up.' : 'Your answer is in. Look at the TV.') : esc(S.q.q)}</p>`}</div>`;
  } else if (P === 'vote') {
    const v = S.vote, mineV = v.es.includes(mi), done = v.done.includes(me), only = S.players.filter(p => p.on && !p.guest).every(p => v.es.some(i => S.ents[i].ids.includes(p.id)));
    h = fuse + h + `<div class="call vote"><p>${esc(S.q.q)}</p><div class="card nt tape c1" ${fit(v.text)}><h1>${esc(v.text)}</h1></div>${!mine || (mineV && !only) ? `<p>${mineV ? 'The room is voting on your answer' : 'The room is voting'}</p>` : done ? '<p>Vote sent</p>' : `<p>Does it count?</p><div class="picks">${btn('Yes', { do: 'vote', v: true, no: S.no }, 'big')}${btn('No', { do: 'vote', v: false, no: S.no }, 'big nope')}</div>`}</div>`;
  } else if (P === 'roast') {
    h += `<div class="call"><p>${esc(S.roast.why)}</p><div class="card nt tape c4" ${fit(roasted())}><h1>${S.roast.es.includes(mi) ? 'You' : esc(roasted())}</h1></div><p>${S.roast.es.includes(mi) ? 'Score soon or do the dare' : 'Look at the TV'}</p></div>`;
  } else if (P === 'reveal') {
    const r = S.res.find(r => r.i === mi);
    h += `<div class="quiz">${r ? `<div class="mine nt tape c${mi % 6} ${r.pts ? '' : 'nil'}" ${fit(r.a)}><p>${r.pts ? 'You said' : r.a ? 'Not this time' : 'No answer'}</p>${r.a ? `<h1>${esc(r.a)}</h1>` : ''}${stamp(r)}<strong>+${r.pts}</strong>${r.dup ? '<p>Someone else said it too, so half points</p>' : ''}</div>` : ''}<ol class="table">${S.res.filter(x => x !== r).map(x => `<li class="nt c${x.i % 6}"><b>${esc(S.ents[x.i].name)}</b><span>${x.pts ? esc(x.a) : 'Missed'}</span><strong>+${x.pts}</strong></li>`).join('')}</ol></div>`;
  } else {
    h += `<div class="score">${P === 'dare' ? `<div class="mine nt tape c4" ${fit(dared())}><p>Last place does a dare</p><h1>${esc(dared())}</h1></div><h2>${esc(S.dare.text)}</h2>` : `${P === 'final' ? TROPHY : ''}<h1>${P === 'final' ? winners() : 'After round ' + S.round}</h1>`}<ol class="table">${S.ents.filter(e => !e.out).slice().sort((a, b) => b.score - a.score).map(x => `<li class="nt c${S.ents.indexOf(x) % 6}"><b>${esc(x.name)}</b><span>${x === my ? 'You' : ''}</span><strong>${x.score}</strong></li>`).join('')}</ol></div>`;
  }
  const over_ = /final|dare/.test(P), many = S.ents.filter(e => !e.out).length > 1;
  return h + `<footer>${S.paused ? '<p>Paused</p>' : ''}${host && P === 'final' && many ? btn('Show the dare', { do: 'next', no: S.no }, 'big') : ''}${host && P === 'dare' ? btn('Different dare', { do: 'dare' }, 'ghost') : ''}${host && over_ ? btn('Play again', { do: 'again' }, P === 'final' && many ? 'ghost' : 'big') : ''}${host && !over_ ? `<div class="row">${btn(S.paused ? 'Resume' : 'Pause', { do: 'pause' }, 'ghost')}${P === 'q' ? btn('Skip prompt', { do: 'skip' }, 'ghost', 'data-sure="Sure?"') : ''}${/reveal|roast|board/.test(P) ? btn('Next', { do: 'next', no: S.no }, 'ghost') : ''}${btn('Restart', { do: 'again' }, 'ghost', 'data-sure="Sure?"')}${btn('End game', { do: 'end' }, 'ghost', 'data-sure="Sure?"')}</div>` : ''}${mine && !host && !(H && H.on) ? btn('Host is away. Take over', { do: 'claim' }, 'ghost') : ''}</footer>`;
}
let watching = false;
function lobbyPhone(host, mine) {
  const H = S.players.find(p => p.id === S.host);
  return `<div class="wait"><h1>${mine ? "You're in" : watching ? 'Watching' : 'Joining…'}</h1>${host ? '<p>You are the host. Set up the game, then start when everyone is here.</p>' : `<p>${H ? esc(H.name) + ' will start the game.' : 'Waiting for a host.'} Keep an eye on the TV.</p>`}
  <div class="row">${btn('Invite others', { local: 'share' }, host ? 'ghost' : 'big')}${host ? btn('Start game', { do: 'start' }, 'big') : ''}</div>
  ${host ? settings() : `<p class="sum">${esc(summary())}</p>`}<h2>${S.players.length} in the room</h2>${roster(host)}
  ${host ? `${teamMode() ? btn('Shuffle teams', { do: 'shuffle' }, 'ghost') : ''}<form id="guestform"><input id="g" maxlength="16" placeholder="Add someone without a phone" aria-label="Name"><button>Add</button></form>` : ''}
  ${mine && !host && !(H && H.on) ? btn('Become the host', { do: 'claim' }, 'ghost') : ''}${mine ? btn('Leave game', { do: 'kick', id: me }, 'mini', 'data-sure="Tap again to leave"') : ''}</div>`;
}

const local = {
  lift() { music.off = !music.off; drawTV(); },
  midnight() { panel = false; drawTV(); rehearse(); },
  panel() { panel = !panel; drawTV(); },
  full() { const d = document, r = d.documentElement; if (d.fullscreenElement) d.exitFullscreen(); else if (r.requestFullscreen) r.requestFullscreen().catch(() => {}); },
  opening() { panel = false; drawTV(); playIntro(); },
  watch() { watching = true; phone(); },
  tv() { local.full(); history.replaceState(null, '', '?tv'); startTV(); },
  async share(m, b) {
    const url = here + '?room=' + room;
    try { if (navigator.share) return await navigator.share({ title: 'Trivia Trials', text: 'Join the trivia game', url }); await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; }
    catch (e) { if (e.name !== 'AbortError') prompt('Copy this link', url); }
  }
};
// Browsers keep an old copy of the page for ten minutes; fetch the new one if there is one
(async () => {
  try {
    const v = t => +(/\?v=(\d+)/.exec(t) || [0, 0])[1], mine = v([...document.scripts].map(s => s.src).find(x => /\?v=/.test(x)) || ''), now = v(await (await fetch(here0 + 'index.html', { cache: 'no-store' })).text());
    if (now > mine && sessionStorage.getItem('tt-v') !== String(now)) { sessionStorage.setItem('tt-v', now); await fetch(location.href, { cache: 'reload' }); location.reload(); }
  } catch (e) {}
})();
if (args.has('tv')) { startTV(); if (args.has('midnight')) setTimeout(rehearse, 6000); }
else if (args.get('room')) { room = args.get('room').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6); startPhone(); }
else {
  document.body.className = 'phone'; playIntro(true);
  paint(`<div class="home">${burst}${logo}<p>Type the code on the TV</p><form id="codeform"><input id="c" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Room code" placeholder="CODE"><button class="big">Join on this phone</button></form>
  <p class="soft">On the TV, projector or a device connected to it?</p>${btn('Use this as the big screen', { local: 'tv' }, 'ghost')}<p class="credit">Answer lists built with <a href="https://www.wikidata.org">Wikidata</a> (CC0).</p></div>`);
}
