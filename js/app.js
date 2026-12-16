// Rendering shell and routing (hash based).
import { FAB_ACTION, TOP, icon, topOf } from "./config.js?v=202612161846";
import { esc, problemsActive } from "./helpers.js?v=202612161846";
import { drafts, isFounder, state } from "./state.js?v=202612161846";
import { viewGlossary, viewLesson, viewLessons, viewLibrary, viewMap } from "./views-learn.js?v=202612161846";
import { viewNews } from "./views-news.js?v=202612161846";
import { viewHome, viewIdeasHub, viewLog, viewMeetings, viewProblem, viewTalks, viewTasks } from "./views-work.js?v=202612161846";

export const RENDER = { map: viewMap, lessons: viewLessons, lesson: viewLesson, glossary: viewGlossary, library: viewLibrary, news: viewNews, home: viewHome, ideas: viewIdeasHub, problem: viewProblem, talks: viewTalks, meetings: viewMeetings, tasks: viewTasks, log: viewLog };

export function viewLogin() {
  return `<section class="card" style="max-width:420px;margin:40px auto;gap:16px">
    <h1>כניסה לחדר המייסדים</h1>
    <p class="muted">כל מייסד נכנס עם המייל והסיסמה האישיים שלו. בכניסה הראשונה: כתבו את המייל ולחצו על "קביעת סיסמה".</p>
    <form id="login-form" novalidate>
      <div class="field"><label for="l-email">מייל</label><input id="l-email" type="email" autocomplete="username" dir="ltr" required></div>
      <div class="field"><label for="l-pass">סיסמה</label><input id="l-pass" type="password" autocomplete="current-password" dir="ltr" required></div>
      <div class="form-err" id="l-err">${esc(state.loginErr)}</div>
      <div class="form-actions"><button type="submit" class="btn primary">כניסה</button><button type="button" class="btn ghost" data-act="reset">קביעת סיסמה / שכחתי סיסמה</button></div>
      <p class="small muted" id="l-msg" role="status"></p>
    </form></section>`;
}
export function viewDenied() {
  return `<section class="card" style="max-width:420px;margin:40px auto;gap:16px">
    <h1>אין גישה עם החשבון הזה</h1>
    <p class="muted">החשבון שנכנסתם איתו לא רשום כחבר בחדר המייסדים. כל מייסד נכנס עכשיו עם המייל האישי שלו.</p>
    <div class="form-actions"><button type="button" class="btn primary" data-act="out">יציאה</button></div></section>`;
}
export function render() {
  const appEl = document.getElementById("app");
  if (!state.user || !state.me) {
    appEl.classList.add("signed-out");
    document.getElementById("view").innerHTML = state.user === null ? viewLogin() : state.denied ? viewDenied() : `<p class="muted" style="padding:40px;text-align:center">טוען…</p>`;
    return;
  }
  appEl.classList.remove("signed-out");
  const counts = { problems: problemsActive().length, tasks: state.data.tasks.filter(t => t.status !== "done").length };
  const curTop = topOf(state.view);
  const tabs = isFounder() ? TOP : TOP.filter(([k]) => k === "ideas");
  const badge = { ideas: counts.problems, tasks: counts.tasks };
  document.getElementById("tabs").innerHTML = tabs.map(([k, l, ic]) => `<a href="#${k}"${curTop === k ? ' aria-current="page"' : ""}>${icon(ic)}<span>${l}</span>${badge[k] ? `<span class="n">${badge[k]}</span>` : ""}</a>`).join("");
  document.getElementById("btabs").innerHTML = tabs.map(([k, l, ic]) => `<a href="#${k}"${curTop === k ? ' aria-current="page"' : ""}>${icon(ic)}<span>${l}</span>${k === "tasks" && counts.tasks ? `<i class="dot" aria-hidden="true"></i>` : ""}</a>`).join("");
  document.getElementById("fab").hidden = !FAB_ACTION[state.view] || (!isFounder() && state.view !== "ideas");
  document.querySelectorAll('.side-btn[data-who]').forEach(b => b.innerHTML = `${icon("user")}<span>${esc(state.me)}</span>`);
  document.querySelectorAll('.side-btn[data-act="out"]').forEach(b => b.innerHTML = `${icon("out")}<span>יציאה</span>`);
  document.querySelectorAll('.round-btn[data-who]').forEach(b => { b.innerHTML = `<span class="avatar">${esc(state.me[0])}</span>`; b.title = state.me; });
  document.querySelectorAll('.round-btn[data-act="out"]').forEach(b => b.innerHTML = icon("out"));
  document.getElementById("fab").innerHTML = icon("plus");
  let banner = "";
  if (state.mode === "loading" && state.slow) banner = `<div class="banner">הנתונים עדיין לא נטענו. ייתכן שיש בעיית חיבור.</div>`;
  else if (state.slow) banner = `<div class="banner">ייתכן שהנתונים לא מעודכנים. בודקים חיבור…</div>`;
  if (state.readOnly) banner += `<div class="banner">השמירה נחסמה. נסו להתנתק ולהתחבר מחדש.</div>`;
  const body = state.mode === "loading" && !state.loaded.size ? `<p class="muted">טוען…</p>` : RENDER[state.view]();
  const viewEl = document.getElementById("view");
  let focusId = null, selS = null, selE = null;
  const ae = document.activeElement;
  if (ae && viewEl.contains(ae) && ae.id) { focusId = ae.id; try { selS = ae.selectionStart; selE = ae.selectionEnd; } catch (e) {} }
  viewEl.innerHTML = banner + body;
  for (const [id, v] of Object.entries(drafts)) { const el = document.getElementById(id); if (el && viewEl.contains(el)) el.value = v; }
  if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); try { el.setSelectionRange(selS, selE); } catch (e) {} } }
  const gs = document.getElementById("g-search"); if (gs && gs.value) gs.dispatchEvent(new Event("input", { bubbles: true }));
}

export function parseHash() {
  const h = location.hash.slice(1);
  if (h.startsWith("lesson-")) { state.lessonId = h.slice(7); return "lesson"; }
  if (h.startsWith("problem-")) { state.problemId = h.slice(8); return "problem"; }
  const legacy = { problems: "ideas", research: "ideas" };
  const view = legacy[h] || (RENDER[h] && h !== "lesson" && h !== "problem" ? h : "home");
  // The Claude account only has the ideas screen.
  return state.role === "claude" && view !== "ideas" ? "ideas" : view;
}
export function route() { state.view = parseHash(); render(); window.scrollTo(0, 0); }
window.addEventListener("hashchange", route);
