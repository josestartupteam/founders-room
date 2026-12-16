// Static configuration: people, statuses, scoring criteria, navigation and icons.

export const PEOPLE = ["Jose", "Matan", "Yonatan"];
/** The Claude account rates too, but its score is kept apart: never in the average or the top problems. */
export const CLAUDE = "Claude";
export const OWNERS = { Jose: "Jose", Matan: "Matan", Yonatan: "Yonatan", both: "כולנו" };
export const SOURCES = { pain: "כאב אישי", edge: "יתרון לא הוגן", now: "למה עכשיו", spend: "איפה משלמים הרבה", copy: "מודל שעבד במקום אחר", other: "אחר" };
export const STATUS = { inbox: "בתיבה", short: "רשימה קצרה", top: "3 המובילות", dropped: "נפסלה" };
export const CRITERIA = [
  ["pain", "עוצמת הכאב", "1 = 'נחמד שיהיה', 5 = משבית עבודה או יוצר סיכון רגולטורי · משקל ×3", 3],
  ["freq", "תדירות", "1 = פעם בשנה, 5 = יומית או שבועית · משקל ×2", 2],
  ["pay", "נכונות לשלם", "1 = אין תקציב, 5 = יש תקציב קיים שאפשר להסיט · משקל ×3", 3],
  ["market", "גודל השוק", "1 = פחות מ-100 מיליון דולר, 5 = יותר ממיליארד דולר (TAM) · משקל ×2", 2],
  ["edge", "היתרון שלנו", "1 = אין, 5 = ניסיון ישיר מבפנים · משקל ×3", 3],
  ["whynow", "למה עכשיו", "1 = שום דבר לא השתנה, 5 = שינוי חד ב-12–24 החודשים האחרונים · משקל ×2", 2],
  ["tarpit", "סיכון מלכודת זפת", "1 = רבים ניסו ונכשלו, 5 = אין כישלונות ידועים · משקל ×1", 1]
];
export const RESEARCH_KINDS = { competitor: "מתחרה", review: "ביקורות ותלונות", funding: "גיוסים", market: "גודל שוק", link: "קישור", insight: "תובנה", ai: "ניתוח AI" };
export const TALK_KINDS = { customer: "לקוח פוטנציאלי", advisor: "יועץ / מנטור", investor: "משקיע", weekly: "פגישה שבועית" };
export const TASK_STATUS = { todo: "לביצוע", doing: "בעבודה", done: "בוצע" };
export const LOG_KINDS = { decision: "החלטה", learning: "למידה" };
export const COLS = ["problems", "scores", "rated", "research", "talks", "tasks", "log", "progress", "libnotes", "library", "meta", "gates"];
export const TARGET = 40;

export const VIEWS = {
  home: { label: "בית", short: "בית" },
  ideas: { label: "רעיונות", short: "רעיונות" },
  talks: { label: "שיחות", short: "שיחות" },
  meetings: { label: "פגישות שבועיות", short: "פגישות", group: "team" },
  tasks: { label: "משימות", short: "משימות", group: "team" },
  log: { label: "יומן החלטות", short: "יומן", group: "team" },
  lessons: { label: "שיעורים", short: "שיעורים", group: "learn" },
  map: { label: "מפת הדרך", short: "מפה", group: "learn" },
  glossary: { label: "מילון מושגים", short: "מילון", group: "learn" },
  library: { label: "ספרייה", short: "ספרייה", group: "learn" },
  news: { label: "חדשות השוק", short: "חדשות", group: "learn" }
};
export const TOP = [["home", "בית", "home"], ["ideas", "רעיונות", "problems"], ["talks", "שיחות", "talks"], ["tasks", "צוות", "team"], ["lessons", "למידה", "lessons"]];
export function topOf(view) { if (view === "lesson") return "lessons"; if (view === "problem") return "ideas"; const g = VIEWS[view] && VIEWS[view].group; return g === "team" ? "tasks" : g === "learn" ? "lessons" : view; }
export const ICONS = {"home": "<path d=\"M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/>", "problems": "<path d=\"M22 12h-6l-2 3h-4l-2-3H2\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/>", "ideas": "<path d=\"m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z\"/>", "research": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/>", "talks": "<path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\"/>", "tasks": "<path d=\"m9 11 3 3L22 4\"/><path d=\"M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11\"/>", "log": "<path d=\"M4 19.5A2.5 2.5 0 0 1 6.5 17H20\"/><path d=\"M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z\"/>", "out": "<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/>", "user": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21a8 8 0 0 1 16 0\"/>", "plus": "<path d=\"M12 5v14M5 12h14\"/>"};
Object.assign(ICONS, {team:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 0 1 5.5 5"/>'}); Object.assign(ICONS, {"map": "<path d=\"M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z\"/><path d=\"M9 4v14M15 6v14\"/>", "lessons": "<path d=\"M2 7l10-4 10 4-10 4z\"/><path d=\"M6 9v5c0 1.7 2.7 3 6 3s6-1.3 6-3V9\"/>", "glossary": "<path d=\"M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z\"/><path d=\"M8 9h8M8 13h5\"/>", "library": "<path d=\"M4 3h4v18H4zM10 3h4v18h-4z\"/><path d=\"m16 4 3.8-1 3 17-3.8 1z\"/>", "more": "<circle cx=\"5\" cy=\"12\" r=\"1.3\"/><circle cx=\"12\" cy=\"12\" r=\"1.3\"/><circle cx=\"19\" cy=\"12\" r=\"1.3\"/>"});
export function icon(name) { return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`; }
/** Where the news screen reads its two data files (kept in the repo, refreshed by a GitHub Action and by Claude). */
export const NEWS_BASE = "https://raw.githubusercontent.com/josestartupteam/founders-room/main/data/";

export const FAB_ACTION = { home: ["problems"], ideas: ["problems"], problem: ["talks", "customer"], talks: ["talks", "customer"], meetings: ["talks", "weekly"], tasks: ["tasks"], log: ["log"], library: ["library"] };
