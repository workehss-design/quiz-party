// QUIZ PARTY (based on QUIZ NGAN WAT). Start it with:  node server.js   (Node.js 18 or newer)
// Quiz rules and scoring. Runs in the server, and in the demo page with robot players.
class Quiz {
  constructor(toPhone, toHost, bank) {
    this.toPhone = toPhone; this.toHost = toHost; this.bank = bank; this.pool = bank; this.pickN = 15; this.shuf = true; this.recent = new Set(); this.pickIdx = null;
    this.players = new Map(); this.next = 1; this.phase = 'lobby'; this.i = -1; this.at = 0; this.end = 0; this.auto = false;
    this.dirty = true; this.hops = []; this.n = 0; this.ver = 0;
    setInterval(() => this.beat(), 100);
  }
  static token() { let s = ''; for (let i = 0; i < 4; i++) s += Math.random().toString(36).slice(2, 10); return s; }
  static okAv(v) { return Number.isInteger(v) && v >= 0 && v < 2880; }
  static clean2(s, n) { return String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, n); }
  look(id, name, av) { // change name or character while waiting in the lobby
    const p = this.players.get(id); if (!p || this.phase !== 'lobby') return;
    name = Quiz.clean(name); if (name) p.name = name; if (Quiz.okAv(av)) p.av = av;
    this.dirty = true; this.hello(p);
  }
  // ---- test players (bots) ----
  addBots(n) {
    const N = ['ต้น','ฝน','บอส','มิว','เบลล์','ฟ้า','โอ๊ต','แนน','บีม','อาร์ม','กิ๊ฟ','ตูน','ปาล์ม','น้ำ','เจมส์','ข้าวหอม','มะปราง','กาย','โบ๊ท','ปุ๊ก','แพร','ภูมิ','ไอซ์','จูน','เต้','หมิว','พลอย','ต่อ','นัท','แบม','เอ','บี','ปั้น','ออม','ตาล','ใบเตย','นุ่น','เฟิร์น','กอล์ฟ','เบียร์'];
    let made = 0, k = 0;
    while (made < n && this.players.size < 1000) {
      k++; const name = '🤖' + N[k % N.length] + Math.ceil(k / N.length);
      if ([...this.players.values()].some(p => p.name === name)) continue;
      const p = this.join(name, '', Math.floor(Math.random() * 2880)); p.bot = true; p.skill = .3 + Math.random() * .6; made++;
    }
    return made;
  }
  removeBots() { for (const [id, p] of this.players) if (p.bot) this.players.delete(id); this.dirty = true; if (this.phase === 'lobby') this.tell(); }
  botPlay() {
    const q = this.q, T = q.t * 1000, i = this.i;
    for (const p of this.players.values()) {
      if (!p.bot || Math.random() < .04) continue;
      const ms = 700 + Math.pow(Math.random(), 1.5) * T * .85, good = Math.random() < p.skill, n = q.o ? q.o.length : 0, r = k => Math.floor(Math.random() * k);
      let v;
      if (q.type === 'pick' || q.type === 'tf') v = good ? q.a : r(n);
      else if (q.type === 'spot') v = good ? q.a : r(q.cells);
      else if (q.type === 'multi') v = good ? [...q.a] : [r(n)];
      else if (q.type === 'order') v = good ? [...q.a] : [...Array(n).keys()].sort(() => Math.random() - .5);
      else if (q.type === 'text') v = good ? q.a[0] : 'ไม่รู้';
      else if (q.type === 'slider') { const s = (q.max - q.min) * (good ? .04 : .3); v = Math.max(q.min, Math.min(q.max, Math.round((q.crowd ? q.a : q.a) + (Math.random() * 2 - 1) * s))); }
      else if (q.type === 'map') { const s = good ? .5 : 3; v = [Math.max(97, Math.min(105.5, q.a[0] + (Math.random() * 2 - 1) * s)), Math.max(5.7, Math.min(20.4, q.a[1] + (Math.random() * 2 - 1) * s))]; }
      setTimeout(() => { if (this.phase === 'ask' && this.i === i && this.players.has(p.id)) this.answer(p.id, i, v, Math.round(ms)); }, ms);
    }
  }
  static clean(s) { return String(s || '').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18); }
  get q() { return this.bank[this.i]; }
  join(name, token, av) {
    let p = token && [...this.players.values()].find(x => x.token === token);
    name = Quiz.clean(name);
    if (!p) {
      if (!name || this.players.size >= 1000) return null;
      const id = this.next++;
      p = { id, name, token: Quiz.token(), av: Quiz.okAv(av) ? av : (id * 1009 + this.seed()) % 2880, score: 0, gain: 0, rank: 0, prev: 0, prevScore: 0, ok: 0, streak: 0, ms: 0, ans: null, right: 0, hop: 0 };
      this.players.set(id, p);
    } else { if (name) p.name = name; if (Quiz.okAv(av)) p.av = av; }
    p.on = true; this.dirty = true; return p;
  }
  seed() { return this._s ??= Math.floor(Math.random() * 2880); }
  hello(p) { this.toPhone(p.id, { t: 'me', id: p.id, name: p.name, av: p.av, token: p.token }); this.toPhone(p.id, this.phoneState(p)); }
  leave(id) { const p = this.players.get(id); if (p) { p.on = false; p.offAt = Date.now(); this.dirty = true; } }
  kick(id) { if (!this.players.has(id)) return; this.toPhone(id, { t: 'kicked' }); this.players.delete(id); this.dirty = true; }
  hop(id) { const p = this.players.get(id), now = Date.now(); if (p && now - p.hop > 350 && this.phase === 'lobby') { p.hop = now; this.hops.push(id); } }
  // What may be shown before the answer is out
  pub(host) {
    const q = this.q; if (!q) return null;
    const r = { i: this.i, of: this.bank.length, type: q.type, q: q.q, o: q.o, t: q.t, x2: q.x2, pic: q.pic, emoji: q.emoji, look: q.look, min: q.min, max: q.max, unit: q.unit, cells: q.cells, cols: q.cols, photo: host ? q.photo : undefined, crowd: q.crowd, sample: q.sample };
    if (q.type === 'spot') r.odd = q.a; // the phone has to draw it
    return r;
  }
  phoneState(p) {
    const ph = this.phase, m = { t: 'phase', phase: ph, q: ph === 'lobby' || ph === 'end' ? null : this.pub(), left: this.end - Date.now(), done: !!p.ans, score: p.score, rank: p.rank, ver: this.ver };
    if ((ph === 'reveal' || ph === 'board') && this.q) {
      const ahead = p.rank > 1 && this.order ? this.order[p.rank - 2] : null;
      Object.assign(m, { ok: p.ok, gain: p.gain, streak: p.streak, prev: p.prev, answered: !!p.ans, show: this.answerText(), gap: ahead ? ahead.score - p.score : 0, ahead: ahead ? ahead.name : '' });
    }
    if (ph === 'end') m.of = this.players.size;
    return m;
  }
  hostState() {
    const ph = this.phase, m = { t: 'phase', phase: ph, title: this.title, q: this.pub(true), left: this.end - Date.now(), auto: this.auto, total: this.phase === 'lobby' ? this.plan() : this.bank.length, pool: this.pool.length, pickN: this.plan(), shuf: this.shuf, nx2: !!this.bank[this.i + 1]?.x2, ver: this.ver };
    if (ph === 'reveal' || ph === 'board') m.res = this.res;
    if (ph === 'board' || ph === 'end') m.board = this.board;
    if (ph === 'end') { m.champs = this.board.rows; m.rest = this.board.rest; }
    return m;
  }
  answerText() { const q = this.q; return q.show || (q.type === 'slider' ? q.a + ' ' + q.unit : q.type === 'multi' ? q.a.map(i => q.o[i]).join(', ') : q.type === 'order' ? q.a.map(i => q.o[i]).join(' → ') : q.type === 'spot' ? 'ตัวที่หลับตา' : q.o[q.a]); }
  list() { return { t: 'players', list: [...this.players.values()].map(p => [p.id, p.name, p.av, p.on ? 1 : 0]) }; }
  tell() { this.ver++; this.toHost(this.hostState()); for (const p of this.players.values()) if (p.on) this.toPhone(p.id, this.phoneState(p)); }
  set(phase, ms) { this.phase = phase; this.end = Date.now() + (ms || 0); this.tell(); }
  go() { // the host's Next button
    const ph = this.phase;
    if (ph === 'lobby') { if (![...this.players.values()].some(p => p.on)) return; this.build(); this.i = -1; this.zero(); this.question(); }
    else if (ph === 'intro') this.ask();
    else if (ph === 'ask') this.reveal();
    else if (ph === 'reveal') this.i === this.bank.length - 1 ? this.finish() : this.set('board', 9000);
    else if (ph === 'board') this.question();
  }
  zero() { for (const p of this.players.values()) Object.assign(p, { score: 0, gain: 0, rank: 0, prev: 0, prevScore: 0, streak: 0, ms: 0, ans: null, ok: 0, right: 0 }); this.order = null; this.board = null; this.leadId = 0; }
  setPhoto(m) { // the baby photo question
    const i = this.bank.findIndex(q => q.baby || q.slot);
    if (this.phase !== 'lobby' || i < 0 || !m || typeof m.img !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(m.img) || m.img.length > 2e6 || !Array.isArray(m.names) || m.names.length !== 4) return false;
    const o = m.names.map(x => Quiz.clean(x)); if (o.some(x => !x) || ![0, 1, 2, 3].includes(m.a)) return false;
    this.bank[i] = { type: 'pick', pic: 'baby', baby: 1, q: 'รูปตอนเด็กของใคร?', o, a: m.a, t: 15, fact: 'น่ารักตั้งแต่เด็ก!', photo: m.img }; this.tell(); return true;
  }
  lobby() { this.zero(); this.i = -1; this.set('lobby'); }
  question() {
    this.i++; const q = this.q;
    for (const p of this.players.values()) { p.ans = null; p.ok = 0; p.gain = 0; }
    if (q.type === 'spot') q.a = Math.floor(Math.random() * q.cells);
    if (q.crowd) { q.a = this.players.size; q.max = Math.max(20, Math.ceil(q.a * (1.4 + Math.random() * .5) / 10) * 10); }
    this.n = 0; this.who = []; this.set('intro', 4500 + (q.look || 0) * 1000);
  }
  ask() { this.start = Date.now(); this.set('ask', this.q.t * 1000); this.botPlay(); }
  valid(v) {
    const q = this.q, idx = x => Number.isInteger(x) && x >= 0 && x < (q.o ? q.o.length : q.cells), num = x => typeof x === 'number' && isFinite(x);
    if (q.type === 'pick' || q.type === 'tf' || q.type === 'spot') return idx(v);
    if (q.type === 'multi' || q.type === 'order') return Array.isArray(v) && v.length > 0 && v.length <= q.o.length && v.every(idx) && new Set(v).size === v.length && (q.type === 'multi' || v.length === q.o.length);
    if (q.type === 'text') return typeof v === 'string' && v.trim().length > 0 && v.length <= 40;
    if (q.type === 'slider') return num(v) && v >= q.min && v <= q.max;
    if (q.type === 'map') return Array.isArray(v) && v.length === 2 && v.every(num) && v[0] > 90 && v[0] < 112 && v[1] > 0 && v[1] < 26;
  }
  mark(v) { // 0 = wrong, 1 = fully right, in between = close
    const q = this.q;
    if (q.type === 'pick' || q.type === 'tf' || q.type === 'spot') return v === q.a ? 1 : 0;
    if (q.type === 'multi') { const good = v.filter(x => q.a.includes(x)).length; return Math.max(0, (good - (v.length - good)) / q.a.length); }
    if (q.type === 'order') { const g = v.filter((x, i) => x === q.a[i]).length; return g === v.length ? 1 : g >= 2 ? .4 : 0; }
    if (q.type === 'text') { const n = s => s.normalize('NFC').toLowerCase().replace(/[\s.!?'"]/g, ''), w = n(v); return q.a.some(x => { const y = n(x); return y === w || (y.length >= 4 && Quiz.lev(y, w) <= (y.length >= 8 ? 2 : 1)); }) ? 1 : 0; }
    if (q.type === 'slider') { const e = Math.abs(v - q.a) / (q.max - q.min); return e <= .01 ? 1 : Math.max(0, 1 - e / .25); }
    if (q.type === 'map') { const km = Quiz.km(v, q.a); return km <= 50 ? 1 : Math.max(0, 1 - (km - 50) / 250); }
    return 0;
  }
  static lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } } return d[b.length]; }
  static km(a, b) { const k = 111.2; return Math.hypot((a[0] - b[0]) * k * Math.cos((a[1] + b[1]) / 2 * Math.PI / 180), (a[1] - b[1]) * k); }
  answer(id, i, v, ms) {
    const p = this.players.get(id), now = Date.now();
    if (!p || this.phase !== 'ask' || i !== this.i || p.ans || !this.valid(v)) return;
    const el = now - this.start; // the phone's own clock counts, but it can only forgive 1.5 s of slow network
    const t = Math.min(this.q.t * 1000, Math.max(0, el - 1500, Math.min(el, +ms || 0)));
    p.ans = { v, t }; this.n++; (this.who ??= []).push(p.av); this.toPhone(id, { t: 'got' });
    this.newN = true;
  }
  reveal() {
    const q = this.q, all = [...this.players.values()], T = q.t * 1000, res = { a: q.a, show: this.answerText(), fact: q.fact, n: 0, right: 0, fast: null };
    if (q.o) res.counts = q.o.map(() => 0); if (q.type === 'map') res.pts = []; if (q.type === 'slider') res.vals = [];
    for (const p of all) {
      p.prev = p.rank; p.prevScore = p.score;
      const m = p.ans ? this.mark(p.ans.v) : 0; p.ok = m;
      p.gain = m > 0 ? Math.round(1000 * m * (1 - p.ans.t / T / 2)) * (q.x2 ? 2 : 1) : 0;
      p.score += p.gain; p.streak = m >= .6 ? p.streak + 1 : 0; p.ms += p.ans ? p.ans.t : T; if (m >= .6) p.right++;
      if (p.ans) {
        res.n++; if (m >= .6) res.right++;
        if (m === 1 && (!res.fast || p.ans.t < res.fast.ms)) res.fast = { name: p.name, av: p.av, ms: p.ans.t };
        if (res.counts && q.type !== 'order') for (const x of [].concat(p.ans.v)) res.counts[x]++;
        if (res.pts) res.pts.push(p.ans.v.map(x => Math.round(x * 100) / 100)); if (res.vals) res.vals.push(p.ans.v);
      }
    }
    const order = this.order = all.sort((a, b) => b.score - a.score || a.ms - b.ms || a.id - b.id); let climb = null;
    order.forEach((p, i) => { p.rank = i + 1; if (p.prev && p.gain > 0 && p.prev - p.rank > (climb ? climb.from - climb.to : 0)) climb = { name: p.name, av: p.av, from: p.prev, to: p.rank }; });
    const row = p => ({ id: p.id, name: p.name, av: p.av, score: p.score, gain: p.gain, rank: p.rank, prev: p.prev, was: p.prevScore, streak: p.streak, right: p.right });
    const lead = this.leadId && order[0] && order[0].id !== this.leadId ? row(order[0]) : null; this.leadId = order[0] && order[0].id;
    const out = order.slice(10).filter(p => p.prev && p.prev <= 10);
    this.board = { rows: order.slice(0, 5).map(row), rest: order.slice(5).map(p => [p.rank, p.name, p.score, p.av, p.prev, p.gain]), climb, lead, n: order.length, out: out.length };
    this.res = res; this.set('reveal', 7000);
  }
  setAuto(on) { this.auto = !!on; if (this.phase === 'reveal' || this.phase === 'board') this.end = Math.max(this.end, Date.now() + 1500); }
  finish() { this.set('end'); }
  // ---- เลือกจำนวนข้อ + สุ่มคำถาม (แต่ละเกมไม่ซ้ำกัน และไม่ให้ข้อแบบเดียวกันติดกัน) ----
  setup(n, shuf) {
    if (this.phase !== 'lobby' && this.phase !== 'end') return;
    this.pickN = Math.max(1, Math.min(this.pool.length, Math.round(+n) || this.pool.length)); this.shuf = !!shuf; this.tell();
  }
  plan() { return Math.min(this.pickN || this.pool.length, this.pool.length); }
  build() {
    const pool = this.pool, n = this.plan(), mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let pick;
    if (!this.shuf) pick = [...pool.keys()].slice(0, n);
    else {
      if (pool.length - [...this.recent].filter(i => i < pool.length).length < n) this.recent.clear(); // เล่นครบแล้ว เริ่มวนใหม่
      const fresh = mix([...pool.keys()].filter(i => !this.recent.has(i))), old = mix([...pool.keys()].filter(i => this.recent.has(i)));
      const chosen = [...fresh, ...old].slice(0, n), out = [];
      while (chosen.length) { // จัดลำดับให้ข้อแบบเดียวกันไม่ติดกัน
        const last = out.length ? pool[out[out.length - 1]].type : '';
        let k = chosen.findIndex(i => pool[i].type !== last && !(pool[i].crowd && chosen.length > 1)); if (k < 0) k = 0;
        out.push(chosen.splice(k, 1)[0]);
      }
      pick = out; pick.forEach(i => this.recent.add(i));
    }
    this.pickIdx = pick; this.bank = pick.map(i => JSON.parse(JSON.stringify(pool[i])));
  }
  // ---- backup: everything needed to carry on after a restart (Render Free wipes memory and disk) ----
  dump() {
    const P = [...this.players.values()].map(({ id, name, token, av, score, gain, rank, prev, prevScore, ok, streak, ms, right, bot, ans }) => ({ id, name, token, av, score, gain, rank, prev, prevScore, ok, streak, ms, right, bot, ans }));
    return { v: 1, pick: this.pickIdx, pickN: this.pickN, shuf: this.shuf, recent: [...this.recent], next: this.next, seed: this._s, phase: this.phase, i: this.i, auto: this.auto, board: this.board, res: this.res, leadId: this.leadId, players: P, at: Date.now() };
  }
  restore(d) {
    if (!d || !Array.isArray(d.players)) return false;
    this.players.clear();
    for (const x of d.players) if (Number.isInteger(x.id) && x.token) this.players.set(x.id, { ...x, ans: null, hop: 0, on: !!x.bot });
    this.next = Math.max(d.next || 1, ...[...this.players.keys()].map(k => k + 1)); this._s = d.seed; this.leadId = d.leadId || 0; this.auto = false;
    this.order = [...this.players.values()].sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9));
    if (Array.isArray(d.pick) && d.pick.length && d.pick.every(k => Number.isInteger(k) && k >= 0 && k < this.pool.length)) { this.pickIdx = d.pick; this.bank = d.pick.map(k => JSON.parse(JSON.stringify(this.pool[k]))); }
    if (d.pickN) this.pickN = d.pickN; if (typeof d.shuf === 'boolean') this.shuf = d.shuf; if (Array.isArray(d.recent)) this.recent = new Set(d.recent);
    let ph = d.phase, i = Math.min(+d.i, this.bank.length - 1);
    // a question that was still being asked is asked again (scores only change at the reveal)
    if (ph === 'intro' || ph === 'ask') { i -= 1; ph = i >= 0 ? 'board' : 'lobby'; for (const p of this.players.values()) { p.ans = null; p.gain = 0; p.ok = 0; } }
    if (ph === 'reveal') ph = i >= this.bank.length - 1 ? 'end' : 'board';
    if (!['lobby', 'board', 'end'].includes(ph) || (ph !== 'lobby' && !d.board)) { ph = 'lobby'; i = -1; }
    this.i = ph === 'lobby' ? -1 : i; this.board = d.board || null; this.res = d.res || null;
    this.phase = ph; this.end = Date.now() + 600000; this.dirty = true; this.tell(); return true;
  }
  beat() {
    const now = Date.now(); this.k = (this.k || 0) + 1;
    if (this.dirty && this.k % 3 === 0) { this.dirty = false; this.toHost(this.list()); }
    if (this.hops.length) { this.toHost({ t: 'hop', ids: this.hops.splice(0) }); }
    if (this.newN && this.k % 2 === 0) { this.newN = false; this.toHost({ t: 'n', n: this.n, who: this.who.splice(0).slice(-6) }); }
    if (this.phase === 'intro' && now >= this.end) this.ask();
    else if (this.phase === 'ask') { const on = [...this.players.values()].filter(p => p.on || now - (p.offAt || 0) < 10000); if (now >= this.end + 700 || (on.length && on.every(p => p.ans) && now - this.start > 1500)) this.reveal(); }
    else if (this.auto && (this.phase === 'reveal' || this.phase === 'board') && now >= this.end) this.go();
  }
}

