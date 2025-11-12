/**
 * Main App component with UI controls for world generation
 */

import { useState, useMemo, useRef, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import WebGPURenderer from 'three/src/renderers/webgpu/WebGPURenderer.js';
import { OptimizedWorldScene } from './components/OptimizedWorldScene';
import { Character } from './components/Character';
import { CameraController } from './components/CameraController';
import { PerformanceIndicator } from './components/PerformanceIndicator';
import { HomeScreen } from './components/HomeScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { generateWorld, WorldData } from './generator/worldGen';

// Component to handle screenshots
function ScreenshotHandler() {
  const { gl } = useThree();
  
  // Expose screenshot function to window for button access
  (window as any).__takeScreenshot = () => {
    const canvas = gl.domElement;
    const link = document.createElement('a');
    link.download = `exereus-world-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };
  
  return null;
}

// Component to set up perspective camera
function PerspectiveCameraSetup() {
  const { camera, set } = useThree();
  
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 60;
      camera.near = 0.1;
      camera.far = 1000;
      camera.position.set(0, 20, 30);
      camera.updateProjectionMatrix();
    } else {
      // Create new perspective camera if needed
      const newCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
      newCamera.position.set(0, 20, 30);
      set({ camera: newCamera });
    }
  }, [camera, set]);
  
  return null;
}

function App() {
  const seed = 12345;
  const [isGenerating, setIsGenerating] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [worldData, setWorldData] = useState<WorldData | null>(null);
  const [frameloop, setFrameloop] = useState<'always' | 'never'>('never');
  const characterPositionRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 12, 0));

  // Generate world data (only when game has started)
  useEffect(() => {
    if (!gameStarted) {
      return;
    }

    // Generate world asynchronously to allow loading screen to render
    const generateWorldAsync = async () => {
      // Use requestAnimationFrame to ensure loading screen renders first
      await new Promise(resolve => requestAnimationFrame(resolve));
      await new Promise(resolve => requestAnimationFrame(resolve)); // Double frame to ensure render
      
      // Generate the world
      const data = generateWorld(seed);
      
      // Ensure minimum loading time for better UX (at least 1 second)
      const minLoadTime = 1000;
      const startTime = Date.now();
      
      setWorldData(data);
      
      // Wait for minimum load time if generation was too fast
      const elapsed = Date.now() - startTime;
      if (elapsed < minLoadTime) {
        await new Promise(resolve => setTimeout(resolve, minLoadTime - elapsed));
      }
      
      setIsGenerating(false);
    };

    generateWorldAsync();
  }, [seed, gameStarted]);

  // Isometric rotation matching the world scene
  const isometricRotation = useMemo(() => {
    const pitch = -Math.PI / 6.5;
    const yaw = Math.PI / 4;
    return new THREE.Euler(pitch, yaw, 0, 'YXZ');
  }, []);

  const handleStart = () => {
    // Set loading state immediately for instant transition
    setIsGenerating(true);
    setWorldData(null);
    setGameStarted(true);
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      {/* Home Screen */}
      {!gameStarted && <HomeScreen onStart={handleStart} />}
      
      {/* Loading Screen */}
      {gameStarted && (!worldData || isGenerating) && <LoadingScreen />}
      
      {/* Game Content */}
      {gameStarted && worldData && !isGenerating && (
        <>
          {/* Performance Indicator */}
          <PerformanceIndicator />
          
          {/* Three.js Canvas */}
          <Canvas
            frameloop={frameloop}
            gl={(props) => {
              const canvas = props.canvas as HTMLCanvasElement;
              const renderer = new WebGPURenderer({ 
                canvas,
                antialias: false
              });
              
              renderer.init().then(() => {
                // Set dark medieval background color after initialization
                if ('setClearColor' in renderer) {
                  (renderer as any).setClearColor('#1E2B23', 1);
                }
                console.log('WebGPU initialized');
                setFrameloop('always');
              }).catch(error => {
                console.error('WebGPU init failed:', error);
                // Optionally handle fallback here
              });
              
              return renderer;
            }}
            dpr={window.devicePixelRatio}
            style={{ width: '100%', height: '100%' }}
            shadows
          >
            {/* Use perspective camera for third-person view */}
            <PerspectiveCameraSetup />
            
            {worldData && (
              <>
                <OptimizedWorldScene worldData={worldData} enableFrustumCulling={true} renderDistance={250} />
                
                {/* Character with same isometric rotation as world */}
                <group rotation={isometricRotation}>
                  <Character 
                    worldData={worldData} 
                    onPositionChange={(pos) => {
                      characterPositionRef.current.copy(pos);
                    }}
                  />
                </group>
              </>
            )}
            
            {/* Third-person camera that follows character */}
            <CameraController targetPosition={characterPositionRef} />
          </Canvas>
        </>
      )}
    </div>
  );
}

export default App;