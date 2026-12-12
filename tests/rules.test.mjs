// Security-rules tests for firestore.rules, run against the Firestore emulator (see README).
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, getDocs, deleteDoc, collection, updateDoc } from "firebase/firestore";

const RULES = process.argv[2];
const env = await initializeTestEnvironment({
  projectId: "founders-room-test",
  firestore: { rules: readFileSync(RULES, "utf8"), host: "127.0.0.1", port: 8080 }
});
let failed = 0, passed = 0;
async function t(name, fn) {
  try { await fn(); passed++; } catch (e) { failed++; console.log("FAIL", name, "-", e.message.split("\n")[0]); }
}
const now = Date.now();

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "members/jose"), { name: "Jose", role: "founder" });
  await setDoc(doc(db, "members/matan"), { name: "Matan", role: "founder" });
  await setDoc(doc(db, "members/claude"), { name: "Claude", role: "claude" });
  await setDoc(doc(db, "members/fake"), { name: "Eve", role: "founder" });
  await setDoc(doc(db, "problems/p1"), { title: "בעיה", status: "inbox", source: "pain", createdBy: "Matan", createdAt: 1 });
  await setDoc(doc(db, "problems/example1"), { title: "דוגמה", status: "inbox", createdBy: "Claude", example: true, createdAt: 1 });
  await setDoc(doc(db, "problems/c1"), { title: "מקלוד", status: "inbox", createdBy: "Claude", createdAt: 1 });
  await setDoc(doc(db, "scores/p1__Matan"), { problemId: "p1", person: "Matan", pain: 3, freq: 3, pay: 3, market: 3, edge: 3, whynow: 3, tarpit: 3 });
  await setDoc(doc(db, "libnotes/n1"), { sourceId: "s1", person: "Matan", text: "x", createdAt: 1 });
  await setDoc(doc(db, "tasks/t1"), { title: "משימה", owner: "Jose", status: "todo", createdBy: "Claude", createdAt: 1 });
});

const jose = env.authenticatedContext("jose").firestore();
const claude = env.authenticatedContext("claude").firestore();
const shared = env.authenticatedContext("shared-old-account").firestore();
const fake = env.authenticatedContext("fake").firestore();
const anon = env.unauthenticatedContext().firestore();

const prob = (by, extra = {}) => ({ title: "חדשה", who: "מי", status: "inbox", source: "edge", createdBy: by, createdAt: now, updatedAt: now, ...extra });
const sc = (person, pid = "p1") => ({ problemId: pid, person, pain: 5, freq: 4, pay: 3, market: 2, edge: 1, whynow: 2, tarpit: 3, updatedAt: now });

// members
await t("member reads own entry", () => assertSucceeds(getDoc(doc(jose, "members/jose"))));
await t("member cannot read others' entry", () => assertFails(getDoc(doc(jose, "members/matan"))));
await t("member cannot write members", () => assertFails(setDoc(doc(jose, "members/jose"), { name: "Jose", role: "founder" })));
await t("non-member cannot make itself a member", () => assertFails(setDoc(doc(shared, "members/shared-old-account"), { name: "Jose", role: "founder" })));

// outsiders
for (const [who, db] of [["old shared account", shared], ["unknown name", fake], ["signed out", anon]]) {
  await t(`${who}: no read`, () => assertFails(getDocs(collection(db, "problems"))));
  await t(`${who}: no write`, () => assertFails(setDoc(doc(db, "problems/x"), prob("Jose"))));
}

// founders
for (const c of ["problems", "scores", "research", "talks", "tasks", "log", "progress", "libnotes", "library", "meta", "gates"])
  await t(`founder reads ${c}`, () => assertSucceeds(getDocs(collection(jose, c))));
await t("founder creates problem as self", () => assertSucceeds(setDoc(doc(jose, "problems/j1"), prob("Jose"))));
await t("founder cannot create problem as someone else", () => assertFails(setDoc(doc(jose, "problems/j2"), prob("Matan"))));
await t("founder cannot create problem as Claude", () => assertFails(setDoc(doc(jose, "problems/j3"), prob("Claude"))));
await t("founder edits partner's problem keeping creator", () => assertSucceeds(setDoc(doc(jose, "problems/p1"), { title: "בעיה", status: "short", source: "pain", createdBy: "Matan", createdAt: 1, updatedAt: now })));
await t("founder cannot rewrite creator", () => assertFails(setDoc(doc(jose, "problems/p1"), { title: "בעיה", status: "short", createdBy: "Jose", createdAt: 1 })));
await t("founder edits legacy seed task (createdBy Claude)", () => assertSucceeds(setDoc(doc(jose, "tasks/t1"), { title: "משימה", owner: "Jose", status: "done", createdBy: "Claude", createdAt: 1, updatedAt: now })));
await t("unknown field rejected", () => assertFails(setDoc(doc(jose, "problems/j4"), prob("Jose", { evil: 1 }))));
await t("bad status rejected", () => assertFails(setDoc(doc(jose, "problems/j5"), prob("Jose", { status: "hacked" }))));
await t("oversized title rejected", () => assertFails(setDoc(doc(jose, "problems/j6"), prob("Jose", { title: "x".repeat(201) }))));
await t("empty title rejected", () => assertFails(setDoc(doc(jose, "problems/j7"), prob("Jose", { title: "" }))));
await t("founder deletes problem", () => assertSucceeds(deleteDoc(doc(jose, "problems/j1"))));

