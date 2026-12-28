import { getEnv } from "../../config/env.js";
import { withTransaction } from "../../db/connection.js";
import { PasswordResetTokenModel } from "../../db/models/password-reset-token.model.js";
import { UserSessionModel } from "../../db/models/user-session.model.js";
import { UserModel } from "../../db/models/user.model.js";
import {
  generateRandomToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "../../lib/crypto.js";
import { getLogger } from "../../config/logger.js";
import { emailService } from "../../services/email.service.js";
import { renderPastelEmailHtml } from "../../utils/emailLayout.js";
import { unauthorized } from "../../lib/errors.js";
import { recordAuditLog } from "../audit.service.js";
import type { RequestMeta } from "./auth-shared.js";

export async function requestPasswordReset(
  email: string,
  meta: RequestMeta,
): Promise<void> {
  const user = await UserModel.findOne({ email: email.trim().toLowerCase() });
  if (!user || user.status !== "active") {
    return;
  }

  const rawToken = generateRandomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await PasswordResetTokenModel.create({
    userId: user._id,
    tokenHash,
    expiresAt,
  });

  const env = getEnv();
  const resetUrl = `${env.APP_BASE_URL}/reset-password?token=${rawToken}`;

  try {
    await emailService.sendMail({
      to: user.email,
      toName: user.fullName,
      requestId: meta.requestId,
      subject: "IoT Club - Password Reset",
      text: `Hi ${user.fullName},\n\nReset your password using this link (expires in 1 hour): ${resetUrl}`,
      html: renderPastelEmailHtml({
        pillLabel: "Security",
        pillTone: "info",
        eyebrow: "Account Recovery",
        heading: "Reset your password",
        greeting: `Hi ${user.fullName},`,
        paragraphs: [
          "We received a request to reset your IoT Club account password. Use the button below to choose a new password. This link expires in 1 hour.",
        ],
        cta: {
          label: "Reset Password",
          href: resetUrl,
          variant: "primary",
          showRawUrl: true,
        },
        footerNote:
          "If you didn't request a password reset, you can safely ignore this email.",
      }),
    });
  } catch (err) {
    getLogger().error(
      { err, requestId: meta.requestId, userId: user._id.toString() },
      "We couldn't send the password reset email right now. Please try again.",
    );
  }
}

export async function resetPasswordWithToken(
  rawToken: string,
  newPassword: string,
  meta: RequestMeta,
): Promise<void> {
  const tokenHash = sha256Hex(rawToken);
  const newPasswordHash = await hashPassword(newPassword);

  await withTransaction(async (session) => {
    const resetDoc = await PasswordResetTokenModel.findOneAndUpdate(
      {
        tokenHash,
        usedAt: { $exists: false },
        expiresAt: { $gt: new Date() },
      },
      { $set: { usedAt: new Date() } },
      { session, returnDocument: "after" },
    );

    if (!resetDoc) {
      throw unauthorized("This password reset link is invalid or has expired.");
    }

    const user = await UserModel.findByIdAndUpdate(
      resetDoc.userId,
      {
        $set: { passwordHash: newPasswordHash },
        $inc: { tokenVersion: 1 },
      },
      { session, returnDocument: "after" },
    );

    if (!user) {
      throw unauthorized("Account not found");
    }

    await UserSessionModel.updateMany(
      { userId: user._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
      { session },
    );

    await recordAuditLog(
      {
        actorId: user._id.toString(),
        actorRole: user.role,
        action: "PASSWORD_RESET",
        targetType: "User",
        targetId: user._id.toString(),
        requestId: meta.requestId,
        ...(meta.ipAddress ? { ipAddress: meta.ipAddress } : {}),
        ...(meta.userAgent ? { userAgent: meta.userAgent } : {}),
      },
      session,
    );
  });
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  meta: RequestMeta,
): Promise<void> {
  const user = await UserModel.findById(userId);
  if (!user || user.status !== "active") {
    throw unauthorized("Account not found or inactive");
  }

  const valid = await verifyPassword(user.passwordHash, currentPassword);
  if (!valid) {
    throw unauthorized("Current password is incorrect");
  }

  const newPasswordHash = await hashPassword(newPassword);

  await withTransaction(async (session) => {
    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: { passwordHash: newPasswordHash },
        $inc: { tokenVersion: 1 },
      },
      { session },
    );

    await UserSessionModel.updateMany(
      { userId: user._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
      { session },
    );

    await recordAuditLog(
      {
        actorId: user._id.toString(),
        actorRole: user.role,
        action: "PASSWORD_CHANGED",
        targetType: "User",
        targetId: user._id.toString(),
        requestId: meta.requestId,
        ...(meta.ipAddress ? { ipAddress: meta.ipAddress } : {}),
        ...(meta.userAgent ? { userAgent: meta.userAgent } : {}),
      },
      session,
    );
  });
}
