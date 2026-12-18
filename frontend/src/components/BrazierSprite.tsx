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
  "...OFRRRRFo...",
  "...OFRYYRFO...",
  "....ORFFRO....",
  "..OGGGGGGGGO..",
  ".OBBBBBBBBBBO.",
  "..OBBBBBBBBO..",
  "....OO..OO....",
  "...OO....OO...",
];

const BRAZIER_PALETTE: Record<string, string> = {
  O: "#120c1f",
  Y: "#fff3b0",
  F: "#ffb703",
  R: "#ff6b35",
  o: "#ff8a4c",
  G: "#f4c95d",
  B: "#4a3322",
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
