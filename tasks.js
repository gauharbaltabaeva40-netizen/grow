// Tasks by importance and urgency, surahs to learn, and the sound of finishing something. app.js supplies `host`.
const startTasks = ({ $, esc, plural, fmtDay, getData, save, render }) => {
  let day = Grow.dayKey(), today = day;
  const short = (key) => fmtDay(key, { day: "numeric", month: "short" });

  // ---------- Tasks ----------
  const row = (t) => {
    const late = !t.done && t.date < day, ahead = t.date > day && !t.done;
    return `<div class="todo ${t.done ? "done" : ""}"><input type="checkbox" id="td-${t.id}" data-todo="${t.id}" aria-label="${esc(t.title)}, done" ${t.done ? "checked" : ""}>
      <button class="item" data-edititem="todos" data-id="${t.id}">${esc(t.title)}${late ? `<small>since ${short(t.date)}</small>` : ahead ? `<small>${fmtDay(t.date, { weekday: "short", day: "numeric", month: "short" })}, ${Grow.LEVELS[t.level - 1][0].toLowerCase()}</small>` : ""}</button></div>`;
  };
  function renderTasks(list, later) {
    const open = list.filter((t) => !t.done).length;
    $("todoText").textContent = !list.length ? (day === today ? "Nothing to do yet. Add the one thing that matters most." : "No tasks on this day.")
      : open ? `${plural(open, "task")} left. Start at the top.` : "All done.";
    $("todoAdd").hidden = day !== today;
    $("matrix").innerHTML = Grow.LEVELS.map(([name, about], i) => {
      const items = list.filter((t) => t.level === i + 1);
      return `<section class="level l${i + 1} ${items.length ? "" : "empty"}"><h3>${name} <small>${about}</small></h3>${items.map(row).join("") || "<p>Nothing here.</p>"}</section>`;
    }).join("");
    $("matrix").hidden = !list.length;
    $("todoLater").hidden = !later.length;
    $("todoLaterCount").textContent = `Coming up (${later.length})`;
    $("todoLaterList").innerHTML = later.map(row).join("");
  }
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
    $("surahText").textContent = `${learned.length} of ${Grow.SURAHS_A_WEEK} learned ${Grow.weekStart(day) === Grow.weekStart(today) ? "this week" : "that week"}, ${known} of 114 in all.`;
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
    if (todo) { const x = data.todos.find((y) => y.id === todo); if (x) x.done = t.checked ? day : null; }
    else if (n || known) { if (t.checked) data.surahs[n ?? known] = n ? day : "known"; else delete data.surahs[n ?? known]; }
    else return;
    save(); render();
  });

  // ---------- Sound ----------
  const SOUND = "growSound";
  let audio = null;
  // Two bright notes and a short metal rattle: a coin landing in a till.
  function coin() {
    try {
      audio ??= new AudioContext();
      audio.resume();
      const now = audio.currentTime + 0.01, out = audio.createGain();
      out.gain.value = 0.22; out.connect(audio.destination);
      const ring = (hz, at, length, level) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = "triangle"; o.frequency.value = hz;
        g.gain.setValueAtTime(0, now + at); g.gain.linearRampToValueAtTime(level, now + at + 0.004); g.gain.exponentialRampToValueAtTime(0.001, now + at + length);
        o.connect(g).connect(out); o.start(now + at); o.stop(now + at + length);
      };
      const rattle = audio.createBufferSource(), buffer = audio.createBuffer(1, audio.sampleRate * 0.09, audio.sampleRate), noise = buffer.getChannelData(0);
      for (let i = 0; i < noise.length; i++) noise[i] = (Math.random() * 2 - 1) * (1 - i / noise.length) ** 3;
      const high = audio.createBiquadFilter(); high.type = "highpass"; high.frequency.value = 5000;
      rattle.buffer = buffer; rattle.connect(high).connect(out); rattle.start(now);
      ring(988, 0.03, 0.12, 0.8); ring(1319, 0.11, 0.7, 1); ring(2637, 0.11, 0.5, 0.35); ring(3951, 0.11, 0.35, 0.18);
    } catch (e) { console.warn("No sound", e); }
  }
  const soundOn = () => localStorage.getItem(SOUND) !== "off";
  $("soundOn").checked = soundOn();
  $("soundOn").onchange = (e) => { localStorage.setItem(SOUND, e.target.checked ? "on" : "off"); if (e.target.checked) coin(); };
  // Listens before the page redraws, while the tick is still a direct answer to the tap.
  document.addEventListener("change", (e) => { if (e.target.type === "checkbox" && e.target.checked && e.target.id !== "soundOn" && soundOn()) coin(); }, true);

  function renderToday(shownDay, now) {
    day = shownDay; today = now;
    const { list, later } = Grow.todoList(getData(), day);
    renderTasks(list, day === today ? later : []);
    renderSurahs();
  }
  return { renderToday, renderAllSurahs };
};