// QR code maker: QRCode for JavaScript, Copyright (c) 2009 Kazuhiko Arase, MIT license, http://www.d-project.com/
const QRCode=(()=>{const m={'./QR8bitByte':(module,exports,require)=>{var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},
	
	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

},
'./QRBitBuffer':(module,exports,require)=>{function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},
	
	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},
	
	getLengthInBits : function() {
		return this.length;
	},
	
	putBit : function(bit) {
	
		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}
	
		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}
	
		this.length++;
	}
};

module.exports = QRBitBuffer;

},
'./QRErrorCorrectLevel':(module,exports,require)=>{module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


},
'./QRMaskPattern':(module,exports,require)=>{module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

},
'./QRMath':(module,exports,require)=>{var QRMath = {

	glog : function(n) {
	
		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}
		
		return QRMath.LOG_TABLE[n];
	},
	
	gexp : function(n) {
	
		while (n < 0) {
			n += 255;
		}
	
		while (n >= 256) {
			n -= 255;
		}
	
		return QRMath.EXP_TABLE[n];
	},
	
	EXP_TABLE : new Array(256),
	
	LOG_TABLE : new Array(256)

};
	
for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

},
'./QRMode':(module,exports,require)=>{module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

},
'./QRPolynomial':(module,exports,require)=>{var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},
	
	getLength : function() {
		return this.num.length;
	},
	
	multiply : function(e) {
	
		var num = new Array(this.getLength() + e.getLength() - 1);
	
		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}
	
		return new QRPolynomial(num, 0);
	},
	
	mod : function(e) {
	
		if (this.getLength() - e.getLength() < 0) {
			return this;
		}
	
		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );
	
		var num = new Array(this.getLength() );
		
		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}
		
		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}
	
		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

},
'./QRRSBlock':(module,exports,require)=>{var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],
	
	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4		
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],
	
	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],
	
	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],
	
	// 7		
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],
	
	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],
	
	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],
	
	// 10		
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
	
	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
	
	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;
	
	var list = [];
	
	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );	
		}
	}
	
	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

},
'./QRUtil':(module,exports,require)=>{var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],        
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );    
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );    
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {
        
        switch (maskPattern) {
            
        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {
        
        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0; 
        var col = 0;

        
        // LEVEL1
        
        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) && 
                        !qrCode.isDark(row, col + 1) && 
                         qrCode.isDark(row, col + 2) && 
                         qrCode.isDark(row, col + 3) && 
                         qrCode.isDark(row, col + 4) && 
                        !qrCode.isDark(row, col + 5) && 
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4
        
        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }
        
        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;       
    }

};

