"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

interface Particle {
  id: number;
  left: number;
  color: string;
  dx: number;
  dy: number;
  delay: number;
  size: number;
}

const COLORS = ["#f4c95d", "#ff5c8a", "#9fe8ff", "#7df0b0", "#ff8a4c"];

function createParticles(seed: number): Particle[] {
  let state = (seed * 9301 + 49297) >>> 0;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return Array.from({ length: 28 }, (_, idx) => ({
    id: idx,
    left: 10 + Math.round(next() * 80),
    color: COLORS[idx % COLORS.length],
    dx: Math.round((next() - 0.5) * 160),
    dy: 80 + Math.round(next() * 140),
    delay: Math.round(next() * 240),
    size: next() > 0.5 ? 6 : 4,
  }));
}

export default function PixelConfetti({ nonce }: { nonce: number }) {
  const reduceMotion = useReducedMotion();
  const [dismissedNonce, setDismissedNonce] = useState(0);

  useEffect(() => {
    if (nonce <= 0 || reduceMotion) return;
    const timer = setTimeout(() => setDismissedNonce(nonce), 1800);
    return () => clearTimeout(timer);
  }, [nonce, reduceMotion]);

  const visible = nonce > 0 && nonce !== dismissedNonce && !reduceMotion;
  if (!visible) return null;

  const particles = createParticles(nonce);

  return (
    <div className="pixel-confetti" aria-hidden="true">
      {particles.map((p) => (
        <span
          key={`${nonce}-${p.id}`}
          className="pixel-confetti__piece"
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              animationDelay: `${p.delay}ms`,
              "--confetti-dx": `${p.dx}px`,
              "--confetti-dy": `${p.dy}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
