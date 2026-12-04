import type { Status } from "./accounts";
import type { YearLabels } from "./format";

// Colour + glyph + words, so status never relies on colour alone.
export const STATUS_META: Record<
  Status,
  { label: string; glyph: string; color: string; text: string }
> = {
  up: { label: "Up", glyph: "▲", color: "#15803d", text: "text-green-700 dark:text-green-400" },
  down: { label: "Down", glyph: "▼", color: "#b91c1c", text: "text-red-700 dark:text-red-400" },
  flat: { label: "Flat", glyph: "●", color: "#4b5563", text: "text-muted-foreground" },
  new: {
    label: "New (no 2025 sales)",
    glyph: "◆",
    color: "#1d4ed8",
    text: "text-blue-700 dark:text-blue-400",
  },
  lost: {
    label: "Lost (no 2026 sales)",
    glyph: "■",
    color: "#9f1239",
    text: "text-rose-800 dark:text-rose-300",
  },
  none: {
    label: "No sales either year",
    glyph: "○",
    color: "#9ca3af",
    text: "text-muted-foreground",
  },
};

/** Status label with the run's year labels in place of fixed years. */
export const statusLabel = (s: Status, y: YearLabels) =>
  s === "new"
    ? `New (no ${y.prev} sales)`
    : s === "lost"
      ? `Lost (no ${y.cur} sales)`
      : STATUS_META[s].label;

/** Marker shapes on an 18x18 viewBox; the map markers and the legend both render from these. */
export const STATUS_SHAPES: Record<Status, (c: string) => string> = {
  up: (c) => `<polygon points="9,2 17,16 1,16" fill="${c}"/>`,
  down: (c) => `<polygon points="1,2 17,2 9,16" fill="${c}"/>`,
  flat: (c) => `<circle cx="9" cy="9" r="6.5" fill="${c}"/>`,
  new: (c) => `<polygon points="9,1 17,9 9,17 1,9" fill="${c}"/>`,
  lost: (c) => `<rect x="3" y="3" width="12" height="12" fill="${c}"/>`,
  none: (c) => `<circle cx="9" cy="9" r="5" fill="none" stroke="${c}" stroke-width="2"/>`,
};

export const statusSvgInner = (s: Status) =>
  `<g stroke="#fff" stroke-width="1.2" stroke-linejoin="round">${STATUS_SHAPES[s](STATUS_META[s].color)}</g>`;

export const STATUS_ORDER: Status[] = ["up", "down", "flat", "new", "lost", "none"];

// Colour-blind-safe set (Okabe-Ito + extras); territory names come from data and are listed in the legend.
export const TERRITORY_COLORS = [
  "#0072B2",
  "#E69F00",
  "#009E73",
  "#CC79A7",
  "#D55E00",
  "#56B4E9",
  "#7B3294",
  "#8C6D31",
  "#117733",
  "#AA4499",
  "#332288",
  "#882255",
];

export const OUTSIDE_LABEL = "Outside territories";
export const NO_LOCATION_LABEL = "No location";
export const NOT_LOADED_LABEL = "Territories not loaded";
export const NO_BG_LABEL = "No buying group";
