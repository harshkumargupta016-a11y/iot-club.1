import { Link } from "react-router-dom";
import type {
  HackathonTeamDto,
  HackathonTeamRosterEntryDto,
} from "@iot-club/shared";
import { ArrowRight, CheckCircle2, Lock, Users } from "lucide-react";
import { statusTone } from "../../../lib/status-tone";
import { CopyButton } from "../../../components/ui/CopyButton";
import { Card, StatusBadge } from "../../../components/ui/Primitives";
import { RegisteredStatusButton } from "../../../components/ui/RegisteredStatusButton";

export function HackathonMyTeamCard({
  team,
  requiresPayment = false,
  postRegistrationMessage,
  rulesUrl,
  isRegistrationLocked = false,
  actionTo,
  actionLabel = "Open Team Hub",
}: {
  team: HackathonTeamDto;
  requiresPayment?: boolean;
  postRegistrationMessage?: string | undefined;
  rulesUrl?: string | undefined;
  isRegistrationLocked?: boolean;
  actionTo?: string | undefined;
  actionLabel?: string;
}) {
  const roster: HackathonTeamRosterEntryDto[] =
    team.roster.length > 0
      ? team.roster
      : [
          ...(team.leader
            ? [
                {
                  id: team.leader.id,
                  role: "leader" as const,
                  fullName: team.leader.fullName,
                  ...(team.leader.email ? { email: team.leader.email } : {}),
                  ...(team.leader.enrollmentNumber
                    ? { enrollmentNumber: team.leader.enrollmentNumber }
                    : {}),
                  checkedIn: false,
                },
              ]
            : []),
          ...team.members
            .filter((m) => m.role !== "leader" && m.status === "active")
            .map((m) => ({
              id: m.id,
              role: "member" as const,
              fullName: m.user?.fullName ?? m.userId,
              ...(m.user?.email ? { email: m.user.email } : {}),
              checkedIn: Boolean(m.checkedIn),
            })),
        ];

  return (
    <Card className="space-y-3 border-success-border bg-success-bg/20">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Users
              className="h-4 w-4 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-ink-primary">
              My Team: {team.name}
            </h2>
            <StatusBadge tone={statusTone(team.status)}>
              {team.status}
            </StatusBadge>
            {team.track ? (
              <StatusBadge tone="accent">{team.track}</StatusBadge>
            ) : null}
            {team.projectType ? (
              <StatusBadge tone="neutral">{team.projectType}</StatusBadge>
            ) : null}
            {team.needsPowerSocket ? (
              <StatusBadge tone="warning">Power Socket</StatusBadge>
            ) : null}
            {team.status === "registered" ? (
              <RegisteredStatusButton
                size="sm"
                requiresPayment={requiresPayment}
                paymentStatus={team.paymentStatus}
              />
            ) : null}
          </div>
          {team.hackathonTitle ? (
            <p className="text-xs text-ink-secondary">{team.hackathonTitle}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rulesUrl ? (
            <a
              href={rulesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-accent-text hover:underline"
            >
              Review Official Rules
            </a>
          ) : null}
          {actionTo ? (
            <Link
              to={actionTo}
              className="inline-flex min-h-9 items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-ink-inverse hover:bg-accent-hover"
            >
              {actionLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      {isRegistrationLocked ? (
        <div className="flex items-center gap-2 rounded border border-line bg-subtle px-3 py-2 text-xs text-ink-secondary">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Registration is closed. Team details can no longer be edited.</span>
        </div>
      ) : null}

      {requiresPayment && team.utrNumber ? (
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-ink-secondary tabular-nums">
          <span>UPI Reference Number: {team.utrNumber}</span>
          <CopyButton
            value={team.utrNumber}
            label="Copy UPI Reference Number"
          />
        </div>
      ) : null}

      {requiresPayment &&
      team.paymentStatus === "rejected" &&
      team.rejectionReason ? (
        <p className="text-xs text-danger-text">
          Rejection reason: {team.rejectionReason}
        </p>
      ) : null}

      {team.status === "registered" ? (
        <p className="text-xs text-ink-secondary">
          {requiresPayment
            ? team.paymentStatus === "confirmed"
              ? "Your team payment is confirmed. Submit your project before the submission deadline."
              : team.paymentStatus === "rejected"
                ? "Your payment proof was rejected. Open the Teams tab to resubmit."
                : "Your team payment is under verification."
            : "Your team is confirmed. Submit your project before the submission deadline."}
        </p>
      ) : (
        <p className="text-xs text-ink-secondary">
          Team status is forming. Review your roster and finalize registration
          before registration closes.
        </p>
      )}

      {postRegistrationMessage &&
      team.status === "registered" &&
      (!requiresPayment || team.paymentStatus === "confirmed") ? (
        <p className="whitespace-pre-line text-xs font-medium text-ink-primary">
          {postRegistrationMessage}
        </p>
      ) : null}

      <div className="space-y-1.5 rounded-md border border-line bg-surface p-3">
        <p className="text-xs font-semibold text-ink-primary">
          Team Roster ({roster.length} member{roster.length === 1 ? "" : "s"})
        </p>
        <div className="divide-y divide-line">
          {roster.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-1 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink-primary">
                    {member.fullName}
                  </span>
                  <StatusBadge
                    tone={member.role === "leader" ? "accent" : "neutral"}
                  >
                    {member.role === "leader" ? "Leader" : "Teammate"}
                  </StatusBadge>
                  {member.checkedIn ? (
                    <span className="inline-flex items-center gap-1 text-success-text">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Checked in
                    </span>
                  ) : null}
                </div>
                <p className="text-ink-secondary">
                  {[
                    member.enrollmentNumber,
                    member.email,
                    member.phone,
                    member.college,
                    member.branch,
                    member.year != null ? `Year ${member.year}` : undefined,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Details on file"}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
