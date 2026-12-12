// Test stub for Firebase Auth: always signed in as a fake user (uid from window.__uid, default "test-user").
export const browserLocalPersistence = {};
export const initializeAuth = () => ({});
export const onAuthStateChanged = (auth, cb) => { setTimeout(() => { auth.currentUser = { uid: window.__uid || "test-user" }; cb(auth.currentUser); }, 30); return () => {}; };
export const sendPasswordResetEmail = async () => {};
export const signInWithEmailAndPassword = async () => ({});
export const signOut = async () => { window.__signedOut = true; };
