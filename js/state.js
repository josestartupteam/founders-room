// The single mutable application state object, shared by all modules.
import { COLS } from "./config.js?v=202612161846";

export const state = {
  me: null, // the signed-in person's name, from members/{uid} ("Jose", "Matan", "Yonatan" or "Claude")
  role: null, // "founder" | "claude", from members/{uid}
  denied: false, // signed in, but the account is not a member
  view: "home",
  mode: "loading", // loading | live
  loaded: new Set(),
  slow: false,
  readOnly: false,
  user: undefined,
  loginErr: "",
  data: Object.fromEntries(COLS.map(c => [c, []])),
  filters: { problems: "all", talks: "all", tasks: "all", research: "all", news: "all" },
  /** News screen data, loaded on first visit: status idle | loading | ready | error. */
  news: { status: "idle", loadedAt: 0, feed: null, digests: [] }
};

/** Founders use the whole app. The Claude account may only add and edit its own problems. */
export function isFounder() { return state.role === "founder"; }

// Screen-only state that is never saved to the database.
/** Unsaved text typed into lesson answers, notes and search, keyed by element id (survives re-render). */
export const drafts = {};
/** Quiz answers per lesson: { [lessonId]: { answers: { [questionIndex]: optionIndex }, saved } }. */
export const quizState = {};
/** In-chapter check answers: { ["lessonId|sectionIndex"]: optionIndex }. */
export const checkState = {};
