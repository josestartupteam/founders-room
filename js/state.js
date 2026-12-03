// The single mutable application state object, shared by all modules.
import { COLS } from "./config.js?v=202612031920";

export const state = {
  me: null,
  view: "home",
  mode: "loading", // loading | live
  loaded: new Set(),
  slow: false,
  readOnly: false,
  user: undefined,
  loginErr: "",
  data: Object.fromEntries(COLS.map(c => [c, []])),
  filters: { problems: "all", talks: "all", tasks: "all", research: "all" }
};

// Screen-only state that is never saved to the database.
/** Unsaved text typed into lesson answers, notes and search, keyed by element id (survives re-render). */
export const drafts = {};
/** Quiz answers per lesson: { [lessonId]: { answers: { [questionIndex]: optionIndex }, saved } }. */
export const quizState = {};
/** In-chapter check answers: { ["lessonId|sectionIndex"]: optionIndex }. */
export const checkState = {};
