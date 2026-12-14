// Work screens: home, ideas, problem page, talks, meetings, tasks, log.
import { CLAUDE, CRITERIA, LOG_KINDS, OWNERS, PEOPLE, RESEARCH_KINDS, SOURCES, STATUS, TALK_KINDS, TARGET, TASK_STATUS } from "./config.js?v=202612141808";
import { COMMIT_LEVELS, EVIDENCE, INTERVIEW_SCRIPT, STAGES } from "./content/learning.js?v=202612141808";
import { byNewest, claudeScoreOf, daysSince, esc, lsGet, fmtDate, fmtTs, gapsOf, hasRated, md, problemById, problemTitle, problemsActive, rankOf, safeUrl, scoreOf, stClass, todayISO, totalOf, valLine, valOf, wasEdited } from "./helpers.js?v=202612141808";
import { isFounder, state } from "./state.js?v=202612141808";
import { currentStage, gateList, homeCycleCard, homeLearnCard } from "./views-learn.js?v=202612141808";

export function deleteBtn(col, id) { return `<button type="button" class="btn small ghost danger" data-del="${col}" data-id="${esc(id)}">מחיקה</button>`; }
export function editBtn(col, id) { return `<button type="button" class="btn small ghost" data-edit="${col}" data-id="${esc(id)}">עריכה</button>`; }
export function filterBar(key, map) {
  return `<div class="filters" role="group">${Object.entries(map).map(([k, v]) => `<button type="button" data-filter="${key}" data-v="${esc(k)}" aria-pressed="${String(state.filters[key] === k)}">${esc(v)}</button>`).join("")}</div>`;
}
export function statement(p) {
  const what = p.what ? `מתקשה ב${esc(p.what)}` : `<span class="missing">חסר: במה הוא מתקשה?</span>`;
  const how = p.workaround ? `היום מתמודדים באמצעות ${esc(p.workaround)}` : `<span class="missing">חסר: איך מתמודדים היום?</span>`;
  return `<p class="statement"><b>${esc(p.who || "מישהו")}</b> ${what}${p.when ? ` כאשר ${esc(p.when)}` : ""}. ${how}${p.cost ? `, וזה עולה להם ${esc(p.cost)}` : ""}.</p>`;
}

export function nextStep() {
  const P = problemsActive().filter(p => p.status !== "dropped");
  const n = problemsActive().length;
  const bothScored = P.filter(p => PEOPLE.every(x => hasRated(p.id, x))).length;
  const short = P.filter(p => p.status === "short" || p.status === "top").length;
  const top = P.filter(p => p.status === "top").length;
  if (n < 30) return { stage: "תחנה 2 · איסוף", text: `אספו עוד ${30 - n} בעיות לפחות. בלי לסנן, בלי לשפוט, ובלי לחשוב על פתרונות. היעד: 30 עד 50 בשבועיים.`, href: "#ideas", cta: "לרעיונות" };
  if (bothScored < Math.min(P.length, 15)) return { stage: "תחנה 2 · קיבוץ ודירוג", text: "תנו לכל בעיה נושא כדי לאחד בעיות דומות. אחר כך כל אחד מדרג לבד, ואז מדברים על הפערים בפגישה השבועית.", href: "#ideas", cta: "לרעיונות" };
  if (short < 5) return { stage: "תחנה 2 · רשימה קצרה", text: "בחרו 5 עד 10 בעיות עם הציון הגבוה ביותר והעבירו אותן לרשימה הקצרה.", href: "#ideas", cta: "לרעיונות" };
  if (top < 3) return { stage: "תחנה 2 · מחקר שולחני", text: "לכל בעיה ברשימה הקצרה: מי המתחרים, על מה הלקוחות שלהם מתלוננים, כמה הם גייסו. בסוף בוחרים 3 מובילות.", href: "#ideas", cta: "לרעיונות" };
  const tops = P.filter(p => p.status === "top").map(p => [p, valOf(p.id)]).sort((a, b) => b[1].n - a[1].n);
  const [bp, bv] = tops[0];
  if (bv.n < 25 || bv.selfPct < 60 || bv.spendPct < 40 || bv.commits < 5) return { stage: "תחנה 3 · אימות מול לקוחות", text: `בבעיה המובילה ("${bp.title}"): ${bv.n}/25 ראיונות · ${bv.selfPct}%/60% תיארו בעצמם · ${bv.spendPct}%/40% כבר משלמים · ${bv.commits}/5 מחויבויות.`, href: "#problem-" + bp.id, cta: "לעמוד הבעיה" };
  return { stage: "תחנה 4 · פתרון ו-MVP", text: `"${bp.title}" עברה את שער האימות. הגיע הזמן לתכנן MVP שאפשר לבנות ב-6–10 שבועות.`, href: "#lesson-l4", cta: "לשיעור MVP" };
}

