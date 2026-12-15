// The weekly review: how the week went, what to keep or change, and goals for the next one. app.js supplies `host`.
const startWeek = ({ $, esc, plural, fmtDay, getData, save }) => {
  let shown = null; // Monday of the week on screen; null follows the current week
  const blank = () => ({ goals: [0, 1, 2].map(() => ({ text: "", done: false })), good: "", change: "" });
  const read = (week) => getData().reviews[week] ?? blank();
  const write = (week) => (getData().reviews[week] ??= blank());
  const long = (key) => fmtDay(key, { day: "numeric", month: "long" });

  const goalInputs = (week, name, ticks) => read(week).goals.map((g, i) => `<div class="task">
    ${ticks ? `<input type="checkbox" data-goal="${week}" data-i="${i}" id="${name}-done-${i}" aria-label="Goal ${i + 1} reached" ${g.done ? "checked" : ""}>` : ""}
    <input id="${name}-${i}" data-goal="${week}" data-i="${i}" maxlength="200" autocomplete="off" aria-label="Goal ${i + 1}" placeholder="${["The goal that matters most", "Second", "Third"][i]}" value="${esc(g.text)}"></div>`).join("");

  const time = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);
  const ROWS = [
    ["Videos published", (s) => (s.planned ? `${s.published} of ${s.planned}` : null)],
    ["Views", (s) => s.views?.toLocaleString("en-GB")],
    ["Habits done", (s) => (s.habitDue ? `${Math.round((s.habitDone / s.habitDue) * 100)}%` : null)],
    ["Goals reached", (s) => (s.goals ? `${s.reached} of ${s.goals}` : null)],
    ["Tasks done", (s) => s.tasks],
    ["University steps", (s) => s.uni],
    ["English steps", (s) => s.english],
    ["Russian steps", (s) => s.russian],
    ["Surahs learned", (s) => s.surahs && `${s.surahs} of ${Grow.SURAHS_A_WEEK}`],
    ["Sleep a night", (s) => s.sleep && `${s.sleep} h`],
    ["Mood", (s) => s.mood && `${s.mood} of 5`],
    ["New people", (s) => s.people],
    ["Study", (s) => (s.minutes ? time(s.minutes) : null)],
    ["Weight", (s) => s.kg && `${s.kg} kg`],
  ];

  function render(today) {
    const data = getData(), current = Grow.weekStart(today), week = shown && shown < current ? shown : current;
    const now = week === current, next = Grow.addDays(week, 7), days = [0, 1, 2, 3, 4, 5, 6].map((i) => Grow.addDays(week, i));
    const s = Grow.weekSummary(data, week, today), before = Grow.weekSummary(data, Grow.addDays(week, -7), today);
    $("weekLabel").textContent = `${long(week)} to ${long(days[6])}`;
    $("weekNext").disabled = now;
    $("weekBack").hidden = now;
    $("weekTitle").textContent = now ? "This week" : "That week";
    $("weekGoals").innerHTML = goalInputs(week, "goal", true);
    const cell = (v) => (v === null || v === undefined ? '<td class="none">–</td>' : `<td>${esc(v)}</td>`);
    $("weekFacts").innerHTML = `<thead><tr><td></td><th scope="col">${now ? "So far" : "That week"}</th><th scope="col">Week before</th></tr></thead>
      <tbody>${ROWS.map(([name, get]) => `<tr><th scope="row">${name}</th>${cell(get(s))}${cell(get(before))}</tr>`).join("")}</tbody>`;
    $("weekHabits").innerHTML = data.habits.map((h) => {
      const done = days.map((k) => Grow.isDone(data, h.id, k));
      return `<li><span>${esc(h.name)}</span><span class="ticks" role="img" aria-label="${done.filter(Boolean).length} of 7 days">${done.map((on, i) => `<i class="${on ? "on" : days[i] > today ? "later" : ""}">${"MTWTFSS"[i]}</i>`).join("")}</span></li>`;
    }).join("") || '<li><a href="#habits">Add a habit</a> to see it here.</li>';
    const best = s.videos.filter((v) => v.views !== null).sort((a, b) => b.views - a.views)[0];
    $("weekBest").textContent = best ? `Most watched: ${best.title}, ${best.views.toLocaleString("en-GB")} views.`
      : s.published ? "Add views to your published videos on the Plan page to see which one did best." : "";
    $("weekGood").value = read(week).good;
    $("weekChange").value = read(week).change;
    $("nextTitle").textContent = now ? "Goals for next week" : `Goals for the week of ${long(next)}`;
    $("nextGoals").innerHTML = goalInputs(next, "next", false);
  }

  // The goals on the Today page.
  function renderGoals(day, today) {
    const week = Grow.weekStart(day), goals = read(week).goals.map((g, i) => ({ ...g, i })).filter((g) => g.text.trim());
    const sunday = day === today && Grow.addDays(week, 6) === today;
    $("todayGoals").innerHTML = goals.map((g) => `<label class="check goal"><input type="checkbox" id="tg-${g.i}" data-goal="${week}" data-i="${g.i}" ${g.done ? "checked" : ""}><span>${esc(g.text)}</span></label>`).join("")
      || `<p>${day === today ? "Pick up to three goals, so each day has a direction." : "No goals were set for this week."}</p>`;
    $("toWeek").textContent = sunday ? "It is Sunday: review the week" : goals.length || day !== today ? "See the week" : "Set goals for this week";
    $("toWeek").onclick = () => { shown = week; };
  }

  document.addEventListener("input", (e) => {
    const t = e.target, week = t.dataset.goal;
    if (week) {
      const goal = write(week).goals[t.dataset.i];
      if (t.type === "checkbox") goal.done = t.checked; else goal.text = t.value;
      save();
    } else if (t.id === "weekGood" || t.id === "weekChange") {
      write($("weekGoals").querySelector("[data-goal]").dataset.goal)[t.id === "weekGood" ? "good" : "change"] = t.value;
      save();
    }
  });
  const move = (n) => () => { shown = n ? Grow.addDays($("weekGoals").querySelector("[data-goal]").dataset.goal, n) : null; render(Grow.dayKey()); };
  $("weekPrev").onclick = move(-7);
  $("weekNext").onclick = move(7);
  $("weekBack").onclick = move(0);
  return { render, renderGoals };
};
