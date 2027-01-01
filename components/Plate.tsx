"use client";
import { useState } from "react";
import { imageSrc } from "@/lib/image";

/** A sprig of thyme, for plates that don't have a photo. */
function Sprig() {
  const leaves: [number, number, number][] = [
    [43, 30, -38], [58, 36, 38], [41, 44, -38], [59, 50, 38], [41, 58, -38], [58, 64, 38], [44, 71, -38],
  ];
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="h-full w-full">
      <path d="M50 84C49 66 51 44 50 20" fill="none" stroke="#1a41b5" strokeWidth="1.8" strokeLinecap="round" />
      {leaves.map(([x, y, r]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="7.5" ry="3.9" transform={`rotate(${r < 0 ? 35 : -35} ${x} ${y})`} fill="#4a72ea" />
      ))}
      <ellipse cx="50" cy="18" rx="3.2" ry="5.5" fill="#ff9a2e" />
    </svg>
  );
}

/**
 * A recipe on an enamel plate. `progress` (0 to 1) fills the rim in orange,
 * which is how cook mode and timers show how far along you are.
 */
export function Plate({
  src,
  alt = "",
  rim = 4,
  progress,
  loading = false,
  lazy = true,
  className = "",
  children,
}: {
  src?: string;
  alt?: string;
  rim?: number;
  progress?: number;
  loading?: boolean;
  lazy?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const [failed, setFailed] = useState<string>();
  const shown = loading ? 0.3 : progress;
  return (
    <div className={`plate flex-none ${loading ? "plate-loading" : ""} ${className}`} style={{ "--rim": `${rim}px` } as React.CSSProperties}>
      <div className="plate-well">
        {children ??
          (src && failed !== src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageSrc(src)} alt={alt} loading={lazy ? "lazy" : "eager"} onError={() => setFailed(src)} />
          ) : (
            <Sprig />
          ))}
      </div>
      {shown != null && shown > 0 && <Ring rim={rim} value={shown} />}
    </div>
  );
}

function Ring({ rim, value }: { rim: number; value: number }) {
  // The ring is drawn in the plate's own pixels, so its width always equals the rim.
  return (
    <svg aria-hidden className="plate-ring" style={{ overflow: "visible" }}>
      <circle
        cx="50%"
        cy="50%"
        r={`calc(50% - ${rim / 2}px)`}
        style={{ r: `calc(50% - ${rim / 2}px)` } as React.CSSProperties}
        fill="none"
        stroke="var(--color-accent-500)"
        strokeWidth={rim}
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="100 100"
        strokeDashoffset={100 - Math.min(1, value) * 100}
      />
    </svg>
  );
}
