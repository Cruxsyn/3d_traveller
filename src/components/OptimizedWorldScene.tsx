/**
 * Optimized WorldScene with frustum culling and better instancing
 * Reduces draw calls and improves performance for large worlds
 */

import { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { MeshPhongMaterial, MeshStandardMaterial } from 'three/webgpu'; // Add this import for WebGPU-compatible materials
import { useThree } from '@react-three/fiber';
import { WorldData, BlockType } from '../generator/worldGen';
import { PALETTE } from '../shaders/paletteShader';

interface WorldSceneProps {
  worldData: WorldData;
  enableFrustumCulling?: boolean;
  renderDistance?: number;
}

// Convert hex to THREE.Color
function hexToColor(hex: string): THREE.Color {
  return new THREE.Color(hex);
}

// Shared geometry - created once and reused
const sharedBlockGeometry = new THREE.BoxGeometry(1, 1, 1);

// Component to add fog to the scene
function SceneFog() {
  const { scene } = useThree();
  
  useEffect(() => {
    // Dark medieval fog with moss green tint - creates mysterious atmosphere
    // Using FogExp2 for more natural, exponential falloff
    scene.fog = new THREE.FogExp2(hexToColor('#1E2B23'), 0.015);
    
    return () => {
      scene.fog = null;
    };
  }, [scene]);
  
  return null;
}

// Component to set solid background color matching theme
function SolidBackground() {
  const { scene } = useThree();
  
  useEffect(() => {
    // Set solid dark moss green background matching theme
    scene.background = hexToColor('#4B3821');
    
    return () => {
      scene.background = null;
    };
  }, [scene]);
  
  return null;
}

export function OptimizedWorldScene({ 
  worldData, 
  enableFrustumCulling = true,
  renderDistance = 200 
}: WorldSceneProps) {
  const sceneRef = useRef<THREE.Group>(null);

  // Group blocks by type and material (further optimization)
  const blockGroups = useMemo(() => {
    const groups: Record<BlockType, Array<{ x: number; y: number; z: number; paletteIndex: number }>> = {
      mossy_dirt: [],
      barren_soil: [],
      jagged_stone: [],
      murky_water: [],
      stagnant_river: [],
      thorny_bush: [],
      withered_trunk: [],
      twisted_foliage: [],
      glowing_fungi: [],
      eternal_snow: [],
      ruin_stone: []
    };

    const centerOffset = worldData.size * 0.5;
    const centerX = centerOffset;
    const centerZ = centerOffset;

    for (const block of worldData.blocks) {
      // Frustum culling - skip blocks outside render distance
      if (enableFrustumCulling) {
        const dx = block.x - centerX;
        const dz = block.z - centerZ;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist > renderDistance) continue;
      }

      groups[block.type].push({
        x: block.x,
        y: block.y,
        z: block.z,
        paletteIndex: block.paletteIndex
      });
    }

    return groups;
  }, [worldData, enableFrustumCulling, renderDistance]);

  // Create optimized instanced meshes
  const instancedMeshes = useMemo(() => {
    const meshes: Array<{ mesh: THREE.InstancedMesh; material: MeshPhongMaterial }> = [];

    // Shared materials - reuse across instances
    // Switched to MeshStandardNodeMaterial for WebGPU lighting support
    const materials: Record<BlockType, MeshPhongMaterial> = {
      mossy_dirt: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.moss),
        shininess: 0.9,
      }),
      barren_soil: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.clay),
        shininess: 0.9,
      }),
      jagged_stone: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.slate),
        shininess: 0.7,
      }),
      murky_water: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.waterDark),
        transparent: true,
        opacity: 0.8,
        shininess: 0.1,
      }),
      stagnant_river: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.waterDark),
        transparent: true,
        opacity: 0.9,
        shininess: 0.1,
      }),
      thorny_bush: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.pink),
        shininess: 0.8,
      }),
      withered_trunk: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.bark),
        shininess: 0.9,
      }),
      twisted_foliage: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.pine),
        shininess: 0.8,
      }),
      glowing_fungi: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.waterLight),
        emissive: hexToColor(PALETTE.waterLight),
        emissiveIntensity: 0.5,
        shininess: 0.8,
      }),
          eternal_snow: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.snow),
        shininess: 0.9,
      }),
      ruin_stone: new MeshPhongMaterial({ 
        color: hexToColor(PALETTE.granite),
        shininess: 0.8,
      })
    };

    const centerOffset = worldData.size * 0.5;
    const matrix = new THREE.Matrix4();

    // Create instanced meshes - batch by type
    for (const [type, blocks] of Object.entries(blockGroups)) {
      if (blocks.length === 0) continue;

      const blockType = type as BlockType;
      const instanceCount = blocks.length;
      
      // Limit instance count per mesh (WebGL limit is typically 65535)
      const maxInstances = 65535;
      const batches = Math.ceil(instanceCount / maxInstances);

      for (let batch = 0; batch < batches; batch++) {
        const startIdx = batch * maxInstances;
        const endIdx = Math.min(startIdx + maxInstances, instanceCount);
        const batchSize = endIdx - startIdx;

        const mesh = new THREE.InstancedMesh(
          sharedBlockGeometry, 
          materials[blockType], 
          batchSize
        );

        // Enable shadows for depth perception
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        for (let i = 0; i < batchSize; i++) {
          const block = blocks[startIdx + i];
          matrix.makeTranslation(
            block.x - centerOffset,
            block.y,
            block.z - centerOffset
          );
          mesh.setMatrixAt(i, matrix);
        }

        mesh.instanceMatrix.needsUpdate = true;
        mesh.frustumCulled = enableFrustumCulling;
        meshes.push({ mesh, material: materials[blockType] });
      }
    }

    return meshes;
  }, [blockGroups, worldData.size, enableFrustumCulling]);

  // Apply isometric rotation
  const isometricRotation = useMemo(() => {
    const pitch = -Math.PI / 6.5;
    const yaw = Math.PI / 4;
    return new THREE.Euler(pitch, yaw, 0, 'YXZ');
  }, []);

  return (
    <>
      {/* Solid dark moss green background matching theme */}
      <SolidBackground />
      
      {/* Dark medieval fog with moss green tint */}
      <SceneFog />
      
      <group ref={sceneRef} rotation={isometricRotation}>
        {instancedMeshes.map(({ mesh, material }, idx) => (
          <primitive key={idx} object={mesh} material={material} />
        ))}
        
        {/* Dark ambient light - very low intensity for medieval feel */}
        <ambientLight 
          intensity={0.45} 
          color={hexToColor('#ffffff')}
        />
        
        {/* Main directional light (sun) - dimmed with ethereal gold */}
        <directionalLight 
          position={[10, 20, 10]} 
          intensity={0.5}
          color={hexToColor('#E2C266')}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-200}
          shadow-camera-right={200}
          shadow-camera-top={200}
          shadow-camera-bottom={-200}
          shadow-camera-near={0.5}
          shadow-camera-far={500}
          shadow-bias={-0.0001}
        />
        
        {/* Subtle magical fill light - very dim */}
        <directionalLight 
          position={[-10, 10, -10]} 
          intensity={0.15}
          color={hexToColor('#C4FF91')}
        />
        
        {/* Dim overhead point light for depth */}
        <pointLight 
          position={[0, 3000, 0]} 
          intensity={200000}
          distance={10000}
          decay={2}
          color={hexToColor('#E7D59C')}
        />
      </group>
    </>
  );
}