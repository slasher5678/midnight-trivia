// Screens. ?tv = the big screen, ?room=CODE = a phone, nothing = choose.
const $ = s => document.querySelector(s), app = $('#app'), over = $('#over');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const args = new URLSearchParams(location.search), here = location.origin + location.pathname;
const LV = { e: 'Easy', m: 'Medium', h: 'Hard' }, DIFF = { ...LV, mix: 'Gets harder', pick: 'Players pick' };
const NEWYEAR = new Date(2027, 0, 1).getTime();
let game, panel = false, celebrated = false;
let S = null, me = null, role = null, act = () => {}, deadline = 0, linked = true, sent = null;

/* Redraw without losing what someone is typing */
let lastHTML = '';
function paint(html) {
  if (html === lastHTML) return; lastHTML = html;
  const f = document.activeElement, fid = f && f.id, focusKey = f && f.dataset && f.dataset.do ? f.outerHTML : null;
  const keep = {}; app.querySelectorAll('input[id]').forEach(i => keep[i.id] = i.value);
  const y = scrollY; app.innerHTML = html;
  for (const k in keep) { const i = document.getElementById(k); if (i) i.value = keep[k]; }
  if (fid && document.getElementById(fid)) document.getElementById(fid).focus();
  else if (role === 'tv') { const go = (focusKey && [...app.querySelectorAll('[data-do]')].find(b => b.outerHTML === focusKey)) || app.querySelector('[data-go]'); if (go) go.focus({ preventScroll: true }); }
  scrollTo(0, y); ticks();
}
const btn = (label, m, cls = '', extra = '') => `<button class="${cls}" data-do="${esc(JSON.stringify(m))}" ${extra}>${label}</button>`;
let armed = null;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  if (b.dataset.sure && armed !== b) { armed = b; const t = b.textContent; b.textContent = b.dataset.sure; setTimeout(() => { if (armed === b) { armed = null; b.textContent = t; } }, 3000); return; }
  armed = null; const m = JSON.parse(b.dataset.do);
  if (m.local) return local[m.local](m, b);
  if (m.do === 'ans' && role === 'phone') { sent = m.no + ':' + S.phase; app.querySelectorAll('.opt').forEach(o => o.disabled = true); b.classList.add('chosen'); }
  act(m);
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, i = f.querySelector('input'), v = i.value.trim(); if (!v) return i.focus();
  if (f.id === 'codeform') location.search = '?room=' + encodeURIComponent(v.toUpperCase().replace(/[^A-Z]/g, ''));
  if (f.id === 'guestform') { act({ do: 'guest', name: v }); i.value = ''; }
  if (f.id === 'nameform') { name = v; joined = true; store.set('mt-name', name); store.set('mt-in', room); hello(); lastHTML = ''; phone(); }
});
let lock; const awake = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch (e) {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && role) { awake(); if (role === 'phone') hello(); } });

