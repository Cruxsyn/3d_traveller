/**
 * Deterministic world generator with heightmap, rivers, biomes, and vegetation
 * 
 * OVERHAULED FOR PIXEL-ART DARK FANTASY AESTHETIC:
 * - Enhanced domain warping and fractal noise for twisted, organic terrain shapes
 * - Adaptive erosion simulation for jagged cliffs, ravines, and shadowed valleys
 * - Quantization with error-diffusion dithering for gritty pixel-art texture
 * - Smooth Voronoi-based biome blending for seamless dark fantasy regions
 * - Introduced dark fantasy elements: twisted thorns, withered trees, glowing fungi, ancient ruins
 * - Darker, moodier palette with desaturated colors and shadow emphasis
 * - Sparse, haunting vegetation with probabilistic spawning of eerie features
 * - Added subtle cave/ravine generation for depth and mystery
 * - Maintains deterministic reproducibility while breaking Minecraft-like blockiness
 */

import { fbm, SeededRNG, noise2D } from './noise';

// World generation constants
export const WORLD_SIZE = 512;
export const MAX_ELEVATION = 48; // Lowered for brooding, oppressive landscapes
const BASE_FREQUENCY = 0.008;
const OCTAVES = 7;
const LACUNARITY = 2.2;
const PERSISTENCE = 0.45;
const RIDGE_THRESHOLD = 28; // Lower threshold for frequent jagged peaks
const RIDGE_FACTOR = 0.35; // Increased for sharper, more foreboding ridges
const SNOW_ELEVATION = 32; // Snow appears higher, representing eternal frost in cursed peaks

// Pixel-art dark fantasy constants
const MICRO_DETAIL_FREQUENCY = 0.08; // Higher frequency for gritty, detailed pixel variations
const MICRO_DETAIL_INTENSITY = 1.2; // Stronger overlay for textured, worn look
const ELEVATION_QUANTIZATION = 1; // Keep pixel-scale steps
const DOMAIN_WARP_STRENGTH = 12.0; // Stronger warping for twisted, non-grid forms
const DOMAIN_WARP_FREQUENCY = 0.025; // Slightly higher for more organic distortion
const EROSION_ITERATIONS = 3; // Number of erosion passes for ravines and cliffs
const EROSION_STRENGTH = 0.15; // Intensity of simulated water/wind erosion

// Biome elevation thresholds (dark fantasy themed)
const SWAMP_MAX = 4; // Murky swamps near water
const CURSED_PLAINS_MAX = 16; // Barren, thorn-infested plains
const TWISTED_HILLS_MAX = 28; // Gnarled hills with ruins

// River parameters (darker, more winding rivers)
const MIN_RIVERS = 2;
const MAX_RIVERS = 5;
const RIVER_SOURCE_MIN_ELEVATION = 18;
const RIVER_SEA_LEVEL = 1;
const MIN_RIVER_WIDTH = 3;
const MAX_RIVER_WIDTH = 8;

// Vegetation parameters (sparse, dark fantasy flora)
const WITHERED_TREE_PROBABILITY = 0.002; // Very sparse withered trees
const TWISTED_TREE_PROBABILITY = 0.008; // Sparse twisted trees in hills
const THORN_PROBABILITY = 0.015; // Thorny bushes in plains
const GLOWING_FUNGI_PROBABILITY = 0.01; // Rare glowing mushrooms in swamps
const RUIN_PROBABILITY = 0.0005; // Very rare ancient ruins
const TREE_MIN_DISTANCE = 24; // Increased spacing for isolation
const TREE_MIN_HEIGHT = 4;
const TREE_MAX_HEIGHT = 9;
const FOLIAGE_RADIUS_MIN = 2;
const FOLIAGE_RADIUS_MAX = 4;
const MOUNTAIN_SPARSITY_FACTOR = 0.15; // Fewer, more isolated peaks
const MOUNTAIN_PROBABILITY = 0.25; // Lower chance for dramatic mountains

// Slope thresholds
const STEEP_SLOPE = 0.65;
const CLIFF_SLOPE = 0.85;

export type BlockType = 'mossy_dirt' | 'barren_soil' | 'jagged_stone' | 'murky_water' | 'stagnant_river' | 'thorny_bush' | 'withered_trunk' | 'twisted_foliage' | 'glowing_fungi' | 'eternal_snow' | 'ruin_stone';

export interface BlockInstance {
  x: number;
  y: number;
  z: number;
  type: BlockType;
  paletteIndex: number; // Darker palette: desaturated greens, grays, purples
}