module.exports = QRUtil;

},
'./index':(module,exports,require)=>{//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of 
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {
	
	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},
	
	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},
	
	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},
	
	makeImpl : function(test, maskPattern) {
		
		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);
		
		for (var row = 0; row < this.moduleCount; row++) {
			
			this.modules[row] = new Array(this.moduleCount);
			
			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}
	
		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);
		
		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}
	
		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}
	
		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {
		
		for (var r = -1; r <= 7; r++) {
			
			if (row + r <= -1 || this.moduleCount <= row + r) continue;
			
			for (var c = -1; c <= 7; c++) {
				
				if (col + c <= -1 || this.moduleCount <= col + c) continue;
				
				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) || 
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) || 
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}		
		}		
	},
	
	getBestMaskPattern : function() {
	
		var minLostPoint = 0;
		var pattern = 0;
	
		for (var i = 0; i < 8; i++) {
			
			this.makeImpl(true, i);
	
			var lostPoint = QRUtil.getLostPoint(this);
	
			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}
	
		return pattern;
	},
	
	createMovieClip : function(target_mc, instance_name, depth) {
	
		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;
	
		this.make();

		for (var row = 0; row < this.modules.length; row++) {
			
			var y = row * cs;
			
			for (var col = 0; col < this.modules[row].length; col++) {
	
				var x = col * cs;
				var dark = this.modules[row][col];
			
				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}
		
		return qr_mc;
	},

	setupTimingPattern : function() {
		
		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}
	
		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},
	
	setupPositionAdjustPattern : function() {
	
		var pos = QRUtil.getPatternPosition(this.typeNumber);
		
		for (var i = 0; i < pos.length; i++) {
		
			for (var j = 0; j < pos.length; j++) {
			
				var row = pos[i];
				var col = pos[j];
				
				if (this.modules[row][col] !== null) {
					continue;
				}
				
				for (var r = -2; r <= 2; r++) {
				
					for (var c = -2; c <= 2; c++) {
					
						if (Math.abs(r) === 2 || 
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},
	
	setupTypeNumber : function(test) {
	
		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;
	
		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}
	
		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},
	
	setupTypeInfo : function(test, maskPattern) {
	
		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;
	
		// vertical		
		for (var v = 0; v < 15; v++) {
	
			mod = (!test && ( (bits >> v) & 1) === 1);
	
			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}
	
		// horizontal
		for (var h = 0; h < 15; h++) {
	
			mod = (!test && ( (bits >> h) & 1) === 1);
			
			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}
	
		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);
	
	},
	
	mapData : function(data, maskPattern) {
		
		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;
		
		for (var col = this.moduleCount - 1; col > 0; col -= 2) {
	
			if (col === 6) col--;
	
			while (true) {
	
				for (var c = 0; c < 2; c++) {
					
					if (this.modules[row][col - c] === null) {
						
						var dark = false;
	
						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}
	
						var mask = QRUtil.getMask(maskPattern, row, col - c);
	
						if (mask) {
							dark = !dark;
						}
						
						this.modules[row][col - c] = dark;
						bitIndex--;
	
						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}
								
				row += inc;
	
				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
		
	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {
	
	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
	
	var buffer = new QRBitBuffer();
	
	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" + 
            buffer.getLengthInBits() + 
            ">" +  
            totalDataCount * 8 + 
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;
	
	var maxDcCount = 0;
	var maxEcCount = 0;
	
	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);
	
	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);
		
		dcdata[r] = new Array(dcCount);
		
		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;
		
		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}
	
	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

}},c={};const r=n=>{if(!c[n]){const x={exports:{}};c[n]=x;m[n](x,x.exports,r)}return c[n].exports};return r("./index")})();

