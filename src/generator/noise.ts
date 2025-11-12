/**
 * Seeded Simplex Noise implementation for deterministic world generation
 * Based on Simplex noise algorithm with seeded RNG
 */

// Seeded RNG using mulberry32 algorithm
export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  // mulberry32 PRNG
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Generate random integer in range [min, max)
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min)) + min;
  }
}

// Gradients for Simplex noise
const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]
];

// Permutation table (256 values)
const P = [
  151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225,
  140, 36, 103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23, 190, 6, 148,
  247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32,
  57, 177, 33, 88, 237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175,
  74, 165, 71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122,
  60, 211, 133, 230, 220, 105, 92, 41, 55, 46, 245, 40, 244, 102, 143, 54,
  65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208, 89, 18, 169,
  200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64,
  52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212,
  207, 206, 59, 227, 47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213,
  119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9,
  129, 22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104,
  218, 246, 97, 228, 251, 34, 242, 193, 238, 210, 144, 12, 191, 179, 162, 241,
  81, 51, 145, 235, 249, 72, 75, 127, 6, 128, 13, 231, 59, 22, 157, 38,
  15, 178, 187, 99, 243, 212, 50, 194, 163, 182, 145, 171, 75, 36, 10, 60
];

function dot(g: number[], x: number, y: number): number {
  return g[0] * x + g[1] * y;
}

function fastFloor(x: number): number {
  return x > 0 ? Math.floor(x) : Math.floor(x) - 1;
}

// Cache for permutations (keyed by seed)
const permutationCache = new Map<number, number[]>();

/**
 * Generate a seeded permutation table from the seed
 * Cached per seed for performance
 */
function generatePermutation(seed: number): number[] {
  if (permutationCache.has(seed)) {
    return permutationCache.get(seed)!;
  }
  
  const rng = new SeededRNG(seed);
  const perm = [...P];
  // Fisher-Yates shuffle
  for (let i = perm.length - 1; i > 0; i--) {
    const j = rng.nextInt(0, i + 1);
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  
  permutationCache.set(seed, perm);
  return perm;
}

/**
 * 2D Simplex noise function
 * @param x X coordinate
 * @param y Y coordinate
 * @param seed Seed for deterministic generation
 * @returns Noise value in range [-1, 1]
 */
export function noise2D(x: number, y: number, seed: number): number {
  const perm = generatePermutation(seed);
  const permMod12 = perm.map(p => p % 12);

  // Skewing and unskewing factors for 2D
  const F2 = 0.5 * (Math.sqrt(3) - 1);
  const G2 = (3 - Math.sqrt(3)) / 6;

  // Skew input space to determine which simplex cell we're in
  const s = (x + y) * F2;
  const i = fastFloor(x + s);
  const j = fastFloor(y + s);
  const t = (i + j) * G2;
  const X0 = i - t;
  const Y0 = j - t;
  const x0 = x - X0;
  const y0 = y - Y0;

  // Determine which simplex we're in
  let i1: number, j1: number;
  if (x0 > y0) {
    i1 = 1;
    j1 = 0;
  } else {
    i1 = 0;
    j1 = 1;
  }

  // Offsets for second corner
  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  // Offsets for last corner
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;

  // Work out the hashed gradient indices
  const ii = i & 255;
  const jj = j & 255;
  // Wrap all permutation indices to stay within bounds (0-255)
  const gi0 = permMod12[(ii + perm[jj]) & 255];
  const gi1 = permMod12[(ii + i1 + perm[(jj + j1) & 255]) & 255];
  const gi2 = permMod12[(ii + 1 + perm[(jj + 1) & 255]) & 255];

  // Calculate contribution from the three corners
  // Ensure gradient indices are valid (0-11)
  const grad0 = GRAD3[gi0 % 12];
  const grad1 = GRAD3[gi1 % 12];
  const grad2 = GRAD3[gi2 % 12];
  
  let t0 = 0.5 - x0 * x0 - y0 * y0;
  let n0 = 0;
  if (t0 >= 0 && grad0) {
    t0 *= t0;
    n0 = t0 * t0 * dot(grad0, x0, y0);
  }

  let t1 = 0.5 - x1 * x1 - y1 * y1;
  let n1 = 0;
  if (t1 >= 0 && grad1) {
    t1 *= t1;
    n1 = t1 * t1 * dot(grad1, x1, y1);
  }

  let t2 = 0.5 - x2 * x2 - y2 * y2;
  let n2 = 0;
  if (t2 >= 0 && grad2) {
    t2 *= t2;
    n2 = t2 * t2 * dot(grad2, x2, y2);
  }

  // Add contributions from each corner to get the final noise value
  return 70 * (n0 + n1 + n2);
}

/**
 * Fractional Brownian Motion (fBm) - multi-octave noise
 * @param x X coordinate
 * @param y Y coordinate
 * @param seed Seed for deterministic generation
 * @param frequency Base frequency (default: 0.0065)
 * @param octaves Number of octaves (default: 6)
 * @param lacunarity Frequency multiplier per octave (default: 2.0)
 * @param persistence Amplitude multiplier per octave (default: 0.55)
 * @returns Combined noise value
 */
export function fbm(
  x: number,
  y: number,
  seed: number,
  frequency: number = 0.0065,
  octaves: number = 6,
  lacunarity: number = 2.0,
  persistence: number = 0.55
): number {
  let value = 0;
  let amplitude = 1;
  let freq = frequency;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    value += noise2D(x * freq, y * freq, seed + i * 1000) * amplitude;
    maxValue += amplitude;
    amplitude *= persistence;
    freq *= lacunarity;
  }

  return value / maxValue; // Normalize to roughly [-1, 1]
}