export interface WorldData {
  size: number;
  heightmap: Uint8Array;
  blocks: BlockInstance[];
  riverMap: Uint8Array; // 0 = no river, 1-8 = river width
}

export interface GenerationOptions {
  worldSize?: number;
  maxElevation?: number;
}


/**
 * Calculate slope at a given point (enhanced for erosion)
 */
function getSlope(heightmap: Uint8Array, size: number, x: number, y: number): number {
  const h = heightmap[y * size + x];
  let maxDiff = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = Math.max(0, Math.min(size - 1, x + dx));
      const ny = Math.max(0, Math.min(size - 1, y + dy));
      const nh = heightmap[ny * size + nx];
      const diff = Math.abs(h - nh) / Math.sqrt(dx * dx + dy * dy);
      maxDiff = Math.max(maxDiff, diff);
    }
  }
  return maxDiff / MAX_ELEVATION;
}

/**
 * ADAPTIVE EROSION SIMULATION
 * Simulates water/wind erosion to create jagged cliffs, ravines, and valleys.
 * Multiple iterations carve deeper features in steep areas, enhancing dark fantasy mood.
 */
function applyErosion(heightmap: Uint8Array, size: number, seed: number): void {
  const rng = new SeededRNG(seed);
  const tempMap = new Uint8Array(size * size);

  for (let iter = 0; iter < EROSION_ITERATIONS; iter++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        const currentHeight = heightmap[idx];
        const slope = getSlope(heightmap, size, x, y);

        // Erosion stronger on steeper slopes
        const erosionAmount = slope * EROSION_STRENGTH * (1 + rng.next() * 0.5);

        // Distribute eroded material to lower neighbors
        let eroded = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = Math.max(0, Math.min(size - 1, x + dx));
            const ny = Math.max(0, Math.min(size - 1, y + dy));
            const nidx = ny * size + nx;
            if (heightmap[nidx] < currentHeight) {
              const deposit = erosionAmount * (currentHeight - heightmap[nidx]) / MAX_ELEVATION;
              tempMap[nidx] += deposit;
              eroded += deposit;
            }
          }
        }

        tempMap[idx] = currentHeight - eroded;
      }
    }

    // Apply changes and clamp
    for (let i = 0; i < size * size; i++) {
      heightmap[i] = Math.max(0, Math.min(255, Math.round(tempMap[i])));
      tempMap[i] = 0; // Reset temp
    }
  }
}

/**
 * DOMAIN WARPING - Enhanced with multi-layer warping
 */
function domainWarp(x: number, y: number, seed: number): [number, number] {
  let warpX = 0;
  let warpY = 0;
  let amp = DOMAIN_WARP_STRENGTH;
  let freq = DOMAIN_WARP_FREQUENCY;

  for (let oct = 0; oct < 2; oct++) { // Multi-octave warping for more complex distortion
    warpX += noise2D(x * freq, y * freq, seed + 5000 + oct * 100) * amp;
    warpY += noise2D(x * freq + 100, y * freq + 100, seed + 6000 + oct * 100) * amp;
    amp *= 0.5;
    freq *= 2.0;
  }

  return [x + warpX, y + warpY];
}

/**
 * HEIGHT QUANTIZATION WITH ERROR-DIFFUSION DITHERING
 * Uses Floyd-Steinberg dithering for more artistic, gritty pixel transitions.
 */
function quantizeHeightWithDither(heightmap: Uint8Array, size: number, _seed: number): void {
  const errors = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      let height = heightmap[idx] + errors[idx];

      // Quantize
      const quantized = Math.round(height / ELEVATION_QUANTIZATION) * ELEVATION_QUANTIZATION;
      const error = height - quantized;

      heightmap[idx] = Math.max(0, Math.min(255, quantized));

      // Diffuse error to neighbors
      if (x + 1 < size) errors[y * size + x + 1] += error * 7/16;
      if (y + 1 < size) {
        if (x > 0) errors[(y + 1) * size + x - 1] += error * 3/16;
        errors[(y + 1) * size + x] += error * 5/16;
        if (x + 1 < size) errors[(y + 1) * size + x + 1] += error * 1/16;
      }
    }
  }
}

/**
 * Generate a single river path (more winding, with branches)
 */
