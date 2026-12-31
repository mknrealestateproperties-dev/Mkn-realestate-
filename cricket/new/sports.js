// Every sport other than cricket. Two ways of scoring: 'points' (goals, raids, baskets) and 'sets'.
// The score is always worked out from the list of events, so undo is exact.
const P = (name, o) => ({ name, kind: 'points', win: 2, min: 1, ...o }), S = (name, o) => ({ name, kind: 'sets', win: 2, min: 1, two: true, ...o });
export const SPORTS = {
  cricket: { name: 'Cricket', kind: 'cricket', win: 2, min: 2 },
  football: P('Football', { win: 3, parts: 2, part: 'half', mins: 30, minutes: [10, 15, 20, 25, 30, 45], unit: 'Goals', shoot: 'Penalties', acts: [['goal', 'Goal', 1], ['pen', 'Penalty goal', 1], ['own', 'Own goal', 1, 'other']], cards: [['yellow', 'Yellow card'], ['red', 'Red card']] }),
  kabaddi: P('Kabaddi', { parts: 2, part: 'half', mins: 20, minutes: [10, 15, 20], unit: 'Points', shoot: 'Tie-break raids', acts: [['raid', 'Raid point', 1], ['raid2', 'Raid, 2 points', 2], ['raid3', 'Raid, 3 points', 3], ['bonus', 'Bonus point', 1], ['tackle', 'Tackle point', 1], ['super', 'Super tackle', 2], ['allout', 'All out', 2, 'team'], ['tech', 'Technical point', 1, 'team']] }),
  hockey: P('Hockey', { win: 3, parts: 4, part: 'quarter', mins: 15, minutes: [8, 10, 15], unit: 'Goals', shoot: 'Shoot-out', acts: [['goal', 'Field goal', 1], ['pc', 'Penalty corner goal', 1], ['ps', 'Penalty stroke goal', 1]], cards: [['green', 'Green card'], ['yellow', 'Yellow card'], ['red', 'Red card']] }),
  basketball: P('Basketball', { parts: 4, part: 'quarter', mins: 10, minutes: [5, 8, 10], unit: 'Points', shoot: 'Overtime', acts: [['two', '2 points', 2], ['three', '3 points', 3], ['free', 'Free throw', 1]] }),
  khokho: P('Kho kho', { parts: 4, part: 'turn', mins: 7, minutes: [5, 7, 9], unit: 'Points', shoot: 'Extra turn', acts: [['touch', 'Touch, 2 points', 2], ['one', '1 point', 1], ['dream', 'Dream run point', 1, 'team']] }),
  badminton: S('Badminton', { best: 3, to: 21, cap: 30, tos: [11, 15, 21], bests: [1, 3], set: 'game' }),
  volleyball: S('Volleyball', { best: 3, to: 25, last: 15, tos: [15, 21, 25], bests: [1, 3, 5], set: 'set' }),
  tabletennis: S('Table tennis', { best: 5, to: 11, tos: [11, 21], bests: [1, 3, 5, 7], set: 'game' }),
  throwball: S('Throwball', { best: 3, to: 25, tos: [15, 21, 25], bests: [1, 3], set: 'set' }),
  carrom: S('Carrom', { best: 3, to: 25, two: false, step: [1, 3, 5], tos: [25, 29], bests: [1, 3], set: 'game', most: 12 })
};
export const sportOf = m => SPORTS[m.sport] || SPORTS.cricket;
export const rulesFor = k => { const s = SPORTS[k]; return s.kind === 'points' ? { parts: s.parts, mins: s.mins } : { best: s.best, to: s.to }; };
export const ruleText = (k, r) => { const s = SPORTS[k]; if (s.kind === 'cricket') return r.overs + ' overs'; if (s.kind === 'points') return `${r.parts} ${s.part === 'half' ? 'halves' : s.part + 's'} of ${r.mins} minutes`; return r.best === 1 ? `one ${s.set} to ${r.to}` : `best of ${r.best} ${s.set}s to ${r.to}`; };
// sc: { sport, rules, squads, ev:[{t:side, a:action, v:points, p:player, m:minute} | {a:'part'}], fin, so:[a,b] }
export function play(sc) {
  const s = SPORTS[sc.sport], R = sc.rules; return s.kind === 'points' ? points(sc, s, R) : sets(sc, s, R);
}
function points(sc, s, R) {
  const parts = [[0, 0]]; let part = 0;
  for (const e of sc.ev) { if (e.a === 'part') { part++; parts.push([0, 0]); } else parts[part][e.t] += e.v || 0; }
  const n = [0, 1].map(i => parts.reduce((a, p) => a + p[i], 0)), so = sc.so || null, done = !!sc.fin;
  let win = n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1; if (win < 0 && so && so[0] !== so[1]) win = so[0] > so[1] ? 0 : 1;
  return { n, parts, part, lastPart: part >= R.parts - 1, done, win: done ? win : -1, lead: win, so };
}
function sets(sc, s, R) {
  const list = [[0, 0]], w = [0, 0], need = Math.ceil(R.best / 2); let done = false;
  for (const e of sc.ev) {
    if (done) break; const c = list[list.length - 1]; c[e.t] += e.v || 1;
    const to = list.length === R.best && R.best > 1 && s.last ? Math.min(s.last, R.to) : R.to, o = 1 - e.t, cap = s.cap && R.to === s.to ? s.cap : s.cap ? R.to + 9 : 0;
    if (c[e.t] >= to && (!s.two || c[e.t] - c[o] >= 2 || (cap && c[e.t] >= cap))) { w[e.t]++; if (w[e.t] === need) done = true; else list.push([0, 0]); }
  }
  if (sc.fin) done = true; const win = w[0] === w[1] ? -1 : w[0] > w[1] ? 0 : 1, c = list[list.length - 1];
  return { n: w, sets: list, now: c, set: list.length, done, win: done ? win : -1, lead: win };
}
export function score(sc, t, a, p, m) {
  const s = SPORTS[sc.sport], st = play(sc); if (st.done) throw Error('The match is over');
  if (s.kind === 'sets') return { ...sc, ev: [...sc.ev, { t, v: a || 1 }] };
  const x = [...s.acts, ...(s.cards || []).map(c => [c[0], c[1], 0])].find(y => y[0] === a); if (!x) throw Error('Unknown action');
  const e = { t, a, v: x[2] }; if (p) e.p = p; if (m != null) e.m = m; return { ...sc, ev: [...sc.ev, e] };
}
export const nextPart = sc => { if (play(sc).lastPart) throw Error('This is the last part'); return { ...sc, ev: [...sc.ev, { a: 'part' }] }; };
export const undoOne = sc => sc.so ? { ...sc, so: null, fin: false } : sc.fin ? { ...sc, fin: false } : { ...sc, ev: sc.ev.slice(0, -1) };
export function perfOf(sc) {
  const s = SPORTS[sc.sport], O = {}; sc.squads.forEach((q, t) => q.forEach(p => O[p.id] = { n: p.name, t, pt: 0 }));
  if (s.kind === 'points') for (const e of sc.ev) if (e.p && O[e.p]) { const o = O[e.p], own = (s.acts.find(a => a[0] === e.a) || [])[3] === 'other'; if (!own) o.pt += e.v || 0; o[e.a] = (o[e.a] || 0) + 1; }
  return O;
}
export function summaryOf(sc) {
  const st = play(sc), s = SPORTS[sc.sport], o = { status: st.done ? 'done' : 'live', upd: Date.now(), inn: st.part || 0 };
  o.sum = [0, 1].map(i => s.kind === 'points' ? { n: st.n[i], ...(st.so ? { so: st.so[i] } : {}) } : { n: st.n[i], g: st.sets.map(x => x[i]) });
  if (st.done) { const perf = perfOf(sc), top = Object.keys(perf).sort((a, b) => perf[b].pt - perf[a].pt)[0]; o.win = st.win; o.perf = perf; o.pom = top && perf[top].pt ? top : ''; o.pomName = o.pom ? perf[top].n : ''; o.text = st.win < 0 ? 'Match drawn' : s.kind === 'sets' ? `won ${Math.max(...st.n)}-${Math.min(...st.n)}` : st.so && st.n[0] === st.n[1] ? `won ${Math.max(...st.so)}-${Math.min(...st.so)} in ${s.shoot.toLowerCase()}` : `won ${Math.max(...st.n)}-${Math.min(...st.n)}`; }
  return o;
}
export function tally(teams, list, sport) {
  const s = SPORTS[sport], T = {}; teams.forEach(t => T[t.id] = { id: t.id, name: t.name, p: 0, w: 0, l: 0, d: 0, f: 0, a: 0, pts: 0 });
  for (const m of list) { if (m.status !== 'done' || m.stage === 'knockout' || m.off || !m.sum) continue; const tot = i => s.kind === 'sets' ? m.sum[i].g.reduce((x, y) => x + y, 0) : m.sum[i].n; m.teams.forEach((t, i) => { const r = T[t.id]; if (!r) return; r.p++; r.f += tot(i); r.a += tot(1 - i); if (m.win < 0) { r.d++; r.pts++; } else if (m.win === i) { r.w++; r.pts += s.win; } else r.l++; }); }
  return Object.values(T).map(r => ({ ...r, gd: r.f - r.a })).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.f - a.f || a.name.localeCompare(b.name));
}
export function record(list, id) {
  const c = { m: 0, w: 0, l: 0, d: 0, pt: 0, best: 0, pom: 0, x: {}, form: [] };
  for (const m of list) { const p = (m.perf || {})[id]; if (!p) continue; c.m++; if (m.win < 0) c.d++; else if (m.win === p.t) c.w++; else c.l++; c.pt += p.pt || 0; c.best = Math.max(c.best, p.pt || 0); if (m.pom === id) c.pom++; for (const k in p) if (!['n', 't', 'pt'].includes(k)) c.x[k] = (c.x[k] || 0) + p[k]; c.form.push({ id: m.id, r: p.pt || 0, w: m.win < 0 ? 'D' : m.win === p.t ? 'W' : 'L' }); }
  return c;
}
