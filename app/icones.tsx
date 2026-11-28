import type { CSSProperties } from "react";
const paths = {
  play: "m9 5 11 7-11 7Z",
  pause: "M9 5v14M15 5v14",
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  map: "m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Zm6-3v15m6-12v15",
  alert: "m12 3 10 18H2Zm0 6v5m0 3v.5",
  bus: "M5 18V6q0-3 7-3t7 3v12H5Zm0-6h14M8 18v3m8-3v3M8 15h.1M16 15h.1",
  pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  route: "M6 5h9a4 4 0 0 1 0 8H9a4 4 0 0 0 0 8h9M6 2v6M18 18v4",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  close: "m6 6 12 12M6 18 18 6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  card: "M3 5h18v14H3Zm0 5h18M7 15h4",
  expand: "M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6",
  target: "M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM12 2v4m0 12v4M2 12h4m12 0h4",
  phone: "M6 2h12v20H6Zm5 16h2",
  screen: "M3 3h18v14H3Zm9 14v4m-5 0h10",
  check: "m5 12 4 4L19 6",
  chevron: "m9 5 7 7-7 7",
} as const;
export type IconName = keyof typeof paths;
export function Icon({
  name,
  size = 20,
  style,
}: {
  name: IconName;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
