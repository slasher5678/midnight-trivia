// The rules. Runs only on the TV screen; phones send requests and this decides.
const TOPICS = ['General knowledge', 'Movies & TV', 'Music', 'Sport', 'Science & nature', 'History', 'Geography', 'Food & drink', 'Arts & books', 'Bollywood & India', 'New Year'];
const TEAMS = ['Sparklers', 'Rockets', 'Confetti', 'Bubbly', 'Streamers', 'Party Poppers', 'Glitter', 'Midnighters', 'Balloons', 'Disco Balls', 'Toasts', 'Fireflies'];
const TIERS = ['Obvious', 'Solid', 'Rare', 'Genius', 'Voted in'], VOTED = 60, tierOf = p => p > 80 ? 3 : p > 50 ? 2 : p > 20 ? 1 : 0, MAX = 24, GRACE = 900;
const OK = { mode: ['solo', 'teams'], size: [2, 3, 4], diff: ['e', 'm', 'h', 'mix'], rounds: [5, 10, 15, 20], timer: ['quick', 'normal', 'relaxed'] };
// Seconds to answer: harder prompts get longer
const SECS = { quick: { e: 15, m: 20, h: 30 }, normal: { e: 20, m: 30, h: 40 }, relaxed: { e: 30, m: 45, h: 60 } };
const DARES = ['Speak in a movie villain voice until midnight', 'Do your best catwalk across the room', 'Sing the chorus of any song chosen by the winner', 'Dance for 20 seconds with no music', 'Give a dramatic award speech for coming last', 'Do an impression of someone in this room until they guess who', 'Refill everybody\'s drinks', 'Call a friend and sing them Happy New Year', 'Talk like a news reader for the next 10 minutes', 'Hold a plank while the room counts to 20', 'Let the winner pick your next selfie pose, then take it', 'Do the chicken dance, with full commitment', 'Compliment every person in the room, one by one', 'Act out a movie scene until someone names the movie', 'Balance a spoon on your nose for 5 seconds', 'Moonwalk from one end of the room to the other', 'Tell your most embarrassing story, or eat a slice of lemon', 'Be the winner\'s personal waiter for one round of snacks', 'Do ten squats while saying the alphabet', 'Let the room give you a new name until midnight', 'Say a tongue twister three times fast', 'Serenade the nearest snack', 'Do your best animal impression until someone guesses it', 'Wear something silly on your head until midnight', 'Give a weather forecast for this party', 'Rap about the person on your left for 15 seconds', 'Do a slow motion victory lap for the winner', 'Read your last sent text in a romantic voice', 'Show the room your best Bollywood hook step', 'Freeze like a statue until someone makes you laugh', 'Make a New Year\'s resolution the winner chooses', 'Do an air guitar solo on your knees', 'Speak only in questions for the next 5 minutes', 'Lead the room in a 10 second cheer for the winner'];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clean = s => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
/* Real names only: letters, sounds like a word, and not one of the usual jokes. Returns what's wrong, or ''. */
const FAKE = /^(test\w*|abc\w*|xyz\w*|asdf\w*|qwe\w*|zxc\w*|name|naam|myname|noname|nobody|someone|anyone|anonymous|anon|unknown|guest|user|player|host|admin|winner|loser|champion|legend|boss|king|queen|god|bhagwan|devil|baby|babe|daddy|mummy|mommy|papa|bhai|bro|dude|sir|hacker|noob|pro|sigma|alpha|chad|batman|superman|spiderman|ironman|thor|hulk|joker|harrypotter|shaktimaan|modi|trump|elon|elonmusk|srk|shahrukhkhan|salmankhan|messi|ronaldo|virat kohli|viratkohli|santa|santaclaus|hello|hi|hey|lol|lmao|yes|no|ok|okay|party|drunk|daru|whatever|idk|pizza|cat|dog|billi|kutta|gadha|ullu|sexy|hot|hottie|poo|poop|potty|butt|penis|dick|fuck\w*|shit\w*|bitch\w*|ass|asshole|chutiya|bhosdi\w*|madarchod|behenchod|bhenchod|bkl|mkc|gandu|lund|lode|lauda|randi|harami|kamina|kamine)$/i;
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
function badName(raw) {
  const n = String(raw == null ? '' : raw).normalize('NFC').trim(), low = n.toLowerCase(), flat = low.replace(/[\s.'’-]/g, '');
  if (!/^[\p{L}\p{M}\s.'’-]+$/u.test(n)) return 'Letters only, please. No numbers, emojis or symbols.';
  if ([...flat].length < 2) return 'Type your full first name.';
  const joke = FAKE.test(flat) || /\s(ka|ki|ke|da|di|of|the)\s/.test(low) || /(^|\s)(baap|abba|jija|damaad|sasur|biwi|pati|the|your|tera|teri|mera|meri)(\s|$)/.test(low) || low.split(/\s+/).some(w => /^(fuck\w*|shit\w*|bitch\w*|chutiya|madarchod|behenchod|bhenchod|bhosdi\w*|gandu|lund|lauda|randi)$/.test(w));
  const latin = /^[a-z\u00c0-\u024f]+$/.test(flat), plain = flat.normalize('NFD').replace(/[^a-z]/g, '');
  const mash = /(.)\1\1/u.test(flat) || (latin && ((plain.length > 3 && !/[aeiouy]/.test(plain)) || /[^aeiouy]{6}/.test(plain) || /^(..+?)\1\1/.test(plain) || KEYS.some(k => { for (let i = 0; i + 4 <= k.length; i++) { const s = k.slice(i, i + 4); if (plain.includes(s) || plain.includes([...s].reverse().join(''))) return true; } })));
  return joke || mash ? 'Use your real first name, so everyone knows who is playing.' : '';
}
const words = (s, n = 40) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
/* Judging a typed answer: exact, then close spelling, then a surname or the start of a title */
const norm = s => s.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(the|a|an) (?=.)/, '');
const tight = s => s.replace(/ /g, '').replace(/s$/, '');
const one = s => s.replace(/(.)\1+/g, '$1');
function near(a, b, max) { // edit distance, swapped neighbours count once
  if (Math.abs(a.length - b.length) > max) return 9;
  let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const r = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], p2[j - 2] + 1);
      low = Math.min(low, r[j]);
    }
    if (low > max) return 9; p2 = p; p = r;
  }
  return p[b.length];
}
function index(q) {
  if (q.ix) return q.ix;
  const all = [], map = new Map();
  // Row 0 of the list is worth 10 points, row 9 is worth 100
  q.a.forEach((r, lv) => r.forEach(x => { const f = x.split('='), hit = { a: f[0][0].toUpperCase() + f[0].slice(1), p: lv * 10 + 10, t: tierOf(lv * 10 + 10) }; f.forEach(y => { const n = norm(y), k = tight(n); if (k && !map.has(k)) { map.set(k, hit); all.push([n, k, hit]); } }); }));
  Object.defineProperty(q, 'ix', { value: { all, map } }); return q.ix;
}
function judge(q, text) {
  const n = norm(text), k = tight(n), { all, map } = index(q); if (!k) return null;
  if (map.has(k)) return map.get(k);
  // Aankhen or Ankhen, Yaaro or Yaro: doubled letters don't matter
  if (k.length > 4) { const s = one(k), h = all.find(x => x[1].length > 4 && one(x[1]) === s); if (h) return h[2]; }
  if (q.m === 'p' && n.length > 2) { const h = all.find(x => x[0].endsWith(' ' + n)) || (n.length > 3 && all.find(x => x[0].startsWith(n + ' '))); if (h) return h[2]; }
  if (q.m === 'x' && n.length > 4) { const h = all.find(x => x[0].startsWith(n + ' ') && (x[2].p < 60 || n.length > x[0].length * .6)); if (h) return h[2]; }
  if (q.m === 'h') { let best; for (const x of all) if (x[0].length > 3 && (' ' + n + ' ').includes(' ' + x[0] + ' ') && (!best || x[0].length > best[0].length)) best = x; if (best) return best[2]; }
  // Spelling slips go to the better known name, and a rare name needs to be spelled closer than a famous one
  const max = k.length > 8 ? 2 : k.length > 4 ? 1 : 0; let best, d = 99;
  if (max) for (const x of all) { const rare = x[2].p > 60, m = !rare ? max : k.length > 11 ? 2 : k.length > 6 ? 1 : 0; if (!m) continue; const e = near(k, x[1], m); if (e <= m && e + x[2].p / 70 < d) { d = e + x[2].p / 70; best = x[2]; } }
  if (!best && k.length > 5 && all.length < 450) { const c = all.find(x => x[1][0] === k[0] && near(k, x[1], 2) < 3); if (c) best = c[2]; }
  if (!best && q.m === 'p' && n.length > 5) best = (all.find(x => near(n, x[0].split(' ').pop(), 1) < 2) || [])[2];
  return best || null;
}
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

