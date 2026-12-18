{
const KEY = "growData", OLD_KEY = "studyTrackerSessions", DRAFT_KEY = "growDraft", TIMER_KEY = "growTimer";
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const fmtDay = (key, opts) => Grow.toDate(key).toLocaleDateString("en-GB", opts);

// ---------- Storage ----------
function readJson(key) {
  const text = localStorage.getItem(key);
  if (!text) return null;
  try { return JSON.parse(text); } catch {
    localStorage.setItem(`${key}-damaged`, text); // keep it, so nothing is silently lost
    return null;
  }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { toast("Could not save: browser storage is full or blocked."); return false; }
}
let sync = null;
// The sync record is written first: other open tabs react to the data itself.
const save = () => { sync?.changed(data); return store(KEY, data); };
const STARTERS = ["Read 20 minutes", "Exercise", "Practise English", "Wake up early"];

function load() {
  const saved = readJson(KEY);
  if (saved) return Grow.clean(saved);
  // First visit: starter habits, plus everything from the old tracker (its key is left in place).
  const first = Grow.empty();
  first.habits = STARTERS.map((name) => ({ id: Grow.newId(), name, created: Grow.dayKey(), link: "" }));
  first.sessions = Grow.fromOldTracker(readJson(OLD_KEY));
  return first;
}

let toastTimer;
function toast(text, undo) {
  const box = $("toast");
  box.innerHTML = `<span>${esc(text)}</span>`;
  if (undo) {
    const b = document.createElement("button");
    b.className = "plain"; b.textContent = "Undo";
    b.onclick = () => { undo(); save(); box.textContent = ""; render(); };
    box.append(b);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.textContent = ""; }, undo ? 8000 : 4000);
}

let data = load();
let today = Grow.dayKey();
let day = today;      // the day shown on the Today page
let editing = null;   // id of the session being edited
save();

function dayData(key) {
  return (data.days[key] ??= { mood: null, sleep: null, people: null, note: "", habits: {}, blocks: {} });
}
function setHabit(id, key, on) {
  const d = dayData(key);
  if (on) d.habits[id] = true; else delete d.habits[id];
  save();
}

const joy = startJoy({ $ });
const plan = startPlan({ $, esc, plural, fmtDay, getData: () => data, setData: (next) => { data = next; }, dayData, save: () => save(), render: () => render(), toast });

const tasks = startTasks({ $, esc, plural, fmtDay, getData: () => data, save: () => save(), render: () => render() });
const money = startMoney({ $, esc, fmtDay, getData: () => data, save: () => save(), render: () => render(), toast, openForm: plan.openForm });
const courses = startCourses({ $, esc, plural, fmtDay, getData: () => data, setData: (d) => { data = d; }, save: () => save(), render: () => render(), toast });
const week = startWeek({ $, esc, plural, fmtDay, getData: () => data, save: () => save() });

// ---------- Today ----------
function plantSvg(total, done) {
  const n = Math.max(total, 1), shown = Math.min(n, 12), lit = Math.round((done / n) * shown);
  const top = 70, base = 300, full = total > 0 && done === total;
  let leaves = "";
  for (let i = 0; i < shown; i++) {
    const y = base - 24 - ((base - top - 40) * i) / Math.max(shown - 1, 1);
    const x = 200 + 14 * Math.sin((base - y) / 45), side = i % 2 ? -1 : 1, on = i < lit;
    const size = on ? 1.15 - (0.4 * i) / shown : 0.34;
    leaves += `<g transform="translate(${x} ${y}) scale(${side} 1)"><g class="leaf ${on ? "on" : ""}" style="transform:scale(${size})">
      <path d="M0 0C18-52 74-62 112-44C96-4 48 18 0 0Z" fill="var(${on ? "--leaf" : "--bud"})"/>
      ${on ? '<path d="M0 0C48 18 96-4 112-44C78-30 34-14 0 0Z" fill="var(--leaf2)"/>' : ""}</g></g>`;
  }
  let stem = "";
  for (let y = base; y >= top; y -= 5) stem += `${stem ? "L" : "M"}${200 + 14 * Math.sin((base - y) / 45)} ${y}`;
  const fx = 200 + 14 * Math.sin((base - top) / 45);
  const petals = Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45})"><ellipse class="bloom" cx="0" cy="-25" rx="12" ry="20" fill="var(--rose)"/></g>`).join("");
  const label = total ? `Plant with ${done} of ${plural(total, "leaf").replace("leafs", "leaves")} grown` : "Plant without leaves yet";
  return `<svg viewBox="40 10 320 390" role="img" aria-label="${label}">
    <path d="${stem}" fill="none" stroke="var(--leaf2)" stroke-width="8" stroke-linecap="round"/>${leaves}
    <g transform="translate(${fx} ${top - 4})">${full ? `${petals}<circle r="13" fill="var(--butter)"/>` : '<ellipse cy="-6" rx="9" ry="14" fill="var(--rose)"/>'}</g>
    <path d="M138 318H262L248 400H152Z" fill="var(--pot)"/><path d="M222 318H262L248 400H214Z" fill="var(--pot2)"/>
    <rect x="128" y="296" width="144" height="28" rx="5" fill="var(--pot)"/><path d="M226 296H267a5 5 0 0 1 5 5V319a5 5 0 0 1-5 5H226Z" fill="var(--pot2)"/></svg>`;
}

