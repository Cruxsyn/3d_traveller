/**
 * Loading Screen component with medieval/fantasy theme
 */

import { useState, useEffect } from 'react';

export function LoadingScreen() {
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; opacity: number }>>([]);
  const [loadingText, setLoadingText] = useState('Generating World');
  const [dots, setDots] = useState('');

  // Create floating particles/motes effect
  useEffect(() => {
    const initialParticles = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      opacity: Math.random() * 0.5 + 0.2,
    }));
    setParticles(initialParticles);

    // Animate particles
    const interval = setInterval(() => {
      setParticles((prev) =>
        prev.map((p) => ({
          ...p,
          y: (p.y - 0.15 + 100) % 100,
          opacity: Math.sin(Date.now() / 1000 + p.id) * 0.3 + 0.4,
        }))
      );
    }, 50);

    return () => clearInterval(interval);
  }, []);

  // Animate loading dots
  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => {
        if (prev === '...') return '';
        return prev + '.';
      });
    }, 500);

    return () => clearInterval(interval);
  }, []);

  // Rotate loading messages
  useEffect(() => {
    const messages = [
      'Generating World',
      'Crafting Terrain',
      'Placing Rivers',
      'Growing Forests',
      'Raising Mountains',
      'Awakening Magic',
    ];
    let currentIndex = 0;

    const interval = setInterval(() => {
      currentIndex = (currentIndex + 1) % messages.length;
      setLoadingText(messages[currentIndex]);
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        background: '#1E2B23',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        overflow: 'hidden',
        fontFamily: 'serif',
      }}
    >
      {/* Floating particles/motes */}
      {particles.map((particle) => (
        <div
          key={particle.id}
          style={{
            position: 'absolute',
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: '4px',
            height: '4px',
            background: '#C4FF91',
            borderRadius: '50%',
            opacity: particle.opacity,
            boxShadow: '0 0 8px #C4FF91',
            pointerEvents: 'none',
            transition: 'all 0.1s ease-out',
          }}
        />
      ))}

      {/* Main Content Container */}
      <div
        style={{
          position: 'relative',
          zIndex: 10,
          textAlign: 'center',
          padding: '60px 40px',
          background: 'rgba(42, 33, 23, 0.7)',
          borderRadius: '12px',
          border: '2px solid #E7D59C',
          boxShadow: '0 0 40px rgba(0, 0, 0, 0.8), inset 0 0 20px rgba(42, 33, 23, 0.5)',
          minWidth: '400px',
        }}
      >
        {/* Divine Trim Lines */}
        <div
          style={{
            position: 'absolute',
            top: '-2px',
            left: '20%',
            right: '20%',
            height: '2px',
            background: 'linear-gradient(90deg, transparent, #E7D59C, transparent)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-2px',
            left: '20%',
            right: '20%',
            height: '2px',
            background: 'linear-gradient(90deg, transparent, #E7D59C, transparent)',
          }}
        />

        {/* Loading Title */}
        <h2
          style={{
            fontSize: '36px',
            fontWeight: 'bold',
            color: '#E2C266',
            margin: '0 0 40px 0',
            textShadow: `
              -1px -1px 0 #4B3821,
              1px -1px 0 #4B3821,
              -1px 1px 0 #4B3821,
              1px 1px 0 #4B3821,
              0 0 15px rgba(255, 242, 178, 0.3),
              0 0 30px rgba(255, 242, 178, 0.15)
            `,
            letterSpacing: '3px',
            fontFamily: 'serif',
          }}
        >
          EXEREUS
        </h2>

        {/* Loading Text */}
        <div
          style={{
            fontSize: '20px',
            color: '#F4EAD5',
            marginBottom: '40px',
            minHeight: '30px',
            textShadow: '2px 2px 4px #2C2415, 0 0 8px rgba(44, 36, 21, 0.5)',
            letterSpacing: '1px',
          }}
        >
          {loadingText}
          <span style={{ color: '#E2C266' }}>{dots}</span>
        </div>

        {/* Loading Spinner */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            marginTop: '30px',
          }}
        >
          <div
            style={{
              width: '60px',
              height: '60px',
              border: '4px solid rgba(231, 213, 156, 0.2)',
              borderTop: '4px solid #E7D59C',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }}
          />
        </div>

        {/* Loading Progress Bar */}
        <div
          style={{
            width: '100%',
            height: '6px',
            background: 'rgba(42, 33, 23, 0.8)',
            borderRadius: '3px',
            marginTop: '40px',
            overflow: 'hidden',
            border: '1px solid #2A3A2E',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              background: 'linear-gradient(90deg, #D6A23A, #FFB84C, #D6A23A)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 2s linear infinite',
              boxShadow: '0 0 10px rgba(214, 162, 58, 0.5)',
            }}
          />
        </div>

        {/* Runic Decoration */}
        <div
          style={{
            marginTop: '30px',
            fontSize: '24px',
            color: '#C4FF91',
            opacity: 0.6,
            letterSpacing: '8px',
            textShadow: '0 0 10px #C4FF91',
          }}
        >
          ⚜ ⚜ ⚜
        </div>
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
    </div>
  );
}

