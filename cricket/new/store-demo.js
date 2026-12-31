import { addBall, setCur, state, canBat, canBowl, newRules, performance, best, innings } from './engine.js';
import * as X from './sports.js';
import { key } from './cities.js';
// Same functions as the Firebase store, kept in memory. Used for the demo and for tests.
export function open() {
  const D = new Map(), W = new Map(); let n = 0, cb0;
  const copy = x => x == null ? null : JSON.parse(JSON.stringify(x));
  const read = p => D.has(p) ? { ...copy(D.get(p)), id: p.split('/').pop() } : null;
  const fire = p => (W.get(p) || []).forEach(cb => setTimeout(() => cb(read(p), { pending: false, offline: false })));
  const test = (v, op, x) => op === '==' ? v === x : op === '>=' ? v >= x : op === '<=' ? v <= x : op === '<' ? v < x : op === '>' ? v > x : op === 'in' ? x.includes(v) : (v || []).includes(x);
  const S = {
    demo: true, user: null, D,
    onUser: cb => { cb0 = cb; setTimeout(() => cb(S.user)); },
    signIn: async (u = { uid: 'me', name: 'Demo Player', photo: '', email: '' }) => { S.user = u; cb0 && cb0(u); },
    signOut: async () => { S.user = null; cb0 && cb0(null); },
    id: () => 'd' + (++n) + Math.random().toString(36).slice(2, 8),
    get: async p => read(p),
    list: async (c, q = {}) => {
      let r = [...D.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1).map(read);
      for (const [f, op, x] of q.where || []) r = r.filter(d => f in d && test(d[f], op, x));
      if (q.order) { const [f, dir] = q.order; r.sort((a, b) => (a[f] > b[f] ? 1 : a[f] < b[f] ? -1 : 0) * (dir === 'desc' ? -1 : 1)); }
      return r.slice(0, q.limit || 50);
    },
    watch: (p, cb) => { if (!W.has(p)) W.set(p, new Set()); W.get(p).add(cb); setTimeout(() => cb(read(p), {})); return () => W.get(p).delete(cb); },
    write: async ops => { for (const [op, p, d] of ops) { if (op === 'del') D.delete(p); else if (op === 'set') D.set(p, copy(d)); else { if (!D.has(p)) throw Error('missing ' + p); D.set(p, { ...D.get(p), ...copy(d) }); } } ops.forEach(o => fire(o[1])); }
  };
  seed(S.D); return S;
}
const pad = x => String(x).padStart(2, '0');
export const stamp = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
function seed(D) {
  let s = 11; const rnd = k => (s = (s * 16807) % 2147483647) % k;
  const N = ['Aarav Reddy', 'Imran Shaikh', 'Kiran Goud', 'Manoj Yadav', 'Sai Teja', 'Rohit Naik', 'Faizan Ali', 'Naveen Rao', 'Arjun Singh', 'Suresh Babu', 'Vikas Patil', 'Deepak Nair', 'Joseph Mathew', 'Harsh Mehta', 'Ganesh Pawar', 'Ravi Teja', 'Prakash Das', 'Yusuf Khan', 'Anil Kumar', 'Karthik Iyer', 'Mohit Sharma', 'Tarun Varma', 'Bala Murugan', 'Nitin Joshi', 'Sandeep Gill', 'Raju Bhai', 'Akash Verma', 'Dinesh Lal'];
  const T = [['Golconda Strikers', 0], ['Charminar Chargers', 7], ['Musi Riders', 14], ['Banjara Blasters', 21]].map(([name, o], i) => {
    const players = N.slice(o, o + 7).map((x, j) => ({ id: i === 0 && j === 4 ? 'me' : 'u' + (o + j), uid: i === 0 && j === 4 ? 'me' : 'u' + (o + j), name: x }));
    D.set('teams/t' + i, { sport: 'cricket', owner: i === 0 ? 'me' : 'u' + o, name, city: 'Hyderabad', cityKey: 'hyderabad', players, uids: players.map(p => p.uid) });
    return { id: 't' + i, name, players };
  });
  N.forEach((x, i) => D.set('users/' + (i === 4 ? 'me' : 'u' + i), { name: x, nameKey: x.toLowerCase(), city: i % 4 === 3 ? 'Warangal' : 'Hyderabad', cityKey: i % 4 === 3 ? 'warangal' : 'hyderabad', role: ['Batter', 'Bowler', 'All-rounder', 'Wicketkeeper'][i % 4], bat: i % 5 ? 'Right hand' : 'Left hand', bowl: ['Pace', 'Spin', 'Medium', 'Does not bowl'][i % 4], photo: '', sports: [['cricket', 'football'], ['cricket', 'kabaddi'], ['badminton', 'cricket'], ['volleyball', 'cricket']][i % 4] }));
  const near = (id, x) => D.set('near/' + id, { owner: id, adult: true, ex: true, photo: '', city: 'Hyderabad', ...x, cell: Math.floor(x.la * 5) + '_' + Math.floor(x.lo * 5) });
  [0, 1, 2, 5, 6, 8, 9, 12, 14, 16, 20].forEach((i, j) => { const u = D.get('users/u' + i); near('u' + i, { name: u.name, sports: u.sports, city: 'Hyderabad', la: 17.38 + ((j * 7) % 9 - 4) * .02, lo: 78.48 + ((j * 5) % 7 - 3) * .02 }); });
  near('t_t1', { owner: 'u7', team: 't1', name: 'Charminar Chargers', sports: ['cricket'], la: 17.36, lo: 78.48 });
  D.set('asks/u1_me', { from: 'u1', to: 'me', fromName: 'Imran Shaikh', toName: 'Sai Teja', sport: 'cricket', text: 'Hi, we need one player for Sunday morning at Parade ground. Can you join?', wa: '910000000000', status: 'sent', at: stamp(new Date()), team: 't1', teamName: 'Charminar Chargers' });
  D.set('tournaments/c1', { sport: 'cricket', owner: 'me', name: 'Tank Bund Premier Cup', city: 'Hyderabad', cityKey: 'hyderabad', start: stamp(new Date(Date.now() - 6 * 864e5)).slice(0, 10), overs: 4, ball: 'tennis', teams: T.map(t => ({ id: t.id, name: t.name })), info: 'Evening matches under lights. 4 overs a side.' });
  const mk = (id, a, b, days, stop, tid, stage) => {
    const at = stamp(new Date(Date.now() + days * 864e5)), A = T[a], B = T[b];
    let m = { rules: { ...newRules(4), perBowler: 1 }, squads: [A.players, B.players].map(q => q.map(p => ({ id: p.id, name: p.name }))), first: rnd(2), ev: [], end: [false, false], cur: { s: '', n: '', bw: '' } };
    if (stop >= 0) for (let g = 0; g < stop; g++) {
      if (state(m).done1) break;
      if (!m.cur.s) m = setCur(m, { s: canBat(m)[0].id }); if (!m.cur.n) m = setCur(m, { n: canBat(m)[0].id }); if (!m.cur.bw) { const c = canBowl(m); m = setCur(m, { bw: c[rnd(c.length)].id }); }
      const c = rnd(20), free = state(m).I.free;
      m = addBall(m, c < 5 ? { r: 0 } : c < 10 ? { r: 1 } : c < 12 ? { r: 2 } : c < 15 ? { r: 4 } : c < 16 ? { r: 6 } : c === 16 ? { k: 'wd', r: 0 } : c === 17 ? { k: 'lb', r: 1 } : free ? { r: 1 } : c === 18 ? { w: { how: 'caught', f: m.squads[state(m).I.field][rnd(7)].id } } : { w: { how: 'bowled' } });
    }
    const base = { sport: 'cricket', sa: 'cricket|' + at, sf: 'cricket|hyderabad|' + at, owner: 'me', ownerName: 'Sai Teja', scorers: [], teams: [A, B].map(t => ({ id: t.id, name: t.name })), teamIds: [A.id, B.id], tid: tid || '', tname: tid ? 'Tank Bund Premier Cup' : '', stage: stage || 'friendly', overs: 4, ball: 'tennis', city: 'Hyderabad', cityKey: 'hyderabad', ground: ['Tank Bund ground', 'Parade ground', 'LB Nagar maidan'][rnd(3)], at, feed: 'hyderabad|' + at, uids: [...A.players, ...B.players].map(p => p.uid) };
    if (stop < 0) return D.set('matches/' + id, { ...base, status: 'upcoming' });
    D.set('matches/' + id, { ...base, ...summary(m) });
    D.set('matches/' + id + '/data/score', { ...m, toss: { won: m.first, chose: 'bat' }, by: '' });
  };
  const Q = {}; for (const [sport, names, size] of [['football', ['Malakpet FC', 'Old City United'], 7], ['kabaddi', ['Musi Bulls', 'Jubilee Raiders'], 7], ['badminton', ['Sai Teja', 'Imran Shaikh'], 1], ['volleyball', ['Shamshabad Smashers', 'Uppal Spikers'], 6]])
    Q[sport] = names.map((name, j) => { const o = j ? 14 : 0, id = sport + j, players = (size === 1 ? [j ? 1 : 4] : Array.from({ length: size }, (_, i) => o + i)).map(i => ({ id: i === 4 ? 'me' : 'u' + i, uid: i === 4 ? 'me' : 'u' + i, name: N[i] })); D.set('teams/' + id, { sport, owner: j ? 'u' + o : 'me', name, city: 'Hyderabad', cityKey: 'hyderabad', players, uids: players.map(p => p.uid) }); return { id, name, players }; });
  const mx = (id, sport, days, stop, fin) => {
    const at = stamp(new Date(Date.now() + days * 864e5)), T2 = Q[sport], s0 = X.SPORTS[sport]; let sc = { sport, rules: X.rulesFor(sport), squads: T2.map(t => t.players.map(p => ({ id: p.id, name: p.name }))), ev: [], clock: { run: false, acc: 0, from: 0 } };
    for (let i = 0; i < stop; i++) { if (X.play(sc).done) break; const t = rnd(9) < 5 ? 0 : 1; if (s0.kind === 'sets') sc = X.score(sc, t, 1); else { if (i === Math.floor(stop / 2)) sc = X.nextPart(sc); const a = s0.acts[rnd(s0.acts.length)], q = sc.squads[a[3] === 'other' ? 1 - t : t]; sc = X.score(sc, t, a[0], a[3] === 'team' ? '' : q[rnd(q.length)].id, 3 + Math.floor(i * 40 / stop)); } }
    if (fin) sc.fin = true; else if (s0.kind === 'points') sc.clock = { run: true, acc: 0, from: Date.now() - 7 * 6e4 };
    const base = { sport, sa: sport + '|' + at, sf: sport + '|hyderabad|' + at, owner: 'me', ownerName: 'Sai Teja', scorers: [], teams: T2.map(t => ({ id: t.id, name: t.name })), teamIds: T2.map(t => t.id), tid: '', tname: '', stage: 'friendly', overs: 0, ball: '', rules: sc.rules, city: 'Hyderabad', cityKey: 'hyderabad', ground: ['Gymkhana ground', 'Lal Bahadur stadium', 'Colony court'][rnd(3)], at, feed: 'hyderabad|' + at, uids: [...new Set(T2.flatMap(t => t.players.map(p => p.uid)))] };
    if (stop < 0) return D.set('matches/' + id, { ...base, status: 'upcoming' });
    D.set('matches/' + id, { ...base, ...X.summaryOf(sc) }); D.set('matches/' + id + '/data/score', { ...sc, by: '' });
  };
  mx('fb1', 'football', 0, 4); mx('kb1', 'kabaddi', -1, 34, true); mx('bd1', 'badminton', -.01, 48); mx('bd2', 'badminton', -2, 400); mx('vb1', 'volleyball', .3, -1); mx('fb2', 'football', -3, 5, true);
  mk('m1', 0, 1, -5, 200, 'c1', 'league'); mk('m2', 2, 3, -4, 200, 'c1', 'league'); mk('m3', 0, 2, -3, 200, 'c1', 'league'); mk('m4', 1, 3, -2, 200, 'c1', 'league'); mk('m5', 3, 0, -1, 200, 'c1', 'league');
  mk('live1', 1, 2, 0, 34, 'c1', 'league'); mk('live2', 0, 3, -.02, 15); mk('up1', 0, 1, .2, -1, 'c1', 'knockout'); mk('up2', 2, 0, 1.1, -1);
}
// The small public line for lists. Written at wickets, over ends and results.
export function summary(m) {
  const s = state(m), one = I => ({ r: I.r, w: I.w, b: I.b, all: I.w >= I.maxW }), sum = [null, null]; sum[s.a.bat] = one(s.a); sum[s.b.bat] = one(s.b);
  const o = { status: s.done1 ? 'done' : 'live', sum, first: m.first, inn: s.i, upd: Date.now() };
  if (s.done1) { const perf = performance(m); Object.assign(o, { win: s.result.win, text: s.result.text, perf, pom: best(m, perf) }); o.pomName = (perf[o.pom] || {}).n || ''; }
  return o;
}