// ---------- Web server: pages, phone connections, editor API, results file. No extra packages needed. ----------
const http = require('http'), crypto = require('crypto'), os = require('os'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUB = path.join(__dirname, 'public');
try { fs.mkdirSync(DATA, { recursive: true }); } catch {}

// รหัสผู้จัด: ใช้ HOST_KEY ถ้าตั้งไว้ ไม่งั้นสร้างครั้งเดียวแล้วเก็บไว้ใน data/key.txt
let KEY = process.env.HOST_KEY;
if (!KEY) {
  try { KEY = fs.readFileSync(path.join(DATA, 'key.txt'), 'utf8').trim(); } catch {}
  if (!KEY) { KEY = crypto.randomBytes(3).toString('hex'); try { fs.writeFileSync(path.join(DATA, 'key.txt'), KEY); } catch {} }
}
Quiz.token = () => crypto.randomBytes(16).toString('hex');

// ---------- ชุดคำถาม ----------
const PICS = ['wombat', 'octopus', 'basil', 'emoji', 'riddle', 'durian', 'border', 'legs', 'ducks', 'flag', 'tower', 'crowd', 'city', 'photo', 'baby'];
const str = (v, n) => Quiz.clean2(v, n);
const QFILE = path.join(DATA, 'questions.json');
const DEFAULT = JSON.parse(fs.readFileSync(path.join(__dirname, 'default-questions.json'), 'utf8'));
let QSET = DEFAULT; { const c = cleanSet(DEFAULT); if (c.ok) QSET = c.set; else console.log('  ชุดตัวอย่างมีปัญหา:', c.error); }
let qFromDisk = false; try { const s = JSON.parse(fs.readFileSync(QFILE, 'utf8')); const c = cleanSet(s); if (c.ok) { QSET = c.set; qFromDisk = true; } } catch {}
const clone = o => JSON.parse(JSON.stringify(o));

function cleanQ(x, n) {
  const bad = m => { throw new Error(`ข้อ ${n}: ${m}`); };
  if (!x || typeof x !== 'object') bad('ข้อมูลไม่ถูกต้อง');
  const type = x.type, q = { type, q: str(x.q, 200), t: Math.max(5, Math.min(120, Math.round(+x.t || 20))) };
  if (!q.q) bad('ยังไม่ได้พิมพ์คำถาม');
  if (x.x2) q.x2 = 1;
  const fact = str(x.fact, 160); if (fact) q.fact = fact;
  if (x.pic && PICS.includes(x.pic)) q.pic = x.pic;
  if (q.pic === 'emoji') { q.emoji = str(x.emoji, 24); if (!q.emoji) delete q.pic; }
  if (q.pic === 'photo' || q.pic === 'baby') {
    if (typeof x.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.photo) && x.photo.length < 1.6e6) q.photo = x.photo;
    else if (q.pic === 'photo') delete q.pic;
  }
  if (q.pic && +x.look > 0) q.look = Math.min(10, Math.round(+x.look));
  const opts = (min, max) => {
    if (!Array.isArray(x.o)) bad('ไม่มีตัวเลือก');
    const o = x.o.map(s => str(s, 60)).filter(Boolean);
    if (o.length < min || o.length > max) bad(`ต้องมีตัวเลือก ${min}-${max} ข้อ`);
    return o;
  };
  const idx = (v, len) => Number.isInteger(v) && v >= 0 && v < len;
  switch (type) {
    case 'pick': q.o = opts(2, 4); if (!idx(+x.a, q.o.length)) bad('ยังไม่ได้เลือกข้อที่ถูก'); q.a = +x.a; break;
    case 'tf': q.o = ['จริง', 'ไม่จริง']; q.a = +x.a === 1 ? 1 : 0; break;
    case 'multi': q.o = opts(2, 4); q.a = [...new Set((x.a || []).map(Number))].filter(i => idx(i, q.o.length)).sort(); if (!q.a.length) bad('ต้องเลือกข้อที่ถูกอย่างน้อย 1 ข้อ'); break;
    case 'order': { q.o = opts(3, 4); const a = (x.a || []).map(Number); if (a.length !== q.o.length || new Set(a).size !== a.length || !a.every(i => idx(i, q.o.length))) bad('ลำดับที่ถูกต้องไม่ครบ'); q.a = a; break; }
    case 'text': { const a = (Array.isArray(x.a) ? x.a : String(x.a || '').split(',')).map(s => str(s, 40)).filter(Boolean).slice(0, 10); if (!a.length) bad('ยังไม่ได้ใส่คำตอบที่ถูก'); q.a = a; q.show = str(x.show, 60) || a[0]; break; }
    case 'slider': {
      q.min = +x.min; q.max = +x.max; q.unit = str(x.unit, 12);
      if (!isFinite(q.min) || !isFinite(q.max) || q.max <= q.min) bad('ค่าต่ำสุด/สูงสุดไม่ถูกต้อง');
      if (x.crowd) { q.crowd = 1; q.a = 0; q.pic = q.pic || 'crowd'; }
      else { q.a = +x.a; if (!isFinite(q.a) || q.a < q.min || q.a > q.max) bad('คำตอบต้องอยู่ระหว่างค่าต่ำสุดและสูงสุด'); }
      break;
    }
    case 'map': { const a = (x.a || []).map(Number); if (a.length !== 2 || !(a[0] > 96 && a[0] < 106.5 && a[1] > 5 && a[1] < 21)) bad('ยังไม่ได้ปักหมุดคำตอบบนแผนที่'); q.a = a; q.show = str(x.show, 40) || 'ตำแหน่งที่ถูก'; delete q.pic; break; }
    case 'spot': q.cells = 48; q.cols = 8; delete q.pic; break;
    default: bad('ชนิดคำถามไม่ถูกต้อง');
  }
  return q;
}
function cleanSet(s) {
  try {
    if (!s || !Array.isArray(s.questions)) throw new Error('ไฟล์คำถามไม่ถูกต้อง');
    if (!s.questions.length) throw new Error('ต้องมีคำถามอย่างน้อย 1 ข้อ');
    if (s.questions.length > 200) throw new Error('คำถามได้สูงสุด 200 ข้อ');
    return { ok: true, set: { title: str(s.title, 40) || 'ควิซปาร์ตี้', questions: s.questions.map((q, i) => cleanQ(q, i + 1)) } };
  } catch (e) { return { ok: false, error: e.message }; }
}

