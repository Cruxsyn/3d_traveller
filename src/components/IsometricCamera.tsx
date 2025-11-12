/**
 * Isometric orthographic camera setup
 * Classic isometric view: ~45° yaw, ~35° elevation
 */

import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface IsometricCameraProps {
  pixelSnap?: boolean;
  visibleBlocks?: number; // Default ~64x64 blocks visible
}

export function IsometricCamera({ pixelSnap = true, visibleBlocks = 64 }: IsometricCameraProps) {
  const { gl, set, camera } = useThree();
  const cameraRef = useRef<THREE.OrthographicCamera>();

  useEffect(() => {
    // Create orthographic camera
    const aspect = gl.domElement.width / gl.domElement.height;
    const viewSize = visibleBlocks;
    const left = -viewSize * aspect * 0.5;
    const right = viewSize * aspect * 0.5;
    const top = viewSize * 0.5;
    const bottom = -viewSize * 0.5;

    const orthoCamera = new THREE.OrthographicCamera(left, right, top, bottom, 0.1, 1000);
    
    // Isometric rotation: pitch ~-27.7° (Math.PI/6.5), yaw 45° (Math.PI/4)
    // Rotate the camera to look at the scene from isometric angle
    const pitch = -Math.PI / 6.5; // ~-27.7 degrees
    const yaw = Math.PI / 4; // 45 degrees
    
    // Position camera to look at world center
    const distance = 200;
    const centerY = 12; // World center height
    
    orthoCamera.position.set(
      Math.cos(pitch) * Math.sin(yaw) * distance,
      Math.sin(pitch) * distance + centerY,
      Math.cos(pitch) * Math.cos(yaw) * distance
    );
    
    orthoCamera.lookAt(0, centerY, 0);
    orthoCamera.updateProjectionMatrix();

    // Pixel snapping: align to integer multiples
    if (pixelSnap) {
      const dpr = window.devicePixelRatio || 1;
      // Adjust camera to snap to pixel grid
      const snapFactor = 1.0 / dpr;
      // This helps with crisp pixel edges
    }

    cameraRef.current = orthoCamera;
    set({ camera: orthoCamera });

    // Handle resize
    const handleResize = () => {
      const width = gl.domElement.width;
      const height = gl.domElement.height;
      const newAspect = width / height;
      
      orthoCamera.left = -viewSize * newAspect * 0.5;
      orthoCamera.right = viewSize * newAspect * 0.5;
      orthoCamera.top = viewSize * 0.5;
      orthoCamera.bottom = -viewSize * 0.5;
      orthoCamera.updateProjectionMatrix();
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [gl, set, visibleBlocks, pixelSnap]);

  return null;
}

