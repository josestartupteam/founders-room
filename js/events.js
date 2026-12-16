// Delegated DOM event handlers (clicks, form submits, inputs).
import { render } from "./app.js?v=202612161846";
import { FAB_ACTION } from "./config.js?v=202612161846";
import { DEEP } from "./content/lessons.js?v=202612161846";
import { auth, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "./firebase.js?v=202612161846";
import { addOrEdit, closeModal, currentSubmit, openForm, openScore, taskRowHTML } from "./forms.js?v=202612161846";
import { errText, esc, lsSet, problemById, todayISO } from "./helpers.js?v=202612161846";
import { checkState, drafts, quizState, state } from "./state.js?v=202612161846";
import { deleteProblem, exportBackup, removeDoc, saveDoc } from "./store.js?v=202612161846";
import { loadNews } from "./views-news.js?v=202612161846";
import { gateChecked, gateDocId, progOf, saveProgress } from "./views-learn.js?v=202612161846";

export const armed = new Map();
document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-closelink]")) { closeModal(); return; }
  const go = e.target.closest("[data-goto]");
  if (go) { e.preventDefault(); const el = document.getElementById(go.dataset.goto); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  const t = e.target.closest("button,[data-close]");
  if (!t) return;
  if (t.hasAttribute("data-close")) { closeModal(); return; }
  if (t.hasAttribute("data-delrow")) { const rows = t.closest(".task-rows"); if (rows.children.length > 1) t.closest(".task-row").remove(); else t.closest(".task-row").querySelectorAll("input").forEach(i => i.value = ""); return; }
  if (t.dataset.act === "reset") { await sendReset(t); return; }
  if (t.dataset.act === "out") { await signOut(auth); return; }
  if (t.dataset.act === "news-refresh") { loadNews(true); render(); return; }
  if (t.dataset.act === "backup") { exportBackup(); lsSet("founders-backup-at", String(Date.now())); render(); return; }
  if (t.id === "fab") { const [c, p] = FAB_ACTION[state.view] || ["problems"]; addOrEdit(c, null, p, state.view === "problem" ? state.problemId : undefined); return; }
  const d = t.dataset;
  try {
    if (d.scale) { const inp = document.getElementById(d.scale); inp.value = d.v; t.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === t))); return; }
    if (d.addrow) { document.getElementById(d.addrow).insertAdjacentHTML("beforeend", taskRowHTML()); document.getElementById(d.addrow).lastElementChild.querySelector("input").focus(); return; }
    if (d.stage !== undefined) { await saveDoc("meta", "journey", { current: d.stage, updatedAt: Date.now(), by: state.me }); return; }
    if (d.ck) { const [lid, si, oi] = d.ck.split("|"); checkState[lid + "|" + si] = +oi; render(); return; }
    if (d.qa) {
      const [lid, qi, oi] = d.qa.split("|"); const D = DEEP[lid];
      const st = quizState[lid] || (quizState[lid] = { answers: {} });
      if (st.answers[qi] != null) return;
      st.answers[qi] = +oi; render();
      if (Object.keys(st.answers).length === D.quiz.length && !st.saved) {
        st.saved = true;
        const score = D.quiz.filter((q, i) => st.answers[i] === q.correct).length, total = D.quiz.length;
        const prev = (progOf(lid, state.me) || {}).quiz;
        const patch = { quiz: { score, total, best: Math.max(score, prev ? prev.best || 0 : 0), attempts: (prev ? prev.attempts || 0 : 0) + 1, at: Date.now() } };
        if (score >= Math.ceil(total * 0.7)) patch.read = true;
        await saveProgress(lid, patch);
      }
      return;
    }
    if (d.qreset) { quizState[d.qreset] = { answers: {} }; render(); const q = document.getElementById("quiz"); if (q) q.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (d.cycle) {
      const c = state.data.meta.find(m => m.id === "cycle") || {};
      openForm({ title: "מחזור 6 שבועות", intro: "יעד אחד, ושלוש תוצאות שאפשר למדוד בסוף המחזור. למשל: יעד 'לבחור בעיה מובילה', תוצאות '40 בעיות', '10 ראיונות', 'מזכר עקרונות חתום'.",
        fields: [{ id: "goal", label: "היעד", req: true }, { id: "r1", label: "תוצאה 1", req: true }, { id: "r2", label: "תוצאה 2" }, { id: "r3", label: "תוצאה 3" }, { id: "start", label: "תאריך התחלה", type: "date", def: todayISO(), req: true }],
        values: c, onSubmit: async (vals) => { await saveDoc("meta", "cycle", { ...vals, updatedAt: Date.now(), by: state.me }); } });
      return;
    }
    if (d.prog) { const p = progOf(d.lid, state.me) || {}; await saveProgress(d.lid, { [d.prog]: !p[d.prog] }); return; }
    if (d.filter) { state.filters[d.filter] = d.v; render(); return; }
    if (d.add) { addOrEdit(d.add, null, d.preset, d.pid); return; }
    if (d.edit) { addOrEdit(d.edit, d.id); return; }
    if (d.score) { openScore(d.score); return; }
    if (d.status) {
      const p = problemById(d.status); if (!p) return;
      const { id, ...rest } = p;
      await saveDoc("problems", id, { ...rest, status: d.v, updatedAt: Date.now() }); return;
    }
    if (d.tstatus) {
      const x = state.data.tasks.find(k => k.id === d.tstatus); if (!x) return;
      const { id, ...rest } = x;
      await saveDoc("tasks", id, { ...rest, status: d.v, updatedAt: Date.now() }); return;
    }
    if (d.del) {
      const key = d.del + "/" + d.id;
      if (!armed.has(key)) {
        t.classList.add("armed"); t.textContent = "ללחוץ שוב למחיקה";
        armed.set(key, setTimeout(() => { armed.delete(key); t.classList.remove("armed"); t.textContent = "מחיקה"; }, 3500));
        return;
      }
      clearTimeout(armed.get(key)); armed.delete(key);
      if (d.del === "problems") { await deleteProblem(d.id); if (state.view === "problem") location.hash = "ideas"; }
      else await removeDoc(d.del, d.id);
      return;
    }
  } catch (err) {
    if (err && err.code === "permission-denied") { state.readOnly = true; render(); }
    else { const v = document.getElementById("view"); v.insertAdjacentHTML("afterbegin", `<div class="banner">${esc(errText(err))}</div>`); }
  }
});
/** Email a link to set a new password (also used for the first sign-in of a new account).
 * The message is the same whether or not the address has an account, so the form never reveals who is a member. */