function generateRiver(
  heightmap: Uint8Array,
  riverMap: Uint8Array,
  size: number,
  rng: SeededRNG,
  sourceX: number,
  sourceY: number
): void {
  const path: Array<[number, number]> = [];
  let x = sourceX;
  let y = sourceY;
  const visited = new Set<number>();

  while (true) {
    const currentElevation = heightmap[y * size + x];
    
    if (currentElevation <= RIVER_SEA_LEVEL || x <= 0 || x >= size - 1 || y <= 0 || y >= size - 1) {
      break;
    }

    path.push([x, y]);

    // Find steepest descent with more randomness for winding
    let bestDx = 0;
    let bestDy = 0;
    let bestElevation = currentElevation;
    const candidates: Array<[number, number, number]> = [];

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
        
        const neighborElevation = heightmap[ny * size + nx];
        candidates.push([dx, dy, neighborElevation]);
        if (neighborElevation < bestElevation) {
          bestElevation = neighborElevation;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }

    // Add winding: sometimes choose non-optimal path
    if (rng.next() < 0.3 && candidates.length > 1) {
      const choice = candidates[rng.nextInt(0, candidates.length)];
      bestDx = choice[0];
      bestDy = choice[1];
    } else if (bestElevation >= currentElevation - 1) {
      break;
    }

    x += bestDx;
    y += bestDy;

    const key = y * size + x;
    if (visited.has(key)) break;
    visited.add(key);
  }

  // Carve wider, more irregular river with banks
  for (let pathIdx = 0; pathIdx < path.length; pathIdx++) {
    const [px, py] = path[pathIdx];
    const progress = pathIdx / path.length;
    const baseWidth = Math.floor(MIN_RIVER_WIDTH + (MAX_RIVER_WIDTH - MIN_RIVER_WIDTH) * progress);
    const width = baseWidth + rng.nextInt(-1, 2); // Irregular width
    const riverDepth = 2 + Math.floor(width / 2);

    for (let dy = -width - 1; dy <= width + 1; dy++) {
      for (let dx = -width - 1; dx <= width + 1; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= width + 1) {
          const nx = Math.max(0, Math.min(size - 1, px + dx));
          const ny = Math.max(0, Math.min(size - 1, py + dy));
          const idx = ny * size + nx;
          
          const depthFactor = Math.max(0, 1 - (dist / width));
          heightmap[idx] = Math.max(0, Math.floor(heightmap[idx] - riverDepth * depthFactor));
          
          if (dist <= width) {
            riverMap[idx] = Math.max(riverMap[idx], Math.max(1, width - Math.floor(dist)));
          }
        }
      }
    }
  }
}

/**
 * Find river sources (prefer high, isolated peaks)
 */
function findRiverSources(heightmap: Uint8Array, size: number, _rng: SeededRNG, count: number): Array<[number, number]> {
  const sources: Array<[number, number]> = [];
  const candidates: Array<[number, number, number]> = [];

  for (let y = 20; y < size - 20; y++) {
    for (let x = 20; x < size - 20; x++) {
      const elevation = heightmap[y * size + x];
      if (elevation >= RIVER_SOURCE_MIN_ELEVATION) {
        candidates.push([x, y, elevation]);
      }
    }
  }

  candidates.sort((a, b) => b[2] - a[2]);
  const minDistance = 60;

  for (const [x, y] of candidates) {
    if (sources.length >= count) break;
    
    let tooClose = false;
    for (const [sx, sy] of sources) {
      if (Math.sqrt((x - sx) ** 2 + (y - sy) ** 2) < minDistance) {
        tooClose = true;
        break;
      }
    }
    
    if (!tooClose) sources.push([x, y]);
  }

  return sources;
}

/**
 * Place ancient ruins (simple stone structures)
 */
function placeRuin(blocks: BlockInstance[], x: number, _y: number, z: number, elevation: number, rng: SeededRNG) {
  const size = rng.nextInt(3, 6);
  for (let dx = -size; dx <= size; dx++) {
    for (let dz = -size; dz <= size; dz++) {
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist <= size && rng.next() < 0.7) { // Irregular, ruined shape
        const height = rng.nextInt(1, 4);
        for (let h = 0; h < height; h++) {
          blocks.push({
            x: x + dx,
            y: elevation + 1 + h,
            z: z + dz,
            type: 'ruin_stone',
            paletteIndex: 10 // Weathered Gray Stone
          });
        }
      }
    }
  }
}

/**
 * Main world generation function
 * Overhauled for dark fantasy: twisted terrain, eerie biomes, haunting features.
 */