/* ---------- shared pieces ---------- */
const ent = () => S.ents[S.who];
const pname = id => (S.players.find(p => p.id === id) || {}).name || '';
const members = e => e.ids.map(pname).filter(Boolean).join(', ');
const teamMode = () => S.set.mode === 'teams';
const nextLabel = () => { const last = S.idx >= S.ents.length - 1; return S.phase === 'board' ? 'Start round ' + (S.round + 1) : S.tie ? 'Next' : last ? (S.round + 1 >= S.set.rounds ? 'See the result' : 'See the scores') : 'Next turn'; };
const seg = (k, label, opts) => `<div class="set"><span>${label}</span><div class="seg">${opts.map(([v, t]) => btn(t, { do: 'set', k, v }, S.set[k] === v ? 'on' : '', `aria-pressed="${S.set[k] === v}"`)).join('')}</div></div>`;
function settings() {
  const t = S.set.topics;
  return seg('mode', 'Who plays', [['solo', 'Everyone solo'], ['teams', 'Teams']])
    + (teamMode() ? seg('size', 'People per team', [[2, '2'], [3, '3'], [4, '4']]) : '')
    + seg('diff', 'Difficulty', Object.entries(DIFF))
    + seg('rounds', 'Rounds', [3, 5, 7, 10].map(x => [x, x])) + seg('timer', 'Seconds to answer', [20, 30, 45, 60].map(x => [x, x]))
    + seg('steal', 'Steal missed questions', [[true, 'Yes'], [false, 'No']])
    + `<div class="set"><span>Topics</span><div class="chips">${btn('Everything', { do: 'set', k: 'topics', v: [] }, t.length ? '' : 'on')}${TOPICS.map(x => btn(esc(x), { do: 'set', k: 'topics', v: t.includes(x) ? t.filter(y => y !== x) : [...t, x] }, t.includes(x) ? 'on' : '')).join('')}</div></div>`;
}
const summary = () => [teamMode() ? `Teams of ${S.set.size}` : 'Everyone solo', DIFF[S.set.diff], S.set.rounds + ' rounds', S.set.timer + ' seconds', S.set.topics.length ? S.set.topics.join(', ') : 'All topics'].join(' · ');
function roster(edit) {
  const row = p => `<li class="${p.on ? '' : 'off'}"><b>${esc(p.name)}</b>${p.id === S.host ? '<i>host</i>' : p.guest ? '<i>no phone</i>' : p.on ? '' : '<i>away</i>'}${edit ? (teamMode() ? btn('Move', { do: 'move', id: p.id }, 'mini') : '') + (p.id === me ? '' : btn('Remove', { do: 'kick', id: p.id }, 'mini', 'data-sure="Sure?"')) : ''}</li>`;
  if (!S.players.length) return '<p class="soft">Nobody has joined yet.</p>';
  if (!teamMode()) return `<ul class="people">${S.players.map(row).join('')}</ul>`;
  return `<div class="teams">${Array.from({ length: S.teams }, (_, t) => `<section><h3>${TEAMS[t]}</h3><ul class="people">${S.players.filter(p => p.team === t).map(row).join('') || '<li class="off">Empty</li>'}</ul></section>`).join('')}</div>`;
}
function rockets() { // scores as rockets: more points climb higher
  const es = S.ents.map((e, i) => ({ ...e, i })).filter(e => !e.out).sort((a, b) => b.score - a.score), top = Math.max(1, ...es.map(e => e.score));
  return `<div class="sky n${es.length > 12 ? 'many' : ''}">${es.map(e => `<div class="rk ${e.score === es[0].score && e.score ? 'lead' : ''}"><div class="fly" style="height:${8 + 72 * e.score / top}%"><strong>${e.score}</strong><svg viewBox="0 0 24 34" aria-hidden="true"><path d="M12 0c5 5 7 11 7 18v6H5v-6C5 11 7 5 12 0z" fill="currentColor"/><path d="M5 17l-5 9h5zM19 17l5 9h-5z" fill="#ff6a5c"/><circle cx="12" cy="13" r="3" fill="#1d2bd8"/></svg><i></i></div><span>${esc(e.name)}</span></div>`).join('')}</div>`;
}
function options(canTap) {
  const q = S.q, rev = S.phase === 'reveal';
  return `<div class="opts">${q.opts.map((o, i) => {
    const c = rev && i === q.ans ? 'yes' : q.wrong.includes(i) ? 'no' : S.phase === 'lock' && q.pick === i ? 'chosen' : rev ? 'dim' : '';
    return btn(`<em>${'ABCD'[i]}</em><span>${esc(o)}</span>${c === 'yes' ? '<small>Correct</small>' : c === 'no' ? '<small>Wrong</small>' : ''}`, { do: 'ans', i, no: S.no }, 'opt ' + c, canTap && !q.wrong.includes(i) ? '' : 'disabled');
  }).join('')}</div>`;
}
function verdict() {
  const q = S.q, n = esc(ent().name);
  if (q.won) return q.steal ? `${n} ${teamMode() ? 'steal' : 'steals'} it, +${q.won}` : `${n}, that's right, +${q.won}`;
  return q.pick < 0 ? "Time's up" : 'Nobody got it';
}
const clock = () => `<div class="clock" data-total="${S.phase === 'steal' ? 15 : S.set.timer}"><b></b></div>`;
function ticks() { // timers and countdown
  document.querySelectorAll('.clock').forEach(c => {
    const s = S.paused ? S.paused / 1000 : Math.max(0, (deadline - Date.now()) / 1000), n = Math.ceil(s);
    c.style.setProperty('--p', Math.min(1, s / c.dataset.total)); c.classList.toggle('hot', n <= 5);
    if (c.firstChild.textContent !== String(n)) { c.firstChild.textContent = n; if (role === 'tv' && n <= 5 && n > 0 && !S.paused) fx.play.tick(); }
  });
  const d = NEWYEAR - Date.now(), el = $('#ny'), pad = x => String(x).padStart(2, '0');
  if (el) { const s = Math.ceil(d / 1000); el.textContent = s > 0 && s < 86400 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)} to midnight` : s <= 0 ? 'Happy New Year 2027' : ''; }
  if (role === 'tv') midnight(d);
}
setInterval(ticks, 200);

/* ---------- TV ---------- */
function midnight(d) {
  if (d <= 10000 && d > 0) {
    if (over.hidden) { if (S.phase !== 'lobby' && S.phase !== 'final') game.pause(true); over.hidden = false; }
    const n = Math.ceil(d / 1000); if (over.dataset.n !== String(n)) { over.dataset.n = n; over.innerHTML = `<div class="ten">${n}</div>`; fx.play.tick(); }
  } else if (d <= 0 && d > -20000 && !celebrated) {
    celebrated = true; over.hidden = false; over.innerHTML = '<div class="hny">Happy<br>New Year<br>2027</div>'; fx.show(24); fx.play.win();
    setTimeout(() => { over.hidden = true; }, 25000);
  }
}
const qr = text => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ scalable: true, margin: 2 }); };
const bar = () => `<header><strong>Trivia Trials</strong><span id="ny"></span><span class="join">Join: <b>${S.code}</b></span>
  ${S.phase !== 'final' ? btn(S.paused ? 'Resume' : 'Pause', { do: 'pause' }, 'mini') + btn('End game', { do: 'end' }, 'mini', 'data-sure="Press again to end"') : ''}${btn('Full screen', { local: 'full' }, 'mini')}</header>`;
const burst = '<svg class="burst" viewBox="-100 -100 200 200" aria-hidden="true">' + Array.from({ length: 24 }, (_, i) => `<g transform="rotate(${i * 15})"><path d="M0 -${i % 2 ? 30 : 38}V-${i % 2 ? 70 : 92}" stroke="${['#ff6a5c', '#fff', '#ffc2d8'][i % 3]}" stroke-width="${i % 2 ? 3 : 5}" stroke-linecap="round"/><circle cy="-${i % 2 ? 80 : 98}" r="2" fill="#fff"/></g>`).join('') + '</svg>';
const tvScreens = {
  lobby() {
    const url = here + '?room=' + S.code;
    return `<div class="lobby">${burst}<section class="scan"><h1>Trivia Trials</h1><div class="qr">${qr(url)}</div>
      <p>Scan to join, or open<br><b>${esc(url.replace(/^https?:\/\//, '').replace(/\?.*/, ''))}</b><br>and type <span class="code">${S.code}</span></p><span id="ny"></span></section>
      <section class="who"><h2>${S.players.length ? S.players.length + (S.players.length === 1 ? ' player' : ' players') + ' in' : 'Waiting for players'}</h2>${roster(false)}
      <p class="sum">${esc(summary())}</p><div class="row">${btn('Start game', { do: 'start' }, 'big', S.players.length ? 'data-go' : 'disabled')}${btn('Game settings', { local: 'panel' }, 'ghost')}${btn('Full screen', { local: 'full' }, 'ghost')}</div>
      <p class="soft">${S.host ? esc(pname(S.host)) + ' is the host and can run everything from their phone.' : 'The first person to join on a phone becomes the host.'}</p></section></div>
      ${panel ? `<div class="panel"><div><h2>Game settings</h2>${settings()}<h2>Players</h2>${roster(true)}<form id="guestform"><input id="g" maxlength="16" placeholder="Add someone without a phone" aria-label="Name"><button>Add</button></form><div class="row">${btn('Done', { local: 'panel' }, 'big')}${teamMode() ? btn('Shuffle teams', { do: 'shuffle' }, 'ghost') : ''}${btn('Play opening', { local: 'opening' }, 'ghost')}${btn('New room', { local: 'newroom' }, 'ghost', 'data-sure="Clears everyone. Sure?"')}</div></div></div>` : ''}`;
  },
  intro() {
    return bar() + `<div class="call">${burst}<p>${S.tie ? 'Tie-breaker' : `Round ${S.round + 1} of ${S.set.rounds}`}</p><h1>${esc(ent().name)}</h1><p>${teamMode() ? esc(members(ent())) : "you're up"}</p>
    ${S.phase === 'pick' ? `<div class="picks">${Object.keys(LV).map(d => btn(`${LV[d]}<small>${PTS[d]} points</small>`, { do: 'pick', d }, 'big')).join('')}</div>` : ''}</div>`;
  },
  q() {
    const q = S.q, rev = S.phase === 'reveal', st = S.phase === 'steal';
    return bar() + `<div class="quiz ${q.q.length > 95 ? 'long' : ''}"><div class="top"><div><h2>${rev ? verdict() : st ? `${esc(ent().name)} can steal` : esc(ent().name)}</h2><p>${esc(q.t)} · ${LV[q.d]} · ${S.tie ? 50 : st || q.steal ? PTS[q.d] / 2 : PTS[q.d]} points</p></div>${S.phase === 'q' || st ? clock() : ''}</div>
      <h1>${esc(q.q)}</h1>${options(S.phase === 'q' || st)}
      ${rev ? `<div class="after"><p>${esc(q.exp)}</p>${btn(nextLabel(), { do: 'next', no: S.no }, 'big', 'data-go')}</div>` : ''}</div>`;
  },
  board() { return bar() + `<div class="score"><h1>After round ${S.round}</h1>${rockets()}<div class="row">${btn(nextLabel(), { do: 'next', no: S.no }, 'big', 'data-go')}</div></div>`; },
  final() {
    const es = S.ents.filter(e => !e.out), top = Math.max(...es.map(e => e.score)), w = es.filter(e => e.score === top);
    return bar() + `<div class="score fin"><h1>${w.map(e => esc(e.name)).join(' and ')} ${w.length > 1 || teamMode() ? 'win' : 'wins'}</h1>${teamMode() && w.length === 1 ? `<p>${esc(members(w[0]))}</p>` : ''}${rockets()}<div class="row">${btn('Play again', { do: 'again' }, 'big', 'data-go')}</div></div>`;
  }
};
tvScreens.pick = tvScreens.intro; tvScreens.steal = tvScreens.lock = tvScreens.reveal = tvScreens.q;
const drawTV = () => { deadline = Date.now() + S.left; document.body.dataset.phase = S.phase; paint((linked ? '' : '<div class="net">Phones are disconnected. Check the internet. You can keep playing on this screen.</div>') + tvScreens[S.phase]() + (S.paused && S.phase !== 'final' ? `<div class="paused"><h1>Paused</h1>${btn('Resume', { do: 'pause' }, 'big', 'data-go')}</div>` : '')); };
async function startTV() {
  role = 'tv'; document.body.className = 'tv';
  let bank; try { bank = await (await fetch('questions.json')).json(); } catch (e) { app.innerHTML = '<div class="home"><h1>Could not load the questions</h1><p>Check the internet and reload this page.</p></div>'; return; }
  let net, link = () => { net && net.close(); net = openRoom(game.S.code, 'tv', m => { if (typeof m.from === 'string' && m.from !== 'tv') game.handle(m, m.from); }, ok => { if (ok !== linked || ok) { linked = ok; if (ok) net && net.send(game.view()); drawTV(); } }); };
  const upd = () => { S = game.view(); drawTV(); net && net.send(S); };
  game = new Game(bank, upd, ev => {
    if (fx.play[ev]) fx.play[ev]();
    if (ev === 'right') { fx.burst(.2, .3); fx.burst(.8, .25); } if (ev === 'win') fx.show(9); if (ev === 'join') fx.burst(.75, .3);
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
  me = store.get('mt-id') || uid(); store.set('mt-id', me); joined = store.get('mt-in') === room && !!name;
  act = m => net.send({ ...m, from: me });
  net = openRoom(room, 'phone', m => {
    if (m.code !== room || !Array.isArray(m.players)) return;
    const old = S; S = m; heard = Date.now(); deadline = Date.now() + m.left;
    const inn = S.players.some(p => p.id === me);
    if (inn) wasIn = true; else if (wasIn) { wasIn = joined = false; store.set('mt-in', null); }
    if (!inn && joined) hello();
    if (inn && old && old.no + old.phase !== S.no + S.phase) { sent = null; if (/^(intro|pick|steal)$/.test(S.phase) && ent().ids.includes(me) && navigator.vibrate) navigator.vibrate([90, 60, 90]); }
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
  if (!mine && !joined && !watching) { paint(net_ + `<div class="home">${burst}<h1>Trivia Trials</h1><p>Room ${esc(room)}</p><form id="nameform"><input id="n" maxlength="16" autocomplete="given-name" placeholder="Your name" aria-label="Your name" value="${esc(name)}"><button class="big">Join game</button></form>${btn('Just watch', { local: 'watch' }, 'ghost')}</div>`); return; }
  let h = '';
  if (P === 'lobby') h = lobbyPhone(host, mine);
  else {
    const e = P === 'board' || P === 'final' ? null : ent(), my = S.ents.find(x => x.ids.includes(me)), turn = e && e.ids.includes(me);
    const hp = e && !e.ids.some(id => { const p = S.players.find(p => p.id === id); return p && !p.guest && p.on; }), may = turn || (host && hp);
    h = `<header><strong>${my ? esc(my.name) : 'Watching'}</strong>${my ? `<span>${my.score} points</span>` : ''}</header>`;
    if (P === 'intro' || P === 'pick') h += `<div class="call"><p>${S.tie ? 'Tie-breaker' : `Round ${S.round + 1} of ${S.set.rounds}`}</p><h1>${turn ? (teamMode() ? "Your team's turn" : 'Your turn') : esc(e.name) + "'s turn"}</h1>${P === 'pick' ? (may ? `<p>${turn ? 'Pick your difficulty' : 'Pick for them'}</p><div class="picks">${Object.keys(LV).map(d => btn(`${LV[d]}<small>${PTS[d]} points</small>`, { do: 'pick', d }, 'big')).join('')}</div>` : '<p>Choosing a difficulty…</p>') : '<p>Get ready</p>'}</div>`;
    else if (S.q) {
      const live = P === 'q' || P === 'steal';
      h += `<div class="quiz"><div class="top ${turn && live ? 'mine' : ''}"><div><h2>${P === 'reveal' ? verdict() : turn ? (P === 'steal' ? 'Your chance to steal' : teamMode() ? 'Your team answers' : 'Your question') : esc(e.name) + (P === 'steal' ? ' can steal' : ' to answer')}</h2><p>${may && !turn && live ? 'Tap the answer for them' : teamMode() && turn && live ? 'First tap locks it in, so agree first' : `${esc(S.q.t)} · ${LV[S.q.d]}`}</p></div>${live ? clock() : ''}</div>
      <h1>${esc(S.q.q)}</h1>${options(live && may && sent !== S.no + ':' + P)}${P === 'reveal' && S.q.exp ? `<p class="exp">${esc(S.q.exp)}</p>` : ''}</div>`;
    } else h += `<div class="score"><h1>${P === 'final' ? (() => { const es = S.ents.filter(e => !e.out), t = Math.max(...es.map(e => e.score)), w = es.filter(e => e.score === t); return w.map(e => esc(e.name)).join(' and ') + (w.length > 1 || teamMode() ? ' win' : ' wins'); })() : 'After round ' + S.round}</h1><ol class="table">${S.ents.filter(e => !e.out).slice().sort((a, b) => b.score - a.score).map(x => `<li class="${x === my ? 'me' : ''}"><b>${esc(x.name)}</b><span>${x.right} right</span><strong>${x.score}</strong></li>`).join('')}</ol></div>`;
    // first up next can also move things on
    let up = null; for (let i = P === 'board' ? 0 : 1; i <= S.ents.length && !up; i++) { const x = S.ents[(S.idx + i) % S.ents.length]; if (!x.out) up = x; }
    const canNext = (P === 'reveal' || P === 'board') && (host || (up && up.ids.includes(me))), H = S.players.find(p => p.id === S.host);
    h += `<footer>${S.paused ? '<p>Paused</p>' : ''}${canNext ? btn(nextLabel(), { do: 'next', no: S.no }, 'big') : ''}${host && P === 'final' ? btn('Play again', { do: 'again' }, 'big') : ''}${host && P !== 'final' ? `<div class="row">${btn(S.paused ? 'Resume' : 'Pause', { do: 'pause' }, 'ghost')}${P === 'q' ? btn('Swap question', { do: 'skip' }, 'ghost') : ''}${btn('End game', { do: 'end' }, 'ghost', 'data-sure="Sure?"')}</div>` : ''}${mine && !host && !(H && H.on) ? btn('Host is away. Take over', { do: 'claim' }, 'ghost') : ''}</footer>`;
  }
  paint(net_ + h);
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
if (args.has('tv')) startTV();
else if (args.get('room')) { room = args.get('room').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6); startPhone(); }
else {
  document.body.className = 'phone'; playIntro(true);
  paint(`<div class="home">${burst}<h1>Trivia Trials</h1><p>Type the code on the TV</p><form id="codeform"><input id="c" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Room code" placeholder="CODE"><button class="big">Join on this phone</button></form>
  <p class="soft">On the TV, projector or a device connected to it?</p>${btn('Use this as the big screen', { local: 'tv' }, 'ghost')}<p class="credit">Questions from <a href="https://the-trivia-api.com">The Trivia API</a> (CC BY-NC 4.0) and <a href="https://opentdb.com">Open Trivia DB</a> (CC BY-SA 4.0), filtered.</p></div>`);
}
