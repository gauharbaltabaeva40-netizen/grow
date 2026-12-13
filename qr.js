// Draws a QR code (version 5, level L: up to 106 bytes), enough for the link that connects a device.
const growQr = (text) => {
  const SIZE = 37, bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > 106) throw new Error("Too long for this QR code");
  // Data: byte mode, length, text, padding up to 108 bytes.
  const bits = [], push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  push(4, 4); push(bytes.length, 8); bytes.forEach((b) => push(b, 8)); push(0, 4);
  const code = [];
  for (let i = 0; i < bits.length; i += 8) code.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; code.length < 108; pad ^= 0xec ^ 0x11) code.push(pad);
  // 26 Reed-Solomon bytes, so a scanner can repair a smudge.
  const mul = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = (a << 1) ^ (a & 128 ? 0x11d : 0); } return r; };
  let gen = [1];
  for (let i = 0, root = 1; i < 26; i++, root = mul(root, 2)) gen = [...gen, 0].map((c, j) => c ^ (j ? mul(gen[j - 1], root) : 0));
  const rest = [...code, ...Array(26).fill(0)];
  for (let i = 0; i < 108; i++) { const f = rest[i]; gen.forEach((g, j) => { rest[i + j] ^= mul(g, f); }); }
  code.push(...rest.slice(108));

  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const square = (r, c, dark) => { for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (grid[r + y]?.[c + x] !== undefined) { const d = Math.max(Math.abs(x), Math.abs(y)); if (d <= dark.length - 1) grid[r + y][c + x] = dark[d]; } };
  for (const [r, c] of [[3, 3], [3, SIZE - 4], [SIZE - 4, 3]]) square(r, c, [1, 1, 0, 1, 0]);
  square(30, 30, [1, 0, 1]);
  for (let i = 8; i < SIZE - 8; i++) grid[6][i] = grid[i][6] = 1 - (i % 2);
  // Format: level L with mask 0.
  let format = 8 << 10;
  for (let i = 4; i >= 0; i--) if (format & (1 << (i + 10))) format ^= 0x537 << i;
  format = ((8 << 10) | format) ^ 0x5412;
  const f = (i) => (format >> i) & 1;
  for (let i = 0; i < 15; i++) {
    grid[i < 6 ? i : i < 8 ? i + 1 : SIZE - 15 + i][8] = f(i);
    grid[8][i < 8 ? SIZE - 1 - i : i < 9 ? 7 : 14 - i] = f(i);
  }
  grid[SIZE - 8][8] = 1;
  // The bytes run in a zigzag, two columns at a time, from the bottom right.
  let n = 0, up = true;
  for (let right = SIZE - 1; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let k = 0; k < SIZE; k++) for (const c of [right, right - 1]) {
      const r = up ? SIZE - 1 - k : k;
      if (grid[r][c] !== null) continue;
      const bit = n < code.length * 8 ? (code[n >> 3] >> (7 - (n % 8))) & 1 : 0;
      grid[r][c] = bit ^ ((r + c) % 2 === 0 ? 1 : 0);
      n++;
    }
  }
  const path = grid.flatMap((row, r) => row.map((v, c) => (v ? `M${c + 4} ${r + 4}h1v1h-1z` : ""))).join("");
  return `<svg viewBox="0 0 45 45" role="img" aria-label="QR code for connecting a device"><path fill="#fff" d="M0 0h45v45H0z"/><path d="${path}"/></svg>`;
};
if (typeof module !== "undefined") module.exports = growQr;
