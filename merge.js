// Sync rules. Data is split into small entries, each stamped with the time it last changed:
//   { "d/2026-12-13/mood": [time, 4], "h/<id>": [time, {...}], "s/<id>": [time, null] }   (null = deleted)
// Merging keeps the newest version of every entry, so edits made on two devices both survive.
const GrowSync = (() => {
  // The database returns object fields in its own order, so compare with the fields sorted.
  const text = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
  const same = (a, b) => text(a) === text(b);

  const PLAN = { v: "videos", r: "routine", n: "notes", i: "ideas", m: "meals", b: "shopping", f: "foodNotes", t: "todos", e: "course", u: "russian", a: "uni", c: "money" };

  const KINDS = ["h", "s", "d", "w", "x", "g", "q", "l", ...Object.keys(PLAN)];

  function flatten(data) {
    const out = {}, ids = new Set(data.habits.map((h) => h.id));
    for (const { id, link, ...h } of data.habits) {
      out[`h/${id}`] = h;
      if (link) out[`l/${id}`] = link; // apart from the habit, because versions before links would drop it
    }
    for (const { id, ...s } of data.sessions) out[`s/${id}`] = s;
    for (const [key, d] of Object.entries(data.days)) {
      if (d.mood !== null) out[`d/${key}/mood`] = d.mood;
      if (d.sleep !== null) out[`d/${key}/sleep`] = d.sleep;
      if (d.people !== null) out[`d/${key}/people`] = d.people;
      if (d.note) out[`d/${key}/note`] = d.note;
      for (const id of Object.keys(d.blocks)) out[`d/${key}/block/${id}`] = true;
      for (const id of Object.keys(d.habits)) if (ids.has(id)) out[`d/${key}/habit/${id}`] = true;
    }
    for (const [week, kg] of Object.entries(data.weights)) out[`w/${week}`] = kg;
    for (const [n, v] of Object.entries(data.surahs)) out[`q/${n}`] = v;
    for (const { id, ...x } of data.dreams) out[`x/${id}`] = x;
    for (const [week, r] of Object.entries(data.reviews)) {
      r.goals.forEach((g, i) => { if (g.text || g.done) out[`g/${week}/goal/${i}`] = g; });
      if (r.good) out[`g/${week}/good`] = r.good;
      if (r.change) out[`g/${week}/change`] = r.change;
    }
    for (const [kind, list] of Object.entries(PLAN)) for (const { id, ...x } of data[list]) out[`${kind}/${id}`] = x;
    return out;
  }

  // Returns plain data; pass it through Grow.clean before use. Ids start with their creation time, so they sort by age.
  function unflatten(entries) {
    const links = {}, raw = { version: 1, habits: [], days: {}, sessions: [], weights: {}, dreams: [], videos: [], routine: [], notes: [], ideas: [], meals: [], shopping: [], foodNotes: [], reviews: {}, todos: [], surahs: {}, course: [], russian: [], uni: [], money: [] };
    for (const key of Object.keys(entries).sort()) {
      const v = entries[key][1];
      if (v === null) continue;
      const [kind, id, field, sub] = key.split("/");
      if (kind === "h") raw.habits.push({ ...v, id });
      else if (kind === "s") raw.sessions.push({ ...v, id });
      else if (kind === "w") raw.weights[id] = v;
      else if (kind === "l") links[id] = v;
      else if (kind === "q") raw.surahs[id] = v;
      else if (kind === "x") raw.dreams.push({ ...v, id });
      else if (kind === "g" && field) {
        const r = (raw.reviews[id] ??= { goals: [] });
        if (field === "goal") r.goals[sub] = v; else r[field] = v;
      } else if (Object.hasOwn(PLAN, kind)) raw[PLAN[kind]].push({ ...v, id });
      else if (kind === "d" && field) {
        const d = (raw.days[id] ??= { tasks: [], habits: {}, blocks: {} });
        if (field === "task") d.tasks[sub] = v; // from before the task list
        else if (field === "habit") d.habits[sub] = v;
        else if (field === "block") d.blocks[sub] = v;
        else d[field] = v;
      }
    }
    for (const h of raw.habits) h.link = links[h.id];
    return raw;
  }

  // Records what changed since the last call. Times only move forward, even if a device clock is behind.
  function stamp(entries, data, now) {
    const out = { ...entries }, flat = flatten(data);
    for (const key of new Set([...Object.keys(entries), ...Object.keys(flat)])) {
      if (!KINDS.includes(key[0])) continue; // written by a newer version of the site: leave it alone
      const old = entries[key], value = flat[key] ?? null;
      if (old ? !same(old[1], value) : value !== null) out[key] = [Math.max(now, (old?.[0] ?? 0) + 1), value];
    }
    return out;
  }

  const validEntry = ([key, e]) => /^[a-z]\/./.test(key) && Array.isArray(e) && Number.isFinite(e[0]);
  function merge(a, b) {
    const out = Object.fromEntries(Object.entries(a).filter(validEntry));
    for (const [key, e] of Object.entries(b).filter(validEntry)) {
      const mine = out[key];
      // Equal times: pick by content, so every device makes the same choice.
      if (!mine || e[0] > mine[0] || (e[0] === mine[0] && text(e[1]) > text(mine[1]))) out[key] = e;
    }
    return out;
  }

  // A device signing in for the first time: avoid doubling habits and sessions both sides already have.
  function firstLink(data, remote, starters) {
    const theirs = unflatten(remote), next = structuredClone(data);
    if (!Object.keys(remote).length) return stamp({}, next, 1);
    const ticked = (id) => Object.values(next.days).some((d) => d.habits[id]);
    const newIds = {};
    next.habits = next.habits.flatMap((h) => {
      const match = theirs.habits.find((t) => t.name.toLowerCase() === h.name.toLowerCase());
      if (match) newIds[h.id] = match.id;
      else if (starters.includes(h.name) && !ticked(h.id)) return []; // an untouched example
      return [{ ...h, id: match?.id ?? h.id }];
    });
    for (const [key, d] of Object.entries(next.days)) {
      d.habits = Object.fromEntries(Object.keys(d.habits).map((id) => [newIds[id] ?? id, true]));
      const note = theirs.days[key]?.note;
      if (d.note && note && note !== d.note) d.note = `${note}\n${d.note}`;
    }
    const content = ({ id, ...s }) => text(s);
    const have = new Set(theirs.sessions.map(content));
    next.sessions = next.sessions.filter((s) => !have.has(content(s)));
    const mine = stamp({}, next, 1); // time 1: what is already online wins a conflict
    for (const key of Object.keys(mine)) {
      if (key.endsWith("/note") && remote[key] && !same(mine[key][1], remote[key][1])) mine[key][0] = remote[key][0] + 1;
    }
    return mine;
  }

  return { flatten, unflatten, stamp, merge, firstLink, same };
})();
if (typeof module !== "undefined") module.exports = GrowSync;
