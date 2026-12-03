// Modal forms: generic form renderer and the field specs for every record type.
import { CRITERIA, LOG_KINDS, OWNERS, PEOPLE, RESEARCH_KINDS, SOURCES, TALK_KINDS, TASK_STATUS } from "./config.js?v=202612031920";
import { EVIDENCE } from "./content/learning.js?v=202612031920";
import { errText, esc, opts, problemById, rankOf, scoreOf, todayISO, weekStats } from "./helpers.js?v=202612031920";
import { state } from "./state.js?v=202612031920";
import { saveDoc } from "./store.js?v=202612031920";

export let currentSubmit = null;
export function fieldHTML(f, val) {
  const id = "f-" + f.id;
  const v = val ?? f.def ?? "";
  let input = "";
  if (f.type === "tasks") {
    return `<div class="field"><span class="lbl">${esc(f.label)}</span>${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ""}<div class="task-rows" id="${id}">${taskRowHTML()}</div><div><button type="button" class="btn small" data-addrow="${id}">+ עוד משימה</button></div></div>`;
  }
  if (f.type === "textarea") input = `<textarea id="${id}" name="${f.id}" placeholder="${esc(f.ph || "")}">${esc(v)}</textarea>`;
  else if (f.type === "select") input = `<select id="${id}" name="${f.id}">${f.optional ? `<option value="">—</option>` : ""}${opts(f.options, v)}</select>`;
  else if (f.type === "scale") input = `<input type="hidden" id="${id}" name="${f.id}" value="${esc(v)}"><div class="scale" role="group" aria-label="${esc(f.label)}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-scale="${id}" data-v="${n}" aria-pressed="${String(+v === n)}">${n}</button>`).join("")}</div>`;
  else input = `<input id="${id}" name="${f.id}" type="${f.type === "date" ? "date" : f.type === "url" ? "url" : "text"}" value="${esc(v)}" placeholder="${esc(f.ph || "")}"${f.list ? ` list="${id}-list"` : ""}>${f.list ? `<datalist id="${id}-list">${f.list.map(x => `<option value="${esc(x)}">`).join("")}</datalist>` : ""}`;
  return `<div class="field"><label for="${id}">${esc(f.label)}${f.req ? " *" : ""}</label>${input}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ""}</div>`;
}
export function taskRowHTML() {
  const ownerOpts = Object.entries(OWNERS).map(([k, v]) => `<option value="${k}"${k === state.me ? " selected" : ""}>${esc(v)}</option>`).join("");
  return `<div class="task-row"><input type="text" placeholder="מה צריך לעשות" aria-label="משימה"><select aria-label="אחראי">${ownerOpts}</select><input type="date" aria-label="עד מתי"><button type="button" class="icon" data-delrow aria-label="הסרת שורה">✕</button></div>`;
}
export function openForm({ title, intro, fields, values = {}, submitLabel = "שמירה", onSubmit }) {
  const m = document.getElementById("modal");
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="m-title">
    <div class="sheet-head"><h2 id="m-title">${esc(title)}</h2><button class="icon" type="button" data-close aria-label="סגירה">✕</button></div>
    ${intro ? `<p class="intro">${intro}</p>` : ""}
    <form id="m-form" novalidate>${fields.map(f => fieldHTML(f, values[f.id])).join("")}
      <div class="form-err" id="m-err"></div>
      <div class="form-actions"><button type="submit" class="btn primary">${esc(submitLabel)}</button><button type="button" class="btn ghost" data-close>ביטול</button></div>
    </form></div>`;
  m.hidden = false;
  currentSubmit = async () => {
    const vals = {};
    for (const f of fields) {
      if (f.type === "tasks") {
        vals[f.id] = [...document.querySelectorAll(`#f-${f.id} .task-row`)].map(r => {
          const [t, o, d] = r.querySelectorAll("input,select");
          return { title: t.value.trim(), owner: o.value, due: d.value };
        }).filter(x => x.title);
      } else vals[f.id] = (document.getElementById("f-" + f.id).value || "").trim();
    }
    const missing = fields.filter(f => f.req && !vals[f.id]);
    if (missing.length) { document.getElementById("m-err").textContent = "חסר: " + missing.map(f => f.label).join(", "); return; }
    const btn = m.querySelector("button[type=submit]");
    btn.disabled = true;
    try { await onSubmit(vals); closeModal(); }
    catch (e) { document.getElementById("m-err").textContent = errText(e); btn.disabled = false; }
  };
  const first = m.querySelector("input:not([type=hidden]),select,textarea");
  if (first) first.focus();
}
export function closeModal() { const m = document.getElementById("modal"); m.hidden = true; m.innerHTML = ""; currentSubmit = null; }

