import { Link } from "react-router-dom";
import type {
  HackathonTeamDto,
  HackathonTeamRosterEntryDto,
  PaymentStatus,
} from "@iot-club/shared";
import { ArrowRight, CheckCircle2, Lock, Users } from "lucide-react";
import { statusTone } from "../../../lib/status-tone";
import { useToast } from "../../../components/ui/toast-context";
import { CopyButton } from "../../../components/ui/CopyButton";
import { Card, StatusBadge } from "../../../components/ui/Primitives";

function formatPaymentStatusLabel(
  status: PaymentStatus | undefined,
): string | null {
  switch (status) {
    case "confirmed":
      return "Payment Confirmed";
    case "pending_verification":
      return "Payment Pending";
    case "awaiting_screenshot":
      return "Awaiting Screenshot";
    case "rejected":
      return "Payment Rejected";
    case "flagged_hold":
      return "Payment On Hold";
    default:
      return null;
  }
}

export function HackathonMyTeamCard({
  team,
  requiresPayment = false,
  postRegistrationMessage,
  rulesUrl,
  isRegistrationLocked = false,
  editTo,
  editLabel = "Edit Team",
  actionTo,
  actionLabel = "Open Team Hub",
  showDashboardCta = true,
  variant = "dashboard",
}: {
  team: HackathonTeamDto;
  requiresPayment?: boolean;
  postRegistrationMessage?: string | undefined;
  rulesUrl?: string | undefined;
  isRegistrationLocked?: boolean;
  editTo?: string | undefined;
  editLabel?: string;
  actionTo?: string | undefined;
  actionLabel?: string;
  showDashboardCta?: boolean;
  variant?: "dashboard" | "portal";
}) {
  const { showSuccessToast } = useToast();
  const isPortal = variant === "portal";
  const teamStatusLabel =
    team.status === "registered" ? "Registered" : "Forming";
  const paymentLabel = requiresPayment
    ? formatPaymentStatusLabel(team.paymentStatus)
    : null;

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

  const cardBody = (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <Users
              className="h-4 w-4 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <h2
              className={
                isPortal
                  ? "font-mono text-base font-bold text-ink-primary"
                  : "text-sm font-semibold text-ink-primary"
              }
            >
              My Team: {team.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPortal ? (
              <>
                <span className="brutal-pill brutal-pill--yellow whitespace-nowrap shrink-0">
                  {teamStatusLabel}
                </span>
                {paymentLabel ? (
                  <span className="brutal-pill whitespace-nowrap shrink-0">
                    {paymentLabel}
                  </span>
                ) : null}
                {team.track ? (
                  <span className="brutal-pill whitespace-nowrap shrink-0">
                    {team.track}
                  </span>
                ) : null}
                {team.projectType ? (
                  <span className="brutal-pill whitespace-nowrap shrink-0">
                    {team.projectType}
                  </span>
                ) : null}
                {team.needsPowerSocket ? (
                  <span className="brutal-pill whitespace-nowrap shrink-0">
                    Power Socket
                  </span>
                ) : null}
              </>
            ) : (
              <>
                <StatusBadge tone={statusTone(team.status)}>
                  {teamStatusLabel}
                </StatusBadge>
                {paymentLabel && team.paymentStatus ? (
                  <StatusBadge tone={statusTone(team.paymentStatus)}>
                    {paymentLabel}
                  </StatusBadge>
                ) : null}
                {team.track ? (
                  <StatusBadge tone="accent">{team.track}</StatusBadge>
                ) : null}
                {team.projectType ? (
                  <StatusBadge tone="neutral">{team.projectType}</StatusBadge>
                ) : null}
                {team.needsPowerSocket ? (
                  <StatusBadge tone="warning">Power Socket</StatusBadge>
                ) : null}
              </>
            )}
          </div>

          {team.hackathonTitle ? (
            <p className="text-xs text-ink-secondary">{team.hackathonTitle}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {rulesUrl ? (
            <a
              href={rulesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap shrink-0 font-mono text-xs font-bold text-accent-text hover:underline"
            >
              Review Official Rules
            </a>
          ) : null}
          {editTo &&
          !isRegistrationLocked &&
          team.paymentStatus !== "confirmed" ? (
            <Link
              to={editTo}
              className={
                isPortal
                  ? "brutal-btn brutal-btn--secondary whitespace-nowrap shrink-0"
                  : "inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-subtle"
              }
            >
              {editLabel}
            </Link>
          ) : null}
          {showDashboardCta && actionTo ? (
            <Link
              to={actionTo}
              className={
                isPortal
                  ? "brutal-btn whitespace-nowrap shrink-0"
                  : "inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-ink-inverse hover:bg-accent-hover"
              }
            >
              {actionLabel}
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      {isRegistrationLocked ? (
        <div
          className={`flex items-center gap-2 px-3 py-2 text-xs text-ink-secondary ${
            isPortal
              ? "border-2 border-dark bg-surface font-mono"
              : "rounded border border-line bg-subtle"
          }`}
        >
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Registration is closed. Team details can no longer be edited.
          </span>
        </div>
      ) : null}

      {requiresPayment && team.utrNumber ? (
        <div
          className={`flex flex-wrap items-center gap-2 font-mono text-xs text-ink-primary tabular-nums ${
            isPortal ? "border-2 border-dark bg-surface px-3 py-2" : ""
          }`}
        >
          <span className="font-bold">UPI Reference Number:</span>
          <span>{team.utrNumber}</span>
          <CopyButton
            value={team.utrNumber}
            label="Copy UPI Reference Number"
            className={isPortal ? "rounded-none border-2 border-dark" : ""}
            onCopied={() => {
              showSuccessToast("UPI Reference Number copied.");
            }}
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

      <div
        className={`space-y-1.5 bg-surface p-3 ${
          isPortal ? "border-2 border-dark" : "rounded-md border border-line"
        }`}
      >
        <p className="font-mono text-xs font-bold text-ink-primary">
          Team Roster ({roster.length} member{roster.length === 1 ? "" : "s"})
        </p>
        <div className="divide-y divide-line">
          {roster.map((member) => (
            <div key={member.id} className="space-y-1 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-ink-primary">
                  {member.fullName}
                </span>
                {isPortal ? (
                  <span
                    className={`brutal-pill whitespace-nowrap shrink-0 ${
                      member.role === "leader" ? "brutal-pill--yellow" : ""
                    }`}
                  >
                    {member.role === "leader" ? "Leader" : "Teammate"}
                  </span>
                ) : (
                  <StatusBadge
                    tone={member.role === "leader" ? "accent" : "neutral"}
                  >
                    {member.role === "leader" ? "Leader" : "Teammate"}
                  </StatusBadge>
                )}
                {member.checkedIn ? (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-success-text">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Checked in
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-ink-secondary">
                {member.enrollmentNumber ? (
                  <span className="tabular-nums">
                    {member.enrollmentNumber}
                  </span>
                ) : null}
                {member.email ? (
                  <span className="break-all">{member.email}</span>
                ) : null}
                {member.phone ? (
                  <span className="tabular-nums">{member.phone}</span>
                ) : null}
                {member.college ? <span>{member.college}</span> : null}
                {member.branch ? <span>{member.branch}</span> : null}
                {member.year != null ? (
                  <span>Year {member.year}</span>
                ) : null}
                {!member.enrollmentNumber &&
                !member.email &&
                !member.phone &&
                !member.college &&
                !member.branch &&
                member.year == null ? (
                  <span>Details on file</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (isPortal) {
    return (
      <article className="brutal-card brutal-card--white">{cardBody}</article>
    );
  }

  return (
    <Card className="border-success-border bg-success-bg/20">{cardBody}</Card>
  );
}