class Game {
  constructor(bank, onChange, onEvent) {
    this.bank = bank; this.change = onChange; this.event = onEvent; this.last = {};
    this.used = new Set(store.get('tt-used') || []);
    const s = store.get('tt-game3');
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
      set: { mode: 'solo', size: 2, diff: 'mix', rounds: 10, timer: 'normal', topics: [] },
      ents: [], round: 0, no: 0, total: 1, q: null, sub: [], res: null, vote: null, dare: null, paused: false, tie: null
    };
  }
  left() { return this.S.paused ? this.S.paused : this.end ? Math.max(0, this.end - Date.now()) : 0; }
  save() { store.set('tt-game3', { at: Date.now(), S: this.S, key: this.key, left: this.left() }); }
  emit() { this.S.seq = Math.max(this.S.seq + 1, Date.now()); this.save(); this.change(); }
  // What everyone sees. Answers are only included once revealed.
  view() { return { ...this.S, left: this.left() }; }

  tick() {
    const S = this.S, now = Date.now(); let ch = false;
    for (const p of S.players) if (!p.guest) { const on = now - (this.last[p.id] || 0) < 26000; if (on !== p.on) { p.on = on; ch = true; } }
    if (ch) this.emit();
    if (S.paused || !this.end || now < this.end + (S.phase === 'q' ? GRACE : 0)) return;
    this.end = 0;
    ({ intro: () => this.ask(), q: () => this.close(), vote: () => this.tally(), reveal: () => this.next(), roast: () => this.advance(), board: () => this.turn(), final: () => this.dare() }[S.phase] || (() => {}))();
  }
  wait(ms) { this.S.total = ms; this.end = Date.now() + ms; }

  /* requests: from = player id, or 'tv' for this screen */
  handle(m, from) {
    const S = this.S, boss = from === 'tv' || from === S.host, live = S.phase !== 'lobby';
    if (from !== 'tv') this.last[from] = Date.now();
    const me = S.players.find(p => p.id === from);
    switch (m.do) {
      case 'hello': {
        if (me) { const n = clean(m.name); if (m.rename && n && !badName(n) && n !== me.name) { me.name = this.unique(n, me.id); this.rename(me); this.emit(); } return; }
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
      case 'ans': case 'plead': {
        const x = S.sub[m.e], text = words(m.text);
        if (S.phase !== 'q' || S.paused || m.no !== S.no || !x || x.in || !text || !this.may(from, m.e)) return;
        if (m.do === 'plead') { x.in = true; x.ask = true; this.key.in[m.e] = { plea: text }; this.event('lock'); }
        else {
          const hit = judge(this.prompt(), text);
          if (hit) { x.in = true; this.key.in[m.e] = hit; this.event(hit.p >= 90 ? 'rare' : 'wow'); }
          else { x.miss++; x.last = text; this.event('boo'); }
        }
        this.emit(); if (this.waiting().length === 0) this.end = Math.min(this.end, Date.now() - GRACE + 700); return;
      }
      case 'vote': {
        if (S.phase !== 'vote' || m.no !== S.no || S.paused) return;
        if (from === 'tv') { S.vote[m.v ? 'yes' : 'no'] = 99; return this.tally(); }
        if (S.vote.done.includes(from) || !this.voters().includes(from)) return;
        S.vote.done.push(from); S.vote[m.v ? 'yes' : 'no']++; this.emit();
        if (this.voters().every(id => S.vote.done.includes(id))) this.end = Math.min(this.end, Date.now() + 700); return;
      }
      case 'next': if (boss && m.no === S.no) { if (S.phase === 'reveal') this.next(); else if (S.phase === 'roast') this.advance(); else if (S.phase === 'board') this.turn(); else if (S.phase === 'final') this.dare(); } return;
      case 'dare': if (boss && S.phase === 'dare') { this.dare(); } return;
      case 'skip': if (boss && S.phase === 'q') { S.paused = false; S.no++; this.ask(true); } return;
      case 'pause': if (boss && live && !/final|dare/.test(S.phase)) this.pause(!S.paused); return;
      case 'end': if (boss && live && !/final|dare/.test(S.phase)) this.finish(); return;
      case 'again': if (boss && live) { S.phase = 'lobby'; S.q = S.res = S.vote = S.dare = null; S.sub = []; S.ents = []; S.tie = null; S.paused = false; this.end = 0; if (S.set.mode === 'teams') this.fit(); this.emit(); } return;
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
    const S = this.S, n = clean(name); if (!n || badName(n) || S.players.length >= MAX) return;
    const p = { id, name: this.unique(n, id), team: 0, guest, on: true };
    this.last[id] = Date.now(); S.players.push(p);
    if (!S.host && !guest) S.host = id;
    if (S.phase === 'lobby') { if (S.set.mode === 'teams') this.fit(p); }
    else if (!/final|dare/.test(S.phase)) {
      if (S.set.mode === 'solo') { S.ents.push({ name: p.name, score: 0, ids: [id], late: S.round > 0 }); if (S.phase === 'q' && !S.tie) S.sub.push({ miss: 0 }); }
      else { const e = S.ents.filter(e => !e.out).sort((a, b) => a.ids.length - b.ids.length)[0]; if (e) { e.ids.push(id); p.team = S.ents.indexOf(e); } }
    }
    this.event('join'); this.emit();
  }
  kick(id) {
    const S = this.S; if (!S.players.some(p => p.id === id)) return;
    S.players = S.players.filter(p => p.id !== id);
    if (S.host === id) S.host = (S.players.find(p => p.on && !p.guest) || S.players.find(p => !p.guest) || {}).id || null;
    if (S.phase === 'lobby') { if (S.set.mode === 'teams') this.fit(); return this.emit(); }
    if (/final|dare/.test(S.phase)) return this.emit();
    S.ents.forEach(e => { e.ids = e.ids.filter(x => x !== id); if (!e.ids.length) e.out = true; });
    if (!S.ents.some(e => !e.out)) return this.finish();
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
    S.ents = S.set.mode === 'solo' ? S.players.map(p => ({ name: p.name, score: 0, ids: [p.id] }))
      : Array.from({ length: S.teams }, (_, t) => ({ name: TEAMS[t], score: 0, ids: S.players.filter(p => p.team === t).map(p => p.id) })).filter(e => e.ids.length);
    if (S.set.mode === 'teams') S.ents.forEach((e, i) => S.players.forEach(p => { if (e.ids.includes(p.id)) p.team = i; }));
    S.round = 0; S.no = 0; S.tie = null; S.paused = false; this.recent = []; this.cold = {}; this.lastRoast = 0; this.turn();
  }
  playing() { const S = this.S; return S.ents.map((e, i) => i).filter(i => !S.ents[i].out && (!S.tie || S.tie.list.includes(i))); }
  awake(id) { const p = this.S.players.find(p => p.id === id); return p && !p.guest && p.on; }
  // Each side answers for itself; the host can type for someone without a working phone
  may(from, i) { const S = this.S, e = S.ents[i]; if (!e || !this.playing().includes(i)) return false; return from === 'tv' || e.ids.includes(from) || (from === S.host && !e.ids.some(id => this.awake(id))); }
  waiting() { return this.playing().filter(i => !(this.S.sub[i] || {}).in); }
  voters() { const S = this.S, on = S.players.filter(p => this.awake(p.id)).map(p => p.id), v = on.filter(id => !S.vote.es.some(i => S.ents[i].ids.includes(id))); return v.length ? v : on; }
  prompt() { return this.bank.find(q => q.i === this.key.id); }
  turn() {
    const S = this.S; S.no++; S.res = S.vote = null; S.sub = []; this.pickPrompt();
    this.event('turn');
    if (S.no > 1 && !S.tie) return this.ask();
    S.phase = 'intro'; this.wait(3000); this.emit();
  }
  /* A new topic each time, and never a prompt this TV has already used until they run out */
  pickPrompt() {
    const S = this.S, ok = S.set.diff === 'mix' || S.tie ? 'em' : S.set.diff, lv = ok === 'em' ? (Math.random() < .6 ? 'e' : 'm') : ok;
    const topics = S.set.topics.length ? S.set.topics : TOPICS, kin = q => /^w(co|ci|fi|ac)/.test(q.i) ? q.i.slice(0, 3) : q.i, rec = this.recent = this.recent || [];
    const find = (l, seen, fresh) => { for (const t of shuffle(topics)) { if (fresh && rec.slice(-3).some(r => r.t === t)) continue; const c = this.bank.filter(q => q.t === t && (!l || l.includes(q.l)) && (seen || !this.used.has(q.i)) && !(fresh && rec.slice(-7).some(r => r.k === kin(q)))); if (c.length) return c[Math.random() * c.length | 0]; } };
    let q = find(lv, 0, 1) || find(ok, 0, 1) || find(ok) || (S.set.diff === 'mix' ? 0 : find('em', 0, 1));
    if (!q) { this.bank.forEach(q => topics.includes(q.t) && this.used.delete(q.i)); q = find(ok, 0, 1) || find(ok) || find(0, 0, 1) || find(); }
    this.used.add(q.i); store.set('tt-used', [...this.used]); rec.push({ t: q.t, k: kin(q) });
    this.key = { id: q.i, in: {} }; S.q = { t: q.t, d: q.l };
  }
  ask(swap) {
    const S = this.S; if (swap) this.pickPrompt();
    S.q.q = this.prompt().q; S.sub = S.ents.map(() => ({ miss: 0 })); S.phase = 'q'; S.q.s = SECS[S.set.timer][S.q.d] || 30; this.wait(S.q.s * 1000); this.event('ask'); this.emit();
  }
  close() { // time is up: the room votes on anything that was not on the list, then the scores
    const S = this.S, by = {};
    for (const i in this.key.in) { const p = this.key.in[i].plea; if (p) (by[norm(p)] = by[norm(p)] || { text: p, es: [] }).es.push(+i); }
    this.key.queue = Object.values(by); this.poll();
  }
  poll() {
    const S = this.S, v = this.key.queue.shift(); if (!v) return this.score();
    S.vote = { ...v, yes: 0, no: 0, done: [] }; S.phase = 'vote'; S.no++; this.wait(10000); this.event('turn'); this.emit();
  }
  tally() {
    const v = this.S.vote, ok = v.yes > 0 && v.yes >= v.no;
    v.es.forEach(i => { if (ok) this.key.in[i] = { a: v.text, t: 4, p: VOTED }; else this.key.in[i] = { no: v.text }; });
    this.event(ok ? 'wow' : 'boo'); this.poll();
  }
  score() {
    const S = this.S, got = this.key.in, q = this.prompt(), same = {};
    const list = this.playing(); list.forEach(i => { const g = got[i]; if (g && g.a) { const k = norm(g.a); same[k] = (same[k] || 0) + 1; } });
    S.res = list.map(i => {
      const g = got[i] || {}; if (!g.a) return { i, a: g.no || (S.sub[i] || {}).last || '', pts: 0 };
      const dup = same[norm(g.a)] > 1, pts = g.p / (dup ? 2 : 1); S.ents[i].score += pts; return { i, a: g.a, t: g.t, pts, dup };
    }).sort((a, b) => b.pts - a.pts);
    // Good ones nobody said
    const pool = (q.m === 'h' ? [5, 7] : [4, 5, 6]).flatMap(l => (q.a[l] || []).slice(0, 12));
    S.q.miss = shuffle(pool.map(x => x.split('=')[0]).filter(x => !same[norm(x)])).slice(0, 3);
    this.cold = this.cold || {}; S.res.forEach(r => this.cold[r.i] = r.pts ? 0 : (this.cold[r.i] || 0) + 1);
    S.vote = null; S.phase = 'reveal'; S.no++; this.wait(Math.min(6500, 3400 + list.length * 250));
    this.event(S.res.some(r => r.t === 3) ? 'genius' : S.res.some(r => r.pts) ? 'reveal' : 'boo'); this.emit();
  }
  /* Someone to pick on: still on zero, three misses running, or far behind. Not every round, and never everyone. */
  loser() {
    const S = this.S, done = S.round + 1; if (S.tie || done < 3 || done >= S.set.rounds || done - (this.lastRoast || 0) < 3) return null;
    const act = S.ents.map((e, i) => i).filter(i => !S.ents[i].out && !S.ents[i].late); if (act.length < 2) return null;
    const pts = i => S.ents[i].score, avg = act.reduce((n, i) => n + pts(i), 0) / act.length; if (!avg) return null;
    const why = i => pts(i) === 0 ? 'Still on zero' : (this.cold || {})[i] >= 3 ? `${this.cold[i]} misses in a row` : pts(i) < avg * .35 ? 'Way behind' : '';
    const i = act.filter(why).sort((a, b) => pts(a) - pts(b))[0]; if (i === undefined) return null;
    const es = act.filter(j => why(j) && pts(j) === pts(i) && why(j) === why(i)); return es.length < act.length ? { es, why: why(i) } : null;
  }
  next() {
    const S = this.S, l = this.loser(); if (!l) return this.advance();
    this.lastRoast = S.round + 1; S.roast = l; S.phase = 'roast'; S.no++; this.wait(5700); this.event('loser'); this.emit();
  }
  advance() {
    const S = this.S; S.round++; S.roast = null;
    if (!S.tie && S.round < S.set.rounds) { if (S.round % 5) return this.turn(); S.phase = 'board'; S.q = S.res = null; S.no++; this.wait(7500); this.event('board'); return this.emit(); }
    const act = S.ents.map((e, i) => i).filter(i => !S.ents[i].out), top = Math.max(...act.map(i => S.ents[i].score)), list = act.filter(i => S.ents[i].score === top), lap = S.tie ? S.tie.lap + 1 : 1;
    if (list.length > 1 && lap <= 3) { S.tie = { list, lap }; return this.turn(); }
    this.finish();
  }
  finish() { const S = this.S; S.phase = 'final'; S.paused = false; S.q = S.res = S.vote = null; S.no++; if (S.ents.filter(e => !e.out).length > 1) this.wait(12000); else this.end = 0; this.event('win'); this.emit(); }
  /* Last place does a dare. People who joined late are let off. */
  dare() {
    const S = this.S, all = S.ents.map((e, i) => i).filter(i => !S.ents[i].out), on = all.filter(i => !S.ents[i].late), c = on.length > 1 ? on : all; if (all.length < 2) return;
    const low = Math.min(...c.map(i => S.ents[i].score)); this.dares = this.dares && this.dares.length ? this.dares : shuffle(DARES);
    S.dare = { es: c.filter(i => S.ents[i].score === low), text: this.dares.pop() }; S.phase = 'dare'; S.no++; this.end = 0; this.event('loser'); this.emit();
  }
}
