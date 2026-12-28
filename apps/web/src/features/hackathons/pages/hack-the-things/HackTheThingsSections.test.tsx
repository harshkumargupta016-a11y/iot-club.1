import { MemoryRouter } from "react-router-dom";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HackathonDto } from "@iot-club/shared";
import { describe, expect, it, vi } from "vitest";
import { HackTheThingsDetails } from "./HackTheThingsDetails";
import { HackTheThingsProblemsSection } from "./HackTheThingsProblemsSection";
import {
  HackTheThingsHeader,
  HackTheThingsSeaActions,
} from "./HackTheThingsSections";

const BASE_HACKATHON: HackathonDto = {
  id: "hack-1",
  title: "Hack The Things",
  slug: "hack-the-things",
  eyebrowText: "SCHOOL OF INSTRUMENTATION PRESENTS",
  description: "Build, test, and demo a working prototype.",
  venue: "SOI First Floor, DAVV",
  status: "registration_open",
  startsAt: "2027-01-09T09:00:00.000Z",
  endsAt: "2027-01-09T18:00:00.000Z",
  registrationOpensAt: "2026-12-01T00:00:00.000Z",
  registrationClosesAt: "2027-01-08T18:00:00.000Z",
  submissionDeadline: "2027-01-09T17:00:00.000Z",
  minTeamSize: 1,
  maxTeamSize: 4,
  eligibility: "open",
  rubric: [
    { key: "eng", label: "Engineering Quality", maxScore: 10, weight: 2 },
    { key: "inn", label: "Innovation", maxScore: 10, weight: 2 },
  ],
  requiresPayment: false,
  tracks: ["IoT & Energy", "Edge AI"],
  problemStatements: [
    {
      code: "PS 01",
      track: "IoT & Energy",
      title: "Smart Grid Telemetry Node",
      summary: "Monitor sub-panel power quality in real time.",
      description: "Monitor sub-panel power quality in real time.",
      details: "Full technical brief for Smart Grid Telemetry Node.",
    },
  ],
  faqs: [
    {
      question: "Is hardware provided?",
      answer: "Power strips and basic lab test benches are available.",
    },
  ],
  submissionRequirements: {
    requireRepoUrl: true,
    requireDemoUrl: false,
    requirePitchDeckUrl: true,
  },
  createdBy: "u-1",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("HackTheThings revamped sections", () => {
  it("renders floating header with logo on the left, Register link on the right, and no center nav links", () => {
    render(
      <MemoryRouter>
        <HackTheThingsHeader
          logoSrc="/logo.webp"
          logoAlt="IoT Club"
          registerTo="/events/hack-the-things/register"
        />
      </MemoryRouter>,
    );

    const header = screen.getByRole("banner");
    expect(within(header).queryByRole("navigation")).not.toBeInTheDocument();

    const logoLink = within(header).getByRole("link", { name: /iot club/i });
    expect(logoLink).toHaveAttribute("href", "/");

    const registerLink = within(header).getByRole("link", {
      name: /^register$/i,
    });
    expect(registerLink).toHaveAttribute(
      "href",
      "/events/hack-the-things/register",
    );
  });

  it("renders problem statements from DB, opens the brief modal, and triggers track registration", async () => {
    const user = userEvent.setup();
    const onSelectTrack = vi.fn();

    render(
      <HackTheThingsProblemsSection
        hackathon={BASE_HACKATHON}
        registrationOpen={true}
        onSelectTrack={onSelectTrack}
      />,
    );

    expect(screen.getByText("PS 01 | IoT & Energy")).toBeInTheDocument();
    expect(screen.getByText("Smart Grid Telemetry Node")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /view brief/i }));
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText(
        "Full technical brief for Smart Grid Telemetry Node.",
      ),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: /register with this track/i }),
    );
    expect(onSelectTrack).toHaveBeenCalledWith("IoT & Energy");
  });

  it("falls back to DB tracks when problemStatements is empty", () => {
    render(
      <HackTheThingsProblemsSection
        hackathon={{ ...BASE_HACKATHON, problemStatements: [] }}
        registrationOpen={true}
        onSelectTrack={vi.fn()}
      />,
    );

    expect(screen.getByText("TR 01 | IoT & Energy")).toBeInTheDocument();
    expect(screen.getByText("TR 02 | Edge AI")).toBeInTheDocument();
  });

  it("renders Rules & Submission Requirements and interactive FAQ accordion without payment mentions", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <HackTheThingsDetails hackathon={BASE_HACKATHON} />,
    );

    expect(
      screen.getByText(/rules & submission requirements/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Engineering Quality")).toBeInTheDocument();
    expect(screen.queryByText(/upi|payment|fee/i)).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/upi|₹/i);

    const faqBtn = screen.getByRole("button", {
      name: /is hardware provided\?/i,
    });
    expect(faqBtn).toHaveAttribute("aria-expanded", "true");
    await user.click(faqBtn);
    expect(faqBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("shows registration closing time and countdown only while registration is open", () => {
    const nowMs = new Date("2026-12-28T12:00:00.000Z").getTime();
    const openHackathon: HackathonDto = {
      ...BASE_HACKATHON,
      registrationClosesAt: "2026-12-30T14:00:00.000Z",
    };

    const { rerender } = render(
      <MemoryRouter>
        <HackTheThingsSeaActions
          hackathon={openHackathon}
          registrationOpen={true}
          countdown={{ days: 11, hours: 21, minutes: 0, seconds: 0, started: false }}
          nowMs={nowMs}
          onRegister={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/registration closes/i)).toBeInTheDocument();
    expect(screen.getByText(/2d 2h left/i)).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <HackTheThingsSeaActions
          hackathon={openHackathon}
          registrationOpen={false}
          countdown={{ days: 11, hours: 21, minutes: 0, seconds: 0, started: false }}
          nowMs={nowMs}
          onRegister={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.queryByText(/registration closes/i)).not.toBeInTheDocument();
  });
});
