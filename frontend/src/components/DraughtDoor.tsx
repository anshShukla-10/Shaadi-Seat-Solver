import PixelSprite from "./pixel/PixelSprite";

interface DraughtDoorProps {
  side: "left" | "right";
}

const DOOR_GRID = [
  "OOOOOOOOOOOO",
  "OSSSSSSSSSSO",
  "OSRRRRRRRRS0",
  "OSRR..CC..SO",
  "OSR..CCCC.SO",
  "OSR...CC..SO",
  "OS........SO",
  "OGG......GGO",
  "O..........O",
  "OAAAAAAAAAAO",
  "OCCCCCCCCCCO",
  "OOOOOOOOOOOO",
];

const DOOR_PALETTE: Record<string, string> = {
  O: "#241a26",
  S: "#dec08d",
  0: "#241a26",
  R: "#d42d49",
  G: "#f5c852",
  C: "#92ebf2",
  A: "#59c5bd",
};

export default function DraughtDoor({ side }: DraughtDoorProps) {
  return (
    <div className={`pixel-door pixel-door--${side}`} aria-hidden="true">
      <PixelSprite
        grid={DOOR_GRID}
        palette={DOOR_PALETTE}
        width={48}
        height={48}
        className="pixel-door__svg"
      />
      <div className="pixel-door__wind">
        <span />
        <span />
      </div>
      <span className="pixel-door__label">DRAUGHT</span>
    </div>
  );
}
