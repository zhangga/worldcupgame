export type CoreUiProductSurface =
  | "onboarding"
  | "matchList"
  | "matchDetail"
  | "predictionPanel"
  | "playerHome"
  | "settlementClaim"
  | "resourceAllocation";

export type CoreUiStateKey = "loading" | "empty" | "error" | "disabled";

export type CoreUiStateCopy = Record<
  CoreUiProductSurface,
  Record<CoreUiStateKey, string>
>;

export const CORE_UI_PRODUCT_SURFACES: CoreUiProductSurface[] = [
  "onboarding",
  "matchList",
  "matchDetail",
  "predictionPanel",
  "playerHome",
  "settlementClaim",
  "resourceAllocation",
];

export const CORE_UI_STATE_COPY: CoreUiStateCopy = {
  onboarding: {
    loading: "正在创建球员",
    empty: "选择模板，创建你的夏日主角",
    error: "创建球员失败，请稍后再试",
    disabled: "先补齐球员信息再开赛",
  },
  matchList: {
    loading: "赛程加载中",
    empty: "今天暂无可预测比赛",
    error: "读取赛程失败，请稍后重试",
    disabled: "创建球员后再查看今日赛程",
  },
  matchDetail: {
    loading: "比赛详情加载中",
    empty: "请先选择比赛",
    error: "读取比赛详情失败",
    disabled: "比赛已锁盘",
  },
  predictionPanel: {
    loading: "预测提交中",
    empty: "选择一个预测层级开始提交",
    error: "预测提交失败，请稍后重试",
    disabled: "该层预测已提交",
  },
  playerHome: {
    loading: "球员资料加载中",
    empty: "等待创建",
    error: "球员资料读取失败，请稍后重试",
    disabled: "创建球员后开放主页操作",
  },
  settlementClaim: {
    loading: "奖励加载中",
    empty: "暂无赛后奖励",
    error: "领取失败，请稍后重试",
    disabled: "暂无可领取奖励",
  },
  resourceAllocation: {
    loading: "升级中",
    empty: "请先创建球员",
    error: "升级失败，请稍后重试",
    disabled: "训练点不足，先完成赛后奖励",
  },
};