// What the plant last showed, so only what is new grows and a full day blooms once.
let grown = null;
function renderFive() {
  const five = Grow.dayFive(data, day), done = five.filter((x) => x.done).length, all = five.length > 0 && done === five.length;
  $("todayTitle").textContent = !five.length ? "A free day" : all ? "In full bloom" : done ? `${five.length - done} to go` : day === today ? "What will you grow today?" : "Nothing done on this day";
  $("five").innerHTML = five.map((x) => {
    const attrs = { todo: `data-todo="${x.id}"`, habit: `data-habit="${x.id}" data-day="${day}"`, surah: `data-surah="${x.id}"`, step: `data-step="${x.id}" data-list="${x.list}"` }[x.kind];
    const box = `<input type="checkbox" id="five-${x.kind}-${x.id}" ${attrs} aria-label="${esc(x.title)}, done" ${x.done ? "checked" : ""}>`, text = `<span><strong>${esc(x.title)}</strong><small>${x.about}</small></span>`;
    return `<li class="${x.done ? "done" : ""}"><label>${box}${text}</label>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener" aria-label="Open ${esc(x.title)}">Open</a>` : ""}</li>`;
  }).join("") || "<li><p>Nothing is planned. Add a task or a habit below.</p></li>";
  $("plant").innerHTML = plantSvg(five.length, done);
  if (grown?.day === day && done > grown.done && !joy.calm()) {
    const leaves = document.querySelectorAll("#plant .leaf.on"), spring = { duration: 700, easing: "cubic-bezier(.16,1,.3,1)" };
    [...leaves].slice(grown.done).forEach((leaf) => leaf.animate([{ transform: "scale(.34)" }, { transform: leaf.style.transform }], spring));
    document.querySelectorAll("#plant .bloom").forEach((p, i) => p.animate([{ transform: "scale(0)" }, { transform: "none" }], { ...spring, delay: 250 + i * 60, fill: "backwards" }));
  }
  if (grown?.day === day && day === today && all && !grown.all) joy.bloom();
  grown = { day, done, all };
}
// One line on every folded part of the page.
function renderCounts() {
  const d = data.days[day], goals = (data.reviews[Grow.weekStart(day)]?.goals ?? []).filter((g) => g.text.trim());
  $("habitSum").textContent = `${data.habits.filter((h) => Grow.isDone(data, h.id, day)).length} of ${data.habits.length}`;
  $("goalSum").textContent = goals.length ? `${goals.filter((g) => g.done).length} of ${goals.length} this week` : "None set";
  $("checkSum").textContent = [d?.mood && Grow.MOODS[d.mood - 1], d?.sleep != null && `${d.sleep} h sleep`, d?.note && "note written"].filter(Boolean).join(", ") || "Not filled in";
  const kg = data.weights[Grow.weekStart(day)];
  $("weekSum").textContent = kg === undefined ? "Not measured this week" : `${kg} kg this week`;
}

function renderToday() {
  const d = data.days[day];
  $("dayLabel").textContent = fmtDay(day, { weekday: "long", day: "numeric", month: "long" });
  $("nextDay").disabled = day >= today;
  $("dayPick").max = today; $("dayPick").value = day;
  $("backToday").hidden = day === today;
  $("todayHabits").innerHTML = data.habits.map((h) => {
    const { current } = Grow.streaks(data, h.id, today);
    const box = `<input type="checkbox" id="t-${h.id}" data-habit="${h.id}" data-day="${day}" ${h.link ? `aria-label="${esc(h.name)}, done"` : ""} ${Grow.isDone(data, h.id, day) ? "checked" : ""}>`;
    const streak = current > 1 ? `<small>${current}-day streak</small>` : "";
    return h.link ? `<div class="check">${box}<a href="${esc(h.link)}" target="_blank" rel="noopener"><span>${esc(h.name)}</span>${streak}<b>Open</b></a></div>`
      : `<label class="check">${box}<span>${esc(h.name)}</span>${streak}</label>`;
  }).join("") || '<p><a href="#habits">Add a habit</a> and it shows up here.</p>';
  $("mood").innerHTML = Grow.MOODS.map((m, i) =>
    `<label><input type="radio" name="dayMood" id="mood-${i}" value="${i + 1}" ${d?.mood === i + 1 ? "checked" : ""}><span>${m}</span></label>`).join("");
  $("sleep").value = d?.sleep ?? "";
  $("people").value = d?.people ?? "";
  $("note").value = d?.note ?? "";
  plan.renderDay(day, today);
  week.renderGoals(day, today);
  tasks.renderToday(day, today);
  courses.renderToday(day, today);
  renderWeekly();
  renderFive();
  renderCounts();
}

// ---------- Weekly weight and people ----------
const shortDay = (key) => fmtDay(key, { day: "numeric", month: "short" });
function renderWeekly(keepInput) {
  const week = Grow.weekStart(day), list = Grow.weeks(data, day, 12), kg = data.weights[week];
  $("weightLabel").textContent = `Weight in kg, week of ${shortDay(week)}`;
  if (!keepInput) $("weight").value = kg ?? "";
  const before = Object.keys(data.weights).filter((k) => k < week).sort().at(-1);
  const diff = kg !== undefined && before ? Math.round((kg - data.weights[before]) * 10) / 10 : null;
  $("weightText").textContent = kg === undefined ? (week === Grow.weekStart(today) ? "Not measured this week yet." : "Not measured that week.")
    : diff === null ? "First measurement saved. Next one in a week." : diff === 0 ? `Same as in the week of ${shortDay(before)}.`
    : `${diff > 0 ? "+" : "−"}${Math.abs(diff)} kg since the week of ${shortDay(before)}.`;

  const width = Math.max($("weightChart").clientWidth, 280), right = width - 24; // drawn at real size, so text stays readable
  const at = (k) => Grow.toDate(k).getTime(), yearAgo = Grow.addDays(week, -364);
  const measured = Object.keys(data.weights).filter((k) => k <= week && k >= yearAgo).sort();
  const start = Math.min(at(measured[0] ?? week), at(Grow.addDays(week, -77))); // at least 12 weeks, at most a year
  const points = measured.map((k) => ({ week: k, kg: data.weights[k], x: 24 + ((at(k) - start) / (at(week) - start)) * (right - 24) }));
  if (points.length < 2) $("weightChart").innerHTML = "";
  else {
    const low = Math.min(...points.map((p) => p.kg)), high = Math.max(...points.map((p) => p.kg)), span = Math.max(high - low, 1);
    const y = (v) => 110 - ((v - low) / span) * 70, last = points.at(-1);
    const label = (p) => `<text x="${p.x}" y="${y(p.kg) - 14}" text-anchor="middle">${p.kg}</text>`;
    $("weightChart").innerHTML = `<svg viewBox="0 0 ${width} 150" role="img" aria-label="Weight by week, from ${points[0].kg} to ${last.kg} kg">
      <path class="base" d="M0 124H${width}"/><polyline points="${points.map((p) => `${p.x},${y(p.kg)}`).join(" ")}"/>
      ${points.map((p) => `<g><title>Week of ${shortDay(p.week)}: ${p.kg} kg</title><circle class="hit" cx="${p.x}" cy="${y(p.kg)}" r="20"/><circle cx="${p.x}" cy="${y(p.kg)}" r="5"/></g>`).join("")}
      ${last.x - points[0].x > 44 ? label(points[0]) : ""}${label(last)}
      <text x="${points[0].x}" y="144" text-anchor="${points[0].x < 30 ? "start" : "middle"}">${shortDay(points[0].week)}</text>
      ${last.x - points[0].x > 80 ? `<text x="${last.x}" y="144" text-anchor="${last.x > right - 10 ? "end" : "middle"}">${shortDay(last.week)}</text>` : ""}</svg>`;
  }

  const met = list.slice(-8), most = Math.max(...met.map((w) => w.people ?? 0)), now = met.at(-1).people;
  $("peopleText").textContent = now === null ? "Answer the question in the check-in to count this week." : `${now} new ${now === 1 ? "person" : "people"} ${week === Grow.weekStart(today) ? "this week" : "that week"}.`;
  $("peopleChart").innerHTML = met.some((w) => w.people !== null) ? `<div class="columns">${met.map((w) =>
    `<div title="Week of ${shortDay(w.week)}: ${w.people ?? "no answer"}"><span>${w.people ?? "–"}</span><b style="height:${most ? ((w.people ?? 0) / most) * 100 : 0}px"></b><small>${shortDay(w.week).replace(" ", "<br>")}</small></div>`).join("")}</div>` : "";
}
new ResizeObserver(() => { if (viewName() === "today") renderWeekly(true); }).observe($("weekly"));
$("weight").addEventListener("input", (e) => {
  const v = e.target.value === "" ? null : Number(e.target.value), week = Grow.weekStart(day);
  if (v === null && !e.target.validity.badInput) delete data.weights[week];
  else if (v >= 20 && v <= 400) data.weights[week] = Math.round(v * 10) / 10;
  else { $("weightText").textContent = "Enter a weight from 20 to 400 kg."; return; }
  save(); renderWeekly(true);
});

// ---------- Dream map ----------
let openDream = null;
async function showPhoto(img, id) {
  const text = await GrowPhotos.get(id).catch(() => null);
  if (text) img.src = text;
}
function renderDreams() {
  const done = data.dreams.filter((d) => d.done).length;
  $("dreamText").textContent = data.dreams.length ? `${plural(data.dreams.length, "dream")}, ${done} reached. Tap one to plan the next step.` : "Add photos of places, things and moments you are working towards.";
  $("dreams").innerHTML = data.dreams.map((d) => `<button class="dream" data-open="${d.id}"><img data-photo="${d.id}" alt="">
    <span><strong>${esc(d.title || "Name this dream")}</strong>${d.done ? "<small>Reached</small>" : d.year ? `<small>By ${d.year}</small>` : ""}</span></button>`).join("");
  document.querySelectorAll("#dreams [data-photo]").forEach((img) => showPhoto(img, img.dataset.photo));
}
async function addDreams(list) { // [{ title, step, year, done, photo }]
  const added = [];
  for (const d of list) {
    const [dream] = Grow.clean({ dreams: [{ ...d, id: Grow.newId() }] }).dreams;
    try { await GrowPhotos.put(dream.id, d.photo); added.push(dream); } catch (e) { console.warn("Photo not added", e); }
  }
  data.dreams.push(...added);
  save(); render();
  const failed = list.length - added.length;
  toast(`${plural(added.length, "dream")} added${failed ? `, ${failed} could not be read` : ""}`);
}
$("dreamFiles").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  const list = [];
  for (const f of files) list.push({ title: "", photo: await GrowPhotos.fromFile(f).catch(() => null) });
  if (list.length) await addDreams(list);
};
$("dream").addEventListener("input", (e) => {
  const d = data.dreams.find((x) => x.id === openDream), field = e.target.dataset.dream;
  if (!d || !field) return;
  if (field === "done") d.done = e.target.checked;
  else if (field === "year") d.year = e.target.value >= 2000 && e.target.value <= 2200 ? Math.round(Number(e.target.value)) : null;
  else d[field] = e.target.value;
  save();
});
$("dream").addEventListener("close", () => { openDream = null; render(); });
$("dreamClose").onclick = () => $("dream").close();
$("dreamDelete").onclick = () => {
  const i = data.dreams.findIndex((x) => x.id === openDream);
  if (i >= 0) {
    const [d] = data.dreams.splice(i, 1);
    save(); toast("Dream deleted", () => data.dreams.splice(i, 0, d));
  }
  $("dream").close();
  render();
};

// ---------- Habits ----------
let yearHabit = "";
function renderHabits() {
  const week = Array.from({ length: 7 }, (_, i) => Grow.addDays(today, i - 6));
  $("habitList").innerHTML = data.habits.map((h) => {
    const s = Grow.streaks(data, h.id, today);
    return `<div class="habit">
      <div class="hname"><input class="name" id="n-${h.id}" data-rename="${h.id}" maxlength="60" aria-label="Habit name" value="${esc(h.name)}">
        <input class="name link" id="l-${h.id}" data-link="${h.id}" type="url" maxlength="500" autocomplete="off" aria-label="Link for ${esc(h.name)}" placeholder="Add a link, e.g. your course" value="${esc(h.link)}"></div>
      <div class="week">${week.map((k) => `<label>${fmtDay(k, { weekday: "short" }).slice(0, 2)}<input type="checkbox" id="w-${h.id}-${k}" data-habit="${h.id}" data-day="${k}"
        aria-label="${esc(h.name)}, ${fmtDay(k, { weekday: "long", day: "numeric", month: "long" })}" ${Grow.isDone(data, h.id, k) ? "checked" : ""}></label>`).join("")}</div>
      <div class="streak">${plural(s.current, "day")}<small>best ${s.best}</small></div>
      <button class="plain del" data-delhabit="${h.id}" aria-label="Delete ${esc(h.name)}">Delete</button></div>`;
  }).join("") || "<p>No habits yet. Start with one that takes less than ten minutes.</p>";

  if (!data.habits.some((h) => h.id === yearHabit)) yearHabit = "";
  $("yearPick").innerHTML = `<option value="">All habits</option>` + data.habits.map((h) => `<option value="${h.id}">${esc(h.name)}</option>`).join("");
  $("yearPick").value = yearHabit;
  const start = Grow.addDays(Grow.weekStart(today), -52 * 7);
  let cells = "", months = "", active = 0, lastMonth = "";
  for (let i = 0; i < 53 * 7; i++) {
    const k = Grow.addDays(start, i);
    if (i % 7 === 0) {
      const m = fmtDay(k, { month: "short" });
      months += `<span>${m !== lastMonth && i < 51 * 7 ? m : ""}</span>`;
      lastMonth = m;
    }
    const v = k > today ? 0 : Grow.dayShare(data, k, yearHabit);
    if (v) active++;
    cells += `<i ${k > today ? 'class="future"' : ""} style="--v:${v.toFixed(2)}" title="${fmtDay(k, { day: "numeric", month: "short", year: "numeric" })}: ${Math.round(v * 100)}%"></i>`;
  }
  $("yearText").textContent = active ? `${plural(active, "active day")} in the past year. Darker means more done.` : "Each day you tick a habit fills a square here.";
  const scroll = $("year").scrollLeft, had = $("year").childElementCount;
  $("year").innerHTML = `<div class="months">${months}</div><div class="grid">${cells}</div>`;
  $("year").scrollLeft = had ? scroll : 1e6;
}

// ---------- Study ----------
const form = $("sessionForm");
$("method").innerHTML = Object.entries(Grow.METHODS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("") + '<option value="other">Other</option>';
const QUESTIONS = [
  ["focus", "Focus, from 1 (scattered) to 5 (deep)", [1, 2, 3, 4, 5].map((n) => [n, n])],
  ["recall", "Can you recall 70% without looking?", [["yes", "Yes"], ["almost", "Almost"], ["no", "No"]]],
  ["timeFeel", "How did time feel? (optional)", [["short", "Short"], ["normal", "Normal"], ["long", "Long"]]],
  ["repeat", "Use this method again tomorrow? (optional)", [["yes", "Yes"], ["maybe", "Maybe"], ["no", "No"]]],
];
$("afterQuestions").innerHTML = QUESTIONS.map(([name, text, opts]) => `<fieldset><legend>${text}</legend><div class="choices">${opts.map(([v, t]) =>
  `<label><input type="radio" name="${name}" value="${v}"><span>${t}</span></label>`).join("")}</div></fieldset>`).join("");

function fillForm(v = {}) {
  form.reset();
  for (const [k, x] of Object.entries({ date: today, method: "practice_questions", mood: "neutral", ...v }))
    if (form.elements[k] && x !== null) form.elements[k].value = x;
  $("otherWrap").hidden = $("method").value !== "other";
  $("formError").textContent = "";
}
const readForm = () => Object.fromEntries(new FormData(form));
function setEditing(id) {
  editing = id;
  $("formTitle").textContent = id ? "Edit session" : "Log a session";
  $("saveSession").textContent = id ? "Save changes" : "Save session";
  $("cancelEdit").hidden = !id;
}
function stopEditing() {
  setEditing(null);
  fillForm(readJson(DRAFT_KEY) || {});
}
form.addEventListener("input", () => {
  $("otherWrap").hidden = $("method").value !== "other";
  if (editing) return;
  const draft = readForm();
  if (draft.date === today) delete draft.date; // an unfinished form must not keep yesterday's date
  store(DRAFT_KEY, draft);
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = readForm(), minutes = f.minutes === "" ? null : Number(f.minutes);
  const error = !Grow.isDay(f.date) || f.date > today ? "Pick a date that is not in the future."
    : form.elements.minutes.validity.badInput || (minutes !== null && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440)) ? "Minutes must be a whole number from 1 to 1440."
    : !f.focus ? "Choose your focus level." : !f.recall ? "Answer the recall question." : "";
  $("formError").textContent = error;
  if (error) return;
  const s = Grow.cleanSession({ ...f, id: editing || Grow.newId(), minutes, focus: Number(f.focus), goal: f.goal.trim(), insight: f.insight.trim(),
    method: f.method === "other" ? f.other.trim() : f.method });
  const at = data.sessions.findIndex((x) => x.id === editing);
  if (at >= 0) data.sessions[at] = s; else data.sessions.push(s);
  if (!save()) return;
  toast(at >= 0 ? "Changes saved" : "Session saved");
  if (!editing) localStorage.removeItem(DRAFT_KEY);
  stopEditing();
  render();
});
$("cancelEdit").onclick = stopEditing;

function renderStudy() {
  $("date").max = today;
  const stats = Grow.methodStats(data.sessions), from = Grow.weekStart(today);
  const week = data.sessions.filter((s) => s.date >= from && s.date <= today);
  const focus = week.filter((s) => s.focus), mins = week.reduce((t, s) => t + (s.minutes || 0), 0);
  $("verdict").textContent = Grow.verdict(stats);
  $("methods").innerHTML = stats.map((m) => `<div class="bar ${m.enough ? "" : "early"}"><div><span>${esc(m.name)}</span><span>${m.score}%</span></div>
    <b style="--w:${m.score}%"></b><small>${plural(m.count, "session")}${m.enough ? "" : ", too few to compare"}</small></div>`).join("")
    + (stats.length ? "<p><small>Score: half focus, half recall.</small></p>" : "");
  $("weekStats").innerHTML = [["sessions this week", week.length], ["studied this week", mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`],
    ["average focus", focus.length ? (focus.reduce((t, s) => t + s.focus, 0) / focus.length).toFixed(1) : "–"]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join("");
  const list = Grow.newestFirst(data.sessions);
  $("sessions").innerHTML = list.slice(0, shownSessions).map((s) => `<div class="session">
    <strong>${esc(s.goal || Grow.methodName(s.method))}</strong>
    <p><small>${[fmtDay(s.date, { day: "numeric", month: "short", year: "numeric" }), s.goal && esc(Grow.methodName(s.method)), s.minutes && `${s.minutes} min`, s.focus && `focus ${s.focus}`, s.recall && `recall: ${s.recall}`].filter(Boolean).join(" · ")}</small></p>
    ${s.insight ? `<p>${esc(s.insight)}</p>` : ""}
    <button class="plain" data-edit="${s.id}">Edit</button><button class="plain" data-delsession="${s.id}">Delete</button></div>`).join("")
    + (list.length > shownSessions ? '<button class="ghost" id="moreSessions">Show more</button>' : "") || "<p>No sessions yet.</p>";
}
let shownSessions = 10;

