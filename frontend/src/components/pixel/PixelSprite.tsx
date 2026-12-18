import { useMemo } from "react";

interface PixelRun {
  x: number;
  y: number;
  width: number;
  color: string;
}

export function compilePixelRuns(
  grid: readonly string[],
  palette: Record<string, string>,
): { width: number; height: number; runs: PixelRun[] } {
  const height = grid.length;
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  const runs: PixelRun[] = [];

  for (let y = 0; y < height; y++) {
    const row = grid[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === ch) {
        end++;
      }
      runs.push({ x, y, width: end - x, color });
      x = end;
    }
  }

  return { width, height, runs };
}

interface PixelSpriteProps {
  grid: readonly string[];
  palette: Record<string, string>;
  pixelSize?: number;
  width?: number;
  height?: number;
  className?: string;
  title?: string;
}

/**
 * Renders an integer-grid pixel art SVG with horizontal run-length merging
 * so dense scenes (400+ sprites) stay fast and razor-sharp.
 */
export default function PixelSprite({
  grid,
  palette,
  pixelSize = 2,
  width: explicitWidth,
  height: explicitHeight,
  className,
  title,
}: PixelSpriteProps) {
  const compiled = useMemo(
    () => compilePixelRuns(grid, palette),
    [grid, palette],
  );

  const svgWidth = explicitWidth ?? compiled.width * pixelSize;
  const svgHeight = explicitHeight ?? compiled.height * pixelSize;

  return (
    <svg
      width={svgWidth}
      height={svgHeight}
      viewBox={`0 0 ${compiled.width} ${compiled.height}`}
      shapeRendering="crispEdges"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {compiled.runs.map((run) => (
        <rect
          key={`${run.y}-${run.x}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          fill={run.color}
        />
      ))}
    </svg>
  );
}
