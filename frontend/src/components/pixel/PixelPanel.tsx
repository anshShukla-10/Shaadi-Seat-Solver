import type { ReactNode } from "react";

interface PixelPanelProps {
  children: ReactNode;
  className?: string;
}

export default function PixelPanel({
  children,
  className = "",
}: PixelPanelProps) {
  return <div className={`pixel-panel ${className}`}>{children}</div>;
}
