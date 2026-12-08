/**
 * Pure local ISO/IEC 18004 QR Code Model 2 generator (Byte mode, Versions 1-10, ECL M / L).
 * Runs 100% client-side in memory so sensitive TOTP secrets and otpauth URIs never leave the browser.
 */

interface VersionSpec {
  version: number;
  size: number;
  alignments: readonly number[];
  ecPerBlock: number;
  blocks: ReadonlyArray<{ count: number; dataCodewords: number }>;
  ecLevel: 'M' | 'L';
}

// Version 1-10 ECL-M specs + Version 10 ECL-L fallback (handles up to 271 UTF-8 bytes)
const VERSION_SPECS: readonly VersionSpec[] = [
  {
    version: 1,
    size: 21,
    alignments: [],
    ecPerBlock: 10,
    blocks: [{ count: 1, dataCodewords: 16 }],
    ecLevel: 'M',
  },
  {
    version: 2,
    size: 25,
    alignments: [6, 18],
    ecPerBlock: 16,
    blocks: [{ count: 1, dataCodewords: 28 }],
    ecLevel: 'M',
  },
  {
    version: 3,
    size: 29,
    alignments: [6, 22],
    ecPerBlock: 26,
    blocks: [{ count: 1, dataCodewords: 44 }],
    ecLevel: 'M',
  },
  {
    version: 4,
    size: 33,
    alignments: [6, 26],
    ecPerBlock: 18,
    blocks: [{ count: 2, dataCodewords: 32 }],
    ecLevel: 'M',
  },
  {
    version: 5,
    size: 37,
    alignments: [6, 30],
    ecPerBlock: 24,
    blocks: [{ count: 2, dataCodewords: 43 }],
    ecLevel: 'M',
  },
  {
    version: 6,
    size: 41,
    alignments: [6, 34],
    ecPerBlock: 16,
    blocks: [{ count: 4, dataCodewords: 27 }],
    ecLevel: 'M',
  },
  {
    version: 7,
    size: 45,
    alignments: [6, 22, 38],
    ecPerBlock: 18,
    blocks: [{ count: 4, dataCodewords: 31 }],
    ecLevel: 'M',
  },
  {
    version: 8,
    size: 49,
    alignments: [6, 24, 42],
    ecPerBlock: 22,
    blocks: [
      { count: 2, dataCodewords: 38 },
      { count: 2, dataCodewords: 39 },
    ],
    ecLevel: 'M',
  },
  {
    version: 9,
    size: 53,
    alignments: [6, 26, 46],
    ecPerBlock: 22,
    blocks: [
      { count: 3, dataCodewords: 36 },
      { count: 2, dataCodewords: 37 },
    ],
    ecLevel: 'M',
  },
  {
    version: 10,
    size: 57,
    alignments: [6, 28, 50],
    ecPerBlock: 26,
    blocks: [
      { count: 4, dataCodewords: 43 },
      { count: 1, dataCodewords: 44 },
    ],
    ecLevel: 'M',
  },
  {
    version: 10,
    size: 57,
    alignments: [6, 28, 50],
    ecPerBlock: 18,
    blocks: [
      { count: 2, dataCodewords: 68 },
      { count: 2, dataCodewords: 69 },
    ],
    ecLevel: 'L',
  },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255] ?? 0;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a] ?? 0) + (GF_LOG[b] ?? 0)] ?? 0;
}

function buildRsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i] ?? 1;
    for (let j = 0; j < poly.length; j += 1) {
      next[j] = (next[j] ?? 0) ^ (poly[j] ?? 0);
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j] ?? 0, factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildRsGenerator(ecCount);
  const rem = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ (rem[0] ?? 0);
    for (let j = 0; j < ecCount - 1; j += 1) {
      rem[j] = rem[j + 1] ?? 0;
    }
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        rem[j] = (rem[j] ?? 0) ^ gfMul(gen[j + 1] ?? 0, factor);
      }
    }
  }
  return rem;
}

function selectSpec(byteLength: number): VersionSpec | null {
  for (const spec of VERSION_SPECS) {
    const totalData = spec.blocks.reduce((sum, b) => sum + b.count * b.dataCodewords, 0);
    const countBits = spec.version >= 10 ? 16 : 8;
    const neededBits = 4 + countBits + byteLength * 8;
    if (neededBits <= totalData * 8) {
      return spec;
    }
  }
  return null;
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const totalData = spec.blocks.reduce((sum, b) => sum + b.count * b.dataCodewords, 0);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, spec.version >= 10 ? 16 : 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }
  const terminatorLen = Math.min(4, totalData * 8 - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const out = new Uint8Array(totalData);
  for (let i = 0; i < bits.length / 8; i += 1) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) {
      byte = (byte << 1) | (bits[i * 8 + j] ?? 0);
    }
    out[i] = byte;
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  for (let i = bits.length / 8; i < totalData; i += 1) {
    out[i] = padBytes[padIdx % 2] ?? 0xec;
    padIdx += 1;
  }
  return out;
}

