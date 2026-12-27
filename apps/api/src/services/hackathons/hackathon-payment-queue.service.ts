import mongoose from "mongoose";
import {
  formatDateTime,
  type HackathonPaymentsQueueDto,
  type HackathonTeamDto,
  type UserRole,
} from "@iot-club/shared";
import {
  HackathonModel,
  HackathonTeamModel,
} from "../../db/models/hackathon.model.js";
import { buildCsv } from "../../lib/csv.js";
import { forbidden, notFound } from "../../lib/errors.js";
import { buildHackathonTeamDtos } from "./hackathon-team-dto.helper.js";

export { buildHackathonTeamDtos };

async function getFilteredHackathonPaymentTeams(
  hackathonId: string,
  filters: {
    status?:
      | "all"
      | "awaiting_screenshot"
      | "pending_verification"
      | "confirmed"
      | "rejected"
      | "flagged_hold"
      | undefined;
    q?: string | undefined;
  },
): Promise<{ items: HackathonTeamDto[]; duplicateUtrs: string[] }> {
  const paidTeams = await HackathonTeamModel.find({
    hackathonId: new mongoose.Types.ObjectId(hackathonId),
    paymentStatus: { $ne: "not_required" },
  }).sort({ createdAt: 1 });

  const utrCounts = new Map<string, number>();
  for (const team of paidTeams) {
    if (team.utrNumber) {
      utrCounts.set(team.utrNumber, (utrCounts.get(team.utrNumber) ?? 0) + 1);
    }
  }
  const duplicateUtrs = Array.from(utrCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([utr]) => utr);

  const dtos = await buildHackathonTeamDtos(paidTeams, {
    includePrivateForAll: true,
  });
  const statusFilter = filters.status ?? "all";
  const q = filters.q?.trim().toLowerCase() ?? "";

  const filtered = dtos.filter((team) => {
    if (statusFilter !== "all" && team.paymentStatus !== statusFilter) {
      return false;
    }
    if (!q) return true;
    const leader =
      team.members.find((m) => m.role === "leader") ?? team.members[0];
    return (
      team.name.toLowerCase().includes(q) ||
      (team.utrNumber ?? "").toLowerCase().includes(q) ||
      (leader?.user?.fullName ?? "").toLowerCase().includes(q) ||
      (leader?.user?.email ?? "").toLowerCase().includes(q)
    );
  });

  filtered.sort((a, b) => {
    if (
      a.paymentStatus === "pending_verification" &&
      b.paymentStatus !== "pending_verification"
    ) {
      return -1;
    }
    if (
      a.paymentStatus !== "pending_verification" &&
      b.paymentStatus === "pending_verification"
    ) {
      return 1;
    }
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  return { items: filtered, duplicateUtrs };
}

export async function listHackathonPaymentQueue(
  actorRole: UserRole,
  hackathonId: string,
  query: {
    status?:
      | "all"
      | "awaiting_screenshot"
      | "pending_verification"
      | "confirmed"
      | "rejected"
      | "flagged_hold"
      | undefined;
    q?: string | undefined;
    page?: number | undefined;
    limit?: number | undefined;
  },
): Promise<HackathonPaymentsQueueDto> {
  if (actorRole !== "core" && actorRole !== "admin") {
    throw forbidden("Only core or admin staff can view hackathon payments");
  }
  const hackathonExists = await HackathonModel.exists({ _id: hackathonId });
  if (!hackathonExists) {
    throw notFound("Hackathon not found");
  }

  const { items, duplicateUtrs } = await getFilteredHackathonPaymentTeams(
    hackathonId,
    query,
  );
  const limit = Math.min(25, Math.max(1, query.limit ?? 20));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(1, query.page ?? 1), totalPages);
  const paged = items.slice((page - 1) * limit, page * limit);

  return {
    items: paged,
    total,
    page,
    limit,
    totalPages,
    duplicateUtrs,
  };
}

export async function exportHackathonPaymentsCsv(
  actorRole: UserRole,
  hackathonId: string,
  filters: {
    status?:
      | "all"
      | "awaiting_screenshot"
      | "pending_verification"
      | "confirmed"
      | "rejected"
      | "flagged_hold"
      | undefined;
    q?: string | undefined;
  },
): Promise<string> {
  if (actorRole !== "core" && actorRole !== "admin") {
    throw forbidden("Only core or admin staff can export hackathon payments");
  }
  const hackathonExists = await HackathonModel.exists({ _id: hackathonId });
  if (!hackathonExists) {
    throw notFound("Hackathon not found");
  }

  const { items } = await getFilteredHackathonPaymentTeams(hackathonId, filters);
  const headers = [
    "Team Name",
    "Track",
    "Leader Name",
    "Leader Email",
    "Member Count",
    "UPI Reference Number",
    "Payment Status",
    "Rejection Reason",
    "Admin Note",
    "Verified At",
    "Submitted At",
  ] as const;

  const rows = items.map((team) => {
    const leader =
      team.members.find((m) => m.role === "leader") ?? team.members[0];
    return [
      team.name,
      team.track,
      leader?.user?.fullName ?? "",
      leader?.user?.email ?? "",
      team.memberCount,
      team.utrNumber ?? "",
      team.paymentStatus ?? "",
      team.rejectionReason ?? "",
      team.adminNote ?? "",
      team.verifiedAt
        ? formatDateTime(team.verifiedAt, { timeZone: "Asia/Kolkata" })
        : "",
      formatDateTime(team.createdAt, { timeZone: "Asia/Kolkata" }),
    ];
  });

  return buildCsv(headers, rows);
}
