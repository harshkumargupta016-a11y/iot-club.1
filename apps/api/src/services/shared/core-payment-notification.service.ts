import { getEnv } from "../../config/env.js";
import { getLogger } from "../../config/logger.js";
import { UserModel } from "../../db/models/user.model.js";
import { renderPastelEmailHtml } from "../../utils/emailLayout.js";
import { emailService, type EmailRecipient } from "../email.service.js";

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Resolves active core and admin users eligible to verify payments, merges any
 * configured bootstrap admin email, validates, and deduplicates case-insensitively.
 */
export async function getPaymentVerifierRecipients(): Promise<EmailRecipient[]> {
  const verifiers = await UserModel.find({
    role: { $in: ["core", "admin"] },
    status: "active",
  })
    .select("email fullName")
    .lean();

  const seen = new Set<string>();
  const recipients: EmailRecipient[] = [];

  for (const user of verifiers) {
    const email =
      typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
    if (!email || !SIMPLE_EMAIL_REGEX.test(email) || seen.has(email)) {
      continue;
    }
    seen.add(email);
    recipients.push({
      email,
      ...(user.fullName.trim() ? { name: user.fullName.trim() } : {}),
    });
  }

  const rawFallbackEmail = process.env["BOOTSTRAP_ADMIN_EMAIL"];
  const fallbackAdminEmail =
    typeof rawFallbackEmail === "string"
      ? rawFallbackEmail.trim().toLowerCase()
      : "";
  if (
    fallbackAdminEmail &&
    SIMPLE_EMAIL_REGEX.test(fallbackAdminEmail) &&
    !seen.has(fallbackAdminEmail)
  ) {
    seen.add(fallbackAdminEmail);
    const rawFallbackName = process.env["BOOTSTRAP_ADMIN_NAME"];
    recipients.push({
      email: fallbackAdminEmail,
      name:
        typeof rawFallbackName === "string" && rawFallbackName.trim()
          ? rawFallbackName.trim()
          : "IoT Club Admin",
    });
  }

  if (recipients.length === 0) {
    getLogger().warn(
      "No active core or admin recipients found for payment verification notification",
    );
  }

  return recipients;
}

export interface CorePaymentPendingParams {
  entityType: "event" | "hackathon";
  entityId: string;
  recordId: string;
  title: string;
  participantName: string;
  participantEmail: string;
  teamName?: string | undefined;
  track?: string | undefined;
  utrNumber?: string | undefined;
  feeAmount?: number | null | undefined;
  submittedAt?: Date | undefined;
  requestId: string;
}

/**
 * Sends a non-blocking Pastel Neo-Brutalist "Payment Verification Pending"
 * alert to all active core/admin payment verifiers.
 */
export async function notifyCoreTeamPaymentPending(
  params: CorePaymentPendingParams,
): Promise<void> {
  let recipients: EmailRecipient[];
  try {
    recipients = await getPaymentVerifierRecipients();
  } catch (err) {
    getLogger().error(
      {
        err,
        requestId: params.requestId,
        entityType: params.entityType,
        entityId: params.entityId,
        recordId: params.recordId,
      },
      "Failed to query core-team payment verifier recipients",
    );
    return;
  }

  const primary = recipients[0];
  if (!primary) {
    getLogger().warn(
      {
        requestId: params.requestId,
        entityType: params.entityType,
        entityId: params.entityId,
        recordId: params.recordId,
      },
      "Skipping core-team payment pending email because no recipients were resolved",
    );
    return;
  }

  const env = getEnv();
  const reviewUrl =
    params.entityType === "hackathon"
      ? `${env.APP_BASE_URL}/dashboard/hackathons/${encodeURIComponent(params.entityId)}`
      : `${env.APP_BASE_URL}/dashboard/events/${encodeURIComponent(params.entityId)}`;

  const submittedDate = params.submittedAt ?? new Date();
  const datePart = submittedDate.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = submittedDate
    .toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toUpperCase();
  const formattedTimestamp = `${datePart}, ${timePart} IST`;

  const feeText =
    params.feeAmount != null && params.feeAmount > 0
      ? `INR ${params.feeAmount}`
      : "Paid";
  const upiRef = params.utrNumber?.trim() || "Not provided";
  const subjectTarget = params.teamName
    ? `${params.teamName} — ${params.title}`
    : `${params.participantName} — ${params.title}`;
  const subject = `Payment Verification Pending: ${subjectTarget}`;

  const text = [
    "Hi Core Team,",
    "",
    `A new payment submission is awaiting verification for ${params.title}.`,
    ...(params.teamName ? [`Team: ${params.teamName}`] : []),
    ...(params.track ? [`Track: ${params.track}`] : []),
    `Participant: ${params.participantName} (${params.participantEmail})`,
    `Amount: ${feeText}`,
    `UPI Reference Number: ${upiRef}`,
    `Submitted At: ${formattedTimestamp}`,
    "",
    `Review and verify in the Dashboard: ${reviewUrl}`,
    "",
    "IoT Club",
  ].join("\n");

  const html = renderPastelEmailHtml({
    pillLabel: "VERIFICATION PENDING",
    pillTone: "pending",
    eyebrow:
      params.entityType === "hackathon"
        ? "Hackathon Payment Alert"
        : "Event Payment Alert",
    heading: `Payment verification pending for ${params.title}`,
    greeting: "Hi Core Team,",
    paragraphs: [
      `A participant submitted payment details for ${params.title} and is waiting for organizer verification.`,
    ],
    details: [
      {
        label: params.entityType === "hackathon" ? "Hackathon" : "Event",
        value: params.title,
      },
      ...(params.teamName ? [{ label: "Team", value: params.teamName }] : []),
      ...(params.track ? [{ label: "Track", value: params.track }] : []),
      { label: "Participant", value: params.participantName },
      { label: "Email", value: params.participantEmail, mono: true },
      { label: "Amount", value: feeText, mono: true },
      { label: "UPI Reference Number", value: upiRef, mono: true },
      { label: "Submitted", value: formattedTimestamp, mono: true },
    ],
    cta: {
      label: "Review & Verify Payment",
      href: reviewUrl,
      variant: "primary",
      showRawUrl: true,
    },
    footerNote:
      "You are receiving this alert because your account can verify payments in the IoT Club Dashboard.",
  });

  try {
    await emailService.sendMail({
      to: primary.email,
      ...(primary.name ? { toName: primary.name } : {}),
      ...(recipients.length > 1 ? { bcc: recipients.slice(1) } : {}),
      subject,
      text,
      html,
      requestId: params.requestId,
    });
  } catch (err) {
    getLogger().error(
      {
        err,
        requestId: params.requestId,
        entityType: params.entityType,
        entityId: params.entityId,
        recordId: params.recordId,
        recipientCount: recipients.length,
      },
      "Failed to send core-team payment verification pending notification",
    );
  }
}