const phones = new Map(), hosts = new Set();
// ---------- กันหลุด: สำรองข้อมูลไว้ที่จอใหญ่ ----------
// Render Free ล้างหน่วยความจำและดิสก์ทุกครั้งที่รีสตาร์ต จอใหญ่จึงเก็บสำเนา (คำถาม + ผู้เล่น + คะแนน) แล้วส่งคืนให้เอง
const BOOT = crypto.randomBytes(6).toString('hex');
let qCustom = qFromDisk, qVer = 1; // qCustom: คำถามมาจากไฟล์หรือผู้จัดแก้แล้ว (ไม่ใช่ชุดตัวอย่าง)
let hold = true; // ช่วงแรกหลังเปิดเครื่อง รอจอใหญ่ส่งข้อมูลคืนก่อน แล้วค่อยรับผู้เล่น
function release() { if (!hold) return; hold = false; for (const c of all) if (c.held) { const m = c.held; c.held = null; c.onmsg(m); } }
setTimeout(release, 20000);
const gameEmpty = () => ![...game.players.values()].some(p => !p.bot);
const game = new Quiz((id, m) => phones.get(id)?.send(m), m => { const s = JSON.stringify(m); for (const h of hosts) h.raw(s); }, clone(QSET.questions));
game.title = QSET.title;

