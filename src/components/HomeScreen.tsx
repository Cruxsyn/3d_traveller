/**
 * Home Screen component with medieval/fantasy theme
 */

import { useState, useEffect } from 'react';

interface HomeScreenProps {
  onStart: () => void;
}

export function HomeScreen({ onStart }: HomeScreenProps) {
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; opacity: number }>>([]);

  // Create floating particles/motes effect
  useEffect(() => {
    const initialParticles = Array.from({ length: 15 }, (_, i) => ({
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
          y: (p.y - 0.1 + 100) % 100,
          opacity: Math.sin(Date.now() / 1000 + p.id) * 0.3 + 0.4,
        }))
      );
    }, 50);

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
          padding: '40px',
          background: 'rgba(42, 33, 23, 0.6)',
          borderRadius: '12px',
          border: '2px solid #E7D59C',
          boxShadow: '0 0 40px rgba(0, 0, 0, 0.8), inset 0 0 20px rgba(42, 33, 23, 0.5)',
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

        {/* Main Title */}
        <h1
          style={{
            fontSize: '64px',
            fontWeight: 'bold',
            color: '#E2C266',
            margin: '0 0 20px 0',
            textShadow: `
              -2px -2px 0 #4B3821,
              2px -2px 0 #4B3821,
              -2px 2px 0 #4B3821,
              2px 2px 0 #4B3821,
              0 0 20px rgba(255, 242, 178, 0.4),
              0 0 40px rgba(255, 242, 178, 0.2)
            `,
            letterSpacing: '4px',
            fontFamily: 'serif',
          }}
        >
          EXEREUS
        </h1>

        {/* Button Container */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            alignItems: 'center',
            marginTop: '40px',
          }}
        >
          {/* Start Button */}
          <button
            onClick={onStart}
            style={{
              padding: '16px 48px',
              fontSize: '24px',
              fontWeight: 'bold',
              background: '#D6A23A',
              color: '#1E2B23',
              border: '3px solid #7C5B26',
              borderRadius: '8px',
              cursor: 'pointer',
              fontFamily: 'serif',
              letterSpacing: '2px',
              textTransform: 'uppercase',
              boxShadow: `
                0 0 20px rgba(214, 162, 58, 0.5),
                0 4px 8px rgba(0, 0, 0, 0.4),
                inset 0 1px 0 rgba(255, 255, 255, 0.2)
              `,
              transition: 'all 0.3s ease',
              position: 'relative',
              overflow: 'hidden',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#FFB84C';
              e.currentTarget.style.boxShadow = `
                0 0 30px rgba(255, 184, 76, 0.8),
                0 4px 12px rgba(0, 0, 0, 0.5),
                inset 0 1px 0 rgba(255, 255, 255, 0.3)
              `;
              e.currentTarget.style.transform = 'scale(1.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#D6A23A';
              e.currentTarget.style.boxShadow = `
                0 0 20px rgba(214, 162, 58, 0.5),
                0 4px 8px rgba(0, 0, 0, 0.4),
                inset 0 1px 0 rgba(255, 255, 255, 0.2)
              `;
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            Start
          </button>

          {/* Options Button */}
          <button
            style={{
              padding: '12px 36px',
              fontSize: '18px',
              fontWeight: 'normal',
              background: '#3E5A44',
              color: '#F4EAD5',
              border: '2px solid #2A3A2E',
              borderRadius: '6px',
              cursor: 'pointer',
              fontFamily: 'serif',
              letterSpacing: '1px',
              boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#5E7B5C';
              e.currentTarget.style.transform = 'scale(1.02)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#3E5A44';
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            Options
          </button>

          {/* Exit Button */}
          <button
            style={{
              padding: '12px 36px',
              fontSize: '18px',
              fontWeight: 'normal',
              background: '#3E5A44',
              color: '#F4EAD5',
              border: '2px solid #2A3A2E',
              borderRadius: '6px',
              cursor: 'pointer',
              fontFamily: 'serif',
              letterSpacing: '1px',
              boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#5E7B5C';
              e.currentTarget.style.transform = 'scale(1.02)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#3E5A44';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            onClick={() => {
              if (window.confirm('Are you sure you want to exit?')) {
                window.close();
              }
            }}
          >
            Exit
          </button>
        </div>
      </div>
    </div>
  );
}

