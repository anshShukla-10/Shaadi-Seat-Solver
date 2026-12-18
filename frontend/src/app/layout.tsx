import type { Metadata } from "next";
import { IBM_Plex_Mono, Pixelify_Sans, Silkscreen } from "next/font/google";
import "./globals.css";

const pixelDisplay = Pixelify_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-pixel",
});

const pixelBadge = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-badge",
});

const bodyMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Shaadi Seating Solver — Sharma-Verma Winter Wedding",
  description:
    "Pixel-art constraint-aware seating planner for 400 guests across 40 winter tent tables.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${pixelDisplay.variable} ${pixelBadge.variable} ${bodyMono.variable}`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
