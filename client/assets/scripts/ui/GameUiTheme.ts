import { Color } from "cc";

export const GAME_UI_SAFE_AREA = {
  canvasWidth: 720,
  canvasHeight: 1280,
  safeWidth: 640,
  topY: 590,
  bottomY: -590,
} as const;

export const GAME_UI_COLORS = {
  skyTop: "#75d8ff",
  skyBottom: "#eafcff",
  grassLight: "#74d864",
  grass: "#22a14b",
  grassDark: "#15803d",
  pitchDeep: "#064e3b",
  pitchMid: "#047857",
  pitchBright: "#34d399",
  pitchShade: "#052e2b",
  stadiumDark: "#071b18",
  stadiumGlow: "#0f766e",
  fieldLine: "#dcfce7",
  sun: "#fde68a",
  sunDeep: "#f97316",
  card: "#fffef4",
  cardSoft: "#f8fafc",
  cardGreen: "#dcfce7",
  cardBlue: "#dbeafe",
  cardSurface: "#f7fee7",
  cardSurfaceDark: "#123026",
  cardFrame: "#0f3d2e",
  cardFrameLight: "#fef3c7",
  primary: "#16a34a",
  primaryDark: "#166534",
  accent: "#facc15",
  accentDark: "#a16207",
  highlightGold: "#fbbf24",
  cyan: "#22d3ee",
  info: "#2563eb",
  danger: "#dc2626",
  orange: "#f97316",
  teal: "#0f766e",
  navy: "#0f172a",
  navySoft: "#1e293b",
  meterTrack: "#d9f99d",
  meterFill: "#10b981",
  rankTraining: "#64748b",
  rankReserve: "#0f766e",
  rankStarter: "#2563eb",
  rankCore: "#7c3aed",
  rankLegend: "#ca8a04",
  rankKing: "#dc2626",
  ink: "#111827",
  muted: "#64748b",
  shadow: "#0f172a",
  white: "#ffffff",
} as const;

export const GAME_UI_TYPOGRAPHY = {
  brand: 34,
  title: 26,
  section: 20,
  body: 16,
  small: 13,
  chip: 12,
} as const;

export const GAME_UI_DIMENSIONS = {
  cardRadius: 8,
  chipRadius: 8,
  buttonHeight: 52,
  smallButtonHeight: 46,
  touchTargetMin: 44,
  mainCardWidth: 640,
  narrowCardWidth: 300,
} as const;

export const GameUiTheme = {
  safeArea: GAME_UI_SAFE_AREA,
  colors: GAME_UI_COLORS,
  typography: GAME_UI_TYPOGRAPHY,
  dimensions: GAME_UI_DIMENSIONS,
} as const;

export type GameUiColorName = keyof typeof GAME_UI_COLORS;

export function gameColor(name: GameUiColorName, alpha = 255): Color {
  return colorFromHex(GAME_UI_COLORS[name], alpha);
}

export function colorFromHex(hex: string, alpha = 255): Color {
  const normalized = hex.replace("#", "");
  const value = Number.parseInt(normalized, 16);

  return new Color(
    (value >> 16) & 255,
    (value >> 8) & 255,
    value & 255,
    alpha,
  );
}
