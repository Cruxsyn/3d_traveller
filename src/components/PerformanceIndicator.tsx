/**
 * Performance indicator component that displays FPS and frame time
 */

import { useState, useEffect, useRef } from 'react';

export function PerformanceIndicator() {
  const [fps, setFps] = useState(0);
  const [frameTime, setFrameTime] = useState(0);
  const frameCountRef = useRef(0);
  const lastTimeRef = useRef(performance.now());
  const frameTimeHistoryRef = useRef<number[]>([]);
  const animationFrameRef = useRef<number>();
  const maxHistorySize = 60; // Track last 60 frames for average

  useEffect(() => {
    let lastFrameTime = performance.now();
    
    const updatePerformance = (currentTime: number) => {
      frameCountRef.current++;
      const elapsed = currentTime - lastTimeRef.current;

      // Calculate frame time (in milliseconds)
      const frameTimeMs = currentTime - lastFrameTime;
      if (frameTimeMs > 0 && frameTimeMs < 100) { // Sanity check
        frameTimeHistoryRef.current.push(frameTimeMs);
        if (frameTimeHistoryRef.current.length > maxHistorySize) {
          frameTimeHistoryRef.current.shift();
        }

        // Calculate average frame time
        const avgFrameTime = frameTimeHistoryRef.current.reduce((a, b) => a + b, 0) / frameTimeHistoryRef.current.length;
        setFrameTime(avgFrameTime);
      }

      // Update FPS every second
      if (elapsed >= 1000) {
        const currentFps = Math.round((frameCountRef.current * 1000) / elapsed);
        setFps(currentFps);
        frameCountRef.current = 0;
        lastTimeRef.current = currentTime;
      }

      lastFrameTime = currentTime;
      animationFrameRef.current = requestAnimationFrame(updatePerformance);
    };

    animationFrameRef.current = requestAnimationFrame(updatePerformance);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  // Determine color based on performance
  const getColor = () => {
    if (fps >= 55) return '#4ade80'; // Green - excellent
    if (fps >= 30) return '#fbbf24'; // Yellow - good
    return '#f87171'; // Red - poor
  };

  return (
    <div
      style={{
        position: 'absolute',
        top: 20,
        left: 20,
        zIndex: 200,
        background: 'rgba(0, 0, 0, 0.8)',
        padding: '10px 15px',
        borderRadius: '6px',
        color: '#fff',
        fontFamily: 'monospace',
        fontSize: '13px',
        minWidth: '120px',
        border: `2px solid ${getColor()}`,
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
        <div
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: getColor(),
            boxShadow: `0 0 8px ${getColor()}`
          }}
        />
        <div style={{ fontWeight: 'bold' }}>FPS: {fps}</div>
      </div>
      <div style={{ fontSize: '11px', color: '#aaa', marginTop: '2px' }}>
        Frame: {frameTime.toFixed(1)}ms
      </div>
    </div>
  );
}

