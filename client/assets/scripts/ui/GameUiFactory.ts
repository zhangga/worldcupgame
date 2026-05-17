import {
  Button,
  Color,
  Graphics,
  Label,
  Node,
  UITransform,
  Vec3,
} from "cc";
import {
  colorFromHex,
  gameColor,
  GAME_UI_COLORS,
  GAME_UI_DIMENSIONS,
  GAME_UI_TYPOGRAPHY,
  type GameUiColorName,
} from "./GameUiTheme";

type Align = typeof Label.HorizontalAlign[keyof typeof Label.HorizontalAlign];
type VerticalAlign = typeof Label.VerticalAlign[keyof typeof Label.VerticalAlign];
type Overflow = typeof Label.Overflow[keyof typeof Label.Overflow];

export interface GameNodeOptions {
  name: string;
  parent: Node;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GameLabelOptions extends GameNodeOptions {
  text: string;
  fontSize?: number;
  color?: string | GameUiColorName;
  lineHeight?: number;
  horizontalAlign?: Align;
  verticalAlign?: VerticalAlign;
  overflow?: Overflow;
  enableWrapText?: boolean;
}

export interface GameCardOptions extends GameNodeOptions {
  fill?: string | GameUiColorName;
  stroke?: string | GameUiColorName;
  alpha?: number;
  strokeAlpha?: number;
  radius?: number;
  lineWidth?: number;
  shadow?: boolean;
}

export interface GameChipOptions extends GameNodeOptions {
  text: string;
  fill?: string | GameUiColorName;
  stroke?: string | GameUiColorName;
  color?: string | GameUiColorName;
  fontSize?: number;
}

export interface GameButtonOptions extends GameNodeOptions {
  label: string;
  onClick: () => void;
  target: unknown;
  variant?: "primary" | "secondary" | "accent" | "danger" | "ghost";
  fontSize?: number;
}

export interface GameStatBarOptions extends GameNodeOptions {
  label: string;
  value: number;
  maxValue?: number;
  fill?: string | GameUiColorName;
}

export interface GameAvatarOptions extends GameNodeOptions {
  uniformColor?: string;
  hairColor?: string;
  skinColor?: string;
}

export interface GamePitchPanelOptions extends GameNodeOptions {
  intensity?: "bright" | "deep";
}

export interface GamePlayerCardFrameOptions extends GameNodeOptions {
  accent?: string | GameUiColorName;
}

export interface GameRankShieldOptions extends GameNodeOptions {
  text: string;
  fill?: string | GameUiColorName;
  stroke?: string | GameUiColorName;
  color?: string | GameUiColorName;
  fontSize?: number;
}

export interface GameEquipmentChipOptions extends GameNodeOptions {
  text: string;
  fill?: string | GameUiColorName;
  iconFill?: string | GameUiColorName;
  color?: string | GameUiColorName;
  fontSize?: number;
}

export interface GameCompactAttributeMeterOptions extends GameNodeOptions {
  label: string;
  value: number;
  maxValue?: number;
  fill?: string | GameUiColorName;
}

export interface GameButtonBinding {
  node: Node;
  button: Button;
  label: Label;
}

export interface GameStatBarBinding {
  node: Node;
  fillNode: Node;
  label: Label;
}

export interface GameRankShieldBinding {
  node: Node;
  label: Label;
}

export interface GameCompactMeterBinding extends GameStatBarBinding {
  trackNode: Node;
  trackWidth: number;
  valueLabel: Label;
}

export function createGameLabel(options: GameLabelOptions): Label {
  const node = createGameNode(options);
  const label = node.addComponent(Label);
  label.string = options.text;
  label.fontSize = options.fontSize ?? GAME_UI_TYPOGRAPHY.body;
  label.lineHeight = options.lineHeight ?? label.fontSize + 6;
  label.color = resolveColor(options.color ?? "ink");
  label.horizontalAlign =
    options.horizontalAlign ?? Label.HorizontalAlign.CENTER;
  label.verticalAlign = options.verticalAlign ?? Label.VerticalAlign.CENTER;
  label.overflow = options.overflow ?? Label.Overflow.CLAMP;
  label.enableWrapText = options.enableWrapText ?? true;

  return label;
}

export function createGameCard(options: GameCardOptions): Node {
  const node = createGameNode(options);
  paintRoundRect(node, {
    width: options.width,
    height: options.height,
    radius: options.radius ?? GAME_UI_DIMENSIONS.cardRadius,
    fill: resolveColor(options.fill ?? "card", options.alpha ?? 238),
    stroke: options.stroke
      ? resolveColor(options.stroke, options.strokeAlpha ?? 190)
      : resolveColor("white", 150),
    lineWidth: options.lineWidth ?? 2,
    shadow: options.shadow,
  });

  return node;
}

export function createGameChip(options: GameChipOptions): Label {
  const node = createGameCard({
    name: options.name,
    parent: options.parent,
    x: options.x,
    y: options.y,
    width: options.width,
    height: options.height,
    fill: options.fill ?? "navy",
    stroke: options.stroke ?? "white",
    alpha: 238,
    radius: GAME_UI_DIMENSIONS.chipRadius,
    shadow: true,
  });

  return createGameLabel({
    name: `${options.name}Label`,
    parent: node,
    text: options.text,
    x: 0,
    y: 0,
    width: options.width - 14,
    height: options.height,
    fontSize: options.fontSize ?? GAME_UI_TYPOGRAPHY.chip,
    color: options.color ?? "white",
  });
}

export function createGameButton(options: GameButtonOptions): GameButtonBinding {
  const palette = getButtonPalette(options.variant ?? "primary");
  const node = createGameCard({
    name: options.name,
    parent: options.parent,
    x: options.x,
    y: options.y,
    width: options.width,
    height: Math.max(options.height, GAME_UI_DIMENSIONS.touchTargetMin),
    fill: palette.fill,
    stroke: palette.stroke,
    alpha: palette.alpha,
    radius: GAME_UI_DIMENSIONS.cardRadius,
  });
  const button = node.addComponent(Button);
  node.on(Button.EventType.CLICK, options.onClick, options.target);

  const label = createGameLabel({
    name: `${options.name}Label`,
    parent: node,
    text: options.label,
    x: 0,
    y: 0,
    width: options.width - 16,
    height: Math.max(options.height, GAME_UI_DIMENSIONS.touchTargetMin),
    fontSize: options.fontSize ?? GAME_UI_TYPOGRAPHY.body,
    color: palette.text,
  });

  return {
    node,
    button,
    label,
  };
}

export function createStatBar(options: GameStatBarOptions): GameStatBarBinding {
  const node = createGameCard({
    name: options.name,
    parent: options.parent,
    x: options.x,
    y: options.y,
    width: options.width,
    height: options.height,
    fill: "cardSoft",
    stroke: "white",
    radius: 8,
  });
  const maxValue = Math.max(options.maxValue ?? 20, 1);
  const ratio = Math.max(0, Math.min(1, options.value / maxValue));
  const fillWidth = Math.max(10, (options.width - 12) * ratio);
  const fillNode = createGameNode({
    name: `${options.name}Fill`,
    parent: node,
    x: -options.width / 2 + 6 + fillWidth / 2,
    y: 0,
    width: fillWidth,
    height: options.height - 10,
  });
  paintRoundRect(fillNode, {
    width: fillWidth,
    height: options.height - 10,
    radius: 7,
    fill: resolveColor(options.fill ?? "primary", 220),
  });
  const label = createGameLabel({
    name: `${options.name}Label`,
    parent: node,
    text: `${options.label} ${options.value}`,
    x: 0,
    y: 0,
    width: options.width - 16,
    height: options.height,
    fontSize: GAME_UI_TYPOGRAPHY.small,
    color: "ink",
  });

  return {
    node,
    fillNode,
    label,
  };
}

export function createPitchPanel(options: GamePitchPanelOptions): Node {
  const root = createGameCard({
    ...options,
    fill: options.intensity === "deep" ? "stadiumDark" : "pitchDeep",
    stroke: "cyan",
    alpha: 245,
    strokeAlpha: 95,
    radius: GAME_UI_DIMENSIONS.cardRadius,
    lineWidth: 2,
    shadow: true,
  });

  createGameCard({
    name: `${options.name}HorizonGlow`,
    parent: root,
    x: 0,
    y: options.height * 0.32,
    width: options.width - 42,
    height: 34,
    fill: "stadiumGlow",
    stroke: "stadiumGlow",
    alpha: 82,
    radius: 8,
    lineWidth: 0,
  });

  const pitch = createGameNode({
    name: `${options.name}PerspectivePitch`,
    parent: root,
    x: 0,
    y: -options.height * 0.1,
    width: options.width,
    height: options.height,
  });
  paintTrapezoid(pitch, {
    topWidth: options.width * 0.48,
    bottomWidth: options.width * 0.92,
    height: options.height * 0.68,
    fill: resolveColor("pitchMid", 238),
    stroke: resolveColor("fieldLine", 95),
    lineWidth: 2,
  });

  const leftLane = createGameNode({
    name: `${options.name}PitchStripeLeft`,
    parent: root,
    x: -options.width * 0.22,
    y: -options.height * 0.12,
    width: options.width * 0.22,
    height: options.height * 0.62,
  });
  paintTrapezoid(leftLane, {
    topWidth: options.width * 0.08,
    bottomWidth: options.width * 0.2,
    height: options.height * 0.62,
    fill: resolveColor("pitchBright", 44),
  });

  const rightLane = createGameNode({
    name: `${options.name}PitchStripeRight`,
    parent: root,
    x: options.width * 0.22,
    y: -options.height * 0.12,
    width: options.width * 0.22,
    height: options.height * 0.62,
  });
  paintTrapezoid(rightLane, {
    topWidth: options.width * 0.08,
    bottomWidth: options.width * 0.2,
    height: options.height * 0.62,
    fill: resolveColor("pitchShade", 52),
  });

  createGameCard({
    name: `${options.name}CenterCircle`,
    parent: root,
    x: 0,
    y: -options.height * 0.08,
    width: 164,
    height: 92,
    fill: "fieldLine",
    stroke: "fieldLine",
    alpha: 22,
    strokeAlpha: 100,
    radius: 46,
    lineWidth: 2,
  });
  createGameCard({
    name: `${options.name}CenterLine`,
    parent: root,
    x: 0,
    y: -options.height * 0.08,
    width: options.width * 0.68,
    height: 2,
    fill: "fieldLine",
    stroke: "fieldLine",
    alpha: 88,
    radius: 0,
    lineWidth: 0,
  });

  return root;
}

export function createPlayerCardFrame(
  options: GamePlayerCardFrameOptions,
): Node {
  const root = createGameCard({
    ...options,
    fill: "cardFrame",
    stroke: options.accent ?? "cyan",
    alpha: 248,
    strokeAlpha: 190,
    radius: 8,
    lineWidth: 2,
    shadow: true,
  });

  createGameCard({
    name: `${options.name}Inner`,
    parent: root,
    x: 0,
    y: 0,
    width: options.width - 24,
    height: options.height - 24,
    fill: "cardSurface",
    stroke: options.accent ?? "cyan",
    alpha: 245,
    strokeAlpha: 115,
    radius: 8,
    lineWidth: 2,
  });
  createGameCard({
    name: `${options.name}NamePlate`,
    parent: root,
    x: 0,
    y: -options.height * 0.34,
    width: options.width - 36,
    height: 52,
    fill: "cardSurfaceDark",
    stroke: options.accent ?? "cyan",
    alpha: 235,
    strokeAlpha: 135,
    radius: 8,
    lineWidth: 2,
  });
  createGameCard({
    name: `${options.name}TopShine`,
    parent: root,
    x: 0,
    y: options.height * 0.38,
    width: options.width - 44,
    height: 18,
    fill: options.accent ?? "cyan",
    stroke: options.accent ?? "cyan",
    alpha: 68,
    radius: 8,
    lineWidth: 0,
  });

  return root;
}

export function createRankShield(
  options: GameRankShieldOptions,
): GameRankShieldBinding {
  const node = createGameNode(options);
  paintRankShield(node, {
    width: options.width,
    height: options.height,
    fill: resolveColor(options.fill ?? "rankTraining", 245),
    stroke: resolveColor(options.stroke ?? "white", 220),
    lineWidth: 2,
  });
  const label = createGameLabel({
    name: `${options.name}Label`,
    parent: node,
    text: options.text,
    x: 0,
    y: options.height * 0.04,
    width: options.width - 14,
    height: options.height * 0.72,
    fontSize: options.fontSize ?? GAME_UI_TYPOGRAPHY.chip,
    color: options.color ?? "white",
  });

  return {
    node,
    label,
  };
}

export function createEquipmentChip(options: GameEquipmentChipOptions): Label {
  const node = createGameCard({
    name: options.name,
    parent: options.parent,
    x: options.x,
    y: options.y,
    width: options.width,
    height: options.height,
    fill: options.fill ?? "cardSurfaceDark",
    stroke: "white",
    alpha: 238,
    strokeAlpha: 120,
    radius: GAME_UI_DIMENSIONS.chipRadius,
    shadow: true,
  });
  createGameCard({
    name: `${options.name}Icon`,
    parent: node,
    x: -options.width / 2 + 22,
    y: 0,
    width: 22,
    height: 22,
    fill: options.iconFill ?? "highlightGold",
    stroke: "white",
    alpha: 235,
    strokeAlpha: 150,
    radius: 6,
    lineWidth: 1,
  });

  return createGameLabel({
    name: `${options.name}Label`,
    parent: node,
    text: options.text,
    x: 12,
    y: 0,
    width: options.width - 48,
    height: options.height,
    fontSize: options.fontSize ?? GAME_UI_TYPOGRAPHY.chip,
    color: options.color ?? "white",
    horizontalAlign: Label.HorizontalAlign.LEFT,
  });
}

export function createCompactAttributeMeter(
  options: GameCompactAttributeMeterOptions,
): GameCompactMeterBinding {
  const node = createGameNode(options);
  const label = createGameLabel({
    name: `${options.name}Label`,
    parent: node,
    text: options.label,
    x: -options.width / 2 + 38,
    y: 0,
    width: 76,
    height: options.height,
    fontSize: GAME_UI_TYPOGRAPHY.small,
    color: "white",
    horizontalAlign: Label.HorizontalAlign.LEFT,
  });
  const valueLabel = createGameLabel({
    name: `${options.name}ValueLabel`,
    parent: node,
    text: `${options.value}`,
    x: options.width / 2 - 28,
    y: 0,
    width: 54,
    height: options.height,
    fontSize: GAME_UI_TYPOGRAPHY.small,
    color: "highlightGold",
  });
  const trackWidth = options.width - 140;
  const trackNode = createGameNode({
    name: `${options.name}Track`,
    parent: node,
    x: 32,
    y: 0,
    width: trackWidth,
    height: 14,
  });
  paintRoundRect(trackNode, {
    width: trackWidth,
    height: 14,
    radius: 7,
    fill: resolveColor("meterTrack", 95),
    stroke: resolveColor("white", 70),
    lineWidth: 1,
  });
  const maxValue = Math.max(options.maxValue ?? 99, 1);
  const ratio = Math.max(0, Math.min(1, options.value / maxValue));
  const fillWidth = Math.max(8, trackWidth * ratio);
  const fillNode = createGameNode({
    name: `${options.name}Fill`,
    parent: trackNode,
    x: -trackWidth / 2 + fillWidth / 2,
    y: 0,
    width: fillWidth,
    height: 12,
  });
  paintRoundRect(fillNode, {
    width: fillWidth,
    height: 12,
    radius: 6,
    fill: resolveColor(options.fill ?? "meterFill", 235),
  });

  return {
    node,
    trackNode,
    trackWidth,
    fillNode,
    label,
    valueLabel,
  };
}

export function createPlayerAvatarPlaceholder(options: GameAvatarOptions): Node {
  const root = createGameCard({
    name: options.name,
    parent: options.parent,
    x: options.x,
    y: options.y,
    width: options.width,
    height: options.height,
    fill: "cardGreen",
    stroke: "white",
    radius: 8,
  });
  const body = createShapeNode(
    `${options.name}Body`,
    root,
    0,
    -options.height * 0.2,
    options.width * 0.48,
    options.height * 0.38,
    options.uniformColor ?? GAME_UI_COLORS.primary,
    8,
  );
  createShapeNode(
    `${options.name}Head`,
    root,
    0,
    options.height * 0.12,
    options.width * 0.33,
    options.width * 0.33,
    options.skinColor ?? "#ffe2b8",
    options.width * 0.16,
  );
  createShapeNode(
    `${options.name}Hair`,
    root,
    0,
    options.height * 0.23,
    options.width * 0.38,
    options.height * 0.1,
    options.hairColor ?? "#111827",
    8,
  );
  createShapeNode(
    `${options.name}Shadow`,
    root,
    0,
    -options.height * 0.39,
    options.width * 0.56,
    options.height * 0.08,
    "#111827",
    12,
    40,
  );

  return body.parent ?? root;
}

export function paintRankShield(
  node: Node,
  options: {
    width: number;
    height: number;
    fill: Color;
    stroke?: Color;
    lineWidth?: number;
  },
): Graphics {
  const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
  const halfWidth = options.width / 2;
  const halfHeight = options.height / 2;

  graphics.clear();
  graphics.fillColor = options.fill;
  graphics.moveTo(-halfWidth * 0.72, halfHeight);
  graphics.lineTo(halfWidth * 0.72, halfHeight);
  graphics.lineTo(halfWidth, halfHeight * 0.12);
  graphics.lineTo(0, -halfHeight);
  graphics.lineTo(-halfWidth, halfHeight * 0.12);
  graphics.close();
  graphics.fill();

  if (options.stroke) {
    graphics.lineWidth = options.lineWidth ?? 2;
    graphics.strokeColor = options.stroke;
    graphics.moveTo(-halfWidth * 0.72, halfHeight);
    graphics.lineTo(halfWidth * 0.72, halfHeight);
    graphics.lineTo(halfWidth, halfHeight * 0.12);
    graphics.lineTo(0, -halfHeight);
    graphics.lineTo(-halfWidth, halfHeight * 0.12);
    graphics.close();
    graphics.stroke();
  }

  return graphics;
}

export function paintRoundRect(
  node: Node,
  options: {
    width: number;
    height: number;
    radius: number;
    fill: Color;
    stroke?: Color;
    lineWidth?: number;
    shadow?: boolean;
  },
): Graphics {
  const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
  graphics.clear();
  if (options.shadow) {
    graphics.fillColor = resolveColor("shadow", 42);
    graphics.roundRect(
      -options.width / 2 + 0,
      -options.height / 2 - 7,
      options.width,
      options.height,
      options.radius,
    );
    graphics.fill();
  }

  graphics.fillColor = options.fill;
  graphics.roundRect(
    -options.width / 2,
    -options.height / 2,
    options.width,
    options.height,
    options.radius,
  );
  graphics.fill();

  if (options.stroke) {
    graphics.lineWidth = options.lineWidth ?? 2;
    graphics.strokeColor = options.stroke;
    graphics.roundRect(
      -options.width / 2,
      -options.height / 2,
      options.width,
      options.height,
      options.radius,
    );
    graphics.stroke();
  }

  return graphics;
}

function paintTrapezoid(
  node: Node,
  options: {
    topWidth: number;
    bottomWidth: number;
    height: number;
    fill: Color;
    stroke?: Color;
    lineWidth?: number;
  },
): Graphics {
  const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
  const halfHeight = options.height / 2;

  graphics.clear();
  graphics.fillColor = options.fill;
  graphics.moveTo(-options.topWidth / 2, halfHeight);
  graphics.lineTo(options.topWidth / 2, halfHeight);
  graphics.lineTo(options.bottomWidth / 2, -halfHeight);
  graphics.lineTo(-options.bottomWidth / 2, -halfHeight);
  graphics.close();
  graphics.fill();

  if (options.stroke) {
    graphics.lineWidth = options.lineWidth ?? 2;
    graphics.strokeColor = options.stroke;
    graphics.moveTo(-options.topWidth / 2, halfHeight);
    graphics.lineTo(options.topWidth / 2, halfHeight);
    graphics.lineTo(options.bottomWidth / 2, -halfHeight);
    graphics.lineTo(-options.bottomWidth / 2, -halfHeight);
    graphics.close();
    graphics.stroke();
  }

  return graphics;
}

export function createGameNode(options: GameNodeOptions): Node {
  const node = new Node(options.name);
  node.parent = options.parent;
  node.setPosition(new Vec3(options.x, options.y, 0));
  node.addComponent(UITransform).setContentSize(options.width, options.height);

  return node;
}

function createShapeNode(
  name: string,
  parent: Node,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  radius: number,
  alpha = 255,
): Node {
  const node = createGameNode({
    name,
    parent,
    x,
    y,
    width,
    height,
  });
  paintRoundRect(node, {
    width,
    height,
    radius,
    fill: colorFromHex(fill, alpha),
  });

  return node;
}

function resolveColor(color: string | GameUiColorName, alpha = 255): Color {
  if (color in GAME_UI_COLORS) {
    return gameColor(color as GameUiColorName, alpha);
  }

  return colorFromHex(color, alpha);
}

function getButtonPalette(
  variant: NonNullable<GameButtonOptions["variant"]>,
): { fill: GameUiColorName; stroke: GameUiColorName; text: GameUiColorName; alpha: number } {
  if (variant === "accent") {
    return { fill: "accent", stroke: "white", text: "ink", alpha: 255 };
  }

  if (variant === "danger") {
    return { fill: "danger", stroke: "white", text: "white", alpha: 245 };
  }

  if (variant === "secondary") {
    return { fill: "card", stroke: "primary", text: "primaryDark", alpha: 245 };
  }

  if (variant === "ghost") {
    return { fill: "cardSoft", stroke: "white", text: "muted", alpha: 225 };
  }

  return { fill: "primary", stroke: "white", text: "white", alpha: 245 };
}