const lan = () => { for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) return a.address; return 'localhost'; };
const okKey = k => { const a = Buffer.from(String(k || '')), b = Buffer.from(KEY); return a.length === b.length && crypto.timingSafeEqual(a, b); };
function joinUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const h = req.headers.host || '';
  if (/^(localhost|127\.)/.test(h)) return `http://${lan()}:${PORT}`;
  return `${(req.headers['x-forwarded-proto'] || 'http').split(',')[0]}://${h}`;
}
function qr(text) {
  const q = new QRCode(-1, 0); q.addData(text); q.make();
  const n = q.getModuleCount(), rows = [];
  for (let r = 0; r < n; r++) { let s = ''; for (let c = 0; c < n; c++) s += q.isDark(r, c) ? 1 : 0; rows.push(s); }
  return rows;
}

const pages = {};
function page(res, name) {
  const send = buf => { res.writeHead(200, { 'content-type': name.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); res.end(buf); };
  if (pages[name] && !process.env.DEV) return send(pages[name]);
  fs.readFile(path.join(PUB, name), (e, b) => { if (e) { res.writeHead(500); return res.end('error'); } pages[name] = b; send(b); });
}
function json(res, code, o) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); }
function body(req, max, cb) {
  let b = '', big = false; req.setEncoding('utf8');
  req.on('data', d => { if (b.length < max) b += d; else big = true; });
  req.on('end', () => { if (big) return cb(null, 'ไฟล์ใหญ่เกินไป (ลดขนาด/จำนวนรูป)'); try { cb(JSON.parse(b)); } catch { cb(null, 'ข้อมูลไม่ถูกต้อง'); } });
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  if (p === '/') return page(res, 'phone.html');
  if (p === '/art.js') return page(res, 'art.js');
  if (p === '/health' || p === '/healthz') return res.end('ok');
  if (p === '/api/title') return json(res, 200, { title: game.title });
  if (['/screen', '/edit', '/results.csv', '/api/questions', '/api/default-questions', '/api/backup', '/api/restore'].includes(p)) {
    if (!okKey(u.searchParams.get('key') || req.headers['x-key'])) {
      if (p.startsWith('/api')) return json(res, 403, { error: 'รหัสผู้จัดไม่ถูกต้อง' });
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('รหัสผู้จัดไม่ถูกต้อง: เปิดลิงก์แบบเต็ม เช่น /screen?key=รหัสผู้จัด');
    }
    if (p === '/screen') return page(res, 'screen.html');
    if (p === '/edit') return page(res, 'edit.html');
    if (p === '/api/default-questions') return json(res, 200, DEFAULT);
    if (p === '/api/backup') { // คำถามส่งเฉพาะตอนเปลี่ยน (มีรูป ไฟล์ใหญ่) ส่วนคะแนนส่งทุกครั้ง
      const qv = BOOT + '-' + qVer, o = { boot: BOOT, qv, g: gameEmpty() ? null : game.dump() };
      if (u.searchParams.get('qv') !== qv) o.q = qCustom ? { set: QSET } : null;
      return json(res, 200, o);
    }
    if (p === '/api/restore' && req.method === 'POST') {
      return body(req, 60e6, (d, err) => {
        const done = { q: false, g: false };
        if (!err && d && d.boot !== BOOT) {
          if (!qCustom && d.q && d.q.set) { const c = cleanSet(d.q.set); if (c.ok) { QSET = c.set; game.title = QSET.title; game.pool = clone(QSET.questions); game.bank = game.pool; game.recent.clear(); game.pickN = Math.min(game.pickN, game.pool.length) || 15; qCustom = true; qVer++; fs.writeFile(QFILE, JSON.stringify(QSET), () => {}); done.q = true; if (game.phase === 'lobby') game.tell(); } }
          if (d.g && gameEmpty() && game.phase === 'lobby' && game.restore(d.g)) { done.g = true; for (const c of all) if (!hosts.has(c) && c.id) { c.id = 0; c.send({ t: 're' }); } for (const h of hosts) h.send(game.list()); }
          if (done.q || done.g) console.log('  กู้ข้อมูลจากจอใหญ่:', done.q ? 'คำถาม' : '', done.g ? game.players.size + ' ผู้เล่น' : '');
        }
        release(); json(res, 200, { ok: true, boot: BOOT, ...done });
      });
    }
    if (p === '/api/questions' && req.method === 'GET') return json(res, 200, { title: game.title, questions: u.searchParams.get('live') ? game.bank : game.pool, phase: game.phase, players: game.players.size });
    if (p === '/api/questions' && req.method === 'POST') {
      return body(req, 40e6, (d, err) => {
        if (err) return json(res, 400, { error: err });
        if (!['lobby', 'end'].includes(game.phase)) return json(res, 409, { error: 'กำลังเล่นอยู่ แก้คำถามได้เฉพาะตอนอยู่ห้องรอ หรือเกมจบแล้ว' });
        const c = cleanSet(d); if (!c.ok) return json(res, 400, { error: c.error });
        QSET = c.set; game.pool = clone(QSET.questions); game.bank = game.pool; game.recent.clear(); game.pickN = Math.min(game.pickN, game.pool.length) || 15; game.title = QSET.title; qCustom = true; qVer++;
        fs.writeFile(QFILE, JSON.stringify(QSET), () => {});
        game.lobby();
        return json(res, 200, { ok: true, count: QSET.questions.length });
      });
    }
    const safe = s => '"' + String(s).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"';
    res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="quiz-results.csv"' });
    return res.end(String.fromCharCode(0xfeff) + 'อันดับ,ชื่อ,คะแนน,ตอบถูก (ข้อ),เวลาตอบรวม (วินาที)\r\n' + (game.order || []).map(p => [p.rank, safe(p.name), p.score, p.right, (p.ms / 1000).toFixed(1)].join(',')).join('\r\n'));
  }
  res.writeHead(404); res.end('Not found');
});

