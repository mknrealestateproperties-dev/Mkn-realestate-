// Cricket scoring engine. Pure functions: every screen is worked out from the list of balls, so undo is always exact.
export const HOW = { bowled: 'Bowled', caught: 'Caught', lbw: 'LBW', stumped: 'Stumped', hit: 'Hit wicket', runout: 'Run out', retired: 'Retired out' };
const BOWLER_WICKET = ['bowled', 'caught', 'lbw', 'stumped', 'hit'];
export const legal = e => !e.k || e.k === 'b' || e.k === 'lb';
export const overs = b => Math.floor(b / 6) + '.' + (b % 6);
export const maxPerBowler = o => Math.max(1, Math.ceil(o / 5));

export function newRules(o = 6) {
  return { overs: o, perBowler: maxPerBowler(o), wide: 1, noball: 1, freeHit: true, lastMan: false };
}
// match: { rules, squads:[[{id,name}],[...]], first:0|1 (side batting first), ev:[...], end:[bool,bool], cur:{s,n,bw} }
export function innings(m, i) {
  const bat = i ? 1 - m.first : m.first, field = 1 - bat, R = m.rules;
  const I = { bat, field, r: 0, w: 0, b: 0, ex: { wd: 0, nb: 0, b: 0, lb: 0 }, B: {}, W: {}, F: {}, fall: [], overs: [], free: false, hurt: [], out: [], ship: { r: 0, b: 0 } };
  const bt = id => I.B[id] || (I.B[id] = { r: 0, b: 0, f: 0, s: 0, out: '', no: Object.keys(I.B).length });
  const bw = id => I.W[id] || (I.W[id] = { b: 0, r: 0, w: 0, m: 0 });
  let over = null, spell = 0;
  for (const e of m.ev) {
    if (e.i !== i) continue;
    if (e.t === 'hurt') { bt(e.who).hurt = true; I.hurt.push(e.who); continue; }
    if (e.t === 'back') { I.hurt = I.hurt.filter(x => x !== e.who); bt(e.who).hurt = false; continue; }
    const S = bt(e.s), W = bw(e.bw); if (e.n) bt(e.n);
    if (!over) { over = { bw: e.bw, balls: [], r: 0, w: 0 }; I.overs.push(over); spell = W.r; }
    const extra = e.k === 'wd' ? R.wide : e.k === 'nb' ? R.noball : 0, total = e.r + extra;
    I.r += total; over.r += total; I.ship.r += total;
    if (e.k === 'wd') I.ex.wd += total; else if (e.k === 'nb') I.ex.nb += extra; else if (e.k) I.ex[e.k] += e.r;
    if (e.k !== 'wd') { S.b++; I.ship.b++; }
    if (!e.k || e.k === 'nb') { S.r += e.r; if (e.r === 4 && !e.ran) S.f++; if (e.r === 6 && !e.ran) S.s++; }
    if (e.k !== 'b' && e.k !== 'lb') W.r += total;
    if (legal(e)) { I.b++; W.b++; }
    I.free = e.k === 'nb' ? R.freeHit : e.k === 'wd' ? I.free : false;
    if (e.w) {
      const o = bt(e.w.who); o.out = e.w.how; o.by = e.bw; o.fd = e.w.f || '';
      I.w++; over.w++; I.out.push(e.w.who); I.fall.push({ who: e.w.who, r: I.r, w: I.w, b: I.b }); I.ship = { r: 0, b: 0 };
      if (BOWLER_WICKET.includes(e.w.how)) W.w++;
      if (e.w.f && ['caught', 'stumped', 'runout'].includes(e.w.how)) I.F[e.w.f] = (I.F[e.w.f] || 0) + 1;
    }
    over.balls.push(ballText(e, R));
    if (legal(e) && I.b % 6 === 0) { over.done = true; if (over.bw && W.r === spell && over.balls.length === 6) W.m++; over = null; }
  }
  I.over = over;
  I.size = m.squads[bat].length;
  I.maxW = Math.max(1, R.lastMan ? I.size : I.size - 1);
  return I;
}
export function ballText(e, R) {
  const x = e.k === 'wd' ? 'Wd' : e.k === 'nb' ? 'Nb' : e.k === 'b' ? 'B' : e.k === 'lb' ? 'Lb' : '';
  if (e.w) return 'W' + (e.r ? '+' + e.r : '');
  return x ? x + (e.r || '') : String(e.r);
}
export function state(m) {
  const a = innings(m, 0), max = m.rules.overs * 6;
  const over = (I, i) => I.b >= max || I.w >= I.maxW || !!(m.end || [])[i];
  const done0 = over(a, 0), b = innings(m, 1), target = a.r + 1;
  const done1 = done0 && (b.r >= target || over(b, 1));
  const i = done0 ? 1 : 0;
  return { a, b, i, I: i ? b : a, done0, done1, target, max, need: target - b.r, left: max - b.b, result: done1 ? result(m, a, b) : null };
}
export function result(m, a, b) {
  if (b.r > a.r) { const w = b.maxW - b.w; return { win: b.bat, text: 'won by ' + w + (w === 1 ? ' wicket' : ' wickets') }; }
  if (b.r === a.r) return { win: -1, text: 'Match tied' };
  const r = a.r - b.r; return { win: a.bat, text: 'won by ' + r + (r === 1 ? ' run' : ' runs') };
}
// who can bat next / bowl next
export function canBat(m, st = state(m)) {
  const at = [m.cur.s, m.cur.n];
  return m.squads[st.I.bat].filter(p => !st.I.out.includes(p.id) && !at.includes(p.id));
}
export function canBowl(m, st = state(m)) {
  const last = [...st.I.overs].reverse().find(o => o.done), lim = m.rules.perBowler * 6;
  const all = m.squads[st.I.field].map(p => ({ ...p, balls: (st.I.W[p.id] || { b: 0 }).b }));
  let ok = all.filter(p => p.balls < lim && !(last && last.bw === p.id));
  if (!ok.length) ok = all.filter(p => !(last && last.bw === p.id)); // small side: never get stuck
  return ok.length ? ok : all;
}
// Adds one ball. Returns a new match object, or throws a message people can act on.
export function addBall(m, x) {
  const st = state(m), I = st.I, c = m.cur, alone = m.rules.lastMan && I.w === I.maxW - 1;
  if (st.done1 || (st.i === 0 && st.done0)) throw Error('This innings is over');
  if (!c.s || !c.bw || (!c.n && !alone)) throw Error('Choose the batters and the bowler first');
  const k = x.k || '', w = x.w || null, r = +x.r || 0;
  if (w) {
    if (I.free && !['runout', 'retired'].includes(w.how)) throw Error('Free hit: only a run out counts');
    if (k === 'nb' && w.how !== 'runout') throw Error('On a no ball, only a run out counts');
    if (k === 'wd' && !['runout', 'stumped', 'hit'].includes(w.how)) throw Error('On a wide, only stumped, hit wicket or run out counts');
    if ((k === 'b' || k === 'lb') && w.how !== 'runout') throw Error('With byes, only a run out counts');
    if (w.how !== 'runout') w.who = c.s;
  }
  const e = { t: 'b', i: st.i, r, s: c.s, n: c.n || '', bw: c.bw };
  if (k) e.k = k; if (x.ran) e.ran = 1; if (w) { e.w = { how: w.how, who: w.who }; if (w.f) e.w.f = w.f; }
  let { s, n, bw } = c;
  if (r % 2 && n) [s, n] = [n, s];
  if (w) { if (s === w.who) s = ''; else if (n === w.who) n = ''; }
  const next = { ...m, ev: [...m.ev, e], cur: { s, n, bw } };
  const after = state(next), J = innings(next, st.i);
  if (legal(e) && J.b % 6 === 0) { if (next.cur.n || next.cur.s === '') next.cur = { s: n, n: s, bw: '' }; else next.cur = { s, n, bw: '' }; if (m.rules.lastMan && J.w === J.maxW - 1) next.cur = { s: s || n, n: '', bw: '' }; }
  else if (m.rules.lastMan && J.w === J.maxW - 1 && w) next.cur = { s: s || n, n: '', bw };
  if (after.i !== st.i || after.done1) next.cur = { s: '', n: '', bw: '' };
  return next;
}
export function hurt(m, who) {
  const st = state(m), c = m.cur; if (!who) throw Error('Choose the batter');
  return { ...m, ev: [...m.ev, { t: 'hurt', i: st.i, who, s: c.s, n: c.n, bw: c.bw }], cur: { ...c, s: c.s === who ? '' : c.s, n: c.n === who ? '' : c.n } };
}
export function setCur(m, part) {
  let ev = m.ev; const st = state(m);
  for (const k of ['s', 'n']) if (part[k] && st.I.hurt.includes(part[k])) ev = [...ev, { t: 'back', i: st.i, who: part[k], s: m.cur.s, n: m.cur.n, bw: m.cur.bw }];
  return { ...m, ev, cur: { ...m.cur, ...part } };
}
export function endInnings(m) { const st = state(m), end = [...(m.end || [false, false])]; end[st.i] = true; return { ...m, end, cur: { s: '', n: '', bw: '' } }; }
export function undo(m) {
  const st = state(m), end = [...(m.end || [false, false])];
  if (end[1]) { end[1] = false; return { ...m, end }; }
  if (end[0] && !m.ev.some(e => e.i === 1)) { end[0] = false; return { ...m, end }; }
  if (!m.ev.length) return m;
  const e = m.ev[m.ev.length - 1];
  return { ...m, ev: m.ev.slice(0, -1), cur: { s: e.s, n: e.n, bw: e.bw } };
}
// One line per player: used for career stats, leaderboards and player of the match
export function performance(m) {
  const st = state(m), P = {}, name = {}, side = {};
  m.squads.forEach((q, t) => q.forEach(p => { name[p.id] = p.name; side[p.id] = t; P[p.id] = { n: p.name, t, r: 0, b: 0, f: 0, s: 0, o: 0, in: 0, w: 0, rc: 0, bb: 0, m: 0, c: 0 }; }));
  for (const I of [st.a, st.b]) {
    for (const id in I.B) if (P[id]) { const x = I.B[id], p = P[id]; p.r += x.r; p.b += x.b; p.f += x.f; p.s += x.s; if (x.b || x.out || true) p.in = 1; if (x.out) p.o = 1; }
    for (const id in I.W) if (P[id]) { const x = I.W[id], p = P[id]; p.w += x.w; p.rc += x.r; p.bb += x.b; p.m += x.m; }
    for (const id in I.F) if (P[id]) P[id].c += I.F[id];
  }
  return P;
}
export function best(m, P = performance(m)) {
  const st = state(m), win = st.result ? st.result.win : -1;
  const pts = p => p.r + p.f + p.s * 2 + p.w * 22 + p.m * 8 + p.c * 8 + (p.t === win ? 8 : 0) + (p.bb >= 6 ? Math.max(-10, (8 - p.rc * 6 / p.bb) * 2) : 0);
  return Object.keys(P).sort((a, b) => pts(P[b]) - pts(P[a]))[0] || '';
}
export function career(list, id) {
  const c = { m: 0, in: 0, no: 0, r: 0, b: 0, f: 0, s: 0, hs: 0, hsNo: false, h: 0, t: 0, w: 0, rc: 0, bb: 0, bw: 0, br: 0, c: 0, pom: 0, md: 0, duck: 0, form: [] };
  for (const x of list) {
    const p = (x.perf || {})[id]; if (!p) continue;
    c.m++; if (x.pom === id) c.pom++; c.c += p.c;
    if (p.in) { c.in++; if (!p.o) c.no++; else if (!p.r) c.duck++; c.r += p.r; c.b += p.b; c.f += p.f; c.s += p.s; if (p.r > c.hs || (p.r === c.hs && !p.o)) { c.hs = p.r; c.hsNo = !p.o; } if (p.r >= 100) c.t++; else if (p.r >= 50) c.h++; }
    c.w += p.w; c.rc += p.rc; c.bb += p.bb; c.md += p.m; if (p.bb && (p.w > c.bw || (p.w === c.bw && (p.rc < c.br || !c.has)))) { c.bw = p.w; c.br = p.rc; c.has = 1; }
    c.form.push({ r: p.in ? p.r : null, no: p.in && !p.o, w: p.w, rc: p.rc, bb: p.bb, id: x.id, at: x.at });
  }
  c.avg = c.in - c.no ? (c.r / (c.in - c.no)).toFixed(1) : c.r ? '–' : '0'; c.sr = c.b ? (c.r * 100 / c.b).toFixed(0) : '0';
  c.econ = c.bb ? (c.rc * 6 / c.bb).toFixed(1) : '–'; c.bavg = c.w ? (c.rc / c.w).toFixed(1) : '–';
  return c;
}
export function table(teams, list) {
  const T = {}; teams.forEach(t => T[t.id] = { id: t.id, name: t.name, p: 0, w: 0, l: 0, d: 0, pts: 0, rf: 0, bf: 0, ra: 0, bb: 0 });
  for (const m of list) {
    if (m.status !== 'done' || m.stage === 'knockout' || !m.sum || m.off) continue;
    m.teams.forEach((t, i) => {
      const r = T[t.id]; if (!r) return; const me = m.sum[i], op = m.sum[1 - i], full = m.overs * 6;
      r.p++; r.rf += me.r; r.bf += me.all ? full : me.b; r.ra += op.r; r.bb += op.all ? full : op.b;
      if (m.win === -1) { r.d++; r.pts++; } else if (m.win === i) { r.w++; r.pts += 2; } else r.l++;
    });
  }
  return Object.values(T).map(r => ({ ...r, nrr: (r.bf ? r.rf * 6 / r.bf : 0) - (r.bb ? r.ra * 6 / r.bb : 0) })).sort((a, b) => b.pts - a.pts || b.nrr - a.nrr || a.name.localeCompare(b.name));
}
