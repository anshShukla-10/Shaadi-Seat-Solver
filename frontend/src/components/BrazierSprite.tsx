import PixelSprite from "./pixel/PixelSprite";

interface BrazierSpriteProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const BRAZIER_GRID = [
  "......OO......",
  ".....OYYO.....",
  "....OYFFYO....",
  "....OFFFFO....",
  "...OFRRRRFO...",
  "...OFRYYRFO...",
  "....ORFFRO....",
  "..OGGGGGGGGO..",
  ".OBBBBBBBBBBO.",
  "..OBBBBBBBBO..",
  "....OO..OO....",
  "...OO....OO...",
];

const BRAZIER_PALETTE: Record<string, string> = {
  O: "#241a26",
  Y: "#ffe89e",
  F: "#f5c852",
  R: "#ef8e38",
  G: "#bd7a47",
  B: "#7b4426",
};

export default function BrazierSprite({
  size = "md",
  className = "",
}: BrazierSpriteProps) {
  const px = size === "sm" ? 1.5 : size === "lg" ? 3 : 2;
  return (
    <div
      className={`pixel-brazier pixel-brazier--${size} ${className}`.trim()}
      aria-hidden="true"
    >
      <span className="pixel-brazier__glow" />
      <PixelSprite
        grid={BRAZIER_GRID}
        palette={BRAZIER_PALETTE}
        width={Math.round(14 * px)}
        height={Math.round(12 * px)}
        className="pixel-brazier__svg"
      />
    </div>
  );
}
