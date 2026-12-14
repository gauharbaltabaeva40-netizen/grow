// Small rewards: a coin sound and petals for every finished thing, and a bloom when the day's five are done.
const startJoy = ({ $ }) => {
  const SOUND = "growSound", calm = matchMedia("(prefers-reduced-motion: reduce)");
  const soundOn = () => localStorage.getItem(SOUND) !== "off";
  let audio = null;

  // Plays [pitch, start, length, loudness] notes; a coin also has a short metal rattle.
  function play(notes, rattle) {
    if (!soundOn()) return;
    try {
      audio ??= new AudioContext();
      audio.resume();
      const now = audio.currentTime + 0.01, out = audio.createGain();
      out.gain.value = 0.22; out.connect(audio.destination);
      for (const [hz, at, length, level] of notes) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = "triangle"; o.frequency.value = hz;
        g.gain.setValueAtTime(0, now + at); g.gain.linearRampToValueAtTime(level, now + at + 0.004); g.gain.exponentialRampToValueAtTime(0.001, now + at + length);
        o.connect(g).connect(out); o.start(now + at); o.stop(now + at + length);
      }
      if (!rattle) return;
      const source = audio.createBufferSource(), buffer = audio.createBuffer(1, audio.sampleRate * 0.09, audio.sampleRate), noise = buffer.getChannelData(0);
      for (let i = 0; i < noise.length; i++) noise[i] = (Math.random() * 2 - 1) * (1 - i / noise.length) ** 3;
      const high = audio.createBiquadFilter(); high.type = "highpass"; high.frequency.value = 5000;
      source.buffer = buffer; source.connect(high).connect(out); source.start(now);
    } catch (e) { console.warn("No sound", e); }
  }
  const coin = () => play([[988, 0.03, 0.12, 0.8], [1319, 0.11, 0.7, 1], [2637, 0.11, 0.5, 0.35], [3951, 0.11, 0.35, 0.18]], true);

  const COLOURS = ["--rose", "--lilac", "--butter", "--leaf", "--peach"];
  function petal(x, y, frames, options, i) {
    const p = document.createElement("i");
    p.className = "petal";
    p.style.cssText = `left:${x}px;top:${y}px;background:var(${COLOURS[i % COLOURS.length]})`;
    $("petals").append(p);
    p.animate(frames, { fill: "both", ...options }).onfinish = () => p.remove();
  }
  function burst(box) {
    const r = box.getBoundingClientRect();
    if (calm.matches || !r.width) return;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, far = 34 + Math.random() * 26;
      petal(r.left + r.width / 2, r.top + r.height / 2, [
        { transform: `translate(-50%,-50%) rotate(${a}rad) translateX(8px) scale(.3)`, opacity: 1 },
        { transform: `translate(-50%,-50%) rotate(${a}rad) translateX(${far}px) scale(1)`, opacity: 1, offset: 0.6 },
        { transform: `translate(-50%,-50%) rotate(${a}rad) translateX(${far + 8}px) scale(.6)`, opacity: 0 },
      ], { duration: 650, easing: "cubic-bezier(.16,1,.3,1)" }, i);
    }
  }
  // All of the day's five are done.
  function bloom() {
    play([[659, 0.25, 0.5, 0.7], [784, 0.37, 0.5, 0.7], [988, 0.49, 0.6, 0.7], [1319, 0.61, 1.1, 0.8]]);
    if (calm.matches) return;
    for (let i = 0; i < 36; i++) {
      const sway = 30 + Math.random() * 60, turn = 200 + Math.random() * 400;
      petal(Math.random() * innerWidth, -20, [
        { transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: `translate(${sway}px,${innerHeight * 0.5}px) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${-sway / 2}px,${innerHeight + 40}px) rotate(${turn}deg)`, opacity: 0.7 },
      ], { duration: 2400 + Math.random() * 1800, delay: Math.random() * 900, easing: "linear" }, i);
    }
  }

  $("soundOn").checked = soundOn();
  $("soundOn").onchange = (e) => { localStorage.setItem(SOUND, e.target.checked ? "on" : "off"); coin(); };
  // Listens before the page redraws: the box is still in place, and the tap still allows sound.
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.type !== "checkbox" || !t.checked || t.id === "soundOn") return;
    coin(); burst(t);
  }, true);
  return { bloom, calm: () => calm.matches };
};
