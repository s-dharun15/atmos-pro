'use client';

import React, { useEffect, useRef } from 'react';

interface WeatherAtmosphereProps {
  severity: 'clear' | 'cloudy' | 'rain' | 'storm';
}

export default function WeatherAtmosphere({ severity }: WeatherAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const isRainy = severity === 'rain' || severity === 'storm';
    const count = isRainy ? (severity === 'storm' ? 110 : 65) : 35;

    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speedY: isRainy ? 7 + Math.random() * 6 : -0.25 - Math.random() * 0.4,
      speedX: isRainy ? -1.5 - Math.random() * 1 : (Math.random() - 0.5) * 0.3,
      length: isRainy ? 14 + Math.random() * 14 : 1.5 + Math.random() * 2.5,
      opacity: isRainy ? 0.14 + Math.random() * 0.16 : 0.08 + Math.random() * 0.14,
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        ctx.beginPath();
        if (isRainy) {
          ctx.strokeStyle = `rgba(125, 211, 252, ${p.opacity})`;
          ctx.lineWidth = 1.2;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.speedX * 1.5, p.y + p.length);
          ctx.stroke();
        } else {
          ctx.fillStyle =
            severity === 'clear'
              ? `rgba(253, 224, 71, ${p.opacity})`
              : `rgba(148, 163, 184, ${p.opacity})`;
          ctx.arc(p.x, p.y, p.length, 0, Math.PI * 2);
          ctx.fill();
        }

        p.x += p.speedX;
        p.y += p.speedY;

        if (isRainy) {
          if (p.y > height) {
            p.y = -20;
            p.x = Math.random() * width;
          }
          if (p.x < 0) p.x = width;
        } else {
          if (p.y < -10) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          if (p.x > width) p.x = 0;
          if (p.x < 0) p.x = width;
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [severity]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0 opacity-85"
      aria-hidden="true"
    />
  );
}
