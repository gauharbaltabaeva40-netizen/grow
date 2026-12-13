// Pure data functions: no page access here, so they are easy to test.
const Grow = (() => {
  const METHODS = {
    practice_questions: "Practice questions",
    teach_out_loud: "Teach out loud",
    summarize_no_look: "Summarize without looking",
    flashcards: "Flashcards / Anki",
    timed_recall: "Timed recall / brain dump",
  };
  const MOODS = ["Very low", "Low", "Okay", "Good", "Great"];
  const MIN_SESSIONS = 3; // sessions a method needs before it is compared

  const pad = (n) => String(n).padStart(2, "0");
  // Local calendar day. toISOString() would give the UTC day instead.
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toDate = (key) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (key, n) => { const d = toDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
  const weekStart = (key) => addDays(key, -((toDate(key).getDay() + 6) % 7)); // Monday
  const isDay = (k) => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k) && dayKey(toDate(k)) === k;
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const str = (v, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
  const num = (v, lo, hi) => (typeof v === "number" && v >= lo && v <= hi ? v : null);
  const oneOf = (v, list) => (list.includes(v) ? v : null);
  const safeId = (v) => (typeof v === "string" && /^[a-z0-9]{1,40}$/i.test(v) ? v : newId());

  function cleanSession(s) {
    if (!s || !isDay(s.date)) return null;
    let method = str(s.method, 80).trim();
    if (!method || method === "other (no detail)") method = "Other";
    const goal = str(s.goal, 300);
    return {
      id: safeId(s.id), date: s.date,
      mood: str(s.mood, 20), goal: goal === "not specified" ? "" : goal, method,
      minutes: num(s.minutes, 1, 1440), focus: num(s.focus, 1, 5),
      timeFeel: oneOf(s.timeFeel, ["short", "normal", "long"]),
      recall: oneOf(s.recall, ["yes", "almost", "no"]),
      repeat: oneOf(s.repeat, ["yes", "maybe", "no"]),
      insight: str(s.insight),
    };
  }

  const empty = () => ({ version: 1, habits: [], days: {}, sessions: [] });

  // Accepts anything (saved data, a backup file) and returns well-formed data.
  function clean(raw) {
    const out = empty();
    if (!raw || typeof raw !== "object") return out;
    for (const h of Array.isArray(raw.habits) ? raw.habits : []) {
      const name = str(h?.name, 60).trim();
      if (name) out.habits.push({ id: safeId(h.id), name, created: isDay(h.created) ? h.created : dayKey() });
    }
    const ids = new Set(out.habits.map((h) => h.id));
    for (const [key, d] of Object.entries(raw.days || {})) {
      if (!isDay(key) || !d) continue;
      const tasks = Array.isArray(d.tasks) ? d.tasks : [];
      out.days[key] = {
        mood: num(d.mood, 1, 5), sleep: num(d.sleep, 0, 24), note: str(d.note, 5000),
        tasks: [0, 1, 2].map((i) => ({ text: str(tasks[i]?.text, 200), done: tasks[i]?.done === true })),
        habits: Object.fromEntries(Object.entries(d.habits || {}).filter(([id, v]) => v === true && ids.has(id))),
      };
    }
    out.sessions = (Array.isArray(raw.sessions) ? raw.sessions : []).map(cleanSession).filter(Boolean);
    return out;
  }

  const fromOldTracker = (list) => (Array.isArray(list) ? list : []).map(cleanSession).filter(Boolean);

  const isDone = (data, id, key) => data.days[key]?.habits[id] === true;

  // An unfinished today does not break a streak; a missed yesterday does.
  function streaks(data, id, today) {
    let current = 0;
    let key = isDone(data, id, today) ? today : addDays(today, -1);
    while (isDone(data, id, key)) { current++; key = addDays(key, -1); }
    let best = 0, run = 0, prev = null;
    for (const k of Object.keys(data.days).filter((k) => isDone(data, id, k)).sort()) {
      run = prev && addDays(prev, 1) === k ? run + 1 : 1;
      best = Math.max(best, run);
      prev = k;
    }
    return { current, best };
  }

  // Share of habits done on a day, 0 to 1. Habits added later do not count against earlier days.
  function dayShare(data, key, habitId) {
    if (habitId) return isDone(data, habitId, key) ? 1 : 0;
    const due = data.habits.filter((h) => h.created <= key || isDone(data, h.id, key));
    return due.length ? due.filter((h) => isDone(data, h.id, key)).length / due.length : 0;
  }

  const methodName = (m) => (Object.hasOwn(METHODS, m) ? METHODS[m] : m);

  // Score is half focus, half recall, as a percentage.
  function methodStats(sessions) {
    const groups = new Map();
    for (const s of sessions) {
      if (s.focus === null || s.recall === null) continue;
      const k = s.method.toLowerCase();
      const g = groups.get(k) || { name: methodName(s.method), count: 0, focus: 0, recall: 0 };
      g.count++;
      g.focus += (s.focus - 1) / 4;
      g.recall += { yes: 1, almost: 0.5, no: 0 }[s.recall];
      groups.set(k, g);
    }
    return [...groups.values()]
      .map((g) => ({ name: g.name, count: g.count, enough: g.count >= MIN_SESSIONS, score: Math.round(((g.focus + g.recall) / 2 / g.count) * 100) }))
      .sort((a, b) => b.enough - a.enough || b.score - a.score || b.count - a.count);
  }

  function verdict(stats) {
    const ready = stats.filter((s) => s.enough);
    if (!stats.length) return "Log a few sessions to see which method works for you.";
    if (!ready.length) return `Too early to say. A method is compared after ${MIN_SESSIONS} sessions.`;
    if (ready.length === 1) return `Only ${ready[0].name} has ${MIN_SESSIONS} sessions so far. Try another method to compare.`;
    if (ready[0].score - ready[1].score < 5) return `${ready[0].name} and ${ready[1].name} are about equal for you.`;
    return `${ready[0].name} works best for you so far.`;
  }

  // Newest first; the later entry wins within a day.
  const newestFirst = (sessions) => sessions.map((s, i) => [s, i])
    .sort(([a, i], [b, j]) => b.date.localeCompare(a.date) || j - i).map(([s]) => s);

  return { METHODS, MOODS, dayKey, toDate, addDays, weekStart, isDay, newId, empty, clean, cleanSession,
    fromOldTracker, isDone, streaks, dayShare, methodName, methodStats, verdict, newestFirst };
})();
if (typeof module !== "undefined") module.exports = Grow;