/** Weekly reminder to download a full copy of the data. */
function backupCard() {
  const last = +lsGet("founders-backup-at") || 0;
  const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
  const stale = days == null || days >= 7;
  return `<section class="card backup"><div class="idea-top"><div><h2>גיבוי נתונים</h2>
    <p class="small muted">קובץ אחד עם כל המידע באפליקציה. כדאי להוריד פעם בשבוע ולשמור בדרייב של הסטרטאפ.</p></div>
    <button type="button" class="btn small ${stale ? "primary" : ""}" data-act="backup">הורדת גיבוי</button></div>
    <p class="small ${stale ? "warn-text" : "muted"}">${days == null ? "עוד לא נעשה גיבוי מהמכשיר הזה." : days === 0 ? "גיבוי אחרון: היום." : `גיבוי אחרון מהמכשיר הזה: לפני ${days} ימים.`}</p></section>`;
}
export function viewHome() {
  const P = problemsActive();
  const cnt = s => P.filter(p => p.status === s).length;
  const funnel = [["כל הבעיות", P.length], ["רשימה קצרה", cnt("short") + cnt("top")], ["3 המובילות", cnt("top")]];
  const maxF = Math.max(1, ...funnel.map(f => f[1]));
  const week = Date.now() - 7 * 86400000;
  const perPerson = PEOPLE.map(n => [n, P.filter(p => p.createdBy === n && (p.createdAt || 0) >= week).length]);
  const ns = nextStep();
  const myTasks = state.data.tasks.filter(t => t.status !== "done" && (t.owner === state.me || t.owner === "both")).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  const weeklies = state.data.talks.filter(t => t.kind === "weekly").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const lastW = weeklies[0];
  const dW = lastW ? daysSince(lastW.date) : null;
  const ranked = P.filter(p => p.status !== "dropped" && rankOf(p) != null).sort((a, b) => rankOf(b) - rankOf(a)).slice(0, 5);
  return `
  <div class="view-head"><div><h1>שלום ${esc(state.me || "")}</h1><p class="lead">איפה אנחנו במשפך הרעיונות, ומה הצעד הבא.</p></div></div>
  <section class="card next"><span class="stage">${esc(ns.stage)}</span><p>${esc(ns.text)}</p><div><a class="btn primary" href="${ns.href}">${esc(ns.cta)}</a></div></section>
  <div class="grid">
    <section class="card"><h2>יעד האיסוף</h2>
      <div class="goal"><div class="f-bar" role="img" aria-label="${P.length} מתוך ${TARGET}"><i style="width:${Math.min(100, P.length / TARGET * 100)}%"></i></div>
      <p class="small muted num">${P.length} בעיות מתוך יעד של ${TARGET}</p></div>
      <div class="meta">${perPerson.map(([n, c]) => `<span class="chip">${esc(n)}: ${c} השבוע</span>`).join("")}</div>
    </section>
    <section class="card"><h2>המשפך</h2><div class="funnel">${funnel.map(([l, v]) => `<div class="f-row"><span class="small">${l}</span><div class="f-bar"><i style="width:${v / maxF * 100}%"></i></div><b>${v}</b></div>`).join("")}</div></section>
    <section class="card"><h2>פגישה שבועית</h2>
      ${lastW ? `<p><span class="big">${dW}</span> <span class="muted">ימים מאז הפגישה האחרונה (${fmtDate(lastW.date)})</span></p>${dW > 7 ? `<span class="chip warn">עבר יותר משבוע</span>` : ""}` : `<p class="muted">עוד לא תיעדתם פגישה שבועית. קבעו שעה קבועה בשבוע.</p>`}
      <div class="row-actions"><button type="button" class="btn small" data-add="talks" data-preset="weekly">סיכום פגישה שבועית</button><a class="btn small ghost" href="#meetings">כל הפגישות</a></div>
    </section>
  </div>
  ${(() => { const st = STAGES.find(x => x.id === currentStage()); return st ? `<section class="card"><div class="idea-top"><div><span class="stage">תחנה ${esc(st.n)} · ${esc(st.title)}</span><h2>שער המעבר שלכם עכשיו</h2></div><a class="btn small" href="#map">למפת הדרך</a></div>${gateList(st)}</section>` : ""; })()}
  <div class="grid">
    ${homeLearnCard()}
    ${homeCycleCard()}
    <section class="card"><h2>המשימות שלי</h2>${myTasks.length ? `<div class="list">${myTasks.slice(0, 6).map(t => `<div class="meta"><span class="chip ${t.status === "doing" ? "accent" : ""}">${TASK_STATUS[t.status] || ""}</span><span style="color:var(--ink)">${esc(t.title)}</span>${t.due ? `<span class="num">${fmtDate(t.due)}</span>` : ""}</div>`).join("")}</div>` : `<p class="muted">אין משימות פתוחות.</p>`}<div><a href="#tasks" class="btn small">לכל המשימות</a></div></section>
    <section class="card"><h2>הבעיות המובילות</h2><p class="small muted">מתוך הבעיות שכבר דירגת. ממוצע המייסדים בלבד.</p>${ranked.length ? `<ol class="list" style="margin:0;padding-inline-start:20px">${ranked.map(p => `<li><a href="#problem-${esc(p.id)}"><b>${esc(p.title)}</b></a> <span class="muted num">${rankOf(p).toFixed(1)}</span></li>`).join("")}</ol>` : `<p class="muted">עוד לא דירגתם בעיות.</p>`}<div><a href="#ideas" class="btn small">לרעיונות</a></div></section>
  </div>
  ${backupCard()}`;
}

