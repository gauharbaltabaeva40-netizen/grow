// Tasks by importance and urgency, and surahs to learn.
const startTasks = ({ $, esc, plural, fmtDay, getData, save, render }) => {
  let day = Grow.dayKey(), today = day;
  const short = (key) => fmtDay(key, { day: "numeric", month: "short" });

  // ---------- Tasks ----------
  const row = (t) => {
    const late = !t.done && t.date < day, ahead = t.date > day && !t.done, when = t.done && `done ${short(t.done)}`;
    return `<div class="todo ${t.done ? "done" : ""}" data-drag="${t.id}"><input type="checkbox" id="td-${t.id}" data-todo="${t.id}" aria-label="${esc(t.title)}, done" ${t.done ? "checked" : ""}>
      <button class="item" data-edititem="todos" data-id="${t.id}">${esc(t.title)}${when ? `<small>${when}</small>` : late ? `<small>since ${short(t.date)}</small>` : ahead ? `<small>${fmtDay(t.date, { weekday: "short", day: "numeric", month: "short" })}, ${Grow.LEVELS[t.level - 1][0].toLowerCase()}</small>` : ""}</button></div>`;
  };
  function renderTasks(list, later) {
    const open = list.filter((t) => !t.done).length;
    $("todoText").textContent = !list.length ? (day === today ? "Add the one thing that matters most" : "None on this day")
      : open ? `${plural(open, "task")} left` : "All done";
    $("todoAdd").hidden = day !== today;
    const todo = list.filter((t) => !t.done); // finished tasks leave the boxes and wait folded under Done
    $("matrix").innerHTML = Grow.LEVELS.map(([name, about], i) => {
      const items = todo.filter((t) => t.level === i + 1);
      return `<section class="level l${i + 1} ${items.length ? "" : "empty"}" data-level="${i + 1}"><h3>${name} <small>${about}</small></h3>${items.map(row).join("") || "<p>Nothing here.</p>"}</section>`;
    }).join("");
    $("matrix").hidden = !todo.length;
    const done = getData().todos.filter((t) => t.done).sort((a, b) => b.done.localeCompare(a.done) || a.title.localeCompare(b.title));
    $("todoDone").hidden = !done.length;
    $("todoDoneCount").textContent = `Done (${done.length})`;
    $("todoDoneList").innerHTML = done.slice(0, 60).map(row).join("") + (done.length > 60 ? `<p>And ${done.length - 60} earlier.</p>` : "");
    $("todoLater").hidden = !later.length;
    $("todoLaterCount").textContent = `Coming up (${later.length})`;
    $("todoLaterList").innerHTML = later.map(row).join("");
  }
  // Hold a task and drag it to another box to change its level. A mouse starts at once; a finger holds a moment, so the page still scrolls.
  let drag = null;
  const boxAt = (x, y) => document.elementFromPoint(x, y)?.closest("#matrix [data-level]");
  const stop = () => {
    if (!drag) return;
    clearTimeout(drag.wait);
    drag.row.classList.remove("lifted"); drag.row.style.transform = "";
    $("matrix").classList.remove("dragging");
    document.querySelectorAll("#matrix .over").forEach((b) => b.classList.remove("over"));
    drag = null;
  };
  const lift = () => { drag.on = true; drag.row.classList.add("lifted"); $("matrix").classList.add("dragging"); navigator.vibrate?.(15); };
  $("matrix").addEventListener("pointerdown", (e) => {
    const row = e.target.closest("[data-drag]");
    if (!row || e.target.matches("input") || e.button > 0 || day !== today) return;
    drag = { row, id: row.dataset.drag, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== "mouse" };
    if (drag.touch) drag.wait = setTimeout(lift, 350);
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.hypot(dx, dy) < 8) return;
      if (drag.touch) return stop(); // moved before the hold: the finger is scrolling
      lift();
    }
    drag.row.style.transform = `translate(${dx}px, ${dy}px)`;
    const box = boxAt(e.clientX, e.clientY);
    document.querySelectorAll("#matrix [data-level]").forEach((b) => b.classList.toggle("over", b === box));
  });
  document.addEventListener("touchmove", (e) => { if (drag?.on) e.preventDefault(); }, { passive: false });
  document.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const { on, id } = drag, box = on && boxAt(e.clientX, e.clientY), t = getData().todos.find((x) => x.id === id);
    stop();
    if (!on) return;
    const eat = (c) => { c.stopPropagation(); c.preventDefault(); }; // a drag is not a click
    document.addEventListener("click", eat, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", eat, { capture: true }), 0);
    const level = Number(box?.dataset.level);
    if (t && level && level !== t.level) { t.level = level; save(); render(); }
  });
  document.addEventListener("pointercancel", stop);

  $("todoLevel").innerHTML = Grow.LEVELS.map(([name, about], i) => `<option value="${i + 1}">${name}: ${about.toLowerCase()}</option>`).join("");
  $("todoAdd").onsubmit = (e) => {
    e.preventDefault();
    const title = $("todoTitle").value.trim();
    if (!title) return;
    getData().todos.push({ id: Grow.newId(), title, level: Number($("todoLevel").value), date: today, done: null });
    $("todoTitle").value = "";
    save(); render();
  };

  // ---------- Surahs ----------
  const surah = (n, on, kind) => { const [name, verses] = Grow.SURAHS[n - 1]; return `<div class="todo ${on && kind === "surah" ? "done" : ""}"><input type="checkbox" id="${kind}-${n}" data-${kind}="${n}" aria-label="${esc(name)}, learned" ${on ? "checked" : ""}>
    <a class="item" href="https://quran.com/${n}" target="_blank" rel="noopener">${n}. ${esc(name)}<small>${plural(verses, "verse")}, read and listen</small></a></div>`; };
  function renderSurahs() {
    const { learned, next, last } = Grow.surahWeek(getData(), day, today), known = Object.keys(getData().surahs).length;
    $("surahText").textContent = `${learned.length} of ${Grow.SURAHS_A_WEEK} ${Grow.weekStart(day) === Grow.weekStart(today) ? "this week" : "that week"}, ${known} of 114 in all`;
    $("surahList").innerHTML = learned.map((n) => surah(n, true, "surah")).join("") + next.map((n) => surah(n, false, "surah")).join("");
    $("surahRepeat").textContent = last.length ? `Repeat from last week: ${last.map((n) => Grow.SURAHS[n - 1][0]).join(", ")}.` : "";
  }
  function renderAllSurahs() {
    const have = getData().surahs;
    $("allSurahText").textContent = `You know ${Object.keys(have).length} of 114. Tick the ones you already know, and they are left out of your weekly ${Grow.SURAHS_A_WEEK}.`;
    $("allSurahs").innerHTML = Grow.SURAHS.map((_, i) => 114 - i).map((n) => surah(n, !!have[n], "known")).join("");
  }

  document.addEventListener("change", (e) => {
    const t = e.target, data = getData(), { todo, surah: n, known } = t.dataset;
    if (todo) {
      const x = data.todos.find((y) => y.id === todo);
      if (x) x.done = t.checked ? day : null;
      if (x && t.checked && t.closest("#matrix")) { // let the tick be seen, then the task leaves for Done
        t.closest(".todo").classList.add("leaving"); save(); setTimeout(render, 450); return;
      }
    }
    else if (n || known) { if (t.checked) data.surahs[n ?? known] = n ? day : "known"; else delete data.surahs[n ?? known]; }
    else return;
    save(); render();
  });

  function renderToday(shownDay, now) {
    day = shownDay; today = now;
    const { list, later } = Grow.todoList(getData(), day);
    renderTasks(list, day === today ? later : []);
    renderSurahs();
  }
  return { renderToday, renderAllSurahs };
};
