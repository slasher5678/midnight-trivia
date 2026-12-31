// The rules. Runs only on the TV screen; phones send requests and this decides.
const TOPICS = ['General knowledge', 'Movies & TV', 'Music', 'Sport', 'Science & nature', 'History', 'Geography', 'Food & drink', 'Arts & books', 'Bollywood & India', 'New Year'];
const TEAMS = ['Sparklers', 'Rockets', 'Confetti', 'Bubbly', 'Streamers', 'Party Poppers', 'Glitter', 'Midnighters', 'Balloons', 'Disco Balls', 'Toasts', 'Fireflies'];
const PTS = { e: 100, m: 200, h: 300 }, MAX = 24;
const OK = { mode: ['solo', 'teams'], size: [2, 3, 4], diff: ['e', 'm', 'h', 'mix', 'pick'], rounds: [3, 5, 7, 10], timer: [20, 30, 45, 60], steal: [true, false] };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clean = s => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

class Game {
  constructor(bank, onChange, onEvent) {
    this.bank = bank; this.change = onChange; this.event = onEvent; this.last = {};
    this.used = new Set(store.get('mt-used') || []);
    const s = store.get('mt-game');
    if (s && Date.now() - s.at < 12 * 36e5) {
      this.S = s.S; this.key = s.key; this.end = s.left > 0 ? Date.now() + Math.max(s.left, 3000) : 0;
    } else this.fresh();
    this.S.players.forEach(p => this.last[p.id] = Date.now());
    setInterval(() => this.tick(), 200);
  }
  fresh() {
    const L = 'BCDFGHJKMNPQRTVWXY';
    this.key = null; this.end = 0;
    this.S = {
      code: Array.from(crypto.getRandomValues(new Uint8Array(4)), b => L[b % L.length]).join(''), seq: 0, phase: 'lobby', players: [], host: null, teams: 2,
      set: { mode: 'solo', size: 2, diff: 'mix', rounds: 5, timer: 30, steal: true, topics: [] },
      ents: [], round: 0, idx: 0, who: 0, no: 0, q: null, paused: false, tie: null
    };
  }
  left() { return this.S.paused ? this.S.paused : this.end ? Math.max(0, this.end - Date.now()) : 0; }
  save() { store.set('mt-game', { at: Date.now(), S: this.S, key: this.key, left: this.left() }); }
  emit() { this.S.seq = Math.max(this.S.seq + 1, Date.now()); this.save(); this.change(); }
  // What everyone sees. The right answer is only included once revealed.
  view() { return { ...this.S, left: this.left() }; }

  tick() {
    const S = this.S, now = Date.now(); let ch = false;
    for (const p of S.players) if (!p.guest) { const on = now - (this.last[p.id] || 0) < 26000; if (on !== p.on) { p.on = on; ch = true; } }
    if (ch) this.emit();
    if (S.paused || !this.end || now < this.end) return;
    this.end = 0;
    if (S.phase === 'intro') this.ask(this.level());
    else if (S.phase === 'lock') this.judge();
    else if (S.phase === 'q' || S.phase === 'steal') { S.q.pick = -1; this.judge(); }
  }

