import { describe, expect, it } from "vitest";
import { getPaymentStatusDisplay } from "./paymentStatus";

describe("getPaymentStatusDisplay", () => {
  it("maps pending_verification and submitted to Payment Verification Pending with warning tone", () => {
    const res = getPaymentStatusDisplay("pending_verification");
    expect(res.label).toBe("Payment Verification Pending");
    expect(res.tone).toBe("warning");
    expect(res.helperCopy).toMatch(/verifying your payment/i);

    const submitted = getPaymentStatusDisplay("submitted");
    expect(submitted.label).toBe("Payment Verification Pending");
    expect(submitted.tone).toBe("warning");
  });

  it("maps pending / awaiting_screenshot with submitted proof to Payment Verification Pending", () => {
    const withUtr = getPaymentStatusDisplay("pending", {
      utrNumber: "123456789012",
    });
    expect(withUtr.label).toBe("Payment Verification Pending");
    expect(withUtr.tone).toBe("warning");

    const withScreenshot = getPaymentStatusDisplay("awaiting_screenshot", {
      paymentScreenshotUrl: "https://res.cloudinary.com/demo/proof.png",
    });
    expect(withScreenshot.label).toBe("Payment Verification Pending");
    expect(withScreenshot.tone).toBe("warning");
  });

  it("maps awaiting_screenshot / pending without proof to Payment Required", () => {
    const res = getPaymentStatusDisplay("awaiting_screenshot");
    expect(res.label).toBe("Payment Required");
    expect(res.tone).toBe("neutral");
  });

  it("maps confirmed, flagged_hold, and rejected cleanly", () => {
    expect(getPaymentStatusDisplay("confirmed").label).toBe("Confirmed");
    expect(getPaymentStatusDisplay("confirmed").tone).toBe("success");

    expect(getPaymentStatusDisplay("flagged_hold").label).toBe(
      "Payment Under Review",
    );
    expect(getPaymentStatusDisplay("flagged_hold").tone).toBe("warning");

    expect(getPaymentStatusDisplay("rejected").label).toBe("Payment Rejected");
    expect(getPaymentStatusDisplay("rejected").tone).toBe("danger");
  });
});