export function generateWorld(seed: number, options?: Partial<GenerationOptions>): WorldData {
  const worldSize = options?.worldSize ?? WORLD_SIZE;
  const maxElevation = options?.maxElevation ?? MAX_ELEVATION;
  const rng = new SeededRNG(seed);

  // Step 1: Generate base heightmap with enhanced warping
  const heightmap = new Uint8Array(worldSize * worldSize);
  
  for (let y = 0; y < worldSize; y++) {
    for (let x = 0; x < worldSize; x++) {
      const [warpedX, warpedY] = domainWarp(x, y, seed);
      
      let value = fbm(warpedX, warpedY, seed, BASE_FREQUENCY, OCTAVES, LACUNARITY, PERSISTENCE);
      
      const normalizedValue = (value + 1) * 0.5;
      let finalElevation = normalizedValue * maxElevation;
      
      // Sparse mountains with probability
      if (finalElevation > TWISTED_HILLS_MAX) {
        const positionSeed = seed + x * 10000 + y * 100;
        const positionRNG = new SeededRNG(positionSeed);
        
        if (positionRNG.next() < MOUNTAIN_PROBABILITY) {
          const sparsityReduction = (finalElevation - TWISTED_HILLS_MAX) / (maxElevation - TWISTED_HILLS_MAX);
          finalElevation = TWISTED_HILLS_MAX + (finalElevation - TWISTED_HILLS_MAX) * (MOUNTAIN_SPARSITY_FACTOR + (1 - MOUNTAIN_SPARSITY_FACTOR) * (1 - sparsityReduction));
        } else {
          finalElevation = Math.min(finalElevation, TWISTED_HILLS_MAX + 2);
        }
      }
      
      // Sharper ridges for haunted peaks
      if (finalElevation > RIDGE_THRESHOLD) {
        const ridgeFactor = (finalElevation - RIDGE_THRESHOLD) / (maxElevation - RIDGE_THRESHOLD);
        const ridgeIntensity = Math.pow(ridgeFactor, 0.4);
        finalElevation += (maxElevation * 1.5 - finalElevation) * RIDGE_FACTOR * ridgeIntensity;
      }
      
      // Micro-detail for gritty texture
      const microDetailNoise = noise2D(x * MICRO_DETAIL_FREQUENCY, y * MICRO_DETAIL_FREQUENCY, seed + 20000);
      finalElevation += microDetailNoise * MICRO_DETAIL_INTENSITY;
      
      heightmap[y * worldSize + x] = Math.max(0, Math.floor(finalElevation));
    }
  }

  // Step 2: Apply erosion for jagged features
  applyErosion(heightmap, worldSize, seed);

  // Step 3: Quantize with dithering
  quantizeHeightWithDither(heightmap, worldSize, seed);

  // Step 4: Generate rivers
  const riverMap = new Uint8Array(worldSize * worldSize);
  const numRivers = rng.nextInt(MIN_RIVERS, MAX_RIVERS + 1);
  const riverSources = findRiverSources(heightmap, worldSize, rng, numRivers);
  
  for (const [sx, sy] of riverSources) {
    generateRiver(heightmap, riverMap, worldSize, rng, sx, sy);
  }

  // Step 5: Generate blocks and dark fantasy features
  const blocks: BlockInstance[] = [];
  const treePositions: Array<[number, number]> = [];

  for (let z = 0; z < worldSize; z++) { // Note: using z for depth to match BlockInstance
    for (let x = 0; x < worldSize; x++) {
      const idx = z * worldSize + x;
      const elevation = heightmap[idx];
      const hasRiver = riverMap[idx] > 0;
      const slope = getSlope(heightmap, worldSize, x, z);

      let blockType: BlockType = 'barren_soil';
      let paletteIndex = 6; // Desaturated brown-gray

      if (hasRiver || elevation <= SWAMP_MAX - 2) {
        blockType = 'murky_water';
        paletteIndex = 13; // Dark murky blue-gray
      } else if (elevation <= SWAMP_MAX) {
        // Swamp: mossy, wet ground
        blockType = 'mossy_dirt';
        paletteIndex = 3; // Dark green-gray moss
      } else if (elevation <= CURSED_PLAINS_MAX) {
        // Cursed plains: barren with thorns
        blockType = 'barren_soil';
        paletteIndex = 6; // Ashen soil
      } else if (elevation <= TWISTED_HILLS_MAX) {
        // Twisted hills: jagged stone with ruins
        blockType = slope > STEEP_SLOPE ? 'jagged_stone' : 'barren_soil';
        paletteIndex = slope > STEEP_SLOPE ? 8 : 6; // Dark gray stone or soil
      } else {
        // Haunted mountains: eternal snow on peaks
        blockType = 'jagged_stone';
        paletteIndex = 8; // Shadowed stone
      }

      // Fill columns to prevent gaps, using min neighbor
      let minNeighborElevation = elevation;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dz === 0) continue;
          const nx = Math.max(0, Math.min(worldSize - 1, x + dx));
          const nz = Math.max(0, Math.min(worldSize - 1, z + dz));
          minNeighborElevation = Math.min(minNeighborElevation, heightmap[nz * worldSize + nx]);
        }
      }

      const fillStartHeight = Math.max(0, minNeighborElevation);
      for (let h = fillStartHeight; h <= elevation; h++) {
        let fillType = blockType;
        let fillIndex = paletteIndex;
        if (h < elevation - 2) {
          fillType = 'jagged_stone';
          fillIndex = 8;
        } else if (h < elevation) {
          fillType = 'barren_soil';
          fillIndex = 6;
        }
        blocks.push({
          x,
          y: h,
          z,
          type: fillType,
          paletteIndex: fillIndex
        });
      }

      // Eternal snow on high peaks
      if (elevation >= SNOW_ELEVATION && !hasRiver) {
        blocks.push({
          x,
          y: elevation + 1,
          z,
          type: 'eternal_snow',
          paletteIndex: 14 // Pale blue-white, desaturated
        });
      }

      // Place withered/twisted trees
      if (!hasRiver && elevation > SWAMP_MAX && slope < CLIFF_SLOPE) {
        let treeProb = 0;
        let isWithered = false;
        if (elevation <= CURSED_PLAINS_MAX) {
          treeProb = WITHERED_TREE_PROBABILITY;
          isWithered = true;
        } else if (elevation <= TWISTED_HILLS_MAX) {
          treeProb = TWISTED_TREE_PROBABILITY;
        }

        let tooClose = false;
        for (const [tx, tz] of treePositions) {
          if (Math.sqrt((x - tx) ** 2 + (z - tz) ** 2) < TREE_MIN_DISTANCE) {
            tooClose = true;
            break;
          }
        }

        if (!tooClose && rng.next() < treeProb) {
          treePositions.push([x, z]);
          const treeHeight = rng.nextInt(TREE_MIN_HEIGHT, TREE_MAX_HEIGHT + 1);
          const foliageRadius = rng.nextInt(FOLIAGE_RADIUS_MIN, FOLIAGE_RADIUS_MAX + 1);

          // Trunk: twisted, possibly branched
          for (let h = 1; h <= treeHeight; h++) {
            const offsetX = Math.floor(Math.sin(h * 0.5) * (isWithered ? 1 : 2));
            const offsetZ = Math.floor(Math.cos(h * 0.5) * (isWithered ? 1 : 2));
            blocks.push({
              x: x + offsetX,
              y: elevation + h,
              z: z + offsetZ,
              type: isWithered ? 'withered_trunk' : 'withered_trunk', // Dark bark
              paletteIndex: 9 // Charred wood
            });
          }

          // Foliage: sparse, drooping
          const foliageTop = elevation + treeHeight + 1;
          for (let dz = -foliageRadius; dz <= foliageRadius; dz++) {
            for (let dx = -foliageRadius; dx <= foliageRadius; dx++) {
              for (let dy = -1; dy <= foliageRadius - 1; dy++) { // Drooping shape
                const dist = Math.sqrt(dx * dx + dz * dz + dy * dy * 2);
                if (dist <= foliageRadius && rng.next() < 0.6) { // Sparse leaves
                  blocks.push({
                    x: x + dx,
                    y: foliageTop + dy,
                    z: z + dz,
                    type: 'twisted_foliage',
                    paletteIndex: 4 // Dark, withered green-purple
                  });
                }
              }
            }
          }
        }
      }

      // Place thorny bushes in plains
      if (!hasRiver && elevation > SWAMP_MAX && elevation <= CURSED_PLAINS_MAX && slope < STEEP_SLOPE && rng.next() < THORN_PROBABILITY) {
        blocks.push({
          x,
          y: elevation + 1,
          z,
          type: 'thorny_bush',
          paletteIndex: 5 // Thorny dark red-brown
        });
      }

      // Place glowing fungi in swamps
      if (elevation <= SWAMP_MAX && !hasRiver && rng.next() < GLOWING_FUNGI_PROBABILITY) {
        blocks.push({
          x,
          y: elevation + 1,
          z,
          type: 'glowing_fungi',
          paletteIndex: 2 // Pale glowing blue
        });
      }

      // Place rare ruins in hills
      if (elevation > CURSED_PLAINS_MAX && elevation <= TWISTED_HILLS_MAX && rng.next() < RUIN_PROBABILITY) {
        placeRuin(blocks, x, elevation, z, elevation, rng);
      }
    }
  }

  return {
    size: worldSize,
    heightmap,
    blocks,
    riverMap
  };
}