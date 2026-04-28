import type { SharedErrorCode } from "../constants/errors.js";

export type EntityId = string;
export type OpenId = string;
export type UnionId = string;
export type IsoDateTimeString = string;

export interface AuditFields {
  createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
  requestId: string;
}

export interface ApiFailure {
  ok: false;
  errorCode: SharedErrorCode;
  message: string;
  requestId: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
