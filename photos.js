// Dream photos live in IndexedDB, because local storage is too small for pictures.
const GrowPhotos = (() => {
  const cache = new Map();
  let opening;
  const open = () => (opening ??= new Promise((resolve, reject) => {
    const r = indexedDB.open("grow", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => { opening = null; reject(r.error); };
  }));
  async function run(mode, action) {
    const tx = (await open()).transaction("photos", mode), request = action(tx.objectStore("photos"));
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }
  const valid = (text) => typeof text === "string" && text.length < 1500000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(text);

  async function get(id) {
    if (!cache.has(id)) {
      const text = await run("readonly", (s) => s.get(id));
      if (!text) return null;
      cache.set(id, text);
    }
    return cache.get(id);
  }
  async function put(id, text) {
    if (!valid(text)) throw new Error("Not a supported picture");
    await run("readwrite", (s) => s.put(text, id));
    cache.set(id, text);
  }
  const remove = (id) => { cache.delete(id); return run("readwrite", (s) => s.delete(id)); };
  const clear = () => { cache.clear(); return run("readwrite", (s) => s.clear()); };
  const ids = () => run("readonly", (s) => s.getAllKeys());

  // Shrinks a chosen file, so it loads fast and fits the database.
  async function fromFile(file) {
    const bitmap = await createImageBitmap(file), scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  }
  return { get, put, remove, clear, ids, valid, fromFile };
})();
