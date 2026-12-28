import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventDto, HackathonDto } from "@iot-club/shared";
import { loadEnv } from "../src/config/env.js";
import { HackathonModel } from "../src/db/models/hackathon.model.js";
import { mediaStorage } from "../src/lib/cloudinary.js";
import {
  emailService,
  setEmailTestTransport,
  type BrevoEmailPayload,
} from "../src/services/email.service.js";
import {
  clearTestDatabase,
  createTestContext,
  createUserAndLogin,
  destroyTestContext,
  type TestContext,
} from "./helpers/test-setup.js";

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe("Core Team Payment Verification Pending Notifications", () => {
  let ctx: TestContext;
  const capturedBrevo: Array<{
    payload: BrevoEmailPayload;
    headers: Record<string, string>;
  }> = [];

  beforeAll(async () => {
    const realSendMail = emailService.sendMail.bind(emailService);
    ctx = await createTestContext();
    emailService.sendMail = realSendMail;
    process.env["EMAIL_ENABLED"] = "true";
    process.env["BREVO_API_KEY"] = "brevo-test-key-core-alerts";
    process.env["EMAIL_FROM_ADDRESS"] = "club@iotclub.test";
    process.env["EMAIL_FROM_NAME"] = "IoT Club";
    loadEnv(true);
  });

  beforeEach(async () => {
    await clearTestDatabase(ctx);
    capturedBrevo.length = 0;
    setEmailTestTransport((payload, headers) => {
      capturedBrevo.push({ payload, headers });
    });
    vi.spyOn(mediaStorage, "uploadImage").mockResolvedValue({
      url: "https://res.cloudinary.com/demo/image/upload/v1/proof.png",
      publicId: "iot-club/payments/proof-1",
    });
  });

  afterAll(async () => {
    setEmailTestTransport(null);
    vi.restoreAllMocks();
    await destroyTestContext(ctx);
  });

  it("notifies deduplicated core/admin recipients on paid event payment submission and skips free events", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Admin Verifier",
      email: "admin-verifier@iot.test",
      enrollmentNumber: "2024IOT101",
      role: "admin",
    });
    await createUserAndLogin(ctx.app, {
      fullName: "Core Verifier",
      email: "core-verifier@iot.test",
      enrollmentNumber: "2024IOT102",
      role: "core",
    });
    const student = await createUserAndLogin(ctx.app, {
      fullName: "Aarav Sharma",
      email: "aarav-student@iot.test",
      enrollmentNumber: "2024IOT103",
      role: "member",
    });

    const now = Date.now();
    const startsAt = new Date(now + 86_400_000).toISOString();
    const endsAt = new Date(now + 90_000_000).toISOString();
    const regOpens = new Date(now - 3_600_000).toISOString();
    const regCloses = new Date(now + 43_200_000).toISOString();

    // 1. Paid Event
    const paidRes = await request(ctx.app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        title: "Paid ESP32 Bootcamp",
        slug: "paid-esp32-bootcamp-alerts",
        description: "Hands-on ESP32 workshop.",
        type: "workshop",
        mode: "in_person",
        venue: "IoT Lab 1",
        startsAt,
        endsAt,
        registrationOpensAt: regOpens,
        registrationClosesAt: regCloses,
        requiresPayment: true,
        feeAmount: 250,
        upiId: "iotclub@upi",
        bankingName: "IoT Club",
      });
    expect(paidRes.status).toBe(201);
    const paidEvent = (paidRes.body as { data: EventDto }).data;

    await request(ctx.app)
      .post(`/api/v1/events/${paidEvent.id}/status`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ status: "published" })
      .expect(200);

    // Student registers with UTR then uploads screenshot -> triggers core-team notification
    const regRes = await request(ctx.app)
      .post(`/api/v1/events/${paidEvent.id}/register`)
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ utrNumber: "112233445566", nonRefundableAccepted: true });
    expect(regRes.status).toBe(201);
    const regId = (regRes.body as { data: { id: string } }).data.id;

    // Not yet pending_verification until screenshot is uploaded
    expect(capturedBrevo).toHaveLength(0);

    const uploadRes = await request(ctx.app)
      .post(
        `/api/v1/events/${paidEvent.id}/registrations/${regId}/payment-screenshot`,
      )
      .set("Authorization", `Bearer ${student.accessToken}`)
      .attach("screenshot", VALID_PNG, {
        filename: "proof.png",
        contentType: "image/png",
      });
    expect(uploadRes.status).toBe(200);
    expect(capturedBrevo).toHaveLength(1);

    const alert = capturedBrevo[0]?.payload;
    if (!alert) throw new Error("Expected core-team event alert email");

    expect(alert.subject).toContain("Payment Verification Pending");
    expect(alert.subject).toContain("Paid ESP32 Bootcamp");
    expect(alert.htmlContent).toContain("#F1ECE3");
    expect(alert.htmlContent).toContain("#FAF7F2");
    expect(alert.htmlContent).toContain("#F2E2B6");
    expect(alert.htmlContent).toContain("VERIFICATION PENDING");
    expect(alert.htmlContent).toContain("112233445566");
    expect(alert.htmlContent).toContain(`/dashboard/events/${paidEvent.id}`);
    expect(alert.textContent).toContain(`/dashboard/events/${paidEvent.id}`);

    const allRecipients = [
      ...alert.to.map((r) => r.email),
      ...(alert.bcc ?? []).map((r) => r.email),
    ];
    expect(allRecipients).toContain("admin-verifier@iot.test");
    expect(allRecipients).toContain("core-verifier@iot.test");
    expect(new Set(allRecipients).size).toBe(allRecipients.length);

    // 2. Free Event -> zero core-team payment notifications
    capturedBrevo.length = 0;
    const freeRes = await request(ctx.app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        title: "Free Intro Session",
        slug: "free-intro-session-alerts",
        description: "Open intro session.",
        type: "session",
        mode: "in_person",
        venue: "Seminar Hall",
        startsAt,
        endsAt,
        registrationOpensAt: regOpens,
        registrationClosesAt: regCloses,
        requiresPayment: false,
      });
    expect(freeRes.status).toBe(201);
    const freeEvent = (freeRes.body as { data: EventDto }).data;

    await request(ctx.app)
      .post(`/api/v1/events/${freeEvent.id}/status`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ status: "published" })
      .expect(200);

    await request(ctx.app)
      .post(`/api/v1/events/${freeEvent.id}/register`)
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({})
      .expect(201);

    expect(capturedBrevo).toHaveLength(0);
  });

  it("notifies core team on paid hackathon team submission and does not fail registration if Brevo errors", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Hack Admin",
      email: "hack-verifier@iot.test",
      enrollmentNumber: "2024IOT201",
      role: "admin",
    });
    const leader = await createUserAndLogin(ctx.app, {
      fullName: "Team Captain",
      email: "team-captain@iot.test",
      enrollmentNumber: "2024IOT202",
      role: "member",
    });

    const now = Date.now();
    const createHackRes = await request(ctx.app)
      .post("/api/v1/hackathons")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        title: "Hardware Sprint 2026",
        slug: "hardware-sprint-alerts",
        description: "Build IoT prototypes.",
        venue: "Main Hall",
        startsAt: new Date(now + 172_800_000).toISOString(),
        endsAt: new Date(now + 259_200_000).toISOString(),
        registrationOpensAt: new Date(now - 3_600_000).toISOString(),
        registrationClosesAt: new Date(now + 86_400_000).toISOString(),
        submissionDeadline: new Date(now + 250_000_000).toISOString(),
        minTeamSize: 1,
        maxTeamSize: 4,
        tracks: ["Robotics"],
        rubric: [{ key: "demo", label: "Demo", maxScore: 50, weight: 1 }],
        requiresPayment: true,
        feeAmount: 400,
        upiId: "iotclub@upi",
        bankingName: "IoT Club",
      });
    expect(createHackRes.status).toBe(201);
    const hack = (createHackRes.body as { data: HackathonDto }).data;

    await HackathonModel.updateOne(
      { _id: hack.id },
      { $set: { status: "registration_open" } },
    );

    const teamRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${hack.id}/teams`)
      .set("Authorization", `Bearer ${leader.accessToken}`)
      .send({
        name: "CircuitBreakers",
        track: "Robotics",
        projectType: "hardware",
        leader: {
          fullName: "Team Captain",
          email: "team-captain@iot.test",
          phone: "9876543210",
        },
      });
    expect(teamRes.status).toBe(201);
    const teamId = (teamRes.body as { data: { id: string } }).data.id;

    // 1. Successful Brevo delivery
    const payRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${hack.id}/teams/${teamId}/register`)
      .set("Authorization", `Bearer ${leader.accessToken}`)
      .field(
        "payload",
        JSON.stringify({
          utrNumber: "556677889900",
          nonRefundableAccepted: true,
        }),
      )
      .attach("screenshot", VALID_PNG, {
        filename: "hack-proof.png",
        contentType: "image/png",
      });
    expect(payRes.status).toBe(200);
    expect(capturedBrevo).toHaveLength(1);

    const hackAlert = capturedBrevo[0]?.payload;
    if (!hackAlert) throw new Error("Expected core-team hackathon alert email");

    expect(hackAlert.subject).toContain("Payment Verification Pending");
    expect(hackAlert.subject).toContain("CircuitBreakers");
    expect(hackAlert.htmlContent).toContain("Robotics");
    expect(hackAlert.htmlContent).toContain("556677889900");
    expect(hackAlert.htmlContent).toContain(`/dashboard/hackathons/${hack.id}`);

    // 2. Brevo outage on screenshot re-upload must NOT return 500
    setEmailTestTransport(() => {
      throw new Error("Simulated Brevo 502 outage");
    });

    const reuploadRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${hack.id}/teams/${teamId}/payment-screenshot`)
      .set("Authorization", `Bearer ${leader.accessToken}`)
      .field("payload", JSON.stringify({ utrNumber: "556677889901" }))
      .attach("screenshot", VALID_PNG, {
        filename: "hack-proof-2.png",
        contentType: "image/png",
      });
    expect(reuploadRes.status).toBe(200);
  });
});