export function ideaRow(p) {
  const st = p.status || "inbox", mine = scoreOf(p.id, state.me), r = rankOf(p), founder = isFounder();
  const nRes = state.data.research.filter(x => x.problemId === p.id).length, v = valOf(p.id);
  return `<a class="card idea-row" href="#problem-${esc(p.id)}">
    <div class="idea-main"><div class="meta">${p.example ? `<span class="chip ex">דוגמה</span>` : ""}<span class="chip ${stClass(st)}">${STATUS[st]}</span>${p.cluster ? `<span class="chip">${esc(p.cluster)}</span>` : ""}${founder && !mine && st !== "dropped" ? `<span class="chip warn">ממתין לדירוג שלך</span>` : ""}</div>
      <h3>${esc(p.title)}</h3>
      <div class="meta small">${[...PEOPLE, CLAUDE].map(n => `<span class="pstat ${hasRated(p.id, n) ? "applied" : ""}" title="${esc(n)} ${hasRated(p.id, n) ? "דירג" : "עוד לא דירג"}">${esc(n[0])}</span>`).join("")}<span>${nRes} פריטי מחקר</span>${v.n ? `<span>${v.n} ראיונות · ${v.commits} מחויבויות</span>` : ""}<span>${esc(p.createdBy || "")}</span></div></div>
    ${!founder ? "" : mine && r != null ? `<div class="score-badge"><span class="big">${r.toFixed(1)}</span><small>ממוצע</small></div>` : `<div class="score-badge dim"><span class="big">?</span><small>${mine ? "" : "דרג כדי לראות"}</small></div>`}
  </a>`;
}
export function viewIdeasHub() {
  const f = state.filters.problems;
  const all = state.data.problems;
  const cnt = s => all.filter(p => (p.status || "inbox") === s).length;
  const pending = all.filter(p => p.status !== "dropped" && !scoreOf(p.id, state.me)).length;
  let list = all.slice();
  if (f === "pending") list = list.filter(p => p.status !== "dropped" && !scoreOf(p.id, state.me));
  else if (f !== "all") list = list.filter(p => (p.status || "inbox") === f);
  else list = list.filter(p => p.status !== "dropped");
  const order = { top: 0, short: 1, inbox: 2, dropped: 3 };
  list.sort((a, b) => (order[a.status || "inbox"] - order[b.status || "inbox"]) || ((rankOf(b) ?? -1) - (rankOf(a) ?? -1)) || byNewest(a, b));
  return `
  <div class="view-head"><div><h1>רעיונות</h1><p class="lead">כל המשפך במקום אחד: בעיות, דירוג עיוור, מחקר ואימות. לחיצה על בעיה פותחת את כל מה שידוע עליה.</p></div>
    <div class="actions"><button type="button" class="btn primary" data-add="problems">בעיה חדשה</button></div></div>
  <div class="funnel-strip">
    <div><b class="num">${problemsActive().length}</b><span>בעיות</span></div><i aria-hidden="true">←</i>
    <div><b class="num">${cnt("short") + cnt("top")}</b><span>רשימה קצרה</span></div><i aria-hidden="true">←</i>
    <div><b class="num">${cnt("top")}</b><span>מובילות</span></div>
  </div>
  ${filterBar("problems", { all: "פעילות", ...(isFounder() ? { pending: `ממתינות לדירוג שלי (${pending})` } : {}), top: STATUS.top, short: STATUS.short, inbox: STATUS.inbox, dropped: STATUS.dropped })}
  ${list.length ? `<div class="list">${list.map(ideaRow).join("")}</div>`
    : `<div class="empty"><p>${f === "all" ? "עוד אין בעיות. מקורות לבעיות: מה שהצוות טוב בו, כאב אישי, מה השתנה בעולם, איפה משלמים הרבה, ומטלות מעיקות שאף אחד לא רוצה לפתור." : f === "pending" ? "דירגת את כל הבעיות הפעילות. 👏" : "אין בעיות בסטטוס הזה."}</p>${f === "all" ? `<button type="button" class="btn primary" data-add="problems">הוספת הבעיה הראשונה</button>` : ""}</div>`}`;
}
export function viewProblem() {
  const p = problemById(state.problemId);
  if (!p) return `<div class="empty"><p>הבעיה לא נמצאה. אולי היא נמחקה.</p><a class="btn" href="#ideas">לכל הרעיונות</a></div>`;
  if (!isFounder()) return viewProblemLimited(p);
  const st = p.status || "inbox", mine = scoreOf(p.id, state.me), others = PEOPLE.filter(n => n !== state.me), othersScored = others.filter(n => hasRated(p.id, n));
  const r = rankOf(p), gaps = gapsOf(p.id);
  const res = state.data.research.filter(x => x.problemId === p.id).sort(byNewest);
  const ints = state.data.talks.filter(x => x.problemId === p.id && x.kind !== "weekly").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const decs = state.data.log.filter(x => x.problemId === p.id);
  const checklist = ["competitor", "review", "funding", "market"];
  const moves = Object.entries(STATUS).filter(([k]) => k !== st).map(([k, v]) => `<button type="button" class="btn small ${k === "dropped" ? "ghost danger" : ""}" data-status="${esc(p.id)}" data-v="${k}">${k === "dropped" ? "פסילה" : "→ " + v}</button>`).join("");
  return `
  <div class="meta"><a href="#ideas">רעיונות</a><span>›</span><span>${esc(p.title)}</span></div>
  <section class="card">
    <div class="idea-top"><div style="display:flex;flex-direction:column;gap:6px"><div class="meta">${p.example ? `<span class="chip ex">דוגמה</span>` : ""}<span class="chip ${stClass(st)}">${STATUS[st]}</span><span class="chip">${esc(SOURCES[p.source] || "")}</span>${p.cluster ? `<span class="chip">${esc(p.cluster)}</span>` : ""}<span>${esc(p.createdBy || "")} · ${fmtTs(p.createdAt)}</span></div><h1>${esc(p.title)}</h1></div>
      ${mine && r != null ? `<div class="score-badge"><span class="big">${r.toFixed(1)}</span><small>ממוצע משוקלל</small></div>` : ""}</div>
    ${statement(p)}${p.notes ? `<p class="small muted" style="white-space:pre-wrap">${esc(p.notes)}</p>` : ""}
    <div class="row-actions">${moves}${editBtn("problems", p.id)}${deleteBtn("problems", p.id)}</div>
  </section>
  <section class="card"><div class="idea-top"><h2>דירוג עיוור</h2><button type="button" class="btn small ${mine ? "" : "primary"}" data-score="${esc(p.id)}">${mine ? "עדכון הדירוג שלי" : "לדרג"}</button></div>
    <div class="meta">${PEOPLE.map(n => `<span>${esc(n)} ${hasRated(p.id, n) ? "דירג ✓" : "עוד לא דירג"}</span>`).join(" · ")}</div>
    ${mine ? `<div class="crit" style="--n:${PEOPLE.length}"><span class="h">קריטריון</span>${PEOPLE.map(n => `<span class="h">${esc(n)}${wasEdited(scoreOf(p.id, n)) ? ` <span title="הדירוג עודכן אחרי שנשמר לראשונה">✎</span>` : ""}</span>`).join("")}
      ${CRITERIA.map(([k, l, , w]) => `<span>${l} <span class="muted small">×${w}</span></span>${PEOPLE.map(n => { const s = scoreOf(p.id, n); return s ? pips(s[k]) : `<span class="muted small">—</span>`; }).join("")}`).join("")}</div>
      ${PEOPLE.some(n => wasEdited(scoreOf(p.id, n))) ? `<p class="small muted">✎ הדירוג עודכן אחרי שנשמר לראשונה.</p>` : ""}`
      : `<p class="small muted">${othersScored.length ? `${esc(othersScored.join(" ו-"))} כבר ${othersScored.length > 1 ? "דירגו" : "דירג"}. ` : ""}הציונים של השותפים נחשפים אחרי שתדרג בעצמך.</p>`}
    ${mine && gaps.length ? `<div class="gap-note"><b>פער של יותר מ-2 נקודות:</b> ${gaps.map(esc).join(" · ")}. נושא לפגישה השבועית.</div>` : ""}
    ${claudeBlock(p.id)}
  </section>
  <section class="card"><div class="idea-top"><h2>מחקר שולחני</h2><button type="button" class="btn small" data-add="research" data-pid="${esc(p.id)}">פריט מחקר</button></div>
    <div class="meta">${checklist.map(k => { const has = res.some(x => x.kind === k); return `<span class="chip ${has ? "accent" : ""}">${has ? "✓ " : ""}${RESEARCH_KINDS[k]}</span>`; }).join("")}</div>
    ${res.length ? `<div class="list">${res.map(x => { const u = safeUrl(x.url); return `<div class="linked"><div class="meta"><span class="chip ${x.kind === "ai" ? "violet" : "accent"}">${esc(RESEARCH_KINDS[x.kind] || "")}</span><b style="color:var(--ink)">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(x.title)} ↗</a>` : esc(x.title)}</b><span>${esc(x.createdBy || "")}</span></div>${x.note ? (x.kind === "ai" ? `<details class="ai-box"><summary>הצגת הניתוח</summary><div class="ai-text">${md(x.note)}</div></details>` : `<p class="small" style="white-space:pre-wrap">${esc(x.note)}</p>`) : ""}<div class="row-actions">${x.kind === "ai" ? "" : editBtn("research", x.id)}${deleteBtn("research", x.id)}</div></div>`; }).join("")}</div>` : `<p class="small muted">עוד אין ממצאים. צעדי המחקר: מתחרים, ביקורות של 2–3 כוכבים, מי נכשל, מודעות דרושים, וגודל שוק מלמטה למעלה.</p>`}
  </section>
  <section class="card"><div class="idea-top"><h2>אימות מול לקוחות</h2><button type="button" class="btn small" data-add="talks" data-preset="customer" data-pid="${esc(p.id)}">תיעוד ראיון</button></div>
    ${valLine(p.id)}<p class="small muted">שער המעבר: 25 ראיונות, 60% תיארו בעצמם, 40% כבר משלמים, 5 מחויבויות.</p>
    ${ints.length ? `<div class="list">${ints.map(t => `<div class="linked"><div class="meta"><span class="num">${fmtDate(t.date)}</span><b style="color:var(--ink)">${esc(t.withWhom || "")}</b>${t.role ? `<span>${esc(t.role)}</span>` : ""}${t.evidence ? `<span class="chip ${COMMIT_LEVELS.includes(t.evidence) ? "accent" : t.evidence === "compliment" ? "bad" : "sky"}">${esc(EVIDENCE[t.evidence] || "")}</span>` : ""}</div>${t.insights ? `<p class="small" style="white-space:pre-wrap">${esc(t.insights)}</p>` : ""}</div>`).join("")}</div>` : ""}
  </section>
  ${decs.length ? `<section class="card"><h2>החלטות ולמידה</h2>${decs.map(l => `<div class="meta"><span class="chip ${l.kind === "learning" ? "warn" : "accent"}">${LOG_KINDS[l.kind] || ""}</span><span class="num">${fmtDate(l.date)}</span><b style="color:var(--ink)">${esc(l.title)}</b></div>`).join("")}</section>` : ""}`;
}

/** The problem page for the Claude account: the problem itself, editable only if Claude added it. */
/** Claude's separate rating on a founder's problem page: sealed until all three founders rated, never in the average. */
function claudeBlock(pid) {
  const s = claudeScoreOf(pid), total = totalOf(s);
  if (s) {
    return `<div class="claude-score"><div class="idea-top"><b>הדירוג של Claude</b><span class="chip violet num">${total != null ? total.toFixed(1) : "—"}</span></div>
      <p class="small muted">דעה נפרדת להשוואה. לא נכנס לממוצע ולא לבחירת המובילות.</p>
      <div class="crit" style="--n:1"><span class="h">קריטריון</span><span class="h">Claude</span>${CRITERIA.map(([k, l]) => `<span>${l}</span>${pips(s[k])}`).join("")}</div></div>`;
  }
  const text = hasRated(pid, CLAUDE)
    ? "Claude דירג. הציון שלו ייחשף אחרי ששלושתכם תדרגו, והוא לא נכנס לממוצע."
    : "Claude עוד לא דירג את הבעיה הזו.";
  return `<p class="small muted">${text}</p>`;
}

function viewProblemLimited(p) {
  const st = p.status || "inbox", mine = scoreOf(p.id, state.me);
  return `
  <div class="meta"><a href="#ideas">רעיונות</a><span>›</span><span>${esc(p.title)}</span></div>
  <section class="card">
    <div class="meta"><span class="chip ${stClass(st)}">${STATUS[st]}</span><span class="chip">${esc(SOURCES[p.source] || "")}</span>${p.cluster ? `<span class="chip">${esc(p.cluster)}</span>` : ""}<span>${esc(p.createdBy || "")} · ${fmtTs(p.createdAt)}</span></div>
    <h1>${esc(p.title)}</h1>
    ${statement(p)}${p.notes ? `<p class="small muted" style="white-space:pre-wrap">${esc(p.notes)}</p>` : ""}
    ${p.createdBy === state.me && !p.example ? `<div class="row-actions">${editBtn("problems", p.id)}</div>` : ""}
  </section>
  ${p.example ? "" : `<section class="card"><div class="idea-top"><h2>הדירוג שלי</h2><button type="button" class="btn small ${mine ? "" : "primary"}" data-score="${esc(p.id)}">${mine ? "עדכון הדירוג שלי" : "לדרג"}</button></div>
    <p class="small muted">הדירוג שלך נשמר בנפרד: הוא לא נכנס לממוצע של המייסדים, והם רואים אותו רק אחרי ששלושתם דירגו.</p>
    ${mine ? `<div class="crit" style="--n:1"><span class="h">קריטריון</span><span class="h">${esc(state.me)}</span>${CRITERIA.map(([k, l]) => `<span>${l}</span>${pips(mine[k])}`).join("")}</div>` : ""}
  </section>`}`;
}

export function pips(v) { return `<span class="pips" aria-label="${v || 0} מתוך 5">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= (+v || 0) ? "on" : ""}"></i>`).join("")}</span>`; }

export function viewTalks() {
  const f = state.filters.talks;
  const list = state.data.talks.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || byNewest(a, b))
    .filter(t => t.kind !== "weekly").filter(t => f === "all" || f === "weekly" || (f === "external" ? t.kind === "advisor" || t.kind === "investor" : t.kind === f));
  return `
  <div class="view-head"><div><h1>שיחות</h1><p class="lead">כל מי שאתם מדברים איתו מחוץ לצוות: לקוחות פוטנציאליים, יועצים ומשקיעים. תעדו באותו יום, כל עוד הפרטים טריים.</p></div>
    <div class="actions"><button type="button" class="btn primary" data-add="talks" data-preset="customer">ראיון לקוח</button><button type="button" class="btn" data-add="talks" data-preset="external">יועץ / משקיע</button></div></div>
  <details class="card script"><summary><b>תסריט ראיון (כ-30 דקות, ברוח The Mom Test)</b></summary><ol>${INTERVIEW_SCRIPT.map(q => `<li>${esc(q)}</li>`).join("")}</ol><p class="small muted">כללים: מדברים על החיים שלהם, לא על הרעיון. שואלים על העבר, לא על העתיד. מקשיבים 80% מהזמן. בסוף תמיד מבקשים מחויבות.</p></details>
  ${filterBar("talks", { all: "הכל", customer: "לקוחות", external: "יועצים ומשקיעים" })}
  ${list.length ? `<div class="list">${list.map(t => t.kind === "weekly" ? `
    <article class="card"><div class="meta"><span class="chip accent">פגישה שבועית</span><span class="num">${fmtDate(t.date)}</span><span>תיעד/ה: ${esc(t.createdBy || "")}</span></div>
      <dl class="fields">${[["collected", "מדדים"], ["insights", "תובנות"], ["decisions", "החלטות"], ["blockers", "חסמים"], ["energy", "אנרגיה ועומס"], ["nextWeek", "לשבוע הבא"]].filter(([k]) => t[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(t[k])}</dd></div>`).join("")}</dl>
      ${(() => { const lk = state.data.tasks.filter(x => x.meetingId === t.id); return lk.length ? `<div class="linked"><span class="small muted" style="font-weight:700">משימות שיצאו מהפגישה</span>${lk.map(x => `<div class="meta"><span class="chip ${x.status === "done" ? "accent" : x.status === "doing" ? "sky" : ""}">${TASK_STATUS[x.status] || ""}</span><span>${esc(x.title)}</span><span class="muted">${esc(OWNERS[x.owner] || "")}${x.due ? " · " + fmtDate(x.due) : ""}</span></div>`).join("")}</div>` : ""; })()}
      <div class="row-actions">${editBtn("talks", t.id)}${deleteBtn("talks", t.id)}</div></article>` : `
    <article class="card"><div class="meta"><span class="chip ${t.kind === "customer" ? "warn" : ""}">${esc(TALK_KINDS[t.kind] || "")}</span><span class="num">${fmtDate(t.date)}</span>${t.problemId ? `<a href="#problem-${esc(t.problemId)}">${esc(problemTitle(t.problemId))}</a>` : ""}<span>תיעד/ה: ${esc(t.createdBy || "")}</span></div>
      <h3>${esc(t.withWhom)}${t.role ? ` <span class="muted small">· ${esc(t.role)}</span>` : ""}</h3>
      ${t.kind === "customer" ? `<div class="meta">${t.pain ? `<span>כאב ${pips(t.pain)}</span>` : ""}${t.selfDescribed === "yes" ? `<span class="chip accent">תיאר/ה בעצמו/ה</span>` : ""}${t.spends === "yes" ? `<span class="chip accent">כבר משלמים</span>` : ""}${t.evidence ? `<span class="chip ${COMMIT_LEVELS.includes(t.evidence) ? "accent" : t.evidence === "compliment" ? "bad" : "sky"}">${esc(EVIDENCE[t.evidence] || "")}</span>` : ""}</div>` : ""}
      <dl class="fields">${[["summary", "על מה דיברנו"], ["insights", "ציטוטים ותובנות"], ["workaround", "פתרון עוקף ועלות"], ["nextSteps", "צעדים הבאים"]].filter(([k]) => t[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(t[k])}</dd></div>`).join("")}</dl>
      <div class="row-actions">${editBtn("talks", t.id)}${deleteBtn("talks", t.id)}</div></article>`).join("")}</div>`
    : `<div class="empty"><p>עוד אין שיחות מתועדות. כשתסמנו 3 בעיות מובילות, זה המקום לתעד כל ראיון.</p></div>`}`;
}

