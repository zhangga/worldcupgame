import type { ConfigGetClientResponse } from "../../services/api/ApiTypes";
import { normalizeClientFeatureConfig } from "../../services/api/ApiClient";

export type SettlementReminderAuthorizationStatus =
  | "unknown"
  | "authorized"
  | "denied";

export type SettlementReminderHiddenReason =
  | "feature_disabled"
  | "template_missing"
  | "template_pending_review";

export interface SettlementReminderSubscribeViewModelInput {
  config?: ConfigGetClientResponse | null;
  authorizationStatus?: SettlementReminderAuthorizationStatus;
}

export interface SettlementReminderSubscribeViewModel {
  visible: boolean;
  buttonEnabled: boolean;
  titleText: string;
  statusText: string;
  templateId?: string;
  hiddenReason?: SettlementReminderHiddenReason;
}

export function toSettlementReminderSubscribeViewModel(
  input: SettlementReminderSubscribeViewModelInput,
): SettlementReminderSubscribeViewModel {
  const config = normalizeClientFeatureConfig(input.config);
  const reminder = config.subscribe.settlementReminder;

  if (!config.featureFlags.subscribe.enabled) {
    return hiddenViewModel("feature_disabled");
  }

  if (reminder.templateStatus === "pending_review") {
    return hiddenViewModel("template_pending_review");
  }

  if (reminder.templateStatus !== "ready" || !reminder.templateId) {
    return hiddenViewModel("template_missing");
  }

  if (input.authorizationStatus === "denied") {
    return {
      visible: true,
      buttonEnabled: false,
      titleText: "赛后提醒",
      statusText: "已关闭赛后提醒，不再打扰",
      templateId: reminder.templateId,
    };
  }

  if (input.authorizationStatus === "authorized") {
    return {
      visible: true,
      buttonEnabled: false,
      titleText: "赛后提醒",
      statusText: "已订阅赛后结算提醒",
      templateId: reminder.templateId,
    };
  }

  return {
    visible: true,
    buttonEnabled: true,
    titleText: "赛后提醒",
    statusText: "赛后结算后提醒你领奖",
    templateId: reminder.templateId,
  };
}

export function shouldRequestSettlementReminderAuthorization(
  viewModel: SettlementReminderSubscribeViewModel,
): boolean {
  return viewModel.visible && viewModel.buttonEnabled && Boolean(viewModel.templateId);
}

function hiddenViewModel(
  hiddenReason: SettlementReminderHiddenReason,
): SettlementReminderSubscribeViewModel {
  return {
    visible: false,
    buttonEnabled: false,
    titleText: "赛后提醒",
    statusText: "",
    hiddenReason,
  };
}
