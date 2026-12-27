import { Upload } from "lucide-react";
import type { HackathonTeamDto } from "@iot-club/shared";
import { statusTone } from "../../../lib/status-tone";
import {
  Button,
  EmptyState,
  StatusBadge,
} from "../../../components/ui/Primitives";

export function TeamScreenshotPicker({
  fileName,
  compressing = false,
  onFileChange,
}: {
  fileName?: string | null;
  compressing?: boolean;
  onFileChange: (file: File | null) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink-primary">
        Payment Screenshot *
      </span>
      <label className="inline-flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md border border-line bg-subtle px-3 py-2 text-sm text-ink-primary transition-colors hover:bg-surface">
        <span className="inline-flex min-w-0 items-center gap-2">
          <Upload
            className="h-4 w-4 shrink-0 text-ink-secondary"
            aria-hidden="true"
          />
          <span className="truncate font-medium">
            {compressing
              ? "Uploading…"
              : (fileName ?? "Upload screenshot (JPG, PNG, WebP)")}
          </span>
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={compressing}
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            onFileChange(file);
          }}
        />
      </label>
    </div>
  );
}

export function HackathonTeamRosterList({
  teams,
  myTeamId,
  isAdmin,
  checkingInMemberId,
  onCheckInMember,
}: {
  teams: HackathonTeamDto[];
  myTeamId: string | undefined;
  isAdmin: boolean;
  checkingInMemberId: string | null;
  onCheckInMember: (
    teamId: string,
    memberId: string,
    checkedIn: boolean,
  ) => void;
}) {
  if (teams.length === 0) {
    return (
      <EmptyState
        title="No teams formed yet"
        description="Registered hackathon teams will appear here."
      />
    );
  }

  return (
    <div className="divide-y divide-line">
      {teams.map((team) => {
        const displayMembers =
          team.roster.length > 0
            ? team.roster
            : team.members
                .filter((m) => m.status === "active")
                .map((m) => ({
                  id: m.id,
                  role: m.role,
                  fullName: m.user?.fullName ?? m.userId,
                  checkedIn: Boolean(m.checkedIn),
                }));
        const showMembers =
          (isAdmin || team.id === myTeamId) && displayMembers.length > 0;

        return (
          <div key={team.id} className="space-y-2 py-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-semibold text-ink-primary">
                  {team.name}
                </span>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {team.memberCount} member{team.memberCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                {team.track ? (
                  <StatusBadge tone="accent">{team.track}</StatusBadge>
                ) : null}
                {team.projectType ? (
                  <StatusBadge tone="neutral">{team.projectType}</StatusBadge>
                ) : null}
                {team.needsPowerSocket && (isAdmin || team.id === myTeamId) ? (
                  <StatusBadge tone="warning">Power Socket</StatusBadge>
                ) : null}
                <StatusBadge tone={statusTone(team.status)}>
                  {team.status}
                </StatusBadge>
              </div>
            </div>
            {showMembers ? (
              <div className="space-y-1 rounded border border-line bg-subtle p-2">
                <p className="text-xs font-medium text-ink-secondary">
                  {isAdmin ? "Team Check-In" : "Team Members"}
                </p>
                <div className="divide-y divide-line">
                  {displayMembers.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-2 py-1 text-xs"
                    >
                      <span className="text-ink-primary">
                        {member.fullName} ({member.role})
                      </span>
                      {isAdmin ? (
                        <Button
                          size="sm"
                          variant={member.checkedIn ? "secondary" : "primary"}
                          loading={checkingInMemberId === member.id}
                          onClick={() => {
                            onCheckInMember(
                              team.id,
                              member.id,
                              !member.checkedIn,
                            );
                          }}
                        >
                          {member.checkedIn ? "Present" : "Mark Present"}
                        </Button>
                      ) : member.checkedIn ? (
                        <StatusBadge tone="success">Present</StatusBadge>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