// ---------- Timer: stored as timestamps, so a reload or a sleeping phone does not stop it ----------
let timer = { started: null, kept: 0, target: 25, rang: false, ...readJson(TIMER_KEY) };
let audio;
const elapsed = () => timer.kept + (timer.started ? Date.now() - timer.started : 0);
function beep() {
  if (!audio) return;
  for (const t of [0, 0.35]) {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
    o.frequency.value = 660; g.gain.setValueAtTime(0.2, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
    o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.3);
  }
}
function tick() {
  const sec = Math.floor(elapsed() / 1000), h = Math.floor(sec / 3600);
  const text = `${h ? `${h}:` : ""}${String(Math.floor(sec / 60) % 60).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  const reached = timer.target > 0 && sec >= timer.target * 60;
  $("clock").textContent = text;
  $("timerText").textContent = reached ? `${timer.target} minutes reached. Take a break or keep going.` : timer.started ? "Studying" : sec ? "Paused" : "Put your phone away, then start.";
  $("timerGo").textContent = timer.started ? "Pause" : sec ? "Resume" : "Start";
  $("timerEnd").disabled = !elapsed();
  document.title = timer.started ? `${text} Grow` : "Grow";
  if (reached && timer.started && !timer.rang) { timer.rang = true; store(TIMER_KEY, timer); beep(); }
}
$("timerGo").onclick = () => {
  if (timer.started) { timer.kept = elapsed(); timer.started = null; }
  else { timer.started = Date.now(); audio ??= new AudioContext(); audio.resume(); }
  store(TIMER_KEY, timer); tick();
};
$("timerEnd").onclick = () => {
  const minutes = Math.min(1440, Math.max(1, Math.round(elapsed() / 60000)));
  timer = { started: null, kept: 0, target: timer.target, rang: false };
  store(TIMER_KEY, timer); tick();
  if (editing) stopEditing();
  $("minutes").value = minutes;
  form.dispatchEvent(new Event("input"));
  form.scrollIntoView();
  $("goal").focus({ preventScroll: true });
};
$("targets").addEventListener("change", (e) => { timer.target = Number(e.target.value); timer.rang = false; store(TIMER_KEY, timer); tick(); });

// ---------- Data ----------
function renderData() {
  $("dataSummary").textContent = `Stored now: ${plural(data.habits.length, "habit")}, ${plural(Object.keys(data.days).length, "day")}, ${plural(data.sessions.length, "study session")}, ${plural(data.dreams.length, "dream")} and ${plural(data.videos.length, "planned video")}.`;
}
$("exportBtn").onclick = async () => {
  const dreams = [];
  for (const d of data.dreams) dreams.push({ ...d, photo: await GrowPhotos.get(d.id).catch(() => null) });
  const url = URL.createObjectURL(new Blob([JSON.stringify({ ...data, dreams }, null, 2)], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: `grow-backup-${today}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
async function importFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  let raw = null;
  try { raw = JSON.parse(await file.text()); } catch { /* reported below */ }
  e.target.value = "";
  const before = data;
  if (raw && raw.kind === "dreams" && Array.isArray(raw.dreams)) {
    await addDreams(raw.dreams);
    location.hash = "dreams";
    return;
  }
  if (raw && raw.kind === "plan") {
    const fresh = (Array.isArray(raw.dreams) && !data.dreams.length ? raw.dreams : []).filter((d) => d?.photo); // never beside a dream map that is already there
    if (fresh.length) await addDreams(fresh);
    plan.load(raw);
    location.hash = raw.videos ? "plan" : raw.uni ? "uni" : raw.course ? "english" : raw.russian ? "russian" : "today";
    render();
    return;
  }
  if (Array.isArray(raw)) {
    const same = (s) => JSON.stringify({ ...s, id: "" }), have = new Set(data.sessions.map(same));
    const added = Grow.fromOldTracker(raw).filter((s) => !have.has(same(s)));
    data = { ...data, sessions: [...data.sessions, ...added] };
    if (!save()) { data = before; return; }
    toast(`${plural(added.length, "session")} added`, () => { data = before; });
  } else if (raw && raw.version === 1 && Array.isArray(raw.habits) && Array.isArray(raw.sessions)) {
    const next = Grow.clean(raw);
    if (!confirm(`Replace everything here with this backup (${plural(next.habits.length, "habit")}, ${plural(next.sessions.length, "session")})?`)) return;
    for (const d of Array.isArray(raw.dreams) ? raw.dreams : []) {
      if (d?.photo && next.dreams.some((x) => x.id === d.id)) await GrowPhotos.put(d.id, d.photo).catch((err) => console.warn("Photo not restored", err));
    }
    data = next;
    if (!save()) { data = before; return; }
    toast("Backup restored", () => { data = before; });
  } else return toast("This file is not a Grow backup.");
  stopEditing(); render();
}
document.addEventListener("change", (e) => { if (e.target.matches("[data-import]")) importFile(e); });
$("resetBtn").onclick = () => {
  if (!confirm(`Delete all habits, days, sessions, plans and dreams${sync.linked() ? " on every synced device" : ""}? This cannot be undone.`)) return;
  data = Grow.empty();
  GrowPhotos.clear().catch((e) => console.warn(e));
  for (const k of [OLD_KEY, DRAFT_KEY, `${KEY}-damaged`, `${OLD_KEY}-damaged`]) localStorage.removeItem(k);
  save(); stopEditing(); render(); toast("All data deleted");
};

