import type { ProblemStatementsMeta } from "@iot-club/shared";
import { formatDateTime } from "../../../lib/format-date";

export interface ProblemStatementsNoticeCopy {
  heading: string;
  message: string;
  expectedReleaseFormatted: string | null;
}

export function getProblemStatementsNoticeCopy(
  meta: ProblemStatementsMeta | undefined,
): ProblemStatementsNoticeCopy {
  const formattedRelease =
    meta?.releaseMode === "scheduled" && meta.releaseAt
      ? formatDateTime(meta.releaseAt)
      : "";

  if (meta?.releaseMode === "scheduled" && formattedRelease) {
    return {
      heading: "Problem Statements Coming Soon",
      message: meta.isDefault48h
        ? "Problem statements will be released 48 hours before the event."
        : "Problem statements will be released before the event.",
      expectedReleaseFormatted: formattedRelease,
    };
  }

  return {
    heading: "Problem Statements Coming Soon",
    message: "Problem statements will be announced soon.",
    expectedReleaseFormatted: null,
  };
}
