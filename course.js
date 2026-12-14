// A course to finish: lessons, practice and tests, each set for a week. What is not done in its week stays on Today.
const startCourse = ({ $, esc, plural, fmtDay, getData, setData, save, render, toast }) => {
  let day = Grow.dayKey(), today = day;
  const short = (key) => fmtDay(key, { day: "numeric", month: "short" });
  const long = (key) => fmtDay(key, { day: "numeric", month: "long", year: "numeric" });

  const row = (x, at, week) => `<div class="todo ${x.done ? "done" : ""}"><input type="checkbox" id="${at}-${x.id}" data-step="${x.id}" aria-label="${esc(x.title)}, done" ${x.done ? "checked" : ""}>
    <button class="item" data-edititem="course" data-id="${x.id}">${esc(x.title)}<small>${Grow.STEPS[x.kind]}${!x.done && x.week < week ? `, from the week of ${short(x.week)}` : ""}</small></button>
    ${x.link ? `<a class="more" href="${esc(x.link)}" target="_blank" rel="noopener" aria-label="Open ${esc(x.title)}">Open</a>` : ""}</div>`;

  function renderToday(shown, now) {
    day = shown; today = now;
    const { list, late } = Grow.courseWeek(getData(), day, today), week = Grow.weekStart(day);
    $("courseToday").hidden = !getData().course.length;
    $("courseText").textContent = !list.length ? "Nothing set for this week." : `${list.filter((x) => x.done).length} of ${list.length} done this week.${late > 2 ? ` ${late} are left from earlier weeks.` : ""}`;
    $("courseWeek").innerHTML = list.map((x) => row(x, "ct", week)).join("");
  }

  function renderAll(now) {
    today = now;
    const all = Grow.courseOrder(getData().course), week = Grow.weekStart(today), weeks = new Map();
    for (const x of all) weeks.set(x.week, [...(weeks.get(x.week) ?? []), x]);
    const lessons = all.filter((x) => x.kind === "lesson"), rest = all.filter((x) => x.kind !== "lesson"), done = (list) => `${list.filter((x) => x.done).length} of ${list.length}`;
    const { late } = Grow.courseWeek(getData(), today, today), end = all.filter((x) => !x.done).at(-1);
    $("courseAllText").textContent = !all.length ? "No steps yet. Add one, or load your Grow file on the Plan page."
      : `${done(lessons)} lessons and ${done(rest)} practices and tests done.${end ? ` Last step: ${end.title}, week of ${long(end.week)}.` : " Everything is finished."}`;
    $("courseBar").hidden = !all.length;
    $("courseBar").max = all.length || 1; $("courseBar").value = all.filter((x) => x.done).length;
    $("courseLate").hidden = !late;
    $("courseLateText").textContent = `${plural(late, "step")} left from earlier weeks.`;
    const current = weeks.has(week) ? week : [...weeks.keys()].find((w) => w > week) ?? [...weeks.keys()].at(-1);
    const opened = new Map([...document.querySelectorAll("#courseList details")].map((x) => [x.id, x.open]));
    $("courseList").innerHTML = [...weeks].map(([w, items]) => `<details id="cw-${w}" ${opened.get(`cw-${w}`) ?? w === current ? "open" : ""}><summary><h2>${short(w)} to ${short(Grow.addDays(w, 6))}</h2>
      <small>${done(items)} done</small></summary>${items.map((x) => row(x, "ca", week)).join("")}</details>`).join("");
  }

  document.addEventListener("change", (e) => {
    const x = e.target.dataset.step && getData().course.find((y) => y.id === e.target.dataset.step);
    if (!x) return;
    x.done = e.target.checked ? (document.body.contains($("view-today")) && !$("view-today").hidden ? day : today) : null;
    save(); render();
  });
  $("courseMove").onclick = () => {
    const before = getData();
    setData(Grow.moveCourse(before, today));
    save(); render();
    const end = Grow.courseOrder(getData().course).filter((x) => !x.done).at(-1);
    toast(`Plan moved. It now ends in the week of ${long(end.week)}`, () => setData(before));
  };
  return { renderToday, renderAll };
};
