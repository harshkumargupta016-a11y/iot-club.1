import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DEFAULT_HOME_PAGE_CONFIG, type HeroSlideDto } from "@iot-club/shared";
import { PortalHero } from "./PortalHero";

const SAMPLE_SLIDES: HeroSlideDto[] = [
  {
    id: "65a111111111111111111111",
    targetType: "hackathon",
    badge: "Hackathon",
    title: "Hack The Things 2026",
    startsAt: "2026-08-15T04:30:00.000Z",
    venue: "SOI Main Auditorium",
    coverImageUrl: "https://res.cloudinary.com/demo/image/upload/v1/htt.webp",
    ctaLabel: "Register Now",
    ctaPath: "/events/hack-the-things",
  },
  {
    id: "65a222222222222222222222",
    targetType: "event",
    badge: "Workshop",
    title: "ESP32 Firmware Lab",
    startsAt: "2026-09-01T09:00:00.000Z",
    venue: "IoT Lab 2",
    coverImageUrl: null,
    ctaLabel: "Explore Event",
    ctaPath: "/events/esp32-firmware-lab",
  },
];

describe("PortalHero Slideshow", () => {
  it("falls back to default IoT Club hero when effectiveHeroMode is default or heroSlides is empty", () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <PortalHero
          hero={DEFAULT_HOME_PAGE_CONFIG.hero}
          effectiveHeroMode="default"
          heroSlides={SAMPLE_SLIDES}
        />
      </MemoryRouter>,
    );

    expect(
      container.querySelector(".portal-hero__blue-stage--slideshow"),
    ).toBeNull();

    expect(
      screen.getByText("THE COLLEGE COMMUNITY FOR HARDWARE MINDS"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /register now/i }),
    ).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <PortalHero
          hero={DEFAULT_HOME_PAGE_CONFIG.hero}
          effectiveHeroMode="featured"
          heroSlides={[]}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByText("THE COLLEGE COMMUNITY FOR HARDWARE MINDS"),
    ).toBeInTheDocument();
  });

  it("renders featured slideshow with badge, title, date • venue, single CTA, and prev/next controls", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter>
        <PortalHero
          hero={DEFAULT_HOME_PAGE_CONFIG.hero}
          effectiveHeroMode="featured"
          heroSlides={SAMPLE_SLIDES}
        />
      </MemoryRouter>,
    );

    expect(
      container.querySelector(".portal-hero__blue-stage--slideshow"),
    ).not.toBeNull();
    expect(screen.getByText("Hackathon")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Hack The Things 2026" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/SOI Main Auditorium/)).toBeInTheDocument();
    const cta = screen.getByRole("link", { name: /register now/i });
    expect(cta).toHaveAttribute("href", "/events/hack-the-things");
    const bgImg = container.querySelector(".portal-hero__slide-bg");
    expect(bgImg).toHaveAttribute(
      "src",
      "https://res.cloudinary.com/demo/image/upload/v1/htt.webp",
    );

    await user.click(screen.getByRole("button", { name: /next slide/i }));

    expect(screen.getByText("Workshop")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "ESP32 Firmware Lab" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/IoT Lab 2/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /explore event/i }),
    ).toHaveAttribute("href", "/events/esp32-firmware-lab");
  });
});