class Conn {
  constructor(sock) {
    this.s = sock; this.buf = Buffer.alloc(0); this.alive = true; this.id = 0; this.onmsg = () => {}; this.onclose = () => {};
    sock.setNoDelay(true); sock.setTimeout(0);
    sock.on('data', d => this.data(d)); sock.on('error', () => sock.destroy()); sock.on('close', () => this.onclose());
  }
  frame(op, data) {
    if (this.s.destroyed || this.s.writableLength > 4e6) return;
    const n = data.length;
    const h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
    this.s.write(Buffer.concat([h, data]));
  }
  raw(s) { this.frame(1, Buffer.from(s)); }
  send(m) { this.raw(JSON.stringify(m)); }
  data(d) {
    this.alive = true; this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 2) {
      const op = this.buf[0] & 15, fin = this.buf[0] & 128, masked = this.buf[1] & 128; let n = this.buf[1] & 127, o = 2;
      if (n === 126) { if (this.buf.length < 4) return; n = this.buf.readUInt16BE(2); o = 4; }
      if (n === 127 || n > 4096 || !masked || !fin) return this.s.destroy();
      if (this.buf.length < o + 4 + n) return;
      const k = this.buf.subarray(o, o + 4), p = Buffer.from(this.buf.subarray(o + 4, o + 4 + n));
      for (let i = 0; i < n; i++) p[i] ^= k[i & 3];
      this.buf = this.buf.subarray(o + 4 + n);
      if (op === 8) { this.frame(8, Buffer.alloc(0)); return this.s.end(); }
      if (op === 9) this.frame(10, p);
      if (op === 1) { let m; try { m = JSON.parse(p.toString()); } catch { continue; } if (m && typeof m === 'object') this.onmsg(m); }
    }
  }
}

