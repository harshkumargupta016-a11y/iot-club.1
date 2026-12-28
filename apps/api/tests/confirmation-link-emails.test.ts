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

function assertPastelEmailSafe(html: string) {
  expect(html).toContain("#F1ECE3");
  expect(html).toContain("#FAF7F2");
  expect(html).toContain("#242730");
  expect(html).not.toMatch(/#000000\b/i);
  expect(html).not.toMatch(/#ffffff\b/i);
  expect(html).not.toContain("var(--");
}

describe("Pastel Neo-Brutalist Emails & Post-Payment Confirmation Link", () => {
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
    process.env["BREVO_API_KEY"] = "brevo-test-key-confirm-links";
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
      url: "https://res.cloudinary.com/demo/image/upload/v1/screenshot.png",
      publicId: "iot-club/payments/screenshot-1",
    });
  });

  afterAll(async () => {
    setEmailTestTransport(null);
    vi.restoreAllMocks();
    await destroyTestContext(ctx);
  });

  it("validates confirmationLink URLs, prevents public leakage, and sends Pastel Neo-Brutalist confirmation emails with DB link for paid events", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Admin Lead",
      email: "admin-confirm@iot.test",
      enrollmentNumber: "2024IOT001",
      role: "admin",
    });
    const student = await createUserAndLogin(ctx.app, {
      fullName: "Riya <script>alert(1)</script>",
      email: "riya-confirm@iot.test",
      enrollmentNumber: "2024IOT002",
      role: "member",
    });

    const now = Date.now();
    const startsAt = new Date(now + 86_400_000).toISOString();
    const endsAt = new Date(now + 90_000_000).toISOString();
    const regOpens = new Date(now - 3_600_000).toISOString();
    const regCloses = new Date(now + 43_200_000).toISOString();

    // Invalid URL rejected with 400
    const badRes = await request(ctx.app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        title: "Paid PCB Workshop",
        slug: "paid-pcb-workshop-link",
        description: "Hands-on PCB layout session.",
        type: "workshop",
        mode: "in_person",
        venue: "IoT Lab",
        startsAt,
        endsAt,
        registrationOpensAt: regOpens,
        registrationClosesAt: regCloses,
        requiresPayment: true,
        feeAmount: 200,
        upiId: "iotclub@upi",
        bankingName: "IoT Club",
        confirmationLink: "javascript:alert(1)",
      });
    expect(badRes.status).toBe(400);

    // Valid event with confirmationLink & label
    const createRes = await request(ctx.app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        title: "Paid PCB Workshop",
        slug: "paid-pcb-workshop-link",
        description: "Hands-on PCB layout session.",
        type: "workshop",
        mode: "in_person",
        venue: "IoT Lab",
        startsAt,
        endsAt,
        registrationOpensAt: regOpens,
        registrationClosesAt: regCloses,
        requiresPayment: true,
        feeAmount: 200,
        upiId: "iotclub@upi",
        bankingName: "IoT Club",
        confirmationLink: "https://chat.whatsapp.com/IotClubWorkshop123",
        confirmationLinkLabel: "Join WhatsApp Group",
      });
    expect(createRes.status).toBe(201);
    const createdEvent = (createRes.body as { data: EventDto }).data;
    expect(createdEvent.confirmationLink).toBe(
      "https://chat.whatsapp.com/IotClubWorkshop123",
    );
    expect(createdEvent.confirmationLinkLabel).toBe("Join WhatsApp Group");

    const pubRes = await request(ctx.app)
      .post(`/api/v1/events/${createdEvent.id}/status`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ status: "published" });
    expect(pubRes.status).toBe(200);

    // Public unauthenticated GET must NOT leak confirmationLink
    const publicSlugRes = await request(ctx.app).get(
      `/api/v1/events/slug/${createdEvent.slug}`,
    );
    expect(publicSlugRes.status).toBe(200);
    const publicEvent = (publicSlugRes.body as { data: EventDto }).data;
    expect(publicEvent.confirmationLink).toBeUndefined();
    expect(publicEvent.confirmationLinkLabel).toBeUndefined();

    // Student registers with UTR + uploads screenshot
    const regRes = await request(ctx.app)
      .post(`/api/v1/events/${createdEvent.id}/register`)
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ utrNumber: "123456789012", nonRefundableAccepted: true });
    expect(regRes.status).toBe(201);
    const registrationId = (regRes.body as { data: { id: string } }).data.id;

    const uploadRes = await request(ctx.app)
      .post(
        `/api/v1/events/${createdEvent.id}/registrations/${registrationId}/payment-screenshot`,
      )
      .set("Authorization", `Bearer ${student.accessToken}`)
      .attach("screenshot", VALID_PNG, {
        filename: "proof.png",
        contentType: "image/png",
      });
    expect(uploadRes.status).toBe(200);

    // Verify payment -> sends confirmation email with DB confirmationLink
    const verifyRes = await request(ctx.app)
      .post(
        `/api/v1/events/${createdEvent.id}/registrations/${registrationId}/verify-payment`,
      )
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ action: "confirm" });
    expect(verifyRes.status).toBe(200);
    expect(capturedBrevo).toHaveLength(2);

    const coreAlert = capturedBrevo[0]?.payload;
    expect(coreAlert?.subject).toContain("Payment Verification Pending");

    const emailPayload = capturedBrevo[1]?.payload;
    if (!emailPayload) {
      throw new Error("Expected confirmation email payload");
    }
    assertPastelEmailSafe(emailPayload.htmlContent);
    expect(emailPayload.htmlContent).toContain(
      "https://chat.whatsapp.com/IotClubWorkshop123",
    );
    expect(emailPayload.htmlContent).toContain("Join WhatsApp Group");
    expect(emailPayload.htmlContent).not.toContain("<script>alert(1)</script>");
    expect(emailPayload.htmlContent).toContain("&lt;script&gt;");
    expect(emailPayload.textContent).toContain(
      "https://chat.whatsapp.com/IotClubWorkshop123",
    );

    // Re-verifying an already-confirmed payment must NOT send a duplicate email
    const reVerifyRes = await request(ctx.app)
      .post(
        `/api/v1/events/${createdEvent.id}/registrations/${registrationId}/verify-payment`,
      )
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ action: "confirm" });
    expect(reVerifyRes.status).toBe(200);
    expect(capturedBrevo).toHaveLength(2);
  });

  it("prevents public leakage on hackathons, includes confirmationLink when set, and omits callout cleanly when unset", async () => {
    const admin = await createUserAndLogin(ctx.app, {
      fullName: "Hack Admin",
      email: "hack-admin@iot.test",
      enrollmentNumber: "2024IOT010",
      role: "admin",
    });
    const leader = await createUserAndLogin(ctx.app, {
      fullName: "Team Leader",
      email: "team-leader@iot.test",
      enrollmentNumber: "2024IOT011",
      role: "member",
    });

    const now = Date.now();
    const createHackRes = await request(ctx.app)
      .post("/api/v1/hackathons")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({
        title: "IoT Buildathon",
        slug: "iot-buildathon-confirm",
        description: "24-hour hardware sprint.",
        venue: "Main Auditorium",
        startsAt: new Date(now + 172_800_000).toISOString(),
        endsAt: new Date(now + 259_200_000).toISOString(),
        registrationOpensAt: new Date(now - 3_600_000).toISOString(),
        registrationClosesAt: new Date(now + 86_400_000).toISOString(),
        submissionDeadline: new Date(now + 250_000_000).toISOString(),
        minTeamSize: 1,
        maxTeamSize: 4,
        tracks: ["Hardware"],
        rubric: [{ key: "demo", label: "Demo", maxScore: 50, weight: 1 }],
        requiresPayment: true,
        feeAmount: 300,
        upiId: "iotclub@upi",
        bankingName: "IoT Club",
        confirmationLink: "https://discord.gg/iotclub-buildathon",
        confirmationLinkLabel: "Join Discord Server",
      });
    expect(createHackRes.status).toBe(201);
    const hack = (createHackRes.body as { data: HackathonDto }).data;
    expect(hack.confirmationLink).toBe("https://discord.gg/iotclub-buildathon");

    await HackathonModel.updateOne(
      { _id: hack.id },
      { $set: { status: "registration_open" } },
    );

    // Public GET list & detail must NOT leak confirmationLink
    const publicListRes = await request(ctx.app).get("/api/v1/hackathons");
    expect(publicListRes.status).toBe(200);
    const listed = (publicListRes.body as { data: HackathonDto[] }).data.find(
      (h) => h.id === hack.id,
    );
    expect(listed?.confirmationLink).toBeUndefined();

    const publicDetailRes = await request(ctx.app).get(
      `/api/v1/hackathons/${hack.id}`,
    );
    expect(publicDetailRes.status).toBe(200);
    expect(
      (publicDetailRes.body as { data: { hackathon: HackathonDto } }).data
        .hackathon.confirmationLink,
    ).toBeUndefined();

    // Leader creates team, submits payment, admin verifies -> email includes link
    const teamRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${hack.id}/teams`)
      .set("Authorization", `Bearer ${leader.accessToken}`)
      .send({
        name: "SolderSquad",
        track: "Hardware",
        projectType: "hardware",
        leader: {
          fullName: "Team Leader",
          email: "team-leader@iot.test",
          phone: "9876543210",
        },
      });
    expect(teamRes.status).toBe(201);
    const teamId = (teamRes.body as { data: { id: string } }).data.id;

    const payRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${hack.id}/teams/${teamId}/register`)
      .set("Authorization", `Bearer ${leader.accessToken}`)
      .field(
        "payload",
        JSON.stringify({
          utrNumber: "998877665544",
          nonRefundableAccepted: true,
        }),
      )
      .attach("screenshot", VALID_PNG, {
        filename: "hack-proof.png",
        contentType: "image/png",
      });
    expect(payRes.status).toBe(200);

    const verifyRes = await request(ctx.app)
      .post(`/api/v1/hackathons/${hack.id}/teams/${teamId}/payment/verify`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ action: "confirm" });
    expect(verifyRes.status).toBe(200);
    expect(capturedBrevo).toHaveLength(2);

    expect(capturedBrevo[0]?.payload.subject).toContain(
      "Payment Verification Pending",
    );

    const withLink = capturedBrevo[1]?.payload;
    if (!withLink) {
      throw new Error("Expected hackathon confirmation email payload");
    }
    assertPastelEmailSafe(withLink.htmlContent);
    expect(withLink.htmlContent).toContain(
      "https://discord.gg/iotclub-buildathon",
    );
    expect(withLink.htmlContent).toContain("Join Discord Server");

    // Clear confirmationLink and resend -> Next Step callout omitted cleanly
    const clearRes = await request(ctx.app)
      .patch(`/api/v1/hackathons/${hack.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ confirmationLink: null, confirmationLinkLabel: null });
    expect(clearRes.status).toBe(200);

    const resendRes = await request(ctx.app)
      .post(
        `/api/v1/hackathons/${hack.id}/teams/${teamId}/payment/resend-confirmation`,
      )
      .set("Authorization", `Bearer ${admin.accessToken}`);
    expect(resendRes.status).toBe(200);
    expect(capturedBrevo).toHaveLength(3);

    const withoutLink = capturedBrevo[2]?.payload;
    if (!withoutLink) {
      throw new Error("Expected resent hackathon confirmation email payload");
    }
    assertPastelEmailSafe(withoutLink.htmlContent);
    expect(withoutLink.htmlContent).not.toContain(
      "https://discord.gg/iotclub-buildathon",
    );
    expect(withoutLink.htmlContent).not.toContain("Next Step");
  });
});
