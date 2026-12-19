"use client";

import PixelSprite from "@/components/pixel/PixelSprite";

// 48x20 crisp pixel-art Rose-Covered Sandstone Mandap Archway (inspired by public/inspo)
const MANDAP_GRID = [
  ".............OOOOOO........OOOOOO...............",
  "...........OORRPRRROO....OORRPRRROO.............",
  ".........OOLMRRRRRRMLOOOOOLMRRRRRRMLOO..........",
  "........OLHMRPRRRRPMLHHHHLMPRRRRRPRMHLO.........",
  ".......OLMMSSSSSSSSSSLLLLSSSSSSSSSSMMLO.........",
  "......OSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSO........",
  ".....OSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSO.......",
  ".....OSSDOOOOOOOOOOOOOOOOOOOOOOOOOOOODSSO.......",
  ".....OSSDO.....GGGGGGGGGGGGGGGG.....ODSSO.......",
  "....OLSSDO....GTTTTTTTTTTTTTTTTG....ODSSLO......",
  "....OLSSDO....GRRR..OOOO..OOOO.G....ODSSLO......",
  "....OLSSDO....GR...OIIIHO.ORRRO.....ODSSLO......",
  "....OMSSDO....G....OISSSO.OSSRO.....ODSSMO......",
  "....ORPSDO.........OIIIIO.ORVRO.....ODSSRO......",
  "....OMSSDO.........OIGIIO.ORVRO.....ODSSMO......",
  "....OSSSDO.........OII..O.ORRRO.....ODSSSO......",
  "...OSSSSSDDDDDDDDDDDDDDDDDDDDDDDDDDDDSSSSSO.....",
  "..OSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSO....",
  "..ODDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDO....",
  "................................................",
];

const MANDAP_PALETTE: Record<string, string> = {
  O: "#241a26", // Deep ink outline
  S: "#edd19b", // Sunlit sandstone arch
  D: "#b59467", // Shaded stone
  L: "#5c9542", // Lush vine leaves
  H: "#93c757", // Sunlit leaf tips
  M: "#3f6e37", // Deep moss foliage
  R: "#d42d49", // Crimson roses & bride lehenga
  P: "#ff6b86", // Coral rose highlights
  G: "#f5c852", // Gold mandap trim
  T: "#ef8e38", // Marigold toran
  I: "#f6e8c8", // Groom ivory sherwani
  V: "#ffe89e", // Bride gold dupatta
};

export default function MandapStageSprite() {
  return (
    <section className="mandap-stage" aria-label="Rose Archway Mandap Stage">
      <div className="mandap-stage__glow" aria-hidden="true" />
      <div className="mandap-stage__lights" aria-hidden="true">
        {Array.from({ length: 14 }, (_, index) => (
          <span
            key={index}
            className="mandap-stage__bulb"
            style={{ animationDelay: `${(index % 4) * 0.25}s` }}
          />
        ))}
      </div>
      <PixelSprite
        grid={MANDAP_GRID}
        palette={MANDAP_PALETTE}
        width={432}
        height={180}
        className="mandap-stage__svg"
      />
      <p className="mandap-stage__label">ROSE ARCHWAY MANDAP · STAGE NORTH</p>
    </section>
  );
}