const all = new Set();
server.on('upgrade', (req, sock) => {
  const u = new URL(req.url, 'http://x'), k = req.headers['sec-websocket-key'];
  if (u.pathname !== '/ws' || !k) return sock.destroy();
  const isHost = u.searchParams.has('key');
  if (isHost && !okKey(u.searchParams.get('key'))) return sock.destroy();
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
    crypto.createHash('sha1').update(k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  const c = new Conn(sock); all.add(c);
  if (isHost) {
    hosts.add(c); const url = joinUrl(req);
    c.send({ t: 'info', url, qr: qr(url) }); c.send(game.list()); c.send(game.hostState());
    c.onmsg = m => {
      if (m.t === 'next' && m.ver === game.ver) game.go(); // ver stops a double press from skipping a screen
      if (m.t === 'lobby') game.lobby();
      if (m.t === 'auto') game.setAuto(m.on);
      if (m.t === 'setup') game.setup(m.n, m.shuf);
      if (m.t === 'kick') game.kick(m.id);
      if (m.t === 'bots' && game.phase === 'lobby') game.addBots(Math.max(1, Math.min(500, +m.n || 250)));
      if (m.t === 'nobots') game.removeBots();
    };
    c.onclose = () => { hosts.delete(c); all.delete(c); };
  } else {
    c.onmsg = m => {
      if (m.t === 'join' && !c.id && hold) { c.held = m; return; }
      if (m.t === 'join' && !c.id) {
        const p = game.join(m.name, typeof m.token === 'string' ? m.token : '', m.av);
        if (!p) return c.send({ t: 'again' });
        const old = phones.get(p.id); c.id = p.id; phones.set(p.id, c);
        if (old && old !== c) old.s.destroy();
        game.hello(p);
      }
      if (c.id && phones.get(c.id) === c) {
        if (m.t === 'a') game.answer(c.id, m.i, m.v, m.ms);
        if (m.t === 'hop') game.hop(c.id);
        if (m.t === 'look') game.look(c.id, m.name, m.av);
      }
    };
    c.onclose = () => { all.delete(c); if (c.id && phones.get(c.id) === c) { phones.delete(c.id); game.leave(c.id); } };
  }
});
setInterval(() => { for (const c of all) { if (!c.alive) { c.s.destroy(); continue; } c.alive = false; c.frame(9, Buffer.alloc(0)); } }, 20000);
// สัญญาณชีพทุก 10 วิ ให้มือถือรู้ว่าสายยังดี ถ้าเงียบนานมือถือจะต่อใหม่เอง
setInterval(() => { const s = '{"t":"hb"}'; for (const c of all) if (!hosts.has(c)) c.raw(s); }, 10000);

server.listen(PORT, () => {
  console.log('\n  QUIZ PARTY พร้อมแล้ว!\n');
  console.log(`  จอใหญ่      : http://localhost:${PORT}/screen?key=${KEY}`);
  console.log(`  แก้คำถาม    : http://localhost:${PORT}/edit?key=${KEY}`);
  console.log(`  ผู้เล่น      : http://${lan()}:${PORT}   (QR บนจอใหญ่เปิดหน้านี้)`);
  console.log(`  รหัสผู้จัด    : ${KEY}${process.env.HOST_KEY ? '' : '   (ตั้ง HOST_KEY เพื่อกำหนดเอง)'}\n`);
});
