// Pure helpers: HTML escaping, dates, scoring math, markdown rendering, error messages.
import { CLAUDE, CRITERIA, PEOPLE } from "./config.js?v=202612121641";
import { COMMIT_LEVELS } from "./content/learning.js?v=202612121641";
import { state } from "./state.js?v=202612121641";

export function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
export function todayISO() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
export function fmtDate(s) { if (!s) return ""; const p = String(s).slice(0, 10).split("-"); if (p.length < 3) return esc(s); return `${+p[2]}.${+p[1]}.${p[0].slice(2)}`; }
export function fmtTs(ts) { if (!ts) return ""; const d = new Date(ts); return `${d.getDate()}.${d.getMonth() + 1}.${String(d.getFullYear()).slice(2)}`; }
export function daysSince(iso) { if (!iso) return null; const d = new Date(iso + "T12:00:00"); return Math.floor((Date.now() - d.getTime()) / 86400000); }
export function safeUrl(u) { return /^https?:\/\//i.test(u || "") ? u : null; }
export function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
export function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
export function byNewest(a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }
export function problemsActive() { return state.data.problems.filter(p => !p.example); }
export function problemById(id) { return state.data.problems.find(p => p.id === id); }
export function problemTitle(id) { const p = problemById(id); return p ? p.title : ""; }
export function stClass(st) { return { inbox: "sky", short: "warn", top: "accent", dropped: "bad" }[st] || ""; }
export function opts(map, sel) { return Object.entries(map).map(([k, v]) => `<option value="${esc(k)}"${k === sel ? " selected" : ""}>${esc(v)}</option>`).join(""); }

/** A rating I may read: my own, or one the rules revealed to me (see "sealed blind rating" in firestore.rules). */
export function scoreOf(pid, person) { return state.data.scores.find(s => s.problemId === pid && s.person === person); }
/** Whether someone rated a problem. Visible to everyone, even while the score itself is still sealed. */
export function hasRated(pid, person) {
  return !!scoreOf(pid, person) || state.data.rated.some(r => r.problemId === pid && r.person === person);
}
/** Claude's rating, once all three founders rated the problem. Never part of the average. */
export function claudeScoreOf(pid) { return scoreOf(pid, CLAUDE); }
/** True when a rating was changed after it was first saved (older ratings have no createdAt). */
export function wasEdited(s) { return !!(s && s.createdAt && s.updatedAt && s.updatedAt - s.createdAt > 60000); }
export function totalOf(s) {
  if (!s) return null;
  let sum = 0, w = 0;
  for (const [k, , , wt] of CRITERIA) { const v = +s[k] || 0; if (v > 0) { sum += v * wt; w += wt; } }
  return w ? sum / w : null;
}
/** The founders' average for a problem. Claude's score is never included. Only after I rated it myself. */
export function rankOf(p) {
  if (!scoreOf(p.id, state.me)) return null;
  const t = PEOPLE.map(n => totalOf(scoreOf(p.id, n))).filter(x => x != null);
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
}
export function gapsOf(pid) {
  const sc = PEOPLE.map(n => [n, scoreOf(pid, n)]).filter(([, s]) => s);
  if (sc.length < 2) return [];
  return CRITERIA.filter(([k]) => { const v = sc.map(([, s]) => +s[k]).filter(x => x > 0); return v.length > 1 && Math.max(...v) - Math.min(...v) > 2; })
    .map(([k, l]) => `${l} (${sc.filter(([, s]) => +s[k] > 0).map(([n, s]) => `${n}: ${s[k]}`).join(", ")})`);
}

export function valOf(pid) {
  const t = state.data.talks.filter(x => x.kind === "customer" && x.problemId === pid);
  const n = t.length;
  const self = t.filter(x => x.selfDescribed === "yes").length, spend = t.filter(x => x.spends === "yes").length;
  const commits = t.filter(x => COMMIT_LEVELS.includes(x.evidence)).length;
  return { n, self, spend, commits, selfPct: n ? Math.round(self / n * 100) : 0, spendPct: n ? Math.round(spend / n * 100) : 0 };
}
export function valLine(pid) {
  const v = valOf(pid);
  if (!v.n) return `<p class="small muted">עוד אין ראיונות לבעיה הזו.</p>`;
  const ok = (c) => c ? "accent" : "";
  return `<div class="meta"><span class="chip ${ok(v.n >= 25)}">${v.n} ראיונות</span><span class="chip ${ok(v.selfPct >= 60)}">${v.selfPct}% תיארו בעצמם</span><span class="chip ${ok(v.spendPct >= 40)}">${v.spendPct}% כבר משלמים</span><span class="chip ${ok(v.commits >= 5)}">${v.commits} מחויבויות</span></div>`;
}
export function weekStats() {
  const wk = Date.now() - 7 * 86400000;
  const cutoff = new Date(wk).toISOString().slice(0, 10);
  const probs = problemsActive().filter(p => (p.createdAt || 0) >= wk).length;
  const cust = state.data.talks.filter(t => t.kind === "customer" && (t.date || "") >= cutoff);
  return { probs, interviews: cust.length, commits: cust.filter(t => COMMIT_LEVELS.includes(t.evidence)).length };
}

export function md(text) {
  const out = []; let list = null;
  const inline = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of String(text || "").split("\n")) {
    const line = raw.trim();
    const ul = line.match(/^[-*•]\s+(.*)/), ol = line.match(/^\d+\.\s+(.*)/);
    if (ul || ol) {
      const want = ul ? "ul" : "ol";
      if (list !== want) { close(); out.push(`<${want}>`); list = want; }
      out.push(`<li>${inline((ul || ol)[1])}</li>`); continue;
    }
    close();
    if (!line) continue;
    const h = line.match(/^#{1,4}\s+(.*)/), q = line.match(/^>\s+(.*)/);
    if (h) out.push(`<h4>${inline(h[1])}</h4>`);
    else if (q) out.push(`<div class="callout">${inline(q[1])}</div>`);
    else out.push(`<p>${inline(line)}</p>`);
  }
  close();
  return out.join("");
}

export function errText(e) {
  const code = e && e.code;
  if (code === "permission-denied") return "אין הרשאה לשמור. נסו להתנתק ולהתחבר מחדש.";
  if (code === "invalid-argument") return "הנתונים לא נשמרו כי אחד השדות לא תקין או ארוך מדי.";
  if (code === "resource-exhausted") return "הגענו למגבלת השימוש היומית של המאגר. נסו שוב מחר.";
  if (code === "unavailable") return "אין חיבור לשרת. בדקו את החיבור לאינטרנט ונסו שוב.";
  return "השמירה לא הצליחה. בדקו את החיבור ונסו שוב.";
}
