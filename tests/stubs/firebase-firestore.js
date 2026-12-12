// Test stub for Firestore: an in-memory database with live listeners.
import { FIXTURES } from "./fixtures.js";

const db = structuredClone(FIXTURES);
const listeners = {};
let seq = 0;
window.__writes = [];

function notify(col) {
  for (const cb of listeners[col] || []) {
    cb({ docs: (db[col] || []).map(d => ({ id: d.id, data: () => { const { id, ...rest } = d; return rest; } })), metadata: { fromCache: false } });
  }
}
export const persistentLocalCache = () => ({});
export const initializeFirestore = () => ({});
export const collection = (fdb, col) => ({ col });
export const doc = (a, col, id) => (a && a.col && col === undefined) ? { col: a.col, id: "gen" + (++seq) } : { col, id };
export async function setDoc(ref, data) {
  window.__writes.push({ op: "set", col: ref.col, id: ref.id, data });
  const arr = db[ref.col] || (db[ref.col] = []);
  const i = arr.findIndex(d => d.id === ref.id);
  if (i >= 0) arr[i] = { id: ref.id, ...data }; else arr.push({ id: ref.id, ...data });
  notify(ref.col);
}
export async function deleteDoc(ref) {
  window.__writes.push({ op: "delete", col: ref.col, id: ref.id });
  db[ref.col] = (db[ref.col] || []).filter(d => d.id !== ref.id);
  notify(ref.col);
}
export async function getDoc(ref) {
  const found = (db[ref.col] || []).find(d => d.id === ref.id);
  return { exists: () => !!found, data: () => { const { id, ...rest } = found; return rest; } };
}
export function onSnapshot(ref, opts, cb) {
  (listeners[ref.col] || (listeners[ref.col] = [])).push(cb);
  setTimeout(() => notify(ref.col), 20);
  return () => { listeners[ref.col] = listeners[ref.col].filter(x => x !== cb); };
}
