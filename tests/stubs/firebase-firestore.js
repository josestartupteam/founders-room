// Test stub for Firestore: an in-memory database with live listeners (collections, simple
// equality queries and single documents) and write batches. It does not enforce the security
// rules; those are tested against the emulator in tests/rules.test.mjs.
import { FIXTURES } from "./fixtures.js";

const db = structuredClone(FIXTURES);
const listeners = [];
let seq = 0;
window.__writes = [];

const strip = d => { const { id, ...rest } = d; return rest; };
const matches = (d, conds) => conds.every(c => c.op === "==" && d[c.field] === c.value);
function deliver(l) {
  const arr = db[l.ref.col] || [];
  if (l.ref.id) {
    const found = arr.find(d => d.id === l.ref.id);
    l.cb({ id: l.ref.id, exists: () => !!found, data: () => found ? strip(found) : undefined, metadata: { fromCache: false } });
  } else {
    const docs = arr.filter(d => matches(d, l.ref.conds || []));
    l.cb({ docs: docs.map(d => ({ id: d.id, data: () => strip(d) })), metadata: { fromCache: false } });
  }
}
function notify(col) { for (const l of listeners.filter(x => x.ref.col === col)) deliver(l); }

export const persistentLocalCache = () => ({});
export const initializeFirestore = () => ({});
export const collection = (fdb, col) => ({ col });
export const doc = (a, col, id) => (a && a.col && col === undefined) ? { col: a.col, id: "gen" + (++seq) } : { col, id };
export const where = (field, op, value) => ({ field, op, value });
export const query = (ref, ...conds) => ({ col: ref.col, conds });

function put(ref, data) {
  window.__writes.push({ op: "set", col: ref.col, id: ref.id, data });
  const arr = db[ref.col] || (db[ref.col] = []);
  const i = arr.findIndex(d => d.id === ref.id);
  if (i >= 0) arr[i] = { id: ref.id, ...data }; else arr.push({ id: ref.id, ...data });
}
function drop(ref) {
  window.__writes.push({ op: "delete", col: ref.col, id: ref.id });
  db[ref.col] = (db[ref.col] || []).filter(d => d.id !== ref.id);
}
export async function setDoc(ref, data) { put(ref, data); notify(ref.col); }
export async function deleteDoc(ref) { drop(ref); notify(ref.col); }
export function writeBatch() {
  const ops = [];
  return {
    set(ref, data) { ops.push(() => put(ref, data)); },
    delete(ref) { ops.push(() => drop(ref)); },
    async commit() {
      window.__writes.push({ op: "batch", size: ops.length });
      ops.forEach(f => f());
      new Set(window.__writes.slice(-ops.length - 1).map(w => w.col).filter(Boolean)).forEach(notify);
    }
  };
}
export async function getDoc(ref) {
  const found = (db[ref.col] || []).find(d => d.id === ref.id);
  return { exists: () => !!found, data: () => strip(found) };
}
export function onSnapshot(ref, opts, cb) {
  if (typeof opts === "function") cb = opts;
  const l = { ref, cb };
  listeners.push(l);
  if (ref.id) (window.__docWatches = window.__docWatches || []).push(ref.col + "/" + ref.id);
  setTimeout(() => deliver(l), 20);
  return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); };
}
