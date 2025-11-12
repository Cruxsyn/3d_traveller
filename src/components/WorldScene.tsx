/**
 * WorldScene component - renders the generated world using react-three-fiber
 * Uses instanced meshes for performance optimization
 */

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WorldData, BlockType } from '../generator/worldGen';
import { createPaletteTexture, PALETTE } from '../shaders/paletteShader';

interface WorldSceneProps {
  worldData: WorldData;
}

// Color mapping for block types (using palette indices)
const BLOCK_COLORS: Record<BlockType, number> = {
  grass: 0,        // Old Meadow
  dirt: 6,         // Soft Clay
  stone: 9,        // Deep Slate
  water: 14,       // Stillwater Blue
  river: 14,       // Stillwater Blue
  flower: 3,       // Wildlavender (default, can vary)
  tree_trunk: 11,  // Oak Bark
  tree_foliage: 0, // Old Meadow (can vary)
  snow: 15         // Snow
};

// Convert hex to THREE.Color
function hexToColor(hex: string): THREE.Color {
  return new THREE.Color(hex);
}

// Create a cube geometry with only visible faces (greedy meshing simplified)
function createBlockGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  return geometry;
}

export function WorldScene({ worldData }: WorldSceneProps) {
  const sceneRef = useRef<THREE.Group>(null);
  const waterRef = useRef<THREE.InstancedMesh>(null);
  const paletteTexture = useMemo(() => createPaletteTexture(), []);

  // Group blocks by type for instancing
  const blockGroups = useMemo(() => {
    const groups: Record<BlockType, Array<{ x: number; y: number; z: number; paletteIndex: number }>> = {
      grass: [],
      dirt: [],
      stone: [],
      water: [],
      river: [],
      flower: [],
      tree_trunk: [],
      tree_foliage: [],
      snow: []
    };

    for (const block of worldData.blocks) {
      groups[block.type].push({
        x: block.x,
        y: block.y,
        z: block.z,
        paletteIndex: block.paletteIndex
      });
    }

    return groups;
  }, [worldData]);

  // Create instanced meshes for each block type
  const instancedMeshes = useMemo(() => {
    const meshes: Record<string, { mesh: THREE.InstancedMesh; material: THREE.MeshBasicMaterial }> = {};

    // Create geometry once
    const blockGeometry = createBlockGeometry();

    // Create materials for each block type
    const materials: Record<BlockType, THREE.MeshBasicMaterial> = {
      grass: new THREE.MeshBasicMaterial({ color: hexToColor(PALETTE.grass) }),
      dirt: new THREE.MeshBasicMaterial({ color: hexToColor(PALETTE.clay) }),
      stone: new THREE.MeshBasicMaterial({ color: hexToColor(PALETTE.slate) }),
      water: new THREE.MeshBasicMaterial({ 
        color: hexToColor(PALETTE.water),
        transparent: true,
        opacity: 0.8
      }),
      river: new THREE.MeshBasicMaterial({ 
        color: hexToColor(PALETTE.water),
        transparent: true,
        opacity: 0.9
      }),
      flower: new THREE.MeshBasicMaterial({ color: hexToColor(PALETTE.lavender) }),
      tree_trunk: new THREE.MeshBasicMaterial({ color: hexToColor(PALETTE.bark) }),
      tree_foliage: new THREE.MeshBasicMaterial({ color: hexToColor(PALETTE.pine) }),
      snow: new THREE.MeshBasicMaterial({ color: hexToColor(PALETTE.snow) })
    };

    // Create instanced meshes
    for (const [type, blocks] of Object.entries(blockGroups)) {
      if (blocks.length === 0) continue;

      const blockType = type as BlockType;
      const instanceCount = blocks.length;
      const mesh = new THREE.InstancedMesh(blockGeometry, materials[blockType], instanceCount);
      
      // Set instance matrices
      const matrix = new THREE.Matrix4();
      const centerOffset = worldData.size * 0.5;

      for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        matrix.makeTranslation(
          block.x - centerOffset,
          block.y,
          block.z - centerOffset
        );
        mesh.setMatrixAt(i, matrix);
      }

      mesh.instanceMatrix.needsUpdate = true;
      meshes[type] = { mesh, material: materials[blockType] };
    }

    return meshes;
  }, [blockGroups, worldData.size]);

  // Animate water (subtle animation)
  useFrame((state) => {
    if (waterRef.current) {
      // Subtle water animation - could add normal map animation here
      const time = state.clock.elapsedTime;
      // For now, just a placeholder for future animation
    }
  });

  // Apply isometric rotation to the entire scene
  const isometricRotation = useMemo(() => {
    // Rotate scene: pitch ~-27.7°, yaw 45°
    const pitch = -Math.PI / 6.5;
    const yaw = Math.PI / 4;
    return new THREE.Euler(pitch, yaw, 0, 'YXZ');
  }, []);

  return (
    <group ref={sceneRef} rotation={isometricRotation}>
      {/* Render all instanced meshes */}
      {Object.entries(instancedMeshes).map(([type, { mesh, material }]) => {
        if (type === 'water' || type === 'river') {
          return (
            <primitive
              key={type}
              ref={type === 'water' ? waterRef : undefined}
              object={mesh}
              material={material}
            />
          );
        }
        return (
          <primitive
            key={type}
            object={mesh}
            material={material}
          />
        );
      })}
      
      {/* Ambient light for visibility */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 20, 10]} intensity={0.4} />
    </group>
  );
}

