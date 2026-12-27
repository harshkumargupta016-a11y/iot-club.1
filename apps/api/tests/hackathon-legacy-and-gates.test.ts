import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ApiSuccessResponse, HackathonDto } from "@iot-club/shared";
import { HackathonModel } from "../src/db/models/hackathon.model.js";
import { backfillRequiredHackathonFields } from "../src/services/hackathons/hackathon-phase.service.js";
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

describe("Hackathon Legacy Document Safety & Time-Gate Boundaries", () => {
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

  it("handles status transitions and payment-qr upload/delete on legacy hackathons missing venue & registrationOpensAt", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Admin Legacy",
      email: "admin-legacy@iotclub.edu",
      role: "admin",
    });

    const now = Date.now();
    const legacyId = new mongoose.Types.ObjectId();
    await HackathonModel.collection.insertOne({
      _id: legacyId,
      title: "Legacy Hackathon",
      slug: "legacy-hackathon",
      description: "Created before venue and registrationOpensAt were required",
      status: "draft",
      startsAt: new Date(now + 24 * 60 * 60 * 1000),
      endsAt: new Date(now + 48 * 60 * 60 * 1000),
      registrationClosesAt: new Date(now + 12 * 60 * 60 * 1000),
      submissionDeadline: new Date(now + 46 * 60 * 60 * 1000),
      minTeamSize: 1,
      maxTeamSize: 4,
      rubric: [{ key: "impact", label: "Impact", maxScore: 10, weight: 1 }],
      requiresPayment: true,
      feeAmount: 200,
      upiId: "club@upi",
      bankingName: "IoT Club",
      tracks: ["Hardware"],
      schedule: [],
      problemStatements: [],
      createdBy: new mongoose.Types.ObjectId(admin.userId),
      createdAt: new Date(now - 60 * 60 * 1000),
      updatedAt: new Date(now - 60 * 60 * 1000),
    });

    const statusRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${legacyId.toString()}/status`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ status: "registration_open" });
    expect(statusRes.status).toBe(200);
    expect(
      (statusRes.body as ApiSuccessResponse<HackathonDto>).data.status,
    ).toBe("registration_open");

    const uploadRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${legacyId.toString()}/payment-qr`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .attach("qr", PNG_1X1_BUFFER, {
        filename: "qr.png",
        contentType: "image/png",
      });
    expect(uploadRes.status).toBe(200);
    expect(
      (uploadRes.body as ApiSuccessResponse<HackathonDto>).data.paymentQrUrl,
    ).toBeTruthy();

    const deleteRes = await request(ctx.app)
      .delete(`/api/v1/hackathons/${legacyId.toString()}/payment-qr`)
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(deleteRes.status).toBe(200);
    expect(
      (deleteRes.body as ApiSuccessResponse<HackathonDto>).data.paymentQrUrl,
    ).toBeUndefined();

    const { updatedCount } = await backfillRequiredHackathonFields();
    expect(updatedCount).toBe(1);
    const secondRun = await backfillRequiredHackathonFields();
    expect(secondRun.updatedCount).toBe(0);
  });

  it("enforces registrationOpensAt and registrationClosesAt gates even when startsAt is after registrationClosesAt", async () => {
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

    const now = Date.now();
    const futureOpenRes = await request(ctx.app)
      .post("/api/v1/hackathons")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        title: "Future Open Hackathon",
        description: "Registration opens in the future",
        venue: "Main Hall",
        startsAt: new Date(now + 48 * 60 * 60 * 1000).toISOString(),
        endsAt: new Date(now + 72 * 60 * 60 * 1000).toISOString(),
        registrationOpensAt: new Date(now + 2 * 60 * 60 * 1000).toISOString(),
        registrationClosesAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
        submissionDeadline: new Date(now + 70 * 60 * 60 * 1000).toISOString(),
        minTeamSize: 1,
        maxTeamSize: 3,
        rubric: [{ key: "tech", label: "Tech", maxScore: 10, weight: 1 }],
        tracks: ["IoT"],
      });
    expect(futureOpenRes.status).toBe(201);
    const futureId = (futureOpenRes.body as ApiSuccessResponse<HackathonDto>)
      .data.id;

    await request(ctx.app)
      .post(`/api/v1/hackathons/${futureId}/status`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ status: "registration_open" });

    const beforeOpenRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${futureId}/teams`)
      .set("Authorization", `Bearer ${member.accessToken}`)
      .send({
        name: "Early Birds",
        track: "IoT",
        leader: {
          fullName: "Gate Member",
          enrollmentNumber: "23BTGATE1",
          phone: "9876543210",
        },
      });
    expect(beforeOpenRes.status).toBe(403);

    const closedHackathonId = new mongoose.Types.ObjectId();
    await HackathonModel.collection.insertOne({
      _id: closedHackathonId,
      title: "Closed Window Hackathon",
      slug: "closed-window-hackathon",
      description: "Registration closed before startsAt",
      venue: "Main Hall",
      status: "registration_open",
      startsAt: new Date(now + 24 * 60 * 60 * 1000),
      endsAt: new Date(now + 48 * 60 * 60 * 1000),
      registrationOpensAt: new Date(now - 48 * 60 * 60 * 1000),
      registrationClosesAt: new Date(now - 60 * 1000),
      submissionDeadline: new Date(now + 46 * 60 * 60 * 1000),
      minTeamSize: 1,
      maxTeamSize: 3,
      rubric: [{ key: "tech", label: "Tech", maxScore: 10, weight: 1 }],
      requiresPayment: false,
      tracks: ["IoT"],
      schedule: [],
      problemStatements: [],
      createdBy: new mongoose.Types.ObjectId(admin.userId),
      createdAt: new Date(now - 48 * 60 * 60 * 1000),
      updatedAt: new Date(now - 48 * 60 * 60 * 1000),
    });

    const afterCloseRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${closedHackathonId.toString()}/teams`)
      .set("Authorization", `Bearer ${member.accessToken}`)
      .send({
        name: "Late Birds",
        track: "IoT",
        leader: {
          fullName: "Gate Member",
          enrollmentNumber: "23BTGATE1",
          phone: "9876543210",
        },
      });
    expect(afterCloseRes.status).toBe(403);
  });
});