export function clusters() { return [...new Set(state.data.problems.map(p => p.cluster).filter(Boolean))]; }
export function problemOptions(onlyActive) {
  const list = state.data.problems.filter(p => !onlyActive || p.status !== "dropped").sort((a, b) => (rankOf(b) || 0) - (rankOf(a) || 0));
  return Object.fromEntries(list.map(p => [p.id, p.title]));
}
export const problemFields = () => [
  { id: "title", label: "כותרת קצרה", req: true, ph: "למשל: מעקב אחרי הרשאות בענן" },
  { id: "who", label: "מי מתקשה?", ph: "למשל: מנהלי IT בחברות של 50–200 עובדים" },
  { id: "what", label: "במה הוא מתקשה?", ph: "למשל: לדעת מי קיבל גישה למה" },
  { id: "when", label: "באיזה מצב?", ph: "למשל: כשעובד עוזב או מחליף תפקיד" },
  { id: "workaround", label: "איך מתמודדים עם זה היום?", ph: "למשל: אקסל שמתעדכן ידנית", hint: "אם אין לכם תשובה, הבעיה עוד לא ברורה מספיק" },
  { id: "cost", label: "כמה זה עולה להם?", ph: "זמן, כסף או סיכון" },
  { id: "source", label: "מאיפה הגיעה הבעיה?", type: "select", options: SOURCES, def: "pain" },
  { id: "cluster", label: "נושא (לקיבוץ בעיות דומות)", ph: "למשל: הרשאות, ענן, גיוס עובדים", list: clusters() },
  { id: "notes", label: "הערות", type: "textarea" }
];
export const researchFields = () => [
  { id: "problemId", label: "לאיזו בעיה זה שייך?", type: "select", options: problemOptions(true), req: true },
  { id: "kind", label: "סוג", type: "select", options: RESEARCH_KINDS, def: "competitor" },
  { id: "title", label: "כותרת", req: true, ph: "למשל: שם המתחרה, או תמצית התובנה" },
  { id: "url", label: "קישור", type: "url", ph: "https://" },
  { id: "note", label: "מה מצאנו", type: "textarea", ph: "מה הם עושים, כמה זה עולה, על מה לקוחות מתלוננים" }
];
export const externalTalkFields = () => [
  { id: "kind", label: "עם מי דיברנו?", type: "select", options: { advisor: TALK_KINDS.advisor, investor: TALK_KINDS.investor }, def: "advisor" },
  { id: "date", label: "תאריך", type: "date", def: todayISO(), req: true },
  { id: "withWhom", label: "שם", req: true },
  { id: "role", label: "תפקיד וארגון", ph: "למשל: CISO בחברת פינטק" },
  { id: "problemId", label: "קשור לבעיה", type: "select", options: problemOptions(false), optional: true },
  { id: "summary", label: "על מה דיברנו", type: "textarea" },
  { id: "insights", label: "מה למדנו", type: "textarea", hint: "הדבר הכי מפתיע ששמעתם. ציטוט מדויק שווה יותר מסיכום" },
  { id: "nextSteps", label: "צעדים הבאים", type: "textarea", ph: "למי לחזור, מה לבדוק, היכרות שהובטחה" }
];
export const customerFields = () => [
  { id: "date", label: "תאריך", type: "date", def: todayISO(), req: true },
  { id: "withWhom", label: "שם המרואיין/ת", req: true },
  { id: "role", label: "תפקיד, ארגון וגודל", ph: "למשל: CISO, פינטק, 800 עובדים" },
  { id: "problemId", label: "לאיזו בעיה", type: "select", options: problemOptions(true), optional: true },
  { id: "pain", label: "עוצמת הכאב שתיאר/ה", type: "scale", hint: "1 = לא באמת מפריע, 5 = כואב מאוד" },
  { id: "selfDescribed", label: "תיאר/ה את הבעיה בעצמו/ה כאחת מ-3 הבעיות המובילות שלו/ה?", type: "select", options: { no: "לא", yes: "כן" }, def: "no", hint: "בלי שהנחיתם אותו/ה לבעיה" },
  { id: "spends", label: "כבר מוציאים כסף או זמן משמעותי על פתרון עוקף?", type: "select", options: { no: "לא", yes: "כן" }, def: "no" },
  { id: "evidence", label: "הראיה החזקה ביותר שקיבלתם", type: "select", options: EVIDENCE, def: "problem", hint: "מחמאה היא לא ראיה. זמן, מוניטין, LOI ותשלום הם ראיות" },
  { id: "insights", label: "ציטוטים ותובנות", type: "textarea", hint: "ציטוט מדויק שווה יותר מסיכום" },
  { id: "workaround", label: "איך מתמודדים היום, ומה זה עולה", type: "textarea" },
  { id: "nextSteps", label: "המחויבות והצעד הבא", type: "textarea", ph: "פגישת המשך, הכרות, גישה לסביבת בדיקות…" }
];
export const weeklyFields = () => [
  { id: "date", label: "תאריך", type: "date", def: todayISO(), req: true },
  { id: "collected", label: "1. מדדים (5 דק')", type: "textarea", ph: "בעיות שנאספו, ראיונות שנערכו, מחויבויות שהתקבלו" },
  { id: "insights", label: "2. שלוש התובנות של השבוע, עם ציטוטים (15 דק')", type: "textarea" },
  { id: "decisions", label: "3. החלטות (15 דק')", type: "textarea", hint: "החלטה חשובה מעתיקים גם ליומן ההחלטות" },
  { id: "blockers", label: "4. חסמים (15 דק')", type: "textarea" },
  { id: "energy", label: "5. בדיקת אנרגיה ועומס (5 דק')", type: "textarea", ph: "איך כל אחד מרגיש עם הקצב?" },
  { id: "newTasks", label: "משימות לשבוע הבא", type: "tasks", hint: "כל שורה נכנסת אוטומטית למסך המשימות, עם אחראי ותאריך" }
];
export const taskFields = () => [
  { id: "title", label: "משימה", req: true },
  { id: "owner", label: "אחראי", type: "select", options: OWNERS, def: state.me || "Jose" },
  { id: "due", label: "עד מתי", type: "date" },
  { id: "status", label: "סטטוס", type: "select", options: TASK_STATUS, def: "todo" },
  { id: "notes", label: "פרטים", type: "textarea" }
];
export const logFields = () => [
  { id: "kind", label: "סוג", type: "select", options: LOG_KINDS, def: "decision" },
  { id: "date", label: "תאריך", type: "date", def: todayISO(), req: true },
  { id: "title", label: "מה החלטנו / מה למדנו", req: true },
  { id: "why", label: "למה", type: "textarea", hint: "בעוד חצי שנה תרצו לזכור למה, לא רק מה" },
  { id: "problemId", label: "קשור לבעיה", type: "select", options: problemOptions(false), optional: true }
];
export const libraryFields = () => [
  { id: "title", label: "שם המקור", req: true, ph: "למשל: הרצאה של YC על תמחור" },
  { id: "url", label: "קישור", type: "url", ph: "https://" },
  { id: "type", label: "סוג", ph: "מאמר / וידאו / ספר / פודקאסט" },
  { id: "minutes", label: "זמן משוער בדקות" },
  { id: "why", label: "למה כדאי", type: "textarea", ph: "מה למדתי או למה זה חשוב לנו" }
];
export const FIELDS = { library: libraryFields, problems: problemFields, research: researchFields, tasks: taskFields, log: logFields };

