import PixelSprite from "./pixel/PixelSprite";

interface DraughtDoorProps {
  side: "left" | "right";
}

const DOOR_GRID = [
  "IIIIIIIIIIII",
  "IRRRR..RRRRI",
  "IRRR....RRRI",
  "IRR..CC..RRI",
  "IR..CCCC..RI",
  "IR...CC...RI",
  "IR........RI",
  "IGG......GGI",
  "I..........I",
  "ISSSSSSSSSSI",
  "ICCCCCCCCCCI",
  "IIIIIIIIIIII",
];

const DOOR_PALETTE: Record<string, string> = {
  I: "#5fd0ff",
  R: "#a3284a",
  G: "#f4c95d",
  C: "#9fe8ff",
  S: "#e9fbff",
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