export function teamTabs() {
  const t = [["meetings", "פגישות שבועיות"], ["tasks", "משימות"], ["log", "יומן החלטות"]];
  return `<nav class="subtabs" aria-label="צוות">${t.map(([k, l]) => `<a href="#${k}"${state.view === k ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`;
}
export function weeklyCard(t) {
  return `<article class="card"><div class="meta"><span class="chip accent">פגישה שבועית</span><span class="num">${fmtDate(t.date)}</span><span>תיעד/ה: ${esc(t.createdBy || "")}</span></div>
      <dl class="fields">${[["collected", "מדדים"], ["insights", "תובנות"], ["decisions", "החלטות"], ["blockers", "חסמים"], ["energy", "אנרגיה ועומס"], ["nextWeek", "לשבוע הבא"]].filter(([k]) => t[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(t[k])}</dd></div>`).join("")}</dl>
      ${(() => { const lk = state.data.tasks.filter(x => x.meetingId === t.id); return lk.length ? `<div class="linked"><span class="small muted" style="font-weight:700">משימות שיצאו מהפגישה</span>${lk.map(x => `<div class="meta"><span class="chip ${x.status === "done" ? "accent" : x.status === "doing" ? "sky" : ""}">${TASK_STATUS[x.status] || ""}</span><span>${esc(x.title)}</span><span class="muted">${esc(OWNERS[x.owner] || "")}${x.due ? " · " + fmtDate(x.due) : ""}</span></div>`).join("")}</div>` : ""; })()}
      <div class="row-actions">${editBtn("talks", t.id)}${deleteBtn("talks", t.id)}</div></article>`;
}
export function viewMeetings() {
  const list = state.data.talks.filter(t => t.kind === "weekly").sort((a, b) => (b.date || "").localeCompare(a.date || "") || byNewest(a, b));
  const last = list[0], d = last ? daysSince(last.date) : null;
  return `${teamTabs()}
  <div class="view-head"><div><h1>פגישות שבועיות</h1><p class="lead">60 דקות, באותו זמן כל שבוע: מדדים, תובנות, החלטות, חסמים ובדיקת אנרגיה. המשימות שיוצאות מהפגישה נכנסות ישר למשימות.</p></div>
    <div class="actions"><button type="button" class="btn primary" data-add="talks" data-preset="weekly">סיכום פגישה</button></div></div>
  ${last ? `<div class="meta"><span class="chip ${d > 7 ? "warn" : "accent"}">${d === 0 ? "הפגישה האחרונה היום" : `${d} ימים מאז הפגישה האחרונה`}</span></div>` : ""}
  ${list.length ? `<div class="list">${list.map(weeklyCard).join("")}</div>` : `<div class="empty"><p>עוד לא תיעדתם פגישה שבועית. קבעו שעה קבועה בשבוע, וזה ההרגל החשוב ביותר בשלב הזה.</p><button type="button" class="btn primary" data-add="talks" data-preset="weekly">סיכום פגישה ראשונה</button></div>`}`;
}
export function viewTasks() {
  const f = state.filters.tasks;
  const list = state.data.tasks.filter(t => f === "all" || t.owner === f || t.owner === "both");
  const today = todayISO();
  const col = s => list.filter(t => (t.status || "todo") === s).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  const fm = { all: "הכל" }; PEOPLE.forEach(p => fm[p] = p);
  return `${teamTabs()}
  <div class="view-head"><div><h1>משימות</h1><p class="lead">מי עושה מה, ועד מתי. כל משימה מהפגישה השבועית מקבלת כאן אחראי ותאריך.</p></div>
    <div class="actions"><button type="button" class="btn primary" data-add="tasks">משימה חדשה</button></div></div>
  ${filterBar("tasks", fm)}
  <div class="kanban">${Object.entries(TASK_STATUS).map(([s, l]) => { const items = col(s); return `<section class="col"><h3><span>${l}</span><span class="num">${items.length}</span></h3>
    ${items.length ? items.map(t => { const over = t.due && t.due < today && s !== "done"; return `<article class="card task${over ? " overdue" : ""}">
      <div class="meta"><span class="chip">${esc(OWNERS[t.owner] || t.owner || "")}</span>${t.meetingId ? `<span class="chip sky">מהפגישה ${fmtDate(t.meetingDate)}</span>` : ""}${t.due ? `<span class="num${over ? "" : ""}" ${over ? 'style="color:var(--bad);font-weight:700"' : ""}>${over ? "באיחור · " : ""}${fmtDate(t.due)}</span>` : ""}</div>
      <h3 style="${s === "done" ? "text-decoration:line-through;color:var(--muted)" : ""}">${esc(t.title)}</h3>${t.notes ? `<p class="small muted" style="white-space:pre-wrap">${esc(t.notes)}</p>` : ""}
      <div class="row-actions">${Object.keys(TASK_STATUS).filter(k => k !== s).map(k => `<button type="button" class="btn small" data-tstatus="${esc(t.id)}" data-v="${k}">→ ${TASK_STATUS[k]}</button>`).join("")}${editBtn("tasks", t.id)}${deleteBtn("tasks", t.id)}</div></article>`; }).join("") : `<p class="muted small">אין.</p>`}</section>`; }).join("")}</div>`;
}

export function viewLog() {
  const list = state.data.log.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || byNewest(a, b));
  return `${teamTabs()}
  <div class="view-head"><div><h1>יומן החלטות ולמידה</h1><p class="lead">כל החלטה משמעותית וכל לקח, עם הסיבה. כשתגיעו להסכם מייסדים ולגיוס, זה יהיה הזיכרון המשותף שלכם.</p></div>
    <div class="actions"><button type="button" class="btn primary" data-add="log">רשומה חדשה</button></div></div>
  ${list.length ? `<div class="timeline">${list.map(l => `<article class="card ${l.kind === "learning" ? "learning" : ""}">
    <div class="meta"><span class="chip ${l.kind === "learning" ? "warn" : "accent"}">${LOG_KINDS[l.kind] || ""}</span><span class="num">${fmtDate(l.date)}</span>${l.problemId ? `<span>${esc(problemTitle(l.problemId))}</span>` : ""}<span>${esc(l.createdBy || "")}</span></div>
    <h3>${esc(l.title)}</h3>${l.why ? `<p style="white-space:pre-wrap">${esc(l.why)}</p>` : ""}
    <div class="row-actions">${editBtn("log", l.id)}${deleteBtn("log", l.id)}</div></article>`).join("")}</div>`
    : `<div class="empty"><p>היומן ריק. החלטה ראשונה טובה: מתי נפגשים כל שבוע.</p></div>`}`;
}
