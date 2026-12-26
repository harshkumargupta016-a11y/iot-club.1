import type {
  HackathonDto,
  HackathonStatus,
  HackathonTeamDto,
  UserRole,
} from "@iot-club/shared";
import { Calendar, Clock, MapPin, Users } from "lucide-react";
import { formatDateTime } from "../../../lib/format-date";
import { statusTone } from "../../../lib/status-tone";
import { CopyButton } from "../../../components/ui/CopyButton";
import { RegisteredStatusButton } from "../../../components/ui/RegisteredStatusButton";
import {
  Button,
  Card,
  Select,
  StatusBadge,
} from "../../../components/ui/Primitives";

function formatStatusLabel(status: string): string {
  return status
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

const HACKATHON_TRANSITIONS: Record<HackathonStatus, HackathonStatus[]> = {
  draft: ["registration_open", "cancelled", "archived"],
  registration_open: ["in_progress", "cancelled", "archived"],
  in_progress: ["judging", "cancelled", "archived"],
  judging: ["results_published", "cancelled", "archived"],
  results_published: ["archived"],
  cancelled: ["registration_open"],
  archived: [],
};

interface HackathonHeaderCardProps {
  hackathon: HackathonDto;
  isStaff: boolean;
  userRole: UserRole | undefined;
  deletePending: boolean;
  onOpenEdit: () => void;
  onOpenDelete: () => void;
  onSelectPhase: (phase: HackathonStatus) => void;
  myTeam: HackathonTeamDto | undefined;
  myInvitedTeams: HackathonTeamDto[];
  acceptPending: boolean;
  onAcceptInvite: (teamId: string) => void;
}

export function HackathonHeaderCard({
  hackathon,
  isStaff,
  userRole,
  deletePending,
  onOpenEdit,
  onOpenDelete,
  onSelectPhase,
  myTeam,
  myInvitedTeams,
  acceptPending,
  onAcceptInvite,
}: HackathonHeaderCardProps) {
  return (
    <>
      <Card className="space-y-5">
        {hackathon.banner?.url ? (
          <img
            src={hackathon.banner.url}
            alt={hackathon.banner.alt || hackathon.title}
            loading="lazy"
            className="block aspect-[16/9] max-h-80 w-full rounded-md border border-line object-cover"
          />
        ) : null}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={statusTone(hackathon.status)}>
              {formatStatusLabel(hackathon.status)}
            </StatusBadge>
            <StatusBadge tone="neutral">Hackathon</StatusBadge>
            {hackathon.requiresPayment && hackathon.feeAmount != null ? (
              <StatusBadge tone="accent">
                <span className="tabular-nums">₹{hackathon.feeAmount}</span>
              </StatusBadge>
            ) : (
              <StatusBadge tone="neutral">Free entry</StatusBadge>
            )}
          </div>

          {isStaff ? (
            <div className="flex shrink-0 flex-wrap items-end gap-2">
              {hackathon.status !== "results_published" &&
              hackathon.status !== "archived" ? (
                <Button variant="secondary" size="sm" onClick={onOpenEdit}>
                  Edit Hackathon
                </Button>
              ) : null}
              {userRole === "admin" && hackathon.status === "draft" ? (
                <Button
                  variant="danger"
                  size="sm"
                  loading={deletePending}
                  onClick={onOpenDelete}
                >
                  Delete Draft
                </Button>
              ) : null}
              <div className="w-full sm:w-56">
                <Select
                  label="Status"
                  value=""
                  onChange={(e) => {
                    const val = e.target.value as HackathonStatus | "";
                    if (val) onSelectPhase(val);
                  }}
                >
                  <option value="">Change status...</option>
                  {HACKATHON_TRANSITIONS[hackathon.status].map((s) => (
                    <option key={s} value={s}>
                      {hackathon.status === "cancelled" &&
                      s === "registration_open"
                        ? "Republish"
                        : formatStatusLabel(s)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {hackathon.title}
          </h1>
          <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
            {hackathon.description}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2.5">
            <Calendar
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-ink-primary">Schedule</p>
              <p className="text-xs text-ink-secondary tabular-nums">
                <span className="whitespace-nowrap">
                  {formatDateTime(hackathon.startsAt)}
                </span>{" "}
                &ndash;{" "}
                <span className="whitespace-nowrap">
                  {formatDateTime(hackathon.submissionDeadline)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-ink-primary">Registration Opens</p>
              <p className="whitespace-nowrap text-xs text-ink-secondary tabular-nums">
                {formatDateTime(hackathon.registrationOpensAt)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-ink-primary">Location</p>
              <p className="text-xs text-ink-secondary">
                {hackathon.venue || "TBA"}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Users
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-ink-primary">Team Size</p>
              <p className="text-xs text-ink-secondary tabular-nums">
                {hackathon.minTeamSize}&ndash;{hackathon.maxTeamSize} members
              </p>
            </div>
          </div>
        </div>
      </Card>

      {myTeam && myTeam.status === "registered" ? (
        <Card className="flex flex-col gap-3 border-success-border bg-success-bg/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-ink-primary">
                Team Registered: {myTeam.name} ({myTeam.track})
              </p>
              <RegisteredStatusButton
                size="sm"
                requiresPayment={hackathon.requiresPayment}
                paymentStatus={myTeam.paymentStatus}
              />
            </div>
            {hackathon.requiresPayment && myTeam.utrNumber ? (
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-ink-secondary tabular-nums">
                <span>UPI Reference Number: {myTeam.utrNumber}</span>
                <CopyButton
                  value={myTeam.utrNumber}
                  label="Copy UPI Reference Number"
                />
              </div>
            ) : null}
            {hackathon.requiresPayment &&
            myTeam.paymentStatus === "rejected" &&
            myTeam.rejectionReason ? (
              <p className="text-xs text-danger-text">
                Rejection reason: {myTeam.rejectionReason}
              </p>
            ) : null}
            <p className="text-xs text-ink-secondary">
              {hackathon.requiresPayment
                ? myTeam.paymentStatus === "confirmed"
                  ? "Your team payment is confirmed. Submit your project before the submission deadline."
                  : myTeam.paymentStatus === "rejected"
                    ? "Your payment proof was rejected. Open the Teams tab to resubmit."
                    : "Your team payment is under verification."
                : "Your team is confirmed. Submit your project before the submission deadline."}
            </p>
            {hackathon.postRegistrationMessage &&
            (!hackathon.requiresPayment ||
              myTeam.paymentStatus === "confirmed") ? (
              <p className="whitespace-pre-line text-xs font-medium text-ink-primary">
                {hackathon.postRegistrationMessage}
              </p>
            ) : null}
          </div>
          {hackathon.rulesUrl ? (
            <a
              href={hackathon.rulesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-accent-text hover:underline"
            >
              Review Official Rules
            </a>
          ) : null}
        </Card>
      ) : null}

      {userRole !== undefined && !isStaff && myInvitedTeams.length > 0 ? (
        <Card className="space-y-3 border-info-border bg-info-bg/40">
          <h2 className="text-sm font-semibold text-ink-primary">
            Pending Team Invitations
          </h2>
          {myInvitedTeams.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink-primary">
                {t.name}
              </span>
              <Button
                size="sm"
                loading={acceptPending}
                onClick={() => {
                  onAcceptInvite(t.id);
                }}
              >
                Accept Invite
              </Button>
            </div>
          ))}
        </Card>
      ) : null}
    </>
  );
}
