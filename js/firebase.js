// Firebase setup. The only module that talks to the Firebase SDK directly.
// The web API key below is public by design: access is enforced by Firebase Auth
// and the Firestore security rules (only signed-in team accounts can read or write).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { initializeAuth, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, collection, doc, setDoc, deleteDoc, getDoc, onSnapshot, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCp_TJune-tTZlPIUSXHv1PnGp79GfSYmI",
  authDomain: "founders-room-817fe.firebaseapp.com",
  projectId: "founders-room-817fe",
  storageBucket: "founders-room-817fe.firebasestorage.app",
  messagingSenderId: "873068750386",
  appId: "1:873068750386:web:10c4c38218e5bb67ff3e2b"
};

const app = initializeApp(firebaseConfig);

// Email/password only, kept signed in on this device. No popup/redirect resolver:
// we never use social sign-in, so no third-party iframe is loaded.
export const auth = initializeAuth(app, { persistence: browserLocalPersistence });

// Offline cache when the browser supports it (IndexedDB); otherwise memory only.
function createDb() {
  try { return initializeFirestore(app, { localCache: persistentLocalCache() }); }
  catch (e) { return initializeFirestore(app, {}); }
}
export const fdb = createDb();

export { onAuthStateChanged, signInWithEmailAndPassword, signOut, collection, doc, setDoc, deleteDoc, getDoc, onSnapshot, writeBatch };
