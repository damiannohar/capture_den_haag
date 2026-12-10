// Koppeling met Firebase (database + inloggen). De rest van de site praat alleen met deze functies.
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot, collection, query, where } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

export const configured = !String(firebaseConfig.apiKey).startsWith('VUL');
let db = null, auth = null;
if (configured) { const app = initializeApp(firebaseConfig); db = getFirestore(app); auth = getAuth(app); }

const ref = p => doc(db, ...p.split('/'));
const snap = s => ({ exists: s.exists(), id: s.id, data: () => s.data() });

export const onUser = cb => configured ? onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, anonymous: u.isAnonymous, email: u.email } : null)) : cb(null);
export const signInAnon = () => signInAnonymously(auth);
export const signInInstructor = (email, pw) => signInWithEmailAndPassword(auth, email, pw);
export const logout = () => signOut(auth);
export async function isInstructor(uid) { try { return (await getDoc(ref('instructors/' + uid))).exists(); } catch (e) { return false; } }

export const dget = async p => snap(await getDoc(ref(p)));
export const dset = (p, v) => setDoc(ref(p), v);
export const dupdate = (p, v) => updateDoc(ref(p), v);
export const watchDoc = (p, cb, err) => onSnapshot(ref(p), s => cb(snap(s)), err);
// watchColl('games', ['createdBy','==',uid], cb) of watchColl('games/ABCDE/subs', null, cb)
export function watchColl(p, w, cb, err) {
  const c = collection(db, ...p.split('/'));
  return onSnapshot(w ? query(c, where(...w)) : c, s => cb(s.docs.map(d => ({ ...d.data(), _id: d.id }))), err);
}