// ---------- Events ----------
$("prevDay").onclick = () => { day = Grow.addDays(day, -1); render(); };
$("nextDay").onclick = () => { if (day < today) day = Grow.addDays(day, 1); render(); };
$("dayPick").onchange = (e) => { if (Grow.isDay(e.target.value) && e.target.value <= today) day = e.target.value; render(); };
$("backToday").onclick = () => { day = today; render(); };
$("yearPick").onchange = (e) => { yearHabit = e.target.value; render(); };
$("addHabit").onsubmit = (e) => {
  e.preventDefault();
  const name = $("habitName").value.trim();
  if (!name) return;
  data.habits.push({ id: Grow.newId(), name, created: today, link: "" });
  $("habitName").value = "";
  save(); render();
};
// Text fields save while typing and do not redraw, so focus and clicks are never lost.
$("view-today").addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.habit || t.dataset.block || t.dataset.goal || t.dataset.todo || t.dataset.surah || t.dataset.step || t.closest("#todoAdd") || t.id === "weight" || t.id === "dayPick") return;
  const d = dayData(day);
  if (t.name === "dayMood") d.mood = Number(t.value);
  else if (t.id === "sleep") d.sleep = t.value !== "" && t.value >= 0 && t.value <= 24 ? Number(t.value) : null;
  else if (t.id === "people") d.people = /^\d{1,3}$/.test(t.value) ? Number(t.value) : null;
  else if (t.id === "note") d.note = t.value;
  save();
  if (t.id === "people") renderWeekly(true);
});
document.addEventListener("change", (e) => {
  const { habit, day: key, rename, block, link } = e.target.dataset;
  if (link) {
    const h = data.habits.find((x) => x.id === link), text = e.target.value.trim();
    if (!h) return;
    h.link = Grow.clean({ habits: [{ ...h, link: text }] }).habits[0].link;
    if (text && !h.link) toast("A link starts with https://"); else { save(); toast(h.link ? "Link saved" : "Link removed"); }
  }
  if (block) plan.tick(block, e.target.checked);
  if (habit) { setHabit(habit, key, e.target.checked); render(); }
  if (rename) {
    const h = data.habits.find((x) => x.id === rename);
    if (!h) return;
    h.name = e.target.value.trim() || h.name;
    e.target.value = h.name;
    save();
  }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "moreSessions") { shownSessions += 20; render(); }
  if (b.dataset.open) {
    const d = data.dreams.find((x) => x.id === b.dataset.open);
    openDream = d.id;
    $("dreamTitle").value = d.title; $("dreamStep").value = d.step; $("dreamYear").value = d.year ?? ""; $("dreamDone").checked = d.done;
    $("dreamPhoto").removeAttribute("src"); showPhoto($("dreamPhoto"), d.id);
    $("dream").showModal();
  }
  if (b.dataset.delhabit) {
    const i = data.habits.findIndex((h) => h.id === b.dataset.delhabit), [h] = data.habits.splice(i, 1);
    const ticks = Object.keys(data.days).filter((k) => Grow.isDone(data, h.id, k));
    save(); render();
    toast(`Deleted ${h.name}`, () => { data.habits.splice(i, 0, h); for (const k of ticks) dayData(k).habits[h.id] = true; });
  }
  if (b.dataset.delsession) {
    const i = data.sessions.findIndex((s) => s.id === b.dataset.delsession), [s] = data.sessions.splice(i, 1);
    if (editing === s.id) stopEditing();
    save(); render(); toast("Session deleted", () => data.sessions.splice(i, 0, s));
  }
  if (b.dataset.edit) {
    const s = data.sessions.find((x) => x.id === b.dataset.edit), known = Object.hasOwn(Grow.METHODS, s.method);
    setEditing(s.id);
    fillForm({ ...s, method: known ? s.method : "other", other: known ? "" : s.method });
    form.scrollIntoView(); $("goal").focus({ preventScroll: true });
  }
});

