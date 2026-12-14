// Sample data used by the smoke test (not real data).
export const FIXTURES = {
  problems: [
    { id: "p1", title: "ניהול הרשאות בענן", who: "מהנדסי ענן", what: "לעקוב", workaround: "אקסל", status: "top", source: "edge", createdBy: "Matan", createdAt: Date.now() },
    { id: "p2", title: "ועד בית", status: "top", createdAt: Date.now() },
    { id: "p3", title: "<img src=x onerror=alert(1)>", status: "inbox", createdAt: Date.now() }
  ],
  // p1: everyone rated (Jose's rating is a legacy one, with no marker and no createdAt).
  // p2: only Matan rated, so Jose must not see Matan's score yet.
  scores: [
    { id: "p1__Jose", problemId: "p1", person: "Jose", pain: 5, freq: 4, pay: 4, market: 3, edge: 5, whynow: 3 },
    { id: "p1__Matan", problemId: "p1", person: "Matan", pain: 2, freq: 4, pay: 4, market: 3, edge: 5, whynow: 3, tarpit: 4, createdAt: 1, updatedAt: 999999 },
    { id: "p1__Yonatan", problemId: "p1", person: "Yonatan", pain: 3, freq: 3, pay: 3, market: 3, edge: 3, whynow: 3, tarpit: 3, createdAt: 1, updatedAt: 1 },
    { id: "p1__Claude", problemId: "p1", person: "Claude", pain: 1, freq: 1, pay: 1, market: 1, edge: 1, whynow: 1, tarpit: 1, createdAt: 1, updatedAt: 1 },
    { id: "p2__Matan", problemId: "p2", person: "Matan", pain: 1, freq: 1, pay: 1, market: 1, edge: 1, whynow: 1, tarpit: 1, createdAt: 1, updatedAt: 1 }
  ],
  rated: [
    { id: "p1__Matan", problemId: "p1", person: "Matan", updatedAt: 1 },
    { id: "p1__Yonatan", problemId: "p1", person: "Yonatan", updatedAt: 1 },
    { id: "p1__Claude", problemId: "p1", person: "Claude", updatedAt: 1 },
    { id: "p2__Matan", problemId: "p2", person: "Matan", updatedAt: 1 }
  ],
  research: [{ id: "r1", problemId: "p1", kind: "competitor", title: "מתחרה", url: "javascript:alert(1)", createdAt: Date.now() }],
  talks: [
    { id: "c1", kind: "customer", problemId: "p1", withWhom: "דנה", role: "CISO", date: "2026-11-28", selfDescribed: "yes", spends: "yes", evidence: "time", insights: "ציטוט" },
    { id: "w1", kind: "weekly", date: "2026-11-30", insights: "תובנה" }
  ],
  tasks: [{ id: "t1", title: "משימה", owner: "Jose", status: "todo", meetingId: "w1" }],
  log: [], progress: [], libnotes: [], library: [],
  meta: [{ id: "journey", current: 2 }],
  members: [
    { id: "test-user", name: "Jose", role: "founder" },
    { id: "claude-user", name: "Claude", role: "claude" },
    { id: "bad-role", name: "Jose", role: "admin" }
  ],
  gates: []
};
