import { describe, expect, it } from "vitest";
import { computeProblemStatementsMeta } from "./utils/problem-statements-release.js";

describe("computeProblemStatementsMeta", () => {
  const startsAt = "2027-01-10T09:00:00.000Z";
  const default48hIso = "2027-01-08T09:00:00.000Z";

  it("defaults missing/unset mode to scheduled at startsAt - 48h", () => {
    const meta = computeProblemStatementsMeta({
      mode: undefined,
      releaseAt: null,
      startsAt,
      now: "2027-01-08T08:59:59.000Z",
    });

    expect(meta).toEqual({
      isReleased: false,
      releaseMode: "scheduled",
      releaseAt: default48hIso,
      isDefault48h: true,
    });
  });

  it("releases at exact 48h cutoff and after cutoff", () => {
    const atCutoff = computeProblemStatementsMeta({
      mode: "scheduled",
      releaseAt: null,
      startsAt,
      now: default48hIso,
    });
    expect(atCutoff.isReleased).toBe(true);
    expect(atCutoff.isDefault48h).toBe(true);
    expect(atCutoff.releaseAt).toBe(default48hIso);

    const afterCutoff = computeProblemStatementsMeta({
      mode: "scheduled",
      releaseAt: null,
      startsAt,
      now: "2027-01-09T12:00:00.000Z",
    });
    expect(afterCutoff.isReleased).toBe(true);
  });

  it("uses custom releaseAt when provided in scheduled mode and sets isDefault48h=false", () => {
    const customReleaseAt = "2027-01-09T03:30:00.000Z";
    const beforeCustom = computeProblemStatementsMeta({
      mode: "scheduled",
      releaseAt: customReleaseAt,
      startsAt,
      now: "2027-01-09T03:29:59.000Z",
    });
    expect(beforeCustom).toEqual({
      isReleased: false,
      releaseMode: "scheduled",
      releaseAt: customReleaseAt,
      isDefault48h: false,
    });

    const atCustom = computeProblemStatementsMeta({
      mode: "scheduled",
      releaseAt: customReleaseAt,
      startsAt,
      now: customReleaseAt,
    });
    expect(atCustom.isReleased).toBe(true);
    expect(atCustom.isDefault48h).toBe(false);
  });

  it("always returns isReleased=true and releaseAt=null in published mode", () => {
    const meta = computeProblemStatementsMeta({
      mode: "published",
      releaseAt: "2027-01-12T00:00:00.000Z",
      startsAt,
      now: "2026-12-01T00:00:00.000Z",
    });
    expect(meta).toEqual({
      isReleased: true,
      releaseMode: "published",
      releaseAt: null,
      isDefault48h: false,
    });
  });

  it("always returns isReleased=false and releaseAt=null in hidden mode", () => {
    const meta = computeProblemStatementsMeta({
      mode: "hidden",
      releaseAt: "2026-01-01T00:00:00.000Z",
      startsAt,
      now: "2027-01-15T00:00:00.000Z",
    });
    expect(meta).toEqual({
      isReleased: false,
      releaseMode: "hidden",
      releaseAt: null,
      isDefault48h: false,
    });
  });

  it("returns unreleased and null releaseAt when scheduled without startsAt or releaseAt", () => {
    const meta = computeProblemStatementsMeta({
      mode: "scheduled",
      releaseAt: null,
      startsAt: null,
      now: "2027-01-15T00:00:00.000Z",
    });
    expect(meta).toEqual({
      isReleased: false,
      releaseMode: "scheduled",
      releaseAt: null,
      isDefault48h: false,
    });
  });
});
