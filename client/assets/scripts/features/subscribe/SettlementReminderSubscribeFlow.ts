import type { ApiClient } from "../../services/api/ApiClient";
import type {
  ConfigGetClientResponse,
  SubscribeRecordSettlementReminderPreferenceResponse,
} from "../../services/api/ApiTypes";
import type { PlatformAdapter } from "../../services/platform/PlatformAdapter";
import {
  shouldRequestSettlementReminderAuthorization,
  toSettlementReminderSubscribeViewModel,
  type SettlementReminderAuthorizationStatus,
  type SettlementReminderSubscribeViewModel,
} from "./SettlementReminderSubscribeViewModel";

const SETTLEMENT_REMINDER_FAILURE_MESSAGE =
  "赛后提醒暂时无法开启，请稍后再试";
const SETTLEMENT_REMINDER_NO_MATCH_MESSAGE = "暂无可提醒的比赛";

export type SettlementReminderRuntimeStatus =
  | "authorized"
  | "denied"
  | "skipped"
  | "failed";

export interface SettlementReminderRuntimeRequestInput {
  config?: ConfigGetClientResponse | null;
  authorizationStatus?: SettlementReminderAuthorizationStatus;
  matchId?: string;
  subscribeApi?: Pick<
    ApiClient["subscribe"],
    "recordSettlementReminderPreference"
  >;
  platform?: Pick<PlatformAdapter, "requestSubscribeMessage">;
}

export interface SettlementReminderRuntimeRequestResult {
  status: SettlementReminderRuntimeStatus;
  viewModel: SettlementReminderSubscribeViewModel;
  message: string;
  recordedPreference?: SubscribeRecordSettlementReminderPreferenceResponse;
}

export async function requestSettlementReminderAuthorization(
  input: SettlementReminderRuntimeRequestInput,
): Promise<SettlementReminderRuntimeRequestResult> {
  const viewModel = toSettlementReminderSubscribeViewModel({
    config: input.config,
    authorizationStatus: input.authorizationStatus,
  });

  if (!shouldRequestSettlementReminderAuthorization(viewModel)) {
    return {
      status: "skipped",
      viewModel,
      message: viewModel.statusText,
    };
  }

  if (!input.matchId) {
    return failedResult(viewModel, SETTLEMENT_REMINDER_NO_MATCH_MESSAGE);
  }

  if (!input.subscribeApi || !input.platform?.requestSubscribeMessage) {
    return failedResult(viewModel);
  }

  const platformResult = await input.platform.requestSubscribeMessage(
    viewModel.templateId!,
  );

  if (!platformResult.ok) {
    return failedResult(viewModel);
  }

  const recordResponse =
    await input.subscribeApi.recordSettlementReminderPreference({
      templateId: viewModel.templateId!,
      matchId: input.matchId,
      status: platformResult.status,
    });

  if (!recordResponse.ok || !recordResponse.data) {
    return failedResult(viewModel, recordResponse);
  }

  const nextViewModel = toSettlementReminderSubscribeViewModel({
    config: input.config,
    authorizationStatus: recordResponse.data.status,
  });

  return {
    status: recordResponse.data.status,
    viewModel: nextViewModel,
    message: recordResponse.data.message || nextViewModel.statusText,
    recordedPreference: recordResponse.data,
  };
}

export function formatSettlementReminderRuntimeFailureMessage(_input?: {
  errorCode?: string;
  message?: string;
}): string {
  return SETTLEMENT_REMINDER_FAILURE_MESSAGE;
}

function failedResult(
  viewModel: SettlementReminderSubscribeViewModel,
  reason?: string | { errorCode?: string; message?: string },
): SettlementReminderRuntimeRequestResult {
  return {
    status: "failed",
    viewModel,
    message:
      typeof reason === "string"
        ? reason
        : formatSettlementReminderRuntimeFailureMessage(reason),
  };
}
