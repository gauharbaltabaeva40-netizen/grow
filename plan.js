// The Plan and Food pages, their part of the Today page, and the form that edits them. Rules are in logic.js.
const startPlan = ({ $, esc, plural, fmtDay, getData, setData, dayData, save, render, toast }) => {
  const options = (list) => Object.entries(list).map(([v, t]) => [v, t]);
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  // [name, label, input type or options, width]. "film.date" is stored as film: { date }.
  const FORMS = {
    videos: { name: "video", fields: [
      ["title", "Title", "text"], ["status", "Status", options(Grow.STATUS), "half"], ["topic", "Topic", "text", "half"],
      ["hook", "Hook, the first 3 seconds", "area"], ["body", "What it covers", "area"], ["cta", "Call to action", "area"],
      ["date", "Publish on", "date", "half"], ["time", "At", "time", "half"],
      ["film.date", "Film on", "date", "third"], ["film.start", "From", "time", "third"], ["film.end", "To", "time", "third"],
      ["edit.date", "Edit on", "date", "third"], ["edit.start", "From", "time", "third"], ["edit.end", "To", "time", "third"],
      ["views", "Views", "number", "third"], ["followers", "Followers", "number", "third"], ["leads", "Leads", "number", "third"],
      ["format", "Format", "text"],
    ] },
    routine: { name: "block", fields: [
      ["weekday", "Day", options(DAYS), "half"], ["kind", "Kind", options(Grow.KINDS), "half"],
      ["start", "From", "time", "half"], ["end", "To (optional)", "time", "half"], ["text", "What to do", "area"],
    ] },
    notes: { name: "note", fields: [["title", "Title", "text"], ["text", "Note", "area"]] },
    ideas: { name: "idea", fields: [["title", "Idea", "area"], ["topic", "Group", "text"]] },
    meals: { name: "day", fields: [["menu", "Menu", [["0", "A"], ["1", "B"]], "half"], ["weekday", "Day", options(DAYS), "half"],
      ...options(Grow.MEALS).map(([k, t]) => [k, t, "area"])] },
    shopping: { name: "item", fields: [["title", "Item", "text"], ["amount", "Amount", "text", "half"], ["price", "Price, ₸", "number", "half"]] },
    todos: { name: "task", fields: [["title", "Task", "text"], ["level", "How pressing", Grow.LEVELS.map(([name, about], i) => [String(i + 1), `${name}: ${about.toLowerCase()}`])], ["date", "Do it on", "date", "half"]] },
    course: { name: "step", fields: [["title", "Step", "area"], ["kind", "Kind", options(Grow.STEPS), "half"], ["week", "Any day of its week", "date", "half"], ["link", "Link (optional)", "url"]] },
    foodNotes: { name: "note", fields: [["title", "Title", "text"], ["text", "Note", "area"]] },
  };
  FORMS.russian = FORMS.uni = FORMS.course;
  FORMS.money = { name: "entry", fields: [["type", "Kind", options(Grow.MONEY), "half"], ["amount", "Amount, ₸", "number", "half"], ["note", "What, or who for a debt", "text"],
    ["category", "Category (for spending and income)", Grow.SPEND.map((c) => [c, c])], ["date", "Date", "date", "third"], ["due", "Debt to settle by", "date", "third"], ["paid", "Debt settled on", "date", "third"]] };
  const REQUIRED = ["title", "week", "date", "time", "start"];
  let tab = "videos", foodTab = "meals", today = Grow.dayKey(), open = null; // open: { list, id, idea } of the item in the form

  const EMPTY = `<p>Nothing is loaded on this device yet. Choose your Grow file, or add things by hand.</p>
    <label class="filebtn loadbtn">Load my file<input type="file" accept=".json,application/json" data-import></label>`;
  const span = (b) => (b.start ? `${b.start}${b.end ? `–${b.end}` : ""}` : "All day");
  const total = (list, field) => list.reduce((t, v) => t + (v[field] ?? 0), 0);

  // ---------- Today ----------
  let page = null, shown = null; // the day open on the Today page, and the day whose plan is listed: the same one or the next
  function renderDay(day, now) {
    if (page !== day) shown = day;
    page = day; today = now;
    const ahead = shown !== day, blocks = Grow.agenda(getData(), shown);
    $("dayPlan").hidden = !["videos", "routine", "meals"].some((list) => getData()[list].length);
    $("dayPlanTitle").textContent = ahead ? `Plan for ${fmtDay(shown, { weekday: "long" })}` : "Day plan";
    $("dayPlanNext").textContent = ahead ? "Back" : "See next day";
    $("dayPlanText").textContent = !blocks.length ? "Nothing planned" : `${blocks.filter((b) => b.done).length} of ${blocks.length} done`;
    $("agenda").innerHTML = blocks.map((b) => `<li class="block ${b.done ? "done" : ""}" data-start="${b.start ?? ""}" data-end="${b.end ?? ""}">
      <input type="checkbox" id="b-${b.id}" data-block="${b.id}" aria-label="${Grow.KINDS[b.kind]}, ${span(b)}, done" ${b.done ? "checked" : ""}>
      <time>${span(b)}</time>
      <div><strong>${Grow.KINDS[b.kind]}</strong>${b.videos.length
        ? b.videos.map((v) => `<button class="item" data-edititem="videos" data-id="${v.id}">${esc(v.title)}${b.videos.length === 1 && v.hook ? `<small>${esc(v.hook)}</small>` : ""}</button>`).join("")
        : `<p>${esc(b.text)}</p>`}</div></li>`).join("");
    const meals = Grow.mealsFor(getData(), shown);
    $("dayMeals").hidden = !meals;
    $("mealList").innerHTML = !meals ? "" : options(Grow.MEALS).filter(([k]) => meals[k]).map(([k, t]) => {
      const done = getData().days[shown]?.blocks[`meal-${k}`] === true;
      return `<label class="meal ${done ? "done" : ""}"><input type="checkbox" id="b-meal-${k}" data-block="meal-${k}" ${done ? "checked" : ""}><span><strong>${t}</strong>${esc(meals[k])}</span></label>`;
    }).join("");
    markNow();
  }
  $("dayPlanNext").onclick = () => { shown = shown === page ? Grow.addDays(page, 1) : page; render(); };
  function markNow() {
    const t = new Date().toTimeString().slice(0, 5);
    document.querySelectorAll("#agenda .block").forEach((li) => {
      const { start, end } = li.dataset;
      li.classList.toggle("now", shown === Grow.dayKey() && start !== "" && end !== "" && start <= t && t < end);
    });
  }
  function tick(id, on) {
    const data = getData(), day = shown, b = Grow.agenda(data, day).find((x) => x.id === id);
    const step = Grow.STEP[b?.kind];
    if (b?.videos.length) for (const v of b.videos) v.status = on ? Math.max(v.status, step) : Math.min(v.status, step - 1);
    else if (on) dayData(day).blocks[id] = true;
    else delete dayData(day).blocks[id];
    save(); render();
  }

  // ---------- Plan page ----------
  function videosHtml(list) {
    const weeks = new Map();
    for (const v of list) weeks.set(Grow.weekStart(v.date), [...(weeks.get(Grow.weekStart(v.date)) ?? []), v]);
    const current = [...weeks.keys()].find((w) => Grow.addDays(w, 6) >= today) ?? [...weeks.keys()].at(-1);
    const d = (k) => fmtDay(k, { day: "numeric", month: "short" });
    return [...weeks].map(([week, items]) => {
      let last = "";
      return `<details id="week-${week}" ${week === current ? "open" : ""}><summary><h2>${d(week)} to ${d(Grow.addDays(week, 6))}</h2>
        <small>${items.filter((v) => v.status === 3).length} of ${items.length} published</small></summary>${items.map((v) => {
        const label = v.date === last ? "" : fmtDay(v.date, { weekday: "short", day: "numeric", month: "short" });
        last = v.date;
        return `<button class="video ${label ? "first" : ""}" data-edititem="videos" data-id="${v.id}"><span>${label}</span><time>${v.time}</time>
          <span><strong>${esc(v.title)}</strong><small>${esc([v.topic, v.format].filter(Boolean).join(", "))}</small></span><em class="s${v.status}">${Grow.STATUS[v.status]}</em></button>`;
      }).join("")}</details>`;
    }).join("");
  }
  function ideasHtml(list) {
    const groups = new Map();
    for (const x of list) groups.set(x.topic, [...(groups.get(x.topic) ?? []), x]);
    return [...groups].map(([topic, items], i) => `<details id="ideas-${i}" ${i ? "" : "open"}><summary><h2>${esc(topic || "Other")}</h2>
      <small>${items.filter((x) => x.used).length} of ${items.length} planned</small></summary>${items.map((x) => `<div class="idea">
      <button class="item" data-edititem="ideas" data-id="${x.id}">${esc(x.title)}</button>${x.used ? "<em>Planned</em>" : `<button class="ghost" data-planidea="${x.id}" aria-label="Plan ${esc(x.title)}">Plan it</button>`}</div>`).join("")}</details>`).join("");
  }
  const weekHtml = (list) => `<div class="routine">${DAYS.map((name, i) => {
    const blocks = list.filter((b) => b.weekday === i);
    return blocks.length ? `<div><h2>${name}</h2>${blocks.map((b) => `<button class="slot" data-edititem="routine" data-id="${b.id}"><time>${span(b)}</time>
      <span><strong>${Grow.KINDS[b.kind]}</strong>${esc(b.text)}</span></button>`).join("")}</div>` : "";
  }).join("")}</div>`;
  const notesHtml = (list, name = "notes") => list.map((n) => `<button class="slot note" data-edititem="${name}" data-id="${n.id}"><strong>${esc(n.title)}</strong><span>${esc(n.text)}</span></button>`).join("");

  function renderPlan(now) {
    today = now;
    const data = getData(), videos = [...data.videos].sort(Grow.byTime), out = videos.filter((v) => v.status === 3);
    const next = videos.find((v) => v.status < 3 && v.date >= today), late = videos.filter((v) => v.status < 3 && v.date < today).length;
    $("planText").textContent = next ? `Next video: ${fmtDay(next.date, { weekday: "long", day: "numeric", month: "long" })} at ${next.time}.${late ? ` ${plural(late, "earlier video")} not published.` : ""}`
      : videos.length ? `No videos ahead.${late ? ` ${plural(late, "earlier video")} not published.` : ""}` : "Know what to do before the day starts.";
    $("planStats").hidden = !videos.length;
    $("planStats").innerHTML = [["published", `${out.length}/${videos.length}`], ["views", total(videos, "views")], ["new followers", total(videos, "followers")], ["leads", total(videos, "leads")]]
      .map(([t, v]) => `<div><dt>${t}</dt><dd>${v.toLocaleString("en-GB")}</dd></div>`).join("");
    document.querySelector(`[name=planTab][value=${tab}]`).checked = true;
    $("planAdd").textContent = `Add ${FORMS[tab].name}`;
    const list = tab === "videos" ? videos : tab === "routine" ? [...data.routine].sort((a, b) => a.start.localeCompare(b.start)) : data[tab];
    const opened = new Map([...document.querySelectorAll("#planList details")].map((x) => [x.id, x.open]));
    $("planList").innerHTML = list.length ? { videos: videosHtml, ideas: ideasHtml, routine: weekHtml, notes: (x) => notesHtml(x) }[tab](list)
      : EMPTY;
    document.querySelectorAll("#planList details").forEach((x) => { x.open = opened.get(x.id) ?? x.open; });
  }
  $("planTabs").onchange = (e) => { tab = e.target.value; render(); };
  $("planAdd").onclick = () => openForm(tab, null);

  // ---------- Food page ----------
  const money = (n) => `${n.toLocaleString("en-GB")} ₸`;
  function menuHtml(list) {
    const now = Grow.menuOf(today), first = now ?? 0;
    return [first, 1 - first].map((menu) => `<section class="menu"><h2>Menu ${"AB"[menu]} <small>${now === null ? (menu ? "the week after" : "from 14 December") : menu === now ? "this week" : "next week"}</small></h2>
      ${list.filter((m) => m.menu === menu).sort((a, b) => a.weekday - b.weekday).map((m) => `<button class="menuday" data-edititem="meals" data-id="${m.id}"><strong>${DAYS[m.weekday]}</strong>
        ${options(Grow.MEALS).map(([k, t]) => `<span><small>${t}</small>${esc(m[k])}</span>`).join("")}</button>`).join("")}</section>`).join("");
  }
  const shoppingHtml = (list) => `<p>${money(total(list, "price"))} a week, ${list.filter((x) => x.bought).length} of ${list.length} bought.
      <button class="plain" id="clearBought">Untick all</button></p>${list.map((x) => `<div class="idea buy ${x.bought ? "done" : ""}">
      <input type="checkbox" id="buy-${x.id}" data-buy="${x.id}" aria-label="${esc(x.title)} bought" ${x.bought ? "checked" : ""}>
      <button class="item" data-edititem="shopping" data-id="${x.id}">${esc(x.title)}<small>${esc(x.amount)}</small></button><span>${x.price === null ? "" : money(x.price)}</span></div>`).join("")}`;
  function renderFood(now) {
    today = now;
    const list = getData()[foodTab], menu = Grow.menuOf(today);
    $("foodText").textContent = !getData().meals.length ? "Plan what to eat, so there is always something ready." : menu === null ? "Menu A starts on Monday 14 December." : `This week is menu ${"AB"[menu]}.`;
    document.querySelector(`[name=foodTab][value=${foodTab}]`).checked = true;
    $("foodAdd").textContent = `Add ${FORMS[foodTab].name}`;
    $("foodList").innerHTML = list.length ? { meals: menuHtml, shopping: shoppingHtml, foodNotes: (x) => notesHtml(x, "foodNotes") }[foodTab](list)
      : EMPTY;
  }
  $("foodTabs").onchange = (e) => { foodTab = e.target.value; render(); };
  $("foodAdd").onclick = () => openForm(foodTab, null);
  $("foodList").addEventListener("change", (e) => {
    const item = getData().shopping.find((x) => x.id === e.target.dataset.buy);
    if (item) { item.bought = e.target.checked; save(); render(); }
  });

  // ---------- Form ----------
  const form = $("planForm");
  function openForm(list, id, idea, preset) {
    const { name, fields } = FORMS[list], item = getData()[list].find((x) => x.id === id) ?? { week: today, date: today, time: "13:00", status: 0, weekday: 0, kind: "study", start: "09:00", menu: 0, title: idea?.title, topic: idea?.topic, ...preset };
    open = { list, id, idea: idea?.id };
    $("planFormTitle").textContent = `${id ? "Edit" : "New"} ${name}`;
    $("planDelete").hidden = !id;
    $("planFields").innerHTML = fields.map(([key, label, type, width = ""]) => {
      const value = key.split(".").reduce((o, k) => o?.[k], item) ?? "", must = REQUIRED.includes(key) ? "required" : "", at = `id="p-${key}" name="${key}" ${must}`;
      return `<div class="${width}"><label for="p-${key}">${label}</label>${Array.isArray(type)
        ? `<select ${at}>${type.map(([v, t]) => `<option value="${v}" ${String(value) === v ? "selected" : ""}>${t}</option>`).join("")}</select>`
        : type === "area" ? `<textarea ${at} rows="2" maxlength="1000">${esc(value)}</textarea>`
        : `<input ${at} type="${type}" ${type === "number" ? 'min="0" max="1000000000" step="1" inputmode="numeric"' : 'maxlength="200" autocomplete="off"'} value="${esc(value)}">`}</div>`;
    }).join("");
    $("planDialog").showModal();
    $("planDialog").scrollTop = 0;
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = getData(), { list, id } = open, at = data[list].findIndex((x) => x.id === id);
    const item = { ...(data[list][at] ?? { id: Grow.newId(), from: today }) };
    for (const [key, , type] of FORMS[list].fields) {
      const text = form.elements[key].value.trim(), [a, b] = key.split(".");
      const value = type === "number" || ["status", "weekday", "menu", "level", "amount"].includes(key) ? (text === "" ? null : Number(text)) : text;
      if (b) item[a] = { ...item[a], [b]: value }; else item[a] = value;
    }
    const [clean] = Grow.clean({ [list]: [item] })[list];
    if (!clean) return toast("Check the amount: a whole number above 0");
    if (at >= 0) data[list][at] = clean; else data[list].push(clean);
    const idea = data.ideas.find((x) => x.id === open.idea);
    if (idea) { idea.used = true; toast(`Planned for ${fmtDay(clean.date, { weekday: "long", day: "numeric", month: "long" })}`); }
    $("planDialog").close();
    save(); render();
  };
  $("planCancel").onclick = () => $("planDialog").close();
  $("planDelete").onclick = () => {
    const { list, id } = open, data = getData(), at = data[list].findIndex((x) => x.id === id);
    $("planDialog").close();
    if (at < 0) return;
    const [item] = data[list].splice(at, 1);
    save(); render();
    toast(`Deleted ${FORMS[list].name}`, () => getData()[list].splice(at, 0, item));
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-edititem]");
    if (b) openForm(b.dataset.edititem, b.dataset.id);
    const idea = e.target.closest("[data-planidea]");
    if (idea) openForm("videos", null, getData().ideas.find((x) => x.id === idea.dataset.planidea));
    if (e.target.dataset.addstep) openForm(e.target.dataset.addstep, null);
    if (e.target.id === "clearBought") { for (const x of getData().shopping) x.bought = false; save(); render(); }
  });

  function load(pack) {
    const before = getData(), next = Grow.addPlan(before, pack);
    setData(next);
    if (!save()) return setData(before);
    tab = "videos"; foodTab = "meals";
    toast(`Loaded: ${[[pack.videos ?? [], "video"], [pack.ideas ?? [], "idea"], [pack.meals ?? [], "menu day"], [[...(pack.uni ?? []), ...(pack.course ?? []), ...(pack.russian ?? [])], "course step"], [Object.keys(pack.days ?? {}), "past day"]].filter(([x]) => x.length).map(([x, word]) => plural(x.length, word)).join(", ")}`, () => setData(before));
  }
  return { renderDay, renderPlan, renderFood, markNow, tick, load, openForm };
};
