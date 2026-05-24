export type PosterTemplateId =
  | "poster_promotion_static"
  | "poster_magic_hit_static"
  | "poster_pk_report_static";

export type PosterTemplateType =
  | "promotion"
  | "magic_hit"
  | "pk_report";

export const POSTER_MINI_PROGRAM_CODE_PROMPT = "扫码回到夏日足球杯";

export interface PosterRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PosterPalette {
  background: string;
  surface: string;
  accent: string;
  accentSecondary: string;
  text: string;
  textOnDark: string;
}

export interface PosterTemplate {
  id: PosterTemplateId;
  name: string;
  type: PosterTemplateType;
  packageName: "art-social";
  size: {
    width: 1080;
    height: 1440;
  };
  assetIds: {
    background: string;
    avatarPlaceholder: string;
    miniProgramCodePlaceholder: string;
    opponentAvatarPlaceholder?: string;
  };
  fields: readonly string[];
  copy: {
    projectName: "夏日足球杯";
    eyebrow: string;
    title: string;
    subtitle: string;
    primaryMetricLabel: string;
    hitResultText: string;
    footer: string;
    miniProgramCodePlaceholder: string;
  };
  palette: PosterPalette;
  layout: Record<string, PosterRect>;
  sampleData: PosterFieldData;
}

export interface PosterFieldData {
  projectName: string;
  playerName: string;
  rankLabel: string;
  previousRankLabel?: string;
  newRankLabel?: string;
  opponentName?: string;
  scoreText?: string;
  hitResultText: string;
  miniProgramCodePlaceholder: string;
}

export interface PosterPreviewModel {
  template: PosterTemplate;
  data: PosterFieldData;
  title: string;
  shareTitle: string;
  shareQuery: Record<string, string>;
}

export const POSTER_TEMPLATE_CATALOG: readonly PosterTemplate[] = [
  {
    id: "poster_promotion_static",
    name: "晋升卡",
    type: "promotion",
    packageName: "art-social",
    size: {
      width: 1080,
      height: 1440,
    },
    assetIds: {
      background: "poster_promotion_static_1080x1440",
      avatarPlaceholder: "placeholder_player_silhouette",
      miniProgramCodePlaceholder: "placeholder_mini_program_code",
    },
    fields: [
      "projectName",
      "playerName",
      "rankLabel",
      "previousRankLabel",
      "newRankLabel",
      "hitResultText",
      "miniProgramCodePlaceholder",
    ],
    copy: {
      projectName: "夏日足球杯",
      eyebrow: "成长时刻",
      title: "晋升成功",
      subtitle: "一路训练，终于站上新台阶",
      primaryMetricLabel: "新段位",
      hitResultText: "从训练营冲到预备队",
      footer: "扫码查看我的足球传奇",
      miniProgramCodePlaceholder: POSTER_MINI_PROGRAM_CODE_PROMPT,
    },
    palette: {
      background: "#16a34a",
      surface: "#f8fafc",
      accent: "#facc15",
      accentSecondary: "#2563eb",
      text: "#111827",
      textOnDark: "#ffffff",
    },
    layout: {
      projectName: { x: 72, y: 72, w: 456, h: 64 },
      avatar: { x: 318, y: 220, w: 444, h: 444 },
      title: { x: 72, y: 706, w: 936, h: 124 },
      playerName: { x: 120, y: 852, w: 840, h: 72 },
      rankLabel: { x: 150, y: 954, w: 780, h: 150 },
      result: { x: 128, y: 1128, w: 824, h: 92 },
      miniProgramCode: { x: 450, y: 1198, w: 180, h: 180 },
      footer: { x: 72, y: 1388, w: 936, h: 32 },
    },
    sampleData: {
      projectName: "夏日足球杯",
      playerName: "晴空前锋",
      rankLabel: "预备队",
      previousRankLabel: "训练营",
      newRankLabel: "预备队",
      hitResultText: "从训练营冲到预备队",
      miniProgramCodePlaceholder: POSTER_MINI_PROGRAM_CODE_PROMPT,
    },
  },
  {
    id: "poster_magic_hit_static",
    name: "神预测命中卡",
    type: "magic_hit",
    packageName: "art-social",
    size: {
      width: 1080,
      height: 1440,
    },
    assetIds: {
      background: "poster_magic_hit_static_1080x1440",
      avatarPlaceholder: "placeholder_player_silhouette",
      miniProgramCodePlaceholder: "placeholder_mini_program_code",
    },
    fields: [
      "projectName",
      "playerName",
      "rankLabel",
      "scoreText",
      "hitResultText",
      "miniProgramCodePlaceholder",
    ],
    copy: {
      projectName: "夏日足球杯",
      eyebrow: "趣味预测",
      title: "神预测命中",
      subtitle: "比分和关键事件都猜中了",
      primaryMetricLabel: "命中结果",
      hitResultText: "比分 2:1 + 红牌事件",
      footer: "扫码挑战同一场预测",
      miniProgramCodePlaceholder: POSTER_MINI_PROGRAM_CODE_PROMPT,
    },
    palette: {
      background: "#2563eb",
      surface: "#f8fafc",
      accent: "#f97316",
      accentSecondary: "#16a34a",
      text: "#111827",
      textOnDark: "#ffffff",
    },
    layout: {
      projectName: { x: 72, y: 72, w: 456, h: 64 },
      avatar: { x: 332, y: 208, w: 416, h: 416 },
      title: { x: 72, y: 668, w: 936, h: 124 },
      scoreText: { x: 156, y: 828, w: 768, h: 148 },
      playerName: { x: 120, y: 1004, w: 840, h: 70 },
      result: { x: 128, y: 1104, w: 824, h: 92 },
      miniProgramCode: { x: 450, y: 1198, w: 180, h: 180 },
      footer: { x: 72, y: 1388, w: 936, h: 32 },
    },
    sampleData: {
      projectName: "夏日足球杯",
      playerName: "晴空前锋",
      rankLabel: "主力",
      scoreText: "2 : 1",
      hitResultText: "比分 2:1 + 红牌事件",
      miniProgramCodePlaceholder: POSTER_MINI_PROGRAM_CODE_PROMPT,
    },
  },
  {
    id: "poster_pk_report_static",
    name: "PK 战报",
    type: "pk_report",
    packageName: "art-social",
    size: {
      width: 1080,
      height: 1440,
    },
    assetIds: {
      background: "poster_pk_report_static_1080x1440",
      avatarPlaceholder: "placeholder_player_silhouette",
      opponentAvatarPlaceholder: "placeholder_player_silhouette",
      miniProgramCodePlaceholder: "placeholder_mini_program_code",
    },
    fields: [
      "projectName",
      "playerName",
      "opponentName",
      "rankLabel",
      "scoreText",
      "hitResultText",
      "miniProgramCodePlaceholder",
    ],
    copy: {
      projectName: "夏日足球杯",
      eyebrow: "好友切磋",
      title: "PK 战报",
      subtitle: "属性对决，看看谁更会踢",
      primaryMetricLabel: "最终比分",
      hitResultText: "关键反击锁定胜局",
      footer: "扫码生成你的战报",
      miniProgramCodePlaceholder: POSTER_MINI_PROGRAM_CODE_PROMPT,
    },
    palette: {
      background: "#111827",
      surface: "#f8fafc",
      accent: "#facc15",
      accentSecondary: "#dc2626",
      text: "#111827",
      textOnDark: "#ffffff",
    },
    layout: {
      projectName: { x: 72, y: 72, w: 456, h: 64 },
      leftAvatar: { x: 116, y: 236, w: 304, h: 304 },
      rightAvatar: { x: 660, y: 236, w: 304, h: 304 },
      scoreText: { x: 414, y: 322, w: 252, h: 128 },
      title: { x: 72, y: 636, w: 936, h: 124 },
      playerName: { x: 100, y: 804, w: 380, h: 74 },
      opponentName: { x: 600, y: 804, w: 380, h: 74 },
      result: { x: 128, y: 1022, w: 824, h: 112 },
      miniProgramCode: { x: 450, y: 1198, w: 180, h: 180 },
      footer: { x: 72, y: 1388, w: 936, h: 32 },
    },
    sampleData: {
      projectName: "夏日足球杯",
      playerName: "晴空前锋",
      opponentName: "海风铁卫",
      rankLabel: "主力",
      scoreText: "3 : 2",
      hitResultText: "关键反击锁定胜局",
      miniProgramCodePlaceholder: POSTER_MINI_PROGRAM_CODE_PROMPT,
    },
  },
];

