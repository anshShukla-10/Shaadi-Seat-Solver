"use client";

import PixelSprite from "@/components/pixel/PixelSprite";

const TREE_GRID = [
  "......OOOOOO......",
  "....OOLLLLLLOO....",
  "...OLLMMMMMMLLO...",
  "..OLMMHHHHHHMMLO..",
  ".OLMMHHMMMMHHMMLO.",
  ".OMMMMDDDDDDMMMMO.",
  ".ODMMDDDDDDDDMMDO.",
  "..ODDDDDDDDDDDDO..",
  "...OODDDDDDDDOO...",
  ".....OOTTTTOO.....",
  "......OTBBTO......",
  "......OTBBTO......",
  ".....OOTBBTOO.....",
  "....ODDDDDDDDO....",
];

const TREE_PALETTE: Record<string, string> = {
  O: "#241a26",
  L: "#5c9542",
  M: "#3f6e37",
  H: "#93c757",
  D: "#223e27",
  T: "#7b4426",
  B: "#bd7a47",
};

const ROSE_BUSH_GRID = [
  "....OOOOOOOO....",
  "..OOMMRRRRMMLO..",
  ".OMMRPRRRPRRMMO.",
  ".OLMRRMMMRRPRLO.",
  "OOMLLRRMRRLLMMOO",
  "OLHMLLMMRRLMHHLO",
  "OMMMRRMMMMRRMMMO",
  ".ODMRPRMMPRRMDO.",
  "..OODDDDDDDDOO..",
];

const ROSE_BUSH_PALETTE: Record<string, string> = {
  O: "#241a26",
  H: "#93c757",
  L: "#5c9542",
  M: "#3f6e37",
  D: "#223e27",
  R: "#d42d49",
  P: "#ff6b86",
};

const FOUNTAIN_GRID = [
  "......OOOO......",
  ".....OWWWWO.....",
  "....OWWWWWWO....",
  ".....OSSSSO.....",
  "...OOSSSSSSOO...",
  "..OSWWWWWWWWWO..",
  "..OSSAAAAAAASSO.",
  "...OOSSSSSSOO...",
  ".....OSSSSO.....",
  ".OOOOSSSSSSOOOO.",
  "OSSWWWWWWWWWWSSO",
  "OSAAAAAAAAAAAAAO",
  "OSSWAAWAAWAAWSSO",
  ".OOSSSSSSSSSSOO.",
  "..ODDDDDDDDDDO..",
];

const FOUNTAIN_PALETTE: Record<string, string> = {
  O: "#241a26",
  S: "#dec08d",
  D: "#6f615d",
  A: "#59c5bd",
  W: "#92ebf2",
};

const LANTERN_GRID = [
  "...OOOO...",
  "..OSSSSO..",
  ".OSSSSSSO.",
  "..OYYYYO..",
  "..OYGGYO..",
  "..OSSSSO..",
  "...OSSO...",
  "..OSSSSO..",
  "..ODDDDO..",
];

const LANTERN_PALETTE: Record<string, string> = {
  O: "#241a26",
  S: "#dec08d",
  D: "#6f615d",
  Y: "#ffe89e",
  G: "#f5c852",
};


const PINE_GRID = [
  "......OOOO......",
  ".....OLLLLO.....",
  "....OLLMMLLO....",
  "....OLMHHMLO....",
  "..OLLMMHHMMLLO..",
  "..OLMHHMMHHMLO..",
  ".OMMMMDDDDMMMMO.",
  "..ODDDDDDDDDDO..",
  "...ODDDDDDDDO...",
  "....OOOOOOOO....",
  "......OTTO......",
  "......OTTO......",
  ".....OOTTOO.....",
  "....ODDDDDDO....",
  "....ODDDDDDO....",
];

const POTTED_GRID = [
  "..ORRRRO..",
  ".ORPRRPRO.",
  ".OMMMMMMO.",
  "..OLLLLO..",
  "...OTTO...",
  "..OTTTTO..",
  "..OTBBTO..",
  "..OTBBTO..",
  "...OOOO...",
];

const POTTED_PALETTE: Record<string, string> = {
  O: "#241a26",
  R: "#d42d49",
  P: "#ff6b86",
  M: "#3f6e37",
  L: "#93c757",
  T: "#bd7a47",
  B: "#7b4426",
};

export function PixelTreeSprite({ size = 54 }: { size?: number }) {
  return (
    <PixelSprite
      grid={TREE_GRID}
      palette={TREE_PALETTE}
      width={size}
      height={Math.round((size * 14) / 18)}
    />
  );
}

export function RoseBushSprite({ size = 44 }: { size?: number }) {
  return (
    <PixelSprite
      grid={ROSE_BUSH_GRID}
      palette={ROSE_BUSH_PALETTE}
      width={size}
      height={Math.round((size * 9) / 16)}
    />
  );
}

export function StoneFountainSprite({ size = 48 }: { size?: number }) {
  return (
    <div className="relative inline-grid place-items-center" aria-hidden="true">
      <PixelSprite
        grid={FOUNTAIN_GRID}
        palette={FOUNTAIN_PALETTE}
        width={size}
        height={Math.round((size * 15) / 16)}
      />
      <span
        className="fountain-ripple absolute top-1 w-2 h-2 bg-[#92ebf2]"
        style={{ boxShadow: "6px 8px 0 #e9fbff, -6px 10px 0 #92ebf2" }}
      />
    </div>
  );
}

export function StoneLanternSprite({ size = 26 }: { size?: number }) {
  return (
    <PixelSprite
      grid={LANTERN_GRID}
      palette={LANTERN_PALETTE}
      width={size}
      height={Math.round((size * 9) / 10)}
    />
  );
}

export function PineTreeSprite({ size = 54 }: { size?: number }) {
  return (
    <PixelSprite
      grid={PINE_GRID}
      palette={TREE_PALETTE}
      width={size}
      height={size}
    />
  );
}

export function PottedPlantSprite({ size = 28 }: { size?: number }) {
  return (
    <PixelSprite
      grid={POTTED_GRID}
      palette={POTTED_PALETTE}
      width={size}
      height={Math.round((size * 9) / 10)}
    />
  );
}

export function MarigoldGarlandSprite({ count = 16 }: { count?: number }) {
  return (
    <div className="marigold-garland" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={`marigold-garland__bloom marigold-garland__bloom--${index % 4}`}
        >
          {index % 2 === 0 ? (
            <i className="marigold-garland__leaf" />
          ) : null}
        </span>
      ))}
    </div>
  );
}
