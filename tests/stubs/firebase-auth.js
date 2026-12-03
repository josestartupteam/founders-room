// Test stub for Firebase Auth: always signed in as a fake user.
export const browserLocalPersistence = {};
export const initializeAuth = () => ({});
export const onAuthStateChanged = (auth, cb) => { setTimeout(() => cb({ uid: "test-user" }), 30); return () => {}; };
export const signInWithEmailAndPassword = async () => ({});
export const signOut = async () => { window.__signedOut = true; };
