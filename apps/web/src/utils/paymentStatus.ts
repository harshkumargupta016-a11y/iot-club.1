import type { PaymentStatus } from "@iot-club/shared";
import type { BadgeTone } from "../components/ui/Primitives";

export interface PaymentStatusDisplay {
  label: string;
  helperCopy: string;
  tone: BadgeTone;
}

export interface PaymentProofContext {
  utrNumber?: string | null | undefined;
  paymentScreenshotUrl?: string | null | undefined;
  hasProof?: boolean | undefined;
}

/**
 * Maps raw payment status enum values (plus optional proof context) into
 * consistent, student-friendly badge labels, helper copy, and semantic tones.
 */
export function getPaymentStatusDisplay(
  paymentStatus: PaymentStatus | (string & {}) | undefined,
  proof?: PaymentProofContext,
): PaymentStatusDisplay {
  const hasSubmittedProof = Boolean(
    proof?.hasProof ||
      (proof?.utrNumber && proof.utrNumber.trim().length > 0) ||
      (proof?.paymentScreenshotUrl &&
        proof.paymentScreenshotUrl.trim().length > 0),
  );

  switch (paymentStatus) {
    case "confirmed":
    case "verified":
      return {
        label: "Confirmed",
        helperCopy: "Your payment is verified and your spot is confirmed.",
        tone: "success",
      };
    case "flagged_hold":
    case "under_review":
      return {
        label: "Payment Under Review",
        helperCopy:
          "Your payment is being reviewed by the organizers. Please watch your email for updates.",
        tone: "warning",
      };
    case "rejected":
      return {
        label: "Payment Rejected",
        helperCopy:
          "We couldn't verify your payment. Please check the note below and upload an updated screenshot.",
        tone: "danger",
      };
    case "pending_verification":
    case "submitted":
      return {
        label: "Payment Verification Pending",
        helperCopy:
          "We've received your payment details. Our team is verifying your payment and will email you once confirmed.",
        tone: "warning",
      };
    case "awaiting_screenshot":
    case "pending":
      if (hasSubmittedProof) {
        return {
          label: "Payment Verification Pending",
          helperCopy:
            "We've received your payment details. Our team is verifying your payment and will email you once confirmed.",
          tone: "warning",
        };
      }
      return {
        label: "Payment Required",
        helperCopy:
          "Complete your UPI payment and submit the transaction ID and screenshot to continue.",
        tone: "neutral",
      };
    default:
      return {
        label: "Payment Verification Pending",
        helperCopy:
          "We've received your payment details. Our team is verifying your payment and will email you once confirmed.",
        tone: "warning",
      };
  }
}