// ---------- Pages ----------
const VIEWS = { today: renderToday, week: () => week.render(today), surahs: tasks.renderAllSurahs, uni: () => courses.renderPage("uni", today), english: () => courses.renderPage("english", today), russian: () => courses.renderPage("russian", today), plan: () => plan.renderPlan(today), money: () => money.renderPage(today), food: () => plan.renderFood(today), habits: renderHabits, study: renderStudy, dreams: renderDreams, data: renderData };
const viewName = () => (Object.hasOwn(VIEWS, location.hash.slice(1)) ? location.hash.slice(1) : "today");
function render() {
  const name = viewName(), focused = document.activeElement?.id;
  for (const v of Object.keys(VIEWS)) $(`view-${v}`).hidden = v !== name;
  $("menuButton").toggleAttribute("data-current", ["study", "dreams", "data"].includes(name));
  document.querySelectorAll("nav a, #menu a").forEach((a) => (a.hash === `#${["week", "surahs", "uni", "english", "russian"].includes(name) ? "today" : name}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  VIEWS[name]();
  if (["today", "uni", "english", "russian"].includes(name)) foldDone(name);
  if (focused && document.activeElement?.id !== focused) $(focused)?.focus({ preventScroll: true });
}
// Every checklist on Today keeps only what is left; what is done waits under a folded "Done" at its end.
// A row just ticked stays a moment, so the tick is seen, then joins the others.
const FOLDS = { today: ["#five", "#agenda", "#mealList", "#todayHabits", "#surahList", "#coursesToday .steps"] }, foldOpen = new Set(), seen = new Map();
function foldDone(view) {
  document.querySelectorAll((FOLDS[view] ?? [`#view-${view} .weeks > details`]).join(",")).forEach((box) => {
    const key = `${box.id || box.closest("[id]").id}`, rows = [...box.children].filter((r) => r.querySelector("input[type=checkbox]")?.checked);
    const ids = new Set(rows.map((r) => r.querySelector("input").id)), before = seen.get(key), fresh = before?.day === day ? rows.filter((r) => !before.ids.has(r.querySelector("input").id)) : [];
    seen.set(key, { day, ids });
    if (!rows.length) return;
    const fold = () => {
      if (!box.isConnected || box.querySelector(".donefold")) return;
      const list = box.tagName === "UL" ? document.createElement("ul") : document.createElement("div"), details = document.createElement("details");
      details.className = "donefold";
      details.open = foldOpen.has(key);
      details.ontoggle = () => (details.open ? foldOpen.add(key) : foldOpen.delete(key));
      details.innerHTML = `<summary>Done (${rows.length})</summary>`;
      rows.forEach((r) => { r.classList.remove("leaving"); list.append(r); });
      details.append(list);
      if (box.tagName === "UL") { const li = document.createElement("li"); li.className = "donefold-row"; li.append(details); box.append(li); } else box.append(details);
    };
    if (fresh.length && !joy.calm()) { fresh.forEach((r) => r.classList.add("leaving")); setTimeout(fold, 450); } else fold();
  });
}
function newDayCheck() {
  const now = Grow.dayKey();
  if (now === today) return;
  if (day === today) day = now;
  if (!editing && $("date").value === today) $("date").value = now;
  today = now;
  render();
}
addEventListener("hashchange", () => { render(); scrollTo(0, 0); });
addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { data = Grow.clean(JSON.parse(e.newValue)); render(); } });
document.addEventListener("visibilitychange", newDayCheck);
setInterval(() => plan.markNow(), 20000);
setInterval(() => { newDayCheck(); if (timer.started) tick(); }, 250);

