import type { Status } from "./accounts";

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
    glyph: "✕",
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
