// Crisp geometric table-grid icon for Table to CSV (zero external assets).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function insideRoundedRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.max(Math.abs(x - cx) - (hw - r), 0);
  const dy = Math.max(Math.abs(y - cy) - (hh - r), 0);
  return dx * dx + dy * dy <= r * r;
}

mkdirSync('icons', { recursive: true });
const bg = 0x2e5946;
const fg = 0xf5f3ec;
const accent = 0xcfe0d6;

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const pad = n * 0.21;
  const x0 = pad;
  const y0 = pad;
  const x1 = n - pad;
  const y1 = n - pad;
  const w = x1 - x0;
  const h = y1 - y0;
  const stroke = Math.max(2, n * 0.044);
  const radius = n * 0.055;
  const hdrY = y0 + h * 0.30;
  const row2Y = y0 + h * 0.65;
  const col1X = x0 + w * 0.38;

  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1) + 1;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const inOuter = insideRoundedRect(px, py, n / 2, n / 2, w / 2, h / 2, radius);
      const inInner = insideRoundedRect(px, py, n / 2, n / 2, w / 2 - stroke, h / 2 - stroke, Math.max(0, radius - stroke));
      let color = bg;
      if (inOuter && !inInner) {
        color = fg;
      } else if (inInner) {
        if (py < hdrY) {
          color = fg;
        } else if (Math.abs(py - row2Y) < stroke * 0.42 || Math.abs(px - col1X) < stroke * 0.42) {
          color = accent;
        }
      }
      data.writeUIntBE(color, rowStart + x * 3, 3);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