// scores
await t("founder scores as self", () => assertSucceeds(setDoc(doc(jose, "scores/p1__Jose"), sc("Jose"))));
await t("founder cannot score as partner", () => assertFails(setDoc(doc(jose, "scores/p1__Matan"), sc("Matan"))));
await t("score id must match person", () => assertFails(setDoc(doc(jose, "scores/p1__Matan"), sc("Jose"))));
await t("score out of range rejected", () => assertFails(setDoc(doc(jose, "scores/p1__Jose"), { ...sc("Jose"), pain: 9 })));
await t("founder deletes scores with problem", () => assertSucceeds(deleteDoc(doc(jose, "scores/p1__Matan"))));

// other collections
await t("talk customer", () => assertSucceeds(setDoc(doc(jose, "talks/k1"), { kind: "customer", date: "2026-12-12", withWhom: "דנה", pain: 4, selfDescribed: "yes", spends: "no", evidence: "time", createdBy: "Jose", createdAt: now, updatedAt: now })));
await t("talk with empty pain", () => assertSucceeds(setDoc(doc(jose, "talks/k2"), { kind: "advisor", date: "2026-12-12", withWhom: "א", pain: "", createdBy: "Jose", createdAt: now, updatedAt: now })));
await t("weekly meeting", () => assertSucceeds(setDoc(doc(jose, "talks/w1"), { kind: "weekly", date: "2026-12-12", collected: "x", insights: "", decisions: "", blockers: "", energy: "", createdBy: "Jose", createdAt: now, updatedAt: now })));
await t("task from meeting", () => assertSucceeds(setDoc(doc(jose, "tasks/t9"), { title: "x", owner: "both", due: "", status: "todo", notes: "", meetingId: "w1", meetingDate: "2026-12-12", createdBy: "Jose", createdAt: now })));
await t("research", () => assertSucceeds(setDoc(doc(jose, "research/r1"), { problemId: "p1", kind: "competitor", title: "x", url: "https://a.b", note: "", createdBy: "Jose", createdAt: now, updatedAt: now })));
await t("log", () => assertSucceeds(setDoc(doc(jose, "log/l1"), { kind: "decision", date: "2026-12-12", title: "x", why: "", problemId: "", createdBy: "Jose", createdAt: now, updatedAt: now })));
await t("library", () => assertSucceeds(setDoc(doc(jose, "library/s9"), { title: "x", url: "", type: "", minutes: "", why: "", createdBy: "Jose", createdAt: now, updatedAt: now })));
await t("progress own", () => assertSucceeds(setDoc(doc(jose, "progress/l3__Jose"), { lessonId: "l3", person: "Jose", read: true, applied: false, answers: ["a"], quiz: { score: 10, total: 12 }, updatedAt: now })));
await t("progress for partner rejected", () => assertFails(setDoc(doc(jose, "progress/l3__Matan"), { lessonId: "l3", person: "Matan", read: true, applied: false, answers: [], updatedAt: now })));
await t("libnote own", () => assertSucceeds(setDoc(doc(jose, "libnotes/n2"), { sourceId: "s1", person: "Jose", text: "x", createdAt: now })));
await t("delete own libnote", () => assertSucceeds(deleteDoc(doc(jose, "libnotes/n2"))));
await t("cannot delete partner's libnote", () => assertFails(deleteDoc(doc(jose, "libnotes/n1"))));
await t("journey stage", () => assertSucceeds(setDoc(doc(jose, "meta/journey"), { current: "3", updatedAt: now, by: "Jose" })));
await t("cycle", () => assertSucceeds(setDoc(doc(jose, "meta/cycle"), { goal: "x", r1: "a", r2: "", r3: "", start: "2026-12-12", updatedAt: now, by: "Jose" })));
await t("unknown meta doc rejected", () => assertFails(setDoc(doc(jose, "meta/other"), { x: 1 })));
await t("gate", () => assertSucceeds(setDoc(doc(jose, "gates/g2-1"), { checked: [true, false], updatedAt: now, by: "Jose" })));
await t("unknown collection rejected", () => assertFails(setDoc(doc(jose, "secrets/x"), { a: 1 })));

// Claude account
await t("claude reads problems", () => assertSucceeds(getDocs(collection(claude, "problems"))));
for (const c of ["scores", "research", "talks", "tasks", "log", "progress", "libnotes", "library", "meta", "gates"])
  await t(`claude cannot read ${c}`, () => assertFails(getDocs(collection(claude, c))));
await t("claude creates own problem", () => assertSucceeds(setDoc(doc(claude, "problems/c2"), prob("Claude"))));
await t("claude cannot create as a founder", () => assertFails(setDoc(doc(claude, "problems/c3"), prob("Jose"))));
await t("claude cannot create shortlisted", () => assertFails(setDoc(doc(claude, "problems/c4"), prob("Claude", { status: "top" }))));
await t("claude edits own problem", () => assertSucceeds(setDoc(doc(claude, "problems/c1"), { title: "מקלוד מעודכן", status: "inbox", createdBy: "Claude", createdAt: 1, updatedAt: now })));
await t("claude cannot change status", () => assertFails(updateDoc(doc(claude, "problems/c1"), { status: "top" })));
await t("claude cannot edit founder's problem", () => assertFails(updateDoc(doc(claude, "problems/p1"), { title: "x" })));
await t("claude cannot edit example", () => assertFails(updateDoc(doc(claude, "problems/example1"), { title: "x" })));
await t("claude cannot delete", () => assertFails(deleteDoc(doc(claude, "problems/c1"))));
await t("claude cannot score", () => assertFails(setDoc(doc(claude, "scores/p1__Claude"), sc("Claude"))));
await t("claude cannot write tasks", () => assertFails(setDoc(doc(claude, "tasks/x"), { title: "x", owner: "Jose", status: "todo", createdBy: "Claude", createdAt: now })));

await env.cleanup();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
