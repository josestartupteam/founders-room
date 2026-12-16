// Learning screens: map, lessons (incl. deep lessons and quizzes), glossary, library.
import { PEOPLE } from "./config.js?v=202612161846";
import { EXIT_POINTS, FOUNDER_QUESTIONS, GLOSSARY, LESSONS, LIBRARY, PARALLEL, PHASE_B, ROADMAP, STAGES } from "./content/learning.js?v=202612161846";
import { DEEP } from "./content/lessons.js?v=202612161846";
import { byNewest, esc, md, problemsActive, safeUrl, valLine } from "./helpers.js?v=202612161846";
import { checkState, quizState, state } from "./state.js?v=202612161846";
import { saveDoc } from "./store.js?v=202612161846";
import { deleteBtn } from "./views-work.js?v=202612161846";

export const LESSON_BY_ID = Object.fromEntries(LESSONS.map(l => [l.id, l]));
// Where a lesson sits in the program: a phase-A week, or phase B.
const lessonWhere = l => l.phase === "B" ? "שלב ב'" : "שבוע " + l.week;
// Reading time: the deep lesson's when one exists, otherwise the short lesson's.
const lessonMinutes = l => DEEP[l.id] ? DEEP[l.id].minutes : l.minutes;
export function progOf(lid, person) { return state.data.progress.find(p => p.lessonId === lid && p.person === person); }
export function lessonState(lid, person) { const p = progOf(lid, person); return p ? (p.applied ? "applied" : p.read ? "read" : "none") : "none"; }
export function personDone(person) { return LESSONS.filter(l => lessonState(l.id, person) !== "none").length; }
export function nextLessonFor(person) { return LESSONS.find(l => lessonState(l.id, person) === "none") || null; }
export function currentStage() { const j = state.data.meta.find(m => m.id === "journey"); return j && j.current != null ? String(j.current) : "2"; }
export function gateDocId(id) { return "g" + String(id).replace(".", "-"); }
export function gateChecked(id) { const g = state.data.gates.find(x => x.id === gateDocId(id)); return (g && g.checked) || []; }
export function stateChip(st) { return st === "applied" ? `<span class="chip accent">יישם ✓</span>` : st === "read" ? `<span class="chip sky">קרא</span>` : `<span class="chip">עוד לא</span>`; }
export function peopleStatus(lid) { return PEOPLE.map(n => { const st = lessonState(lid, n); return `<span class="pstat ${st}" title="${esc(n)}: ${st === "applied" ? "קרא ויישם" : st === "read" ? "קרא" : "עוד לא"}">${esc(n[0])}</span>`; }).join(""); }

