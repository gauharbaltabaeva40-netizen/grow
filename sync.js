// Sign-in and the exchange with Supabase. The page works without it; app.js supplies `host`.
const startSync = (host) => {
  const STAMPS = "growSync", el = (id) => document.getElementById(id);
  const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js";
  const LIB_HASH = "sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ";
  let client = null, user = null, running = false, again = false, timer;

  const readStamps = () => { try { return JSON.parse(localStorage.getItem(STAMPS)); } catch { return null; } };
  const writeStamps = (user, entries) => localStorage.setItem(STAMPS, JSON.stringify({ user, entries }));
  const status = (text, bad = false) => { el("syncStatus").textContent = text; el("syncStatus").classList.toggle("bad", bad); };

  // The whole site stays behind the password until this device has signed in once.
  function lock(on) {
    document.body.classList.toggle("locked", on);
    el("signedIn").hidden = !user;
  }
  const lockText = (text, bad = false) => { el("lockStatus").textContent = text; el("lockStatus").classList.toggle("bad", bad); };

  // Called on every save: notes what changed, then syncs shortly after.
  function changed(data) {
    const s = readStamps();
    if (!s) return;
    const entries = GrowSync.stamp(s.entries, data, Date.now());
    if (GrowSync.same(entries, s.entries)) return;
    try { writeStamps(s.user, entries); } catch { return; } // storage full: app.js reports it, and the next save catches up
    if (user) { clearTimeout(timer); timer = setTimeout(run, 1500); }
  }

  async function exchange() {
    for (let attempt = 0; attempt < 5; attempt++) {
      const id = user.id;
      const { data: row, error } = await client.from("grow_data").select("rev, entries").maybeSingle();
      if (error) throw error;
      if (user?.id !== id) return;
      const remote = row?.entries ?? {}, s = readStamps();
      const mine = s?.user === id ? s.entries : GrowSync.firstLink(host.getData(), remote, host.starters);
      const merged = GrowSync.merge(mine, remote);
      // No await between reading the stamps and here, so edits cannot slip in between.
      writeStamps(id, merged);
      host.setData(GrowSync.unflatten(merged));
      const keys = Object.keys(merged);
      if (row && keys.length === Object.keys(remote).length && keys.every((k) => GrowSync.same(merged[k], remote[k]))) return;
      const table = client.from("grow_data");
      const { data: written, error: failed } = row
        ? await table.update({ entries: merged, rev: row.rev + 1 }).eq("user_id", id).eq("rev", row.rev).select("rev")
        : await table.insert({ entries: merged }).select("rev");
      if (failed && failed.code !== "23505") throw failed; // 23505: another device created the row first
      if (written?.length) return;
      // Another device wrote in between: read its version and merge again.
    }
    throw new Error("Too many conflicts");
  }

  // Photos never change after they are added, so each one is sent or fetched once.
  let photosDone = "";
  async function exchangePhotos() {
    const entries = Object.entries(readStamps().entries).filter(([k]) => k.startsWith("x/"));
    const live = entries.filter(([, e]) => e[1] !== null).map(([k]) => k.slice(2));
    const gone = new Set(entries.filter(([, e]) => e[1] === null).map(([k]) => k.slice(2)));
    const state = JSON.stringify([user.id, live, [...gone]]);
    if (state === photosDone) return;
    const table = () => client.from("grow_photos");
    const check = ({ data, error }) => { if (error && error.code !== "23505") throw error; return data; };
    const online = new Set(check(await table().select("id")).map((r) => r.id)), here = new Set(await GrowPhotos.ids());
    let complete = true;
    for (const id of live) {
      if (!online.has(id) && here.has(id)) check(await table().insert({ id, photo: await GrowPhotos.get(id) }));
      else if (online.has(id) && !here.has(id)) {
        const [row] = check(await table().select("photo").eq("id", id));
        if (row) { await GrowPhotos.put(id, row.photo); host.photoArrived(); }
      } else if (!online.has(id)) complete = false; // its own device has not sent it yet
    }
    const remove = [...online].filter((id) => gone.has(id));
    if (remove.length) check(await table().delete().in("id", remove));
    if (complete) photosDone = state;
  }

  async function run() {
    if (!user) return;
    if (running) { again = true; return; }
    running = true;
    try {
      do { again = false; await exchange(); if (user) await exchangePhotos(); } while (again && user);
      if (user) status(`Synced at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`);
    } catch (e) {
      console.warn("Sync failed", e);
      status(navigator.onLine ? "Could not sync. Your changes are safe on this device and will be sent later." : "Offline. Changes will be sent when you are back online.", true);
    } finally { running = false; }
  }

  const loadLibrary = () => new Promise((resolve, reject) => {
    const s = Object.assign(document.createElement("script"), { src: LIB, integrity: LIB_HASH, crossOrigin: "anonymous", onload: resolve, onerror: reject });
    document.head.append(s);
  });

  async function connect() {
    const known = !!readStamps();
    if (!GROW_CONFIG.url || !GROW_CONFIG.key) { lock(false); return status("Your data is only in this browser, on this device. Nobody else can see it, but clearing browser data deletes it, so download a backup now and then."); }
    lock(!known);
    try { await loadLibrary(); } catch {
      status("Sync is unavailable right now. Your changes are saved on this device.", true);
      lockText("No connection. Check the internet and reload the page.", true);
      addEventListener("online", connect, { once: true });
      return;
    }
    client = supabase.createClient(GROW_CONFIG.url, GROW_CONFIG.key);
    el("signInBtn").disabled = false;
    client.auth.onAuthStateChange((event, session) => {
      const before = user?.id;
      user = session?.user ?? null;
      lock(!user);
      if (user && user.id !== before) { status("Syncing…"); setTimeout(run); } // Supabase forbids its own calls inside this callback
    });
  }

  el("signIn").onsubmit = async (e) => {
    e.preventDefault();
    const button = el("signInBtn");
    button.disabled = true;
    lockText("Checking…");
    const { error } = await client.auth.signInWithPassword({ email: GROW_CONFIG.login, password: el("password").value });
    button.disabled = false;
    el("password").value = "";
    lockText(!error ? "" : error.code === "invalid_credentials" ? "Wrong password." : `Could not open: ${error.message}`, !!error);
  };
  el("syncNow").onclick = () => { status("Syncing…"); run(); };
  el("signOut").onclick = async () => {
    const sent = await exchange().then(exchangePhotos).then(() => true, () => false);
    if (!confirm(sent ? "Lock the site and remove your data from this device? It stays online and returns when you sign in."
      : "Some changes could not be sent and will be lost. Lock the site and remove your data from this device anyway?")) return;
    await client.auth.signOut({ scope: "local" });
    await host.forget();
    localStorage.removeItem(STAMPS);
    location.reload();
  };
  addEventListener("online", run);
  document.addEventListener("visibilitychange", run); // sends on leaving, fetches on return
  setInterval(() => { if (!document.hidden) run(); }, 60000);
  connect();
  return { changed, linked: () => !!user };
};
