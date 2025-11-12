/**
 * Palette-based shader for indexed color rendering
 * Uses a palette texture and color index attribute
 */

import * as THREE from 'three';

// Exereus color palette (exact hex values)
export const PALETTE = {
  // Grass/Vegetation
  grass: '#6B8B59',           // Old Meadow
  grassLight: '#A8B374',      // Sunbaked Grass
  moss: '#4F6545',            // Shadowed Moss
  pine: '#3F553A',            // Ancient Pine
  leaf: '#C7A76E',            // Golden Leaf
  
  // Flowers
  lavender: '#B39AC2',        // Wildlavender
  marigold: '#E3C77A',        // Pale Marigold
  pink: '#C48B8B',            // Heather Pink
  
  // Terrain
  clay: '#C2A37A',            // Soft Clay
  granite: '#7A7163',         // Weathered Granite
  ash: '#A09A8A',             // Ash Grey
  slate: '#4A4842',           // Deep Slate
  iron: '#5C5452',            // Iron Vein
  ironDark: '#4B4B4B',        // Ashen Iron
  
  // Wood
  bark: '#5A4733',            // Oak Bark
  
  // Water
  water: '#7D9FB1',           // Stillwater Blue
  waterLight: '#C3D6D8',      // Mistlight
  waterDark: '#54667C',       // Twilight Blue
  
  // Accents
  gold: '#E8C170',            // Candlelight Gold
  
  // Snow
  snow: '#E8E8E8'             // Snow (light grey-white, close to Mistlight but whiter)
};

// Convert hex to RGB
function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return [0, 0, 0];
  return [
    parseInt(result[1], 16) / 255,
    parseInt(result[2], 16) / 255,
    parseInt(result[3], 16) / 255
  ];
}

// Create palette texture (4x4 grid = 16 colors)
export function createPaletteTexture(): THREE.DataTexture {
  const paletteColors = [
    PALETTE.grass,        // 0: Old Meadow
    PALETTE.grassLight,   // 1: Sunbaked Grass
    PALETTE.moss,         // 2: Shadowed Moss
    PALETTE.lavender,     // 3: Wildlavender
    PALETTE.marigold,     // 4: Pale Marigold
    PALETTE.pink,         // 5: Heather Pink
    PALETTE.clay,         // 6: Soft Clay
    PALETTE.granite,      // 7: Weathered Granite
    PALETTE.ash,          // 8: Ash Grey
    PALETTE.slate,        // 9: Deep Slate
    PALETTE.iron,         // 10: Iron Vein
    PALETTE.bark,         // 11: Oak Bark
    PALETTE.pine,         // 12: Ancient Pine
    PALETTE.leaf,         // 13: Golden Leaf
    PALETTE.water,        // 14: Stillwater Blue
    PALETTE.snow          // 15: Snow (replaces Mistlight for snow blocks)
  ];

  const size = 4;
  const data = new Uint8Array(size * size * 3);

  for (let i = 0; i < paletteColors.length; i++) {
    const rgb = hexToRgb(paletteColors[i]);
    const idx = i * 3;
    data[idx] = Math.floor(rgb[0] * 255);
    data[idx + 1] = Math.floor(rgb[1] * 255);
    data[idx + 2] = Math.floor(rgb[2] * 255);
  }

  // Fill remaining slots with black
  for (let i = paletteColors.length; i < size * size; i++) {
    const idx = i * 3;
    data[idx] = 0;
    data[idx + 1] = 0;
    data[idx + 2] = 0;
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBFormat);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  return texture;
}

// Vertex shader for palette-based rendering
export const paletteVertexShader = `
  attribute float colorIndex;
  varying float vColorIndex;

  void main() {
    vColorIndex = colorIndex;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Fragment shader for palette lookup
export const paletteFragmentShader = `
  uniform sampler2D paletteTexture;
  varying float vColorIndex;

  void main() {
    // Convert color index to UV coordinates (4x4 grid)
    float index = floor(vColorIndex);
    float u = mod(index, 4.0) / 4.0 + 0.125; // Center of each cell (0.125 = 0.5/4)
    float v = floor(index / 4.0) / 4.0 + 0.125;
    
    vec3 color = texture2D(paletteTexture, vec2(u, v)).rgb;
    gl_FragColor = vec4(color, 1.0);
  }
`;

// Alternative: Simple vertex color shader (no texture lookup needed)
export const vertexColorShader = {
  vertexShader: `
    varying vec3 vColor;
    attribute vec3 color;

    void main() {
      vColor = color;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;

    void main() {
      gl_FragColor = vec4(vColor, 1.0);
    }
  `
};