export function learnTabs() {
  const t = [["map", "מפת הדרך"], ["lessons", "שיעורים"], ["glossary", "מילון"], ["library", "ספרייה"], ["news", "חדשות"]];
  return `<nav class="subtabs" aria-label="למידה">${t.map(([k, l]) => `<a href="#${k}"${state.view === k ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`;
}

export function gateAuto(st) {
  if (st.auto === "problems") { const n = problemsActive().length; return `<div class="meta"><span class="chip ${n >= 30 ? "accent" : ""}">${n}/30 בעיות</span><span class="chip">${problemsActive().filter(p => p.status === "top").length}/3 מובילות</span></div>`; }
  if (st.auto === "interviews") {
    const tops = problemsActive().filter(p => p.status === "top");
    return tops.length ? tops.map(p => `<div class="small"><b>${esc(p.title)}</b></div>${valLine(p.id)}`).join("") : `<p class="small muted">כשתסמנו 3 בעיות מובילות, יופיעו כאן המדדים שלהן.</p>`;
  }
  return "";
}
export function gateList(st) {
  const ch = gateChecked(st.id), done = st.gate.filter((_, i) => ch[i]).length;
  return `<div class="gate"><div class="meta"><b style="color:var(--ink)">שער מעבר</b><span class="num">${done}/${st.gate.length}</span></div>${gateAuto(st)}
    ${st.gate.map((g, i) => `<label class="gate-item"><input type="checkbox" data-gate="${esc(st.id)}" data-i="${i}"${ch[i] ? " checked" : ""}><span>${esc(g)}</span></label>`).join("")}</div>`;
}
export function viewMap() {
  const cur = currentStage(), curIdx = STAGES.findIndex(s => s.id === cur);
  const pch = gateChecked(PARALLEL.id), pdone = PARALLEL.gate.filter((_, i) => pch[i]).length;
  return `${learnTabs()}
  <div class="view-head"><div><h1>מפת הדרך</h1><p class="lead">התחנות של סטרטאפ, מהיסודות ועד גיוס. לכל תחנה יש שער מעבר: תנאים מדידים שצריך לעמוד בהם לפני שעוברים הלאה. הקמת החברה היא מסלול מקביל שמופעל רק כשיש טריגר.</p></div></div>
  <ol class="journey">${STAGES.map((s, idx) => {
    const l = LESSON_BY_ID[s.lesson], deep = PHASE_B.filter(b => b.stage === s.id);
    const cls = idx < curIdx ? "past" : idx === curIdx ? "now" : "future";
    return `<li class="station ${cls}">
      <span class="node" aria-hidden="true">${s.n}</span>
      <div class="card">
        <div class="idea-top"><div><div class="meta">${idx === curIdx ? `<span class="chip accent">אנחנו כאן</span>` : ""}<span>תחנה ${s.n}</span></div><h3>${esc(s.title)}</h3><p class="muted small">${esc(s.sub)}</p></div>
          <div class="pstats">${peopleStatus(s.lesson)}</div></div>
        ${idx <= curIdx + 1 ? gateList(s) : `<details class="gate-more"><summary>שער המעבר (${s.gate.length} תנאים)</summary>${gateList(s)}</details>`}
        ${s.id === "1" ? `<details class="gate-more"><summary>6 השאלות לשיחת המייסדים</summary><ol class="small">${FOUNDER_QUESTIONS.map(q => `<li>${esc(q)}</li>`).join("")}</ol></details>` : ""}
        <div class="row-actions"><a class="btn small" href="#lesson-${s.lesson}">לשיעור: ${esc(l.title)}</a>${idx !== curIdx ? `<button type="button" class="btn small ghost" data-stage="${s.id}">אנחנו כאן</button>` : ""}</div>
        ${deep.length ? `<div class="linked">${deep.map(b => `<div class="meta"><span class="chip violet">שלב ב'</span><b style="color:var(--ink)">${esc(b.title)}</b><span>${esc(b.when)}</span></div><p class="small muted">${esc(b.goal)}</p>${b.lesson ? `<a class="small" href="#lesson-${b.lesson}">לסדנה: ${esc(LESSON_BY_ID[b.lesson].title)}</a>` : ""}`).join("")}</div>` : ""}
      </div></li>`;
  }).join("")}</ol>
  <section class="card parallel"><div class="meta"><span class="chip violet">מסלול מקביל</span><span>תחנה ${PARALLEL.n}</span><span class="num">${pdone}/${PARALLEL.gate.length}</span></div>
    <h2>${esc(PARALLEL.title)}</h2><p class="muted small">${esc(PARALLEL.sub)}</p>
    <div class="linked"><b class="small">מקימים חברה רק כשמתקיים אחד מאלה:</b><ul class="small">${PARALLEL.triggers.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
    <details class="gate-more"><summary>צ'קליסט ההקמה (${PARALLEL.gate.length} צעדים)</summary>${PARALLEL.gate.map((g, i) => `<label class="gate-item"><input type="checkbox" data-gate="${PARALLEL.id}" data-i="${i}"${pch[i] ? " checked" : ""}><span>${esc(g)}</span></label>`).join("")}</details>
    <div><a class="btn small" href="#lesson-${PARALLEL.lesson}">לשיעור: ${esc(LESSON_BY_ID[PARALLEL.lesson].title)}</a></div></section>
  <section class="list"><h2 class="section-title">מפת דרכים ל-12 החודשים הקרובים</h2>
    <div class="roadmap">${ROADMAP.map(r => `<div class="card"><b>${esc(r.when)}</b><ul class="small">${r.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}</div>
    <div class="card exitpts"><b>נקודות יציאה שנקבעו מראש</b><ul class="small">${EXIT_POINTS.map(e => `<li>${esc(e)}</li>`).join("")}</ul></div></section>`;
}

function lessonRow(l) {
  const mine = lessonState(l.id, state.me);
  const r = (progOf(l.id, state.me) || {}).quiz;
  return `<a class="card lesson-row" href="#lesson-${l.id}">
      <span class="lnum">${l.stage}</span>
      <div style="flex:1;min-width:0"><h3>${esc(l.title)}</h3><p class="small muted">${esc(l.goal)} · כ-${lessonMinutes(l)} דק'${DEEP[l.id] ? " · כולל מבחן" : ""}</p></div>
      ${r ? `<span class="chip ${r.best >= Math.ceil(r.total * 0.7) ? "accent" : "warn"}">מבחן ${r.best}/${r.total}</span>` : ""}
      <div class="pstats">${peopleStatus(l.id)}</div>${stateChip(mine)}</a>`;
}
function phaseBItem(b) {
  if (b.lesson) return lessonRow(LESSON_BY_ID[b.lesson]);
  return `<div class="card"><div class="meta"><span class="chip violet">${esc(b.when)}</span><span>תחנה ${b.stage}</span></div><h3>${esc(b.title)}</h3><p class="small">${esc(b.goal)}</p><p class="small muted">מקורות: ${b.sources.map(esc).join(" · ")}</p></div>`;
}
export function viewLessons() {
  const weeks = [1, 2, 3];
  return `${learnTabs()}
  <div class="view-head"><div><h1>שיעורים</h1><p class="lead">שלב א': התמונה המלאה, 3 שבועות ו-10 שיעורים. שלב ב': סדנאות מעשיות, שכל אחת נגמרת בתוצר באפליקציה.</p></div></div>
  <div class="prog-grid">${PEOPLE.map(n => { const d = personDone(n); return `<section class="card prog-card"><div class="meta"><span class="avatar-sm">${esc(n[0])}</span><b style="color:var(--ink)">${esc(n)}</b></div><div class="f-bar"><i style="width:${d / LESSONS.length * 100}%"></i></div><p class="small muted num">${d} מתוך ${LESSONS.length} שיעורים</p></section>`; }).join("")}</div>
  ${weeks.map(w => `<section class="list"><h2 class="section-title">שבוע ${w}</h2>${LESSONS.filter(l => l.week === w).map(lessonRow).join("")}</section>`).join("")}
  <section class="list"><h2 class="section-title">שלב ב': סדנאות תוך כדי עשייה</h2>
    ${PHASE_B.map(phaseBItem).join("")}
    <p class="small muted">את שאר הסדנאות נכתוב כשתגיעו לכל תחנה, על הבעיה האמיתית שבחרתם.</p></section>`;
}

export function sourceCard(s, main) {
  return `<a class="card source${main ? " main" : ""}" href="${esc(s.url)}" target="_blank" rel="noopener">
    <div class="meta"><span class="chip ${main ? "accent" : ""}">${main ? "המקור המרכזי" : "להעשרה"}</span><span>${esc(s.type)}</span>${s.minutes ? `<span class="num">כ-${s.minutes} דק'</span>` : ""}</div>
    <b>${esc(s.title)} ↗</b></a>`;
}
export function optList(key, item, chosen, kind) {
  const answered = chosen != null;
  return `<div class="opts">${item.options.map((o, i) => {
    let cls = "";
    if (answered) cls = i === item.correct ? "right" : i === chosen ? "wrong" : "dim";
    return `<button type="button" class="opt ${cls}" data-${kind}="${key}|${i}"${answered ? " disabled" : ""}><span class="opt-l">${"אבגד"[i]}</span><span>${esc(o)}</span></button>`;
  }).join("")}</div>${answered ? `<div class="explain ${chosen === item.correct ? "ok" : "no"}"><b>${chosen === item.correct ? "נכון." : "לא בדיוק."}</b> ${esc(item.explain)}</div>` : ""}`;
}
export function quizBlock(l, D) {
  const st = quizState[l.id] || (quizState[l.id] = { answers: {} });
  const n = D.quiz.length, done = Object.keys(st.answers).length;
  const score = D.quiz.filter((q, i) => st.answers[i] === q.correct).length;
  const results = PEOPLE.map(p => { const r = (progOf(l.id, p) || {}).quiz; return r ? `<span class="meta">${esc(p)} <span class="chip ${r.best >= Math.ceil(r.total * 0.7) ? "accent" : "warn"}">${r.best}/${r.total}</span></span>` : `<span class="meta">${esc(p)} <span class="chip">עוד לא נבחן</span></span>`; }).join("");
  return `<section class="card quiz" id="quiz"><div class="idea-top"><div><h2>מבחן סיכום</h2><p class="small muted">${n} שאלות. אחרי כל תשובה תקבל הסבר. ציון עובר: ${Math.ceil(n * 0.7)} ומעלה.</p></div><div class="quiz-count num">${done}/${n}</div></div>
    <div class="pstats-row">${results}</div>
    ${D.quiz.map((q, i) => `<div class="qitem"><p class="qq"><span class="qn">${i + 1}</span>${esc(q.q)}</p>${optList(l.id + "|" + i, q, st.answers[i], "qa")}</div>`).join("")}
    ${done === n ? `<div class="score ${score >= Math.ceil(n * 0.7) ? "pass" : "fail"}"><span class="big">${score}/${n}</span><div><b>${score >= Math.ceil(n * 0.7) ? "עברת! השיעור סומן כ'קראתי'." : "עוד לא. חזור על הפרקים שטעית בהם ונסה שוב."}</b><p class="small">${score === n ? "ציון מושלם." : `טעית ב-${n - score} שאלות. ההסברים מופיעים מתחת לכל אחת.`}</p></div><button type="button" class="btn small" data-qreset="${l.id}">מבחן חוזר</button></div>` : ""}
  </section>`;
}
export function viewDeepLesson(l, D) {
  const p = progOf(l.id, state.me) || {};
  const idx = LESSONS.indexOf(l), prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  return `${learnTabs()}
  <article class="lesson">
    <div class="meta"><a href="#lessons">שיעורים</a><span>›</span><span>${lessonWhere(l)} · תחנה ${l.stage}</span><span class="num">כ-${D.minutes} דק' כולל מבחן ומשימה</span></div>
    <h1>${esc(l.title)}</h1>
    <div class="pstats-row">${PEOPLE.map(n => `<span class="meta">${esc(n)} ${stateChip(lessonState(l.id, n))}</span>`).join("")}</div>
    <section class="card objectives"><h2>בסוף השיעור תדע</h2><ul>${D.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul>
      <nav class="toc">${D.sections.map((sec, i) => `<a href="#" data-goto="sec-${i}">${esc(sec.title)}</a>`).join("")}<a href="#" data-goto="quiz">מבחן סיכום</a></nav></section>
    ${D.sections.map((sec, i) => {
      const key = l.id + "|" + i, chosen = checkState[key];
      return `<section class="card chapter" id="sec-${i}"><h2>${esc(sec.title)}</h2><div class="ai-text lesson-body">${md(sec.body)}</div>
        ${sec.check ? `<div class="check"><p class="qq"><span class="qn">?</span><b>בדוק את עצמך:</b> ${esc(sec.check.q)}</p>${optList(key, sec.check, chosen, "ck")}</div>` : ""}</section>`;
    }).join("")}
    <section class="card takeaways"><h2>מה חייבים לזכור</h2><ol>${D.takeaways.map(t => `<li>${esc(t)}</li>`).join("")}</ol></section>
    ${quizBlock(l, D)}
    <section class="card step"><span class="step-n">✎</span><h2>המשימה לשבוע</h2><p>${esc(l.task)}</p>
      <button type="button" class="btn ${p.applied ? "" : "primary"}" data-prog="applied" data-lid="${l.id}">${p.applied ? "✓ יישמתי את המשימה" : "סימון: יישמתי את המשימה"}</button></section>
    <details class="card enrich"><summary><b>להעשרה בלבד</b> <span class="small muted">· לא חובה, הכל כבר בשיעור</span></summary>${sourceCard(l.source, false)}${(l.extra || []).map(x => sourceCard(x, false)).join("")}</details>
    <nav class="pager">${prev ? `<a class="btn ghost" href="#lesson-${prev.id}">→ ${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a class="btn ghost" href="#lesson-${next.id}">${esc(next.title)} ←</a>` : ""}</nav>
  </article>`;
}
export function viewLesson() {
  const l = LESSON_BY_ID[state.lessonId];
  if (!l) return `<div class="empty"><p>השיעור לא נמצא.</p><a class="btn" href="#lessons">לכל השיעורים</a></div>`;
  if (DEEP[l.id]) return viewDeepLesson(l, DEEP[l.id]);
  const p = progOf(l.id, state.me) || {};
  const answers = p.answers || [];
  const iAnswered = answers.some(a => a && a.trim());
  const idx = LESSONS.indexOf(l), prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const others = PEOPLE.filter(n => n !== state.me);
  return `${learnTabs()}
  <article class="lesson">
    <div class="meta"><a href="#lessons">שיעורים</a><span>›</span><span>${lessonWhere(l)} · תחנה ${l.stage}</span><span class="num">כ-${l.minutes} דק'</span></div>
    <h1>${esc(l.title)}</h1>
    <p class="lead">${esc(l.goal)}</p>
    <div class="pstats-row">${PEOPLE.map(n => `<span class="meta">${esc(n)} ${stateChip(lessonState(l.id, n))}</span>`).join("")}</div>
    <section class="card step"><span class="step-n">1</span><h2>השיעור</h2><div class="ai-text lesson-body">${md(l.body)}</div></section>
    <section class="card step"><span class="step-n">2</span><h2>המקור החיצוני</h2>${sourceCard(l.source, true)}${(l.extra || []).map(s => sourceCard(s, false)).join("")}</section>
    <section class="card step"><span class="step-n">3</span><h2>המשימה לשבוע</h2><p>${esc(l.task)}</p></section>
    <section class="card step"><span class="step-n">4</span><h2>שאלות סיכום</h2>
      <p class="small muted">ענו במילים שלכם, בלי להסתכל בחומר. לשלוף מהזיכרון זה מה שמקבע את הידע. התשובות של השותפים נחשפות אחרי שעניתם.</p>
      <form id="answers-form" data-lid="${l.id}">${l.questions.map((q, i) => `
        <div class="field"><label for="ans-${l.id}-${i}">${i + 1}. ${esc(q)}</label><textarea id="ans-${l.id}-${i}" data-i="${i}">${esc(answers[i] || "")}</textarea>
        ${iAnswered ? others.map(n => { const a = ((progOf(l.id, n) || {}).answers || [])[i]; return a && a.trim() ? `<div class="peer"><b>${esc(n)}:</b> ${esc(a)}</div>` : ""; }).join("") : ""}</div>`).join("")}
        <div class="form-err" id="ans-msg"></div>
        <div class="form-actions"><button type="submit" class="btn">שמירת התשובות</button></div>
      </form></section>
    <section class="card done-bar">
      <button type="button" class="btn ${p.read ? "" : "primary"}" data-prog="read" data-lid="${l.id}">${p.read ? "✓ קראתי" : "סיימתי לקרוא"}</button>
      <button type="button" class="btn ${p.applied ? "" : p.read ? "primary" : ""}" data-prog="applied" data-lid="${l.id}">${p.applied ? "✓ יישמתי את המשימה" : "יישמתי את המשימה"}</button>
    </section>
    <nav class="pager">${prev ? `<a class="btn ghost" href="#lesson-${prev.id}">→ ${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a class="btn ghost" href="#lesson-${next.id}">${esc(next.title)} ←</a>` : ""}</nav>
  </article>`;
}

export function viewGlossary() {
  return `${learnTabs()}
  <div class="view-head"><div><h1>מילון מושגים</h1><p class="lead">${GLOSSARY.length} מושגים בסיסיים, בעברית פשוטה. כל מושג מקושר לשיעור שבו הוא מוסבר.</p></div></div>
  <div class="field"><label for="g-search">חיפוש</label><input id="g-search" type="search" placeholder="למשל: SAFE, וסטינג, שימור"></div>
  <div class="gloss">${GLOSSARY.map(([t, en, d, lid]) => `<div class="card gterm" data-q="${esc((t + " " + en + " " + d).toLowerCase())}">
    <div class="meta"><b class="gt">${esc(t)}</b>${en ? `<span dir="ltr">${esc(en)}</span>` : ""}</div><p>${esc(d)}</p>
    ${LESSON_BY_ID[lid] ? `<a class="small" href="#lesson-${lid}">בשיעור: ${esc(LESSON_BY_ID[lid].title)}</a>` : ""}</div>`).join("")}</div>
  <p class="empty" id="g-empty" hidden>לא נמצא מושג. אפשר לשאול אותי בשיחה ואוסיף אותו.</p>`;
}

export function viewLibrary() {
  const custom = state.data.library.slice().sort(byNewest).map(s => ({ ...s, custom: true }));
  const all = [...LIBRARY, ...custom];
  return `${learnTabs()}
  <div class="view-head"><div><h1>ספרייה</h1><p class="lead">כל המקורות במקום אחד, ולכל אחד מקום לתובנות של כל מייסד. תובנה טובה היא משפט אחד שמשנה איך תעבדו.</p></div>
    <div class="actions"><button type="button" class="btn primary" data-add="library">מקור חדש</button></div></div>
  <div class="list">${all.map(s => {
    const notes = state.data.libnotes.filter(n => n.sourceId === s.id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const u = safeUrl(s.url);
    return `<article class="card">
      <div class="meta"><span class="chip ${s.custom ? "violet" : ""}">${esc(s.type || "מקור")}</span>${s.minutes ? `<span class="num">כ-${s.minutes} דק'</span>` : ""}${s.lesson && LESSON_BY_ID[s.lesson] ? `<a href="#lesson-${s.lesson}">${esc(LESSON_BY_ID[s.lesson].title)}</a>` : ""}${s.custom ? `<span>הוסיף/ה: ${esc(s.createdBy || "")}</span>` : ""}</div>
      <h3>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a>` : esc(s.title)}</h3>
      ${s.why ? `<p class="small muted">${esc(s.why)}</p>` : ""}
      ${notes.length ? `<div class="linked">${notes.map(n => `<div class="note"><b>${esc(n.person)}:</b> ${esc(n.text)} ${n.person === state.me ? `<button type="button" class="btn small ghost danger" data-del="libnotes" data-id="${esc(n.id)}">מחיקה</button>` : ""}</div>`).join("")}</div>` : ""}
      <form class="note-form" data-src="${esc(s.id)}"><input type="text" id="note-${esc(s.id)}" placeholder="התובנה שלי מהמקור הזה" aria-label="תובנה"><button type="submit" class="btn small">הוספה</button></form>
      ${s.custom ? `<div class="row-actions">${deleteBtn("library", s.id)}</div>` : ""}
    </article>`;
  }).join("")}</div>`;
}

export function homeCycleCard() {
  const c = state.data.meta.find(m => m.id === "cycle");
  if (!c || !c.goal) return `<section class="card"><h2>מחזור 6 שבועות</h2><p class="small muted">יעד אחד ושלוש תוצאות מדידות לכל 6 שבועות, ורטרוספקטיבה בסוף. כך עובדים צוותים במשרה חלקית בלי ללכת לאיבוד.</p><div><button type="button" class="btn small primary" data-cycle="1">הגדרת מחזור ראשון</button></div></section>`;
  const end = c.start ? new Date(new Date(c.start + "T12:00:00").getTime() + 42 * 86400000) : null;
  const left = end ? Math.ceil((end - Date.now()) / 86400000) : null;
  return `<section class="card"><div class="meta"><b style="color:var(--ink)">מחזור 6 שבועות</b>${left != null ? `<span class="chip ${left < 0 ? "bad" : left <= 7 ? "warn" : ""}">${left < 0 ? "הסתיים: זמן לרטרוספקטיבה" : `עוד ${left} ימים`}</span>` : ""}</div>
    <h3>${esc(c.goal)}</h3><ol class="small">${["r1", "r2", "r3"].filter(k => c[k]).map(k => `<li>${esc(c[k])}</li>`).join("")}</ol>
    <div><button type="button" class="btn small" data-cycle="1">עדכון</button></div></section>`;
}
export function homeLearnCard() {
  const nx = nextLessonFor(state.me);
  return `<section class="card"><h2>הלמידה</h2>
    ${nx ? `<p class="small muted">השיעור הבא שלך</p><a class="lesson-next" href="#lesson-${nx.id}"><b>${esc(nx.title)}</b><span class="muted small">${lessonWhere(nx)} · כ-${lessonMinutes(nx)} דק'</span></a>` : `<p>סיימת את כל השיעורים שנכתבו עד עכשיו. 🎉</p>`}
    <div class="list" style="gap:6px">${PEOPLE.map(n => `<div class="f-row"><span class="small">${esc(n)}</span><div class="f-bar"><i style="width:${personDone(n) / LESSONS.length * 100}%"></i></div><b>${personDone(n)}</b></div>`).join("")}</div>
    <div><a class="btn small" href="#map">למפת הדרך</a></div></section>`;
}

export async function saveProgress(lid, patch) {
  const cur = progOf(lid, state.me) || { lessonId: lid, person: state.me, read: false, applied: false, answers: [] };
  const doc = { lessonId: lid, person: state.me, read: !!cur.read, applied: !!cur.applied, answers: cur.answers || [], ...patch, updatedAt: Date.now() };
  if (doc.applied) doc.read = true;
  await saveDoc("progress", lid + "__" + state.me, doc);
}
