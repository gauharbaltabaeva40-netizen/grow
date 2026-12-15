// Courses to finish: lessons, practice and tests, each set for a week. What is not done in its week stays on Today.
// Every course is a list in the data with its own part of Today and its own page, both drawn here.
const startCourses = ({ $, esc, plural, fmtDay, getData, setData, save, render, toast }) => {
  const COURSES = [["uni", "uni", "University"], ["course", "english", "English"], ["russian", "russian", "Russian"]]; // [list, page, name]
  let day = Grow.dayKey(), today = day;
  const short = (key) => fmtDay(key, { day: "numeric", month: "short" });
  const long = (key) => fmtDay(key, { day: "numeric", month: "long", year: "numeric" });
  const lastOpen = (list) => Grow.courseOrder(getData()[list]).filter((x) => !x.done).at(-1);

  $("coursesToday").innerHTML = COURSES.map(([, page, name]) => `<details class="panel ${page}" id="${page}Today"><summary><h2>${name}</h2><small></small></summary><div class="steps"></div>
    <a class="more" href="#${page}" aria-label="Whole ${name} plan">Whole plan</a></details>`).join("");
  for (const [list, page, name] of COURSES) $(`view-${page}`).innerHTML = `<div class="page">
    <a class="more" href="#today">Back to Today</a>
    <div class="dreamhead"><div><h1>${name} plan</h1><p class="sum"></p></div><button class="ghost" data-addstep="${list}">Add step</button></div>
    <progress aria-label="Steps done"></progress>
    <div class="late"><p></p><button class="ghost" data-movecourse="${list}">Move the plan to start from this week</button></div>
    <div class="weeks"></div></div>`;

  const row = (x, list, at, week) => `<div class="todo ${x.done ? "done" : ""}"><input type="checkbox" id="${at}-${x.id}" data-step="${x.id}" data-list="${list}" aria-label="${esc(x.title)}, done" ${x.done ? "checked" : ""}>
    <button class="item" data-edititem="${list}" data-id="${x.id}">${esc(x.title)}<small>${Grow.STEPS[x.kind]}${!x.done && x.week < week ? `, from the week of ${short(x.week)}` : ""}</small></button>
    ${x.link ? `<a class="more" href="${esc(x.link)}" target="_blank" rel="noopener" aria-label="Open ${esc(x.title)}">Open</a>` : ""}</div>`;

  function renderToday(shown, now) {
    day = shown; today = now;
    for (const [list, page] of COURSES) {
      const box = $(`${page}Today`), { list: steps, late } = Grow.courseWeek(getData()[list], day, today);
      box.hidden = !getData()[list].length;
      box.querySelector("summary small").textContent = !steps.length ? "Nothing this week" : `${steps.filter((x) => x.done).length} of ${steps.length} this week${late > 2 ? `, ${late} from earlier` : ""}`;
      box.querySelector(".steps").innerHTML = steps.map((x) => row(x, list, "ct", Grow.weekStart(day))).join("");
    }
  }

  function renderPage(page, now) {
    today = now;
    const [list] = COURSES.find((c) => c[1] === page), find = (s) => $(`view-${page}`).querySelector(s);
    const all = Grow.courseOrder(getData()[list]), week = Grow.weekStart(today), weeks = new Map();
    for (const x of all) weeks.set(x.week, [...(weeks.get(x.week) ?? []), x]);
    const lessons = all.filter((x) => x.kind === "lesson"), rest = all.filter((x) => x.kind !== "lesson"), done = (steps) => `${steps.filter((x) => x.done).length} of ${steps.length}`;
    const { late } = Grow.courseWeek(all, today, today), end = lastOpen(list);
    find(".sum").textContent = !all.length ? "No steps yet. Add one, or load your Grow file on the Plan page."
      : `${done(lessons)} lessons and ${done(rest)} practices and tests done.${end ? ` Last step: ${end.title}, week of ${long(end.week)}.` : " Everything is finished."}`;
    find("progress").hidden = !all.length;
    find("progress").max = all.length || 1; find("progress").value = all.filter((x) => x.done).length;
    find(".late").hidden = !late;
    find(".late p").textContent = `${plural(late, "step")} left from earlier weeks.`;
    const current = weeks.has(week) ? week : [...weeks.keys()].find((w) => w > week) ?? [...weeks.keys()].at(-1);
    const opened = new Map([...find(".weeks").children].map((x) => [x.id, x.open]));
    find(".weeks").innerHTML = [...weeks].map(([w, items]) => `<details id="${page}-${w}" ${opened.get(`${page}-${w}`) ?? w === current ? "open" : ""}><summary><h2>${short(w)} to ${short(Grow.addDays(w, 6))}</h2>
      <small>${done(items)} done</small></summary>${items.map((x) => row(x, list, "ca", week)).join("")}</details>`).join("");
  }

  document.addEventListener("change", (e) => {
    const { step, list } = e.target.dataset, x = step && getData()[list].find((y) => y.id === step);
    if (!x) return;
    x.done = e.target.checked ? ($("view-today").hidden ? today : day) : null;
    save(); render();
  });
  document.addEventListener("click", (e) => {
    const list = e.target.dataset.movecourse;
    if (!list) return;
    const before = getData();
    setData({ ...before, [list]: Grow.moveCourse(before[list], today) });
    save(); render();
    toast(`Plan moved. It now ends in the week of ${long(lastOpen(list).week)}`, () => setData(before));
  });
  return { renderToday, renderPage };
};
