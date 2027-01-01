const PATHS = {
  bookmark: "M6 3h12v18l-6-4-6 4z",
  heart: "M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11.2-8.5 11.2z",
  print: "M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z",
  share: "M12 3v12M7 8l5-5 5 5M5 13v7h14v-7",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  check: "M5 12l5 5 9-10",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5",
  calendar: "M4 6h16v14H4zM4 11h16M8 3v5M16 3v5",
  basket: "M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  plate: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z",
  edit: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4",
  trash: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
  play: "M8 5l11 7-11 7z",
  pause: "M8 5v14M16 5v14",
  clock: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9.5 2h5",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  reset: "M4 5v5h5M4.6 10a8 8 0 1 1-.4 4",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-5 w-5", fill = false }: { name: IconName; className?: string; fill?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`flex-none ${className}`} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
