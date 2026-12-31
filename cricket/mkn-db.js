// MKN Gully Cric database (Firebase). Same questions and answers as the old Google Sheet server, so the app itself did not change.
import { FIREBASE, ADMIN, OWNER, OLD } from './mkn-config.js?4';
const V = 'https://www.gstatic.com/firebasejs/13.5.1/', ROLES = ['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'];
const fail = (msg, code) => { throw Object.assign(new Error(msg), { code }); };
export async function open(changed) {
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(x => import(V + 'firebase-' + x + '.js')));
  const app = A.initializeApp(FIREBASE, 'mkn'), auth = U.getAuth(app), db = F.getFirestore(app);
  const doc = (c, id) => F.doc(db, c, id);
  let user = null, role = 'viewer', stop = [], priv = Promise.resolve(), n = 0;
  const parts = new Map(), regs = new Map(), phones = new Map(), regPhones = new Map();
  const listen = (c, map) => { let off; const p = new Promise((ok, no) => { off = F.onSnapshot(F.collection(db, c), s => {
    s.docChanges().forEach(x => { const d = x.doc.data(), o = map.get(x.doc.id); if (x.type === 'removed') map.delete(x.doc.id); else if (!o || !(o.rev > d.rev)) map.set(x.doc.id, d); });
    if (!s.metadata.fromCache) ok(); changed();
  }, no); }); p.catch(() => {}); return [p, () => off()]; };
  let pub; const start = () => pub = pub || (() => { const a = listen('parts', parts), b = listen('regs', regs); const p = Promise.all([a[0], b[0]]); p.catch(() => { pub = null; }); return p; })();
  const check = u => { const my = ++n; stop.forEach(f => f()); stop = []; phones.clear(); regPhones.clear(); user = u; role = 'viewer';
    priv = (async () => { if (!u) return; const mail = (u.email || '').toLowerCase(); let r = 'viewer';
      if (mail === OWNER) { if ((await F.getDoc(doc('owner', 'admin')).catch(() => null))?.data()?.uid === u.uid) r = 'admin'; } else if (!u.emailVerified) return; else if (mail === ADMIN) r = 'admin'; else if ((await F.getDoc(doc('scorers', mail)).catch(() => null))?.exists()) r = 'scorer';
      if (my !== n) return; if (r === 'admin') { const a = listen('phones', phones), b = listen('regPhones', regPhones); stop = [a[1], b[1]]; await Promise.all([a[0], b[0]]); } if (my === n) role = r; })();
    return priv.catch(() => {}).then(changed); };
  const authReady = new Promise(ok => U.onAuthStateChanged(auth, u => { check(u).then(ok); }));
  const old = async b => { const d = JSON.parse(await (await fetch(OLD, { method: 'POST', body: JSON.stringify(b) })).text()); if (d.error) fail(d.error, d.code); return d; };
  const tours = () => [...parts].filter(([k]) => k[0] === 'T').sort((a, b) => a[1].n - b[1].n).map(([k]) => k.slice(2)), empty = () => !tours().length;
  const get = k => { const d = parts.get(k); return d ? JSON.parse(d.j) : k[0] === 'L' ? null : k[0] === 'T' ? { name: '', names: [], fx: [] } : []; };
  const pid = (id, r) => id + '-' + r.at.toString(36), regsOf = t => [...regs].filter(([, r]) => r.t === t).sort((a, b) => a[1].at - b[1].at);
  const players = t => { const m = role === 'admin' && phones.get(t), ph = m ? JSON.parse(m.j) : {};
    return [...get('P_' + t).map(p => ({ ...p, phone: ph[p.id] || '' })), ...regsOf(t).map(([id, r]) => ({ id: pid(id, r), name: r.name, phone: (role === 'admin' && regPhones.get(id)?.p) || '', role: ROLES.includes(r.role) ? r.role : 'Not known', skill: 3, ...(r.team >= 0 && r.team < get('T_' + t).names.length ? { team: r.team } : {}) }))]; };
  const rev = k => { const r = parts.get(k)?.rev || 0; if (k[0] !== 'P') return r; const t = k.slice(2); return [r, role === 'admin' ? 'a' + (phones.get(t)?.rev || 0) : '', ...regsOf(t).map(([id, x]) => id + x.at + (regPhones.has(id) ? 'p' : ''))].join(); };
  async function save(ops) {
    if (role === 'viewer') fail('Not allowed', 403);
    const admin = role === 'admin', stale = [], now = Date.now();
    const done = await F.runTransaction(db, async tx => {
      stale.length = 0; const cur = {}, ph = {}, next = {}, nextPh = {}, gone = [], dropRegs = new Set();
      const read = async k => k in cur ? cur[k] : cur[k] = (s => s.exists() ? s.data() : null)(await tx.get(doc('parts', k)));
      for (const o of ops) { if (!/^[a-z0-9]{1,20}$/.test(o.id)) fail('Bad data', 400); if (o.op !== 'M' && o.op !== 'L' && !admin) fail('Not allowed', 403);
        await read('T_' + o.id); if ('TPML'.includes(o.op)) await read(o.op + '_' + o.id); if (o.op === 'add') for (const k of 'PML') await read(k + '_' + o.id);
        if (admin && !(o.id in ph)) { const s = await tx.get(doc('phones', o.id)); ph[o.id] = s.exists() ? s.data() : null; } }
      const val = k => k in next ? next[k] : cur[k] ? JSON.parse(cur[k].j) : null;
      const putPlayers = (id, l) => { next['P_' + id] = l.map(p => ({ ...p, phone: '' })); nextPh[id] = Object.fromEntries(l.filter(p => p.phone).map(p => [p.id, String(p.phone).slice(0, 20)])); };
      for (const o of ops) { const id = o.id, k = o.op + '_' + id;
        if (o.op === 'add') { next['T_' + id] = { name: o.name, names: o.names || [], fx: o.fx || [] }; putPlayers(id, o.players || []); next['M_' + id] = o.matches || []; next['L_' + id] = o.live || null; continue; }
        if (!cur['T_' + id]) { if (o.op === 'del') continue; fail('stale', 409); }
        if (o.op === 'del') { gone.push(id); continue; }
        if (o.op === 'P') { if (o.base !== rev(k)) stale.push('P:' + id); const m = ph[id] ? JSON.parse(ph[id].j) : {}, up = new Map((o.up || []).map(x => [x.id, x])), del = new Set(o.del || []);
          for (const [r, x] of regsOf(id)) if (up.has(pid(r, x)) || del.has(pid(r, x))) dropRegs.add(r);
          const l = (val(k) || []).map(p => ({ ...p, phone: m[p.id] || '' })).filter(p => !del.has(p.id)).map(p => { const y = up.get(p.id) || p; up.delete(p.id); return y; }); putPlayers(id, [...l, ...up.values()]); continue; }
        const moved = o.base !== (cur[k]?.rev || 0);
        if (o.op === 'T') { if (moved && cur[k].j !== JSON.stringify(o.data)) fail('stale', 409); next[k] = o.data; }
        else if (o.op === 'L') { const a = val(k), b = o.data || null; if (moved && !(!a ? !b : b && a.id === b.id && JSON.stringify(a.ev) === JSON.stringify(b.ev.slice(0, a.ev.length)))) fail('stale', 409); next[k] = b; }
        else if (o.op === 'M') { if (moved) stale.push('M:' + id); const up = new Map((o.up || []).map(x => [x.id, x])), del = new Set(o.del || []); next[k] = [...(val(k) || []).filter(x => !del.has(x.id)).map(x => { const y = up.get(x.id) || x; up.delete(x.id); return y; }), ...up.values()]; }
        else fail('Bad data', 400); }
      const out = {}, outPh = {}; let i = 0;
      for (const k in next) { if (gone.includes(k.slice(2))) continue; const j = JSON.stringify(next[k]); if (new Blob([j]).size > 9e5) fail('Too many photos in this tournament. Remove some.', 400);
        const d = { rev: Math.max(now, (cur[k]?.rev || 0) + 1), j }; if (k[0] === 'T') d.n = cur[k]?.n ?? (k === 'T_home' ? 0 : now + i++); tx.set(doc('parts', k), d); out[k] = d; }
      for (const id in nextPh) if (!gone.includes(id)) tx.set(doc('phones', id), outPh[id] = { rev: Math.max(now, (ph[id]?.rev || 0) + 1), j: JSON.stringify(nextPh[id]) });
      for (const id of gone) { for (const k of 'TPML') tx.delete(doc('parts', k + '_' + id)); tx.delete(doc('phones', id)); regsOf(id).forEach(([r]) => dropRegs.add(r)); }
      for (const r of dropRegs) { tx.delete(doc('regs', r)); tx.delete(doc('regPhones', r)); }
      return { out, outPh, gone, dropRegs };
    });
    for (const k in done.out) parts.set(k, done.out[k]); for (const id in done.outPh) phones.set(id, done.outPh[id]);
    done.gone.forEach(id => { for (const k of 'TPML') parts.delete(k + '_' + id); phones.delete(id); }); done.dropRegs.forEach(r => { regs.delete(r); regPhones.delete(r); });
    return { ok: true, stale, revs: Object.fromEntries(Object.keys(done.out).map(k => [k[0] + ':' + k.slice(2), rev(k)])) };
  }
  async function register(q) {
    if (empty()) return old({ ...q, key: '' }); if (!user) fail('Sign in with Google first', 401);
    const cut = (v, m) => [...String(v || '').trim()].slice(0, m).join(''), name = cut(q.name, 40).replace(/^[=\s]+/, ''), t = String(q.tour || '');
    if (!name) fail('Type your name', 400); if (t === 'home' || !parts.has('T_' + t)) fail('Tournament not found', 400);
    const l = players(t); if (l.length >= 500) fail('Registration is full', 400); if (l.some(p => p.name.toLowerCase() === name.toLowerCase())) fail('This name is already registered. Add your surname.', 400);
    let i = 0; while (i < 10 && regs.has(user.uid + '_' + i)) i++; if (i > 9) fail('You can register 10 players. Ask the admin to add more.', 400);
    const b = F.writeBatch(db), id = user.uid + '_' + i, r = { t, i, at: Date.now(), name, role: ROLES.includes(q.role) ? q.role : 'Not known', team: q.team === '' || q.team == null ? -1 : +q.team };
    b.set(doc('regs', id), r); b.set(doc('regPhones', id), { i, p: cut(q.phone, 15) }); await b.commit(); regs.set(id, r); return { ok: true };
  }
  async function handle(q) {
    await start(); await authReady; await priv.catch(() => {});
    if (q.a === 'get') { if (empty()) return { ...(await old({ a: 'get', have: q.have || {} })), role: 'viewer' }; const out = {}, order = tours(); for (const t of order) for (const k of 'TPML') { const r = rev(k + '_' + t); if ((q.have || {})[k + ':' + t] !== r) out[k + ':' + t] = { rev: r, d: k === 'P' ? players(t) : get(k + '_' + t) }; } return { role, order, parts: out }; }
    if (q.a === 'tours') return empty() ? { ...(await old({ a: 'tours' })), old: true } : { tours: tours().filter(t => t !== 'home').map(t => ({ id: t, name: get('T_' + t).name, teams: get('T_' + t).names })) };
    if (q.a === 'register') return register(q); if (q.a === 'save') return save(q.ops || []);
    fail('Not allowed', 403);
  }
  return {
    api: q => handle(q).catch(e => { if (typeof e.code === 'number') throw e; console.error(e); const c = String(e.code || ''); fail(c.includes('permission-denied') ? 'You do not have permission for this.' : c.includes('resource-exhausted') ? 'The app is very busy today. Trying again.' : 'No connection. Trying again.', c.includes('permission-denied') ? 403 : 500); }),
    user: () => user, login: async () => { if (user && role !== 'viewer') return role; await U.signInWithPopup(auth, Object.assign(new U.GoogleAuthProvider(), {})); await new Promise(r => setTimeout(r)); await priv.catch(() => {}); return role; }, signedIn: async () => { await authReady; await priv.catch(() => {}); return role; },
    // the admin password lives in Firebase. It opens the same admin account as Google sign in.
    // The first password typed on the ?start=1 link makes the owner account. It can change nothing until its id is put in owner/admin from the Firebase console.
    loginPw: async (pw, make) => { const no = e => { if (!/invalid-credential|wrong-password|user-not-found|invalid-login/.test(e.code)) throw e; };
      let u = await U.signInWithEmailAndPassword(auth, OWNER, pw).catch(no); if (!u) u = await U.signInWithEmailAndPassword(auth, ADMIN, pw).catch(no);
      if (!u) { if (!make) fail('Wrong password', 401); await U.createUserWithEmailAndPassword(auth, OWNER, pw); await U.signOut(auth); return 'new'; }
      await check(u.user); if (role !== 'admin') { await U.signOut(auth); return 'wait'; } return role; },
    setPw: async pw => { if (role !== 'admin') fail('Not allowed', 403); const go = () => auth.currentUser.email === OWNER || auth.currentUser.providerData.some(p => p.providerId === 'password') ? U.updatePassword(auth.currentUser, pw) : U.linkWithCredential(auth.currentUser, U.EmailAuthProvider.credential(ADMIN, pw));
      try { await go(); } catch (e) { if (e.code !== 'auth/requires-recent-login' || auth.currentUser.email === OWNER) throw e; await U.reauthenticateWithPopup(auth.currentUser, new U.GoogleAuthProvider()); await go(); } },
    logout: () => U.signOut(auth),
    needsImport: async () => { await start(); await priv; return role === 'admin' && empty(); },
    // copies everything from the Google Sheet once. The sheet itself is not changed.
    importOld: async key => { const d = await old({ a: 'get', have: {}, key }); if (key && d.role !== 'admin') fail('Wrong password', 403); if (!empty()) return 0; const b = F.writeBatch(db), at = Date.now(); let c = 0;
      d.order.forEach((t, i) => { const g = k => d.parts[k + ':' + t].d, P = g('P'); c += P.length; b.set(doc('parts', 'T_' + t), { rev: at, n: t === 'home' ? 0 : at + i, j: JSON.stringify(g('T')) }); b.set(doc('parts', 'P_' + t), { rev: at, j: JSON.stringify(P.map(p => ({ ...p, phone: '' }))) }); b.set(doc('parts', 'M_' + t), { rev: at, j: JSON.stringify(g('M')) }); b.set(doc('parts', 'L_' + t), { rev: at, j: JSON.stringify(g('L')) }); b.set(doc('phones', t), { rev: at, j: JSON.stringify(Object.fromEntries(P.filter(p => p.phone).map(p => [p.id, p.phone]))) }); });
      await b.commit(); return c; },
    scorers: async () => (await F.getDocs(F.collection(db, 'scorers'))).docs.map(d => d.id),
    addScorer: m => F.setDoc(doc('scorers', m), { ok: true }), dropScorer: m => F.deleteDoc(doc('scorers', m))
  };
}
