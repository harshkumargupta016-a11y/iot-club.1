import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ApiSuccessResponse, HackathonDto } from "@iot-club/shared";
import { AuditLogModel } from "../src/db/models/audit-log.model.js";
import {
  clearTestDatabase,
  createTestContext,
  createUserAndLogin,
  destroyTestContext,
  type TestContext,
} from "./helpers/test-setup.js";

interface HackathonDetailBody {
  hackathon: HackathonDto;
}

describe("Hackathon Problem Statements Release Control & Gating", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await destroyTestContext(ctx);
  });

  beforeEach(async () => {
    await clearTestDatabase(ctx);
  });

  async function seedHackathonWithDrafts(
    adminToken: string,
    overrides: {
      startsAtOffsetHours: number;
      mode?: "hidden" | "scheduled" | "published";
      releaseAt?: string | null;
    },
  ) {
    const now = Date.now();
    const startsAt = new Date(
      now + overrides.startsAtOffsetHours * 60 * 60 * 1000,
    );
    const endsAt = new Date(startsAt.getTime() + 12 * 60 * 60 * 1000);
    const regOpens = new Date(now - 24 * 60 * 60 * 1000);
    const regCloses = new Date(startsAt.getTime() - 1 * 60 * 60 * 1000);
    const submissionDeadline = new Date(endsAt.getTime() - 1 * 60 * 60 * 1000);

    const createRes = await request(ctx.app)
      .post("/api/v1/hackathons")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Release Gate Hackathon",
        slug: "release-gate-hackathon",
        description: "Testing server-side problem statement release gating.",
        venue: "IoT Lab",
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        registrationOpensAt: regOpens.toISOString(),
        registrationClosesAt: regCloses.toISOString(),
        submissionDeadline: submissionDeadline.toISOString(),
        minTeamSize: 1,
        maxTeamSize: 4,
        rubric: [{ key: "eng", label: "Engineering", maxScore: 10, weight: 1 }],
        tracks: ["IoT"],
        problemStatements: [
          {
            id: "ps-secret-1",
            code: "PS 01",
            track: "IoT",
            title: "Secret Grid Challenge",
            summary: "Confidential summary",
            description: "Confidential description",
          },
        ],
        ...(overrides.mode
          ? { problemStatementsReleaseMode: overrides.mode }
          : {}),
        ...(overrides.releaseAt !== undefined
          ? { problemStatementsReleaseAt: overrides.releaseAt }
          : {}),
      });
    expect(createRes.status).toBe(201);
    const created = (createRes.body as ApiSuccessResponse<HackathonDto>).data;

    const statusRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${created.id}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "registration_open" });
    expect(statusRes.status).toBe(200);

    return created;
  }

  it("hides unreleased drafts from public and participants while keeping them visible to staff", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Admin Gate",
      email: "admin-gate@iotclub.edu",
      role: "admin",
    });
    const member = await createUserAndLogin(ctx.app, {
      fullName: "Member Gate",
      email: "member-gate@iotclub.edu",
      role: "member",
    });

    // Starts in 72h -> default 48h release is 24h in the future (unreleased)
    const created = await seedHackathonWithDrafts(admin.accessToken, {
      startsAtOffsetHours: 72,
      mode: "scheduled",
    });

    // Public GET by ID
    const pubDetail = await request(ctx.app).get(
      `/api/v1/hackathons/${created.id}`,
    );
    expect(pubDetail.status).toBe(200);
    expect(pubDetail.headers["cache-control"]).toBe("no-store");
    const pubDetailBody =
      pubDetail.body as ApiSuccessResponse<HackathonDetailBody>;
    expect(pubDetailBody.data.hackathon.problemStatements).toEqual([]);
    expect(pubDetailBody.data.hackathon.problemStatementsMeta).toMatchObject({
      isReleased: false,
      releaseMode: "scheduled",
      isDefault48h: true,
    });
    expect(JSON.stringify(pubDetail.body)).not.toContain("Secret Grid Challenge");

    // Public GET by slug
    const pubSlug = await request(ctx.app).get(
      `/api/v1/hackathons/slug/${created.slug}`,
    );
    expect(pubSlug.status).toBe(200);
    const pubSlugBody = pubSlug.body as ApiSuccessResponse<HackathonDetailBody>;
    expect(pubSlugBody.data.hackathon.problemStatements).toEqual([]);

    // Public GET list
    const pubList = await request(ctx.app).get("/api/v1/hackathons");
    expect(pubList.status).toBe(200);
    const pubListBody = pubList.body as ApiSuccessResponse<HackathonDto[]>;
    expect(pubListBody.data[0]?.problemStatements).toEqual([]);

    // Member GET by ID still cannot see unreleased drafts
    const memberDetail = await request(ctx.app)
      .get(`/api/v1/hackathons/${created.id}`)
      .set("Authorization", `Bearer ${member.accessToken}`);
    expect(memberDetail.status).toBe(200);
    const memberDetailBody =
      memberDetail.body as ApiSuccessResponse<HackathonDetailBody>;
    expect(memberDetailBody.data.hackathon.problemStatements).toEqual([]);

    // Staff (admin) GET still sees drafted problem statements
    const staffDetail = await request(ctx.app)
      .get(`/api/v1/hackathons/${created.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(staffDetail.status).toBe(200);
    const staffDetailBody =
      staffDetail.body as ApiSuccessResponse<HackathonDetailBody>;
    expect(staffDetailBody.data.hackathon.problemStatements).toHaveLength(1);
    expect(staffDetailBody.data.hackathon.problemStatements?.[0]?.title).toBe(
      "Secret Grid Challenge",
    );
  });

  it("enforces RBAC on release updates and exposes statements when published or past cutoff", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Admin Publish",
      email: "admin-pub@iotclub.edu",
      role: "admin",
    });
    const member = await createUserAndLogin(ctx.app, {
      fullName: "Member NoWrite",
      email: "member-nowrite@iotclub.edu",
      role: "member",
    });

    const created = await seedHackathonWithDrafts(admin.accessToken, {
      startsAtOffsetHours: 72,
      mode: "hidden",
    });

    // Unauthenticated PATCH -> 401
    const unauthPatch = await request(ctx.app)
      .patch(`/api/v1/hackathons/${created.id}`)
      .send({ problemStatementsReleaseMode: "published" });
    expect(unauthPatch.status).toBe(401);

    // Non-privileged member PATCH -> 403
    const memberPatch = await request(ctx.app)
      .patch(`/api/v1/hackathons/${created.id}`)
      .set("Authorization", `Bearer ${member.accessToken}`)
      .send({ problemStatementsReleaseMode: "published" });
    expect(memberPatch.status).toBe(403);

    // Hidden mode blocks public access
    const hiddenRes = await request(ctx.app).get(
      `/api/v1/hackathons/${created.id}`,
    );
    const hiddenBody =
      hiddenRes.body as ApiSuccessResponse<HackathonDetailBody>;
    expect(hiddenBody.data.hackathon.problemStatements).toEqual([]);
    expect(hiddenBody.data.hackathon.problemStatementsMeta).toEqual({
      isReleased: false,
      releaseMode: "hidden",
      releaseAt: null,
      isDefault48h: false,
    });

    // Admin schedules a past custom releaseAt -> released immediately
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    const schedRes = await request(ctx.app)
      .patch(`/api/v1/hackathons/${created.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        problemStatementsReleaseMode: "scheduled",
        problemStatementsReleaseAt: pastIso,
      });
    expect(schedRes.status).toBe(200);

    const pubReleased = await request(ctx.app).get(
      `/api/v1/hackathons/${created.id}`,
    );
    expect(pubReleased.status).toBe(200);
    const pubReleasedBody =
      pubReleased.body as ApiSuccessResponse<HackathonDetailBody>;
    expect(pubReleasedBody.data.hackathon.problemStatements).toHaveLength(1);
    expect(pubReleasedBody.data.hackathon.problemStatementsMeta).toEqual({
      isReleased: true,
      releaseMode: "scheduled",
      releaseAt: pastIso,
      isDefault48h: false,
    });

    // Empty string resets custom releaseAt back to 48h default
    const resetRes = await request(ctx.app)
      .patch(`/api/v1/hackathons/${created.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        problemStatementsReleaseMode: "scheduled",
        problemStatementsReleaseAt: "",
      });
    expect(resetRes.status).toBe(200);
    const resetBody = resetRes.body as ApiSuccessResponse<HackathonDto>;
    expect(resetBody.data.problemStatementsMeta?.isDefault48h).toBe(true);
    expect(resetBody.data.problemStatementsMeta?.isReleased).toBe(false);

    // Verify audit log recorded the update
    const audit = await AuditLogModel.findOne({
      targetId: created.id,
      action: "HACKATHON_UPDATED",
    })
      .sort({ createdAt: -1 })
      .lean();
    expect(audit).toBeTruthy();
  });
});
