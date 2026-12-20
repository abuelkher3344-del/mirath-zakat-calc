'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function inRoundedRect(x, y, rx, ry, rw, rh, rad) {
  const dx = Math.max(rx + rad - x, 0, x - (rx + rw - rad));
  const dy = Math.max(ry + rad - y, 0, y - (ry + rh - rad));
  return (dx * dx + dy * dy) <= rad * rad && x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function blend(dst, r, g, b, a) {
  const inv = 1 - a;
  dst[0] = r * a + dst[0] * inv;
  dst[1] = g * a + dst[1] * inv;
  dst[2] = b * a + dst[2] * inv;
  dst[3] = Math.min(1, a + dst[3] * inv);
}

function sampleEmblem(nx, ny) {
  // Coordinates in 512x512 virtual canvas
  const x = nx * 512;
  const y = ny * 512;
  const px = [0, 0, 0, 0];

  // Rounded square background
  if (!inRoundedRect(x, y, 16, 16, 480, 480, 104)) {
    return px;
  }

  // Background gradient (#0b3d26 -> #146c43)
  const t = Math.max(0, Math.min(1, (nx + ny) * 0.5));
  px[0] = 11 + (20 - 11) * t;
  px[1] = 61 + (108 - 61) * t;
  px[2] = 38 + (67 - 38) * t;
  px[3] = 1;

  // Gold border
  const inOuter = inRoundedRect(x, y, 36, 36, 440, 440, 88);
  const inInner = inRoundedRect(x, y, 42, 42, 428, 428, 82);
  if (inOuter && !inInner) {
    blend(px, 212, 169, 66, 0.58);
  }

  // Crescent at top
  const c1 = Math.hypot(x - 256, y - 126) <= 42;
  const c2 = Math.hypot(x - 274, y - 120) <= 34;
  if (c1 && !c2) {
    blend(px, 240, 208, 114, 1);
  }

  // Pillar
  if (inRoundedRect(x, y, 246, 176, 20, 198, 10)) {
    blend(px, 212, 169, 66, 1);
  }

  // Pillar cap
  if (Math.hypot(x - 256, y - 176) <= 18) {
    blend(px, 243, 214, 122, 1);
  }

  // Crossbar
  if (distToSegment(x, y, 118, 206, 394, 206) <= 7.5) {
    blend(px, 224, 184, 78, 1);
  }

  // Strings
  if (
    distToSegment(x, y, 138, 206, 102, 302) <= 3.6 ||
    distToSegment(x, y, 138, 206, 174, 302) <= 3.6 ||
    distToSegment(x, y, 374, 206, 338, 302) <= 3.6 ||
    distToSegment(x, y, 374, 206, 410, 302) <= 3.6
  ) {
    blend(px, 212, 169, 66, 1);
  }

  // Left pan semicircle
  if (y >= 302 && y <= 356) {
    const dxL = (x - 138) / 48;
    const dyL = (y - 302) / 54;
    if (dxL * dxL + dyL * dyL <= 1) {
      blend(px, 232, 195, 92, 1);
    }
    const dxR = (x - 374) / 48;
    const dyR = (y - 302) / 54;
    if (dxR * dxR + dyR * dyR <= 1) {
      blend(px, 232, 195, 92, 1);
    }
  }

  // Base
  if (inRoundedRect(x, y, 174, 370, 164, 38, 18)) {
    blend(px, 212, 169, 66, 1);
  }
  if (inRoundedRect(x, y, 148, 404, 216, 20, 10)) {
    blend(px, 243, 214, 122, 1);
  }

  return px;
}

function generatePng(size, outPath) {
  const rowSize = size * 4 + 1;
  const raw = Buffer.alloc(rowSize * size);

  for (let y = 0; y < size; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0; // filter type None
    for (let x = 0; x < size; x++) {
      // 2x2 supersampling for crisp edges
      let r = 0, g = 0, b = 0, a = 0;
      const offsets = [0.25, 0.75];
      for (const oy of offsets) {
        for (const ox of offsets) {
          const s = sampleEmblem((x + ox) / size, (y + oy) / size);
          r += s[0];
          g += s[1];
          b += s[2];
          a += s[3];
        }
      }
      const idx = rowStart + 1 + x * 4;
      raw[idx] = Math.round(r / 4);
      raw[idx + 1] = Math.round(g / 4);
      raw[idx + 2] = Math.round(b / 4);
      raw[idx + 3] = Math.round((a / 4) * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0))
  ]);

  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}

const assetsDir = path.resolve(__dirname, '..', 'assets');
fs.mkdirSync(assetsDir, { recursive: true });
generatePng(192, path.join(assetsDir, 'icon-192x192.png'));
generatePng(512, path.join(assetsDir, 'icon-512x512.png'));
