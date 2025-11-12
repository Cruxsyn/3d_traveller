/**
 * League of Legends style camera controller
 * Camera orbits around character in a plane perpendicular to character's up vector
 * Character movement is world-space (not camera-relative)
 * 
 * CAMERA SYSTEM EXPLANATION:
 * ==========================
 * This is a "top-down/isometric" camera that orbits around the character.
 * Similar to League of Legends - camera rotates but doesn't affect movement direction.
 * 
 * Key Concepts:
 * 1. The camera always looks at the character (target)
 * 2. The camera rotates around the character's "up" vector (transformed from local space)
 * 3. The character is in a rotated group, so its local "up" (0,1,0) is transformed to world space
 * 4. The camera maintains a fixed distance and height in a plane perpendicular to character's up
 * 5. Camera rotation does NOT affect character movement direction
 * 
 * Coordinate System:
 * - Character is in a rotated group with isometric rotation (pitch: -π/6.5, yaw: π/4)
 * - Character's local "up" (0, 1, 0) is transformed to world space for camera calculations
 * - Camera orbits in a plane perpendicular to the character's actual up direction
 * 
 * Camera Position Calculation:
 * 1. Transform character's local up vector to world space using isometric rotation
 * 2. Calculate forward and right vectors in character's local space, transform to world space
 * 3. Create camera offset in plane perpendicular to character's up vector
 * 4. Add height offset along character's up direction
 * 5. Position camera = target + offset
 * 6. Camera always looks at target with character's up as camera's up
 */

import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useRef, useEffect } from 'react';

interface CameraControllerProps {
  targetPosition: React.MutableRefObject<THREE.Vector3>;
}

// Isometric rotation matching the character's parent group
// This is used to calculate the character's actual "up" direction in world space
const ISOMETRIC_ROTATION = new THREE.Euler(-Math.PI / 6.5, Math.PI / 4, 0, 'YXZ');

// ============================================
// CAMERA CONFIGURATION CONSTANTS
// ============================================

const CAMERA_DISTANCE = 15; // How far behind the character the camera sits (in world units) - this is the radius of the circle
const CAMERA_HEIGHT = 8; // How high above the character the camera is positioned (in world units, Y-axis)
const ROTATION_SPEED = 2; // Multiplier for mouse rotation sensitivity
const HEAD_HEIGHT = 1; // Height offset to look at/rotate around the "head" or top of the cube (Y-axis)

