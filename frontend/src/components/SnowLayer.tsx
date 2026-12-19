import type { CSSProperties } from "react";

interface Flake {
  left: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  opacity: number;
  kind: "snow" | "petal";
}

function buildFlakes(count: number): Flake[] {
  let seed = 7331;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  return Array.from({ length: count }, (_, idx) => ({
    left: Math.round(next() * 100),
    size: 3 + Math.round(next() * 2),
    delay: Math.round(next() * 18),
    duration: 12 + Math.round(next() * 12),
    drift: Math.round(next() * 60) - 30,
    opacity: 0.35 + next() * 0.45,
    kind: idx % 3 === 0 ? "petal" : "snow",
  }));
}

const FLAKES = buildFlakes(32);

export default function SnowLayer() {
  return (
    <div className="snow-layer" aria-hidden="true">
      {FLAKES.map((flake, index) => (
        <span
          key={index}
          className={`snow-layer__flake snow-layer__flake--${flake.kind}`}
          style={
            {
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDelay: `${-flake.delay}s`,
              animationDuration: `${flake.duration}s`,
              "--snow-drift": `${flake.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
