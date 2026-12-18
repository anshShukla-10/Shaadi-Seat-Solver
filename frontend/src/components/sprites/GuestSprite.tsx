"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import { compilePixelRuns } from "@/components/pixel/PixelSprite";
import type { Guest } from "@/lib/types";

interface GuestSpriteProps {
  guest: Guest;
  moved?: boolean;
  isLateRsvp?: boolean;
  showDiff?: boolean;
  highlighted?: boolean;
  size?: number;
}

const OUTFIT_PALETTES = [
  { main: "#d94f70", trim: "#f4c95d" }, // Crimson & gold
  { main: "#2a9d8f", trim: "#ffe08a" }, // Teal & marigold
  { main: "#457b9d", trim: "#e9c46a" }, // Royal blue & brass
  { main: "#9b5de5", trim: "#ffcf66" }, // Plum & saffron
  { main: "#e76f51", trim: "#fff1c1" }, // Terracotta & ivory
  { main: "#3d8b5e", trim: "#f4c95d" }, // Emerald & gold
  { main: "#c85a32", trim: "#ffd166" }, // Rust & amber
  { main: "#5e60ce", trim: "#9fe8ff" }, // Indigo & silver
];

const HAIR_COLORS = ["#1e1310", "#3a2319", "#111524", "#4d2c1e"];
const SKIN_TONES = ["#f4cba6", "#e1ac7d", "#c78b60", "#a66948", "#875035"];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

// 14x16 crisp pixel grids for Indian wedding guests
const SHERWANI_GRID = [
  "....OOOOOO....",
  "...OHHHHHHO...",
  "...OHSSSSHO...",
  "...OHSSSSHO...",
  "....OSSSSO....",
  "...OOBTTBOO...",
  "..OOBBTTBBOO..",
  "..OSSBTTBSSO..",
  "..O.OBBBBO.O..",
  "....OBTTBO....",
  "....OBBBBO....",
  "....OB..BO....",
  "....OO..OO....",
  "..............",
];

const TURBAN_GRID = [
  "...OTTTTTTO...",
  "..OOTTTTTTOO..",
  "..OOHHHHHHOO..",
  "...OHSSSSHO...",
  "....OSSSSO....",
  "...OOBTTBOO...",
  "..OOBBTTBBOO..",
  "..OSSBTTBSSO..",
  "..O.OBBBBO.O..",
  "....OBTTBO....",
  "....OBBBBO....",
  "....OB..BO....",
  "....OO..OO....",
  "..............",
];

const LEHENGA_GRID = [
  "....OOOOOO....",
  "...OHHHHHHO...",
  "..OOHSSSSHOO..",
  "..O.OSSSSO.O..",
  "...O.OSSO.O...",
  "..OOBBTTBBOO..",
  "..OTBBBBBBTO..",
  ".OOTBBBBBBTOO.",
  ".O..OBBBBO..O.",
  "...OOBTTBOO...",
  "..OOBBBBBBOO..",
  "..OOTTTTTTOO..",
  "....OO..OO....",
  "..............",
];

const ELDERLY_GRID = [
  "....OOOOOO....",
  "...OHHHHHHO...",
  "...OHSSSSHO...",
  "...OHSSSSHO...",
  "....OSSSSO....",
  "...OOBTTBOO...",
  "..OOBBTTBBOO..",
  "..OSSBTTBSSO..",
  "..O.OBBBBO.OC.",
  "....OBTTBO..C.",
  "....OBBBBO..C.",
  "....OB..BO..C.",
  "....OO..OO..C.",
  "..............",
];

const WHEELCHAIR_GRID = [
  "....OOOOOO....",
  "...OHHHHHHO...",
  "...OHSSSSHO...",
  "....OSSSSO....",
  "...OOBTTBOO...",
  "..OOBBTTBBOO..",
  "..OWWBBBBWWO..",
  "..OW.WTTW.WO..",
  ".OWWWBBBBWWWO.",
  ".OW.W....W.WO.",
  ".OWWW....WWWO.",
  "..OO......OO..",
  "..............",
  "..............",
];

export default function GuestSprite({
  guest,
  moved = false,
  isLateRsvp = false,
  showDiff = false,
  highlighted = false,
  size = 24,
}: GuestSpriteProps) {
  const reduceMotion = useReducedMotion();
  const familyHash = hashString(guest.familyId ?? guest.id);
  const personalHash = hashString(guest.id);

  const outfit = OUTFIT_PALETTES[familyHash % OUTFIT_PALETTES.length];
  const skin = SKIN_TONES[personalHash % SKIN_TONES.length];
  const hair = guest.elderly
    ? "#dce3f0"
    : HAIR_COLORS[(personalHash >> 2) % HAIR_COLORS.length];

  const compiled = useMemo(() => {
    let grid = SHERWANI_GRID;
    if (guest.wheelchair) {
      grid = WHEELCHAIR_GRID;
    } else if (guest.elderly) {
      grid = ELDERLY_GRID;
    } else if (personalHash % 3 === 0) {
      grid = LEHENGA_GRID;
    } else if (personalHash % 5 === 0) {
      grid = TURBAN_GRID;
    }

    const activeMain =
      moved && showDiff ? "#f4c95d" : isLateRsvp ? "#ff5c8a" : outfit.main;
    const activeTrim =
      moved && showDiff ? "#fff8d6" : isLateRsvp ? "#ffe08a" : outfit.trim;

    const palette: Record<string, string> = {
      O: highlighted ? "#9fe8ff" : moved && showDiff ? "#fff3b0" : "#120c1f",
      H: hair,
      S: skin,
      B: activeMain,
      T: activeTrim,
      C: "#f4c95d",
      W: "#9fe8ff",
    };

    return compilePixelRuns(grid, palette);
  }, [
    guest.elderly,
    guest.wheelchair,
    highlighted,
    isLateRsvp,
    moved,
    outfit.main,
    outfit.trim,
    personalHash,
    showDiff,
    hair,
    skin,
  ]);

  const labelParts = [
    guest.name,
    guest.familyId ? `Family ${guest.familyId}` : null,
    `Age ${guest.age}`,
    guest.wheelchair ? "Wheelchair" : null,
    guest.elderly ? "Elderly" : null,
    isLateRsvp ? "Late RSVP" : null,
    moved ? "Moved" : null,
  ].filter(Boolean);

  return (
    <motion.div
      layout
      layoutId={`guest-${guest.id}`}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.45 }}
      animate={{ opacity: 1, scale: highlighted ? 1.2 : 1 }}
      transition={
        reduceMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 420, damping: 32, mass: 0.55 }
      }
      whileHover={reduceMotion ? undefined : { scale: 1.28, y: -3 }}
      role="img"
      aria-label={labelParts.join(" · ")}
      title={labelParts.join(" · ")}
      className={[
        "guest-char",
        moved && showDiff ? "guest-char--moved" : "",
        isLateRsvp ? "guest-char--late" : "",
        showDiff && !moved && !isLateRsvp ? "guest-char--dimmed" : "",
        highlighted ? "guest-char--highlighted" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${compiled.width} ${compiled.height}`}
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="guest-char__svg"
      >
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
      {(moved && showDiff) || isLateRsvp ? (
        <span className="guest-char__spark" aria-hidden="true" />
      ) : null}
    </motion.div>
  );
}
