// Keeps devices in step. There is no account: one random code, made on the first device and passed on as a link or
// QR code, both finds the data and encrypts it. The database only ever sees unreadable text. app.js supplies `host`.
const startSync = (host) => {
  const STAMPS = "growSync", CODE = "growSyncCode", el = (id) => document.getElementById(id);
  const ready = !!(GROW_CONFIG.url && GROW_CONFIG.key && globalThis.crypto?.subtle && globalThis.CompressionStream);
  let space = null, key = null, seen = { rev: 0, entries: {} }, running = false, again = false, timer;

  const readStamps = () => { try { return JSON.parse(localStorage.getItem(STAMPS)); } catch { return null; } };
  const writeStamps = (user, entries) => localStorage.setItem(STAMPS, JSON.stringify({ user, entries }));
  const status = (text, bad = false) => { el("syncStatus").textContent = text; el("syncStatus").classList.toggle("bad", bad); };
  const link = () => `${location.origin}${location.pathname}#join=${localStorage.getItem(CODE)}`;

  function show() {
    el("syncOn").hidden = !space;
    el("syncOff").hidden = !!space || !ready;
    if (!space) { el("addDevice").hidden = true; el("qr").innerHTML = ""; }
  }

  // ---------- Encryption ----------
  const toText = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
  const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const pipe = (bytes, through) => new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer();
  async function seal(name, value) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), plain = new TextEncoder().encode(JSON.stringify(value));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(name) }, key, await pipe(plain, new CompressionStream("gzip"))));
    const all = new Uint8Array(12 + body.length);
    all.set(iv); all.set(body, 12);
    return toText(all);
  }
  async function unseal(name, text) {
    const all = toBytes(text);
    const body = await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, 12), additionalData: new TextEncoder().encode(name) }, key, all.subarray(12));
    return JSON.parse(new TextDecoder().decode(await pipe(body, new DecompressionStream("gzip"))));
  }
  async function open(code) {
    const base = await crypto.subtle.importKey("raw", toBytes(code.replaceAll("-", "+").replaceAll("_", "/")), "HKDF", false, ["deriveBits", "deriveKey"]);
    const part = (info) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode(info) });
    const id = new Uint8Array(await crypto.subtle.deriveBits(part("grow space"), base, 256));
    key = await crypto.subtle.deriveKey(part("grow key"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    space = [...id].map((b) => b.toString(16).padStart(2, "0")).join("");
    seen = { rev: 0, entries: {} };
  }

  async function call(name, args) {
    const res = await fetch(`${GROW_CONFIG.url}/rest/v1/rpc/grow_${name}`, {
      method: "POST", headers: { apikey: GROW_CONFIG.key, "Content-Type": "application/json" }, body: JSON.stringify({ p_space: space, ...args }),
    });
    const text = await res.text();
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${text.slice(0, 200)}`), { refused: text.includes('"42501"') });
    return text ? JSON.parse(text) : null;
  }

  // ---------- Exchange ----------
  // Called on every save: notes what changed, then syncs shortly after.
  function changed(data) {
    const s = readStamps();
    if (!s) return;
    const entries = GrowSync.stamp(s.entries, data, Date.now());
    if (GrowSync.same(entries, s.entries)) return;
    try { writeStamps(s.user, entries); } catch { return; } // storage full: app.js reports it, and the next save catches up
    if (space) { clearTimeout(timer); timer = setTimeout(run, 1500); }
  }

  // The first time on this device: what is here joins what is online.
  function firstTime(remote) {
    const here = structuredClone(host.getData()), online = GrowSync.unflatten(remote).dreams.map((d) => d.id);
    const own = here.dreams.filter((d) => !online.includes(d.id));
    if (online.length && own.length && !confirm(`This device has ${own.length} dream ${own.length === 1 ? "photo" : "photos"} of its own. Add them to the synced dream map?\n\nOK: keep both. Cancel: use only the synced dream map.`)) {
      here.dreams = here.dreams.filter((d) => online.includes(d.id));
    }
    return GrowSync.firstLink(here, remote, host.starters);
  }

  async function exchange() {
    for (let attempt = 0; attempt < 5; attempt++) {
      const id = space, row = await call("get", { p_name: "data", p_rev: seen.rev });
      const remote = !row ? {} : row.body === null ? seen.entries : await unseal("data", row.body);
      if (space !== id) return;
      seen = { rev: row?.rev ?? 0, entries: remote };
      const s = readStamps();
      const merged = GrowSync.merge(s?.user === id ? s.entries : firstTime(remote), remote);
      // No await between reading the stamps and here, so edits cannot slip in between.
      writeStamps(id, merged);
      host.setData(GrowSync.unflatten(merged));
      const keys = Object.keys(merged);
      if (row && keys.length === Object.keys(remote).length && keys.every((k) => GrowSync.same(merged[k], remote[k]))) return;
      if (await call("put", { p_name: "data", p_rev: seen.rev, p_body: await seal("data", merged) })) {
        if (space === id) seen = { rev: seen.rev + 1, entries: merged };
        return;
      }
      // Another device wrote in between: read its version and merge again.
    }
    throw new Error("Too many conflicts");
  }

  // Photos never change after they are added, so each one is sent or fetched once.
  let photosDone = "";
  async function exchangePhotos() {
    const id = space, entries = Object.entries(readStamps().entries).filter(([k]) => k.startsWith("x/"));
    const live = entries.filter(([, e]) => e[1] !== null).map(([k]) => k), gone = new Set(entries.filter(([, e]) => e[1] === null).map(([k]) => k));
    const state = JSON.stringify([id, live, [...gone]]);
    if (state === photosDone) return;
    const online = new Set(await call("names")), here = new Set(await GrowPhotos.ids());
    let complete = true;
    for (const name of live) {
      if (space !== id) return;
      const photo = name.slice(2);
      if (!online.has(name) && here.has(photo)) await call("put", { p_name: name, p_rev: 0, p_body: await seal(name, await GrowPhotos.get(photo)) });
      else if (online.has(name) && !here.has(photo)) {
        const row = await call("get", { p_name: name, p_rev: 0 });
        if (row) { await GrowPhotos.put(photo, await unseal(name, row.body)); host.photoArrived(); }
      } else if (!online.has(name)) complete = false; // its own device has not sent it yet
    }
    const remove = [...online].filter((name) => gone.has(name));
    if (remove.length) await call("remove", { p_names: remove });
    if (complete) photosDone = state;
  }

  async function run() {
    if (!space) return;
    if (running) { again = true; return; }
    running = true;
    try {
      do { again = false; await exchange(); if (space) await exchangePhotos(); } while (again && space);
      if (space) status(`Your devices are connected. Synced at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.`);
    } catch (e) {
      console.warn("Sync failed", e);
      status(!navigator.onLine ? "Offline. Changes will be sent when you are back online."
        : e.refused ? "This link no longer opens your data. Stop syncing here, then connect again with a new link."
        : "Could not sync. Your changes are safe on this device and will be sent later.", true);
    } finally { running = false; }
  }

  // ---------- Connecting ----------
  const codeIn = (text) => text.match(/(?:#join=|^)([A-Za-z0-9_-]{43})$/)?.[1];
  async function connect(code, first) {
    status(first ? "Turning on…" : "Connecting…");
    try {
      await open(code);
      await call(first ? "claim" : "names", {});
    } catch (e) {
      console.warn("Could not connect", e);
      space = key = null;
      show();
      status(!e.refused ? "Could not connect. Check the internet and try again."
        : first ? "Sync is already on for another device. Open the link or QR code shown there." : "This link does not open your data. Make a new one on your other device.", true);
      return false;
    }
    localStorage.setItem(CODE, code);
    localStorage.removeItem(STAMPS);
    show();
    await run();
    return true;
  }
  async function join(text) {
    const code = codeIn(text.trim());
    if (!code) return status("That is not a Grow link. Copy the whole link from your other device.", true);
    if (localStorage.getItem(CODE)) return status("This device is already connected.");
    if (await connect(code, false)) { el("joinLink").value = ""; host.joined(); }
  }
  function joinFromAddress() {
    if (!location.hash.startsWith("#join=")) return;
    const text = location.hash;
    history.replaceState(null, "", "#data"); // keeps the code out of the address bar and history
    dispatchEvent(new HashChangeEvent("hashchange"));
    if (ready) join(text); else status("Sync needs a newer browser. Update this one and open the link again.", true);
  }

  el("syncStart").onclick = async () => {
    el("syncStart").disabled = true;
    if (await connect(toText(crypto.getRandomValues(new Uint8Array(32))).replaceAll("+", "-").replaceAll("/", "_").replace("=", ""), true)) openDevice(true);
    el("syncStart").disabled = false;
  };
  function openDevice(on) {
    el("addDevice").hidden = !on;
    el("addDeviceBtn").textContent = on ? "Hide the code" : "Add a device";
    el("qr").innerHTML = on ? growQr(link()) : "";
  }
  el("addDeviceBtn").onclick = () => openDevice(el("addDevice").hidden);
  el("copyLink").onclick = async () => { await navigator.clipboard.writeText(link()); host.toast("Link copied"); };
  el("joinForm").onsubmit = (e) => { e.preventDefault(); join(el("joinLink").value); };
  el("syncNow").onclick = () => { status("Syncing…"); run(); };
  el("syncStop").onclick = () => {
    if (!confirm("Stop syncing on this device? Your data stays here and on your other devices. To connect again you need the link from another device.")) return;
    localStorage.removeItem(CODE); localStorage.removeItem(STAMPS);
    space = key = null; photosDone = "";
    openDevice(false); show(); offStatus();
  };
  const offStatus = () => status("Your data is only in this browser, on this device. Nobody else can see it, but clearing browser data deletes it, so download a backup now and then.");

  addEventListener("hashchange", joinFromAddress);
  addEventListener("online", run);
  document.addEventListener("visibilitychange", run); // sends on leaving, fetches on return
  setInterval(() => { if (!document.hidden) run(); }, 30000);

  const saved = localStorage.getItem(CODE);
  show();
  if (saved && ready) { status("Syncing…"); open(saved).then(() => { show(); run(); }); } else offStatus();
  setTimeout(joinFromAddress);
  return { changed, linked: () => !!space };
};
