import type { SharedErrorCode } from "../constants/index.js";

export interface ValidationIssue {
  path: string;
  errorCode: SharedErrorCode;
  message: string;
}

export type ValidationResult<T> =
  | {
      ok: true;
      value: T;
    }
  | {
      ok: false;
      issues: readonly ValidationIssue[];
    };

export function success<T>(value: T): ValidationResult<T> {
  return {
    ok: true,
    value,
  };
}

export function failure(
  issues: readonly ValidationIssue[],
): ValidationResult<never> {
  return {
    ok: false,
    issues,
  };
}

export function issue(
  path: string,
  errorCode: SharedErrorCode,
  message: string,
): ValidationIssue {
  return {
    path,
    errorCode,
    message,
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isString(value: unknown): value is string {
  return typeof value === "string";
}

export function isIntegerInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

export function isOneOf<const TValues extends readonly string[]>(
  value: unknown,
  allowedValues: TValues,
): value is TValues[number] {
  return (
    typeof value === "string" &&
    allowedValues.includes(value as TValues[number])
  );
}