export function listPosterTemplates(): readonly PosterTemplate[] {
  return POSTER_TEMPLATE_CATALOG;
}

export function getPosterTemplate(
  templateId: PosterTemplateId,
): PosterTemplate {
  const template = POSTER_TEMPLATE_CATALOG.find(
    (item) => item.id === templateId,
  );

  if (!template) {
    return POSTER_TEMPLATE_CATALOG[0];
  }

  return template;
}

export function buildPosterPreviewModel(
  templateId: PosterTemplateId,
  data?: Partial<PosterFieldData>,
): PosterPreviewModel {
  const template = getPosterTemplate(templateId);
  const posterData = {
    ...template.sampleData,
    ...data,
    projectName: "夏日足球杯",
    miniProgramCodePlaceholder:
      data?.miniProgramCodePlaceholder ??
      template.copy.miniProgramCodePlaceholder,
  };

  return {
    template,
    data: posterData,
    title: `${template.copy.projectName} · ${template.name}`,
    shareTitle: `${posterData.playerName}的${template.name}`,
    shareQuery: {
      poster: template.id,
      source: "poster_mvp",
    },
  };
}

export function formatPosterPreviewText(model: PosterPreviewModel): string {
  const data = model.data;
  const lines = [
    model.title,
    `${model.template.copy.eyebrow}｜${model.template.copy.title}`,
    `球员：${data.playerName}`,
    `段位：${data.rankLabel}`,
  ];

  if (data.scoreText) {
    lines.push(`比分：${data.scoreText}`);
  }

  if (data.opponentName) {
    lines.push(`对手：${data.opponentName}`);
  }

  lines.push(`结果：${data.hitResultText}`);
  lines.push(`码位：${data.miniProgramCodePlaceholder}`);
  return lines.join("\n");
}
