"use client";

import PixelSprite from "@/components/pixel/PixelSprite";

// 44x18 crisp pixel-art Wedding Mandap Pavilion with pillars, toran garlands & bride/groom
const MANDAP_GRID = [
  "............................................",
  "..GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..",
  ".GTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTG.",
  ".GRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRG.",
  ".GM..MM..MM..MM..MM..MM..MM..MM..MM..MM..MG.",
  "..G..GG..............................GG..G..",
  "..G..GR..............................RG..G..",
  "..G..GG..............................GG..G..",
  "..G..GR.......OOO..........OOO.......RG..G..",
  "..G..GG......OIII..........RRRO......GG..G..",
  "..G..GR.....OISSS..........SSRO......RG..G..",
  "..G..GG......OIIIO........ORRRO......GG..G..",
  "..G..GR......OIIIO........ORVRO......RG..G..",
  "..G..GG......OIGIO........ORVRO......GG..G..",
  "..G..GR......OIIIO........ORRRO......RG..G..",
  ".GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG.",
  ".BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB.",
  "............................................",
];

const MANDAP_PALETTE: Record<string, string> = {
  G: "#f4c95d", // Gold canopy/pillars
  T: "#ff8a4c", // Marigold toran
  R: "#c22f58", // Crimson velvet drapes & lehenga
  M: "#ffe08a", // Glowing marigold / fairy lights
  O: "#140c22", // Pixel outline
  I: "#f4f1de", // Groom ivory sherwani
  S: "#e0ac7e", // Skin tone
  V: "#ffd166", // Bride gold veil trim
  B: "#6e3d28", // Carved wooden platform
};

export default function MandapStageSprite() {
  return (
    <section className="mandap-stage" aria-label="Wedding stage and mandap">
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
      <div className="mandap-stage__art">
        <PixelSprite
          grid={MANDAP_GRID}
          palette={MANDAP_PALETTE}
          width={396}
          height={162}
          className="mandap-stage__svg"
        />
      </div>
      <p className="mandap-stage__label">ROYAL MANDAP · STAGE VIEW NORTH</p>
    </section>
  );
}
