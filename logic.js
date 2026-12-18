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
  const STATUS = ["Idea", "Filmed", "Edited", "Published"];
  const STEP = { film: 1, edit: 2, publish: 3 }; // the status a video has once this kind of block is done
  const KINDS = { film: "Film", edit: "Edit", publish: "Publish", study: "Study", commute: "On the way", free: "Free time", rest: "Rest", plan: "Plan" };
  const MEALS = { breakfast: "Breakfast", lunch: "Lunch", snack: "Snack" };
  const MENU_START = "2026-12-14"; // the Monday menu A first began; the two menus then take turns week by week
  // The Eisenhower matrix, most pressing first. A task's level is its place here, 1 to 4.
  const LEVELS = [["Do first", "Important and urgent"], ["Plan", "Important, not urgent"], ["Quick", "Urgent, not important"], ["Later", "Neither"]];
  const STEPS = { lesson: "Lesson", practice: "Practice", test: "Test" }; // steps of a course
  const SURAHS_A_WEEK = 4;
  const SURAHS = ("Al-Fatihah 7,Al-Baqarah 286,Ali 'Imran 200,An-Nisa 176,Al-Ma'idah 120,Al-An'am 165,Al-A'raf 206,Al-Anfal 75,At-Tawbah 129,Yunus 109,Hud 123,Yusuf 111,Ar-Ra'd 43,Ibrahim 52,Al-Hijr 99,An-Nahl 128,Al-Isra 111,Al-Kahf 110,Maryam 98,Ta-Ha 135,Al-Anbiya 112,Al-Hajj 78,Al-Mu'minun 118,An-Nur 64,Al-Furqan 77,Ash-Shu'ara 227,An-Naml 93,Al-Qasas 88,Al-'Ankabut 69,Ar-Rum 60,Luqman 34,As-Sajdah 30,Al-Ahzab 73,Saba 54,Fatir 45,Ya-Sin 83,As-Saffat 182,Sad 88,Az-Zumar 75,Ghafir 85,Fussilat 54,Ash-Shura 53,Az-Zukhruf 89,Ad-Dukhan 59,Al-Jathiyah 37,Al-Ahqaf 35,Muhammad 38,Al-Fath 29,Al-Hujurat 18,Qaf 45,Adh-Dhariyat 60,At-Tur 49,An-Najm 62,Al-Qamar 55,Ar-Rahman 78,Al-Waqi'ah 96,Al-Hadid 29,Al-Mujadila 22,Al-Hashr 24,Al-Mumtahanah 13,As-Saff 14,Al-Jumu'ah 11,Al-Munafiqun 11,At-Taghabun 18,At-Talaq 12,At-Tahrim 12,Al-Mulk 30,Al-Qalam 52,Al-Haqqah 52,Al-Ma'arij 44,Nuh 28,Al-Jinn 28,Al-Muzzammil 20,Al-Muddaththir 56,Al-Qiyamah 40,Al-Insan 31,Al-Mursalat 50,An-Naba 40,An-Nazi'at 46,'Abasa 42,At-Takwir 29,Al-Infitar 19,Al-Mutaffifin 36,Al-Inshiqaq 25,Al-Buruj 22,At-Tariq 17,Al-A'la 19,Al-Ghashiyah 26,Al-Fajr 30,Al-Balad 20,Ash-Shams 15,Al-Layl 21,Ad-Duha 11,Ash-Sharh 8,At-Tin 8,Al-'Alaq 19,Al-Qadr 5,Al-Bayyinah 8,Az-Zalzalah 8,Al-'Adiyat 11,Al-Qari'ah 11,At-Takathur 8,Al-'Asr 3,Al-Humazah 9,Al-Fil 5,Quraysh 4,Al-Ma'un 7,Al-Kawthar 3,Al-Kafirun 6,An-Nasr 3,Al-Masad 5,Al-Ikhlas 4,Al-Falaq 5,An-Nas 6").split(",")
    .map((s) => { const at = s.lastIndexOf(" "); return [s.slice(0, at), Number(s.slice(at + 1))]; }); // [name, verses], in order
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

  const empty = () => ({ version: 1, habits: [], days: {}, sessions: [], weights: {}, dreams: [], videos: [], routine: [], notes: [], ideas: [], meals: [], shopping: [], foodNotes: [], reviews: {}, todos: [], surahs: {}, course: [], russian: [], uni: [], money: [] });

  const isTime = (t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  function cleanSlot(s) { // when a video is filmed or edited; without a start it means "during that day"
    if (!s || !isDay(s.date)) return null;
    const start = isTime(s.start) ? s.start : null;
    return { date: s.date, start, end: start && isTime(s.end) && s.end > start ? s.end : null };
  }
  const count = (v) => (Number.isInteger(v) ? num(v, 0, 1e9) : null);
  const cleanVideo = (v) => v && isDay(v.date) && isTime(v.time) && {
    id: safeId(v.id), date: v.date, time: v.time, title: str(v.title, 200), topic: str(v.topic, 200), format: str(v.format, 200),
    hook: str(v.hook, 1000), body: str(v.body, 1000), cta: str(v.cta, 1000), film: cleanSlot(v.film), edit: cleanSlot(v.edit),
    status: oneOf(v.status, [0, 1, 2, 3]) ?? 0, views: count(v.views), followers: count(v.followers), leads: count(v.leads) };
  const cleanBlock = (b) => b && isTime(b.start) && Object.hasOwn(KINDS, b.kind) && oneOf(b.weekday, [0, 1, 2, 3, 4, 5, 6]) !== null && {
    id: safeId(b.id), weekday: b.weekday, start: b.start, end: isTime(b.end) && b.end > b.start ? b.end : null, kind: b.kind, text: str(b.text, 1000),
    from: isDay(b.from) ? b.from : null };
  const cleanNote = (n) => n && typeof n === "object" && { id: safeId(n.id), title: str(n.title, 200), text: str(n.text, 2000) };
  const cleanIdea = (x) => x && str(x.title, 200).trim() && { id: safeId(x.id), title: str(x.title, 200).trim(), topic: str(x.topic, 200), used: x.used === true };
  const cleanMeal = (m) => m && oneOf(m.menu, [0, 1]) !== null && oneOf(m.weekday, [0, 1, 2, 3, 4, 5, 6]) !== null && {
    id: safeId(m.id), menu: m.menu, weekday: m.weekday, breakfast: str(m.breakfast, 300), lunch: str(m.lunch, 300), snack: str(m.snack, 300) };
  const cleanItem = (x) => x && str(x.title, 200).trim() && { id: safeId(x.id), title: str(x.title, 200).trim(), amount: str(x.amount, 60), price: count(x.price), bought: x.bought === true };
  const cleanTodo = (x) => x && str(x.title, 200).trim() && isDay(x.date) && { id: safeId(x.id), title: str(x.title, 200).trim(), level: oneOf(x.level, [1, 2, 3, 4]) ?? 2,
    date: x.date, done: isDay(x.done) ? x.done : null };
  const cleanLink = (v) => { const s = str(v, 500).trim(); return /^https?:\/\/[^\s"<>]+$/i.test(s) ? s : ""; };
  const cleanStep = (x) => x && str(x.title, 200).trim() && isDay(x.week) && { id: safeId(x.id), title: str(x.title, 200).trim(), kind: oneOf(x.kind, Object.keys(STEPS)) ?? "lesson",
    week: weekStart(x.week), link: cleanLink(x.link), done: isDay(x.done) ? x.done : null };
  // Money: income and spending in whole tenge, and debts both ways. A date still to come is planned, not counted yet.
  const MONEY = { out: "Spent", in: "Received", owe: "I owe", owed: "Owed to me" };
  const SPEND = ["Тамақ", "Жол", "Оқу", "Киім", "Байланыс", "Көңіл көтеру", "Денсаулық", "Сыйлық", "Басқа", "Стипендия", "Жалақы", "Отбасы", "Басқа кіріс"];
  const cleanMoney = (x) => x && Object.hasOwn(MONEY, x.type) && isDay(x.date) && Number.isInteger(x.amount) && x.amount > 0 && x.amount <= 1e9 && {
    id: safeId(x.id), type: x.type, amount: x.amount, date: x.date, note: str(x.note, 200).trim(), category: oneOf(x.category, SPEND) ?? (x.type === "in" ? "Басқа кіріс" : "Басқа"),
    due: x.type.startsWith("owe") && isDay(x.due) ? x.due : null, paid: x.type.startsWith("owe") && isDay(x.paid) ? x.paid : null };
  const PLAN_LISTS = { videos: cleanVideo, routine: cleanBlock, notes: cleanNote, ideas: cleanIdea, meals: cleanMeal, shopping: cleanItem, foodNotes: cleanNote, todos: cleanTodo, course: cleanStep, russian: cleanStep, uni: cleanStep, money: cleanMoney };

  // Accepts anything (saved data, a backup file) and returns well-formed data.
  function clean(raw) {
    const out = empty();
    if (!raw || typeof raw !== "object") return out;
    for (const h of Array.isArray(raw.habits) ? raw.habits : []) {
      const name = str(h?.name, 60).trim();
      if (name) out.habits.push({ id: safeId(h.id), name, created: isDay(h.created) ? h.created : dayKey(), link: cleanLink(h.link) });
    }
    const ids = new Set(out.habits.map((h) => h.id)), old = [];
    for (const [key, d] of Object.entries(raw.days || {})) {
      if (!isDay(key) || !d) continue;
      // Days once had their own three tasks. They become tasks on the list, with the same id on every device.
      (Array.isArray(d.tasks) ? d.tasks : []).forEach((t, i) => { if (t?.text) old.push({ id: `t${key.replaceAll("-", "")}${i}`, title: t.text, level: i ? 2 : 1, date: key, done: t.done === true ? key : null }); });
      out.days[key] = {
        mood: num(d.mood, 1, 5), sleep: num(d.sleep, 0, 24), people: Number.isInteger(d.people) ? num(d.people, 0, 999) : null, note: str(d.note, 5000),
        habits: Object.fromEntries(Object.entries(d.habits || {}).filter(([id, v]) => v === true && ids.has(id))),
        blocks: Object.fromEntries(Object.entries(d.blocks || {}).filter(([id, v]) => v === true && /^([a-z]+(-\d{4}){1,2}|meal-[a-z]+)$/.test(id))),
      };
    }
    for (const [key, kg] of Object.entries(raw.weights || {})) {
      if (isDay(key) && weekStart(key) === key && num(kg, 20, 400) !== null) out.weights[key] = kg; // one per week, under its Monday
    }
    for (const [key, r] of Object.entries(raw.reviews || {})) { // goals and thoughts for a week, under its Monday
      if (!isDay(key) || weekStart(key) !== key || !r) continue;
      out.reviews[key] = { goals: [0, 1, 2].map((i) => ({ text: str(r.goals?.[i]?.text, 200), done: r.goals?.[i]?.done === true })), good: str(r.good, 5000), change: str(r.change, 5000) };
    }
    for (const d of Array.isArray(raw.dreams) ? raw.dreams : []) {
      if (!d || typeof d !== "object") continue;
      out.dreams.push({ id: safeId(d.id), title: str(d.title, 80), step: str(d.step, 300),
        year: Number.isInteger(d.year) ? num(d.year, 2000, 2200) : null, done: d.done === true });
    }
    for (const [list, fix] of Object.entries(PLAN_LISTS))
      out[list] = (Array.isArray(raw[list]) ? raw[list] : []).map(fix).filter(Boolean);
    out.todos.push(...old.map(cleanTodo).filter((t) => t && !out.todos.some((x) => x.id === t.id)));
    for (const [n, v] of Object.entries(raw.surahs || {})) if (SURAHS[n - 1] && (v === "known" || isDay(v))) out.surahs[n] = v; // the day it was learned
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

  // The last n weeks, oldest first: [{ week, kg, people }]; people is null when no day was answered.
  function weeks(data, today, n) {
    const first = addDays(weekStart(today), -7 * (n - 1));
    return Array.from({ length: n }, (_, i) => {
      const week = addDays(first, 7 * i);
      const answers = [0, 1, 2, 3, 4, 5, 6].map((d) => data.days[addDays(week, d)]?.people).filter((p) => Number.isInteger(p));
      return { week, kg: data.weights[week] ?? null, people: answers.length ? answers.reduce((a, b) => a + b, 0) : null };
    });
  }

  // One week in numbers; null means nothing was filled in. Days still to come are left out.
  function weekSummary(data, week, today) {
    const keys = [0, 1, 2, 3, 4, 5, 6].map((d) => addDays(week, d)), past = keys.filter((k) => k <= today);
    const average = (field) => {
      const list = past.map((k) => data.days[k]?.[field]).filter((v) => typeof v === "number");
      return list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : null;
    };
    const total = (list) => (list.length ? list.reduce((a, b) => a + b, 0) : null);
    const videos = data.videos.filter((v) => keys.includes(v.date)), goals = (data.reviews[week]?.goals ?? []).filter((g) => g.text.trim());
    let habitDone = 0, habitDue = 0;
    for (const k of past) for (const h of data.habits) {
      const done = isDone(data, h.id, k);
      if (done || h.created <= k) habitDue++;
      if (done) habitDone++;
    }
    return { videos, planned: videos.length, published: videos.filter((v) => v.status === 3).length, views: total(videos.map((v) => v.views).filter((n) => n !== null)),
      habitDone, habitDue, goals: goals.length, reached: goals.filter((g) => g.done).length, sleep: average("sleep"), mood: average("mood"),
      people: total(past.map((k) => data.days[k]?.people).filter((n) => Number.isInteger(n))),
      english: data.course.filter((x) => keys.includes(x.done)).length || null, russian: data.russian.filter((x) => keys.includes(x.done)).length || null, uni: data.uni.filter((x) => keys.includes(x.done)).length || null, tasks: data.todos.filter((t) => keys.includes(t.done)).length || null, surahs: surahWeek(data, week, today).learned.length || null,
      minutes: total(data.sessions.filter((s) => keys.includes(s.date) && s.minutes).map((s) => s.minutes)), kg: data.weights[week] ?? null };
  }

  // A day's tasks, most pressing first. What was not finished earlier stays on the list, at its own level.
  function todoList(data, day) {
    const order = (a, b) => a.level - b.level || !!a.done - !!b.done || a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
    return { list: data.todos.filter((t) => t.done === day || (!t.done && t.date <= day)).sort(order),
      later: data.todos.filter((t) => !t.done && t.date > day).sort((a, b) => a.date.localeCompare(b.date) || order(a, b)) };
  }

  const courseOrder = (course) => [...course].sort((a, b) => a.week.localeCompare(b.week) || a.id.localeCompare(b.id));
  // The steps of a day's week. The current week also holds what is left from earlier ones, oldest first.
  function courseWeek(course, day, today) {
    const week = weekStart(day), now = week === weekStart(today);
    const left = now ? course.filter((x) => !x.done && x.week < week) : [];
    const own = course.filter((x) => (x.done ? weekStart(x.done) === week : x.week === week));
    return { list: courseOrder([...left, ...own]), late: left.length };
  }
  // After a break: every unfinished step moves later by the same number of weeks, so the oldest one lands in this week.
  function moveCourse(course, today) {
    const open = courseOrder(course).filter((x) => !x.done), week = weekStart(today);
    if (!open.length || open[0].week >= week) return course;
    const days = Math.round((Date.parse(week) - Date.parse(open[0].week)) / 864e5);
    return course.map((x) => (x.done ? x : { ...x, week: addDays(x.week, days) }));
  }

  // Surahs learned in a day's week, the ones to learn next (from the short ones at the end) and last week's, to repeat.
  function surahWeek(data, day, today) {
    const week = weekStart(day), during = (w) => Object.keys(data.surahs).filter((n) => data.surahs[n] !== "known" && weekStart(data.surahs[n]) === w).map(Number).sort((a, b) => b - a);
    const learned = during(week), left = week === weekStart(today) ? Math.max(SURAHS_A_WEEK - learned.length, 0) : 0;
    return { learned, next: SURAHS.map((_, i) => 114 - i).filter((n) => !data.surahs[n]).slice(0, left), last: during(addDays(week, -7)) };
  }

  // The day's five: the few things that matter most, so the long lists can stay folded.
  // Chosen from how things stood when the day began, so ticking one never swaps it for another.
  const TURN = { course: [0, 2, 4, 5], russian: [1, 3, 5, 6], surahs: [0, 2, 4, 6] }; // weekdays, Monday is 0
  function dayFive(data, day) {
    const open = (done) => !done || done === day, week = weekStart(day), at = Math.round((Date.parse(day) - Date.parse(week)) / 864e5), left = 7 - at;
    const turn = (kind, n) => n > 0 && (TURN[kind].includes(at) || n >= left);
    const todos = data.todos.filter((t) => open(t.done) && t.date <= day).sort((a, b) => a.level - b.level || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    const task = (t) => ({ kind: "todo", id: t.id, title: t.title, about: LEVELS[t.level - 1][0], done: t.done === day });
    const steps = ["course", "russian"].flatMap((list) => {
      const due = courseOrder(data[list].filter((x) => open(x.done) && x.week <= week));
      return turn(list, due.length) ? [{ kind: "step", list, id: due[0].id, title: due[0].title, about: list === "course" ? "English" : "Russian", link: due[0].link, done: due[0].done === day }] : [];
    });
    const uni = courseOrder(data.uni.filter((x) => open(x.done) && x.week <= week)).slice(0, 2) // university comes first: two steps a day
      .map((x) => ({ kind: "step", list: "uni", id: x.id, title: x.title, about: "University", link: x.link, done: x.done === day }));
    const before = Object.values(data.surahs).filter((v) => v !== "known" && v < day && weekStart(v) === week).length;
    const n = SURAHS.map((_, i) => 114 - i).find((x) => open(data.surahs[x]));
    const surahs = n && turn("surahs", SURAHS_A_WEEK - before) ? [{ kind: "surah", id: String(n), title: SURAHS[n - 1][0], about: "Surah", link: `https://quran.com/${n}`, done: data.surahs[n] === day }] : [];
    const habits = data.habits.filter((h) => !h.link).map((h) => ({ kind: "habit", id: h.id, title: h.name, about: "Habit", done: isDone(data, h.id, day) }));
    const first = todos.filter((t) => t.level === 1).slice(0, 2), rest = todos.filter((t) => !first.includes(t) && t.level < 4);
    return [...first.map(task), ...uni, ...steps, ...surahs, ...rest.slice(0, 1).map(task), ...habits, ...rest.slice(1).map(task)].slice(0, 5);
  }

  // A debt is paid, coming (its day is ahead), due today or late. Spending and income dated ahead are planned.
  const debtState = (x, today) => (x.paid ? "paid" : !x.due || x.due > today ? "coming" : x.due === today ? "due" : "late");
  function moneyMonth(data, month, today) {
    const real = data.money.filter((x) => x.date <= today), now = real.filter((x) => x.date.startsWith(month)), sum = (list) => list.reduce((s, x) => s + x.amount, 0);
    const spent = now.filter((x) => x.type === "out"), byCat = {};
    for (const x of spent) byCat[x.category] = (byCat[x.category] ?? 0) + x.amount;
    const open = data.money.filter((x) => x.type.startsWith("owe") && !x.paid);
    return { income: sum(now.filter((x) => x.type === "in")), spent: sum(spent), left: sum(real.filter((x) => x.type === "in")) - sum(real.filter((x) => x.type === "out")),
      byCat: Object.entries(byCat).sort((a, b) => b[1] - a[1]), owe: sum(open.filter((x) => x.type === "owe")), owed: sum(open.filter((x) => x.type === "owed")),
      planned: data.money.filter((x) => !x.type.startsWith("owe") && x.date > today).length };
  }

  const byTime = (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time);

  // Everything planned for one day, in order of time: video work for that date, then the weekly blocks.
  // A weekly block gives way to video work of the same kind at the same hours.
  function agenda(data, key) {
    const own = new Map(), blockId = (b) => [b.kind, b.start, b.end].filter(Boolean).join("-").replaceAll(":", "");
    const put = (kind, start, end, video) => {
      const b = { kind, start, end, text: "", videos: [] }, id = blockId(b);
      if (!own.has(id)) own.set(id, { id, ...b });
      own.get(id).videos.push(video);
    };
    for (const v of [...data.videos].sort(byTime)) {
      for (const kind of ["film", "edit"]) if (v[kind]?.date === key) put(kind, v[kind].start, v[kind].end, v);
      if (v.date === key) put("publish", v.time, null, v);
    }
    const work = [...own.values()], weekday = (toDate(key).getDay() + 6) % 7;
    const replaced = (r) => work.some((b) => b.kind === r.kind && b.start && b.start <= r.start && (r.end ?? r.start) <= (b.end ?? b.start));
    const weekly = data.routine.filter((r) => r.weekday === weekday && (!r.from || r.from <= key) && !replaced(r)).map((r) => ({ ...r, id: blockId(r), videos: [] }));
    return [...work, ...weekly]
      .map((b) => ({ ...b, done: b.videos.length ? b.videos.every((v) => v.status >= STEP[b.kind]) : data.days[key]?.blocks[b.id] === true }))
      .sort((a, b) => (a.start ?? "").localeCompare(b.start ?? "") || (a.end ?? "").localeCompare(b.end ?? ""));
  }

  // Which menu a day's week uses: 0 is A, 1 is B, null is before the first menu.
  const menuOf = (key) => (key < MENU_START ? null : Math.round((toDate(weekStart(key)) - toDate(MENU_START)) / 6048e5) % 2);
  const mealsFor = (data, key) => data.meals.find((m) => m.menu === menuOf(key) && m.weekday === (toDate(key).getDay() + 6) % 7) ?? null;

  // Adds a plan file. Loading it again refreshes the texts and times but keeps status and results.
  function addPlan(data, pack) {
    const next = { ...data }, plan = clean(pack);
    const keepStep = (x, old) => ({ ...x, week: old.week, done: old.done });
    const kept = {
      videos: (x, old) => ({ ...x, status: Math.max(x.status, old.status), views: old.views ?? x.views, followers: old.followers ?? x.followers, leads: old.leads ?? x.leads }),
      ideas: (x, old) => ({ ...x, used: old.used || x.used }),
      shopping: (x, old) => ({ ...x, bought: old.bought }),
      todos: (x, old) => old,
      course: keepStep,
      russian: keepStep,
      uni: keepStep,
    };
    for (const list of Object.keys(PLAN_LISTS)) {
      const fresh = new Map(plan[list].map((x) => [x.id, x]));
      next[list] = data[list].map((old) => {
        const x = fresh.get(old.id);
        fresh.delete(old.id);
        return !x ? old : kept[list] ? kept[list](x, old) : x;
      }).concat([...fresh.values()]);
    }
    // Past records only fill gaps: what is already written stays.
    next.weights = { ...plan.weights, ...data.weights };
    next.days = { ...data.days };
    for (const [key, d] of Object.entries(plan.days)) {
      const old = data.days[key];
      next.days[key] = !old ? d : { ...old, mood: old.mood ?? d.mood, sleep: old.sleep ?? d.sleep, people: old.people ?? d.people,
        note: old.note.includes(d.note) ? old.note : [old.note, d.note].filter(Boolean).join("\n") };
    }
    return next;
  }

  // Newest first; the later entry wins within a day.
  const newestFirst = (sessions) => sessions.map((s, i) => [s, i])
    .sort(([a, i], [b, j]) => b.date.localeCompare(a.date) || j - i).map(([s]) => s);

  return { MONEY, SPEND, debtState, moneyMonth, dayFive, STEPS, courseOrder, courseWeek, moveCourse, LEVELS, SURAHS, SURAHS_A_WEEK, todoList, surahWeek, METHODS, MOODS, STATUS, STEP, KINDS, MEALS, byTime, agenda, menuOf, mealsFor, addPlan, dayKey, toDate, addDays, weekStart, isDay, newId, empty, clean, cleanSession,
    fromOldTracker, isDone, streaks, dayShare, methodName, weeks, weekSummary, methodStats, verdict, newestFirst };
})();
if (typeof module !== "undefined") module.exports = Grow;