function interleaveCodewords(data: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const group of spec.blocks) {
    for (let c = 0; c < group.count; c += 1) {
      const slice = data.slice(offset, offset + group.dataCodewords);
      offset += group.dataCodewords;
      dataBlocks.push(slice);
      ecBlocks.push(computeRsRemainder(slice, spec.ecPerBlock));
    }
  }

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  const result: number[] = [];
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        result.push(block[i] ?? 0);
      }
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const block of ecBlocks) {
      result.push(block[i] ?? 0);
    }
  }
  return new Uint8Array(result);
}

function computeFormatBits(ecLevel: 'M' | 'L', mask: number): number {
  const ecIndicator = ecLevel === 'L' ? 1 : 0; // L=01, M=00
  const data = (ecIndicator << 3) | mask;
  let rem = data << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if ((rem >>> (i + 10)) & 1) {
      rem ^= 0x537 << i;
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  for (let i = 5; i >= 0; i -= 1) {
    if ((rem >>> (i + 12)) & 1) {
      rem ^= 0x1f25 << i;
    }
  }
  return (version << 12) | rem;
}

function scoreMask(matrix: boolean[][]): number {
  const size = matrix.length;
  let penalty = 0;

  // Rule 1: runs of 5+ same color
  for (let r = 0; r < size; r += 1) {
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      if (matrix[r]?.[c] === matrix[r]?.[c - 1]) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c += 1) {
    let runLen = 1;
    for (let r = 1; r < size; r += 1) {
      if (matrix[r]?.[c] === matrix[r - 1]?.[c]) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = matrix[r]?.[c];
      if (v === matrix[r]?.[c + 1] && v === matrix[r + 1]?.[c] && v === matrix[r + 1]?.[c + 1]) {
        penalty += 3;
      }
    }
  }

  return penalty;
}

/**
 * Encodes an alphanumeric/UTF-8 string into a square QR module matrix (true = dark module).
 */
export function generateLocalQrMatrix(text: string): boolean[][] | null {
  if (!text) return null;
  const bytes = new TextEncoder().encode(text);
  const spec = selectSpec(bytes.length);
  if (!spec) return null;

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );

  const setFunction = (r: number, c: number, dark: boolean) => {
    const modRow = modules[r];
    const resRow = reserved[r];
    if (modRow && resRow && r >= 0 && r < size && c >= 0 && c < size) {
      modRow[c] = dark;
      resRow[c] = true;
    }
  };

  // Finder patterns + separators
  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const rr = top + dr;
        const cc = left + dc;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunction(rr, cc, inOuter && (onRing || inCenter));
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const ar of spec.alignments) {
    for (const ac of spec.alignments) {
      const overlapsFinder =
        (ar <= 8 && ac <= 8) || (ar <= 8 && ac >= size - 8) || (ar >= size - 8 && ac <= 8);
      if (overlapsFinder) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const isDark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFunction(ar + dr, ac + dc, isDark);
        }
      }
    }
  }

  // Reserve format info & dark module
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunction(8, i, false);
      setFunction(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    setFunction(8, i, false);
    setFunction(i, 8, false);
  }
  setFunction(size - 8, 8, true);

  // Version info for >= 7
  if (spec.version >= 7) {
    const vBits = computeVersionBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const bit = Boolean((vBits >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      setFunction(a, b, bit);
      setFunction(b, a, bit);
    }
  }

  // Data placement in zigzag columns
  const codewords = interleaveCodewords(encodeDataCodewords(bytes, spec), spec);
  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (let colOffset = 0; colOffset < 2; colOffset += 1) {
        const col = right - colOffset;
        if (reserved[row]?.[col]) continue;
        const cw = codewords[bitIdx >> 3] ?? 0;
        const bit = Boolean((cw >>> (7 - (bitIdx & 7))) & 1);
        const modRow = modules[row];
        if (modRow) {
          modRow[col] = bit;
        }
        bitIdx += 1;
      }
    }
    upward = !upward;
  }

  // Mask evaluation
  const maskFns: Array<(r: number, c: number) => boolean> = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  let bestScore = Number.POSITIVE_INFINITY;
  let bestMatrix: boolean[][] = modules;

  const setBit = (grid: boolean[][], row: number, col: number, bit: boolean) => {
    const targetRow = grid[row];
    if (targetRow && col >= 0 && col < size) {
      targetRow[col] = bit;
    }
  };

  for (let m = 0; m < maskFns.length; m += 1) {
    const maskFn = maskFns[m];
    if (!maskFn) continue;
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (reserved[r]?.[c] ? val : maskFn(r, c) ? !val : val)),
    );

    const fmt = computeFormatBits(spec.ecLevel, m);
    for (let i = 0; i < 15; i += 1) {
      const bit = Boolean((fmt >>> i) & 1);
      // Copy 1 around top-left finder: LSB (i=0) at (0,8) .. MSB (i=14) at (8,0)
      if (i < 6) {
        setBit(candidate, i, 8, bit);
      } else if (i < 8) {
        setBit(candidate, i + 1, 8, bit);
      } else {
        setBit(candidate, 8, 14 - i + (i === 8 ? 1 : 0), bit);
      }
      // Copy 2 along top-right & bottom-left: LSB (i=0) at (8,size-1) .. MSB (i=14) at (size-1,8)
      if (i < 8) {
        setBit(candidate, 8, size - 1 - i, bit);
      } else {
        setBit(candidate, size - 15 + i, 8, bit);
      }
    }

    const s = scoreMask(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}
