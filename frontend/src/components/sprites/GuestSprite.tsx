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

// Color palettes harmonized with public/inspo floral garden hues
const OUTFIT_PALETTES = [
  { main: "#d42d49", trim: "#f5c852" }, // Rose crimson & gold
  { main: "#3f6e37", trim: "#ffe89e" }, // Garden emerald & marigold
  { main: "#59c5bd", trim: "#f6e8c8" }, // Fountain aqua & cream
  { main: "#ef8e38", trim: "#fff6dc" }, // Marigold & ivory
  { main: "#b86fc9", trim: "#ffe89e" }, // Hydrangea lilac & gold
  { main: "#7b4426", trim: "#f5c852" }, // Cedar brown & brass
  { main: "#ff6b86", trim: "#f6e8c8" }, // Petal pink & cream
  { main: "#3c6e8f", trim: "#f5c852" }, // Slate blue & gold
];

const HAIR_COLORS = ["#241a26", "#42271d", "#2c2233", "#5c3624"];
const SKIN_TONES = ["#f5cda7", "#e3ae7e", "#c98c62", "#a86b4a", "#8a5237"];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

// Authentic 16x16 top-down chibi RPG sprites (6x6 head, 4px torso, anchored feet)
const KURTA_GRID = [
  ".....OOOOOO.....",
  "....OHHHHHHO....",
  "...OHHHHHHHHO...",
  "...OHSSSSSSHO...",
  "...OOSSEESSOO...",
  "....OSSSSSSO....",
  "...OOBBTTBBOO...",
  "..OSOBBTTBBOSO..",
  "..OO.OBBBBO.OO..",
  ".....OBTTBO.....",
  ".....OBBBBO.....",
  ".....OB..BO.....",
  ".....OO..OO.....",
  "................",
];

const SAFA_GRID = [
  "....OOTTTTOO....",
  "...OTTTTTTTTO...",
  "...OOHHHHHHOO...",
  "...OHSSSSSSHO...",
  "...OOSSEESSOO...",
  "....OSSSSSSO....",
  "...OOBBTTBBOO...",
  "..OSOBBTTBBOSO..",
  "..OO.OBBBBO.OO..",
  ".....OBTTBO.....",
  ".....OBBBBO.....",
  ".....OB..BO.....",
  ".....OO..OO.....",
  "................",
];

const LEHENGA_GRID = [
  ".....OOOOOO.....",
  "....OHHHHHHO....",
  "...OOHHHHHHOO...",
  "...OOHSSSSHOO...",
  "...OOSSEESSOO...",
  "....OSSSSSSO....",
  "...OOBBTTBBOO...",
  "..OTOBBBBBBOTO..",
  "..OO.OBBBBO.OO..",
  "....OOBTTBOO....",
  "...OOBBBBBBOO...",
  "...OOTTTTTTOO...",
  ".....OO..OO.....",
  "................",
];

const ELDERLY_GRID = [
  ".....OOOOOO.....",
  "....OHHHHHHO....",
  "...OHHHHHHHHO...",
  "...OHSSSSSSHO...",
  "...OOSSEESSOO...",
  "....OSSSSSSO....",
  "...OOBBTTBBOO...",
  "..OSOBBTTBBOSO..",
  "..OO.OBBBBO.OCC.",
  ".....OBTTBO..C..",
  ".....OBBBBO..C..",
  ".....OB..BO..C..",
  ".....OO..OO..C..",
  "................",
];

const WHEELCHAIR_GRID = [
  ".....OOOOOO.....",
  "....OHHHHHHO....",
  "...OHHHHHHHHO...",
  "...OHSSSSSSHO...",
  "....OSSSSSSO....",
  "...OOBBTTBBOO...",
  "..OWWBBBBBBWWO..",
  "..OW.WBTTBW.WO..",
  ".OWWWBBBBBBWWWO.",
  ".OW.W......W.WO.",
  ".OWWW......WWWO.",
  "..OO........OO..",
  "................",
  "................",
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
    ? "#ebe5d8"
    : HAIR_COLORS[(personalHash >> 2) % HAIR_COLORS.length];

  const compiled = useMemo(() => {
    let grid = KURTA_GRID;
    if (guest.wheelchair) {
      grid = WHEELCHAIR_GRID;
    } else if (guest.elderly) {
      grid = ELDERLY_GRID;
    } else if (personalHash % 3 === 0) {
      grid = LEHENGA_GRID;
    } else if (personalHash % 5 === 0) {
      grid = SAFA_GRID;
    }

    const activeMain =
      moved && showDiff ? "#f5c852" : isLateRsvp ? "#ff6b86" : outfit.main;
    const activeTrim =
      moved && showDiff ? "#fff8dc" : isLateRsvp ? "#ffe89e" : outfit.trim;

    const palette: Record<string, string> = {
      O: highlighted ? "#92ebf2" : "#241a26",
      E: "#241a26",
      H: hair,
      S: skin,
      B: activeMain,
      T: activeTrim,
      C: "#bd7a47",
      W: "#59c5bd",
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
