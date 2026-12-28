import { useEffect, useState } from "react";
import type {
  HackathonDto,
  HackathonProblemStatementDto,
} from "@iot-club/shared";
import { ArrowRight, ExternalLink, X } from "lucide-react";
import { getProblemStatementsNoticeCopy } from "../../components/ProblemStatementsNotice";

interface ResolvedProblemItem {
  key: string;
  code: string;
  track: string;
  title: string;
  summary: string;
  details: string;
  briefUrl?: string | undefined;
}

function resolveProblemItems(hackathon: HackathonDto): ResolvedProblemItem[] {
  const statements: HackathonProblemStatementDto[] =
    hackathon.problemStatements ?? [];
  if (statements.length > 0) {
    return statements.map((ps, index) => ({
      key: ps.id || `${ps.track}-${ps.title}-${index}`,
      code: ps.code?.trim() || `PS ${String(index + 1).padStart(2, "0")}`,
      track: ps.track,
      title: ps.title,
      summary: (ps.summary || ps.description).trim(),
      details: (ps.details || ps.description || ps.summary || "").trim(),
      briefUrl: ps.briefUrl,
    }));
  }

  const tracks = hackathon.tracks ?? [];
  const descriptions = hackathon.trackDescriptions ?? {};
  return tracks.map((track, index) => ({
    key: `track-${track}-${index}`,
    code: `TR ${String(index + 1).padStart(2, "0")}`,
    track,
    title: track,
    summary:
      descriptions[track]?.trim() ||
      `Build an original prototype addressing challenges in ${track}.`,
    details:
      descriptions[track]?.trim() ||
      `Build an original hardware or software prototype addressing real-world challenges in ${track}.`,
  }));
}

export function HackTheThingsProblemsSection({
  hackathon,
  registrationOpen,
  onSelectTrack,
}: {
  hackathon: HackathonDto;
  registrationOpen: boolean;
  onSelectTrack: (track: string) => void;
}) {
  const isReleased = hackathon.problemStatementsMeta?.isReleased ?? true;
  const items = isReleased ? resolveProblemItems(hackathon) : [];
  const [activeBrief, setActiveBrief] = useState<ResolvedProblemItem | null>(
    null,
  );

  useEffect(() => {
    if (!activeBrief) return undefined;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveBrief(null);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [activeBrief]);

  if (!isReleased || items.length === 0) {
    const notice = getProblemStatementsNoticeCopy(
      hackathon.problemStatementsMeta,
    );
    return (
      <section
        id="problem-statements"
        className="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6"
      >
        <div className="htt-card mx-auto max-w-xl space-y-2 p-6 text-center">
          <h2 className="htt-display htt-card__title text-2xl font-extrabold uppercase sm:text-3xl">
            {notice.heading}
          </h2>
          <p className="htt-card__muted text-sm">{notice.message}</p>
          {notice.expectedReleaseFormatted ? (
            <p className="htt-mono htt-card__muted text-xs font-semibold">
              Expected release:{" "}
              <span className="whitespace-nowrap">
                {notice.expectedReleaseFormatted}
              </span>
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section
      id="problem-statements"
      className="mx-auto max-w-6xl px-4 pt-6 pb-10 sm:px-6"
    >
      <div className="mb-8 space-y-2 text-center">
        <p className="htt-mono htt-problems__eyebrow text-xs font-bold uppercase tracking-[0.18em] sm:text-sm">
          Choose Your Challenge
        </p>
        <h2 className="htt-display htt-problems__heading text-4xl font-extrabold uppercase sm:text-5xl">
          Problem Statements
        </h2>
        <p className="htt-problems__sub mx-auto max-w-2xl text-sm sm:text-base">
          {registrationOpen
            ? "Explore the challenges below and open any brief to pre-select its track during team registration."
            : "Official problem statements and tracks for this hackathon."}
        </p>
      </div>

      <div className="htt-stagger-grid grid grid-cols-1 gap-5 md:grid-cols-2">
        {items.map((item) => (
          <article
            key={item.key}
            className="htt-stagger-card htt-card flex flex-col justify-between gap-4 p-5 sm:p-6"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="htt-badge">
                  {item.code} | {item.track}
                </span>
              </div>
              <h3 className="htt-card__title text-lg font-extrabold leading-snug sm:text-xl">
                {item.title}
              </h3>
              <p className="htt-card__muted line-clamp-3 text-sm leading-relaxed">
                {item.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveBrief(item);
                }}
                className="htt-btn htt-btn--secondary text-xs"
              >
                View Brief
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>

      {activeBrief ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="htt-brief-title"
          className="htt-modal-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setActiveBrief(null);
            }
          }}
        >
          <div className="htt-card flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden">
            <div className="htt-modal-header flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
              <div className="space-y-1.5">
                <span className="htt-badge">
                  {activeBrief.code} | {activeBrief.track}
                </span>
                <h3
                  id="htt-brief-title"
                  className="htt-card__title text-xl font-extrabold"
                >
                  {activeBrief.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveBrief(null);
                }}
                aria-label="Close brief"
                className="htt-modal-close inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="htt-card__muted flex-1 space-y-4 overflow-y-auto px-5 py-5 text-sm leading-relaxed sm:px-6">
              <p className="whitespace-pre-line">{activeBrief.details}</p>
              {activeBrief.briefUrl ? (
                <a
                  href={activeBrief.briefUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="htt-card__title inline-flex items-center gap-1.5 font-bold underline"
                >
                  Open External Brief Document
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
            </div>

            <div className="htt-modal-footer flex flex-wrap items-center justify-end gap-2 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => {
                  setActiveBrief(null);
                }}
                className="htt-btn htt-btn--secondary text-xs"
              >
                Close
              </button>
              {registrationOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    const selectedTrack = activeBrief.track;
                    setActiveBrief(null);
                    onSelectTrack(selectedTrack);
                  }}
                  className="htt-btn htt-btn--primary text-xs"
                >
                  Register with this Track
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