export function CameraController({ targetPosition }: CameraControllerProps) {
  // Get the Three.js camera from React Three Fiber context
  const { camera } = useThree();
  
  // ============================================
  // STATE MANAGEMENT
  // ============================================
  
  // Current rotation angle around the character (in radians)
  // 0 = camera behind character looking forward
  // Math.PI/2 = camera to the right of character
  // Math.PI = camera in front of character
  // -Math.PI/2 = camera to the left of character
  const rotationYRef = useRef(0);
  
  // Track if user is currently dragging the mouse
  const isDraggingRef = useRef(false);
  
  // Last mouse X position (for calculating rotation delta)
  const lastMouseXRef = useRef(0);

  // ============================================
  // MOUSE INPUT HANDLING
  // ============================================
  // This section handles left-click-and-drag rotation
  
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) { // Left mouse button (0 = left, 1 = middle, 2 = right)
        isDraggingRef.current = true;
        lastMouseXRef.current = e.clientX; // Store starting mouse X position
      }
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false; // Stop rotation when mouse is released
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingRef.current) {
        // Calculate how much the mouse moved horizontally
        const deltaX = e.clientX - lastMouseXRef.current;
        
        // Convert pixel movement to rotation angle
        // Negative because we want: drag right = rotate right (camera moves right)
        // This makes the camera orbit in the direction you drag
        rotationYRef.current -= deltaX * 0.01 * ROTATION_SPEED;
        
        // Update last position for next frame
        lastMouseXRef.current = e.clientX;
      }
    };

    // Register event listeners
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('mousemove', handleMouseMove);

    // Cleanup: remove listeners when component unmounts
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  // ============================================
  // CAMERA POSITION CALCULATION (Every Frame)
  // ============================================
  // This runs every frame (typically 60 times per second)
  
  useFrame(() => {
    // Safety check: don't update if character position isn't available
    if (!targetPosition.current) return;

    // ============================================
    // STEP 1: Define Character's Up Vector
    // ============================================
    // The character is inside a rotated group, so its local "up" (0, 1, 0) 
    // needs to be transformed to world space using the isometric rotation
    // This defines which axis the camera rotates around
    const localUp = new THREE.Vector3(0, 1, 0);
    const characterUp = localUp.clone().applyEuler(ISOMETRIC_ROTATION).normalize();
    
    // ============================================
    // STEP 2: Get Look Target Position
    // ============================================
    // The character position is already in world space
    // We offset it upward along the character's up vector to look at the "head"
    const lookTarget = targetPosition.current.clone();
    lookTarget.add(characterUp.clone().multiplyScalar(HEAD_HEIGHT));
    
    // ============================================
    // STEP 3: Calculate Camera Position on Circle
    // ============================================
    // We want the camera to orbit around the lookTarget in a plane perpendicular to characterUp
    // First, we need to define two perpendicular vectors in that plane
    
    // Get a forward vector in the character's local space (0, 0, 1) and transform it
    const localForward = new THREE.Vector3(0, 0, 1);
    const characterForward = localForward.clone().applyEuler(ISOMETRIC_ROTATION).normalize();
    
    // Get a right vector in the character's local space (1, 0, 0) and transform it
    const localRight = new THREE.Vector3(1, 0, 0);
    const characterRight = localRight.clone().applyEuler(ISOMETRIC_ROTATION).normalize();
    
    // Calculate the angle for rotation around characterUp
    const angle = rotationYRef.current;
    
    // Create offset in the plane perpendicular to characterUp
    // Use characterForward and characterRight as the basis for the circle
    const offsetInPlane = new THREE.Vector3()
      .addScaledVector(characterRight, CAMERA_DISTANCE * Math.sin(angle))
      .addScaledVector(characterForward, -CAMERA_DISTANCE * Math.cos(angle));
    
    // Add height offset along characterUp direction
    const heightOffset = characterUp.clone().multiplyScalar(CAMERA_HEIGHT);
    
    // Combine both offsets
    const offset = offsetInPlane.add(heightOffset);
    
    // ============================================
    // STEP 4: Calculate Desired Camera Position
    // ============================================
    // Camera position = Look target + Offset
    // This places the camera on a perfect circle around the look target
    const desiredPosition = lookTarget.clone().add(offset);
    
    // ============================================
    // STEP 5: Update Camera Position (Instant or Smooth)
    // ============================================
    // Option 1: Instant positioning (perfect circle, no lag)
    camera.position.copy(desiredPosition);
    
    // Option 2: Smooth positioning (uncomment to use lerp instead)
    // camera.position.lerp(desiredPosition, 0.2);
    
    // ============================================
    // STEP 6: Make Camera Look at Character
    // ============================================
    // The camera should always point at the look target
    camera.lookAt(lookTarget);
    
    // ============================================
    // STEP 7: Set Camera Up Vector
    // ============================================
    // This defines which direction is "up" for the camera
    // It prevents the camera from rolling or tilting
    camera.up.copy(characterUp);
    
    // ============================================
    // STEP 8: Update Camera Matrix
    // ============================================
    // After changing position/rotation, update the camera's internal matrices
    camera.updateProjectionMatrix();
  });

  // This component doesn't render anything visible
  // It just controls the camera
  return null;
}

/**
 * VISUAL DIAGRAM:
 * ===============
 * 
 *        Camera (behind and above)
 *            |
 *            |  CAMERA_HEIGHT (Y-axis)
 *            |
 *        Character (target)
 *            |
 *            |
 *          Ground
 * 
 * Top View (XZ plane, looking down Y-axis):
 * 
 *     Camera
 *        \
 *         \  CAMERA_DISTANCE
 *          \
 *        Character
 * 
 * The camera rotates around the character in a circle (XZ plane - horizontal)
 * The rotation angle (rotationYRef.current) determines where on that circle the camera sits
 * Y-axis is up (standard Three.js), so rotation happens around the Y-axis
 * 
 * Character movement is world-space:
 * - W = +Z (forward)
 * - S = -Z (backward)
 * - A = -X (left)
 * - D = +X (right)
 * Camera rotation does NOT affect these directions
 */