document.querySelector(`[name=target][value="${[25, 50, 0].includes(timer.target) ? timer.target : 25}"]`).checked = true;
stopEditing();
tick();
render();

// Photos whose dream is gone (its undo has long expired).
GrowPhotos.ids().then((ids) => ids.filter((id) => !data.dreams.some((d) => d.id === id)).forEach(GrowPhotos.remove)).catch((e) => console.warn(e));
navigator.storage?.persist?.(); // asks the browser not to clear saved data when space runs low

// ---------- Folded parts, look and menu ----------
const OPEN = "growOpen", opened = new Set(readJson(OPEN) ?? []);
document.querySelectorAll("#panels > details, #coursesToday > details").forEach((p) => {
  p.open = opened.has(p.id);
  p.addEventListener("toggle", () => { if (p.open) opened.add(p.id); else opened.delete(p.id); store(OPEN, [...opened]); });
});
document.addEventListener("change", () => { if (viewName() === "today") renderCounts(); });
$("look").value = localStorage.growLook ?? "light";
$("look").onchange = (e) => { localStorage.growLook = e.target.value; setLook(); };
$("dayPick").addEventListener("click", (e) => { try { e.target.showPicker(); } catch { /* the field itself still works */ } });
$("menu").addEventListener("click", () => $("menu").hidePopover?.());

