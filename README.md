# Exereus World Generator

A deterministic, seeded 3D isometric voxel world generator built with React and react-three-fiber. Generates Minecraft-style blocky environments with mountains, rivers, grasslands, trees, and flowers using the Exereus color palette.

## Features

- **Deterministic Generation**: Same seed always produces identical worlds
- **Isometric View**: Classic isometric camera with orthographic projection
- **Optimized Rendering**: Uses instanced meshes for minimal draw calls
- **Complete Terrain**: Heightmaps, rivers, biomes, vegetation placement
- **Exereus Palette**: All colors use the provided Exereus color palette

## Installation

```bash
npm install
```

## Running

```bash
npm run start
# or
npm run dev
```

The application will start on `http://localhost:3000` (or the port specified by Vite).

## Usage

1. **Seed Input**: Enter a numeric seed to generate a world. The same seed always produces the same world.
2. **Regenerate**: Click "Regenerate" to generate a new world with a different seed.
3. **Screenshot**: Click "Screenshot" to save the current view as a PNG image.
4. **Camera Controls**: 
   - Mouse drag to orbit
   - Scroll to zoom
   - Pan to move the view

## Example Seeds

- `12345`: One wide river from NW highlands to south shore, scattered pines on slopes
- `8675309`: Two narrower rivers, pronounced central mountain peak at approx (128, 180)

## World Generation Parameters

- **World Size**: 256 × 256 blocks (configurable)
- **Height Range**: 0-36 blocks
- **Rivers**: 1-3 per seed, deterministic paths
- **Biomes**: Shore (0-3), Plains (4-12), Hills (13-20), Mountains (21-36)
- **Vegetation**: Trees (3-7 blocks tall) and flowers placed based on terrain conditions

## Technical Details

### WebGPU Support

The renderer will attempt to use WebGPU if available, falling back to WebGL otherwise. The code includes a WebGPU adapter check but uses the standard Canvas renderer for maximum compatibility.

### Performance

- Uses `InstancedMesh` for all block types
- Face culling: only visible faces are rendered
- Optimized for large worlds (256×256 blocks)

### Color Palette

All colors are derived from the Exereus palette:
- **Grass**: Old Meadow (#6B8B59), Sunbaked Grass (#A8B374)
- **Terrain**: Soft Clay (#C2A37A), Deep Slate (#4A4842)
- **Water**: Stillwater Blue (#7D9FB1), Mistlight (#C3D6D8)
- **Vegetation**: Ancient Pine (#3F553A), Golden Leaf (#C7A76E)
- And more...

## Project Structure

```
src/
  generator/
    noise.ts          # Seeded Simplex noise implementation
    worldGen.ts       # World generation logic
  components/
    WorldScene.tsx    # R3F component for rendering world
    IsometricCamera.tsx # Isometric camera setup
  shaders/
    paletteShader.ts  # Palette-based shader code
  App.tsx            # Main application component
  main.tsx           # React entry point
```

## Development

The project uses:
- **React 18** for UI
- **react-three-fiber** for 3D rendering
- **Three.js** for WebGL/WebGPU
- **TypeScript** for type safety
- **Vite** for build tooling

## License

MIT