export function addOrEdit(col, id, preset, pid) {
  const existing = id ? state.data[col].find(x => x.id === id) : null;
  let fields, title;
  if (col === "talks") {
    const kind = existing ? existing.kind : preset;
    fields = kind === "weekly" ? weeklyFields() : kind === "customer" ? customerFields() : externalTalkFields();
    title = kind === "weekly" ? (existing ? "עריכת פגישה שבועית" : "סיכום פגישה שבועית") : kind === "customer" ? (existing ? "עריכת ראיון" : "תיעוד ראיון לקוח") : (existing ? "עריכת שיחה" : "סיכום שיחה");
  } else {
    fields = FIELDS[col]();
    title = { problems: "בעיה", research: "פריט מחקר", tasks: "משימה", log: "רשומה ביומן", library: "מקור לספרייה" }[col];
    title = (existing ? "עריכת " : "הוספת ") + title;
  }
  if (col === "research" && !Object.keys(problemOptions(true)).length) {
    openForm({ title: "קודם צריך בעיה", intro: "מחקר תמיד שייך לבעיה. הוסיפו בעיה במסך הרעיונות ואז חזרו לכאן.", fields: [], submitLabel: "לרעיונות", onSubmit: async () => { location.hash = "ideas"; } });
    return;
  }
  const values = existing ? { ...existing } : {};
  if (!existing && pid) values.problemId = pid;
  let intro = col === "problems" && !existing ? "תעדו בעיה, לא פתרון. אסור לכתוב כאן מה נבנה." : "";
  if (col === "talks" && !existing && preset === "weekly") {
    const w = weekStats();
    intro = `מהשבוע האחרון באפליקציה: <b>${w.probs}</b> בעיות חדשות · <b>${w.interviews}</b> ראיונות · <b>${w.commits}</b> מחויבויות. סדר היום: 60 דקות.`;
  }
  if (col === "talks" && !existing && preset === "customer") intro = "תעדו תוך 24 שעות מהשיחה. התסריט המלא נמצא בראש מסך השיחות.";
  if (col === "talks" && existing && existing.kind === "weekly") {
    const linked = state.data.tasks.filter(t => t.meetingId === existing.id);
    if (linked.length) intro = "משימות שכבר נוצרו מהפגישה הזו: " + linked.map(t => esc(t.title)).join(" · ") + ". אפשר לערוך אותן במסך המשימות. שורות חדשות למטה יתווספו.";
  }
  openForm({
    title, intro, fields, values,
    onSubmit: async (vals) => {
      const base = existing ? { ...existing } : { createdBy: state.me, createdAt: Date.now() };
      delete base.id;
      const newTasks = vals.newTasks || [];
      delete vals.newTasks;
      const doc = { ...base, ...vals, updatedAt: Date.now() };
      if (col === "talks" && !existing) doc.kind = preset === "weekly" ? "weekly" : preset === "customer" ? "customer" : vals.kind;
      if (col === "talks" && doc.pain) doc.pain = +doc.pain;
      if (col === "problems" && !existing) doc.status = "inbox";
      if (col === "problems" && existing && existing.example) doc.example = true;
      const savedId = await saveDoc(col, id, doc);
      let i = 0;
      for (const t of newTasks) {
        await saveDoc("tasks", null, { ...t, status: "todo", notes: "", meetingId: savedId, meetingDate: doc.date, createdBy: state.me, createdAt: Date.now() + (i++) });
      }
    }
  });
}