  /* requests: from = player id, or 'tv' for this screen */
  handle(m, from) {
    const S = this.S, boss = from === 'tv' || from === S.host, live = S.phase !== 'lobby';
    if (from !== 'tv') this.last[from] = Date.now();
    const me = S.players.find(p => p.id === from);
    switch (m.do) {
      case 'hello': {
        if (me) { const n = clean(m.name); if (m.rename && n && n !== me.name) { me.name = this.unique(n, me.id); this.rename(me); this.emit(); } return; }
        if (typeof from !== 'string' || from.length > 24) return;
        return this.join(from, m.name, false);
      }
      case 'guest': if (boss) this.join('g' + uid(), m.name, true); return;
      case 'claim': { const h = S.players.find(p => p.id === S.host); if (me && !(h && h.on)) { S.host = me.id; this.emit(); } return; }
      case 'kick': if (boss || m.id === from) this.kick(m.id); return;
      case 'set': {
        if (!boss || live) return;
        if (m.k === 'topics') { if (Array.isArray(m.v)) S.set.topics = TOPICS.filter(t => m.v.includes(t)); }
        else if (OK[m.k] && OK[m.k].includes(m.v)) { S.set[m.k] = m.v; if (m.k === 'mode' || m.k === 'size') this.deal(); }
        return this.emit();
      }
      case 'shuffle': if (boss && !live) { this.deal(); this.emit(); } return;
      case 'move': { const p = S.players.find(p => p.id === m.id); if (boss && !live && p) { p.team = (p.team + 1) % S.teams; this.emit(); } return; }
      case 'start': if (boss && !live) this.start(); return;
      case 'pick': if (S.phase === 'pick' && PTS[m.d] && this.may(from)) this.ask(m.d); return;
      case 'ans': {
        if ((S.phase !== 'q' && S.phase !== 'steal') || S.paused || m.no !== S.no || !this.may(from)) return;
        if (!(m.i >= 0 && m.i < 4) || S.q.wrong.includes(m.i)) return;
        S.q.pick = m.i; S.q.steal = S.phase === 'steal'; S.phase = 'lock'; this.end = Date.now() + 1300; this.event('lock'); return this.emit();
      }
      case 'next': if ((S.phase === 'reveal' || S.phase === 'board') && m.no === S.no && (boss || (me && this.upNext().includes(from)))) this.next(); return;
      case 'skip': if (boss && S.phase === 'q') { S.paused = false; this.ask(S.q.d); } return;
      case 'pause': if (boss && live && S.phase !== 'final') this.pause(!S.paused); return;
      case 'end': if (boss && live) this.finish(); return;
      case 'again': if (boss && live) { S.phase = 'lobby'; S.q = null; S.ents = []; S.tie = null; S.paused = false; this.end = 0; if (S.set.mode === 'teams') this.fit(); this.emit(); } return;
    }
  }
  pause(on) {
    const S = this.S; if (!!S.paused === on) return;
    if (on) S.paused = this.end ? Math.max(1, this.end - Date.now()) : 1;
    else { if (this.end) this.end = Date.now() + S.paused; S.paused = false; }
    this.emit();
  }
  unique(n, id) { let k = n, i = 2; while (this.S.players.some(p => p.id !== id && p.name.toLowerCase() === k.toLowerCase())) k = n.slice(0, 13) + ' ' + i++; return k; }
  rename(p) { if (this.S.set.mode === 'solo') { const e = this.S.ents.find(e => e.ids.includes(p.id)); if (e) e.name = p.name; } }
  join(id, name, guest) {
    const S = this.S, n = clean(name); if (!n || S.players.length >= MAX) return;
    const p = { id, name: this.unique(n, id), team: 0, guest, on: true };
    this.last[id] = Date.now(); S.players.push(p);
    if (!S.host && !guest) S.host = id;
    if (S.phase === 'lobby') { if (S.set.mode === 'teams') this.fit(p); }
    else if (S.phase !== 'final') {
      if (S.set.mode === 'solo') S.ents.push({ name: p.name, score: 0, right: 0, ids: [id] });
      else { const e = S.ents.filter(e => !e.out).sort((a, b) => a.ids.length - b.ids.length)[0]; if (e) { e.ids.push(id); p.team = S.ents.indexOf(e); } }
    }
    this.event('join'); this.emit();
  }
  kick(id) {
    const S = this.S; if (!S.players.some(p => p.id === id)) return;
    S.players = S.players.filter(p => p.id !== id);
    if (S.host === id) S.host = (S.players.find(p => p.on && !p.guest) || S.players.find(p => !p.guest) || {}).id || null;
    if (S.phase === 'lobby') { if (S.set.mode === 'teams') this.fit(); return this.emit(); }
    if (S.phase === 'final') return this.emit();
    S.ents.forEach(e => { e.ids = e.ids.filter(x => x !== id); if (!e.ids.length) e.out = true; });
    if (!S.ents.some(e => !e.out)) return this.finish();
    if (S.ents[S.who].out && ['intro', 'pick', 'q', 'steal'].includes(S.phase)) { S.paused = false; return this.next(); }
    this.emit();
  }
  /* teams */
  want() { return Math.min(TEAMS.length, Math.max(2, Math.ceil(this.S.players.length / this.S.set.size))); }
  deal() { const S = this.S; S.teams = this.want(); shuffle(S.players).forEach((p, i) => { p.team = i % S.teams; }); }
  fit(p) { // keep existing teams when someone joins or leaves
    const S = this.S, w = this.want();
    if (w < S.teams) return this.deal();
    S.teams = w;
    const count = t => S.players.filter(x => x !== p && x.team === t).length;
    if (p) p.team = Array.from({ length: w }, (_, t) => t).sort((a, b) => count(a) - count(b))[0];
  }
  start() {
    const S = this.S; if (!S.players.length) return;
    S.ents = S.set.mode === 'solo' ? S.players.map(p => ({ name: p.name, score: 0, right: 0, ids: [p.id] }))
      : Array.from({ length: S.teams }, (_, t) => ({ name: TEAMS[t], score: 0, right: 0, ids: S.players.filter(p => p.team === t).map(p => p.id) })).filter(e => e.ids.length);
    if (S.set.mode === 'teams') S.ents.forEach((e, i) => S.players.forEach(p => { if (e.ids.includes(p.id)) p.team = i; }));
    S.round = 0; S.idx = 0; S.no = 0; S.tie = null; S.paused = false; this.turn();
  }
  may(from) { // the active side answers; the host or TV can tap for someone without a working phone
    const S = this.S, e = S.ents[S.who]; if (from === 'tv' || e.ids.includes(from)) return true;
    return from === S.host && !e.ids.some(id => { const p = S.players.find(p => p.id === id); return p && !p.guest && p.on; });
  }
  upNext() { const S = this.S; for (let i = S.phase === 'board' ? 0 : 1; i <= S.ents.length; i++) { const e = S.ents[(S.idx + i) % S.ents.length]; if (!e.out) return e.ids; } return []; }
  level() { const S = this.S, d = S.set.diff; if (S.tie) return 'm'; if (d !== 'mix') return d; return 'emh'[Math.min(2, S.round * 3 / S.set.rounds | 0)]; }
  turn() {
    const S = this.S; S.who = S.tie ? S.tie.list[S.idx] : S.idx; S.q = null; S.no++;
    if (S.set.diff === 'pick' && !S.tie) { S.phase = 'pick'; this.end = 0; } else { S.phase = 'intro'; this.end = Date.now() + 3500; }
    this.event('turn'); this.emit();
  }
  draw(d) {
    const topics = this.S.set.topics.length ? this.S.set.topics : TOPICS;
    const pool = t => this.bank.filter(q => q[2] === d && t.includes(q[1]) && !this.used.has(q[0]));
    let c = []; for (const t of shuffle(topics)) if ((c = pool([t])).length) break;
    if (!c.length) c = pool(TOPICS);
    if (!c.length) { this.used.clear(); c = pool(topics); }
    const q = c[Math.random() * c.length | 0]; this.used.add(q[0]); store.set('mt-used', [...this.used]); return q;
  }
  ask(d) {
    const S = this.S, [, t, , q, c, w, e] = this.draw(d), opts = shuffle([c, ...w]);
    this.key = { ans: opts.indexOf(c), exp: e };
    if (S.phase === 'q') S.no++;
    S.q = { t, d, q, opts, wrong: [], pick: null, steal: false }; S.phase = 'q'; this.end = Date.now() + S.set.timer * 1000; this.emit();
  }
  judge() {
    const S = this.S, q = S.q, e = S.ents[S.who], good = q.pick === this.key.ans, wasSteal = q.steal || S.phase === 'steal';
    this.end = 0;
    if (good) { q.won = S.tie ? 50 : PTS[q.d] / (wasSteal ? 2 : 1); e.score += q.won; e.right++; }
    else {
      if (q.pick >= 0) q.wrong.push(q.pick);
      const n = S.ents.length;
      if (S.set.steal && !wasSteal && !S.tie) for (let i = 1; i < n; i++) {
        const j = (S.who + i) % n; if (S.ents[j].out) continue;
        q.missed = S.who; S.who = j; q.pick = null; S.phase = 'steal'; this.end = Date.now() + 15000; this.event('wrong'); return this.emit();
      }
      q.won = 0;
    }
    q.ans = this.key.ans; q.exp = this.key.exp; q.steal = wasSteal; S.phase = 'reveal'; this.event(good ? 'right' : 'wrong'); this.emit();
  }
  next() {
    const S = this.S;
    if (S.phase === 'board') return S.idx = 0, this.seek();
    S.idx++; this.seek();
  }
  seek() {
    const S = this.S, n = S.tie ? S.tie.list.length : S.ents.length;
    while (S.idx < n && S.ents[S.tie ? S.tie.list[S.idx] : S.idx].out) S.idx++;
    if (S.idx < n) return this.turn();
    S.round++; S.idx = 0;
    if (!S.tie && S.round < S.set.rounds) { S.phase = 'board'; S.q = null; S.no++; this.end = 0; return this.emit(); }
    const act = S.ents.filter(e => !e.out), top = Math.max(...act.map(e => e.score)), list = S.ents.map((e, i) => i).filter(i => !S.ents[i].out && S.ents[i].score === top), lap = S.tie ? S.tie.lap + 1 : 1;
    if (list.length > 1 && lap <= 5) { S.tie = { list, lap }; return this.turn(); }
    this.finish();
  }
  finish() { const S = this.S; S.phase = 'final'; S.paused = false; S.q = null; this.end = 0; this.event('win'); this.emit(); }
}
