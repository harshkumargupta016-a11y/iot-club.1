import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ApiSuccessResponse, HackathonDto } from "@iot-club/shared";
import {
  clearTestDatabase,
  createTestContext,
  createUserAndLogin,
  destroyTestContext,
  type TestContext,
} from "./helpers/test-setup.js";

const PNG_1X1_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

describe("Hackathon Cover Image & Multiline Description Parity", () => {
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

  it("uploads, validates, serializes, and removes hackathon cover images and preserves blank lines", async () => {
    const core = await createUserAndLogin(ctx.app, {
      fullName: "Core Cover",
      email: "core-cover@iotclub.edu",
      role: "core",
    });
    const member = await createUserAndLogin(ctx.app, {
      fullName: "Member Cover",
      email: "member-cover@iotclub.edu",
      role: "member",
    });

    const now = Date.now();
    const multilineDesc =
      "Line one of the brief.\n\nLine two after a blank line.\n\n- Bullet A\n- Bullet B";

    const createRes = await request(ctx.app)
      .post("/api/v1/hackathons")
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({
        title: "Cover Image Sprint",
        slug: "cover-image-sprint",
        description: multilineDesc,
        venue: "IoT Lab",
        startsAt: new Date(now + 48 * 60 * 60 * 1000).toISOString(),
        endsAt: new Date(now + 72 * 60 * 60 * 1000).toISOString(),
        registrationOpensAt: new Date(now - 60 * 60 * 1000).toISOString(),
        registrationClosesAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
        submissionDeadline: new Date(now + 70 * 60 * 60 * 1000).toISOString(),
        minTeamSize: 1,
        maxTeamSize: 4,
        rubric: [{ key: "impact", label: "Impact", maxScore: 10, weight: 1 }],
      });
    expect(createRes.status).toBe(201);
    const created = (createRes.body as ApiSuccessResponse<HackathonDto>).data;
    expect(created.banner).toBeUndefined();
    expect(created.description).toBe(multilineDesc);

    // Non-staff cannot upload cover
    const forbiddenUpload = await request(ctx.app)
      .post(`/api/v1/hackathons/${created.id}/banner`)
      .set("Authorization", `Bearer ${member.accessToken}`)
      .attach("banner", PNG_1X1_BUFFER, {
        filename: "cover.png",
        contentType: "image/png",
      });
    expect(forbiddenUpload.status).toBe(403);

    // Missing file returns 400
    const missingFile = await request(ctx.app)
      .post(`/api/v1/hackathons/${created.id}/banner`)
      .set("Authorization", `Bearer ${core.accessToken}`);
    expect(missingFile.status).toBe(400);

    // Invalid image bytes return 400
    const invalidBytes = await request(ctx.app)
      .post(`/api/v1/hackathons/${created.id}/banner`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .attach("banner", Buffer.from("not-an-image"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(invalidBytes.status).toBe(400);

    // Valid upload succeeds and serializes banner
    const uploadRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${created.id}/banner`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .attach("banner", PNG_1X1_BUFFER, {
        filename: "cover.png",
        contentType: "image/png",
      })
      .field("alt", "Hackathon Banner");
    expect(uploadRes.status).toBe(200);
    const uploadedDto = (uploadRes.body as ApiSuccessResponse<HackathonDto>)
      .data;
    expect(uploadedDto.banner?.url).toBeTruthy();
    expect(uploadedDto.banner?.publicId).toBeTruthy();
    expect(uploadedDto.banner?.alt).toBe("Hackathon Banner");

    // Publish and verify public /slug/:slug payload includes banner and \n\n
    await request(ctx.app)
      .post(`/api/v1/hackathons/${created.id}/status`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({ status: "registration_open" });

    const updatedDesc = "Updated paragraph one.\n\nUpdated paragraph two.";
    const patchRes = await request(ctx.app)
      .patch(`/api/v1/hackathons/${created.id}`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({ description: updatedDesc });
    expect(patchRes.status).toBe(200);
    expect(
      (patchRes.body as ApiSuccessResponse<HackathonDto>).data.description,
    ).toBe(updatedDesc);

    const slugRes = await request(ctx.app).get(
      "/api/v1/hackathons/slug/cover-image-sprint",
    );
    expect(slugRes.status).toBe(200);
    const slugData = (
      slugRes.body as ApiSuccessResponse<{ hackathon: HackathonDto }>
    ).data;
    expect(slugData.hackathon.banner?.url).toBe(uploadedDto.banner?.url);
    expect(slugData.hackathon.description).toBe(updatedDesc);

    // Delete cover image
    const deleteRes = await request(ctx.app)
      .delete(`/api/v1/hackathons/${created.id}/banner`)
      .set("Authorization", `Bearer ${core.accessToken}`);
    expect(deleteRes.status).toBe(200);
    expect(
      (deleteRes.body as ApiSuccessResponse<HackathonDto>).data.banner,
    ).toBeUndefined();
  });
});