export function openScore(pid) {
  const p = problemById(pid); if (!p) return;
  const mine = scoreOf(pid, state.me) || {};
  openForm({
    title: "דירוג: " + p.title,
    intro: `מדרג/ת כ-${esc(state.me)}. דרגו לבד, בלי להתייעץ. אחרי שכולכם מדרגים, הפערים הגדולים יופיעו ותוכלו לדבר עליהם.`,
    fields: CRITERIA.map(([k, l, h]) => ({ id: k, label: l, type: "scale", hint: h, req: true })),
    values: mine,
    onSubmit: async (vals) => {
      const doc = { problemId: pid, person: state.me, updatedAt: Date.now() };
      CRITERIA.forEach(([k]) => doc[k] = +vals[k]);
      await saveDoc("scores", pid + "__" + state.me, doc);
    }
  });
}

export function pickMe() {
  const m = document.getElementById("modal");
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="m-title">
    <div class="sheet-head"><h2 id="m-title">מי עובד עכשיו?</h2>${state.me ? `<button class="icon" type="button" data-close aria-label="סגירה">✕</button>` : ""}</div>
    <p class="intro">כך נדע מי הוסיף מה ומי דירג מה. הבחירה נשמרת בדפדפן הזה.</p>
    <div class="who-pick">${PEOPLE.map(n => `<button type="button" class="btn${n === state.me ? " primary" : ""}" data-me="${n}">${n}</button>`).join("")}</div></div>`;
  m.hidden = false;
}
