import type { ProblemStatementsReleaseMode } from "../enums.js";

export const PROBLEM_STATEMENTS_DEFAULT_OFFSET_MS = 48 * 60 * 60 * 1000;

export interface ProblemStatementsMeta {
  isReleased: boolean;
  releaseMode: ProblemStatementsReleaseMode;
  releaseAt: string | null;
  isDefault48h: boolean;
}

export interface ComputeProblemStatementsMetaInput {
  mode?: ProblemStatementsReleaseMode | null | undefined;
  releaseAt?: Date | string | null | undefined;
  startsAt?: Date | string | null | undefined;
  now?: Date | string | number | undefined;
}

function parseOptionalDate(
  value: Date | string | number | null | undefined,
): Date | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Computes problem-statements release state for a hackathon.
 * Missing/unset mode defaults to `"scheduled"` (`startsAt - 48h` when `releaseAt` is null).
 */
export function computeProblemStatementsMeta(
  input: ComputeProblemStatementsMetaInput,
): ProblemStatementsMeta {
  const releaseMode: ProblemStatementsReleaseMode = input.mode ?? "scheduled";
  const parsedReleaseAt = parseOptionalDate(input.releaseAt);
  const parsedStartsAt = parseOptionalDate(input.startsAt);
  const nowDate = parseOptionalDate(input.now) ?? new Date();

  const defaultReleaseAt =
    parsedStartsAt !== null
      ? new Date(parsedStartsAt.getTime() - PROBLEM_STATEMENTS_DEFAULT_OFFSET_MS)
      : null;

  const effectiveReleaseDate =
    releaseMode === "scheduled"
      ? (parsedReleaseAt ?? defaultReleaseAt)
      : null;

  let isReleased = false;
  if (releaseMode === "published") {
    isReleased = true;
  } else if (releaseMode === "scheduled") {
    isReleased =
      effectiveReleaseDate !== null &&
      nowDate.getTime() >= effectiveReleaseDate.getTime();
  }

  const isDefault48h =
    releaseMode === "scheduled" &&
    parsedReleaseAt === null &&
    effectiveReleaseDate !== null;

  return {
    isReleased,
    releaseMode,
    releaseAt:
      effectiveReleaseDate !== null ? effectiveReleaseDate.toISOString() : null,
    isDefault48h,
  };
}
