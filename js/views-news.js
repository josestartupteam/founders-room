// News screen (under Learning): Claude's weekly digest plus the automatic headline feed.
// Both files live in the repo's data/ folder and are read from raw.githubusercontent.com,
// so new headlines appear without a site rebuild. All of it is untrusted text: always esc() and safeUrl().
import { NEWS_BASE } from "./config.js?v=202612161846";
import { esc, safeUrl } from "./helpers.js?v=202612161846";
import { state } from "./state.js?v=202612161846";
import { filterBar } from "./views-work.js?v=202612161846";
import { learnTabs } from "./views-learn.js?v=202612161846";
import { render } from "./app.js?v=202612161846";

const REFRESH_MS = 30 * 60 * 1000;
const FEED_LIMIT = 60;
const TAG_LABELS = { funding: "גיוס", exit: "רכישה / הנפקה", fund: "קרן", cyber: "סייבר", ai: "AI", market: "שוק" };

async function getJson(name) {
  const res = await fetch(`${NEWS_BASE}${name}?t=${Date.now()}`, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Load (or refresh) both files. Re-renders when done; never throws. */
export async function loadNews(force) {
  const n = state.news;
  if (n.status === "loading" || (!force && n.loadedAt && Date.now() - n.loadedAt < REFRESH_MS)) return;
  n.status = "loading";
  const [feed, digests] = await Promise.allSettled([getJson("news.json"), getJson("digests.json")]);
  n.feed = feed.status === "fulfilled" && feed.value && Array.isArray(feed.value.items) ? feed.value : null;
  n.digests = digests.status === "fulfilled" && digests.value && Array.isArray(digests.value.digests) ? digests.value.digests : [];
  n.status = feed.status === "rejected" && digests.status === "rejected" ? "error" : "ready";
  n.loadedAt = Date.now();
  if (state.view === "news") render();
}

/** "לפני 3 שעות", "אתמול", or a date. */
function ago(iso) {
  const t = Date.parse(iso);
  if (!t) return "";
  const min = Math.round((Date.now() - t) / 60000);
  if (min < 60) return `לפני ${Math.max(1, min)} דק׳`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? "לפני שעה" : `לפני ${h} שעות`;
  const d = Math.round(h / 24);
  if (d === 1) return "אתמול";
  if (d < 7) return `לפני ${d} ימים`;
  const x = new Date(t);
  return `${x.getDate()}.${x.getMonth() + 1}`;
}

function sourceLinks(sources) {
  const ok = (Array.isArray(sources) ? sources : []).map(s => [s && s.title, safeUrl(s && s.url)]).filter(([t, u]) => t && u);
  return ok.length ? `<div class="meta small">${ok.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`).join("")}</div>` : "";
}

function digestBody(d) {
  const items = Array.isArray(d.items) ? d.items : [];
  return `${d.summary ? `<p>${esc(d.summary)}</p>` : ""}
    <div class="list">${items.map(it => `<article class="news-item">
      <div class="meta">${it.tag && TAG_LABELS[it.tag] ? `<span class="chip accent">${TAG_LABELS[it.tag]}</span>` : ""}<b class="news-title">${esc(it.title || "")}</b></div>
      ${it.what ? `<p class="small">${esc(it.what)}</p>` : ""}
      ${it.why ? `<p class="small why"><b>מה זה אומר לכם:</b> ${esc(it.why)}</p>` : ""}
      ${it.lesson && /^[a-z0-9]{1,8}$/.test(it.lesson) ? `<a class="small" href="#lesson-${esc(it.lesson)}">להעמקה בשיעור ←</a>` : ""}
      ${sourceLinks(it.sources)}
    </article>`).join("")}</div>`;
}

function digestSection(digests) {
  if (!digests.length) return `<section class="card"><h2>הסיכום השבועי</h2><p class="small muted">הסיכום הראשון יופיע כאן בקרוב. בכל שבוע: 5–8 הידיעות החשובות, ומה כל אחת אומרת עליכם.</p></section>`;
  const [latest, ...older] = digests;
  return `<section class="card digest">
    <div class="idea-top"><div><span class="stage">הסיכום השבועי של Claude</span><h2>${esc(latest.week || "")}</h2></div></div>
    ${digestBody(latest)}
    ${older.length ? `<details class="older"><summary>סיכומים קודמים (${older.length})</summary>${older.map(d => `<details><summary>${esc(d.week || "")}</summary>${digestBody(d)}</details>`).join("")}</details>` : ""}
  </section>`;
}

function feedSection(feed) {
  if (!feed) return `<section class="card"><h2>כותרות אחרונות</h2><p class="small muted">הפיד האוטומטי עוד לא נאסף. הוא מתעדכן כל 6 שעות.</p></section>`;
  const f = state.filters.news;
  const items = feed.items.filter(it => f === "all" || (f === "il" ? it.region === "il" : Array.isArray(it.tags) && it.tags.includes(f)));
  const sources = Array.isArray(feed.sources) ? feed.sources : [];
  const down = sources.filter(s => !s.ok);
  return `<section class="card">
    <div class="idea-top"><div><h2>כותרות אחרונות</h2><p class="small muted">נאסף אוטומטית ${esc(ago(feed.updatedAt))} מ-${sources.length - down.length} מקורות. רק כותרות וקישורים, הכתבה עצמה נפתחת באתר המקור.</p></div></div>
    ${filterBar("news", { all: "הכל", il: "ישראל", funding: "גיוסים", exit: "רכישות והנפקות", fund: "קרנות", cyber: "סייבר" })}
    ${items.length ? `<div class="list feed">${items.slice(0, FEED_LIMIT).map(it => {
      const u = safeUrl(it.url);
      const tags = (Array.isArray(it.tags) ? it.tags : []).filter(t => TAG_LABELS[t]);
      return `<div class="feed-row"><div class="meta small"><span class="chip ${it.region === "il" ? "sky" : ""}">${it.region === "il" ? "ישראל" : "עולם"}</span>${tags.map(t => `<span class="chip">${TAG_LABELS[t]}</span>`).join("")}<span>${esc(it.source || "")}</span><span class="muted">${esc(ago(it.published))}</span></div>
        ${u ? `<a class="news-title" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(it.title || "")}</a>` : `<span class="news-title">${esc(it.title || "")}</span>`}</div>`;
    }).join("")}</div>` : `<p class="small muted">אין כותרות בסינון הזה מהשבועות האחרונים.</p>`}
    ${down.length ? `<p class="small muted">מקורות שלא ענו בעדכון האחרון: ${down.map(s => esc(s.name)).join(", ")}.</p>` : ""}
  </section>`;
}

export function viewNews() {
  const n = state.news;
  if (n.status === "idle" || (n.status === "ready" && Date.now() - n.loadedAt > REFRESH_MS)) loadNews();
  const head = `${learnTabs()}
  <div class="view-head"><div><h1>חדשות השוק</h1><p class="lead">מי גייס, מי נרכש, אילו קרנות פעילות ומה קורה בסייבר ובשוק ה-B2B. הסיכום השבועי מסביר מה כל ידיעה מלמדת אתכם, והכותרות מתעדכנות לבד כל כמה שעות.</p></div>
    <div class="actions"><button type="button" class="btn small" data-act="news-refresh"${n.status === "loading" ? " disabled" : ""}>רענון</button></div></div>`;
  if (n.status === "idle" || (n.status === "loading" && !n.loadedAt)) return `${head}<p class="muted">טוען חדשות…</p>`;
  if (n.status === "error") return `${head}<div class="empty"><p>לא הצלחנו לטעון את החדשות. בדקו את החיבור ונסו לרענן.</p></div>`;
  return `${head}${digestSection(n.digests)}${feedSection(n.feed)}`;
}