async function sendReset(btn) {
  const email = document.getElementById("l-email").value.trim();
  const msg = document.getElementById("l-msg"), errEl = document.getElementById("l-err");
  errEl.textContent = ""; msg.textContent = "";
  if (!email) { errEl.textContent = "כתבו קודם את המייל שלכם."; return; }
  btn.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email);
    msg.textContent = "אם המייל רשום בחדר המייסדים, נשלח אליו עכשיו קישור לקביעת סיסמה. כדאי לבדוק גם בספאם.";
  } catch (err) {
    const c = err && err.code;
    if (c === "auth/user-not-found") msg.textContent = "אם המייל רשום בחדר המייסדים, נשלח אליו עכשיו קישור לקביעת סיסמה. כדאי לבדוק גם בספאם.";
    else errEl.textContent = c === "auth/invalid-email" ? "המייל לא תקין." : c === "auth/too-many-requests" ? "יותר מדי ניסיונות. חכו כמה דקות ונסו שוב." : c === "auth/network-request-failed" ? "אין חיבור לאינטרנט." : "לא הצלחנו לשלוח. נסו שוב.";
  }
  btn.disabled = false;
}
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "login-form") return;
  e.preventDefault();
  const email = document.getElementById("l-email").value.trim(), pass = document.getElementById("l-pass").value;
  const errEl = document.getElementById("l-err"), btn = e.target.querySelector("button[type=submit]");
  if (!email || !pass) { errEl.textContent = "צריך מייל וסיסמה."; return; }
  btn.disabled = true; errEl.textContent = "";
  try { await signInWithEmailAndPassword(auth, email, pass); }
  catch (err) {
    const c = err && err.code;
    errEl.textContent = c === "auth/too-many-requests" ? "יותר מדי ניסיונות. חכו כמה דקות ונסו שוב." : c === "auth/network-request-failed" ? "אין חיבור לאינטרנט." : "המייל או הסיסמה שגויים.";
    btn.disabled = false;
  }
});
document.addEventListener("submit", async (e) => {
  const f = e.target;
  if (f.id === "answers-form") {
    e.preventDefault();
    const answers = [...f.querySelectorAll("textarea")].map(t => t.value.trim());
    const msg = document.getElementById("ans-msg");
    try { await saveProgress(f.dataset.lid, { answers }); f.querySelectorAll("textarea").forEach(t => delete drafts[t.id]); if (msg) { msg.style.color = "var(--accent)"; msg.textContent = "נשמר ✓"; } } catch (err) { if (msg) msg.textContent = errText(err); }
    return;
  }
  if (f.classList.contains("note-form")) {
    e.preventDefault();
    const inp = f.querySelector("input"); const text = inp.value.trim(); if (!text) return;
    inp.disabled = true;
    try { await saveDoc("libnotes", null, { sourceId: f.dataset.src, person: state.me, text, createdAt: Date.now() }); delete drafts[inp.id]; inp.value = ""; } catch (err) { inp.disabled = false; }
    return;
  }
});
document.addEventListener("change", async (e) => {
  const cb = e.target.closest("input[data-gate]");
  if (!cb) return;
  const id = cb.dataset.gate, i = +cb.dataset.i;
  const arr = gateChecked(id).slice(); arr[i] = cb.checked;
  for (let k = 0; k < arr.length; k++) if (arr[k] == null) arr[k] = false;
  try { await saveDoc("gates", gateDocId(id), { checked: arr, updatedAt: Date.now(), by: state.me }); } catch (err) { cb.checked = !cb.checked; }
});
document.addEventListener("input", (e) => {
  if (e.target.id && e.target.closest("#view") && (e.target.closest("#answers-form") || e.target.closest(".note-form") || e.target.id === "g-search")) drafts[e.target.id] = e.target.value;
  if (e.target.id !== "g-search") return;
  const q = e.target.value.trim().toLowerCase(); let shown = 0;
  document.querySelectorAll(".gterm").forEach(el => { const ok = !q || el.dataset.q.includes(q); el.hidden = !ok; if (ok) shown++; });
  const em = document.getElementById("g-empty"); if (em) em.hidden = shown > 0;
});
document.addEventListener("submit", (e) => { if (e.target.id === "m-form") { e.preventDefault(); if (currentSubmit) currentSubmit(); } });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.getElementById("modal").hidden && state.me) { closeModal(); } });
