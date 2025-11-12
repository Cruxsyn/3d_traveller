/**
 * FIXED: Jump works while standing still (even under blocks/trees)
 * First press = jump. No spam needed.
 * Everything else unchanged (rotation, movement, gravity, capsule model)
 */

import { useRef, useEffect, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WorldData } from '../generator/worldGen';

interface CharacterProps {
  worldData: WorldData;
  onPositionChange?: (position: THREE.Vector3) => void;
}

const MOVE_SPEED = 10;
const JUMP_FORCE = 30;

// === Physics tuning ===
const GRAVITY = -98;
const TERMINAL_VELOCITY = -150;
const CHARACTER_HEIGHT = 2;
const CHARACTER_RADIUS = 0.4;

const RAY_STEP = 0.08;
const VERT_STEP = 0.02;
const STEP_HEIGHT = 0.6;
const HEADROOM = 0.15;
const GROUND_SNAP = 0.5;
const WALL_NUDGE = 0.06;

// Jump QoL — made more reliable
const COYOTE_TIME = 0.15;   // was 0.12
const JUMP_BUFFER = 0.15;   // Increased to be more forgiving

export function Character({ worldData, onPositionChange }: CharacterProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const velocityRef = useRef(new THREE.Vector3(0, 0, 0));
  const [keys, setKeys] = useState<Set<string>>(new Set());
  const isOnGroundRef = useRef(false);
  const coyoteRef = useRef(0);
  const jumpBufferRef = useRef(0);
  const justJumpedRef = useRef(false);

  const centerOffset = worldData.size * 0.5;
  const halfHeight = CHARACTER_HEIGHT * 0.5;

  const solidBlocksSet = useMemo(() => {
    const set = new Set<string>();
    for (const block of worldData.blocks) {
      if (block.type !== 'murky_water' && block.type !== 'stagnant_river') {
        set.add(`${block.x},${block.y},${block.z}`);
      }
    }
    return set;
  }, [worldData.blocks]);

  const hasBlockAt = (x: number, y: number, z: number): boolean => {
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    if (bx < 0 || bx >= worldData.size || bz < 0 || bz >= worldData.size || by < 0) return false;
    return solidBlocksSet.has(`${bx},${by},${bz}`);
  };

  const getHeightAt = (x: number, z: number): number => {
    const bx = Math.floor(x), bz = Math.floor(z);
    if (bx < 0 || bx >= worldData.size || bz < 0 || bz >= worldData.size) return 0;
    return worldData.heightmap[bz * worldData.size + bx];
  };

  const circleHitsBlock = (
    cx: number, cz: number, radius: number,
    charBottom: number, charTop: number,
    blockX: number, blockY: number, blockZ: number
  ): boolean => {
    const bMinX = blockX - 0.5, bMaxX = blockX + 0.5;
    const bMinZ = blockZ - 0.5, bMaxZ = blockZ + 0.5;
    const bMinY = blockY, bMaxY = blockY + 1;

    if (!(charTop > bMinY && charBottom < bMaxY)) return false;

    const clampedX = Math.max(bMinX, Math.min(cx, bMaxX));
    const clampedZ = Math.max(bMinZ, Math.min(cz, bMaxZ));
    const dx = cx - clampedX;
    const dz = cz - clampedZ;
    return (dx * dx + dz * dz) <= (radius * radius);
  };

  const isPositionFree = (cxScene: number, cy: number, czScene: number): boolean => {
    const cx = cxScene + centerOffset;
    const cz = czScene + centerOffset;
    const charBottom = cy - halfHeight;
    const charTop = cy + halfHeight;

    const bx = Math.floor(cx);
    const bz = Math.floor(cz);
    const rTiles = Math.ceil(CHARACTER_RADIUS + 0.5);

    for (let by = Math.floor(charBottom); by <= Math.floor(charTop); by++) {
      for (let dx = -rTiles; dx <= rTiles; dx++) {
        for (let dz = -rTiles; dz <= rTiles; dz++) {
          const testX = bx + dx;
          const testZ = bz + dz;
          if (!hasBlockAt(testX, by, testZ)) continue;

          const blockSceneX = testX - centerOffset;
          const blockSceneZ = testZ - centerOffset;

          if (circleHitsBlock(cxScene, czScene, CHARACTER_RADIUS, charBottom, charTop, blockSceneX, by, blockSceneZ)) {
            return false;
          }
        }
      }
    }
    return true;
  };

  const isGroundBlockDirectlyBelow = (xScene: number, y: number, zScene: number): boolean => {
    const wx = xScene + centerOffset;
    const wz = zScene + centerOffset;
    const bx = Math.floor(wx);
    const bz = Math.floor(wz);
    const feetY = y - halfHeight;
    const by = Math.floor(feetY - 0.1);
    return hasBlockAt(bx, by, bz);
  };

  const hasHeadroomAt = (xScene: number, y: number, zScene: number, extra = 0.15): boolean => {
    return isPositionFree(xScene, y + CHARACTER_HEIGHT + extra, zScene);
  };

  const isTouchingWallXZ = (xScene: number, y: number, zScene: number): { nx: number, nz: number } | null => {
    const wx = xScene + centerOffset;
    const wz = zScene + centerOffset;
    const bx = Math.floor(wx);
    const bz = Math.floor(wz);

    const dirs = [
      { nx: -1, nz: 0 }, { nx: 1, nz: 0 },
      { nx: 0, nz: -1 }, { nx: 0, nz: 1 },
    ];

    for (const d of dirs) {
      const testX = bx + d.nx;
      const testZ = bz + d.nz;
      for (let by = Math.floor(y - halfHeight + 0.25); by <= Math.floor(y + halfHeight - 0.25); by++) {
        if (hasBlockAt(testX, by, testZ)) {
          const blockSceneX = testX - centerOffset;
          const blockSceneZ = testZ - centerOffset;
          const hit = circleHitsBlock(xScene, zScene, CHARACTER_RADIUS, y - halfHeight, y + halfHeight, blockSceneX, by, blockSceneZ);
          if (hit) return d;
        }
      }
    }
    return null;
  };

  const sweepHorizontal = (start: THREE.Vector3, target: THREE.Vector3): THREE.Vector3 => {
    const result = start.clone();
    const move = new THREE.Vector3(target.x - start.x, 0, target.z - start.z);
    const distance = move.length();
    if (distance < 1e-6) return result;

    const dir = move.clone().normalize();
    let traveled = 0;
    let cy = start.y;

    while (traveled <= distance + 1e-6) {
      const sampleX = start.x + dir.x * traveled;
      const sampleZ = start.z + dir.z * traveled;

      if (isPositionFree(sampleX, cy, sampleZ)) {
        result.set(sampleX, cy, sampleZ);
        traveled += RAY_STEP;
        continue;
      }

      let stepped = false;
      const stepIncrements = Math.max(2, Math.ceil(STEP_HEIGHT / VERT_STEP));
      for (let i = 1; i <= stepIncrements; i++) {
        const tryY = cy + i * (STEP_HEIGHT / stepIncrements);
        if (isPositionFree(sampleX, tryY, sampleZ) && isPositionFree(sampleX, tryY + HEADROOM, sampleZ)) {
          cy = tryY;
          result.set(sampleX, cy, sampleZ);
          stepped = true;
          break;
        }
      }
      if (stepped) {
        traveled += RAY_STEP;
        continue;
      }
      break;
    }
    return result;
  };

  const sweepVertical = (startY: number, velY: number, dt: number, xScene: number, zScene: number): { y: number; hitGround: boolean } => {
    const targetY = startY + velY * dt;
    const dir = Math.sign(targetY - startY);
    const distance = Math.abs(targetY - startY);
    let y = startY;
    let traveled = 0;
    let hitGround = false;

    while (traveled <= distance + 1e-6) {
      const sampleY = startY + dir * traveled;
      if (isPositionFree(xScene, sampleY, zScene)) {
        y = sampleY;
        traveled += VERT_STEP;
      } else {
        y = sampleY - dir * 0.001;
        if (dir < 0) hitGround = true;
        break;
      }
    }

    if (dir < 0) {
      const wx = xScene + centerOffset;
      const wz = zScene + centerOffset;
      const ground = getHeightAt(wx, wz);
      const feetY = y - halfHeight;
      if (feetY <= ground + 0.01) {
        y = ground + halfHeight;
        hitGround = true;
      }
    }

    return { y, hitGround };
  };

  const snapToGround = (pos: THREE.Vector3) => {
    const wx = pos.x + centerOffset;
    const wz = pos.z + centerOffset;
    const ground = getHeightAt(wx, wz);
    const feet = pos.y - halfHeight;

    if (feet >= ground - 0.01 && feet <= ground + GROUND_SNAP) {
      const candidateY = ground + halfHeight;
      if (isPositionFree(pos.x, candidateY, pos.z)) {
        pos.y = candidateY;
        velocityRef.current.y = 0;
        isOnGroundRef.current = true;
        coyoteRef.current = COYOTE_TIME;
      }
    }
  };

  const findSafeSpawnHeight = (x: number, z: number, startHeight: number): number => {
    for (let y = startHeight; y < startHeight + 30; y++) {
      if (isPositionFree(x - centerOffset, y, z - centerOffset)) return y;
    }
    return startHeight + 5;
  };

  useEffect(() => {
    if (!meshRef.current) return;
    const centerX = centerOffset;
    const centerZ = centerOffset;
    const groundHeight = getHeightAt(centerX, centerZ);
    const baseSpawn = groundHeight + CHARACTER_HEIGHT + 2;
    const safeY = findSafeSpawnHeight(centerX, centerZ, baseSpawn);
    meshRef.current.position.set(0, safeY, 0);
    velocityRef.current.set(0, 0, 0);
    isOnGroundRef.current = false;
  }, [worldData, centerOffset]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' '].includes(k)) e.preventDefault();
      setKeys(prev => new Set(prev).add(k));
      if (k === ' ') jumpBufferRef.current = JUMP_BUFFER;
    };
    const up = (e: KeyboardEvent) => {
      setKeys(prev => {
        const next = new Set(prev);
        next.delete(e.key.toLowerCase());
        return next;
      });
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useFrame((_state, delta) => {
    if (!meshRef.current) return;

    const dt = Math.min(delta, 0.05);
    coyoteRef.current = Math.max(0, coyoteRef.current - dt);
    jumpBufferRef.current = Math.max(0, jumpBufferRef.current - dt);

    const pos = meshRef.current.position.clone();

    const move = new THREE.Vector3(
      (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0),
      0,
      (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0)
    );
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(MOVE_SPEED * dt);

    velocityRef.current.x = move.x;
    velocityRef.current.z = move.z;

    velocityRef.current.y += GRAVITY * dt;
    velocityRef.current.y = Math.max(TERMINAL_VELOCITY, velocityRef.current.y);

    // === FIXED JUMP: works while standing still ===
    // Check ground status BEFORE horizontal sweep using current position
    const wantJump = jumpBufferRef.current > 0;
    
    // Simple and direct ground check - if there's a block below, we can jump
    const feetY = pos.y - halfHeight;
    const wx = pos.x + centerOffset;
    const wz = pos.z + centerOffset;
    const bx = Math.floor(wx);
    const bz = Math.floor(wz);
    const by = Math.floor(feetY - 0.2); // Check a bit below feet
    const hasBlockBelow = hasBlockAt(bx, by, bz);
    
    // Also check heightmap ground
    const groundHeight = getHeightAt(wx, wz);
    const isOnGroundByHeight = feetY <= groundHeight + 0.3 && feetY >= groundHeight - 0.2;
    
    // Combine all ground checks - be very permissive
    const isActuallyOnGround = isOnGroundRef.current || 
      hasBlockBelow ||
      isGroundBlockDirectlyBelow(pos.x, pos.y, pos.z) ||
      isOnGroundByHeight ||
      (Math.abs(velocityRef.current.y) < 3 && velocityRef.current.y <= 0);
    
    // KEY FIX: If jump is requested and we're not already jumping upward, allow it
    // This handles standing still case where ground detection might be imperfect
    const isNotAlreadyJumping = velocityRef.current.y < 10; // Not already in strong upward motion (more lenient for standing still)
    const canJumpFromRequest = wantJump && isNotAlreadyJumping;
    const canJump = isActuallyOnGround || coyoteRef.current > 0 || canJumpFromRequest;
    
    // When on ground or jump requested while not already jumping, always allow jump
    const hasClearPathUp = (isActuallyOnGround || canJumpFromRequest) ? true : velocityRef.current.y > -5;

    // Debug logging when jump is requested
    if (wantJump) {
      console.log('JUMP DEBUG:', {
        wantJump,
        jumpBuffer: jumpBufferRef.current,
        velocityY: velocityRef.current.y,
        isOnGroundRef: isOnGroundRef.current,
        hasBlockBelow,
        isGroundBlockDirectlyBelow: isGroundBlockDirectlyBelow(pos.x, pos.y, pos.z),
        isOnGroundByHeight,
        isActuallyOnGround,
        isNotAlreadyJumping,
        canJumpFromRequest,
        coyoteTime: coyoteRef.current,
        canJump,
        hasClearPathUp,
        willJump: wantJump && canJump && hasClearPathUp
      });
    }

    if (wantJump && canJump && hasClearPathUp) {
      console.log('JUMP EXECUTED!');
      velocityRef.current.y = JUMP_FORCE;
      isOnGroundRef.current = false;
      coyoteRef.current = 0;
      jumpBufferRef.current = 0;
      justJumpedRef.current = true; // Mark that we just jumped
    } else if (wantJump) {
      console.log('JUMP BLOCKED - missing:', {
        wantJump,
        canJump,
        hasClearPathUp
      });
    }

    const horizTarget = pos.clone().add(new THREE.Vector3(velocityRef.current.x, 0, velocityRef.current.z));
    const afterHoriz = sweepHorizontal(pos, horizTarget);
    
    // Handle wall nudging after horizontal sweep (if we just jumped)
    if (velocityRef.current.y > JUMP_FORCE * 0.5) {
      const wall = isTouchingWallXZ(afterHoriz.x, afterHoriz.y, afterHoriz.z);
      if (wall) {
        const nudged = afterHoriz.clone().add(new THREE.Vector3(wall.nx * WALL_NUDGE, 0, wall.nz * WALL_NUDGE));
        if (isPositionFree(nudged.x, nudged.y, nudged.z)) {
          afterHoriz.copy(nudged);
        }
      }
    }

    const { y: newY, hitGround } = sweepVertical(afterHoriz.y, velocityRef.current.y, dt, afterHoriz.x, afterHoriz.z);
    let finalPos = new THREE.Vector3(afterHoriz.x, newY, afterHoriz.z);

    // === EXTRA GROUND SAFETY ===
    // Don't reset velocity if we just jumped and are moving upward
    const isMovingUpward = velocityRef.current.y > 0;
    const shouldIgnoreGround = justJumpedRef.current && isMovingUpward;
    
    if (!shouldIgnoreGround && (hitGround || isGroundBlockDirectlyBelow(finalPos.x, finalPos.y, finalPos.z) || Math.abs(velocityRef.current.y) < 1)) {
      velocityRef.current.y = 0;
      isOnGroundRef.current = true;
      coyoteRef.current = COYOTE_TIME;
      snapToGround(finalPos);
    } else {
      isOnGroundRef.current = false;
      snapToGround(finalPos);
    }
    
    // Reset jump flag after processing
    if (justJumpedRef.current) {
      justJumpedRef.current = false;
    }

    meshRef.current.position.copy(finalPos);

    if (onPositionChange) {
      const worldPos = new THREE.Vector3();
      meshRef.current.getWorldPosition(worldPos);
      onPositionChange(worldPos);
    }
  });

  return (
    <mesh ref={meshRef} castShadow receiveShadow>
      <capsuleGeometry args={[CHARACTER_RADIUS, CHARACTER_HEIGHT - CHARACTER_RADIUS * 2, 16, 32]} />
      <meshStandardMaterial color="#ff6b6b" emissive="#ff0000" emissiveIntensity={0.3} />
    </mesh>
  );
}