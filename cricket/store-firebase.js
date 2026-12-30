const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
export async function open(config) {
  const [A, U, F] = await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-auth.js'), import(V + 'firebase-firestore.js')]);
  const app = A.initializeApp(config), auth = U.getAuth(app);
  // keeps working on a ground with weak internet: balls are saved on the phone and sent later
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }), ignoreUndefinedProperties: true });
  const ref = p => F.doc(db, p), out = s => s.exists() ? { id: s.id, ...s.data() } : null;
  const S = {
    demo: false, user: null,
    onUser: cb => U.onAuthStateChanged(auth, u => { S.user = u && { uid: u.uid, name: u.displayName || '', photo: u.photoURL || '', email: (u.emailVerified && u.email) || '' }; cb(S.user); }),
    signIn: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()),
    signOut: () => U.signOut(auth),
    id: () => F.doc(F.collection(db, 'x')).id,
    get: async p => out(await F.getDoc(ref(p))),
    list: async (c, q = {}) => {
      const parts = (q.where || []).map(w => F.where(...w));
      if (q.order) parts.push(F.orderBy(...q.order));
      parts.push(F.limit(q.limit || 50));
      return (await F.getDocs(F.query(F.collection(db, c), ...parts))).docs.map(out);
    },
    watch: (p, cb, bad) => F.onSnapshot(ref(p), { includeMetadataChanges: true }, s => cb(out(s), { pending: s.metadata.hasPendingWrites, offline: s.metadata.fromCache }), bad || (() => {})),
    write: ops => { const b = F.writeBatch(db); for (const [op, p, d] of ops) op === 'set' ? b.set(ref(p), d) : op === 'update' ? b.update(ref(p), d) : b.delete(ref(p)); return b.commit(); }
  };
  return S;
}
