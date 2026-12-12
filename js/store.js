// Firestore access: member lookup, writes, deletes and live listeners.
import { render } from "./app.js?v=202612121641";
import { COLS, PEOPLE } from "./config.js?v=202612121641";
import { collection, deleteDoc, doc, fdb, getDoc, onSnapshot, setDoc } from "./firebase.js?v=202612121641";
import { isFounder, state } from "./state.js?v=202612121641";

/** Create or overwrite a document. Without an id, Firestore generates one. Returns the id. */
export async function saveDoc(col, id, obj) {
  if (!COLS.includes(col)) throw new Error("unknown collection: " + col);
  const ref = id ? doc(fdb, col, id) : doc(collection(fdb, col));
  await setDoc(ref, obj);
  return ref.id;
}
export async function removeDoc(col, id) {
  if (!COLS.includes(col)) throw new Error("unknown collection: " + col);
  await deleteDoc(doc(fdb, col, id));
}

/** The signed-in account's entry in members/{uid}: { name, role }, or null if it is not a member. */
export async function loadMember(uid) {
  const snap = await getDoc(doc(fdb, "members", uid));
  if (!snap.exists()) return null;
  const m = snap.data();
  const ok = (m.role === "founder" && PEOPLE.includes(m.name)) || (m.role === "claude" && m.name === "Claude");
  return ok ? { name: m.name, role: m.role } : null;
}

export let unsubs = [];
export function stopListening() { unsubs.forEach(u => u()); unsubs = []; COLS.forEach(c => state.data[c] = []); state.loaded = new Set(); }
export function startListening() {
  state.mode = "live";
  state.readOnly = false;
  // The Claude account can read problems only; listening to anything else would be refused.
  const cols = isFounder() ? COLS : ["problems"];
  let timer = setTimeout(() => { state.slow = true; render(); }, 10000);
  const confirmed = new Set();
  cols.forEach(c => {
    unsubs.push(onSnapshot(collection(fdb, c), { includeMetadataChanges: true }, snap => {
      state.data[c] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      state.loaded.add(c);
      if (!snap.metadata.fromCache) confirmed.add(c);
      if (confirmed.size === cols.length && timer) { clearTimeout(timer); timer = null; state.slow = false; }
      render();
    }, err => {
      state.loaded.add(c);
      if (timer) { clearTimeout(timer); timer = null; }
      if (err && err.code === "permission-denied") state.readOnly = true;
      state.slow = true; render();
    }));
  });
}

/** Download every collection as one JSON file (a manual backup; restore is done by Claude on request). */
export function exportBackup() {
  const payload = { app: "founders-room", exportedAt: new Date().toISOString(), collections: {} };
  for (const c of COLS) payload.collections[c] = state.data[c];
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `founders-room-backup-${payload.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
