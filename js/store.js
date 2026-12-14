// Firestore access: member lookup, writes, deletes and live listeners.
import { render } from "./app.js?v=202612141808";
import { CLAUDE, COLS, PEOPLE } from "./config.js?v=202612141808";
import { collection, deleteDoc, doc, fdb, getDoc, onSnapshot, query, setDoc, where, writeBatch } from "./firebase.js?v=202612141808";
import { isFounder, state } from "./state.js?v=202612141808";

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

/** Save my rating of a problem together with the public "rated" marker (the rules require both in one batch). */
export async function saveRating(score) {
  const id = score.problemId + "__" + state.me;
  const batch = writeBatch(fdb);
  batch.set(doc(fdb, "scores", id), score);
  batch.set(doc(fdb, "rated", id), { problemId: score.problemId, person: state.me, updatedAt: score.updatedAt });
  await batch.commit();
}

/** Delete a problem with every rating of it (the rules allow deleting ratings only together with their problem). */
export async function deleteProblem(pid) {
  const batch = writeBatch(fdb);
  batch.delete(doc(fdb, "problems", pid));
  for (const n of [...PEOPLE, CLAUDE]) {
    batch.delete(doc(fdb, "scores", pid + "__" + n));
    batch.delete(doc(fdb, "rated", pid + "__" + n));
  }
  await batch.commit();
}

/** The signed-in account's entry in members/{uid}: { name, role }, or null if it is not a member. */
export async function loadMember(uid) {
  const snap = await getDoc(doc(fdb, "members", uid));
  if (!snap.exists()) return null;
  const m = snap.data();
  const ok = (m.role === "founder" && PEOPLE.includes(m.name)) || (m.role === "claude" && m.name === CLAUDE);
  return ok ? { name: m.name, role: m.role } : null;
}

// ---- sealed ratings ----
// Scores cannot be listened to as a whole collection: the rules let you read another rater's score
// only after you rated that problem yourself. So we listen to our own scores with a query, and to
// each other score we are allowed to see as a single document.
let ownScores = new Map(); // id -> score, my own ratings
let seenScores = new Map(); // id -> score, other raters' ratings that the rules let me read
let watches = new Map(); // id -> unsubscribe, one live listener per other score I may read
let refused = new Set(); // ids the server refused; tried again only when the "rated" markers change
let healed = new Set(); // own legacy scores whose missing marker was already written this session

function publishScores() {
  state.data.scores = [...ownScores.values(), ...seenScores.values()];
}
function ratedBy(pid, name) {
  if (name === state.me) return [...ownScores.values()].some(s => s.problemId === pid);
  return state.data.rated.some(r => r.problemId === pid && r.person === name);
}
/** Which other ratings I may read now: for every problem I rated, the other founders' scores,
 * and Claude's score once all three founders rated it. Mirrors canSeeScore() in firestore.rules. */
function wantedScoreIds() {
  const want = new Set();
  if (!isFounder()) return want;
  for (const s of ownScores.values()) {
    for (const n of PEOPLE) if (n !== state.me) want.add(s.problemId + "__" + n);
    if (PEOPLE.every(n => ratedBy(s.problemId, n))) want.add(s.problemId + "__" + CLAUDE);
  }
  return want;
}
function syncScoreWatches() {
  const want = wantedScoreIds();
  for (const [id, unsub] of watches) {
    if (!want.has(id)) { unsub(); watches.delete(id); seenScores.delete(id); }
  }
  for (const id of want) {
    if (watches.has(id) || refused.has(id)) continue;
    watches.set(id, onSnapshot(doc(fdb, "scores", id), snap => {
      if (snap.exists()) seenScores.set(id, { id, ...snap.data() }); else seenScores.delete(id);
      publishScores(); render();
    }, () => {
      // Not allowed yet (for example a partner's legacy rating has no marker): stop and wait for the next change.
      watches.delete(id); seenScores.delete(id); refused.add(id); publishScores(); render();
    }));
  }
  publishScores();
}
/** Ratings saved before sealed rating have no "rated" marker. Write the marker for my own ones,
 * so partners see that I rated. The rules allow a marker only next to an existing score. */
function healMarkers() {
  if (!isFounder() || !state.loaded.has("rated")) return;
  for (const s of ownScores.values()) {
    // Only old ratings (no createdAt) can lack a marker: new ones are saved with theirs in one batch.
    if (s.createdAt != null || healed.has(s.id) || state.data.rated.some(r => r.id === s.id)) continue;
    healed.add(s.id);
    setDoc(doc(fdb, "rated", s.id), { problemId: s.problemId, person: state.me, updatedAt: s.updatedAt || Date.now() }).catch(() => healed.delete(s.id));
  }
}

export let unsubs = [];
export function stopListening() {
  unsubs.forEach(u => u()); unsubs = [];
  watches.forEach(u => u());
  ownScores = new Map(); seenScores = new Map(); watches = new Map(); refused = new Set(); healed = new Set();
  COLS.forEach(c => state.data[c] = []); state.loaded = new Set();
}
export function startListening() {
  state.mode = "live";
  state.readOnly = false;
  // The Claude account reads problems and its own ratings only; listening to anything else would be refused.
  const cols = isFounder() ? COLS.filter(c => c !== "scores") : ["problems"];
  const total = cols.length + 1; // + my own scores
  let timer = setTimeout(() => { state.slow = true; render(); }, 10000);
  const confirmed = new Set();
  const onData = (name, snap) => {
    state.loaded.add(name);
    if (!snap.metadata.fromCache) confirmed.add(name);
    if (confirmed.size === total && timer) { clearTimeout(timer); timer = null; state.slow = false; }
  };
  const onError = (name, err) => {
    state.loaded.add(name);
    if (timer) { clearTimeout(timer); timer = null; }
    if (err && err.code === "permission-denied") state.readOnly = true;
    state.slow = true; render();
  };
  cols.forEach(c => {
    unsubs.push(onSnapshot(collection(fdb, c), { includeMetadataChanges: true }, snap => {
      state.data[c] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      onData(c, snap);
      if (c === "rated") { refused = new Set(); syncScoreWatches(); healMarkers(); }
      render();
    }, err => onError(c, err)));
  });
  const mine = query(collection(fdb, "scores"), where("person", "==", state.me));
  unsubs.push(onSnapshot(mine, { includeMetadataChanges: true }, snap => {
    ownScores = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
    onData("scores", snap);
    syncScoreWatches(); healMarkers();
    render();
  }, err => onError("scores", err)));
}

/** Download every collection as one JSON file (a manual backup; restore is done by Claude on request).
 * Ratings are sealed, so the file holds only the scores this account may read. */
export function exportBackup() {
  const payload = { app: "founders-room", exportedAt: new Date().toISOString(), by: state.me, collections: {} };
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
