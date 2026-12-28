import { getEnv } from "../config/env.js";
import {
  renderPastelEmailHtml,
  type EmailDetailRow,
} from "../utils/emailLayout.js";

export interface PaymentStatusEmailTarget {
  entityLabel: "event" | "hackathon";
  title: string;
  slug: string;
  startsAt: Date;
  venueOrMode: string;
  feeAmount?: number | null | undefined;
  communityGroupUrl?: string | undefined;
  confirmationLink?: string | undefined;
  confirmationLinkLabel?: string | undefined;
  postRegistrationMessage?: string | undefined;
  contactInfo?:
    | {
        name?: string | undefined;
        phone?: string | undefined;
        email?: string | undefined;
        socialHandle?: string | undefined;
      }
    | undefined;
}

export function buildPaymentStatusEmailContent(params: {
  status: "confirmed" | "rejected" | "flagged_hold";
  recipientName: string;
  target: PaymentStatusEmailTarget;
  teamName?: string | undefined;
  utrNumber?: string | undefined;
  rejectionReason?: string | undefined;
}): { subject: string; text: string; html: string } {
  const { status, recipientName, target, teamName, utrNumber, rejectionReason } =
    params;
  const env = getEnv();
  const pageUrl = `${env.APP_BASE_URL}/events/${encodeURIComponent(target.slug)}`;
  const datePart = target.startsAt.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = target.startsAt
    .toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toUpperCase();
  const formattedDate = `${datePart}, ${timePart}`;
  const feeText =
    target.feeAmount != null && target.feeAmount > 0
      ? `INR ${target.feeAmount}`
      : "Paid";
  const teamSuffix = teamName ? ` for team ${teamName}` : "";

  const contactParts: string[] = [];
  if (target.contactInfo?.name) contactParts.push(target.contactInfo.name);
  if (target.contactInfo?.email) contactParts.push(target.contactInfo.email);
  if (target.contactInfo?.phone) contactParts.push(target.contactInfo.phone);
  if (target.contactInfo?.socialHandle) {
    contactParts.push(target.contactInfo.socialHandle);
  }
  const contactSummary =
    contactParts.length > 0 ? contactParts.join(" · ") : undefined;

  const baseDetails: EmailDetailRow[] = [
    {
      label: target.entityLabel === "hackathon" ? "Hackathon" : "Event",
      value: target.title,
    },
    ...(teamName ? [{ label: "Team", value: teamName }] : []),
    { label: "Date & Time", value: `${formattedDate} IST`, mono: true },
    { label: "Venue / Mode", value: target.venueOrMode },
    { label: "Amount", value: feeText, mono: true },
    { label: "UPI Transaction ID", value: utrNumber ?? "N/A", mono: true },
    ...(contactSummary
      ? [{ label: "Organizers", value: contactSummary }]
      : []),
  ];

  const pageLabel =
    target.entityLabel === "hackathon" ? "Hackathon Page" : "Event Page";

  if (status === "confirmed") {
    const subject = `Payment Confirmed: ${target.title}`;
    const confirmationLink = target.confirmationLink?.trim() || undefined;
    const confirmationLinkLabel =
      target.confirmationLinkLabel?.trim() || "Join Event Group / Access Link";
    const postMsgText = target.postRegistrationMessage
      ? `\nNote from Organizers: ${target.postRegistrationMessage}\n`
      : "";
    const confirmLinkText = confirmationLink
      ? `\nNext Step (${confirmationLinkLabel}): ${confirmationLink}\n`
      : "";
    const groupText = target.communityGroupUrl
      ? `Community Group: ${target.communityGroupUrl}`
      : "";

    const text = [
      `Hi ${recipientName},`,
      "",
      `Your payment (${feeText}, UPI Transaction ID: ${utrNumber ?? "N/A"})${teamSuffix} for ${target.title} has been confirmed.`,
      `Date: ${formattedDate} IST`,
      `Venue / Mode: ${target.venueOrMode}`,
      `${pageLabel}: ${pageUrl}`,
      ...(confirmLinkText ? [confirmLinkText] : []),
      ...(groupText ? [groupText] : []),
      ...(postMsgText ? [postMsgText] : []),
      ...(contactSummary ? [`Organizers: ${contactSummary}`] : []),
      "",
      "See you there!",
      "IoT Club",
    ].join("\n");

    const paragraphs = [
      `Your payment${teamSuffix} for ${target.title} has been verified and confirmed.`,
      ...(target.postRegistrationMessage ? [target.postRegistrationMessage] : []),
    ];

    const details: EmailDetailRow[] = [
      ...baseDetails,
      ...(target.communityGroupUrl
        ? [{ label: "Community Group", value: target.communityGroupUrl }]
        : []),
    ];

    const html = renderPastelEmailHtml({
      pillLabel: "Payment Confirmed",
      pillTone: "confirmed",
      eyebrow:
        target.entityLabel === "hackathon"
          ? "Hackathon Registration"
          : "Event Registration",
      heading: `You're confirmed for ${target.title}`,
      greeting: `Hi ${recipientName},`,
      paragraphs,
      details,
      ...(confirmationLink
        ? {
            callout: {
              title: "Next Step",
              body: "Your spot is confirmed. Use the link below to join the official participant group for updates and announcements.",
              tone: "highlight",
              cta: {
                label: confirmationLinkLabel,
                href: confirmationLink,
                variant: "primary",
                showRawUrl: true,
              },
            },
          }
        : {}),
      cta: {
        label: `Open ${pageLabel}`,
        href: pageUrl,
        variant: confirmationLink ? "secondary" : "primary",
        showRawUrl: !confirmationLink,
      },
    });

    return { subject, text, html };
  }

  if (status === "rejected") {
    const reasonText =
      rejectionReason ?? "Payment details could not be verified.";
    const subject = `Payment Action Needed: ${target.title}`;
    const text = [
      `Hi ${recipientName},`,
      "",
      `Your payment submission (UPI Transaction ID: ${utrNumber ?? "N/A"})${teamSuffix} for ${target.title} was rejected.`,
      `Reason: ${reasonText}`,
      "",
      `Next steps: upload a clear payment screenshot on the ${target.entityLabel} page (${pageUrl}) or contact the organizers.`,
      ...(contactSummary ? [`Organizers: ${contactSummary}`] : []),
      "",
      "IoT Club",
    ].join("\n");

    const html = renderPastelEmailHtml({
      pillLabel: "Action Needed",
      pillTone: "rejected",
      eyebrow:
        target.entityLabel === "hackathon"
          ? "Hackathon Payment"
          : "Event Payment",
      heading: `Payment needs attention for ${target.title}`,
      greeting: `Hi ${recipientName},`,
      paragraphs: [
        `We couldn't verify your payment submission${teamSuffix} for ${target.title}. Please upload an updated, clear payment screenshot to complete your registration.`,
      ],
      details: baseDetails,
      callout: {
        title: "Organizer Note",
        body: reasonText,
        tone: "alert",
      },
      cta: {
        label: "Upload Updated Screenshot",
        href: pageUrl,
        variant: "primary",
        showRawUrl: true,
      },
    });

    return { subject, text, html };
  }

  const subject = `Payment Under Review: ${target.title}`;
  const text = [
    `Hi ${recipientName},`,
    "",
    `Your payment submission (UPI Transaction ID: ${utrNumber ?? "N/A"})${teamSuffix} for ${target.title} has been placed on hold for secondary review by our team.`,
    `We will notify you once the review is complete. Page: ${pageUrl}`,
    "",
    "IoT Club",
  ].join("\n");

  const html = renderPastelEmailHtml({
    pillLabel: "Under Review",
    pillTone: "pending",
    eyebrow:
      target.entityLabel === "hackathon"
        ? "Hackathon Payment"
        : "Event Payment",
    heading: `Payment under review for ${target.title}`,
    greeting: `Hi ${recipientName},`,
    paragraphs: [
      `Your payment submission${teamSuffix} for ${target.title} is currently under secondary review by our organizers. We'll email you as soon as it's verified.`,
    ],
    details: baseDetails,
    cta: {
      label: `View ${pageLabel}`,
      href: pageUrl,
      variant: "secondary",
      showRawUrl: true,
    },
  });

  return { subject, text, html };
}