// ---------- New versions ----------
// A tab can stay open for days, above all on a phone. On return it checks for a newer version and loads it.
async function updateCheck() {
  if (document.hidden || isTyping() || document.querySelector("dialog[open]")) return;
  const version = (text) => text.match(/app\.js\?v=(\d+)/)?.[1];
  try {
    const res = await fetch(location.pathname, { cache: "no-store" }), online = res.ok && version(await res.text()), mine = version(document.documentElement.innerHTML);
    if (!online || Number(online) <= Number(mine) || sessionStorage.growUpdate === online || isTyping()) return;
    sessionStorage.growUpdate = online; // once per version, so it can never loop
    location.reload();
  } catch { /* offline */ }
}
document.addEventListener("visibilitychange", updateCheck);
setInterval(updateCheck, 30 * 60000);

// ---------- Sync ----------
const isTyping = () => document.activeElement?.matches("main textarea, main input:not([type=checkbox], [type=radio])");
let redrawLater = false;
document.addEventListener("focusout", () => setTimeout(() => { if (redrawLater && !isTyping()) { redrawLater = false; render(); } }, 300));
sync = startSync({
  starters: STARTERS,
  photoArrived: () => { if (viewName() === "dreams") renderDreams(); },
  toast,
  joined: () => toast("This device is connected"),
  getData: () => data,
  setData(raw) {
    const next = Grow.clean(raw);
    if (GrowSync.same(GrowSync.flatten(next), GrowSync.flatten(data))) return;
    data = next;
    store(KEY, data);
    if (isTyping()) redrawLater = true; else render(); // never move the cursor mid-word
  },
});
}
