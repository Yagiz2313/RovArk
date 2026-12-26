// Minimal ISO/IEC 18004 QR Code (Byte mode, ECC Level M, Versions 1-6) SVG generator

const VERSION_SPEC = [
  null,
  { size: 21, totalCodewords: 26, dataCodewords: 16, ecPerBlock: 10, blocks: 1, align: [] },
  { size: 25, totalCodewords: 44, dataCodewords: 28, ecPerBlock: 16, blocks: 1, align: [6, 18] },
  { size: 29, totalCodewords: 70, dataCodewords: 44, ecPerBlock: 26, blocks: 1, align: [6, 22] },
  { size: 33, totalCodewords: 100, dataCodewords: 64, ecPerBlock: 18, blocks: 2, align: [6, 26] },
  { size: 37, totalCodewords: 134, dataCodewords: 86, ecPerBlock: 24, blocks: 2, align: [6, 30] },
  { size: 41, totalCodewords: 172, dataCodewords: 108, ecPerBlock: 16, blocks: 4, align: [6, 34] }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    for (let i = 0; i < ecCount; i++) {
      res[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return res;
}

function encodeBytes(text) {
  const bytes = new TextEncoder().encode(text);
  let version = 0;
  for (let v = 1; v < VERSION_SPEC.length; v++) {
    const capacity = VERSION_SPEC[v].dataCodewords - 2;
    if (bytes.length <= capacity) {
      version = v;
      break;
    }
  }
  if (!version) throw new Error('QR kodu için metin çok uzun');

  const spec = VERSION_SPEC[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.dataCodewords * 8;
  const terminator = Math.min(4, maxBits - bits.length);
  pushBits(0, terminator);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) val = (val << 1) | bits[i * 8 + b];
    data[i] = val;
  }
  let padIdx = bits.length / 8;
  const pads = [0xec, 0x11];
  for (let p = 0; padIdx < data.length; padIdx++, p++) {
    data[padIdx] = pads[p & 1];
  }

  const blockSize = spec.dataCodewords / spec.blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.subarray(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
  }

  const codewords = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(ecBlocks[b][i]);
  }
  return { version, spec, codewords };
}

function createMatrix(size) {
  return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
}

function setFinder(m, isFn, row, col) {
  const size = m.length;
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      const on = (r >= 0 && r <= 6 && (c === 0 || c === 6))
        || (c >= 0 && c <= 6 && (r === 0 || r === 6))
        || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      m[rr][cc] = on ? 1 : 0;
      isFn[rr][cc] = 1;
    }
  }
}

function setAlignment(m, isFn, row, col) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dist = Math.max(Math.abs(r), Math.abs(c));
      m[row + r][col + c] = dist === 1 ? 0 : 1;
      isFn[row + r][col + c] = 1;
    }
  }
}

function drawFormatBits(m, isFn, maskPattern) {
  const size = m.length;
  // ECC Level M = 00
  const data = (0b00 << 3) | maskPattern;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;

  for (let i = 0; i <= 5; i++) { m[8][i] = (bits >>> (14 - i)) & 1; isFn[8][i] = 1; }
  m[8][7] = (bits >>> 8) & 1; isFn[8][7] = 1;
  m[8][8] = (bits >>> 7) & 1; isFn[8][8] = 1;
  m[7][8] = (bits >>> 6) & 1; isFn[7][8] = 1;
  for (let i = 9; i < 15; i++) { m[14 - i][8] = (bits >>> (14 - i)) & 1; isFn[14 - i][8] = 1; }

  for (let i = 0; i < 7; i++) { m[size - 1 - i][8] = (bits >>> i) & 1; isFn[size - 1 - i][8] = 1; }
  for (let i = 7; i < 15; i++) { m[8][size - 15 + i] = (bits >>> i) & 1; isFn[8][size - 15 + i] = 1; }
  m[size - 8][8] = 1;
  isFn[size - 8][8] = 1;
}

function penaltyScore(m) {
  const n = m.length;
  let score = 0;
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (m[r][c] === m[r][c - 1]) run++;
      else { if (run >= 5) score += 3 + (run - 5); run = 1; }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (m[r][c] === m[r - 1][c]) run++;
      else { if (run >= 5) score += 3 + (run - 5); run = 1; }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
    }
  }
  return score;
}

function maskCondition(pattern, r, c) {
  switch (pattern) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
    case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
    case 7: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
    default: return false;
  }
}

export function buildQrMatrix(text) {
  const { spec, codewords } = encodeBytes(text);
  const size = spec.size;
  const base = createMatrix(size);
  const isFn = createMatrix(size);

  setFinder(base, isFn, 0, 0);
  setFinder(base, isFn, 0, size - 7);
  setFinder(base, isFn, size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    base[6][i] = i % 2 === 0 ? 1 : 0; isFn[6][i] = 1;
    base[i][6] = i % 2 === 0 ? 1 : 0; isFn[i][6] = 1;
  }

  for (const r of spec.align) {
    for (const c of spec.align) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      setAlignment(base, isFn, r, c);
    }
  }

  drawFormatBits(base, isFn, 0);

  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFn[r][c] === 1) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
        }
        base[r][c] = bit;
        bitIdx++;
      }
    }
  }

  let bestMatrix = null;
  let bestScore = Infinity;
  for (let p = 0; p < 8; p++) {
    const candidate = base.map((row) => Int8Array.from(row));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isFn[r][c] !== 1 && maskCondition(p, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    drawFormatBits(candidate, isFn, p);
    const sc = penaltyScore(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestMatrix = candidate;
    }
  }
  return bestMatrix;
}

export function renderQrSvg(text, px = 184) {
  const m = buildQrMatrix(text);
  const quiet = 3;
  const dim = m.length + quiet * 2;
  let paths = '';
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m.length; c++) {
      if (m[r][c] === 1) {
        paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" role="img" aria-label="QR Kod">
    <rect width="${dim}" height="${dim}" fill="#ffffff"/>
    <path d="${paths}" fill="#141c24"/>
  </svg>`;
}
