import { Link } from "react-router-dom";
import type { HackathonDto } from "@iot-club/shared";
import { ArrowRight, Calendar, MapPin, Users } from "lucide-react";
import heroPixelSky from "../../../../assets/hack-the-things/hero-pixel-sky.png";
import hackTheThingsLogo from "../../../../assets/hack-the-things/hack-the-things-logo.png";
import { formatDateTime } from "../../../../lib/format-date";
import { PortalLogo } from "../../../portal/PortalLogo";

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  started: boolean;
}

function formatHeroDateRange(startsAtIso: string, endsAtIso: string): string {
  const start = new Date(startsAtIso);
  const end = new Date(endsAtIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${formatDateTime(startsAtIso)} – ${formatDateTime(endsAtIso)}`;
  }
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  if (sameDay) {
    const dateLabel = start.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const timeFmt: Intl.DateTimeFormatOptions = {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    };
    const startTime = start.toLocaleTimeString("en-IN", timeFmt);
    const endTime = end.toLocaleTimeString("en-IN", timeFmt);
    return `${dateLabel} · ${startTime} – ${endTime}`;
  }
  return `${formatDateTime(startsAtIso)} – ${formatDateTime(endsAtIso)}`;
}

export function HackTheThingsHeader({
  logoSrc,
  logoAlt = "IoT Club",
  registerTo,
  registrationOpen = true,
  registrationOpensAt,
}: {
  logoSrc?: string | undefined;
  logoAlt?: string | undefined;
  registerTo: string;
  registrationOpen?: boolean | undefined;
  registrationOpensAt?: string | undefined;
}) {
  return (
    <header className="htt-nav">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <PortalLogo logoSrc={logoSrc} logoAlt={logoAlt} />

        <div className="flex items-center gap-2">
          {registrationOpensAt ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="htt-btn htt-btn--secondary cursor-default opacity-90 text-xs sm:text-sm"
            >
              Opens {formatDateTime(registrationOpensAt)}
            </button>
          ) : registrationOpen ? (
            <Link
              to={registerTo}
              className="htt-btn htt-btn--primary text-xs sm:text-sm"
            >
              Register
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export function HackTheThingsHero({
  hackathon,
}: {
  hackathon: HackathonDto;
}) {
  const eyebrow =
    hackathon.eyebrowText?.trim() || "SCHOOL OF INSTRUMENTATION PRESENTS";
  const dateRangeLabel = formatHeroDateRange(
    hackathon.startsAt,
    hackathon.endsAt,
  );

  return (
    <section
      id="about"
      className="htt-hero px-4 pt-24 pb-14 sm:px-6 sm:pt-28 sm:pb-16"
      style={{ backgroundImage: `url(${heroPixelSky})` }}
    >
      <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <p className="htt-hero-label htt-mono inline-block border-2 border-[#0A0F2C] bg-[#081038]/85 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-[#FFD633] shadow-[3px_3px_0_#070C24] sm:text-sm">
          {eyebrow}
        </p>

        <div className="htt-hero-logo mt-5 w-full max-w-[520px] px-2">
          <img
            src={hackTheThingsLogo}
            alt={hackathon.title || "Hack The Things"}
            className="mx-auto h-auto w-full object-contain drop-shadow-[0_8px_18px_rgba(7,12,36,0.55)]"
            draggable={false}
          />
        </div>

        <p className="htt-hero-copy htt-hero-backdrop mt-5 max-w-2xl rounded-sm px-4 py-3 text-sm leading-relaxed text-[#F4F8FF] sm:text-base">
          {hackathon.description}
        </p>

        <div className="htt-hero-meta mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <span className="htt-pill">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{hackathon.venue}</span>
          </span>
          <span className="htt-pill tabular-nums">
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{dateRangeLabel}</span>
          </span>
          <span className="htt-pill tabular-nums">
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Team Size: {hackathon.minTeamSize}&ndash;{hackathon.maxTeamSize}
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}

export function HackTheThingsSeaActions({
  hackathon,
  registrationOpen,
  countdown,
  onRegister,
}: {
  hackathon: HackathonDto;
  registrationOpen: boolean;
  countdown: CountdownParts;
  onRegister: () => void;
}) {
  const notOpenedYet = Boolean(
    hackathon.registrationOpensAt &&
      new Date(hackathon.registrationOpensAt).getTime() > Date.now(),
  );

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center gap-5 px-4 pt-10 pb-8 text-center sm:px-6">
      {registrationOpen ? (
        <button
          type="button"
          onClick={onRegister}
          className="htt-btn htt-btn--primary px-7 py-3.5 text-sm sm:text-base"
        >
          Register Team
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      ) : notOpenedYet && hackathon.registrationOpensAt ? (
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="htt-btn htt-btn--secondary cursor-default opacity-95 text-sm"
        >
          Registration Opens {formatDateTime(hackathon.registrationOpensAt)}
        </button>
      ) : (
        <span className="htt-pill">
          Status: {hackathon.status.replace(/_/g, " ")}
        </span>
      )}

      <div className="htt-countdown-box inline-flex flex-wrap items-center justify-center gap-4 px-5 py-3 tabular-nums">
        <span className="htt-mono text-xs font-extrabold uppercase tracking-wider text-[#081038]">
          {notOpenedYet
            ? "Registration Opens In [IST]"
            : countdown.started
              ? "Sprint Status"
              : "Starts In [IST]"}
        </span>
        {countdown.started ? (
          <span className="htt-mono text-sm font-extrabold uppercase text-[#081038]">
            {hackathon.status === "results_published"
              ? "Results Published"
              : hackathon.status === "judging"
                ? "Judging In Progress"
                : "Hackathon Live"}
          </span>
        ) : (
          <div className="htt-mono flex items-center gap-3 text-lg font-extrabold text-[#081038] sm:text-xl">
            <span>{String(countdown.days).padStart(2, "0")}d</span>
            <span aria-hidden="true">:</span>
            <span>{String(countdown.hours).padStart(2, "0")}h</span>
            <span aria-hidden="true">:</span>
            <span>{String(countdown.minutes).padStart(2, "0")}m</span>
            <span aria-hidden="true">:</span>
            <span>{String(countdown.seconds).padStart(2, "0")}s</span>
          </div>
        )}
      </div>
    </div>
  );
}
