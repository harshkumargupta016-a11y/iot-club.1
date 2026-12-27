import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  EventDto,
  HackathonDto,
} from "@iot-club/shared";
import { EventModel } from "../src/db/models/event.model.js";
import { HackathonModel } from "../src/db/models/hackathon.model.js";
import {
  clearTestDatabase,
  createTestContext,
  createUserAndLogin,
  destroyTestContext,
  type TestContext,
} from "./helpers/test-setup.js";

describe("Hackathon Upcoming Status, Transitions, and Registration Gate", () => {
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

  it("supports draft -> upcoming -> registration_open transitions and rejects invalid transitions", async () => {
    const core = await createUserAndLogin(ctx.app, {
      fullName: "Core Organizer",
      email: "core-upcoming@iotclub.edu",
      role: "core",
    });
    const member = await createUserAndLogin(ctx.app, {
      fullName: "Member User",
      email: "member-upcoming@iotclub.edu",
      role: "member",
    });

    const now = Date.now();
    const createRes = await request(ctx.app)
      .post("/api/v1/hackathons")
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({
        title: "Upcoming Sprint",
        slug: "upcoming-sprint",
        description: "Testing upcoming lifecycle status.",
        venue: "IoT Lab",
        startsAt: new Date(now + 48 * 60 * 60 * 1000).toISOString(),
        endsAt: new Date(now + 72 * 60 * 60 * 1000).toISOString(),
        registrationOpensAt: new Date(now - 60 * 60 * 1000).toISOString(),
        registrationClosesAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
        submissionDeadline: new Date(now + 70 * 60 * 60 * 1000).toISOString(),
        minTeamSize: 1,
        maxTeamSize: 4,
        rubric: [{ key: "impact", label: "Impact", maxScore: 10, weight: 1 }],
        tracks: ["Hardware"],
      });
    expect(createRes.status).toBe(201);
    const hackathonId = (createRes.body as ApiSuccessResponse<HackathonDto>)
      .data.id;

    // Non-staff cannot transition status
    const forbiddenRes = await request(ctx.app)
      .patch(`/api/v1/hackathons/${hackathonId}/status`)
      .set("Authorization", `Bearer ${member.accessToken}`)
      .send({ status: "upcoming" });
    expect(forbiddenRes.status).toBe(403);

    // draft -> upcoming via PATCH
    const toUpcoming = await request(ctx.app)
      .patch(`/api/v1/hackathons/${hackathonId}/status`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({ status: "upcoming" });
    expect(toUpcoming.status).toBe(200);
    expect(
      (toUpcoming.body as ApiSuccessResponse<HackathonDto>).data.status,
    ).toBe("upcoming");

    // Invalid: upcoming -> in_progress
    const invalidRes = await request(ctx.app)
      .patch(`/api/v1/hackathons/${hackathonId}/status`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({ status: "in_progress" });
    expect(invalidRes.status).toBe(409);

    // upcoming -> registration_open
    const toOpen = await request(ctx.app)
      .patch(`/api/v1/hackathons/${hackathonId}/status`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({ status: "registration_open" });
    expect(toOpen.status).toBe(200);
    expect((toOpen.body as ApiSuccessResponse<HackathonDto>).data.status).toBe(
      "registration_open",
    );

    // Invalid: registration_open -> upcoming
    const backToUpcoming = await request(ctx.app)
      .patch(`/api/v1/hackathons/${hackathonId}/status`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({ status: "upcoming" });
    expect(backToUpcoming.status).toBe(409);
  });

  it("blocks team creation and registration while upcoming and exposes upcoming on public endpoints", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Admin Host",
      email: "admin-upcoming-gate@iotclub.edu",
      role: "admin",
    });
    const participant = await createUserAndLogin(ctx.app, {
      fullName: "Participant One",
      email: "participant-upcoming@iotclub.edu",
      role: "participant",
    });

    const now = Date.now();
    const opensAtIso = new Date(now + 12 * 60 * 60 * 1000).toISOString();

    const draftDoc = await HackathonModel.create({
      title: "Secret Draft Hackathon",
      slug: "secret-draft-hackathon",
      description: "Should remain hidden from public.",
      venue: "Lab A",
      status: "draft",
      startsAt: new Date(now + 48 * 60 * 60 * 1000),
      endsAt: new Date(now + 72 * 60 * 60 * 1000),
      registrationOpensAt: new Date(opensAtIso),
      registrationClosesAt: new Date(now + 24 * 60 * 60 * 1000),
      submissionDeadline: new Date(now + 70 * 60 * 60 * 1000),
      minTeamSize: 1,
      maxTeamSize: 4,
      rubric: [{ key: "eng", label: "Engineering", maxScore: 10, weight: 1 }],
      tracks: ["Hardware"],
      createdBy: new mongoose.Types.ObjectId(admin.userId),
    });

    const upcomingDoc = await HackathonModel.create({
      title: "Public Upcoming Hackathon",
      slug: "public-upcoming-hackathon",
      description: "Visible publicly before registration opens.",
      venue: "Main Auditorium",
      status: "upcoming",
      startsAt: new Date(now + 48 * 60 * 60 * 1000),
      endsAt: new Date(now + 72 * 60 * 60 * 1000),
      registrationOpensAt: new Date(opensAtIso),
      registrationClosesAt: new Date(now + 24 * 60 * 60 * 1000),
      submissionDeadline: new Date(now + 70 * 60 * 60 * 1000),
      minTeamSize: 1,
      maxTeamSize: 4,
      rubric: [{ key: "eng", label: "Engineering", maxScore: 10, weight: 1 }],
      tracks: ["Hardware"],
      createdBy: new mongoose.Types.ObjectId(admin.userId),
    });

    // Public list excludes draft and includes upcoming
    const listRes = await request(ctx.app).get("/api/v1/hackathons");
    expect(listRes.status).toBe(200);
    const items = (listRes.body as ApiSuccessResponse<HackathonDto[]>).data;
    expect(items.some((h) => h.id === draftDoc._id.toString())).toBe(false);
    expect(items.some((h) => h.id === upcomingDoc._id.toString())).toBe(true);

    // Public detail hides draft (404) and exposes upcoming (200)
    const draftDetail = await request(ctx.app).get(
      `/api/v1/hackathons/${draftDoc._id.toString()}`,
    );
    expect(draftDetail.status).toBe(404);

    const upcomingDetail = await request(ctx.app).get(
      `/api/v1/hackathons/slug/public-upcoming-hackathon`,
    );
    expect(upcomingDetail.status).toBe(200);

    // Team creation blocked while upcoming with registrationOpensAt in message
    const createTeamRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${upcomingDoc._id.toString()}/teams`)
      .set("Authorization", `Bearer ${participant.accessToken}`)
      .send({
        name: "Early Birds",
        track: "Hardware",
        needsPowerSocket: false,
        leader: {
          fullName: "Upcoming Participant",
          enrollmentNumber: "23BTUP01",
          phone: "9876543210",
        },
      });
    expect(createTeamRes.status).toBe(403);
    const errBody = createTeamRes.body as ApiErrorResponse;
    expect(errBody.error.message).toContain(opensAtIso);
  });

  it("handles PATCH /api/v1/events/:id/status on legacy event documents without 500", async () => {
    const core = await createUserAndLogin(ctx.app, {
      fullName: "Core Event Admin",
      email: "core-legacy-event@iotclub.edu",
      role: "core",
    });

    const now = Date.now();
    const legacyEventId = new mongoose.Types.ObjectId();
    // Insert a minimal legacy-shaped event missing optional/newer fields
    await EventModel.collection.insertOne({
      _id: legacyEventId,
      title: "Legacy Event",
      slug: "legacy-event",
      description: "Legacy event record.",
      type: "workshop",
      mode: "in_person",
      venue: "Lab",
      startsAt: new Date(now + 24 * 60 * 60 * 1000),
      endsAt: new Date(now + 26 * 60 * 60 * 1000),
      registrationClosesAt: new Date(now + 20 * 60 * 60 * 1000),
      attendancePoints: 10,
      requiresPayment: false,
      status: "draft",
      isPublic: true,
      createdBy: new mongoose.Types.ObjectId(core.userId),
      coOrganizers: [],
      faqs: [],
      tags: [],
      registrationFields: [],
      mentors: [],
      sponsors: [],
      problemStatements: [],
      createdAt: new Date(now - 60 * 60 * 1000),
      updatedAt: new Date(now - 60 * 60 * 1000),
    });

    const patchRes = await request(ctx.app)
      .patch(`/api/v1/events/${legacyEventId.toString()}/status`)
      .set("Authorization", `Bearer ${core.accessToken}`)
      .send({ status: "published" });
    expect(patchRes.status).toBe(200);
    expect((patchRes.body as ApiSuccessResponse<EventDto>).data.status).toBe(
      "published",
    );
  });
});
