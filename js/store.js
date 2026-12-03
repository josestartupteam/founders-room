// Firestore access: writes, deletes, live listeners and first-run seed data.
import { render } from "./app.js?v=202612031912";
import { COLS } from "./config.js?v=202612031912";
import { collection, deleteDoc, doc, fdb, getDoc, onSnapshot, setDoc, writeBatch } from "./firebase.js?v=202612031912";
import { state } from "./state.js?v=202612031912";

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

export const SEED = {
  "problems/example1": {"cluster":"הרשאות ואבטחה","cost":"כמה שעות בחודש, וסיכון אבטחה כשהרשאות נשארות פתוחות","createdAt":1794772600000,"createdBy":"Claude","example":true,"notes":"זו דוגמה לפורמט. אפשר למחוק אותה אחרי שמוסיפים בעיות אמיתיות.","source":"edge","status":"inbox","title":"מעקב אחרי הרשאות בענן","what":"לדעת מי קיבל גישה לאילו מערכות","when":"כשעובד עוזב או מחליף תפקיד","who":"מנהלי IT בחברות של 50–200 עובדים","workaround":"אקסל שמתעדכן ידנית ובדיקה פעם ברבעון"},
  "tasks/t1": {"createdAt":1794772600000,"createdBy":"Claude","due":"2026-11-29","notes":"מכל 5 המקורות. בלי פתרונות.","owner":"Jose","status":"todo","title":"לאסוף 15 בעיות לתיבה"},
  "tasks/t2": {"createdAt":1794772600001,"createdBy":"Claude","due":"2026-11-29","notes":"להתחיל ממה שלקוחות בחברת הסייבר התלוננו עליו, ממה שנעשה ידנית, ועל מה שילמו יותר מדי.","owner":"Matan","status":"todo","title":"לאסוף 15 בעיות לתיבה"},
  "tasks/t3": {"createdAt":1794772600002,"createdBy":"Claude","due":"2026-11-18","notes":"שעה אחת בשבוע. לתעד את ההחלטה ביומן.","owner":"both","status":"todo","title":"לקבוע יום ושעה קבועים לפגישה שבועית"}
};
export async function seedOnce() {
  try {
    const meta = doc(fdb, "meta", "seed");
    const snap = await getDoc(meta);
    if (snap.exists()) return;
    const batch = writeBatch(fdb);
    for (const [path, data] of Object.entries(SEED)) { const [c, id] = path.split("/"); batch.set(doc(fdb, c, id), data); }
    batch.set(meta, { at: Date.now() });
    await batch.commit();
  } catch (e) { console.warn("seed skipped", e && e.code); }
}

export let unsubs = [];
export function stopListening() { unsubs.forEach(u => u()); unsubs = []; COLS.forEach(c => state.data[c] = []); state.loaded = new Set(); }
export function startListening() {
  state.mode = "live";
  let timer = setTimeout(() => { state.slow = true; render(); }, 10000);
  const confirmed = new Set();
  COLS.forEach(c => {
    unsubs.push(onSnapshot(collection(fdb, c), { includeMetadataChanges: true }, snap => {
      state.data[c] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      state.loaded.add(c);
      if (!snap.metadata.fromCache) confirmed.add(c);
      if (confirmed.size === COLS.length && timer) { clearTimeout(timer); timer = null; state.slow = false; }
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
