// Sign-in and the exchange with Supabase. The page works without it; app.js supplies `host`.
const startSync = (host) => {
  const STAMPS = "growSync", el = (id) => document.getElementById(id);
  const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js";
  const LIB_HASH = "sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ";
  let client = null, user = null, running = false, again = false, timer;

  const readStamps = () => { try { return JSON.parse(localStorage.getItem(STAMPS)); } catch { return null; } };
  const writeStamps = (user, entries) => localStorage.setItem(STAMPS, JSON.stringify({ user, entries }));
  const status = (text, bad = false) => { el("syncStatus").textContent = text; el("syncStatus").classList.toggle("bad", bad); };

  function showAccount() {
    el("signIn").hidden = !client || !!user;
    el("signedIn").hidden = !user;
    el("signedAs").textContent = user ? `Signed in as ${user.email}` : "";
  }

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

  async function run() {
    if (!user) return;
    if (running) { again = true; return; }
    running = true;
    try {
      do { again = false; await exchange(); } while (again && user);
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
    if (!GROW_CONFIG.url || !GROW_CONFIG.key) return status("Sync is not set up yet. Your data is only in this browser.");
    try { await loadLibrary(); } catch {
      status("Sync is unavailable right now. Your changes are saved on this device.", true);
      addEventListener("online", connect, { once: true });
      return;
    }
    client = supabase.createClient(GROW_CONFIG.url, GROW_CONFIG.key);
    status("Sign in to see the same data on your phone and computer.");
    client.auth.onAuthStateChange((event, session) => {
      const before = user?.id;
      user = session?.user ?? null;
      showAccount();
      if (user && user.id !== before) { status("Syncing…"); setTimeout(run); } // Supabase forbids its own calls inside this callback
      if (!user && before) status("Signed out. Your data stays on this device.");
    });
    showAccount();
  }

  el("signIn").onsubmit = async (e) => {
    e.preventDefault();
    const button = el("signInBtn");
    button.disabled = true;
    const { error } = await client.auth.signInWithPassword({ email: el("email").value.trim(), password: el("password").value });
    button.disabled = false;
    el("password").value = "";
    if (error) status(error.code === "invalid_credentials" ? "Wrong email or password." : `Could not sign in: ${error.message}`, true);
  };
  el("syncNow").onclick = () => { status("Syncing…"); run(); };
  el("signOut").onclick = () => client.auth.signOut({ scope: "local" });
  addEventListener("online", run);
  document.addEventListener("visibilitychange", run); // sends on leaving, fetches on return
  setInterval(() => { if (!document.hidden) run(); }, 60000);
  showAccount();
  connect();
  return { changed, linked: () => !!user };
};
