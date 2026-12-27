import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ApiSuccessResponse, HackathonDto } from "@iot-club/shared";
import { HackathonModel } from "../src/db/models/hackathon.model.js";
import {
  clearTestDatabase,
  createTestContext,
  createUserAndLogin,
  destroyTestContext,
  type TestContext,
} from "./helpers/test-setup.js";

describe("Homepage Public Hackathons Data", () => {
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

  it("excludes draft hackathons and exposes upcoming hackathons with cover and registrationOpensAt", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Admin Home",
      email: "admin-home-hack@iotclub.edu",
      role: "admin",
    });

    const now = Date.now();
    const opensAt = new Date(now + 10 * 60 * 60 * 1000);

    await HackathonModel.create({
      title: "Draft Hidden Hackathon",
      slug: "draft-hidden-hackathon",
      description: "Should not appear on public homepage.",
      venue: "Lab 1",
      status: "draft",
      startsAt: new Date(now + 48 * 60 * 60 * 1000),
      endsAt: new Date(now + 72 * 60 * 60 * 1000),
      registrationOpensAt: opensAt,
      registrationClosesAt: new Date(now + 24 * 60 * 60 * 1000),
      submissionDeadline: new Date(now + 70 * 60 * 60 * 1000),
      minTeamSize: 1,
      maxTeamSize: 4,
      rubric: [{ key: "eng", label: "Engineering", maxScore: 10, weight: 1 }],
      createdBy: new mongoose.Types.ObjectId(admin.userId),
    });

    const upcomingHack = await HackathonModel.create({
      title: "Upcoming Homepage Hackathon",
      slug: "upcoming-homepage-hackathon",
      description: "Should appear on public homepage with cover.",
      venue: "Main Auditorium",
      status: "upcoming",
      startsAt: new Date(now + 48 * 60 * 60 * 1000),
      endsAt: new Date(now + 72 * 60 * 60 * 1000),
      registrationOpensAt: opensAt,
      registrationClosesAt: new Date(now + 24 * 60 * 60 * 1000),
      submissionDeadline: new Date(now + 70 * 60 * 60 * 1000),
      minTeamSize: 1,
      maxTeamSize: 4,
      rubric: [{ key: "eng", label: "Engineering", maxScore: 10, weight: 1 }],
      banner: {
        url: "https://res.cloudinary.com/demo/image/upload/v1/hack-cover.webp",
        publicId: "hackathons/hack-cover",
        alt: "Hack Cover",
      },
      createdBy: new mongoose.Types.ObjectId(admin.userId),
    });

    const res = await request(ctx.app).get("/api/v1/hackathons");
    expect(res.status).toBe(200);
    const items = (res.body as ApiSuccessResponse<HackathonDto[]>).data;
    expect(items.some((h) => h.slug === "draft-hidden-hackathon")).toBe(false);

    const found = items.find((h) => h.id === upcomingHack._id.toString());
    expect(found).toBeDefined();
    expect(found?.status).toBe("upcoming");
    expect(found?.registrationOpensAt).toBe(opensAt.toISOString());
    expect(found?.banner?.url).toBe(
      "https://res.cloudinary.com/demo/image/upload/v1/hack-cover.webp",
    );
  });
});
