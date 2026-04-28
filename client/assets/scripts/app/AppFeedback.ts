import type { ApiResponse } from "../services/api/ApiTypes";
import type { AppErrorState } from "./AppState";

export function toAppError<T>(
  response: ApiResponse<T>,
  fallbackMessage: string,
): AppErrorState {
  return {
    code: response.errorCode,
    message: response.message || fallbackMessage,
    requestId: response.requestId,
  };
}

export function getDisplayError(error?: AppErrorState): string {
  if (!error) {
    return "";
  }

  if (error.requestId) {
    return `${error.message} (${error.requestId})`;
  }

  return error.message;
}
